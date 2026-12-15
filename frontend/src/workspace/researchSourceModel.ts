import * as Y from 'yjs'

export const RESEARCH_SOURCE_SCHEMA_VERSION = 1 as const
export type ResearchSourceAction = 'create' | 'edit' | 'archive' | 'restore'
export type ResearchSourceKind = 'web' | 'file' | 'publication' | 'dataset' | 'other'
export const RESEARCH_SOURCE_KINDS: readonly ResearchSourceKind[] = ['web', 'file', 'publication', 'dataset', 'other']

export interface ResearchSourceEvent {
  schemaVersion: typeof RESEARCH_SOURCE_SCHEMA_VERSION
  eventId: string
  sourceId: string
  action: ResearchSourceAction
  title: string
  kind: ResearchSourceKind
  locator: string
  note: string
  authorId: string
  timestamp: number
  parentEventId: string | null
}

export interface ResearchSource {
  id: string
  title: string
  kind: ResearchSourceKind
  locator: string
  note: string
  archived: boolean
  createdBy: string
  createdAt: number
  currentEventId: string
  lastActionBy: string
  lastActionAt: number
  events: ResearchSourceEvent[]
}

export interface CreateResearchSourceInput {
  sourceId: string
  eventId: string
  title: string
  kind: ResearchSourceKind
  locator: string
  note: string
  authorId: string
  timestamp: number
}

export interface EditResearchSourceInput extends CreateResearchSourceInput {
  expectedCurrentEventId: string
}

export interface SetResearchSourceArchivedInput {
  sourceId: string
  eventId: string
  expectedCurrentEventId: string
  archived: boolean
  authorId: string
  timestamp: number
}

const SOURCE_PREFIX = 'research-sources:v1:'
const MAX_BUCKETS = 20_000
const MAX_EVENTS = 100_000
const MAX_TITLE = 200
const MAX_BODY = 2_000

const stableId = (value: unknown, max = 200): value is string =>
  typeof value === 'string' && value.length <= max && /^[A-Za-z0-9][A-Za-z0-9._:@-]*$/.test(value)
const validTimestamp = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value >= 0
const validTitle = (value: unknown): value is string =>
  typeof value === 'string' && value.trim().length > 0 && value.length <= MAX_TITLE && !/[\u0000-\u001f\u007f]/.test(value)
const validBody = (value: unknown): value is string =>
  typeof value === 'string' && value.length <= MAX_BODY && !/[\u0000-\u001f\u007f]/.test(value)
const validKind = (value: unknown): value is ResearchSourceKind =>
  typeof value === 'string' && (RESEARCH_SOURCE_KINDS as readonly string[]).includes(value)
const exactKeys = (value: object, expected: string[]) =>
  Object.keys(value).sort().join(',') === [...expected].sort().join(',')
const exactYKeys = (value: Y.Map<unknown>, expected: string[]) =>
  Array.from(value.keys()).sort().join(',') === [...expected].sort().join(',')
const peerKey = (collection: Y.Map<unknown>, publicId: string) => `${collection.doc?.clientID ?? 'detached'}:${publicId}`
const transact = (collection: Y.Map<unknown>, operation: () => void) => {
  if (collection.doc) collection.doc.transact(operation, 'syzygy-research-sources')
  else operation()
}
const prefixedEntries = (collection: Y.Map<unknown>) =>
  Array.from(collection.entries()).filter(([key]) => key.startsWith(SOURCE_PREFIX))
const eventOrder = (left: ResearchSourceEvent, right: ResearchSourceEvent) =>
  left.timestamp - right.timestamp || left.eventId.localeCompare(right.eventId) || left.authorId.localeCompare(right.authorId)

function validSourceEvent(value: unknown): value is ResearchSourceEvent {
  if (!value || typeof value !== 'object' || Array.isArray(value) || !exactKeys(value, [
    'schemaVersion', 'eventId', 'sourceId', 'action', 'title', 'kind', 'locator', 'note', 'authorId', 'timestamp', 'parentEventId',
  ])) return false
  const event = value as Partial<ResearchSourceEvent>
  return event.schemaVersion === RESEARCH_SOURCE_SCHEMA_VERSION && stableId(event.eventId) &&
    stableId(event.sourceId) &&
    (event.action === 'create' || event.action === 'edit' || event.action === 'archive' || event.action === 'restore') &&
    validTitle(event.title) && validKind(event.kind) && validBody(event.locator) && validBody(event.note) &&
    stableId(event.authorId) && validTimestamp(event.timestamp) &&
    (event.parentEventId === null || stableId(event.parentEventId)) &&
    (event.action === 'create' ? event.parentEventId === null : event.parentEventId !== null)
}

function sourceEvents(collection: Y.Map<unknown>, sourceId: string): ResearchSourceEvent[] | null {
  const buckets = prefixedEntries(collection).filter(([, value]) =>
    value instanceof Y.Map && value.get('sourceId') === sourceId,
  ) as Array<[string, Y.Map<unknown>]>
  const raw: ResearchSourceEvent[] = []
  for (const [, bucket] of buckets) {
    if (!exactYKeys(bucket, ['sourceId', 'events'])) return null
    const events = bucket.get('events')
    if (!(events instanceof Y.Map)) return null
    for (const event of events.values()) {
      if (!validSourceEvent(event) || event.sourceId !== sourceId) return null
      raw.push(event)
      if (raw.length > MAX_EVENTS) return null
    }
  }
  const unique = new Map<string, ResearchSourceEvent>()
  for (const event of raw) {
    const previous = unique.get(event.eventId)
    if (previous && JSON.stringify(previous) !== JSON.stringify(event)) return null
    unique.set(event.eventId, event)
  }
  return Array.from(unique.values())
}

function projectLineage(events: ResearchSourceEvent[]): { root: ResearchSourceEvent; current: ResearchSourceEvent } | null {
  const roots = events.filter((event) => event.action === 'create' && event.parentEventId === null)
  if (roots.length !== 1) return null
  const byId = new Map(events.map((event) => [event.eventId, event]))
  if (byId.size !== events.length) return null
  for (const event of events) {
    if (event === roots[0]) continue
    if (!event.parentEventId || !byId.has(event.parentEventId)) return null
    const seen = new Set<string>()
    let cursor: ResearchSourceEvent | undefined = event
    while (cursor?.parentEventId) {
      if (seen.has(cursor.eventId)) return null
      seen.add(cursor.eventId)
      cursor = byId.get(cursor.parentEventId)
    }
    if (cursor?.eventId !== roots[0].eventId) return null
  }
  const parentIds = new Set(events.flatMap((event) => event.parentEventId ? [event.parentEventId] : []))
  const leaves = events.filter((event) => !parentIds.has(event.eventId)).sort(eventOrder)
  return leaves.length ? { root: roots[0], current: leaves[leaves.length - 1] } : null
}

function appendSourceEvent(collection: Y.Map<unknown>, event: ResearchSourceEvent): void {
  const existing = sourceEvents(collection, event.sourceId)
  if (existing === null) throw new Error('Research source history is invalid')
  const replay = existing.find((candidate) => candidate.eventId === event.eventId)
  if (replay) {
    if (JSON.stringify(replay) !== JSON.stringify(event)) throw new Error('Research source event ID was reused')
    return
  }
  if (existing.length >= MAX_EVENTS) throw new Error('Research source history limit reached')
  const bucketKey = `${SOURCE_PREFIX}${peerKey(collection, event.sourceId)}`
  let bucket = collection.get(bucketKey)
  if (bucket !== undefined && (!(bucket instanceof Y.Map) || bucket.get('sourceId') !== event.sourceId)) {
    throw new Error('Research source bucket identity conflict')
  }
  if (!(bucket instanceof Y.Map)) {
    if (prefixedEntries(collection).length >= MAX_BUCKETS) throw new Error('Research source bucket limit reached')
    bucket = new Y.Map<unknown>()
    const events = new Y.Map<ResearchSourceEvent>()
    transact(collection, () => {
      ;(bucket as Y.Map<unknown>).set('sourceId', event.sourceId)
      ;(bucket as Y.Map<unknown>).set('events', events)
      events.set(peerKey(collection, event.eventId), event)
      collection.set(bucketKey, bucket)
    })
  } else {
    const events = bucket.get('events')
    if (!(events instanceof Y.Map)) throw new Error('Research source history is invalid')
    transact(collection, () => events.set(peerKey(collection, event.eventId), event))
  }
}

export function readResearchSource(settings: Y.Map<unknown>, sourceId: string): ResearchSource | null {
  if (!stableId(sourceId)) return null
  const events = sourceEvents(settings, sourceId)
  if (events === null || events.length === 0) return null
  const lineage = projectLineage(events)
  if (!lineage) return null
  return {
    id: sourceId,
    title: lineage.current.title,
    kind: lineage.current.kind,
    locator: lineage.current.locator,
    note: lineage.current.note,
    archived: lineage.current.action === 'archive',
    createdBy: lineage.root.authorId,
    createdAt: lineage.root.timestamp,
    currentEventId: lineage.current.eventId,
    lastActionBy: lineage.current.authorId,
    lastActionAt: lineage.current.timestamp,
    events: [...events].sort(eventOrder).map((event) => ({ ...event })),
  }
}

export function readResearchSourceEvent(
  settings: Y.Map<unknown>,
  sourceId: string,
  eventId: string,
): ResearchSourceEvent | null {
  const source = readResearchSource(settings, sourceId)
  if (!source || !stableId(eventId)) return null
  const event = source.events.find((candidate) => candidate.eventId === eventId)
  return event ? { ...event } : null
}

/** Exact, versioned JSON envelope used for durable source-event hashes. */
export function canonicalResearchSourceEvent(event: ResearchSourceEvent): string {
  if (!validSourceEvent(event)) throw new Error('Research source event is invalid')
  return JSON.stringify({
    schemaVersion: event.schemaVersion,
    eventId: event.eventId,
    sourceId: event.sourceId,
    action: event.action,
    title: event.title,
    kind: event.kind,
    locator: event.locator,
    note: event.note,
    authorId: event.authorId,
    timestamp: event.timestamp,
    parentEventId: event.parentEventId,
  })
}

export async function researchSourceEventSha256(event: ResearchSourceEvent): Promise<string> {
  const bytes = new TextEncoder().encode(canonicalResearchSourceEvent(event))
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))
  let binary = ''
  for (const byte of digest) binary += String.fromCharCode(byte)
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '')
}

/**
 * Count semantic `[source:<stable-id>]` citations in one draft projection. The
 * pattern is exactly the automation inline-parser form, so chips and typed
 * citation markers count identically; malformed or overlong IDs never match.
 */
export function countSourceCitations(text: string): Map<string, number> {
  const counts = new Map<string, number>()
  if (typeof text !== 'string') return counts
  for (const match of text.matchAll(/\[source:([A-Za-z0-9][A-Za-z0-9._:@-]{0,199})\]/g)) {
    counts.set(match[1], (counts.get(match[1]) ?? 0) + 1)
  }
  return counts
}

export function listResearchSources(settings: Y.Map<unknown>): ResearchSource[] {
  const ids = Array.from(new Set(prefixedEntries(settings).flatMap(([, value]) =>
    value instanceof Y.Map && stableId(value.get('sourceId')) ? [value.get('sourceId') as string] : [],
  ))).sort()
  return ids.flatMap((id) => readResearchSource(settings, id) ?? [])
}

export function createResearchSource(settings: Y.Map<unknown>, input: CreateResearchSourceInput): ResearchSource {
  if (!stableId(input.sourceId) || !stableId(input.eventId) || !validTitle(input.title) || !validKind(input.kind) ||
    !validBody(input.locator) || !validBody(input.note) || !stableId(input.authorId) || !validTimestamp(input.timestamp)) {
    throw new Error('Invalid research source')
  }
  const event: ResearchSourceEvent = {
    schemaVersion: RESEARCH_SOURCE_SCHEMA_VERSION, eventId: input.eventId, sourceId: input.sourceId,
    action: 'create', title: input.title, kind: input.kind, locator: input.locator, note: input.note,
    authorId: input.authorId, timestamp: input.timestamp, parentEventId: null,
  }
  const existing = sourceEvents(settings, input.sourceId)
  if (existing === null) throw new Error('Research source history is invalid')
  const replay = existing.find((candidate) => candidate.eventId === input.eventId)
  if (!replay && existing.length > 0) throw new Error('Research source already exists')
  appendSourceEvent(settings, event)
  const source = readResearchSource(settings, input.sourceId)
  if (!source) throw new Error('Research source history is invalid')
  return source
}

export function editResearchSource(settings: Y.Map<unknown>, input: EditResearchSourceInput): ResearchSource {
  if (!stableId(input.sourceId) || !stableId(input.eventId) || !stableId(input.expectedCurrentEventId) ||
    !validTitle(input.title) || !validKind(input.kind) || !validBody(input.locator) || !validBody(input.note) ||
    !stableId(input.authorId) || !validTimestamp(input.timestamp)) {
    throw new Error('Invalid research source edit')
  }
  const current = readResearchSource(settings, input.sourceId)
  if (!current) throw new Error('Research source not found or invalid')
  const event: ResearchSourceEvent = {
    schemaVersion: RESEARCH_SOURCE_SCHEMA_VERSION, eventId: input.eventId, sourceId: input.sourceId,
    action: 'edit', title: input.title, kind: input.kind, locator: input.locator, note: input.note,
    authorId: input.authorId, timestamp: input.timestamp, parentEventId: input.expectedCurrentEventId,
  }
  const replay = current.events.find((candidate) => candidate.eventId === input.eventId)
  if (replay) { appendSourceEvent(settings, event); return readResearchSource(settings, input.sourceId)! }
  if (current.currentEventId !== input.expectedCurrentEventId) throw new Error('Research source revision conflict')
  if (current.archived) throw new Error('Restore this source before editing it')
  appendSourceEvent(settings, event)
  return readResearchSource(settings, input.sourceId)!
}

export function setResearchSourceArchived(settings: Y.Map<unknown>, input: SetResearchSourceArchivedInput): ResearchSource {
  if (!stableId(input.sourceId) || !stableId(input.eventId) || !stableId(input.expectedCurrentEventId) ||
    typeof input.archived !== 'boolean' || !stableId(input.authorId) || !validTimestamp(input.timestamp)) {
    throw new Error('Invalid research source archive change')
  }
  const current = readResearchSource(settings, input.sourceId)
  if (!current) throw new Error('Research source not found or invalid')
  const event: ResearchSourceEvent = {
    schemaVersion: RESEARCH_SOURCE_SCHEMA_VERSION, eventId: input.eventId, sourceId: input.sourceId,
    action: input.archived ? 'archive' : 'restore', title: current.title, kind: current.kind,
    locator: current.locator, note: current.note, authorId: input.authorId, timestamp: input.timestamp,
    parentEventId: input.expectedCurrentEventId,
  }
  const replay = current.events.find((candidate) => candidate.eventId === input.eventId)
  if (replay) { appendSourceEvent(settings, event); return readResearchSource(settings, input.sourceId)! }
  if (current.currentEventId !== input.expectedCurrentEventId) throw new Error('Research source revision conflict')
  if (current.archived === input.archived) throw new Error(`Research source is already ${input.archived ? 'archived' : 'active'}`)
  appendSourceEvent(settings, event)
  return readResearchSource(settings, input.sourceId)!
}

export function inspectResearchSources(settings: Y.Map<unknown>) {
  const entries = prefixedEntries(settings)
  const validBucket = (value: unknown): value is Y.Map<unknown> => value instanceof Y.Map &&
    exactYKeys(value, ['sourceId', 'events']) && stableId(value.get('sourceId')) && value.get('events') instanceof Y.Map
  const invalidBuckets = entries.filter(([, value]) => !validBucket(value)).length
  const sourceIds = Array.from(new Set(entries.flatMap(([, value]) =>
    validBucket(value) ? [value.get('sourceId') as string] : [],
  )))
  const sources = sourceIds.flatMap((id) => readResearchSource(settings, id) ?? [])
  const invalidSources = sourceIds.length - sources.length
  const invalidRecords = invalidBuckets + invalidSources
  const issues: string[] = []
  if (invalidRecords) issues.push(`${invalidRecords} research source record(s) failed validation`)
  return {
    healthy: issues.length === 0,
    sourceCount: sources.length,
    archivedCount: sources.filter((source) => source.archived).length,
    invalidRecords,
    issues,
  }
}
