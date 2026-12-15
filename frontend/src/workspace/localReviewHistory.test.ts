import { describe, expect, it } from 'vitest'
import * as Y from 'yjs'
import {
  buildLocalReviewRequest,
  type LocalReviewRequest,
  type LocalReviewResult,
} from './localResearchTask'
import {
  inspectLocalReviewHistory,
  LOCAL_REVIEW_PREFIX,
  localReviewArchiveAttestationEventId,
  localReviewArchiveEventSha256,
  readLocalReviewArchive,
  saveLocalReview,
  type SaveLocalReviewInput,
} from './localReviewHistory'
import { inspectProviderReviewHistory } from './providerReviewHistory'
import { createProjectDocument, getProjectSharedTypes, projectStateFingerprint } from './projectModel'
import { createProjectManifest } from './schema'

const manifest = createProjectManifest({
  id: 'local-review-history-project',
  documentId: 'local-review-history-document',
  timestamp: 1,
})

async function request(runId: string): Promise<LocalReviewRequest> {
  return buildLocalReviewRequest({
    model: 'gemma-3-4b-it',
    question: 'What is unsupported in this draft?',
    runId,
    draft: {
      projectId: manifest.id,
      documentId: manifest.documentId,
      projectTitle: 'Housing appeals draft',
      revision: 'lexical-live-1-1-00000000',
      text: 'Every denial names the specific eligibility rule that was not met.',
    },
  })
}

function result(runId: string): LocalReviewResult {
  return {
    schemaVersion: 1,
    runId,
    providerId: 'local',
    model: 'gemma-3-4b-it',
    text: 'The draft assumes a reviewer pool exists but never establishes one.',
    startedAt: 10,
    durationMs: 1_234,
  }
}

async function saveInput(document: Y.Doc, runId: string): Promise<SaveLocalReviewInput> {
  return {
    expectedResearchRevision: projectStateFingerprint(document),
    projectId: manifest.id,
    documentId: manifest.documentId,
    sourceDocumentRevision: 'lexical-live-1-1-00000000',
    request: await request(runId),
    result: result(runId),
    participantId: 'researcher-1',
    displayName: 'Researcher One',
    createdAt: 100,
  }
}

describe('shared local review archives', () => {
  it('saves, reads back, and summarizes an exact immutable archive', async () => {
    const document = createProjectDocument(manifest)
    const { discussions } = getProjectSharedTypes(document)
    const archive = await saveLocalReview(document, await saveInput(document, 'run-1'))
    expect(archive.recordSha256).toMatch(/^[a-f0-9]{64}$/)
    const stored = await readLocalReviewArchive(discussions, 'run-1')
    expect(stored).toEqual(archive)
    const inspection = await inspectLocalReviewHistory(discussions)
    expect(inspection.healthy).toBe(true)
    expect(inspection.items).toHaveLength(1)
    expect(inspection.items[0]).toMatchObject({
      runId: 'run-1',
      model: 'gemma-3-4b-it',
      durationMs: 1_234,
      createdBy: { participantId: 'researcher-1', displayName: 'Researcher One' },
    })
    // Local archives live in their own namespace: the provider-review domain
    // (whose fixed provider set predates local reviews) must stay untouched.
    const providerInspection = await inspectProviderReviewHistory(discussions)
    expect(providerInspection.healthy).toBe(true)
    expect(providerInspection.archiveCount).toBe(0)
  })

  it('refuses duplicate run identities and stale research revisions with zero writes', async () => {
    const document = createProjectDocument(manifest)
    const { discussions, metadata } = getProjectSharedTypes(document)
    await saveLocalReview(document, await saveInput(document, 'run-dup'))
    await expect(saveLocalReview(document, await saveInput(document, 'run-dup')))
      .rejects.toThrow('Local review run identity already exists')
    const stale = await saveInput(document, 'run-stale')
    metadata.set('title', 'Changed while reviewing')
    await expect(saveLocalReview(document, stale))
      .rejects.toThrow('Shared research changed before the local review could be saved')
    const inspection = await inspectLocalReviewHistory(discussions)
    expect(inspection.archiveCount).toBe(1)
    expect(inspection.healthy).toBe(true)
  })

  it('derives a stable attestation identity and hash, and refuses a tampered archive', async () => {
    const document = createProjectDocument(manifest)
    const archive = await saveLocalReview(document, await saveInput(document, 'run-attest'))
    expect(localReviewArchiveAttestationEventId(archive)).toBe('archive:run-attest')
    const first = await localReviewArchiveEventSha256(archive)
    expect(first).toMatch(/^[A-Za-z0-9_-]{43}$/)
    await expect(localReviewArchiveEventSha256(structuredClone(archive))).resolves.toBe(first)
    const tampered = structuredClone(archive)
    tampered.result.text = 'Replaced after hashing.'
    await expect(localReviewArchiveEventSha256(tampered)).rejects.toThrow('Local review archive is invalid')
  })

  it('fails closed on tampered records and surfaces run identity conflicts', async () => {
    const document = createProjectDocument(manifest)
    const { discussions } = getProjectSharedTypes(document)
    const archive = await saveLocalReview(document, await saveInput(document, 'run-tamper'))
    const tampered = structuredClone(archive)
    tampered.result.text = 'Replaced after signing.'
    discussions.set(`${LOCAL_REVIEW_PREFIX}999:run-tamper`, tampered)
    const inspection = await inspectLocalReviewHistory(discussions)
    expect(inspection.healthy).toBe(false)
    expect(inspection.issues.some((issue) => issue.includes('failed integrity checks'))).toBe(true)
    expect(await readLocalReviewArchive(discussions, 'run-tamper')).toBeNull()

    const rehashed = await (async () => {
      // A validly-hashed sibling with different content models two peers
      // retaining different archives under one run identity.
      const other = createProjectDocument(createProjectManifest({
        id: manifest.id, documentId: manifest.documentId, timestamp: 2,
      }))
      const saved = await saveLocalReview(other, {
        ...await saveInput(other, 'run-tamper'),
        createdAt: 200,
      })
      return saved
    })()
    discussions.delete(`${LOCAL_REVIEW_PREFIX}999:run-tamper`)
    discussions.set(`${LOCAL_REVIEW_PREFIX}998:run-tamper`, structuredClone(rehashed))
    const conflicted = await inspectLocalReviewHistory(discussions)
    expect(conflicted.healthy).toBe(false)
    expect(conflicted.conflictedRunIds).toEqual(['run-tamper'])
    expect(await readLocalReviewArchive(discussions, 'run-tamper')).toBeNull()
  })

  it('refuses archives from a different project document identity', async () => {
    const foreign = createProjectDocument(createProjectManifest({
      id: 'another-project', documentId: 'another-document', timestamp: 3,
    }))
    const input = {
      ...await saveInput(foreign, 'run-foreign'),
      projectId: manifest.id,
      documentId: manifest.documentId,
    }
    await expect(saveLocalReview(foreign, input))
      .rejects.toThrow('Live collaboration document identity does not match the local review')
  })

  it('converges to one archive when the same save replicates between peers', async () => {
    const left = createProjectDocument(manifest)
    const right = new Y.Doc({ guid: manifest.documentId })
    Y.applyUpdate(right, Y.encodeStateAsUpdate(left))
    const archive = await saveLocalReview(left, await saveInput(left, 'run-sync'))
    Y.applyUpdate(right, Y.encodeStateAsUpdate(left))
    const rightInspection = await inspectLocalReviewHistory(getProjectSharedTypes(right).discussions)
    expect(rightInspection.healthy).toBe(true)
    expect(rightInspection.items).toHaveLength(1)
    expect(rightInspection.items[0].recordSha256).toBe(archive.recordSha256)
  })
})
