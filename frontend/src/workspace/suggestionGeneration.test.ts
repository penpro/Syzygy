import { describe, expect, it } from 'vitest'
import * as Y from 'yjs'
import type { AutomationDocumentBlock, AutomationEditorSnapshot } from './editorAutomationRegistry'
import { createProjectManifest } from './schema'
import { suggestionSourceRevision } from './suggestionApplication'
import {
  buildSuggestionGenerationRequest,
  commitSuggestionGeneration,
  runSuggestionGeneration,
  SUGGESTION_GENERATION_CONTRACT_VERSION,
  suggestionGenerationModelAuthor,
  validateSuggestionGenerationOutput,
  type SuggestionGenerationAdapter,
  type SuggestionGenerationOutput,
  type SuggestionGenerationRequest,
} from './suggestionGeneration'
import { listSuggestions } from './suggestionModel'

const project = createProjectManifest({
  id: 'suggestion-generation-project',
  documentId: 'suggestion-generation-document',
  timestamp: 1,
})

const blocks: AutomationDocumentBlock[] = [
  { kind: 'heading1', text: 'Appeals' },
  { kind: 'policy', text: 'Every denial names its reviewer.', policyId: 'policy-review', status: 'draft' },
]

function snapshot(overrides?: Partial<AutomationEditorSnapshot>): AutomationEditorSnapshot {
  return {
    projectId: project.id,
    revision: 'lexical-session-1-1-abcdef01',
    text: 'Appeals\nEvery denial names its reviewer.',
    blocks: structuredClone(blocks),
    scenarioIds: [],
    ...overrides,
  }
}

function request(overrides?: Partial<SuggestionGenerationRequest>): SuggestionGenerationRequest {
  return {
    ...buildSuggestionGenerationRequest({
      runId: 'suggestion-run-1',
      requestedModelId: 'gemma-3-4b-it',
      project,
      snapshot: snapshot(),
      instructions: 'Add an appeal-deadline statement.',
    }),
    ...overrides,
  }
}

function output(overrides?: Partial<SuggestionGenerationOutput>): SuggestionGenerationOutput {
  return {
    contractVersion: SUGGESTION_GENERATION_CONTRACT_VERSION,
    runId: 'suggestion-run-1',
    providerId: 'local',
    requestedModelId: 'gemma-3-4b-it',
    executedModelId: 'gemma-3-4b-it',
    content: 'Every appeal receives a written decision within 14 days.',
    ...overrides,
  }
}

describe('suggestion generation request contract', () => {
  it('freezes the draft fingerprint and identity into the bounded request', () => {
    const built = request()
    expect(built.sourceDocumentRevision).toBe(suggestionSourceRevision(blocks))
    expect(built.projectId).toBe(project.id)
    expect(built.documentId).toBe(project.documentId)
    expect(built.providerId).toBe('local')
    expect(built.instructions).toBe('Add an appeal-deadline statement.')
  })

  it('substitutes the default research direction for blank instructions', () => {
    const built = buildSuggestionGenerationRequest({
      runId: 'suggestion-run-2',
      requestedModelId: 'gemma-3-4b-it',
      project,
      snapshot: snapshot(),
      instructions: '   ',
    })
    expect(built.instructions).toContain('Propose one improved or missing policy statement')
  })

  it('routes to a supported remote provider and names its model author', () => {
    const built = buildSuggestionGenerationRequest({
      runId: 'suggestion-run-remote',
      requestedModelId: 'gpt-5.2',
      project,
      snapshot: snapshot(),
      providerId: 'openai',
    })
    expect(built.providerId).toBe('openai')
    expect(suggestionGenerationModelAuthor('openai')).toEqual({
      authorId: 'model-openai', authorDisplayName: 'OpenAI model',
    })
    expect(suggestionGenerationModelAuthor('local')).toEqual({
      authorId: 'model-local', authorDisplayName: 'Local model',
    })
    expect(() => buildSuggestionGenerationRequest({
      runId: 'suggestion-run-unknown',
      requestedModelId: 'gpt-5.2',
      project,
      snapshot: snapshot(),
      providerId: 'mystery' as 'openai',
    })).toThrow('Suggestion generation route or identity is invalid')
    expect(() => suggestionGenerationModelAuthor('mystery' as 'openai'))
      .toThrow('Suggestion generation route or identity is invalid')
  })

  it('rejects invalid identity and unbounded context', () => {
    expect(() => buildSuggestionGenerationRequest({
      runId: 'bad run id',
      requestedModelId: 'gemma-3-4b-it',
      project,
      snapshot: snapshot(),
    })).toThrow('Suggestion generation route or identity is invalid')
    expect(() => buildSuggestionGenerationRequest({
      runId: 'suggestion-run-3',
      requestedModelId: 'model\u0007',
      project,
      snapshot: snapshot(),
    })).toThrow('Suggestion generation route or identity is invalid')
    expect(() => buildSuggestionGenerationRequest({
      runId: 'suggestion-run-4',
      requestedModelId: 'gemma-3-4b-it',
      project,
      snapshot: snapshot({ text: 'a'.repeat(240_001) }),
    })).toThrow('Suggestion generation input exceeds the bounded provider contract')
  })
})

describe('suggestion generation output validation', () => {
  it('accepts only the exact envelope on the requested route', () => {
    expect(validateSuggestionGenerationOutput(request(), output()).content)
      .toBe('Every appeal receives a written decision within 14 days.')
    expect(() => validateSuggestionGenerationOutput(request(), { ...output(), extra: true }))
      .toThrow('Suggestion provider returned an invalid response envelope')
    expect(() => validateSuggestionGenerationOutput(request(), output({ runId: 'suggestion-run-other' })))
      .toThrow('Suggestion provider response does not match the requested route')
    expect(() => validateSuggestionGenerationOutput(request(), output({ content: '   ' })))
      .toThrow('Suggestion provider response does not match the requested route')
    expect(() => validateSuggestionGenerationOutput(request(), output({ content: 'a'.repeat(500_001) })))
      .toThrow('Suggestion provider response does not match the requested route')
  })
})

describe('suggestion generation run', () => {
  const adapter = (generate: SuggestionGenerationAdapter['generate']): SuggestionGenerationAdapter => ({
    providerId: 'local',
    generate,
  })

  it('passes a frozen request copy and validates the result', async () => {
    let seen: Readonly<SuggestionGenerationRequest> | null = null
    const result = await runSuggestionGeneration(adapter(async (value) => {
      seen = value
      return output()
    }), request(), new AbortController().signal)
    expect(result.content).toBe('Every appeal receives a written decision within 14 days.')
    expect(Object.isFrozen(seen)).toBe(true)
  })

  it('refuses mismatched adapters and honors cancellation', async () => {
    const mismatched = { ...adapter(async () => output()), providerId: 'remote' as 'local' }
    await expect(runSuggestionGeneration(mismatched, request(), new AbortController().signal))
      .rejects.toThrow('Suggestion provider adapter route mismatch')
    const aborted = new AbortController()
    aborted.abort()
    await expect(runSuggestionGeneration(adapter(async () => output()), request(), aborted.signal))
      .rejects.toThrow('Suggestion generation cancelled')
    const late = new AbortController()
    await expect(runSuggestionGeneration(adapter(async () => {
      late.abort()
      return output()
    }), request(), late.signal)).rejects.toThrow('Suggestion generation cancelled')
  })
})

describe('suggestion generation commit', () => {
  const controller = (current: AutomationEditorSnapshot) => ({ read: () => current })
  const identity = {
    suggestionId: 'generated-suggestion',
    eventId: 'generated-proposal',
    authorId: 'model-local',
    authorDisplayName: 'Local model',
    timestamp: 10,
  }

  it('commits the proposal with model provenance into the shared lifecycle', () => {
    const doc = new Y.Doc()
    const discussions = doc.getMap('discussions')
    const committed = commitSuggestionGeneration(discussions, controller(snapshot()), request(), output(), identity)
    expect(committed.proposal.sourceKind).toBe('model')
    expect(committed.proposal.providerId).toBe('local')
    expect(committed.proposal.modelId).toBe('gemma-3-4b-it')
    expect(committed.proposal.runId).toBe('suggestion-run-1')
    expect(committed.proposal.sourceDocumentRevision).toBe(suggestionSourceRevision(blocks))
    expect(committed.status).toBe('pending')
    expect(listSuggestions(discussions)).toHaveLength(1)
  })

  it('is a zero-write failure when the draft changed during generation', () => {
    const doc = new Y.Doc()
    const discussions = doc.getMap('discussions')
    const drifted = snapshot({
      blocks: [...structuredClone(blocks), { kind: 'paragraph', text: 'New sentence while generating.' }],
    })
    expect(() => commitSuggestionGeneration(discussions, controller(drifted), request(), output(), identity))
      .toThrow('The draft changed during generation; nothing was proposed.')
    expect(listSuggestions(discussions)).toHaveLength(0)
  })

  it('refuses a commit when the live editor belongs to another project', () => {
    const doc = new Y.Doc()
    const discussions = doc.getMap('discussions')
    const foreign = snapshot({ projectId: 'another-project' })
    expect(() => commitSuggestionGeneration(discussions, controller(foreign), request(), output(), identity))
      .toThrow('Suggestion generation project identity changed before commit')
    expect(listSuggestions(discussions)).toHaveLength(0)
  })
})
