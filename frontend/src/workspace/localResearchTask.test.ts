import { describe, expect, it } from 'vitest'
import type { streamChat } from '../api/ollama'
import type { Settings } from '../types'
import {
  buildLocalReviewRequest,
  localReviewSystemInstruction,
  runLocalReview,
  type LocalReviewDraft,
} from './localResearchTask'

const draft: LocalReviewDraft = {
  projectId: 'local-review-project',
  documentId: 'local-review-document',
  projectTitle: 'Housing appeals draft',
  revision: 'lexical-live-1-1-00000000',
  text: 'Every denial names the specific eligibility rule that was not met.',
}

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

describe('local review request contract', () => {
  it('freezes the draft into a fingerprinted bounded snapshot', async () => {
    const request = await buildLocalReviewRequest({
      model: 'gemma-3-4b-it',
      question: 'What is unsupported?',
      runId: 'local-review-run-1',
      draft,
    })
    expect(request.taskType).toBe('research.local-review')
    expect(request.providerId).toBe('local')
    expect(request.source.snapshotId).toMatch(/^document-local-review-document-[a-f0-9]{64}$/)
    expect(request.source.label).toBe('Current shared draft: Housing appeals draft')
    expect(request.source.excerpt).toBe(draft.text)
    expect(request.maxOutputTokens).toBe(1_200)
  })

  it('rejects invalid identity, empty inputs, and unbounded drafts', async () => {
    await expect(buildLocalReviewRequest({ model: 'gemma-3-4b-it', question: 'q', runId: 'bad run', draft }))
      .rejects.toThrow('Local review run identity is invalid')
    await expect(buildLocalReviewRequest({ model: '   ', question: 'q', runId: 'run-1', draft }))
      .rejects.toThrow('Load a local model first')
    await expect(buildLocalReviewRequest({ model: 'gemma-3-4b-it', question: '   ', runId: 'run-1', draft }))
      .rejects.toThrow('Enter a review question of at most 20,000 characters')
    await expect(buildLocalReviewRequest({ model: 'gemma-3-4b-it', question: 'q', runId: 'run-1', draft: { ...draft, text: '  ' } }))
      .rejects.toThrow('The current draft is empty')
    await expect(buildLocalReviewRequest({
      model: 'gemma-3-4b-it', question: 'q', runId: 'run-1',
      draft: { ...draft, text: 'a'.repeat(4 * 1024 * 1024 + 1) },
    })).rejects.toThrow('The draft exceeds the bounded local review contract')
  })
})

describe('local review run', () => {
  it('routes the frozen snapshot and question to the bundled engine only', async () => {
    const request = await buildLocalReviewRequest({
      model: 'gemma-3-4b-it', question: 'What is unsupported?', runId: 'run-live', draft,
    })
    let seen: Parameters<typeof streamChat>[0] | null = null
    const result = await runLocalReview(settings, request, new AbortController().signal,
      fakeComplete('  The draft assumes reviewers exist. ', (options) => { seen = options }))
    expect(result.text).toBe('The draft assumes reviewers exist.')
    expect(result.providerId).toBe('local')
    expect(result.model).toBe('gemma-3-4b-it')
    expect(result.durationMs).toBeGreaterThanOrEqual(0)
    expect(seen!.baseUrl).toBe(settings.baseUrl)
    expect(seen!.maxTokens).toBe(1_200)
    expect(seen!.messages[0]).toEqual({ role: 'system', content: localReviewSystemInstruction() })
    expect(seen!.messages[1].content).toContain('FROZEN DRAFT SNAPSHOT (Current shared draft: Housing appeals draft)')
    expect(seen!.messages[1].content).toContain(draft.text)
    expect(seen!.messages[1].content).toContain('Researcher question:\nWhat is unsupported?')
  })

  it('fails closed when local AI is off, cancelled, or the engine returns nothing', async () => {
    const request = await buildLocalReviewRequest({
      model: 'gemma-3-4b-it', question: 'q', runId: 'run-closed', draft,
    })
    await expect(runLocalReview({ ...settings, localAiEnabled: false } as Settings, request,
      new AbortController().signal, fakeComplete('text'))).rejects.toThrow('Local AI is turned off')
    const aborted = new AbortController()
    aborted.abort()
    await expect(runLocalReview(settings, request, aborted.signal, fakeComplete('text')))
      .rejects.toThrow('Local review cancelled')
    const late = new AbortController()
    await expect(runLocalReview(settings, request, late.signal, async () => {
      late.abort()
      return { content: 'text', reasoning: '' }
    })).rejects.toThrow('Local review cancelled')
    await expect(runLocalReview(settings, request, new AbortController().signal, fakeComplete('   ')))
      .rejects.toThrow('The local model returned an empty review; run it again')
  })
})
