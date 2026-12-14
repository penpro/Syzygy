import { describe, expect, it } from 'vitest'
import type { streamChat } from '../api/ollama'
import type { Settings } from '../types'
import { createProjectManifest } from './schema'
import {
  buildSuggestionGenerationRequest,
  type SuggestionGenerationOutput,
} from './suggestionGeneration'
import {
  createLocalSuggestionGenerationAdapter,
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
