import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { now, uid } from '../util'
import { useStore } from '../store'
import { useProjectDocRevision } from './docRevision'
import { automationEditorReady, getAutomationEditorController } from './editorAutomationRegistry'
import { getProjectSharedTypes } from './projectModel'
import { attestResearchSourceEvent } from './researchEventAttribution'
import {
  RESEARCH_SOURCE_KINDS,
  countSourceCitations,
  createResearchSource,
  editResearchSource,
  inspectResearchSources,
  listResearchSources,
  readResearchSourceEvent,
  setResearchSourceArchived,
  type ResearchSource,
  type ResearchSourceKind,
} from './researchSourceModel'
import type { ResearchProjectManifest } from './schema'

export const SOURCES_PAGE_SIZE = 50

const KIND_LABELS: Record<ResearchSourceKind, string> = {
  web: 'Web',
  file: 'File',
  publication: 'Publication',
  dataset: 'Dataset',
  other: 'Other',
}

interface SourceDraft {
  title: string
  kind: ResearchSourceKind
  locator: string
  note: string
}

const emptyDraft = (): SourceDraft => ({ title: '', kind: 'web', locator: '', note: '' })

export function SourcesPanel({ project }: { project: ResearchProjectManifest }) {
  const researcherId = useStore((state) => state.settings.researcherId)
  const researcherName = useStore((state) => state.settings.researcherName)
  const { doc, revision } = useProjectDocRevision(project.id)
  const [draft, setDraft] = useState<SourceDraft>(emptyDraft)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editHead, setEditHead] = useState('')
  const [editDraft, setEditDraft] = useState<SourceDraft>(emptyDraft)
  const [limit, setLimit] = useState(SOURCES_PAGE_SIZE)
  const [showArchived, setShowArchived] = useState(false)
  const [error, setError] = useState('')
  const [attribution, setAttribution] = useState('')
  const attestOperation = useRef(0)

  useEffect(() => {
    setDraft(emptyDraft())
    setEditingId(null)
    setLimit(SOURCES_PAGE_SIZE)
    setShowArchived(false)
    setError('')
    setAttribution('')
    attestOperation.current += 1
  }, [project.id])

  // The editor is the semantic projection of the same live document, so the
  // document revision is the exact recompute signal; when no live editor is
  // mounted the counts are unknown and must be omitted, never shown as zero.
  const citationCounts = useMemo(() => {
    if (!automationEditorReady(project.id)) return null
    try {
      return countSourceCitations(getAutomationEditorController(project.id).read().text)
    } catch {
      return null
    }
  }, [project.id, revision])

  if (!doc) {
    return (
      <section className="sources-panel" aria-label="Research sources">
        <div className="scenario-section-heading"><h3>Sources</h3></div>
        <p className="scenario-identity-note">Sources become available when the live collaboration document is ready.</p>
      </section>
    )
  }

  const settings = getProjectSharedTypes(doc).settings
  const inspection = inspectResearchSources(settings)
  const allSources = listResearchSources(settings)
    .sort((left, right) => left.title.localeCompare(right.title) || left.id.localeCompare(right.id))
  const activeSources = allSources.filter((source) => !source.archived)
  const archivedSources = allSources.filter((source) => source.archived)
  const visibleSources = showArchived ? archivedSources : activeSources
  const pagedSources = visibleSources.slice(0, limit)
  const remaining = visibleSources.length - pagedSources.length
  const canWrite = inspection.healthy

  const identity = () => {
    if (!researcherId || !researcherName.trim()) throw new Error('Set a researcher name in Settings before editing shared sources')
    return researcherId
  }
  const run = (operation: () => void) => {
    setError('')
    try {
      if (!inspectResearchSources(settings).healthy) throw new Error('Shared source records failed integrity checks; writes are disabled')
      operation()
    } catch (value) {
      setError(value instanceof Error ? value.message : String(value))
    }
  }

  /** Best-effort device attribution after the source event has committed; failure never rolls back. */
  const attestChange = (sourceId: string, eventId: string) => {
    const operation = ++attestOperation.current
    const event = readResearchSourceEvent(settings, sourceId, eventId)
    if (!event) {
      setAttribution('Source change saved, but it could not be re-read for device attribution.')
      return
    }
    setAttribution('Source change saved. Saving device attribution…')
    void attestResearchSourceEvent(doc, project.id, event).then((result) => {
      if (operation !== attestOperation.current) return
      setAttribution(result.status === 'signed-device'
        ? `Source change signed by registered device key ${result.keyId.replace('ed25519-sha256:', '').slice(0, 12)}… — an installation key, not a person.`
        : `Source change saved without a device signature (${result.reason}). The shared source history is unchanged.`)
    }).catch(() => {
      if (operation === attestOperation.current) {
        setAttribution('Source change saved without a device signature. The shared source history is unchanged.')
      }
    })
  }

  const addSource = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    run(() => {
      const sourceId = uid()
      const eventId = uid()
      createResearchSource(settings, {
        sourceId, eventId, title: draft.title.trim(), kind: draft.kind,
        locator: draft.locator.trim(), note: draft.note.trim(), authorId: identity(), timestamp: now(),
      })
      setDraft(emptyDraft())
      attestChange(sourceId, eventId)
    })
  }

  const startEdit = (source: ResearchSource) => {
    setError('')
    setEditingId(source.id)
    setEditHead(source.currentEventId)
    setEditDraft({ title: source.title, kind: source.kind, locator: source.locator, note: source.note })
  }

  const saveEdit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!editingId) return
    run(() => {
      const eventId = uid()
      editResearchSource(settings, {
        sourceId: editingId, eventId, expectedCurrentEventId: editHead,
        title: editDraft.title.trim(), kind: editDraft.kind, locator: editDraft.locator.trim(),
        note: editDraft.note.trim(), authorId: identity(), timestamp: now(),
      })
      setEditingId(null)
      attestChange(editingId, eventId)
    })
  }

  const setArchived = (source: ResearchSource, archived: boolean) => {
    run(() => {
      const eventId = uid()
      setResearchSourceArchived(settings, {
        sourceId: source.id, eventId, expectedCurrentEventId: source.currentEventId,
        archived, authorId: identity(), timestamp: now(),
      })
      if (editingId === source.id) setEditingId(null)
      attestChange(source.id, eventId)
    })
  }

  return (
    <section className="sources-panel" aria-label="Research sources">
      <div className="scenario-section-heading">
        <h3>Sources</h3>
        <span className="mono">{activeSources.length}</span>
      </div>
      <p className="scenario-identity-note">
        Sources are shared project references. Syzygy stores only the citation you type here — it never
        fetches a locator, and archiving keeps the full history.
      </p>
      {!inspection.healthy && (
        <p className="sources-error" role="alert">{inspection.issues.join(' ')}</p>
      )}
      {error && <p className="sources-error" role="alert">{error}</p>}
      {attribution && <p className="scenario-identity-note mono" role="status">{attribution}</p>}
      <form className="sources-add" onSubmit={addSource} aria-label="Add a research source">
        <input
          aria-label="Source title"
          placeholder="Source title"
          value={draft.title}
          maxLength={200}
          disabled={!canWrite}
          onChange={(event) => setDraft({ ...draft, title: event.target.value })}
        />
        <select
          aria-label="Source kind"
          value={draft.kind}
          disabled={!canWrite}
          onChange={(event) => setDraft({ ...draft, kind: event.target.value as ResearchSourceKind })}
        >
          {RESEARCH_SOURCE_KINDS.map((kind) => <option key={kind} value={kind}>{KIND_LABELS[kind]}</option>)}
        </select>
        <input
          aria-label="Source locator"
          placeholder="URL, file name, DOI, or citation (optional)"
          value={draft.locator}
          maxLength={2000}
          disabled={!canWrite}
          onChange={(event) => setDraft({ ...draft, locator: event.target.value })}
        />
        <input
          aria-label="Source note"
          placeholder="Why this source matters (optional)"
          value={draft.note}
          maxLength={2000}
          disabled={!canWrite}
          onChange={(event) => setDraft({ ...draft, note: event.target.value })}
        />
        <button className="btn sm" type="submit" disabled={!canWrite || !draft.title.trim()}>Add source</button>
      </form>
      <div className="sources-list-toggle">
        <button
          className={`btn sm${showArchived ? '' : ' primary'}`}
          type="button"
          onClick={() => { setShowArchived(false); setLimit(SOURCES_PAGE_SIZE) }}
        >Active · {activeSources.length}</button>
        <button
          className={`btn sm${showArchived ? ' primary' : ''}`}
          type="button"
          onClick={() => { setShowArchived(true); setLimit(SOURCES_PAGE_SIZE) }}
        >Archived · {archivedSources.length}</button>
      </div>
      {visibleSources.length === 0 && (
        <p className="scenario-identity-note">
          {showArchived ? 'No archived sources.' : 'No sources yet. Add the material this draft relies on, then cite it from the editor toolbar.'}
        </p>
      )}
      <ul className="sources-list">
        {pagedSources.map((source) => (
          <li key={source.id} className={`sources-item${source.archived ? ' archived' : ''}`}>
            {editingId === source.id ? (
              <form className="sources-edit" onSubmit={saveEdit} aria-label={`Edit source ${source.title}`}>
                <input
                  aria-label="Source title"
                  value={editDraft.title}
                  maxLength={200}
                  onChange={(event) => setEditDraft({ ...editDraft, title: event.target.value })}
                />
                <select
                  aria-label="Source kind"
                  value={editDraft.kind}
                  onChange={(event) => setEditDraft({ ...editDraft, kind: event.target.value as ResearchSourceKind })}
                >
                  {RESEARCH_SOURCE_KINDS.map((kind) => <option key={kind} value={kind}>{KIND_LABELS[kind]}</option>)}
                </select>
                <input
                  aria-label="Source locator"
                  value={editDraft.locator}
                  maxLength={2000}
                  onChange={(event) => setEditDraft({ ...editDraft, locator: event.target.value })}
                />
                <input
                  aria-label="Source note"
                  value={editDraft.note}
                  maxLength={2000}
                  onChange={(event) => setEditDraft({ ...editDraft, note: event.target.value })}
                />
                <span className="sources-item-actions">
                  <button className="btn sm primary" type="submit" disabled={!editDraft.title.trim()}>Save</button>
                  <button className="btn sm" type="button" onClick={() => setEditingId(null)}>Cancel</button>
                </span>
              </form>
            ) : (
              <>
                <div className="sources-item-head">
                  <span className="sources-kind mono">{KIND_LABELS[source.kind]}</span>
                  <strong>{source.title}</strong>
                  {citationCounts && (
                    <span className="sources-citations mono">
                      {(citationCounts.get(source.id) ?? 0) > 0
                        ? `cited ${citationCounts.get(source.id)}× in the draft`
                        : 'not cited in the draft'}
                    </span>
                  )}
                </div>
                {source.locator && <div className="sources-locator mono">{source.locator}</div>}
                {source.note && <div className="sources-note">{source.note}</div>}
                <div className="sources-item-actions">
                  {!source.archived && (
                    <button className="btn sm" type="button" disabled={!canWrite} onClick={() => startEdit(source)}>Edit</button>
                  )}
                  <button
                    className="btn sm"
                    type="button"
                    disabled={!canWrite}
                    onClick={() => setArchived(source, !source.archived)}
                  >{source.archived ? 'Restore' : 'Archive'}</button>
                </div>
              </>
            )}
          </li>
        ))}
      </ul>
      {remaining > 0 && (
        <button className="btn sm" type="button" onClick={() => setLimit(limit + SOURCES_PAGE_SIZE)}>
          Show next {Math.min(SOURCES_PAGE_SIZE, remaining)} · {remaining} remaining
        </button>
      )}
    </section>
  )
}
