import { useCallback, useSyncExternalStore } from 'react'
import type * as Y from 'yjs'
import { subscribeAutomationProjectDocument } from './workspaceAutomationRegistry'

// Yjs emits 'update' synchronously while a write batch is still unwinding.
// Calling setState from that event re-enters React mid-commit; with several
// components subscribed to one document, React 18 commits work it then
// abandons, leaving dead DOM behind (one stacked turns+generator pair per
// write in the scenario detail). Every revision subscription therefore goes
// through this external store, which coalesces notifications onto a
// microtask so React always renders after the write batch, from a
// consistent document.

interface DocStore {
  revision: number
  queued: boolean
  listeners: Set<() => void>
  detach: (() => void) | null
}

const docStores = new WeakMap<Y.Doc, DocStore>()

function docStore(doc: Y.Doc): DocStore {
  let store = docStores.get(doc)
  if (!store) {
    store = { revision: 0, queued: false, listeners: new Set(), detach: null }
    docStores.set(doc, store)
  }
  return store
}

function scheduleDocNotify(store: DocStore): void {
  store.revision += 1
  if (store.queued) return
  store.queued = true
  queueMicrotask(() => {
    store.queued = false
    for (const listener of [...store.listeners]) listener()
  })
}

function attachDoc(doc: Y.Doc, store: DocStore): void {
  if (store.detach) return
  const onUpdate = () => scheduleDocNotify(store)
  doc.on('update', onUpdate)
  store.detach = () => {
    doc.off('update', onUpdate)
    store.detach = null
  }
}

/**
 * Wrap a Yjs observer callback so it never runs synchronously inside the
 * write transaction: invocations coalesce onto one microtask. Use this for
 * every `observe`/`observeDeep` whose callback (directly or through a called
 * function) sets React state.
 */
export function coalesceYObserver(fn: () => void): () => void {
  let queued = false
  return () => {
    if (queued) return
    queued = true
    queueMicrotask(() => {
      queued = false
      fn()
    })
  }
}

export function subscribeYDocRevision(doc: Y.Doc, listener: () => void): () => void {
  const store = docStore(doc)
  store.listeners.add(listener)
  attachDoc(doc, store)
  return () => {
    store.listeners.delete(listener)
    if (store.listeners.size === 0) store.detach?.()
  }
}

export function readYDocRevision(doc: Y.Doc | null): number {
  return doc ? docStore(doc).revision : 0
}

/** Coalesced revision counter for one Yjs document (or null). */
export function useYDocRevision(doc: Y.Doc | null): number {
  // useSyncExternalStore resubscribes whenever the subscribe function changes
  // identity, so both callbacks must be stable per doc — an inline arrow here
  // tears the store down and rebuilds it on every render.
  const subscribe = useCallback(
    (notifyReact: () => void) => (doc ? subscribeYDocRevision(doc, notifyReact) : () => {}),
    [doc],
  )
  const read = useCallback(() => readYDocRevision(doc), [doc])
  return useSyncExternalStore(subscribe, read, read)
}

interface ProjectStore {
  snapshot: { doc: Y.Doc | null; revision: number }
  revision: number
  queued: boolean
  listeners: Set<() => void>
  teardown: () => void
}

const projectStores = new Map<string, ProjectStore>()

function projectStore(projectId: string): ProjectStore {
  let store = projectStores.get(projectId)
  if (store) return store
  const created: ProjectStore = {
    snapshot: { doc: null, revision: 0 },
    revision: 0,
    queued: false,
    listeners: new Set(),
    teardown: () => {},
  }
  store = created
  let activeDoc: Y.Doc | null = null
  const bump = () => {
    created.revision += 1
    if (created.queued) return
    created.queued = true
    queueMicrotask(() => {
      created.queued = false
      created.snapshot = { doc: activeDoc, revision: created.revision }
      for (const listener of [...created.listeners]) listener()
    })
  }
  const onUpdate = () => bump()
  const unsubscribe = subscribeAutomationProjectDocument(projectId, (next) => {
    if (next === activeDoc) return
    activeDoc?.off('update', onUpdate)
    activeDoc = next
    next?.on('update', onUpdate)
    bump()
  })
  // The registry callback above runs synchronously on subscribe, so the
  // snapshot must reflect the current document before the first render reads
  // it; the queued microtask only re-notifies.
  created.snapshot = { doc: activeDoc, revision: created.revision }
  created.teardown = () => {
    activeDoc?.off('update', onUpdate)
    unsubscribe()
    projectStores.delete(projectId)
  }
  projectStores.set(projectId, created)
  return created
}

export function subscribeProjectDocRevision(projectId: string, listener: () => void): () => void {
  const store = projectStore(projectId)
  store.listeners.add(listener)
  return () => {
    store.listeners.delete(listener)
    if (store.listeners.size === 0) store.teardown()
  }
}

export function readProjectDocSnapshot(projectId: string): { doc: Y.Doc | null; revision: number } {
  return projectStore(projectId).snapshot
}

/** Coalesced { doc, revision } for a project's live automation document. */
export function useProjectDocRevision(projectId: string): { doc: Y.Doc | null; revision: number } {
  // Same stability requirement as useYDocRevision, and sharper here: an
  // unstable subscribe would tear the store down and recreate it (new
  // snapshot identity, re-notify) on every render — an infinite update loop.
  const subscribe = useCallback(
    (notifyReact: () => void) => subscribeProjectDocRevision(projectId, notifyReact),
    [projectId],
  )
  const read = useCallback(() => readProjectDocSnapshot(projectId), [projectId])
  return useSyncExternalStore(subscribe, read, read)
}
