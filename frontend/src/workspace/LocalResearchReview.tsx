import { useEffect, useRef, useState } from 'react'
import type * as Y from 'yjs'
import { useStore } from '../store'
import { coalesceYObserver } from './docRevision'
import { getAutomationEditorController } from './editorAutomationRegistry'
import {
  buildLocalReviewRequest,
  runLocalReview,
  type LocalReviewRequest,
  type LocalReviewResult,
} from './localResearchTask'
import {
  inspectLocalReviewHistory,
  readLocalReviewArchive,
  saveLocalReview,
  type LocalReviewArchive,
  type LocalReviewHistoryInspection,
} from './localReviewHistory'
import { getProjectSharedTypes, projectStateFingerprint } from './projectModel'
import {
  attestLocalReviewArchiveEvent,
  type ResearchEventAttributionResult,
} from './researchEventAttribution'
import type { ResearchProjectManifest } from './schema'
import { subscribeAutomationProjectDocument } from './workspaceAutomationRegistry'

const DEFAULT_QUESTION = 'Identify the three most consequential unsupported assumptions or failure modes in this draft. Cite the relevant supplied passage and distinguish evidence from inference.'

type LocalReviewPhase = 'idle' | 'running' | 'cancelling' | 'complete' | 'error'

const EMPTY_LOCAL_HISTORY: LocalReviewHistoryInspection = {
  healthy: true,
  archiveCount: 0,
  items: [],
  conflictedRunIds: [],
  issues: [],
  totalBytes: 0,
}

export function LocalReviewResultView({
  result,
  shared,
}: {
  result: LocalReviewResult
  shared: boolean
}) {
  return (
    <div className="remote-review-result" aria-live="polite">
      <div className="remote-review-result-meta mono">
        local · {result.model} · {(result.durationMs / 1000).toFixed(1)}s on this computer
      </div>
      <div className="remote-review-result-text">{result.text}</div>
      <div className="remote-review-retention mono">
        {shared ? 'Shared immutable review archive' : 'Transient review'} · never applied to the shared draft automatically
      </div>
    </div>
  )
}

export function LocalReviewHistoryView({
  inspection,
  loading,
  selectedRunId,
  selectedArchive,
  onSelect,
}: {
  inspection: LocalReviewHistoryInspection
  loading: boolean
  selectedRunId: string | null
  selectedArchive: LocalReviewArchive | null
  onSelect: (runId: string) => void
}) {
  return <section className="adversarial-history" aria-label="Shared local review history">
    <div className="adversarial-section-heading">
      <strong>Shared local review history</strong>
      <span className="mono">{inspection.archiveCount} archive{inspection.archiveCount === 1 ? '' : 's'}</span>
    </div>
    {loading && <p className="scenario-state" role="status">Checking shared local review history…</p>}
    {inspection.issues.length > 0 && <div className="scenario-state error" role="alert">
      New archives are disabled until history integrity is repaired: {inspection.issues.join('; ')}
    </div>}
    {!loading && inspection.archiveCount === 0 && <p className="scenario-state">
      No local-model reviews have been shared with this project.
    </p>}
    {inspection.conflictedRunIds.map((runId) => <div className="adversarial-conflict" key={runId}>
      <strong>Local review conflict · {runId}</strong>
      <p>Collaborators retained different immutable archives for this run. No archive was selected.</p>
    </div>)}
    {inspection.items.length > 0 && <nav className="adversarial-history-list" aria-label="Saved local reviews">
      {inspection.items.map((item) => <button
        className={item.runId === selectedRunId ? 'adversarial-history-item active' : 'adversarial-history-item'}
        key={item.runId}
        type="button"
        onClick={() => onSelect(item.runId)}
      >
        <span>local · {item.model}</span>
        <span className="mono">{new Date(item.createdAt).toISOString()} · {(item.durationMs / 1000).toFixed(1)}s</span>
        <span className="mono">{item.createdBy.displayName}</span>
      </button>)}
    </nav>}
    {selectedRunId && !selectedArchive && !loading && !inspection.conflictedRunIds.includes(selectedRunId) && (
      <p className="scenario-state error" role="alert">The selected local review could not be verified.</p>
    )}
    {selectedArchive && <article className="remote-review-result" aria-label="Selected shared local review">
      <div className="remote-review-result-meta mono">
        local · {selectedArchive.result.model} · {(selectedArchive.result.durationMs / 1000).toFixed(1)}s
      </div>
      <h4>Research question</h4>
      <p>{selectedArchive.request.question}</p>
      <details>
        <summary>Frozen draft snapshot</summary>
        <div className="mono">{selectedArchive.request.source.label} · {selectedArchive.request.source.snapshotId}</div>
        <pre className="remote-review-result-text">{selectedArchive.request.source.excerpt}</pre>
      </details>
      <h4>Local model response</h4>
      <div className="remote-review-result-text">{selectedArchive.result.text}</div>
      <div className="remote-review-retention mono">
        Immutable archive {selectedArchive.recordSha256.slice(0, 12)}… · source revision {selectedArchive.sourceDocumentRevision}
      </div>
      <div className="remote-review-retention mono">
        Installation-provided author {selectedArchive.createdBy.displayName} · not authenticated human identity
      </div>
    </article>}
  </section>
}

export function LocalResearchReview({ project }: { project: ResearchProjectManifest }) {
  const settings = useStore((state) => state.settings)
  const loadedModel = useStore((state) => state.loadedModel)
  const researcherId = useStore((state) => state.settings.researcherId)
  const researcherName = useStore((state) => state.settings.researcherName)
  const [question, setQuestion] = useState(DEFAULT_QUESTION)
  const [phase, setPhase] = useState<LocalReviewPhase>('idle')
  const [message, setMessage] = useState('The question and draft stay on this computer; no account or key is needed.')
  const [request, setRequest] = useState<LocalReviewRequest | null>(null)
  const [result, setResult] = useState<LocalReviewResult | null>(null)
  const [sourceDocumentRevision, setSourceDocumentRevision] = useState<string | null>(null)
  const [document, setDocument] = useState<Y.Doc | null>(null)
  const [researchTick, setResearchTick] = useState(0)
  const [history, setHistory] = useState<LocalReviewHistoryInspection>(EMPTY_LOCAL_HISTORY)
  const [historyLoading, setHistoryLoading] = useState(false)
  const [selectedRunId, setSelectedRunId] = useState<string | null>(null)
  const [selectedArchive, setSelectedArchive] = useState<LocalReviewArchive | null>(null)
  const [archiveBusy, setArchiveBusy] = useState(false)
  const [savedRunId, setSavedRunId] = useState<string | null>(null)
  const [archiveAttribution, setArchiveAttribution] = useState<ResearchEventAttributionResult | null>(null)
  const active = useRef<AbortController | null>(null)
  const archiveOperation = useRef(0)
  const localAvailable = settings.localAiEnabled && Boolean(loadedModel)

  useEffect(() => {
    archiveOperation.current += 1
    setRequest(null)
    setResult(null)
    setSourceDocumentRevision(null)
    setSelectedRunId(null)
    setSelectedArchive(null)
    setSavedRunId(null)
    setArchiveAttribution(null)
  }, [project.id])

  useEffect(() => {
    let activeDiscussions: Y.Map<unknown> | null = null
    const onHistoryUpdate = coalesceYObserver(() => setResearchTick((value) => value + 1))
    const unsubscribe = subscribeAutomationProjectDocument(project.id, (next) => {
      activeDiscussions?.unobserve(onHistoryUpdate)
      activeDiscussions = next ? getProjectSharedTypes(next).discussions : null
      setDocument(next)
      activeDiscussions?.observe(onHistoryUpdate)
      setResearchTick((value) => value + 1)
    })
    return () => {
      activeDiscussions?.unobserve(onHistoryUpdate)
      unsubscribe()
    }
  }, [project.id])

  useEffect(() => {
    let cancelled = false
    if (!document) {
      setHistory(EMPTY_LOCAL_HISTORY)
      setHistoryLoading(false)
      setSelectedArchive(null)
      return
    }
    setHistoryLoading(true)
    void inspectLocalReviewHistory(getProjectSharedTypes(document).discussions).then((inspection) => {
      if (cancelled) return
      setHistory(inspection)
      if (selectedRunId && !inspection.items.some(({ runId }) => runId === selectedRunId)) {
        setSelectedRunId(null)
        setSelectedArchive(null)
      }
      setHistoryLoading(false)
    }).catch((error) => {
      if (cancelled) return
      setHistoryLoading(false)
      setMessage(error instanceof Error ? error.message : 'Could not inspect shared local review history')
    })
    return () => { cancelled = true }
  }, [document, researchTick, selectedRunId])

  const selectSharedArchive = async (runId: string) => {
    setSelectedRunId(runId)
    setSelectedArchive(null)
    if (!document) return
    setHistoryLoading(true)
    try {
      const archive = await readLocalReviewArchive(getProjectSharedTypes(document).discussions, runId)
      setSelectedArchive(archive)
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not read the selected local review')
    } finally {
      setHistoryLoading(false)
    }
  }

  const runReview = async () => {
    archiveOperation.current += 1
    const controller = new AbortController()
    active.current = controller
    setResult(null)
    setRequest(null)
    setSourceDocumentRevision(null)
    setSavedRunId(null)
    setPhase('running')
    setMessage('Reviewing on the bundled local model…')
    try {
      const snapshot = getAutomationEditorController(project.id).read()
      const built = await buildLocalReviewRequest({
        model: settings.model,
        question,
        runId: `local-review-${crypto.randomUUID()}`,
        draft: {
          projectId: project.id,
          documentId: project.documentId,
          projectTitle: project.title,
          revision: snapshot.revision,
          text: snapshot.text,
        },
      })
      setRequest(built)
      setSourceDocumentRevision(snapshot.revision)
      const reviewed = await runLocalReview(settings, built, controller.signal)
      setResult(reviewed)
      setPhase('complete')
      setMessage('Local review returned. It stayed on this computer and was not added to the shared draft.')
    } catch (error) {
      if (controller.signal.aborted || (error instanceof DOMException && error.name === 'AbortError')) {
        setPhase('idle')
        setMessage('Local review cancelled; nothing was produced.')
      } else {
        setPhase('error')
        setMessage(error instanceof Error ? error.message : 'Local review failed')
      }
    } finally {
      active.current = null
    }
  }

  const cancelReview = () => {
    if (!active.current) return
    setPhase('cancelling')
    setMessage('Cancelling the local review…')
    active.current.abort()
  }

  const shareReview = async () => {
    if (!document || !request || !result || !sourceDocumentRevision || archiveBusy || !history.healthy) return
    if (!researcherId || !researcherName.trim()) {
      setMessage('Set a researcher name in Settings before sharing reviews.')
      return
    }
    const operation = ++archiveOperation.current
    setArchiveBusy(true)
    setArchiveAttribution(null)
    setMessage('Saving the full local review to shared project history…')
    try {
      const archive = await saveLocalReview(document, {
        expectedResearchRevision: projectStateFingerprint(document),
        projectId: project.id,
        documentId: project.documentId,
        sourceDocumentRevision,
        request,
        result,
        participantId: researcherId,
        displayName: researcherName,
        createdAt: Date.now(),
      })
      if (operation !== archiveOperation.current) return
      setSavedRunId(archive.runId)
      setSelectedRunId(archive.runId)
      setSelectedArchive(archive)
      setMessage('Full question, frozen draft excerpt, response, and run timing were added to shared project history. The draft was not changed. Saving device attribution…')
      const attribution = await attestLocalReviewArchiveEvent(document, project.id, archive)
      if (operation !== archiveOperation.current) return
      setArchiveAttribution(attribution)
      setMessage(attribution.status === 'signed-device'
        ? 'Shared local review saved with an exact registered-device signature. The signature identifies an installation key, not a person or organization.'
        : `Shared local review saved without a device signature (${attribution.reason}). The archive remains committed and the draft was not changed.`)
    } catch (error) {
      if (operation === archiveOperation.current) {
        setMessage(error instanceof Error ? error.message : 'Could not share the local review')
      }
    } finally {
      if (operation === archiveOperation.current) setArchiveBusy(false)
    }
  }

  const busy = phase === 'running' || phase === 'cancelling' || archiveBusy
  return (
    <div className="remote-review local-review">
      <div className="workspace-panel-label mono">Local perspective</div>
      <p className="remote-review-intro">Ask the bundled local model to challenge the current draft. The question and draft stay on this computer.</p>
      <label>
        Review question
        <textarea value={question} disabled={busy} rows={5} maxLength={20_000} onChange={(event) => setQuestion(event.target.value)} />
      </label>
      {!localAvailable && (
        <p className="scenario-generation-note" role="status">
          Local AI is off or no text model is loaded. The Remote perspective below and manual review still work.
        </p>
      )}
      <div className="remote-review-actions">
        <button className="btn" type="button" disabled={busy || !localAvailable || !question.trim()} onClick={() => void runReview()}>
          Run local review
        </button>
        {busy && !archiveBusy && <button className="btn ghost danger" type="button" onClick={cancelReview}>Cancel</button>}
      </div>
      <div className={`remote-review-status ${phase}`} role="status">{message}</div>
      {result && <LocalReviewResultView result={result} shared={Boolean(request && savedRunId === request.runId)} />}
      {result && request && (
        <div className="remote-review-tools">
          <div className="remote-review-actions">
            <button
              className="btn primary"
              type="button"
              disabled={archiveBusy || !document || !history.healthy || savedRunId === request.runId}
              onClick={() => void shareReview()}
            >
              {archiveBusy ? 'Sharing and checking signature…' : savedRunId === request.runId ? 'Shared with project' : 'Share full review with project'}
            </button>
          </div>
          <p>
            Sharing writes the full question, frozen draft excerpt, response, and run timing to collaborative
            project history, which syncs with this project's transport. It never changes the policy draft.
          </p>
          {archiveAttribution?.status === 'signed-device' && <div className="remote-review-retention mono">
            Exact archive signed by registered device key · {archiveAttribution.keyId.replace('ed25519-sha256:', '').slice(0, 12)}…
          </div>}
          {archiveAttribution?.status === 'unsigned' && <div className="remote-review-retention mono">
            Archive retained without device signature · {archiveAttribution.reason}
          </div>}
        </div>
      )}
      <LocalReviewHistoryView
        inspection={history}
        loading={historyLoading}
        selectedRunId={selectedRunId}
        selectedArchive={selectedArchive}
        onSelect={(runId) => void selectSharedArchive(runId)}
      />
    </div>
  )
}
