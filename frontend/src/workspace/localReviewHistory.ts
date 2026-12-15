import type * as Y from 'yjs'
import { getProjectSharedTypes, projectStateFingerprint } from './projectModel'
import {
  LOCAL_REVIEW_SCHEMA_VERSION,
  LOCAL_REVIEW_TASK_TYPE,
  MAX_LOCAL_REVIEW_DRAFT,
  MAX_LOCAL_REVIEW_OUTPUT,
  MAX_LOCAL_REVIEW_QUESTION,
  type LocalReviewRequest,
  type LocalReviewResult,
} from './localResearchTask'

/**
 * Shared immutable archives for bundled-engine reviews. This is a sibling of
 * the provider-review domain under its own `local-review:v1:` keys: peers on
 * builds that predate local reviews filter by prefix and never see these, so
 * their provider-review history stays healthy, while the strict parse below
 * keeps this domain fail-closed against tampered or colliding records.
 */
export const LOCAL_REVIEW_ARCHIVE_VERSION = 1 as const
export const LOCAL_REVIEW_PREFIX = 'local-review:v1:'
export const MAX_LOCAL_REVIEW_ARCHIVES = 256
export const MAX_LOCAL_REVIEW_ARCHIVE_BYTES = 8 * 1024 * 1024
export const MAX_LOCAL_REVIEW_HISTORY_BYTES = 32 * 1024 * 1024

export interface LocalReviewArchive {
  schemaVersion: typeof LOCAL_REVIEW_ARCHIVE_VERSION
  recordSha256: string
  runId: string
  projectId: string
  documentId: string
  sourceDocumentRevision: string
  researchRevisionAtSave: string
  request: LocalReviewRequest
  result: LocalReviewResult
  createdBy: {
    participantId: string
    displayName: string
  }
  createdAt: number
}

export interface SaveLocalReviewInput {
  expectedResearchRevision: string
  projectId: string
  documentId: string
  sourceDocumentRevision: string
  request: LocalReviewRequest
  result: LocalReviewResult
  participantId: string
  displayName: string
  createdAt: number
}

export interface LocalReviewSummary {
  runId: string
  recordSha256: string
  sourceDocumentRevision: string
  model: string
  createdBy: LocalReviewArchive['createdBy']
  createdAt: number
  durationMs: number
}

export interface LocalReviewHistoryInspection {
  healthy: boolean
  archiveCount: number
  items: LocalReviewSummary[]
  conflictedRunIds: string[]
  issues: string[]
  totalBytes: number
}

const SHA256_HEX = /^[a-f0-9]{64}$/
const STABLE_ID = /^[A-Za-z0-9][A-Za-z0-9._:@-]*$/
const RESEARCH_REVISION = /^[0-9]+(?:\.[0-9]+)*$/
const encoder = new TextEncoder()

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const exactKeys = (value: object, expected: string[]) =>
  Object.keys(value).sort().join(',') === [...expected].sort().join(',')

const boundedId = (value: unknown, max = 200): value is string =>
  typeof value === 'string' && value.length <= max && STABLE_ID.test(value)

const boundedText = (value: unknown, max: number, allowEmpty = false): value is string =>
  typeof value === 'string' && value.length <= max &&
  (allowEmpty || value.trim().length > 0) && !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value)

const jsonBytes = (value: unknown): number => {
  try {
    const serialized = JSON.stringify(value)
    return typeof serialized === 'string' ? encoder.encode(serialized).byteLength : Number.POSITIVE_INFINITY
  } catch {
    return Number.POSITIVE_INFINITY
  }
}

function canonicalJson(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value)
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`
  const record = value as Record<string, unknown>
  return `{${Object.keys(record).sort().map((key) => `${JSON.stringify(key)}:${canonicalJson(record[key])}`).join(',')}}`
}

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(value))
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('')
}

async function sha256Base64Url(value: string): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(value)))
  let binary = ''
  for (const byte of digest) binary += String.fromCharCode(byte)
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '')
}

function strictRequest(value: unknown): value is LocalReviewRequest {
  if (!isRecord(value) || !exactKeys(value, [
    'schemaVersion', 'runId', 'taskType', 'providerId', 'model', 'question',
    'developerInstructions', 'source', 'maxOutputTokens',
  ]) || value.schemaVersion !== LOCAL_REVIEW_SCHEMA_VERSION ||
    value.taskType !== LOCAL_REVIEW_TASK_TYPE || value.providerId !== 'local' ||
    !boundedId(value.runId) || !boundedText(value.model, 200) ||
    !boundedText(value.question, MAX_LOCAL_REVIEW_QUESTION) ||
    !boundedText(value.developerInstructions, 20_000) ||
    !Number.isSafeInteger(value.maxOutputTokens) || Number(value.maxOutputTokens) < 1 ||
    Number(value.maxOutputTokens) > 1_000_000) return false
  const source = value.source
  return isRecord(source) && exactKeys(source, ['snapshotId', 'label', 'excerpt']) &&
    boundedId(source.snapshotId, 512) && boundedText(source.label, 1_000) &&
    boundedText(source.excerpt, MAX_LOCAL_REVIEW_DRAFT)
}

function strictResult(value: unknown): value is LocalReviewResult {
  return isRecord(value) && exactKeys(value, [
    'schemaVersion', 'runId', 'providerId', 'model', 'text', 'startedAt', 'durationMs',
  ]) && value.schemaVersion === LOCAL_REVIEW_SCHEMA_VERSION && value.providerId === 'local' &&
    boundedId(value.runId) && boundedText(value.model, 200) &&
    boundedText(value.text, MAX_LOCAL_REVIEW_OUTPUT) &&
    Number.isSafeInteger(value.startedAt) && Number(value.startedAt) >= 1 &&
    Number.isSafeInteger(value.durationMs) && Number(value.durationMs) >= 0
}

function canonicalArchiveWithoutHash(archive: LocalReviewArchive): Omit<LocalReviewArchive, 'recordSha256'> {
  return {
    schemaVersion: 1,
    runId: archive.runId,
    projectId: archive.projectId,
    documentId: archive.documentId,
    sourceDocumentRevision: archive.sourceDocumentRevision,
    researchRevisionAtSave: archive.researchRevisionAtSave,
    request: structuredClone(archive.request),
    result: structuredClone(archive.result),
    createdBy: { ...archive.createdBy },
    createdAt: archive.createdAt,
  }
}

async function parseArchive(value: unknown): Promise<LocalReviewArchive | null> {
  if (!isRecord(value) || !exactKeys(value, [
    'schemaVersion', 'recordSha256', 'runId', 'projectId', 'documentId',
    'sourceDocumentRevision', 'researchRevisionAtSave', 'request', 'result',
    'createdBy', 'createdAt',
  ]) || value.schemaVersion !== 1 || typeof value.recordSha256 !== 'string' ||
    !SHA256_HEX.test(value.recordSha256) || !boundedId(value.runId) ||
    !boundedId(value.projectId) || !boundedId(value.documentId) ||
    !boundedId(value.sourceDocumentRevision, 1_024) ||
    typeof value.researchRevisionAtSave !== 'string' || value.researchRevisionAtSave.length > 32_000 ||
    !RESEARCH_REVISION.test(value.researchRevisionAtSave) || !strictRequest(value.request) ||
    !strictResult(value.result) ||
    !isRecord(value.createdBy) || !exactKeys(value.createdBy, ['participantId', 'displayName']) ||
    !boundedId(value.createdBy.participantId) || !boundedText(value.createdBy.displayName, 200) ||
    !Number.isSafeInteger(value.createdAt) || Number(value.createdAt) < 1 ||
    Number(value.createdAt) > 8_640_000_000_000_000 ||
    jsonBytes(value) > MAX_LOCAL_REVIEW_ARCHIVE_BYTES) return null
  const archive = structuredClone(value) as unknown as LocalReviewArchive
  if (archive.runId !== archive.request.runId || archive.runId !== archive.result.runId ||
    archive.request.model !== archive.result.model) return null
  const expected = await sha256Hex(canonicalJson(canonicalArchiveWithoutHash(archive)))
  return expected === archive.recordSha256 ? archive : null
}

function emptyInspection(overrides: Partial<LocalReviewHistoryInspection> = {}): LocalReviewHistoryInspection {
  return {
    healthy: true,
    archiveCount: 0,
    items: [],
    conflictedRunIds: [],
    issues: [],
    totalBytes: 0,
    ...overrides,
  }
}

function compareArchives(left: LocalReviewArchive, right: LocalReviewArchive): number {
  return left.createdAt - right.createdAt || left.recordSha256.localeCompare(right.recordSha256)
}

export async function inspectLocalReviewHistory(
  discussions: Y.Map<unknown>,
): Promise<LocalReviewHistoryInspection> {
  const candidates = Array.from(discussions.entries())
    .filter(([key]) => key.startsWith(LOCAL_REVIEW_PREFIX))
    .sort(([left], [right]) => left.localeCompare(right))
  if (candidates.length > MAX_LOCAL_REVIEW_ARCHIVES) {
    return emptyInspection({
      healthy: false,
      archiveCount: candidates.length,
      issues: [`Local review history exceeds ${MAX_LOCAL_REVIEW_ARCHIVES} archives`],
    })
  }
  let totalBytes = 0
  const archives: LocalReviewArchive[] = []
  const issues: string[] = []
  for (const [key, value] of candidates) {
    const size = jsonBytes(value)
    totalBytes += size
    if (size > MAX_LOCAL_REVIEW_ARCHIVE_BYTES) {
      issues.push(`Local review record ${key} exceeds the per-archive bound`)
      continue
    }
    const parsed = await parseArchive(value)
    if (!parsed || !key.endsWith(`:${parsed.runId}`)) issues.push(`Local review record ${key} failed integrity checks`)
    else archives.push(parsed)
  }
  if (totalBytes > MAX_LOCAL_REVIEW_HISTORY_BYTES) {
    issues.push(`Local review history exceeds ${MAX_LOCAL_REVIEW_HISTORY_BYTES} bytes`)
  }
  const byRun = new Map<string, LocalReviewArchive[]>()
  for (const archive of archives) {
    const group = byRun.get(archive.runId) ?? []
    group.push(archive)
    byRun.set(archive.runId, group)
  }
  const items: LocalReviewSummary[] = []
  const conflictedRunIds: string[] = []
  for (const [runId, group] of byRun) {
    const hashes = new Set(group.map(({ recordSha256 }) => recordSha256))
    if (hashes.size !== 1) {
      conflictedRunIds.push(runId)
      continue
    }
    const archive = [...group].sort(compareArchives)[0]
    items.push({
      runId,
      recordSha256: archive.recordSha256,
      sourceDocumentRevision: archive.sourceDocumentRevision,
      model: archive.result.model,
      createdBy: { ...archive.createdBy },
      createdAt: archive.createdAt,
      durationMs: archive.result.durationMs,
    })
  }
  items.sort((left, right) => left.createdAt - right.createdAt || left.runId.localeCompare(right.runId))
  conflictedRunIds.sort()
  if (conflictedRunIds.length) issues.push(`${conflictedRunIds.length} local review run identity conflict(s) require inspection`)
  return {
    healthy: issues.length === 0,
    archiveCount: candidates.length,
    items,
    conflictedRunIds,
    issues,
    totalBytes,
  }
}

export async function readLocalReviewArchive(
  discussions: Y.Map<unknown>,
  runId: string,
): Promise<LocalReviewArchive | null> {
  if (!boundedId(runId)) return null
  const matches: LocalReviewArchive[] = []
  for (const [key, value] of Array.from(discussions.entries())) {
    if (!key.startsWith(LOCAL_REVIEW_PREFIX) || !key.endsWith(`:${runId}`)) continue
    const archive = await parseArchive(value)
    if (!archive || archive.runId !== runId) return null
    matches.push(archive)
  }
  if (!matches.length || new Set(matches.map(({ recordSha256 }) => recordSha256)).size !== 1) return null
  return [...matches].sort(compareArchives)[0]
}

export function localReviewArchiveAttestationEventId(archive: LocalReviewArchive): string {
  return `archive:${archive.runId}`
}

export async function localReviewArchiveEventSha256(archive: LocalReviewArchive): Promise<string> {
  const parsed = await parseArchive(archive)
  if (!parsed) throw new Error('Local review archive is invalid')
  return sha256Base64Url(canonicalJson(parsed))
}

export async function saveLocalReview(
  document: Y.Doc,
  input: SaveLocalReviewInput,
): Promise<LocalReviewArchive> {
  const { metadata, discussions } = getProjectSharedTypes(document)
  if (metadata.get('projectId') !== input.projectId || document.guid !== input.documentId) {
    throw new Error('Live collaboration document identity does not match the local review')
  }
  if (projectStateFingerprint(document) !== input.expectedResearchRevision) {
    throw new Error('Shared research changed before the local review could be saved')
  }
  const before = await inspectLocalReviewHistory(discussions)
  if (!before.healthy) throw new Error('Shared local review history needs attention before another archive can be saved')
  if (before.items.some(({ runId }) => runId === input.request.runId) ||
    before.conflictedRunIds.includes(input.request.runId)) {
    throw new Error('Local review run identity already exists')
  }
  if (before.archiveCount >= MAX_LOCAL_REVIEW_ARCHIVES) throw new Error('Local review history limit reached')
  const unsigned: LocalReviewArchive = {
    schemaVersion: 1,
    recordSha256: '0'.repeat(64),
    runId: input.request.runId,
    projectId: input.projectId,
    documentId: input.documentId,
    sourceDocumentRevision: input.sourceDocumentRevision,
    researchRevisionAtSave: input.expectedResearchRevision,
    request: structuredClone(input.request),
    result: structuredClone(input.result),
    createdBy: { participantId: input.participantId, displayName: input.displayName.trim() },
    createdAt: input.createdAt,
  }
  const recordSha256 = await sha256Hex(canonicalJson(canonicalArchiveWithoutHash(unsigned)))
  const archive = { ...unsigned, recordSha256 }
  if (!await parseArchive(archive)) throw new Error('Local review archive failed validation')
  if (before.totalBytes + jsonBytes(archive) > MAX_LOCAL_REVIEW_HISTORY_BYTES) {
    throw new Error('Local review history byte limit reached')
  }
  const key = `${LOCAL_REVIEW_PREFIX}${document.clientID}:${archive.runId}`
  let stale = false
  document.transact(() => {
    if (projectStateFingerprint(document) !== input.expectedResearchRevision) {
      stale = true
      return
    }
    discussions.set(key, structuredClone(archive))
  }, 'syzygy-local-review-archive')
  if (stale) throw new Error('Shared research changed before the local review could be saved')
  const stored = await readLocalReviewArchive(discussions, archive.runId)
  if (!stored || stored.recordSha256 !== archive.recordSha256) {
    throw new Error('Local review archive was not retained exactly')
  }
  return stored
}
