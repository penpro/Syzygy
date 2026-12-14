import { useRef, useState } from 'react'
import { useStore } from '../store'
import { uid } from '../util'
import { getAutomationEditorController } from './editorAutomationRegistry'
import type { ResearchProjectManifest } from './schema'
import { useSuggestionState } from './SuggestionContext'
import {
  buildSuggestionGenerationRequest,
  runSuggestionGeneration,
} from './suggestionGeneration'
import { createLocalSuggestionGenerationAdapter } from './suggestionGenerationRuntime'

type GeneratePhase = 'idle' | 'running' | 'cancelling' | 'complete' | 'error'

export interface SuggestionGenerateControlContentProps {
  direction: string
  phase: GeneratePhase
  message: string
  localAvailable: boolean
  generateDisabled: boolean
  onDirection: (direction: string) => void
  onGenerate: () => void
  onCancel: () => void
}

export function SuggestionGenerateControlContent(props: SuggestionGenerateControlContentProps) {
  const busy = props.phase === 'running' || props.phase === 'cancelling'
  return (
    <span className="suggestion-generate-control">
      <input
        aria-label="Direction for the local model"
        value={props.direction}
        maxLength={20_000}
        disabled={busy || props.generateDisabled}
        placeholder="Optional direction for the local model"
        onChange={(event) => props.onDirection(event.target.value)}
      />
      <button
        type="button"
        disabled={busy || props.generateDisabled}
        onClick={props.onGenerate}
      >
        Suggest with local AI
      </button>
      {busy ? (
        <button type="button" className="danger" onClick={props.onCancel}>Cancel</button>
      ) : null}
      {!props.localAvailable ? (
        <span className="suggestion-generate-note" role="status">
          Local AI is off or no text model is loaded. Manual suggestions still work.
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
  const [phase, setPhase] = useState<GeneratePhase>('idle')
  const [message, setMessage] = useState('')
  const active = useRef<AbortController | null>(null)
  const localAvailable = settings.localAiEnabled && Boolean(loadedModel)

  const generate = async () => {
    const controller = new AbortController()
    active.current = controller
    setPhase('running')
    setMessage('Generating a proposal locally…')
    try {
      const snapshot = getAutomationEditorController(project.id).read()
      const request = buildSuggestionGenerationRequest({
        runId: `suggestion-run-${uid()}`,
        requestedModelId: settings.model.trim(),
        project,
        snapshot,
        instructions: direction,
      })
      const adapter = createLocalSuggestionGenerationAdapter(settings)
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
    localAvailable={localAvailable}
    generateDisabled={!ready || !healthy || !localAvailable || !settings.model.trim()}
    onDirection={setDirection}
    onGenerate={() => void generate()}
    onCancel={cancel}
  />
}
