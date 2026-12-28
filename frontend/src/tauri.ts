// The single typed boundary to the Rust backend. UI code imports these functions instead of
// calling `invoke('cmd', {...})` directly, so every command name, argument shape, and return type
// lives in ONE place instead of being duplicated across ~40 call sites. Add a wrapper here for
// every new `#[tauri::command]`; components should never import `invoke` themselves.
import { Channel, invoke as rawInvoke, isTauri as rawIsTauri } from '@tauri-apps/api/core'
import { open, save } from '@tauri-apps/plugin-dialog'
import { download as downloadBlob } from './util'
import { logError } from './log'
import type { ProviderRunRecord } from './extensions/providerRunRecord'
import type { ProviderStreamEvent } from './providerStream'

/** Every backend call goes through here, so every backend FAILURE lands in the diagnostic log
 * automatically (command name + error text only — never arguments or file contents). */
async function invoke<T>(cmd: string, args?: Record<string, unknown>): Promise<T> {
  try {
    return await rawInvoke<T>(cmd, args)
  } catch (e) {
    logError('backend', `${cmd}: ${(e as { message?: string })?.message ?? String(e)}`)
    throw e
  }
}

// ---------- shared shapes ----------

/** A model file on disk: `[filename, sizeBytes, isTheLoadedMainModel]`. */
export type ModelFile = [name: string, sizeBytes: number, isMain: boolean]

/** One download's live progress, as reported by the backend. */
export interface DownloadInfo {
  filename: string
  received: number
  total: number
  status: string
}

export interface McpConnectionInfo {
  appVersion: string
  protocolVersion: string
  serverName: string
  transport: 'stdio'
  executablePath: string
  installFolder: string
  arguments: string[]
  genericJson: string
  codexToml: string
  connectionPrompt: string
  starterPrompt: string
}

export interface LanAgentConfig {
  enabled: boolean
  nodeId: string
  coordinator: string
  port: number
  keyFile: string
}

export interface LanAgentReport {
  config: LanAgentConfig
  running: boolean
  pid: number | null
  connectionState: 'off' | 'starting' | 'connected' | 'reconnecting' | 'recovering' | 'stopped' | 'error' | 'unknown'
  lastEventAtMs: number | null
  lastConnectedAtMs: number | null
  reconnectCount: number
  retryInMs: number | null
  lastError: string | null
}

export interface LanDevCoordinatorConfig {
  enabled: boolean
  listen: string
  port: number
  keyFile: string
}

export interface LanDevCoordinatorReport {
  config: LanDevCoordinatorConfig
  running: boolean
  pid: number | null
  controlPort: number | null
  lastError: string | null
}

export type RemoteProviderId = 'openai' | 'anthropic' | 'gemini' | 'xai'

/** True only inside the installed/dev Tauri webview, never in the browser-only UI preview. */
export const desktopRuntimeAvailable = (): boolean => rawIsTauri()

export interface ProviderResearchSource {
  snapshotId: string
  label: string
  excerpt: string
}

export interface CodexMcpInstallResult {
  serverName: string
  configPath: string
  changed: boolean
  restartRequired: boolean
}

export interface CollaborationRelayConfig {
  enabled: boolean
  listen: string
  port: number
}

export interface CollaborationRelayReport {
  config: CollaborationRelayConfig
  running: boolean
  pid: number | null
  endpoint: string | null
  storagePath: string
  persistence: 'bounded-sync-update-log-v1'
  lastError: string | null
}

export type RelayMemberRole = 'admin' | 'editor' | 'viewer'

export interface RelayDeviceBinding {
  schemaVersion: 1
  algorithm: 'Ed25519'
  keyId: string
  publicKey: string
}

export interface RelayMemberCredential {
  schemaVersion: 2 | 3
  roomId: string
  memberId: string
  role: RelayMemberRole
  capability: string
  capabilityGeneration: number
  expiresAtMs: number | null
  registryRevision: number
  deviceKeyId?: string
}

export interface RelayMemberSummary {
  memberId: string
  role: RelayMemberRole
  createdAtMs: number
  rotatedAtMs: number | null
  expiresAtMs: number | null
  capabilityGeneration: number
  revokedAtMs: number | null
  deviceKeyId: string | null
}

export interface RelayAdminPolicyConfig {
  schemaVersion: 1
  requiredApprovals: number
  signers: RelayDeviceBinding[]
}

export interface RelayAdminPolicyReport {
  schemaVersion: 1
  requiredApprovals: number
  configuredAtMs: number
  signerKeyIds: string[]
}

export interface RelayRoomMembershipReport {
  schemaVersion: 3 | 4
  registryRevision: number
  roomId: string
  projectId: string
  protected: true
  members: RelayMemberSummary[]
  adminPolicy?: RelayAdminPolicyReport
}

export interface RelayRoomCredentialResult {
  credential: RelayMemberCredential
  room: RelayRoomMembershipReport
}

export interface CollaborationIdentityReport {
  schemaVersion: 1
  algorithm: 'Ed25519'
  keyId: string
  publicKey: string
  fingerprint: string
  createdAtMs: number
  scope: 'installation-device-not-human-identity'
}

export interface PresenceIdentityClaim {
  schemaVersion: 1
  projectId: string
  documentId: string
  participantId: string
  awarenessClientId: number
  sessionNonce: string
}

export interface DevicePresenceProof {
  schemaVersion: 1
  algorithm: 'Ed25519'
  keyId: string
  publicKey: string
  claim: PresenceIdentityClaim
  signature: string
}

export interface ProjectDeviceRegistrationClaim {
  schemaVersion: 1
  projectId: string
  participantId: string
}

export interface ProjectDeviceRegistrationProof {
  schemaVersion: 1
  algorithm: 'Ed25519'
  keyId: string
  publicKey: string
  claim: ProjectDeviceRegistrationClaim
  signature: string
}

export interface RelayAccessIdentityClaim {
  schemaVersion: 1
  roomId: string
  memberId: string
  capabilityGeneration: number
  issuedAtMs: number
  nonce: string
  capability: string
}

export interface RelayAccessIdentityProof {
  schemaVersion: 1
  algorithm: 'Ed25519'
  keyId: string
  claim: RelayAccessIdentityClaim
  signature: string
}

export interface RelayAdminIdentityClaim {
  schemaVersion: 1
  projectId: string
  roomId: string
  administratorMemberId: string
  expectedRevision: number
  issuedAtMs: number
  nonce: string
  actionSha256: string
}

export interface RelayAdminIdentityProof {
  schemaVersion: 1
  algorithm: 'Ed25519'
  keyId: string
  claim: RelayAdminIdentityClaim
  signature: string
}

export interface ProjectRelayAdminDecisionClaim {
  schemaVersion: 1
  projectId: string
  roomId: string
  administratorMemberId: string
  expectedRevision: number
  resultingRevision: number
  affectedMemberId: string
  actionSha256: string
  recordedAtMs: number
  decisionNonce: string
}

export interface ProjectRelayAdminDecisionProof {
  schemaVersion: 1
  algorithm: 'Ed25519'
  keyId: string
  publicKey: string
  claim: ProjectRelayAdminDecisionClaim
  signature: string
}

export interface ProjectRelayAdminApprovalClaim {
  schemaVersion: 1
  projectId: string
  roomId: string
  expectedRevision: number
  actionSha256: string
  approvedAtMs: number
  expiresAtMs: number
  approvalNonce: string
}

export interface ProjectRelayAdminApprovalProof {
  schemaVersion: 1
  algorithm: 'Ed25519'
  keyId: string
  publicKey: string
  claim: ProjectRelayAdminApprovalClaim
  signature: string
}

export type ProjectResearchEventKind =
  | 'scenario'
  | 'scenario-turn'
  | 'scenario-vote'
  | 'scenario-annotation'
  | 'scenario-label'
  | 'suggestion'
  | 'policy-version'
  | 'adversarial-review'
  | 'provider-review'
  | 'plugin-review'
  | 'heuristic'
  | 'scenario-rerun'
  | 'local-review'
  | 'source'

export interface ProjectResearchEventClaim {
  schemaVersion: 1
  projectId: string
  participantId: string
  eventKind: ProjectResearchEventKind
  eventId: string
  eventSha256: string
  recordedAtMs: number
  attestationNonce: string
}

export interface ProjectResearchEventProof {
  schemaVersion: 1
  algorithm: 'Ed25519'
  keyId: string
  publicKey: string
  claim: ProjectResearchEventClaim
  signature: string
}

export type DeviceTrustStatus = 'unapproved' | 'approved' | 'revoked'
export type DeviceTrustAction = 'approve' | 'revoke'

export interface DeviceTrustDecision {
  keyId: string
  status: Exclude<DeviceTrustStatus, 'unapproved'>
  updatedAtMs: number
}

export interface DeviceTrustReport {
  schemaVersion: 1
  projectId: string
  scope: 'local-installation-project-device-key-only'
  decisions: DeviceTrustDecision[]
}

export interface ProviderToolDefinition {
  name: string
  description: string
  parameters: Record<string, unknown>
}

export interface ProviderResearchTaskRequest {
  runId: string
  callId: string
  taskType: string
  provider: RemoteProviderId
  timeoutMs: number
  model: string
  developerInstructions: string | null
  question: string
  sources: ProviderResearchSource[]
  maxOutputTokens: number
  toolDefinitions?: ProviderToolDefinition[]
  enableSourceLocator?: boolean
}

export interface ProviderNormalizedUsage {
  inputTokens: number
  outputTokens: number
  totalTokens: number
}

export interface ProviderNormalizedResponse {
  provider: RemoteProviderId
  id: string
  status: string
  model: string | null
  text: string
  refusals: string[]
  unknownOutputTypes: string[]
  toolProposals: ProviderToolProposal[]
  usage: ProviderNormalizedUsage | null
}

export interface ProviderToolProposal {
  callId: string
  name: string
  arguments: Record<string, unknown>
  validation: ProviderToolProposalValidation
}

export interface ProviderToolProposalValidation {
  schemaStatus: 'pending' | 'valid' | 'invalid' | 'missing-definition'
  domainStatus: 'unreviewed' | 'source-snapshot-approved' | 'source-snapshot-rejected'
  executable: boolean
  errors: string[]
}

export interface ProviderTaskOutcome {
  response: ProviderNormalizedResponse | null
  zeroDataRetention: boolean | null
  errorCode: string | null
  runRecord: ProviderRunRecord
  toolContinuationAvailable: boolean
  toolContinuationTurn: number | null
}

export interface ProviderSourceLocatorContinuationRequest {
  threadCallId: string
  callId: string
}

export interface ProviderBatchRoute {
  provider: RemoteProviderId
  model: string
  maxCalls: number
}

export type ProviderBatchPhase = 'proposal' | 'critique' | 'evidence-audit' | 'judgment' | 'baseline'

export interface ProviderBatchPlannedCall {
  callId: string
  phase: ProviderBatchPhase
  provider: RemoteProviderId
  model: string
  upstreamCallIds: string[]
  presentationOrder: string[]
  finalPass: boolean
  timeoutMs: number
  maxOutputTokens: number
}

export interface ProviderAdversarialAuthorizationRequest {
  runId: string
  question: string
  sources: ProviderResearchSource[]
  routes: ProviderBatchRoute[]
  totalRemoteCalls: number
  calls: ProviderBatchPlannedCall[]
}

export interface ProviderAdversarialUpstreamOutput {
  callId: string
  output: string
}

export interface ProviderAdversarialCallRequest {
  authorizationId: string
  runId: string
  callId: string
  question: string
  sources: ProviderResearchSource[]
  upstreamOutputs: ProviderAdversarialUpstreamOutput[]
}

export interface ProviderBatchAuthorizationOutcome {
  authorizationId: string | null
  approved: boolean
  expiresAt: string | null
  scopeSha256: string
  totalRemoteCalls: number
}

export interface ProviderBatchAuthorizationStatus {
  runId: string
  scopeSha256: string
  sourceSnapshotIds: string[]
  routes: Array<ProviderBatchRoute & { remainingCalls: number }>
  remainingCalls: number
  expiresAt: string
}

// ---------- engine & models ----------

/** GPU VRAM usage in MiB (via `nvidia-smi`). null off-Tauri / on non-NVIDIA. */
export async function gpuVram(): Promise<{ used: number; total: number } | null> {
  try {
    const r = (await invoke('gpu_vram')) as [number, number] | null
    return r ? { used: r[0], total: r[1] } : null
  } catch {
    return null
  }
}

/** Total VRAM (MiB) for model-fit recommendation (DXGI / Metal / nvidia-smi). null if unknown. */
export const vramTotalMb = (): Promise<number | null> => invoke('vram_total_mb')

/** Downloaded text-model filenames (vision projectors excluded). */
export const listModels = (): Promise<string[]> => invoke('list_models')

/** Absolute path of the model directory, or null. */
export const modelDirPath = (): Promise<string | null> => invoke('model_dir_path')

/** Start (or restart) the engine on a downloaded model file. Rejects with a user-facing message. */
export const startEngine = (filename: string): Promise<void> => invoke('start_engine', { filename })

export interface ProcessShutdownReport {
  tracked: boolean
  pid: number | null
  exitCode: number | null
  exited: boolean
}

export interface EngineShutdownReport {
  textEngine: ProcessShutdownReport
  visionEngine: ProcessShutdownReport
  portReleased: boolean
  resourcesReleased: boolean
}

/** Stop and reap all engines, then verify the loopback port and loaded resources were released. */
export const shutdownEngine = (): Promise<EngineShutdownReport> => invoke('shutdown_engine')

/** All model files as `[name, sizeBytes, isMain]`. */
export const modelFiles = (): Promise<ModelFile[]> => invoke('model_files')

/** Delete a model file (refuses the active main model — switch first). */
export const deleteModel = (filename: string): Promise<void> => invoke('delete_model', { filename })

// ---------- downloads ----------

/** Start (or resume) a background model download. */
export const startDownload = (url: string, filename: string): Promise<void> =>
  invoke('start_download', { url, filename })

/** Pause a running download (keeps the partial file). */
export const pauseDownload = (filename: string): Promise<void> => invoke('pause_download', { filename })

/** Snapshot of all downloads' progress. */
export const downloadStatus = (): Promise<DownloadInfo[]> => invoke('download_status')

// ---------- knowledge folders ----------

/** Ingest (cached) a knowledge folder → `[fileCount, chunkCount, fileNames]`. */
export const folderInfo = (path: string): Promise<[number, number, string[]]> => invoke('folder_info', { path })

/** Retrieve the chunks most relevant to `query` from a knowledge folder, up to `maxChars`. */
export const retrieveContext = (path: string, query: string, maxChars: number): Promise<string> =>
  invoke('retrieve_context', { path, query, maxChars })

/** Extract text from dropped PDF bytes (scanned / image-only PDFs reject). */
export const extractPdf = (data: number[]): Promise<string> => invoke('extract_pdf', { data })

// ---------- documents & files (writes go only to user-granted folders) ----------

/** Record a user-picked folder/file's directory as granted, scoping the file commands to it. */
export const grantPath = (path: string): Promise<void> => invoke('grant_path', { path })

/** Compile Typst `source` → PDF (temp preview when `outPath` is null). Returns the PDF path. */
export const compileTypst = (source: string, outPath: string | null): Promise<string> =>
  invoke('compile_typst', { source, outPath })

/** Open a file with the OS default application. */
export const openPath = (path: string): Promise<void> => invoke('open_path', { path })

/** Write `<title>.typ` + compile `<title>.pdf` into a granted folder. Returns the PDF path. */
export const saveDocument = (folder: string, title: string, source: string): Promise<string> =>
  invoke('save_document', { folder, title, source })

/** Save a plain-text / code document as `<title>.<ext>` in a granted folder. Returns the path. */
export const saveTextDocument = (folder: string, title: string, ext: string, content: string): Promise<string> =>
  invoke('save_text_document', { folder, title, ext, content })

/** Saved-document / editable filenames in a folder, newest first. */
export const listDocuments = (folder: string): Promise<string[]> => invoke('list_documents', { folder })

/** Read a saved document's source back from a folder. */
export const readDocument = (folder: string, name: string): Promise<string> =>
  invoke('read_document', { folder, name })

/** Read a text file by absolute path (must be inside a granted folder). */
export const readTextFile = (path: string): Promise<string> => invoke('read_text_file', { path })

/** Overwrite a text/code file at a granted absolute path. */
export const writeToPath = (path: string, content: string): Promise<void> =>
  invoke('write_to_path', { path, content })

/** Write Typst to `typPath` + compile a PDF beside it (granted path). Returns the PDF path. */
export const saveTypstAt = (typPath: string, source: string): Promise<string> =>
  invoke('save_typst_at', { typPath, source })

/** Write content to a temp file (to preview a generated file in its default app). Returns the path. */
export const writeTempFile = (name: string, content: string): Promise<string> =>
  invoke('write_temp_file', { name, content })

// ---------- vision ----------

/** Whether both files of a vision model are present on disk. */
export const visionPresent = (textFile: string, mmprojFile: string): Promise<boolean> =>
  invoke('vision_present', { textFile, mmprojFile })

/** Swap the engine between text and image mode on the main port. */
export const setVisionMode = (on: boolean, textFile: string, mmprojFile: string): Promise<void> =>
  invoke('set_vision_mode', { on, textFile, mmprojFile })

/** Image filenames in a folder (non-recursive), sorted. */
export const listImages = (folder: string): Promise<string[]> => invoke('list_images', { folder })

/** Read a folder image as a base64 data URL (to send to the vision model). */
export const readImageData = (folder: string, name: string): Promise<string> =>
  invoke('read_image_data', { folder, name })

// ---------- Google Drive auth (the tokens live in the Rust core, never here) ----------

/** Run the browser consent flow; resolves to the connected account's email. */
export const googleOauthStart = (clientId: string, clientSecret: string): Promise<string> =>
  invoke('google_oauth_start', { clientId, clientSecret })

/** The connected account's email, or null when not connected. */
export const googleOauthStatus = (): Promise<string | null> => invoke('google_oauth_status')

export interface GoogleConnection {
  email: string
  collaborationAccess: boolean
}

export const googleOauthConnection = (): Promise<GoogleConnection | null> => invoke('google_oauth_connection')

/** Abort a sign-in that's still waiting on the browser (no-op when none is pending). */
export const googleOauthCancel = (): Promise<void> => invoke('google_oauth_cancel')

/** Revoke (best-effort) and forget the stored Google credentials. */
export const googleOauthDisconnect = (): Promise<void> => invoke('google_oauth_disconnect')

/** Create (or find) a Drive folder by name; resolves to "created:<id>" | "exists:<id>". */
export const googleDriveCreateFolder = (name: string): Promise<string> =>
  invoke('google_drive_create_folder', { name })

/** A file listed from a Drive folder. */
export interface DriveFileInfo {
  id: string
  name: string
  modified: string
  size?: string
}

/** Append text to a file in a Drive folder (folder + file created on demand); resolves to the file id. */
export const googleDriveAppendText = (folderName: string, fileName: string, content: string): Promise<string> =>
  invoke('google_drive_append_text', { folderName, fileName, content })

/** List files in a Drive folder (created on demand), newest first. */
export const googleDriveListFolder = (folderName: string): Promise<DriveFileInfo[]> =>
  invoke('google_drive_list_folder', { folderName })

/** Read a Drive text file's content by id. */
export const googleDriveReadFile = (fileId: string): Promise<string> =>
  invoke('google_drive_read_file', { fileId })

export interface DriveWorkspace {
  id: string
  name: string
}

export interface DriveWorkspaceOption extends DriveWorkspace {
  modified: string
}

export interface DriveContextReport {
  context: string
  workspace: DriveWorkspace
  visibleFiles: number
  supportedFiles: number
  nativeFiles: number
  sources: string[]
  editableFiles: DriveEditableFile[]
}

export interface DriveEditableFile {
  id: string
  path: string
  kind: 'spreadsheet'
}

export interface SheetWriteResult {
  updatedRange: string
  updatedRows: number
  updatedColumns: number
  updatedCells: number
}

export const googleDriveRetrieveContext = (
  folderName: string,
  query: string,
  maxChars: number,
): Promise<DriveContextReport> =>
  invoke('google_drive_retrieve_context', { folderName, query, maxChars })

/** Write a confirmed rectangular block into an existing native Sheet in the selected workspace. */
export const googleDriveWriteSheetRange = (
  fileId: string,
  startCell: string,
  values: string[][],
): Promise<SheetWriteResult> =>
  invoke('google_drive_write_sheet_range', { fileId, startCell, values })

export const googleDriveWorkspace = (): Promise<DriveWorkspace | null> => invoke('google_drive_workspace')

export const googleDriveListWorkspaces = (): Promise<DriveWorkspaceOption[]> => invoke('google_drive_list_workspaces')

export const googleDriveSelectWorkspace = (folderId: string): Promise<DriveWorkspace> =>
  invoke('google_drive_select_workspace', { folderId })

export interface DriveProjectDescriptor {
  schemaVersion: 1
  projectId: string
  documentId: string
  title: string
  createdAt: number
  workspaceId: string
  workspaceName: string
  titleRevisionGuards: string[]
  titleConflict: boolean
  titleTipCount: number
}

export interface DriveProjectTitleTip {
  revision: string
  parentRevisions: string[]
  title: string
  participantId: string
  displayName: string
  timestamp: number
}

export interface DriveProjectTitleState {
  projectId: string
  documentId: string
  baseTitle: string
  title: string
  revisionGuards: string[]
  conflict: boolean
  eventCount: number
  activeEventCount: number
  snapshotCount: number
  tips: DriveProjectTitleTip[]
}

export interface DriveProjectTitleCompactionResult {
  snapshotRevision: string
  retainedEventCount: number
  activeEventCountBefore: number
  activeEventCountAfter: number
  archivedRecordCount: number
  failedArchiveCount: number
  remainingRecordCount: number
  complete: boolean
  state: DriveProjectTitleState
}

export interface DriveProjectTitleRepairInspection {
  repairRevision: string
  repairRequired: boolean
  recoverableEventCount: number
  activeRecordCount: number
  archivedRecordCount: number
  quarantinedRecordCount: number
  quarantineCandidateCount: number
  archiveCandidateCount: number
  invalidArchivedRecordCount: number
  recoverableQuarantinedRecordCount: number
  invalidQuarantinedRecordCount: number
  moveCountThisRun: number
  remainingMoveCount: number
}

export interface DriveProjectTitleRepairResult {
  repairRevision: string
  snapshotRevision: string | null
  recoverableEventCount: number
  quarantinedRecordCount: number
  archivedRecordCount: number
  failedMoveCount: number
  remainingMoveCount: number
  complete: boolean
  state: DriveProjectTitleState | null
}

export interface DriveProjectCatalog {
  projects: DriveProjectDescriptor[]
  workspaceCount: number
  skippedRootCount: number
}

export interface DriveProjectUpdate {
  id: string
  updateBase64: string
}

export interface DriveProjectPullResult {
  updates: DriveProjectUpdate[]
}

export interface DriveProjectCompactionResult {
  snapshotUpdateId: string
  snapshotByteLength: number
  activeUpdateCountBefore: number
  activeUpdateCountAfter: number
  archivedUpdateCount: number
  failedArchiveCount: number
  remainingIncludedUpdateCount: number
  retainedConcurrentUpdateCount: number
  complete: boolean
}

export const googleDriveProjectPublish = (
  projectId: string,
  documentId: string,
  title: string,
  createdAt: number,
  initialUpdateBase64: string,
): Promise<DriveProjectDescriptor> => invoke('google_drive_project_publish', {
  projectId, documentId, title, createdAt, initialUpdateBase64,
})

export const googleDriveProjectList = (): Promise<DriveProjectDescriptor[]> =>
  invoke('google_drive_project_list')

/** Explicitly browse Syzygy-owned project roots across Drive folders visible to this account. */
export const googleDriveProjectDiscover = (): Promise<DriveProjectCatalog> =>
  invoke('google_drive_project_discover')

export const googleDriveProjectTitleState = (
  projectId: string,
  documentId: string,
): Promise<DriveProjectTitleState> => invoke('google_drive_project_title_state', { projectId, documentId })

export const googleDriveProjectTitleUpdate = (
  projectId: string,
  documentId: string,
  title: string,
  expectedRevisionGuards: string[],
  participantId: string,
  displayName: string,
  timestamp: number,
): Promise<DriveProjectTitleState> => invoke('google_drive_project_title_update', {
  projectId,
  documentId,
  title,
  expectedRevisionGuards,
  participantId,
  displayName,
  timestamp,
})

export const googleDriveProjectTitleCompact = (
  projectId: string,
  documentId: string,
  expectedRevisionGuards: string[],
): Promise<DriveProjectTitleCompactionResult> => invoke('google_drive_project_title_compact', {
  projectId,
  documentId,
  expectedRevisionGuards,
})

export const googleDriveProjectTitleRepairInspect = (
  projectId: string,
  documentId: string,
): Promise<DriveProjectTitleRepairInspection> => invoke('google_drive_project_title_repair_inspect', {
  projectId,
  documentId,
})

export const googleDriveProjectTitleRepair = (
  projectId: string,
  documentId: string,
  expectedRepairRevision: string,
): Promise<DriveProjectTitleRepairResult> => invoke('google_drive_project_title_repair', {
  projectId,
  documentId,
  expectedRepairRevision,
})

export const googleDriveProjectPull = (
  projectId: string,
  documentId: string,
  knownUpdateIds: string[],
): Promise<DriveProjectPullResult> => invoke('google_drive_project_pull', {
  projectId, documentId, knownUpdateIds,
})

export const googleDriveProjectPush = (
  projectId: string,
  documentId: string,
  clientId: string,
  updateBase64: string,
): Promise<{ updateId: string }> => invoke('google_drive_project_push', {
  projectId, documentId, clientId, updateBase64,
})

export const googleDriveProjectCompact = (
  projectId: string,
  documentId: string,
  clientId: string,
  snapshotUpdateBase64: string,
  includedUpdateIds: string[],
): Promise<DriveProjectCompactionResult> => invoke('google_drive_project_compact', {
  projectId, documentId, clientId, snapshotUpdateBase64, includedUpdateIds,
})

/** The local mirror of the linked account's selected workspace
 * (Documents/Syzygy Drive/<account>/<workspace id>), created + granted on demand. */
export const googleDriveMirrorDir = (): Promise<string> => invoke('google_drive_mirror_dir')

/** Result of a mirror sync pass. */
export interface DriveSyncReport {
  pulled: number
  pushed: number
  mirror: string
  /** The pre-0.1.33 shared Documents/Syzygy folder when it still holds files; never synced. */
  legacyMirror: string | null
}

/** Two-way sync between the Drive folder and the local mirror (last-write-wins by mtime). */
export const googleDriveSyncFolder = (folderName: string): Promise<DriveSyncReport> =>
  invoke('google_drive_sync_folder', { folderName })

/** Append an exchange to a rotating transcript in the mirror (`<base>_001.md`, 256KB cap);
 * resolves to the file name written. Local-only — pair with a sync to push it to Drive. */
export const googleDriveMirrorAppendLog = (base: string, content: string): Promise<string> =>
  invoke('google_drive_mirror_append_log', { base, content })

// ---------- app ----------

/** The running app version (from Cargo). */
export const appVersion = (): Promise<string> => invoke('app_version')

// ---------- live semantic automation (MCP bridge) ----------

/** Mark the webview ready after its authenticated automation event listener is attached. */
export const automationReady = (): Promise<void> => invoke('automation_ready')

/** Exact, copy-ready connection details generated from the currently running executable. */
export const mcpConnectionInfo = (): Promise<McpConnectionInfo> => invoke('mcp_connection_info')

/** Register this exact installed executable in Codex's shared MCP configuration. */
export const codexMcpInstallLocal = (): Promise<CodexMcpInstallResult> =>
  invoke('codex_mcp_install_local')

/** Register the app-owned private-LAN control attachment in Codex's shared MCP configuration. */
export const codexMcpInstallLan = (): Promise<CodexMcpInstallResult> =>
  invoke('codex_mcp_install_lan')

/** Current opt-in outbound LAN test connection. The pairing key itself never crosses this boundary. */
export const lanAgentSettings = (): Promise<LanAgentReport> => invoke('lan_agent_settings')

/** Save and apply the outbound LAN test connection; disabled config stops and reaps its child. */
export const lanAgentConfigure = (config: LanAgentConfig): Promise<LanAgentReport> =>
  invoke('lan_agent_configure', { config })

/** Restart the saved outbound agent immediately and report its real handshake state. */
export const lanAgentReconnect = (): Promise<LanAgentReport> => invoke('lan_agent_reconnect')

/** Current app-owned private-LAN developer coordinator. Key contents remain native-only. */
export const lanDevCoordinatorSettings = (): Promise<LanDevCoordinatorReport> =>
  invoke('lan_dev_coordinator_settings')

/** Save/apply host mode; disabled config stops and reaps the coordinator before returning. */
export const lanDevCoordinatorConfigure = (
  config: LanDevCoordinatorConfig,
): Promise<LanDevCoordinatorReport> => invoke('lan_dev_coordinator_configure', { config })

/** Current app-owned research relay. It stores bounded sync updates, never awareness. */
export const collaborationRelaySettings = (): Promise<CollaborationRelayReport> =>
  invoke('collaboration_relay_settings')

/** Save/apply the research relay; disabled config stops, reaps, and verifies port release. */
export const collaborationRelayConfigure = (
  config: CollaborationRelayConfig,
): Promise<CollaborationRelayReport> => invoke('collaboration_relay_configure', { config })

/** Inspect public member metadata for one room operated here; no digest or token is returned. */
export const collaborationRelayRoomStatus = (roomId: string): Promise<RelayRoomMembershipReport> =>
  invoke('collaboration_relay_room_status', { roomId })

/** Protect one local relay room and return its initial admin credential exactly once. */
export const collaborationRelayRoomCreate = (
  projectId: string,
  roomId: string,
  device: RelayDeviceBinding | null = null,
): Promise<RelayRoomCredentialResult> => invoke('collaboration_relay_room_create', {
  projectId,
  roomId,
  ...(device ? { device } : {}),
})

/** Issue a separate bearer member credential; only its SHA-256 digest remains in relay storage. */
export const collaborationRelayMemberIssue = (
  roomId: string,
  expectedRevision: number,
  role: RelayMemberRole,
  expiresInSeconds: number | null,
  device: RelayDeviceBinding | null = null,
): Promise<RelayRoomCredentialResult> => invoke('collaboration_relay_member_issue', {
  roomId,
  expectedRevision,
  role,
  expiresInSeconds,
  ...(device ? { device } : {}),
})

/** Replace one active member capability under an exact revision and return the replacement once. */
export const collaborationRelayMemberRotate = (
  roomId: string,
  memberId: string,
  expectedRevision: number,
  expiresInSeconds: number | null,
  device: RelayDeviceBinding | null = null,
): Promise<RelayRoomCredentialResult> => invoke('collaboration_relay_member_rotate', {
  roomId,
  memberId,
  expectedRevision,
  expiresInSeconds,
  ...(device ? { device } : {}),
})

/** Revoke one member under an exact registry revision; the native runtime restarts the relay. */
export const collaborationRelayMemberRevoke = (
  roomId: string,
  memberId: string,
  expectedRevision: number,
): Promise<RelayRoomMembershipReport> => invoke('collaboration_relay_member_revoke', {
  roomId,
  memberId,
  expectedRevision,
})

/** Install or remove exact shared-approval enforcement for remote mutations on a hosted room. */
export const collaborationRelayAdminPolicyConfigure = (
  roomId: string,
  expectedRevision: number,
  config: RelayAdminPolicyConfig | null,
): Promise<RelayRoomMembershipReport> => invoke('collaboration_relay_admin_policy_configure', {
  roomId,
  expectedRevision,
  config,
})

/** Public installation-key metadata. The private Ed25519 key never crosses this boundary. */
export const collaborationIdentityStatus = (): Promise<CollaborationIdentityReport> =>
  invoke('collaboration_identity_status')

/** Sign only the bounded live-presence claim; this is not an arbitrary signing surface. */
export const collaborationIdentitySignPresence = (
  claim: PresenceIdentityClaim,
): Promise<DevicePresenceProof> => invoke('collaboration_identity_sign_presence', { claim })

/** Sign one replayable project-directory registration; this proves device-key possession, not identity or access. */
export const collaborationIdentitySignRegistration = (
  claim: ProjectDeviceRegistrationClaim,
): Promise<ProjectDeviceRegistrationProof> => invoke('collaboration_identity_sign_registration', { claim })

/** Sign one fresh relay connection claim; the capability and private key are never returned by native storage. */
export const collaborationIdentitySignRelayAccess = (
  claim: RelayAccessIdentityClaim,
): Promise<RelayAccessIdentityProof> => invoke('collaboration_identity_sign_relay_access', { claim })

/** Sign one action-bound relay administration claim; the relay still enforces enrolled admin authority. */
export const collaborationIdentitySignRelayAdmin = (
  claim: RelayAdminIdentityClaim,
): Promise<RelayAdminIdentityProof> => invoke('collaboration_identity_sign_relay_admin', { claim })

/** Sign one durable project receipt after a relay administration mutation succeeds. */
export const collaborationIdentitySignRelayAdminDecision = (
  claim: ProjectRelayAdminDecisionClaim,
): Promise<ProjectRelayAdminDecisionProof> =>
  invoke('collaboration_identity_sign_relay_admin_decision', { claim })

/**
 * Sign one exact-revision shared-directory approval. This record does not authorize the relay
 * until an independently configured relay policy requires and verifies an approval bundle.
 */
export const collaborationIdentitySignRelayAdminApproval = (
  claim: ProjectRelayAdminApprovalClaim,
): Promise<ProjectRelayAdminApprovalProof> =>
  invoke('collaboration_identity_sign_relay_admin_approval', { claim })

/** Sign one exact durable research-event digest; this proves installation-key possession, not human identity. */
export const collaborationIdentitySignResearchEvent = (
  claim: ProjectResearchEventClaim,
): Promise<ProjectResearchEventProof> =>
  invoke('collaboration_identity_sign_research_event', { claim })

/** Local project-scoped device-key decisions. This does not return or grant relay authorization. */
export const collaborationDeviceTrustStatus = (projectId: string): Promise<DeviceTrustReport> =>
  invoke('collaboration_device_trust_status', { projectId })

/** Approve/revoke one device key only if its exact local state has not changed. */
export const collaborationDeviceTrustChange = (
  projectId: string,
  keyId: string,
  expectedStatus: DeviceTrustStatus,
  action: DeviceTrustAction,
): Promise<DeviceTrustReport> => invoke('collaboration_device_trust_change', {
  projectId,
  keyId,
  expectedStatus,
  action,
})

/** Pick the pairing-key file without reading its contents into the webview. */
export async function pickLanPairingKeyFile(): Promise<string | null> {
  const selected = await open({ multiple: false, directory: false })
  return typeof selected === 'string' ? selected : null
}

/** Create fresh native-only LAN pairing material at a user-selected path. */
export async function createLanPairingKeyFile(): Promise<string | null> {
  const selected = await save({
    defaultPath: 'syzygy-network.syzygy-lan.key',
    filters: [{ name: 'Syzygy LAN pairing file', extensions: ['key'] }],
  })
  if (!selected) return null
  return invoke<string>('lan_pairing_key_create', { path: selected })
}

// ---------- optional remote-provider credentials ----------

/**
 * Run one remote-provider request. Rust shows the native, per-send disclosure before reading the
 * OS-vault key or contacting the network; approval is intentionally absent from this input shape.
 */
export const providerGenerate = (request: ProviderResearchTaskRequest): Promise<ProviderTaskOutcome> =>
  invoke('provider_generate', { request })

export const providerContinueSourceLocator = (
  request: ProviderSourceLocatorContinuationRequest,
): Promise<ProviderTaskOutcome> => invoke('provider_continue_source_locator', { request })

/**
 * Run one supported provider request over a scoped, ordered IPC channel. The native command owns
 * disclosure, credential access, transport validation, cancellation, and the final content-free
 * run record. OpenAI Responses, Anthropic Messages, Gemini Interactions, and xAI Responses implement
 * this stream contract.
 */
export const providerGenerateStream = (
  request: ProviderResearchTaskRequest,
  onEvent: (event: ProviderStreamEvent) => void,
): Promise<ProviderTaskOutcome> => {
  const channel = new Channel<ProviderStreamEvent>(onEvent)
  return invoke('provider_generate_stream', { request, onEvent: channel })
}

/** Cancel an active provider call by its caller-generated ID. */
export const providerCancel = (callId: string): Promise<boolean> =>
  invoke('provider_cancel', { callId })

/**
 * Ask once for a bounded adversarial panel scope. This creates ephemeral authority without reading
 * a key or contacting a provider; the authorized executor consumes only exact graph nodes.
 */
export const providerAdversarialAuthorize = (
  request: ProviderAdversarialAuthorizationRequest,
): Promise<ProviderBatchAuthorizationOutcome> => invoke('provider_adversarial_authorize', { request })

/** Execute one exact graph node from a previously approved adversarial batch. */
export const providerAdversarialExecute = (
  request: ProviderAdversarialCallRequest,
): Promise<ProviderTaskOutcome> => invoke('provider_adversarial_execute', { request })

/** Revoke an unused or remaining adversarial batch authorization. */
export const providerAdversarialRevoke = (authorizationId: string): Promise<boolean> =>
  invoke('provider_adversarial_revoke', { authorizationId })

/** Read the bounded, content-free scope while it remains active; null means missing or expired. */
export const providerAdversarialAuthorizationStatus = (
  authorizationId: string,
): Promise<ProviderBatchAuthorizationStatus | null> =>
  invoke('provider_adversarial_authorization_status', { authorizationId })

/** Store or replace one provider key in the OS credential vault. The key is never persisted in app state. */
export const providerCredentialSet = (provider: RemoteProviderId, secret: string): Promise<void> =>
  invoke('provider_credential_set', { provider, secret })

/** Report only whether the default OS-vault credential exists; never returns the credential. */
export const providerCredentialStatus = (provider: RemoteProviderId): Promise<boolean> =>
  invoke('provider_credential_status', { provider })

/** Delete the default provider credential from the OS vault. */
export const providerCredentialDelete = (provider: RemoteProviderId): Promise<void> =>
  invoke('provider_credential_delete', { provider })

// ---------- sandboxed researcher plugins ----------

export interface PluginRuntimeSourceSnapshot {
  snapshotId: string
  label: string
  content: string
}

export interface PluginRuntimeProjectSnapshot {
  projectId: string
  revision: string
  documentText: string
  sources: PluginRuntimeSourceSnapshot[]
}

export interface PluginRuntimeInvocation {
  invocationVersion: 1
  pluginId: string
  contributionId: string
  project: PluginRuntimeProjectSnapshot | null
}

export interface PluginRuntimeChangeProposal {
  proposalVersion: 1
  proposalId: string
  pluginId: string
  projectId: string
  expectedRevision: string
  summary: string
  content: string
  operation: 'append' | 'replace'
}

export type PluginRuntimeOutput =
  | { kind: 'no-change'; reason: string }
  | { kind: 'proposals'; proposals: PluginRuntimeChangeProposal[] }

export interface PluginRuntimeResult {
  runtimeVersion: 1
  world: 'syzygy:research/plugin@1.0.0'
  output: PluginRuntimeOutput
  limits: {
    maxComponentBytes: number
    maxEnvelopeBytes: number
    maxLinearMemoryBytes: number
    maxSources: number
    maxProposals: number
    executionFuel: number
    executionDeadlineMs: number
    ambientImportsLinked: false
  }
}

/**
 * Execute one in-memory component in the zero-import baseline world. This boundary links no WASI,
 * network, Drive, model, filesystem, clock, random, environment, or project-mutation authority.
 * Returned proposals remain untrusted until the separate authority broker and human-review path.
 */
export const pluginComponentRun = (
  componentBase64: string,
  invocation: PluginRuntimeInvocation,
): Promise<PluginRuntimeResult> => invoke('plugin_component_run', { componentBase64, invocation })

/** Complete one semantic automation request. Content is returned only to its authenticated caller. */
export const automationRespond = (
  id: string,
  reply: { ok: boolean; result?: unknown; error?: string },
): Promise<void> =>
  invoke('automation_respond', {
    id,
    ok: reply.ok,
    result: reply.result ?? null,
    error: reply.error ?? null,
  })

// ---------- high-level helpers ----------

/**
 * Save text to a user-chosen location via the native Save dialog, then grant + write it. Falls back
 * to a browser blob download in the dev build (no Tauri). Returns true if saved, false if cancelled.
 *
 * Why not just an <a download>: inside the packaged WebView2 a programmatic blob download silently
 * does nothing, which is why the in-app Export buttons appeared broken. The OS save dialog works.
 */
export async function saveTextFile(defaultName: string, content: string, mime = 'text/plain'): Promise<boolean> {
  try {
    const path = await save({ defaultPath: defaultName })
    if (!path) return false // user cancelled
    await grantPath(path) // grant the chosen file's folder so the write passes the path allowlist
    await writeToPath(path, content)
    return true
  } catch {
    downloadBlob(defaultName, content, mime) // dev browser / dialog unavailable
    return true
  }
}
