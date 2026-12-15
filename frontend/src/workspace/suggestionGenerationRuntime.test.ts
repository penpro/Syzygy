import { describe, expect, it } from 'vitest'
import type { streamChat } from '../api/ollama'
import type {
  ProviderNormalizedResponse,
  ProviderResearchTaskRequest,
  ProviderTaskOutcome,
} from '../tauri'
import type { Settings } from '../types'
import { createProjectManifest } from './schema'
import {
  buildSuggestionGenerationRequest,
  type SuggestionGenerationOutput,
} from './suggestionGeneration'
import {
  createLocalSuggestionGenerationAdapter,
  createRemoteSuggestionGenerationAdapter,
  SUGGESTION_GENERATION_TASK_TYPE,
  suggestionGenerationSystemInstruction,
} from './suggestionGenerationRuntime'

const project = createProjectManifest({
  id: 'suggestion-runtime-project',
  documentId: 'suggestion-runtime-document',
  timestamp: 1,
})

const request = buildSuggestionGenerationRequest({
  runId: 'suggestion-run-local',
  requestedModelId: 'gemma-3-4b-it',
  project,
  snapshot: {
    projectId: project.id,
    revision: 'lexical-session-1-1-abcdef01',
    text: 'Appeals\nEvery denial names its reviewer.',
    blocks: [{ kind: 'heading1', text: 'Appeals' }],
    scenarioIds: [],
  },
  instructions: 'Add an appeal-deadline statement.',
})

const settings = {
  localAiEnabled: true,
  baseUrl: 'http://127.0.0.1:11435/v1',
  temperature: 0.7,
  topP: 0.9,
  maxTokens: 0,
  model: 'gemma-3-4b-it',
} as Settings

function fakeComplete(content: string, capture?: (options: Parameters<typeof streamChat>[0]) => void): typeof streamChat {
  return async (options) => {
    capture?.(options)
    return { content, reasoning: '' }
  }
}

describe('local suggestion generation adapter', () => {
  it('routes the bounded prompt to the local engine and returns the trimmed proposal', async () => {
    let seen: Parameters<typeof streamChat>[0] | null = null
    const adapter = createLocalSuggestionGenerationAdapter(
      settings,
      fakeComplete('  Every appeal receives a written decision within 14 days.  ', (options) => { seen = options }),
    )
    const output = await adapter.generate(request, new AbortController().signal) as SuggestionGenerationOutput
    expect(output.content).toBe('Every appeal receives a written decision within 14 days.')
    expect(output.providerId).toBe('local')
    expect(output.executedModelId).toBe('gemma-3-4b-it')
    expect(seen!.baseUrl).toBe(settings.baseUrl)
    expect(seen!.model).toBe('gemma-3-4b-it')
    expect(seen!.maxTokens).toBe(1_200)
    expect(seen!.messages[0]).toEqual({ role: 'system', content: suggestionGenerationSystemInstruction() })
    expect(seen!.messages[1].content).toContain('POLICY DRAFT (semantic snapshot)')
    expect(seen!.messages[1].content).toContain('Every denial names its reviewer.')
    expect(seen!.messages[1].content).toContain('Researcher direction:\nAdd an appeal-deadline statement.')
  })

  it('strips a fenced wrapper so the proposal is the statement alone', async () => {
    const adapter = createLocalSuggestionGenerationAdapter(
      settings,
      fakeComplete('Here you go:\n```text\nEvery appeal receives a decision within 14 days.\n```\n'),
    )
    const output = await adapter.generate(request, new AbortController().signal) as SuggestionGenerationOutput
    expect(output.content).toBe('Every appeal receives a decision within 14 days.')
  })

  it('caps the configured completion budget at the contract bound', async () => {
    let seen: Parameters<typeof streamChat>[0] | null = null
    const adapter = createLocalSuggestionGenerationAdapter(
      { ...settings, maxTokens: 32_000 } as Settings,
      fakeComplete('A bounded statement.', (options) => { seen = options }),
    )
    await adapter.generate(request, new AbortController().signal)
    expect(seen!.maxTokens).toBe(4_096)
  })

  it('fails closed when local AI is off or the engine returns nothing usable', async () => {
    const off = createLocalSuggestionGenerationAdapter(
      { ...settings, localAiEnabled: false } as Settings,
      fakeComplete('irrelevant'),
    )
    await expect(off.generate(request, new AbortController().signal)).rejects.toThrow('Local AI is turned off')
    const empty = createLocalSuggestionGenerationAdapter(settings, fakeComplete('   \n  '))
    await expect(empty.generate(request, new AbortController().signal))
      .rejects.toThrow('The local model returned an empty proposal; run it again')
  })
})

const remoteRequest = buildSuggestionGenerationRequest({
  runId: 'suggestion-run-remote',
  requestedModelId: 'claude-sonnet-5',
  project,
  snapshot: {
    projectId: project.id,
    revision: 'lexical-session-1-1-abcdef01',
    text: 'Appeals\nEvery denial names its reviewer.',
    blocks: [{ kind: 'heading1', text: 'Appeals' }],
    scenarioIds: [],
  },
  instructions: 'Add an appeal-deadline statement.',
  providerId: 'anthropic',
})

function remoteResponse(overrides: Partial<ProviderNormalizedResponse> = {}): ProviderNormalizedResponse {
  return {
    provider: 'anthropic',
    id: 'response-1',
    status: 'completed',
    model: 'claude-sonnet-5-20261101',
    text: 'Every appeal receives a written decision within 14 days.',
    refusals: [],
    unknownOutputTypes: [],
    toolProposals: [],
    usage: null,
    ...overrides,
  }
}

function remoteOutcome(overrides: Partial<ProviderTaskOutcome> = {}): ProviderTaskOutcome {
  return {
    response: remoteResponse(),
    zeroDataRetention: null,
    errorCode: null,
    runRecord: {} as ProviderTaskOutcome['runRecord'],
    toolContinuationAvailable: false,
    toolContinuationTurn: null,
    ...overrides,
  }
}

function remoteDependencies(
  outcome: ProviderTaskOutcome,
  capture?: (request: ProviderResearchTaskRequest) => void,
) {
  const cancelled: string[] = []
  return {
    cancelled,
    dependencies: {
      generate: async (request: ProviderResearchTaskRequest) => {
        capture?.(request)
        return outcome
      },
      cancel: async (callId: string) => {
        cancelled.push(callId)
        return true
      },
    },
  }
}

describe('remote suggestion generation adapter', () => {
  it('maps the frozen request into one bounded disclosure-gated provider call', async () => {
    let seen: ProviderResearchTaskRequest | null = null
    const { dependencies, cancelled } = remoteDependencies(
      remoteOutcome({ response: remoteResponse({ text: '  ```text\nEvery appeal receives a decision within 14 days.\n```  ' }) }),
      (request) => { seen = request },
    )
    const adapter = createRemoteSuggestionGenerationAdapter('anthropic', dependencies)
    const output = await adapter.generate(remoteRequest, new AbortController().signal) as SuggestionGenerationOutput
    expect(seen!.taskType).toBe(SUGGESTION_GENERATION_TASK_TYPE)
    expect(seen!.provider).toBe('anthropic')
    expect(seen!.runId).toBe('suggestion-run-remote')
    expect(seen!.callId).toBe('suggestion-run-remote-c1')
    expect(seen!.model).toBe('claude-sonnet-5')
    expect(seen!.developerInstructions).toBe(suggestionGenerationSystemInstruction())
    expect(seen!.question).toContain('Researcher direction:\nAdd an appeal-deadline statement.')
    expect(seen!.question).toContain('Return only the proposed policy statement.')
    expect(seen!.sources).toHaveLength(1)
    expect(seen!.sources[0].snapshotId).toBe(`draft-${project.documentId}-${remoteRequest.sourceDocumentRevision}`)
    expect(seen!.sources[0].excerpt).toContain('Every denial names its reviewer.')
    expect(seen!.maxOutputTokens).toBe(1_200)
    expect(seen!.toolDefinitions).toEqual([])
    expect(seen!.enableSourceLocator).toBe(false)
    expect(output.content).toBe('Every appeal receives a decision within 14 days.')
    expect(output.providerId).toBe('anthropic')
    expect(output.executedModelId).toBe('claude-sonnet-5-20261101')
    expect(cancelled).toEqual([])
  })

  it('falls back to the requested model when the provider omits the executed model', async () => {
    const { dependencies } = remoteDependencies(remoteOutcome({ response: remoteResponse({ model: null }) }))
    const adapter = createRemoteSuggestionGenerationAdapter('anthropic', dependencies)
    const output = await adapter.generate(remoteRequest, new AbortController().signal) as SuggestionGenerationOutput
    expect(output.executedModelId).toBe('claude-sonnet-5')
  })

  it('fails closed on provider errors, missing responses, and tool continuations', async () => {
    const errored = createRemoteSuggestionGenerationAdapter('anthropic',
      remoteDependencies(remoteOutcome({ errorCode: 'missing-credential' })).dependencies)
    await expect(errored.generate(remoteRequest, new AbortController().signal))
      .rejects.toThrow('Remote proposal failed (missing-credential). Nothing was proposed.')
    const missing = createRemoteSuggestionGenerationAdapter('anthropic',
      remoteDependencies(remoteOutcome({ response: null })).dependencies)
    await expect(missing.generate(remoteRequest, new AbortController().signal))
      .rejects.toThrow('Remote proposal failed (no-response). Nothing was proposed.')
    const continuation = createRemoteSuggestionGenerationAdapter('anthropic',
      remoteDependencies(remoteOutcome({ toolContinuationAvailable: true })).dependencies)
    await expect(continuation.generate(remoteRequest, new AbortController().signal))
      .rejects.toThrow('suggestion generation never continues tools')
  })

  it('surfaces refusals and empty responses as explicit zero-proposal failures', async () => {
    const refused = createRemoteSuggestionGenerationAdapter('anthropic', remoteDependencies(
      remoteOutcome({ response: remoteResponse({ text: '', refusals: ['policy'] }) }),
    ).dependencies)
    await expect(refused.generate(remoteRequest, new AbortController().signal))
      .rejects.toThrow('The provider declined the request (policy). Nothing was proposed.')
    const empty = createRemoteSuggestionGenerationAdapter('anthropic', remoteDependencies(
      remoteOutcome({ response: remoteResponse({ text: '   ' }) }),
    ).dependencies)
    await expect(empty.generate(remoteRequest, new AbortController().signal))
      .rejects.toThrow('The provider returned an empty proposal; run it again')
  })

  it('cancels the native call and reports an abort instead of a proposal', async () => {
    const controller = new AbortController()
    const cancelled: string[] = []
    const adapter = createRemoteSuggestionGenerationAdapter('anthropic', {
      generate: async () => {
        controller.abort()
        return remoteOutcome()
      },
      cancel: async (callId: string) => {
        cancelled.push(callId)
        return true
      },
    })
    await expect(adapter.generate(remoteRequest, controller.signal))
      .rejects.toThrow('Suggestion generation cancelled')
    expect(cancelled).toEqual(['suggestion-run-remote-c1'])
    await adapter.cancel?.('suggestion-run-remote')
    expect(cancelled).toEqual(['suggestion-run-remote-c1', 'suggestion-run-remote-c1'])
  })
})
