import { describe, expect, it } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import * as Y from 'yjs'
import { registerAutomationProjectDocument } from './workspaceAutomationRegistry'
import {
  readProjectDocSnapshot,
  readYDocRevision,
  subscribeProjectDocRevision,
  subscribeYDocRevision,
  useProjectDocRevision,
  useYDocRevision,
} from './docRevision'

const flushMicrotasks = () => new Promise<void>((resolve) => setTimeout(resolve, 0))

describe('doc revision store', () => {
  it('never notifies synchronously from a document write', () => {
    const doc = new Y.Doc()
    const calls: number[] = []
    const unsubscribe = subscribeYDocRevision(doc, () => calls.push(readYDocRevision(doc)))
    doc.transact(() => {
      const shared = doc.getMap('shared')
      shared.set('a', 1)
      shared.set('b', 2)
    })
    expect(calls).toEqual([])
    unsubscribe()
  })

  it('coalesces several write transactions into one notification per microtask turn', async () => {
    const doc = new Y.Doc()
    let calls = 0
    const unsubscribe = subscribeYDocRevision(doc, () => {
      calls += 1
    })
    doc.getMap('shared').set('a', 1)
    doc.getMap('shared').set('b', 2)
    expect(calls).toBe(0)
    await flushMicrotasks()
    expect(calls).toBe(1)
    expect(readYDocRevision(doc)).toBe(2)
    unsubscribe()
  })

  it('stops notifying after the last subscriber detaches', async () => {
    const doc = new Y.Doc()
    let calls = 0
    const unsubscribe = subscribeYDocRevision(doc, () => {
      calls += 1
    })
    doc.getMap('shared').set('a', 1)
    await flushMicrotasks()
    expect(calls).toBe(1)
    unsubscribe()
    doc.getMap('shared').set('b', 2)
    await flushMicrotasks()
    expect(calls).toBe(1)
  })

  it('renders useYDocRevision under static markup with the current revision', () => {
    const doc = new Y.Doc()
    const unsubscribe = subscribeYDocRevision(doc, () => {})
    doc.getMap('shared').set('a', 1)
    const Probe = () => createElement('span', null, `revision:${useYDocRevision(doc)}`)
    expect(renderToStaticMarkup(createElement(Probe))).toContain('revision:1')
    unsubscribe()
  })

  it('settles after unsubscribe-and-resubscribe churn instead of notifying forever', async () => {
    // React resubscribes a useSyncExternalStore hook whenever its subscribe
    // function changes; the packaged 0.1.28 build crashed with React error
    // #185 because each cycle tore the project store down, recreated it, and
    // queued a notification with a fresh snapshot identity.
    const doc = new Y.Doc()
    const unregister = registerAutomationProjectDocument('churn-project', doc)
    let notifications = 0
    let unsubscribe = subscribeProjectDocRevision('churn-project', () => {
      notifications += 1
    })
    await flushMicrotasks()
    const settled = notifications
    const snapshotBefore = readProjectDocSnapshot('churn-project')
    for (let cycle = 0; cycle < 5; cycle += 1) {
      unsubscribe()
      unsubscribe = subscribeProjectDocRevision('churn-project', () => {
        notifications += 1
      })
      await flushMicrotasks()
    }
    expect(notifications - settled).toBeLessThanOrEqual(5)
    expect(readProjectDocSnapshot('churn-project').doc).toBe(snapshotBefore.doc)
    unsubscribe()
    unregister()
  })

  it('seeds useProjectDocRevision with the registered document before the first read', () => {
    const doc = new Y.Doc()
    const unregister = registerAutomationProjectDocument('doc-revision-project', doc)
    const Probe = () => {
      const snapshot = useProjectDocRevision('doc-revision-project')
      return createElement('span', null, snapshot.doc === doc ? 'live' : 'missing')
    }
    expect(renderToStaticMarkup(createElement(Probe))).toContain('live')
    unregister()
  })
})
