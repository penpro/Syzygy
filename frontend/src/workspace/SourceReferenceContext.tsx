import { createContext, useContext, useMemo, type ReactNode } from 'react'
import { getProjectSharedTypes } from './projectModel'
import { listResearchSources, type ResearchSource } from './researchSourceModel'
import { useProjectDocRevision } from './docRevision'

interface SourceReferenceState {
  projectId: string
  ready: boolean
  sources: ResearchSource[]
}

const SourceReferenceContext = createContext<SourceReferenceState | null>(null)

export function SourceReferenceProvider({ projectId, children }: { projectId: string; children: ReactNode }) {
  const { doc, revision } = useProjectDocRevision(projectId)

  const sources = useMemo(
    () => doc ? listResearchSources(getProjectSharedTypes(doc).settings) : [],
    [doc, revision],
  )
  const value = useMemo(
    () => ({ projectId, ready: Boolean(doc), sources }),
    [projectId, doc, sources],
  )
  return <SourceReferenceContext.Provider value={value}>{children}</SourceReferenceContext.Provider>
}

export function useSourceReferenceState(): SourceReferenceState {
  const value = useContext(SourceReferenceContext)
  if (!value) throw new Error('Source references require a live project context')
  return value
}

export function sourceReferenceLabel(sources: ResearchSource[], sourceId: string): {
  label: string
  missing: boolean
  archived: boolean
} {
  const source = sources.find((candidate) => candidate.id === sourceId)
  if (!source) return { label: `Missing source · ${sourceId}`, missing: true, archived: false }
  return { label: source.title, missing: false, archived: source.archived }
}
