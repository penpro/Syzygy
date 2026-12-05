import { describe, it, expect, vi, afterEach } from 'vitest'
import { samplerBody, samplerFromSettings, streamChat, type ResponseFormat } from './ollama'
import { defaultSettings } from '../seed'

// The one-shot classifier tests live in classifiers.test.ts (they moved with the functions).

describe('samplerBody', () => {
  it('maps camelCase knobs to llama.cpp snake_case', () => {
    expect(samplerBody({ topK: 40, minP: 0.05 })).toEqual({ top_k: 40, min_p: 0.05 })
  })
  it('drops a negative seed (engine randomizes) but keeps a real one', () => {
    expect(samplerBody({ seed: -1 })).toEqual({})
    expect(samplerBody({ seed: 7 })).toEqual({ seed: 7 })
  })
  it('returns an empty object for no params', () => {
    expect(samplerBody(undefined)).toEqual({})
  })
})

describe('samplerFromSettings', () => {
  it('pulls the sampler knobs out of Settings', () => {
    const sp = samplerFromSettings({ ...defaultSettings, topK: 99 })
    expect(sp.topK).toBe(99)
    expect(sp.minP).toBe(defaultSettings.minP)
    expect(sp.seed).toBe(defaultSettings.seed)
  })
})

describe('streamChat response_format', () => {
  afterEach(() => vi.unstubAllGlobals())

  const sse = (content: string) => new Response(
    `data: ${JSON.stringify({ choices: [{ delta: { content } }] })}\n\ndata: [DONE]\n\n`,
    { status: 200, headers: { 'Content-Type': 'text/event-stream' } },
  )

  it('forwards responseFormat to llama.cpp verbatim and omits it when unset', async () => {
    const fetchMock = vi.fn(async () => sse('{"ok":true}'))
    vi.stubGlobal('fetch', fetchMock)
    const responseFormat: ResponseFormat = {
      type: 'json_schema',
      json_schema: { name: 'structured_task', strict: true, schema: { type: 'object' } },
    }
    const base = {
      baseUrl: 'http://127.0.0.1:11435', model: 'm', temperature: 0, topP: 1, maxTokens: 100,
      messages: [{ role: 'user' as const, content: 'hi' }],
    }
    await streamChat({ ...base, responseFormat })
    await streamChat(base)
    const bodies = fetchMock.mock.calls.map((call) => JSON.parse((call as unknown as [string, { body: string }])[1].body))
    expect(bodies[0].response_format).toEqual(responseFormat)
    expect('response_format' in bodies[1]).toBe(false)
  })
})
