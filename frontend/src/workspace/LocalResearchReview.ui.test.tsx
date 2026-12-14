import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { LocalReviewHistoryView, LocalReviewResultView } from './LocalResearchReview'
import type { LocalReviewArchive, LocalReviewHistoryInspection } from './localReviewHistory'
import type { LocalReviewResult } from './localResearchTask'

const result: LocalReviewResult = {
  schemaVersion: 1,
  runId: 'run-ui',
  providerId: 'local',
  model: 'gemma-3-4b-it',
  text: 'The draft assumes a reviewer pool exists but never establishes one.',
  startedAt: 10,
  durationMs: 2_300,
}

const archive: LocalReviewArchive = {
  schemaVersion: 1,
  recordSha256: 'ab'.repeat(32),
  runId: 'run-ui',
  projectId: 'project-ui',
  documentId: 'document-ui',
  sourceDocumentRevision: 'lexical-live-1-1-00000000',
  researchRevisionAtSave: '1.2.3',
  request: {
    schemaVersion: 1,
    runId: 'run-ui',
    taskType: 'research.local-review',
    providerId: 'local',
    model: 'gemma-3-4b-it',
    question: 'What is unsupported?',
    developerInstructions: 'Audit the supplied draft.',
    source: {
      snapshotId: 'document-document-ui-abc',
      label: 'Current shared draft: Housing appeals draft',
      excerpt: 'Every denial names the specific eligibility rule that was not met.',
    },
    maxOutputTokens: 1_200,
  },
  result,
  createdBy: { participantId: 'researcher-1', displayName: 'Researcher One' },
  createdAt: 1_700_000_000_000,
}

const emptyInspection: LocalReviewHistoryInspection = {
  healthy: true,
  archiveCount: 0,
  items: [],
  conflictedRunIds: [],
  issues: [],
  totalBytes: 0,
}

describe('local review result view', () => {
  it('labels the run as local with timing and honest transient copy', () => {
    const markup = renderToStaticMarkup(<LocalReviewResultView result={result} shared={false} />)
    expect(markup).toContain('local · gemma-3-4b-it · 2.3s on this computer')
    expect(markup).toContain('The draft assumes a reviewer pool exists but never establishes one.')
    expect(markup).toContain('Transient review · never applied to the shared draft automatically')
  })

  it('marks a shared run as an immutable archive', () => {
    const markup = renderToStaticMarkup(<LocalReviewResultView result={result} shared={true} />)
    expect(markup).toContain('Shared immutable review archive')
  })
})

describe('local review history view', () => {
  it('states plainly when nothing has been shared', () => {
    const markup = renderToStaticMarkup(<LocalReviewHistoryView
      inspection={emptyInspection}
      loading={false}
      selectedRunId={null}
      selectedArchive={null}
      onSelect={() => {}}
    />)
    expect(markup).toContain('Shared local review history')
    expect(markup).toContain('No local-model reviews have been shared with this project.')
  })

  it('renders a verified archive with provenance and attestation honesty', () => {
    const markup = renderToStaticMarkup(<LocalReviewHistoryView
      inspection={{
        ...emptyInspection,
        archiveCount: 1,
        items: [{
          runId: 'run-ui',
          recordSha256: archive.recordSha256,
          sourceDocumentRevision: archive.sourceDocumentRevision,
          model: 'gemma-3-4b-it',
          createdBy: archive.createdBy,
          createdAt: archive.createdAt,
          durationMs: 2_300,
        }],
      }}
      loading={false}
      selectedRunId="run-ui"
      selectedArchive={archive}
      onSelect={() => {}}
    />)
    expect(markup).toContain('What is unsupported?')
    expect(markup).toContain('Every denial names the specific eligibility rule that was not met.')
    expect(markup).toContain(`Immutable archive ${archive.recordSha256.slice(0, 12)}`)
    expect(markup).toContain('Installation-provided author Researcher One · not authenticated human identity · saved without device attestation in this version')
  })

  it('discloses integrity failures and run conflicts instead of hiding them', () => {
    const markup = renderToStaticMarkup(<LocalReviewHistoryView
      inspection={{
        ...emptyInspection,
        healthy: false,
        archiveCount: 2,
        conflictedRunIds: ['run-conflict'],
        issues: ['Local review record local-review:v1:9:run-x failed integrity checks'],
      }}
      loading={false}
      selectedRunId={null}
      selectedArchive={null}
      onSelect={() => {}}
    />)
    expect(markup).toContain('New archives are disabled until history integrity is repaired')
    expect(markup).toContain('Local review conflict · run-conflict')
  })
})
