import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import * as Y from 'yjs'
import { SourcesPanel, SOURCES_PAGE_SIZE } from './SourcesPanel'
import { registerAutomationEditorController } from './editorAutomationRegistry'
import { createResearchSource, setResearchSourceArchived } from './researchSourceModel'
import { createProjectDocument, getProjectSharedTypes } from './projectModel'
import { createProjectManifest, type ResearchProjectManifest } from './schema'
import { registerAutomationProjectDocument } from './workspaceAutomationRegistry'

function project(id: string): ResearchProjectManifest {
  return createProjectManifest({ id, documentId: `document-${id}`, timestamp: 1 })
}

function withLiveDoc(manifest: ResearchProjectManifest, run: (doc: Y.Doc) => void) {
  const doc = createProjectDocument(manifest)
  const unregister = registerAutomationProjectDocument(manifest.id, doc)
  try {
    run(doc)
  } finally {
    unregister()
  }
}

describe('research sources product surface', () => {
  it('explains readiness before the live collaboration document exists', () => {
    const html = renderToStaticMarkup(<SourcesPanel project={project('sources-unready')} />)
    expect(html).toContain('Sources')
    expect(html).toContain('live collaboration document is ready')
    expect(html).not.toContain('Add source')
  })

  it('offers the add form, local-first copy, and empty-state guidance on a ready project', () => {
    const manifest = project('sources-empty')
    withLiveDoc(manifest, () => {
      const html = renderToStaticMarkup(<SourcesPanel project={manifest} />)
      expect(html).toContain('never')
      expect(html).toContain('fetches a locator')
      expect(html).toContain('Add source')
      expect(html).toContain('No sources yet')
      expect(html).toContain('cite it from the editor toolbar')
      expect(html).toContain('URL, file name, DOI, or citation (optional)')
    })
  })

  it('lists active sources with kind, locator, note, and archive controls', () => {
    const manifest = project('sources-listed')
    withLiveDoc(manifest, (doc) => {
      const settings = getProjectSharedTypes(doc).settings
      createResearchSource(settings, {
        sourceId: 'brief', eventId: 'create-brief', title: 'Appeals brief', kind: 'publication',
        locator: 'https://example.org/brief.pdf', note: 'Primary argument', authorId: 'alice', timestamp: 2,
      })
      const archived = createResearchSource(settings, {
        sourceId: 'old-memo', eventId: 'create-memo', title: 'Superseded memo', kind: 'file',
        locator: 'memo-2019.docx', note: '', authorId: 'alice', timestamp: 3,
      })
      setResearchSourceArchived(settings, {
        sourceId: 'old-memo', eventId: 'archive-memo', expectedCurrentEventId: archived.currentEventId,
        archived: true, authorId: 'alice', timestamp: 4,
      })
      const html = renderToStaticMarkup(<SourcesPanel project={manifest} />)
      expect(html).toContain('Appeals brief')
      expect(html).toContain('Publication')
      expect(html).toContain('https://example.org/brief.pdf')
      expect(html).toContain('Primary argument')
      expect(html).toContain('Archive')
      expect(html).toContain('Active · 1')
      expect(html).toContain('Archived · 1')
      expect(html).not.toContain('Superseded memo')
      // Without a mounted live editor the counts are unknown, never zero.
      expect(html).not.toContain('cited')
    })
  })

  it('shows per-source citation counts from the live draft and omits unknown counts honestly', () => {
    const manifest = project('sources-cited')
    withLiveDoc(manifest, (doc) => {
      const settings = getProjectSharedTypes(doc).settings
      createResearchSource(settings, {
        sourceId: 'brief', eventId: 'create-brief', title: 'Appeals brief', kind: 'publication',
        locator: '', note: '', authorId: 'alice', timestamp: 2,
      })
      createResearchSource(settings, {
        sourceId: 'memo', eventId: 'create-memo', title: 'Working memo', kind: 'file',
        locator: '', note: '', authorId: 'alice', timestamp: 3,
      })
      const unregisterEditor = registerAutomationEditorController({
        projectId: manifest.id,
        read: () => ({
          projectId: manifest.id,
          revision: 'lexical-live-1-1-00000000',
          text: 'Appeals cite [source:brief], then [source:brief] again; [source:missing] is unregistered.',
          blocks: [],
          scenarioIds: [],
        }),
        replace: () => { throw new Error('not used in this test') },
        replaceBlocks: () => { throw new Error('not used in this test') },
        append: () => { throw new Error('not used in this test') },
      })
      try {
        const html = renderToStaticMarkup(<SourcesPanel project={manifest} />)
        expect(html).toContain('cited 2× in the draft')
        expect(html).toContain('not cited in the draft')
      } finally {
        unregisterEditor()
      }
    })
  })

  it('pages the list at the shared 50-item bound', () => {
    const manifest = project('sources-paged')
    withLiveDoc(manifest, (doc) => {
      const settings = getProjectSharedTypes(doc).settings
      for (let index = 0; index < SOURCES_PAGE_SIZE + 3; index += 1) {
        createResearchSource(settings, {
          sourceId: `bulk-${String(index).padStart(3, '0')}`, eventId: `create-bulk-${index}`,
          title: `Bulk source ${String(index).padStart(3, '0')}`, kind: 'web', locator: '', note: '',
          authorId: 'alice', timestamp: 2 + index,
        })
      }
      const html = renderToStaticMarkup(<SourcesPanel project={manifest} />)
      expect(html).toContain('Show next 3 · 3 remaining')
      expect(html).toContain('Bulk source 000')
      expect(html).not.toContain('Bulk source 052')
    })
  })

  it('surfaces integrity failures and disables writes', () => {
    const manifest = project('sources-hostile')
    withLiveDoc(manifest, (doc) => {
      const settings = getProjectSharedTypes(doc).settings
      settings.set('research-sources:v1:hostile', 'not-a-bucket')
      const html = renderToStaticMarkup(<SourcesPanel project={manifest} />)
      expect(html).toContain('research source record(s) failed validation')
      expect(html).toContain('disabled')
    })
  })
})
