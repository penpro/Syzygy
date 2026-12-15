import type { RemoteProviderId } from '../tauri'
import type { AutomationEditorController, AutomationEditorSnapshot } from './editorAutomationRegistry'
import type { ResearchProjectManifest } from './schema'
import { suggestionSourceRevision } from './suggestionApplication'
import { createSuggestion, type CollaborativeSuggestion } from './suggestionModel'
import type * as Y from 'yjs'

export const SUGGESTION_GENERATION_CONTRACT_VERSION = 1 as const
export const MAX_SUGGESTION_GENERATION_INSTRUCTIONS = 20_000
export const MAX_SUGGESTION_GENERATION_CONTEXT = 240_000
export const MAX_SUGGESTION_GENERATION_OUTPUT = 500_000

/** The bundled engine stays the default route; remote adapters run behind the same contract. */
export type SuggestionGenerationProviderId = 'local' | RemoteProviderId

export const SUGGESTION_GENERATION_PROVIDER_IDS: readonly SuggestionGenerationProviderId[] = [
  'local', 'openai', 'anthropic', 'gemini', 'xai',
]

const MODEL_AUTHOR_DISPLAY_NAMES: Record<SuggestionGenerationProviderId, string> = {
  local: 'Local model',
  openai: 'OpenAI model',
  anthropic: 'Anthropic model',
  gemini: 'Google Gemini model',
  xai: 'xAI model',
}

/** Stable per-route model author identity for committed proposals. */
export function suggestionGenerationModelAuthor(
  providerId: SuggestionGenerationProviderId,
): { authorId: string; authorDisplayName: string } {
  if (!SUGGESTION_GENERATION_PROVIDER_IDS.includes(providerId)) {
    throw new Error('Suggestion generation route or identity is invalid')
  }
  return { authorId: `model-${providerId}`, authorDisplayName: MODEL_AUTHOR_DISPLAY_NAMES[providerId] }
}

export interface SuggestionGenerationRequest {
  contractVersion: typeof SUGGESTION_GENERATION_CONTRACT_VERSION
  runId: string
  providerId: SuggestionGenerationProviderId
  requestedModelId: string
  projectId: string
  documentId: string
  draftText: string
  sourceDocumentRevision: string
  instructions: string
}

export interface SuggestionGenerationOutput {
  contractVersion: typeof SUGGESTION_GENERATION_CONTRACT_VERSION
  runId: string
  providerId: SuggestionGenerationProviderId
  requestedModelId: string
  executedModelId: string
  content: string
}

export interface SuggestionGenerationAdapter {
  readonly providerId: SuggestionGenerationProviderId
  generate(request: Readonly<SuggestionGenerationRequest>, signal: AbortSignal): Promise<unknown>
  cancel?(runId: string): Promise<void>
}

export interface CommitSuggestionGenerationInput {
  suggestionId: string
  eventId: string
  authorId: string
  authorDisplayName: string
  timestamp: number
}

const stableId = (value: unknown, max = 200): value is string =>
  typeof value === 'string' && value.length <= max && /^[A-Za-z0-9][A-Za-z0-9._:@-]*$/.test(value)

const routeId = (value: unknown): value is string =>
  typeof value === 'string' && value.length > 0 && value.length <= 200 && value.trim() === value &&
  !/[\u0000-\u001f\u007f]/.test(value)

const boundedText = (value: unknown, max: number, allowEmpty = false): value is string =>
  typeof value === 'string' && value.length <= max && !/[\u0000]/.test(value) &&
  (allowEmpty || value.trim().length > 0)

const exactKeys = (value: object, keys: string[]) =>
  Object.keys(value).sort().join(',') === [...keys].sort().join(',')

export function buildSuggestionGenerationRequest(input: {
  runId: string
  requestedModelId: string
  project: ResearchProjectManifest
  snapshot: AutomationEditorSnapshot
  instructions?: string
  providerId?: SuggestionGenerationProviderId
}): SuggestionGenerationRequest {
  const providerId = input.providerId ?? 'local'
  const instructions = input.instructions?.trim() ||
    'Propose one improved or missing policy statement for this draft. Stay inside the draft’s own scope and surface uncertainty instead of inventing facts, sources, or access.'
  if (!stableId(input.runId) || !stableId(input.project.id) || !stableId(input.project.documentId) ||
    !routeId(input.requestedModelId) || !SUGGESTION_GENERATION_PROVIDER_IDS.includes(providerId)) {
    throw new Error('Suggestion generation route or identity is invalid')
  }
  if (!boundedText(instructions, MAX_SUGGESTION_GENERATION_INSTRUCTIONS) ||
    !boundedText(input.snapshot.text, MAX_SUGGESTION_GENERATION_CONTEXT, true)) {
    throw new Error('Suggestion generation input exceeds the bounded provider contract')
  }
  return {
    contractVersion: SUGGESTION_GENERATION_CONTRACT_VERSION,
    runId: input.runId,
    providerId,
    requestedModelId: input.requestedModelId,
    projectId: input.project.id,
    documentId: input.project.documentId,
    draftText: input.snapshot.text,
    sourceDocumentRevision: suggestionSourceRevision(input.snapshot.blocks),
    instructions,
  }
}

export function validateSuggestionGenerationOutput(
  request: SuggestionGenerationRequest,
  value: unknown,
): SuggestionGenerationOutput {
  if (!value || typeof value !== 'object' || Array.isArray(value) || !exactKeys(value, [
    'contractVersion', 'runId', 'providerId', 'requestedModelId', 'executedModelId', 'content',
  ])) throw new Error('Suggestion provider returned an invalid response envelope')
  const output = value as Partial<SuggestionGenerationOutput>
  if (output.contractVersion !== SUGGESTION_GENERATION_CONTRACT_VERSION ||
    output.runId !== request.runId || output.providerId !== request.providerId ||
    output.requestedModelId !== request.requestedModelId || !routeId(output.executedModelId) ||
    !boundedText(output.content, MAX_SUGGESTION_GENERATION_OUTPUT)) {
    throw new Error('Suggestion provider response does not match the requested route')
  }
  return { ...(output as SuggestionGenerationOutput) }
}

export async function runSuggestionGeneration(
  adapter: SuggestionGenerationAdapter,
  request: SuggestionGenerationRequest,
  signal: AbortSignal,
): Promise<SuggestionGenerationOutput> {
  if (adapter.providerId !== request.providerId) throw new Error('Suggestion provider adapter route mismatch')
  if (signal.aborted) throw new DOMException('Suggestion generation cancelled', 'AbortError')
  const value = await adapter.generate(Object.freeze(structuredClone(request)), signal)
  if (signal.aborted) throw new DOMException('Suggestion generation cancelled', 'AbortError')
  return validateSuggestionGenerationOutput(request, value)
}

/**
 * Commit the generated proposal into the shared suggestion lifecycle. The live
 * draft's policy-content fingerprint must still equal the one the request was
 * built against; a drifted draft is a zero-write failure, exactly like a stale
 * human proposal at apply time. The proposal never touches the policy root.
 */
export function commitSuggestionGeneration(
  discussions: Y.Map<unknown>,
  controller: Pick<AutomationEditorController, 'read'>,
  request: SuggestionGenerationRequest,
  output: SuggestionGenerationOutput,
  input: CommitSuggestionGenerationInput,
): CollaborativeSuggestion {
  const validated = validateSuggestionGenerationOutput(request, output)
  const snapshot = controller.read()
  if (snapshot.projectId !== request.projectId) {
    throw new Error('Suggestion generation project identity changed before commit')
  }
  if (suggestionSourceRevision(snapshot.blocks) !== request.sourceDocumentRevision) {
    throw new Error('The draft changed during generation; nothing was proposed. Review the new draft and run again.')
  }
  return createSuggestion(discussions, {
    suggestionId: input.suggestionId,
    eventId: input.eventId,
    content: validated.content,
    sourceDocumentRevision: request.sourceDocumentRevision,
    authorId: input.authorId,
    authorDisplayName: input.authorDisplayName,
    timestamp: input.timestamp,
    sourceKind: 'model',
    providerId: validated.providerId,
    modelId: validated.executedModelId,
    runId: validated.runId,
  })
}
