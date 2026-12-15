import { describe, expect, it } from 'vitest'
import * as Y from 'yjs'
import { applyProjectUpdate, createProjectDocument, encodeProjectState, getProjectSharedTypes } from './projectModel'
import {
  canonicalResearchSourceEvent, countSourceCitations, createResearchSource, editResearchSource,
  inspectResearchSources, listResearchSources, readResearchSource, readResearchSourceEvent,
  researchSourceEventSha256, setResearchSourceArchived,
} from './researchSourceModel'
import { createProjectManifest } from './schema'

const manifest = createProjectManifest({ id: 'source-project', documentId: 'source-document', timestamp: 1 })
const shared = (doc: Y.Doc) => getProjectSharedTypes(doc)
const clone = (doc: Y.Doc) => {
  const copy = createProjectDocument(manifest)
  applyProjectUpdate(copy, encodeProjectState(doc))
  return copy
}
const merge = (base: Y.Doc, updates: Uint8Array[]) => {
  const merged = clone(base)
  updates.forEach((update) => applyProjectUpdate(merged, update))
  return merged
}
const permutations = (updates: Uint8Array[]) => Array.from({ length: 40 }, (_, seed) => {
  const ordered = seed % 2 ? [...updates].reverse() : [...updates]
  return seed % 3 ? ordered : [...ordered, ordered[0]]
})

describe('collaborative research sources', () => {
  it('reads back exact retained events and hashes them deterministically', async () => {
    const doc = createProjectDocument(manifest)
    const created = createResearchSource(shared(doc).settings, {
      sourceId: 'hash-source', eventId: 'hash-create', title: 'Hashed source', kind: 'web',
      locator: 'https://example.org', note: 'Hash fixture', authorId: 'alice', timestamp: 7,
    })
    const event = readResearchSourceEvent(shared(doc).settings, 'hash-source', 'hash-create')
    expect(event).toEqual(created.events[0])
    expect(readResearchSourceEvent(shared(doc).settings, 'hash-source', 'missing-event')).toBeNull()
    expect(readResearchSourceEvent(shared(doc).settings, 'missing-source', 'hash-create')).toBeNull()
    if (!event) throw new Error('Source event fixture missing')
    const first = await researchSourceEventSha256(event)
    expect(first).toMatch(/^[A-Za-z0-9_-]{43}$/)
    await expect(researchSourceEventSha256({ ...event })).resolves.toBe(first)
    await expect(researchSourceEventSha256({ ...event, title: 'Changed' })).resolves.not.toBe(first)
    expect(() => canonicalResearchSourceEvent({ ...event, authorId: '' })).toThrow('Research source event is invalid')
  })

  it('counts exact semantic citations per source and ignores malformed markers', () => {
    const counts = countSourceCitations([
      'Intro cites [source:brief] and later [source:brief] again.',
      'A second source [source:memo-2019] appears once.',
      'Malformed markers never count: [source:], [source: brief], [source:bad id],',
      `[scenario:brief], [source:${'x'.repeat(201)}], and plain text.`,
    ].join('\n'))
    expect(counts.get('brief')).toBe(2)
    expect(counts.get('memo-2019')).toBe(1)
    expect(counts.size).toBe(2)
    expect(countSourceCitations('').size).toBe(0)
  })

  it('creates, edits, archives, and restores a source with immutable history', () => {
    const doc = createProjectDocument(manifest)
    const created = createResearchSource(shared(doc).settings, {
      sourceId: 'aclu-brief', eventId: 'create-aclu', title: 'ACLU amicus brief', kind: 'publication',
      locator: 'https://example.org/brief.pdf', note: 'Primary legal argument', authorId: 'alice', timestamp: 3,
    })
    expect(created).toMatchObject({
      id: 'aclu-brief', title: 'ACLU amicus brief', kind: 'publication', archived: false, createdBy: 'alice',
    })
    expect(createResearchSource(shared(doc).settings, {
      sourceId: 'aclu-brief', eventId: 'create-aclu', title: 'ACLU amicus brief', kind: 'publication',
      locator: 'https://example.org/brief.pdf', note: 'Primary legal argument', authorId: 'alice', timestamp: 3,
    }).events).toHaveLength(1)

    const edited = editResearchSource(shared(doc).settings, {
      sourceId: 'aclu-brief', eventId: 'edit-aclu', expectedCurrentEventId: created.currentEventId,
      title: 'ACLU amicus brief (2024)', kind: 'publication', locator: 'https://example.org/brief-2024.pdf',
      note: '', authorId: 'bob', timestamp: 4,
    })
    expect(edited).toMatchObject({
      title: 'ACLU amicus brief (2024)', note: '', lastActionBy: 'bob',
      events: [{ action: 'create' }, { action: 'edit' }],
    })

    const archived = setResearchSourceArchived(shared(doc).settings, {
      sourceId: 'aclu-brief', eventId: 'archive-aclu', expectedCurrentEventId: edited.currentEventId,
      archived: true, authorId: 'alice', timestamp: 5,
    })
    expect(archived).toMatchObject({ archived: true, title: 'ACLU amicus brief (2024)' })
    expect(() => setResearchSourceArchived(shared(doc).settings, {
      sourceId: 'aclu-brief', eventId: 'archive-again', expectedCurrentEventId: archived.currentEventId,
      archived: true, authorId: 'alice', timestamp: 6,
    })).toThrow('already archived')
    expect(() => editResearchSource(shared(doc).settings, {
      sourceId: 'aclu-brief', eventId: 'edit-archived', expectedCurrentEventId: archived.currentEventId,
      title: 'Blocked edit', kind: 'publication', locator: '', note: '', authorId: 'alice', timestamp: 6,
    })).toThrow('Restore this source')

    const restored = setResearchSourceArchived(shared(doc).settings, {
      sourceId: 'aclu-brief', eventId: 'restore-aclu', expectedCurrentEventId: archived.currentEventId,
      archived: false, authorId: 'alice', timestamp: 7,
    })
    expect(restored).toMatchObject({ archived: false, events: [
      { action: 'create' }, { action: 'edit' }, { action: 'archive' }, { action: 'restore' },
    ] })
    expect(inspectResearchSources(shared(doc).settings)).toMatchObject({
      healthy: true, sourceCount: 1, archivedCount: 0, invalidRecords: 0,
    })
  })

  it('fails closed on invalid inputs, duplicate creation, and stale revisions', () => {
    const doc = createProjectDocument(manifest)
    const settings = shared(doc).settings
    expect(() => createResearchSource(settings, {
      sourceId: 'bad', eventId: 'create-bad', title: '   ', kind: 'web', locator: '', note: '',
      authorId: 'alice', timestamp: 1,
    })).toThrow('Invalid research source')
    expect(() => createResearchSource(settings, {
      sourceId: 'bad', eventId: 'create-bad', title: 'Control\u0007char', kind: 'web', locator: '', note: '',
      authorId: 'alice', timestamp: 1,
    })).toThrow('Invalid research source')
    expect(() => createResearchSource(settings, {
      sourceId: 'bad', eventId: 'create-bad', title: 'Ok', kind: 'journal' as never, locator: '', note: '',
      authorId: 'alice', timestamp: 1,
    })).toThrow('Invalid research source')

    const created = createResearchSource(settings, {
      sourceId: 'census', eventId: 'create-census', title: 'Census data', kind: 'dataset',
      locator: '', note: '', authorId: 'alice', timestamp: 2,
    })
    expect(() => createResearchSource(settings, {
      sourceId: 'census', eventId: 'create-census-again', title: 'Census data', kind: 'dataset',
      locator: '', note: '', authorId: 'bob', timestamp: 3,
    })).toThrow('already exists')
    expect(() => editResearchSource(settings, {
      sourceId: 'census', eventId: 'edit-stale', expectedCurrentEventId: 'not-the-head',
      title: 'Census data 2020', kind: 'dataset', locator: '', note: '', authorId: 'bob', timestamp: 3,
    })).toThrow('revision conflict')
    expect(() => setResearchSourceArchived(settings, {
      sourceId: 'census', eventId: 'archive-stale', expectedCurrentEventId: 'not-the-head',
      archived: true, authorId: 'bob', timestamp: 3,
    })).toThrow('revision conflict')
    expect(readResearchSource(settings, 'census')?.currentEventId).toBe(created.currentEventId)
  })

  it('retains concurrent disconnected edits and selects one deterministic current state across deliveries', () => {
    const origin = createProjectDocument(manifest)
    const created = createResearchSource(shared(origin).settings, {
      sourceId: 'whitepaper', eventId: 'create-whitepaper', title: 'Whitepaper', kind: 'web',
      locator: 'https://example.org/wp', note: '', authorId: 'owner', timestamp: 2,
    })
    const left = clone(origin)
    const right = clone(origin)
    editResearchSource(shared(left).settings, {
      sourceId: 'whitepaper', eventId: 'edit-left', expectedCurrentEventId: created.currentEventId,
      title: 'Whitepaper v2', kind: 'web', locator: 'https://example.org/wp2', note: '', authorId: 'alice', timestamp: 3,
    })
    setResearchSourceArchived(shared(right).settings, {
      sourceId: 'whitepaper', eventId: 'archive-right', expectedCurrentEventId: created.currentEventId,
      archived: true, authorId: 'bob', timestamp: 3,
    })
    const updates = [encodeProjectState(left), encodeProjectState(right)]
    const projections = permutations(updates).map((ordered) => {
      const merged = merge(origin, ordered)
      const source = readResearchSource(shared(merged).settings, 'whitepaper')
      expect(source).not.toBeNull()
      expect(source!.events).toHaveLength(3)
      return `${source!.title}|${source!.archived}|${source!.currentEventId}`
    })
    expect(new Set(projections).size).toBe(1)
  })

  it('fails closed when disconnected creations collide on one source ID', () => {
    const left = createProjectDocument(manifest)
    const right = createProjectDocument(manifest)
    createResearchSource(shared(left).settings, {
      sourceId: 'collide', eventId: 'create-left', title: 'Left claim', kind: 'other',
      locator: '', note: '', authorId: 'alice', timestamp: 2,
    })
    createResearchSource(shared(right).settings, {
      sourceId: 'collide', eventId: 'create-right', title: 'Right claim', kind: 'other',
      locator: '', note: '', authorId: 'bob', timestamp: 2,
    })
    const merged = merge(left, [encodeProjectState(right)])
    expect(readResearchSource(shared(merged).settings, 'collide')).toBeNull()
    expect(listResearchSources(shared(merged).settings)).toEqual([])
    const inspection = inspectResearchSources(shared(merged).settings)
    expect(inspection.healthy).toBe(false)
    expect(inspection.invalidRecords).toBeGreaterThan(0)
    expect(() => editResearchSource(shared(merged).settings, {
      sourceId: 'collide', eventId: 'edit-collide', expectedCurrentEventId: 'create-left',
      title: 'Blocked', kind: 'other', locator: '', note: '', authorId: 'alice', timestamp: 3,
    })).toThrow('not found or invalid')
  })

  it('ignores hostile records without accepting them', () => {
    const doc = createProjectDocument(manifest)
    const settings = shared(doc).settings
    createResearchSource(settings, {
      sourceId: 'legit', eventId: 'create-legit', title: 'Legitimate', kind: 'file',
      locator: 'notes/interview.txt', note: '', authorId: 'alice', timestamp: 2,
    })
    settings.set('research-sources:v1:hostile', 'not-a-bucket')
    const hostileBucket = new Y.Map<unknown>()
    hostileBucket.set('sourceId', 'legit')
    hostileBucket.set('events', 'not-a-map')
    settings.set('research-sources:v1:hostile-2', hostileBucket)
    expect(readResearchSource(settings, 'legit')).toBeNull()
    const inspection = inspectResearchSources(settings)
    expect(inspection.healthy).toBe(false)
    expect(inspection.invalidRecords).toBeGreaterThan(0)
  })
})
