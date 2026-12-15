import { useRef, useState } from 'react'
import { useStore } from '../store'
import type { RemoteProviderId } from '../tauri'
import { uid } from '../util'
import { getAutomationEditorController } from './editorAutomationRegistry'
import { REMOTE_REVIEW_PROVIDERS } from './remoteResearchTask'
import type { ResearchProjectManifest } from './schema'
import { useSuggestionState } from './SuggestionContext'
import {
  buildSuggestionGenerationRequest,
  runSuggestionGeneration,
  type SuggestionGenerationProviderId,
} from './suggestionGeneration'
import {
  createLocalSuggestionGenerationAdapter,
  createRemoteSuggestionGenerationAdapter,
} from './suggestionGenerationRuntime'

type GeneratePhase = 'idle' | 'running' | 'cancelling' | 'complete' | 'error'

export function suggestionRouteName(route: SuggestionGenerationProviderId): string {
  return route === 'local'
    ? 'local AI'
    : REMOTE_REVIEW_PROVIDERS.find(({ id }) => id === route)?.name ?? route
}

export interface SuggestionGenerateControlContentProps {
  direction: string
  phase: GeneratePhase
  message: string
  route: SuggestionGenerationProviderId
  remoteModel: string
  localAvailable: boolean
  generateDisabled: boolean
  onDirection: (direction: string) => void
  onRoute: (route: SuggestionGenerationProviderId) => void
  onRemoteModel: (model: string) => void
  onGenerate: () => void
  onCancel: () => void
}

export function SuggestionGenerateControlContent(props: SuggestionGenerateControlContentProps) {
  const busy = props.phase === 'running' || props.phase === 'cancelling'
  const remote = props.route !== 'local'
  const routeName = suggestionRouteName(props.route)
  return (
    <span className="suggestion-generate-control">
      <input
        aria-label="Direction for the model"
        value={props.direction}
        maxLength={20_000}
        disabled={busy || props.generateDisabled}
        placeholder="Optional direction for the model"
        onChange={(event) => props.onDirection(event.target.value)}
      />
      <select
        aria-label="Suggestion model route"
        value={props.route}
        disabled={busy}
        onChange={(event) => props.onRoute(event.target.value as SuggestionGenerationProviderId)}
      >
        <option value="local">Local model (default)</option>
        {REMOTE_REVIEW_PROVIDERS.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
      </select>
      {remote ? (
        <input
          aria-label="Remote model ID"
          value={props.remoteModel}
          maxLength={200}
          disabled={busy}
          spellCheck={false}
          placeholder="Provider model ID"
          onChange={(event) => props.onRemoteModel(event.target.value)}
        />
      ) : null}
      <button
        type="button"
        disabled={busy || props.generateDisabled}
        onClick={props.onGenerate}
      >
        Suggest with {routeName}
      </button>
      {busy ? (
        <button type="button" className="danger" onClick={props.onCancel}>Cancel</button>
      ) : null}
      {!remote && !props.localAvailable ? (
        <span className="suggestion-generate-note" role="status">
          Local AI is off or no text model is loaded. Manual suggestions still work.
        </span>
      ) : null}
      {remote ? (
        <span className="suggestion-generate-note" role="status">
          This route sends the frozen draft and direction to {routeName}. The native
          disclosure asks before anything leaves this computer. The local model remains the default.
        </span>
      ) : null}
      {props.message ? (
        <span
          className={`suggestion-generate-status ${props.phase}`}
          role={props.phase === 'error' ? 'alert' : 'status'}
        >
          {props.message}
        </span>
      ) : null}
    </span>
  )
}

export function SuggestionGenerateControl({
  project,
  onProposed,
}: {
  project: ResearchProjectManifest
  onProposed: (suggestionId: string) => void
}) {
  const settings = useStore((state) => state.settings)
  const loadedModel = useStore((state) => state.loadedModel)
  const { ready, healthy, createModelSuggestion } = useSuggestionState()
  const [direction, setDirection] = useState('')
  const [route, setRoute] = useState<SuggestionGenerationProviderId>('local')
  const [remoteModels, setRemoteModels] = useState<Record<RemoteProviderId, string>>(() =>
    Object.fromEntries(REMOTE_REVIEW_PROVIDERS.map(({ id, defaultModel }) => [id, defaultModel])) as Record<RemoteProviderId, string>)
  const [phase, setPhase] = useState<GeneratePhase>('idle')
  const [message, setMessage] = useState('')
  const active = useRef<AbortController | null>(null)
  const localAvailable = settings.localAiEnabled && Boolean(loadedModel)
  const remoteModel = route === 'local' ? '' : remoteModels[route]
  const requestedModelId = route === 'local' ? settings.model.trim() : remoteModel.trim()

  const generate = async () => {
    const controller = new AbortController()
    active.current = controller
    setPhase('running')
    setMessage(route === 'local'
      ? 'Generating a proposal locally…'
      : `Waiting for ${suggestionRouteName(route)} — approve the native disclosure to continue…`)
    try {
      const snapshot = getAutomationEditorController(project.id).read()
      const request = buildSuggestionGenerationRequest({
        runId: `suggestion-run-${uid()}`,
        requestedModelId,
        project,
        snapshot,
        instructions: direction,
        providerId: route,
      })
      const adapter = route === 'local'
        ? createLocalSuggestionGenerationAdapter(settings)
        : createRemoteSuggestionGenerationAdapter(route)
      const output = await runSuggestionGeneration(adapter, request, controller.signal)
      const suggestion = createModelSuggestion(request, output)
      onProposed(suggestion.id)
      setDirection('')
      setPhase('complete')
      setMessage('Proposal added for review; the draft is unchanged.')
    } catch (error) {
      if (controller.signal.aborted || (error instanceof DOMException && error.name === 'AbortError')) {
        setPhase('idle')
        setMessage('Generation cancelled; nothing was proposed.')
      } else {
        setPhase('error')
        setMessage(error instanceof Error ? error.message : 'Suggestion generation failed')
      }
    } finally {
      active.current = null
    }
  }

  const cancel = () => {
    if (!active.current) return
    setPhase('cancelling')
    setMessage('Cancelling generation…')
    active.current.abort()
  }

  return <SuggestionGenerateControlContent
    direction={direction}
    phase={phase}
    message={message}
    route={route}
    remoteModel={remoteModel}
    localAvailable={localAvailable}
    generateDisabled={!ready || !healthy || !requestedModelId ||
      (route === 'local' && !localAvailable)}
    onDirection={setDirection}
    onRoute={setRoute}
    onRemoteModel={(model) => {
      if (route !== 'local') setRemoteModels((models) => ({ ...models, [route]: model }))
    }}
    onGenerate={() => void generate()}
    onCancel={cancel}
  />
}
