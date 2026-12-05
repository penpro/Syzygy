import { createBinding, syncLexicalUpdateToYjs, syncYjsChangesToLexical, type Provider } from '@lexical/yjs'
import { $createParagraphNode, $getRoot, $nodesOfType, createEditor, type LexicalEditor } from 'lexical'
import { describe, expect, it } from 'vitest'
import * as Y from 'yjs'
import { createResearchSource, editResearchSource, setResearchSourceArchived } from '../researchSourceModel'
import { sourceReferenceLabel } from '../SourceReferenceContext'
import { MemoryProjectHub, MemoryProjectProvider } from '../memoryProvider'
import {
  $createSourceReferenceNode,
  SourceReferenceNode,
  type SerializedSourceReferenceNode,
} from './SourceReferenceNode'

function editor(namespace = 'syzygy-source-reference-test') {
  return createEditor({ namespace, nodes: [SourceReferenceNode], onError(error) { throw error } })
}

function bind(target: LexicalEditor, provider: MemoryProjectProvider) {
  const lexicalProvider = provider as unknown as Provider
  const docs = new Map<string, Y.Doc>([['source-reference-document', provider.doc]])
  const binding = createBinding(target, lexicalProvider, 'source-reference-document', provider.doc, docs)
  const sharedRoot = binding.root.getSharedType()
  const onRemote: Parameters<typeof sharedRoot.observeDeep>[0] = (events, transaction) => {
    if (transaction.origin !== binding) syncYjsChangesToLexical(binding, lexicalProvider, events, false)
  }
  sharedRoot.observeDeep(onRemote)
  const removeUpdate = target.registerUpdateListener(
    ({ prevEditorState, editorState, dirtyElements, dirtyLeaves, normalizedNodes, tags }) => {
      syncLexicalUpdateToYjs(
        binding, lexicalProvider, prevEditorState, editorState, dirtyElements, dirtyLeaves, normalizedNodes, tags,
      )
    },
  )
  return () => { sharedRoot.unobserveDeep(onRemote); removeUpdate() }
}

describe('source reference node', () => {
  it('round-trips only stable identity and fails closed without it', () => {
    const source = editor()
    source.update(() => {
      $getRoot().append($createParagraphNode().append($createSourceReferenceNode('source-brief')))
    }, { discrete: true })
    const serialized = source.getEditorState().toJSON()
    const child = (serialized.root.children[0] as unknown as { children: SerializedSourceReferenceNode[] }).children[0]
    expect(child).toMatchObject({ type: 'source-reference', version: 1, sourceId: 'source-brief' })
    expect(JSON.stringify(child)).not.toContain('title')
    expect(JSON.stringify(child)).not.toContain('locator')

    const restored = editor('syzygy-source-reference-restored')
    restored.setEditorState(restored.parseEditorState(serialized))
    restored.getEditorState().read(() => {
      const node = $nodesOfType(SourceReferenceNode)[0]
      expect(node.getSourceId()).toBe('source-brief')
      expect(node.getTextContent()).toBe('[source:source-brief]')
    })
    expect(() => SourceReferenceNode.importJSON({ ...child, sourceId: '' })).toThrow('stable sourceId')
  })

  it('projects live title, archived, and missing states without changing the persisted link', () => {
    const doc = new Y.Doc()
    const settings = doc.getMap('settings')
    expect(sourceReferenceLabel([], 'source-brief')).toEqual({
      label: 'Missing source · source-brief', missing: true, archived: false,
    })
    const created = createResearchSource(settings, {
      sourceId: 'source-brief', eventId: 'create-brief', title: 'Original brief', kind: 'publication',
      locator: '', note: '', authorId: 'researcher-a', timestamp: 1,
    })
    expect(sourceReferenceLabel([created], created.id)).toEqual({
      label: 'Original brief', missing: false, archived: false,
    })
    const edited = editResearchSource(settings, {
      sourceId: created.id, eventId: 'edit-brief', expectedCurrentEventId: created.currentEventId,
      title: 'Renamed brief', kind: 'publication', locator: '', note: '', authorId: 'researcher-a', timestamp: 2,
    })
    expect(sourceReferenceLabel([edited], created.id)).toEqual({
      label: 'Renamed brief', missing: false, archived: false,
    })
    const archived = setResearchSourceArchived(settings, {
      sourceId: created.id, eventId: 'archive-brief', expectedCurrentEventId: edited.currentEventId,
      archived: true, authorId: 'researcher-a', timestamp: 3,
    })
    expect(sourceReferenceLabel([archived], created.id)).toEqual({
      label: 'Renamed brief', missing: false, archived: true,
    })
    expect(archived.id).toBe(created.id)
  })

  it('converges the stable citation across two Yjs-bound editors', async () => {
    const hub = new MemoryProjectHub()
    const leftProvider = new MemoryProjectProvider(new Y.Doc({ guid: 'source-reference-document' }), hub)
    const rightProvider = new MemoryProjectProvider(new Y.Doc({ guid: 'source-reference-document' }), hub)
    const left = editor('source-reference-left')
    const right = editor('source-reference-right')
    const unbindLeft = bind(left, leftProvider)
    const unbindRight = bind(right, rightProvider)
    try {
      leftProvider.connect()
      rightProvider.connect()
      left.update(() => {
        $getRoot().append($createParagraphNode().append($createSourceReferenceNode('source-shared')))
      }, { discrete: true })
      await new Promise((resolve) => setTimeout(resolve, 20))
      const inspect = (target: LexicalEditor) => target.getEditorState().read(
        () => $nodesOfType(SourceReferenceNode).map((node) => node.getSourceId()),
      )
      expect(inspect(left)).toEqual(['source-shared'])
      expect(inspect(right)).toEqual(inspect(left))
    } finally {
      unbindLeft()
      unbindRight()
      await Promise.all([leftProvider.destroy(), rightProvider.destroy()])
    }
  })
})
