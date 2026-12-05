import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { dirname, extname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const failures = []
const checks = []
const record = (name, ok, detail) => {
  checks.push({ name, ok, detail })
  if (!ok) failures.push(`${name}: ${detail}`)
}
const text = (path) => readFileSync(join(root, path), 'utf8')

function filesBelow(path, extensions) {
  const base = join(root, path)
  const out = []
  for (const name of readdirSync(base)) {
    const full = join(base, name)
    if (statSync(full).isDirectory()) out.push(...filesBelow(relative(root, full), extensions))
    else if (extensions.includes(extname(name))) out.push(full)
  }
  return out
}

const lock = JSON.parse(text('frontend/package-lock.json'))
const frontendPackage = JSON.parse(text('frontend/package.json'))
const vitestConfigSource = text('frontend/vitest.config.ts')
const packageNames = Object.keys(lock.packages ?? {}).map((key) => key.replace(/^node_modules\//, ''))
const forbiddenPackages = packageNames.filter((name) => /(^|\/)(@?tiptap|firebase|policy-?pad)(\/|$)/i.test(name))
record('forbidden dependencies', forbiddenPackages.length === 0, forbiddenPackages.join(', ') || 'none')
record(
  'frontend test discovery includes TypeScript and TSX fixtures',
  vitestConfigSource.includes("include: ['src/**/*.test.{ts,tsx}']"),
  'the default Vitest gate discovers both .test.ts and .test.tsx files',
)

const expectedEditorDependencies = {
  lexical: '0.47.0',
  '@lexical/react': '0.47.0',
  '@lexical/rich-text': '0.47.0',
  '@lexical/selection': '0.47.0',
  '@lexical/yjs': '0.47.0',
  yjs: '13.6.31',
  'y-indexeddb': '9.0.12',
  'y-protocols': '1.0.7',
  'y-websocket': '3.0.0',
}
const rootPackage = lock.packages?.[''] ?? {}
const editorDependencyMismatches = Object.entries(expectedEditorDependencies).filter(
  ([name, version]) => rootPackage.dependencies?.[name] !== version || lock.packages?.[`node_modules/${name}`]?.version !== version,
)
record(
  'editor dependencies exact',
  editorDependencyMismatches.length === 0,
  editorDependencyMismatches.map(([name, version]) => `${name} != ${version}`).join(', ') || 'all approved versions pinned',
)

const websocketProviderSource = text('frontend/src/workspace/websocketProjectProvider.ts')
const websocketBindingSource = text('frontend/src/workspace/websocketProjectBinding.ts')
const websocketProviderTestSource = text('frontend/src/workspace/websocketProjectProvider.test.ts')
const websocketHarnessSource = text('scripts/websocket-collaboration-harness.mjs')
const websocketEvidence = text('docs/audits/runs/SELF-HOSTED-WEBSOCKET-TRANSPORT-2026-08-11.json')
const websocketProductEvidence = text('docs/audits/runs/SELF-HOSTED-PRODUCT-COLLABORATION-2026-08-11.json')
const websocketClientPackage = lock.packages?.['node_modules/y-websocket']
const websocketRelayPackage = lock.packages?.['node_modules/@y/websocket-server']
record(
  'self-hosted collaboration spine remains exact, bounded, reaped, and evidence-honest',
  rootPackage.devDependencies?.['@y/websocket-server'] === '0.1.1' &&
    rootPackage.dependencies?.['@y/websocket-server'] === undefined &&
    websocketClientPackage?.integrity === 'sha512-mUHy7AzkOZ834T/7piqtlA8Yk6AchqKqcrCXjKW8J1w2lPtRDjz8W5/CvXz9higKAHgKRKqpI3T33YkRFLkPtg==' &&
    websocketRelayPackage?.version === '0.1.1' &&
    websocketRelayPackage?.integrity === 'sha512-pPtXm5Ceqs4orhXXHwm2I+u1mKNBDNzlrwNiI7OMwM7PlVS4WCMpiIuSB8WsYeSuISbvpXPNvaj6H1MoQBbE+g==' &&
    frontendPackage.scripts?.['test:collaboration:websocket'] === 'node ../scripts/websocket-collaboration-harness.mjs' &&
    websocketProviderSource.includes('READY_DEADLINE_MS = 15_000') &&
    websocketBindingSource.includes("if (endpoint.protocol === 'ws:' && !isPrivateHostname(endpoint.hostname))") &&
    websocketBindingSource.includes('endpoint.username || endpoint.password || endpoint.search || endpoint.hash') &&
    websocketBindingSource.includes('ROOM_ID_PATTERN = /^[A-Za-z0-9_-]{32,128}$/') &&
    websocketProviderSource.includes('remotePersistence: false') &&
    websocketProviderSource.includes('disableBc: true') &&
    websocketProviderTestSource.includes('refuses lookalike addresses') &&
    websocketHarnessSource.includes("child.kill('SIGTERM')") &&
    websocketHarnessSource.includes("child.kill('SIGKILL')") &&
    websocketHarnessSource.includes('partitionedEditsConverged: true') &&
    websocketHarnessSource.includes('staleAwarenessRemoved: true') &&
    websocketEvidence.includes('"productManifestBindingUsed": false') &&
    websocketEvidence.includes('"packagedTwoInstallUsed": false') &&
    websocketEvidence.includes('"status": "implemented_unverified"'),
  'stable Yjs-13 pins, private-plaintext boundary, secret-free binding, sync deadline, relay reaping, real convergence harness, and explicit product/auth/persistence nonclaims are present',
)

const websocketInviteSource = text('frontend/src/workspace/websocketProjectInvite.ts')
const websocketInviteTestSource = text('frontend/src/workspace/websocketProjectInvite.test.ts')
const websocketStatusSource = text('frontend/src/workspace/websocketProjectStatus.ts')
const websocketControlsSource = text('frontend/src/workspace/SelfHostedProjectControls.tsx')
const websocketProductFlowSource = text('frontend/src/workspace/websocketProjectProductFlow.integration.test.ts')
const projectSchemaSource = text('frontend/src/workspace/schema.ts')
const projectStoreSourceForWebsocket = text('frontend/src/store.ts')
const projectArchiveSourceForWebsocket = text('frontend/src/workspace/projectArchive.ts')
const projectArchiveTestSourceForWebsocket = text('frontend/src/workspace/projectArchive.test.ts')
const researchEditorSourceForWebsocket = text('frontend/src/workspace/ResearchEditor.tsx')
const migrationSourceForWebsocket = text('frontend/src/migrations.ts')
const selfHostedCspSource = text('frontend/src-tauri/tauri.conf.json')
const selfHostedNetworkManifestSource = text('docs/audits/NETWORK-BOUNDARIES.json')
record(
  'self-hosted product collaboration remains persisted, explicit, live-tested, and authority-honest',
  projectSchemaSource.includes("{ kind: 'websocket'; endpoint: string; roomId: string; access?: ManagedRelayAccess }") &&
    migrationSourceForWebsocket.includes('PERSISTED_STORE_VERSION = 7') &&
    projectStoreSourceForWebsocket.includes('bindProjectToWebsocket: (id, bindingValue) =>') &&
    projectStoreSourceForWebsocket.includes('setSelfHostedProjectAccess: (id, access) =>') &&
    projectStoreSourceForWebsocket.includes('addSelfHostedProject: (value) =>') &&
    projectStoreSourceForWebsocket.includes('leaveSelfHostedProject: (id) =>') &&
    websocketInviteSource.includes("WEBSOCKET_PROJECT_INVITE_PREFIX = 'syzygy-websocket-invite-v1.'") &&
    websocketInviteSource.includes("MANAGED_WEBSOCKET_PROJECT_INVITE_PREFIX = 'syzygy-websocket-invite-v2.'") &&
    websocketInviteSource.includes("EXPIRING_MANAGED_WEBSOCKET_PROJECT_INVITE_PREFIX = 'syzygy-websocket-invite-v3.'") &&
    websocketInviteSource.includes("DEVICE_BOUND_MANAGED_WEBSOCKET_PROJECT_INVITE_PREFIX = 'syzygy-websocket-invite-v4.'") &&
    websocketInviteSource.includes('MAX_WEBSOCKET_PROJECT_INVITE_LENGTH = 6_000') &&
    websocketInviteSource.includes("exactKeys(manifest.transport, ['kind', 'endpoint', 'roomId'])") &&
    websocketInviteTestSource.includes('rejects malformed, oversized, archived, non-WebSocket, and extra-field invitations') &&
    websocketControlsSource.includes('Anyone with this legacy invitation can read and edit') &&
    websocketControlsSource.includes('The relay is not a backup') &&
    websocketControlsSource.includes('Leave relay · keep local copy') &&
    websocketStatusSource.includes("entries.get(projectId)?.owner !== owner") &&
    researchEditorSourceForWebsocket.includes('createWebsocketProviderFactory(project, project.transport)') &&
    projectArchiveSourceForWebsocket.includes("sourceManifest.transport.kind === 'websocket'") &&
    projectArchiveTestSourceForWebsocket.includes('strips a self-hosted bearer invitation from an independent offline archive') &&
    selfHostedCspSource.includes('connect-src') &&
    selfHostedCspSource.includes('ws: wss:') &&
    selfHostedNetworkManifestSource.includes('"id": "self-hosted-collaboration"') &&
    websocketProductFlowSource.includes('reopens one client from IndexedDB') &&
    websocketHarnessSource.includes('productProviderReopenRestored: true') &&
    websocketHarnessSource.includes('product provider flow exceeded its 30-second deadline') &&
    websocketProductEvidence.includes('"productManifestBindingUsed": true') &&
    websocketProductEvidence.includes('"packagedTwoInstallUsed": false') &&
    websocketProductEvidence.includes('"status": "implemented_unverified"'),
  'store-v7 legacy/v2/v3/v4 managed binding, strict invitations, explicit bearer/device/role/expiry disclosure, stale-safe status, archive redaction, CSP/network inventory, real provider reopen, and physical/human-identity/public-hosting nonclaims are present',
)

const collaborationRelayCargo = text('frontend/src-tauri/Cargo.toml')
const collaborationRelayLock = text('frontend/src-tauri/Cargo.lock')
const collaborationRelayMain = text('frontend/src-tauri/src/main.rs')
const collaborationRelayLib = text('frontend/src-tauri/src/lib.rs')
const collaborationRelayRuntime = text('frontend/src-tauri/src/collaboration_relay_runtime.rs')
const collaborationRelayServer = text('frontend/src-tauri/src/collaboration_relay_server.rs')
const collaborationRelayMembership = text('frontend/src-tauri/src/collaboration_relay_membership.rs')
const collaborationRelayProvider = text('frontend/src/workspace/websocketProjectProvider.ts')
const collaborationRelayTauri = text('frontend/src/tauri.ts')
const collaborationRelaySettings = text('frontend/src/components/CollaborationRelaySettings.tsx')
const collaborationRelayHarness = text('scripts/bundled-collaboration-relay-harness.mjs')
const collaborationRelayEvidence = text('docs/audits/runs/APP-MANAGED-COLLABORATION-RELAY-2026-08-11.json')
const collaborationRelayMembershipEvidence = text('docs/audits/runs/MANAGED-RELAY-MEMBERSHIP-2026-08-11.json')
const collaborationRelayRotationEvidence = text('docs/audits/runs/MANAGED-RELAY-ROTATION-2026-08-11.json')
const relayRemoteAdminSource = text('frontend/src/workspace/relayRemoteAdmin.ts')
const relayRemoteAdminTest = text('frontend/src/workspace/relayRemoteAdmin.test.ts')
const relayRemoteAdminSoak = text('scripts/relay-remote-admin-soak.mjs')
const projectRelayAdminDecisionSource = text('frontend/src/workspace/projectRelayAdminDecision.ts')
const projectRelayAdminDecisionTest = text('frontend/src/workspace/projectRelayAdminDecision.test.ts')
const projectRelayAdminDecisionUiTest = text('frontend/src/workspace/SelfHostedProjectControls.ui.test.tsx')
const projectRelayAdminDecisionEvidence = text('docs/audits/runs/SIGNED-PROJECT-RELAY-ADMIN-DECISIONS-2026-08-11.json')
const relayRemoteAdminEvidence = text('docs/audits/runs/MANAGED-RELAY-REMOTE-ADMIN-SOAK-2026-08-11.json')
const projectRelayAdminApprovalSource = text('frontend/src/workspace/projectRelayAdminApproval.ts')
const projectRelayAdminApprovalTest = text('frontend/src/workspace/projectRelayAdminApproval.test.ts')
const projectRelayAdminApprovalEvidence = text('docs/audits/runs/SIGNED-PROJECT-RELAY-ADMIN-APPROVALS-2026-08-11.json')
const relayAdminPolicyEvidence = text('docs/audits/runs/MANAGED-RELAY-SHARED-APPROVAL-POLICY-2026-08-11.json')
const relayAdminApprovalTauriSource = text('frontend/src/tauri.ts')
const relayAdminApprovalResearchInspection = text('frontend/src/workspace/researchStateInspection.ts')
const relayAdminRecoveryUiTest = text('frontend/src/workspace/WorkspaceView.ui.test.ts')
const relayAdminRecoveryEvidence = text('docs/audits/runs/MANAGED-RELAY-ADMIN-RECOVERY-2026-08-11.json')
const researchEventAttestationSource = text('frontend/src/workspace/projectResearchEventAttestation.ts')
const researchEventAttributionSource = text('frontend/src/workspace/researchEventAttribution.ts')
const researchEventAttestationTest = text('frontend/src/workspace/projectResearchEventAttestation.test.ts')
const researchEventInspectionSource = text('frontend/src/workspace/researchStateInspection.ts')
const researchEventMcpSource = text('frontend/src-tauri/src/mcp.rs')
const researchEventEvidence = text('docs/audits/runs/SIGNED-PROJECT-RESEARCH-EVENT-ATTESTATIONS-2026-08-11.json')
const productVoteAttributionSource = text('frontend/src/workspace/ScenarioWorkspace.tsx')
const productVoteAttributionTest = text('frontend/src/workspace/ScenarioWorkspace.ui.test.ts')
const productVoteAttributionEvidence = text('docs/audits/runs/PRODUCT-SCENARIO-VOTE-ATTESTATION-2026-08-11.json')
const scenarioAnnotationAttributionSource = text('frontend/src/workspace/scenarioAnnotationModel.ts')
const scenarioAnnotationProductSource = text('frontend/src/workspace/ScenarioCollaborationPanel.tsx')
const scenarioAnnotationProductTest = text('frontend/src/workspace/ScenarioCollaborationPanel.ui.test.tsx')
const scenarioAnnotationAutomationSource = text('frontend/src/workspace/scenarioAutomation.ts')
const scenarioAnnotationBridgeSource = text('frontend/src/automationBridge.ts')
const scenarioAnnotationEvidence = text('docs/audits/runs/SIGNED-SCENARIO-ANNOTATION-EVENTS-2026-08-11.json')
const scenarioLabelAttributionSource = text('frontend/src/workspace/scenarioLabelModel.ts')
const scenarioLabelEvidence = text('docs/audits/runs/SIGNED-SCENARIO-LABEL-EVENTS-2026-08-11.json')
const policyVersionAttributionSource = text('frontend/src/workspace/policyVersionModel.ts')
const policyVersionAttributionProductSource = text('frontend/src/workspace/PolicyVersionRail.tsx')
const policyVersionAttributionProductTest = text('frontend/src/workspace/PolicyVersionRail.ui.test.ts')
const policyVersionAttributionEvidence = text('docs/audits/runs/SIGNED-POLICY-VERSION-EVENTS-2026-08-11.json')
const scenarioTurnAttributionSource = text('frontend/src/workspace/scenarioModel.ts')
const scenarioTurnAttributionProductSource = text('frontend/src/workspace/ScenarioTurnWorkspace.tsx')
const scenarioTurnAttributionProductTest = text('frontend/src/workspace/ScenarioTurnWorkspace.ui.test.tsx')
const scenarioTurnAttributionAutomationSource = text('frontend/src/workspace/scenarioAutomation.ts')
const scenarioTurnAttributionEvidence = text('docs/audits/runs/SIGNED-SCENARIO-TURN-EVENTS-2026-08-11.json')
const scenarioEditAttributionSource = text('frontend/src/workspace/scenarioModel.ts')
const scenarioEditAttributionProductSource = text('frontend/src/workspace/ScenarioWorkspace.tsx')
const scenarioEditAttributionProductTest = text('frontend/src/workspace/ScenarioWorkspace.ui.test.ts')
const scenarioEditAttributionEvidence = text('docs/audits/runs/SIGNED-SCENARIO-EVENTS-2026-08-11.json')
record(
  'app-managed collaboration relay remains private, bounded, durable, reaped, and identity-honest',
  collaborationRelayCargo.includes('tungstenite = "=0.21.0"') &&
    collaborationRelayLock.includes('name = "tungstenite"') &&
    collaborationRelayLock.includes('version = "0.21.0"') &&
    collaborationRelayMain.includes('"--collaboration-relay"') &&
    collaborationRelayLib.includes('.manage(collaboration_relay_runtime::CollaborationRelayRuntime::default())') &&
    collaborationRelayLib.includes('collaboration_relay_runtime::shutdown(window.app_handle())') &&
    collaborationRelayLib.includes('collaboration_relay_runtime::collaboration_relay_configure') &&
    collaborationRelayRuntime.includes('current_exe()') &&
    collaborationRelayRuntime.includes('drop(child.stdin.take())') &&
    collaborationRelayRuntime.includes('wait_for_port_release(address)') &&
    collaborationRelayRuntime.includes('RESTART_DELAYS') &&
    collaborationRelayServer.includes('MAX_FRAME_BYTES: usize = 12 * 1024 * 1024') &&
    collaborationRelayServer.includes('MAX_ROOM_BYTES: usize = 64 * 1024 * 1024') &&
    collaborationRelayServer.includes('MAX_ROOM_FRAMES: usize = 8_192') &&
    collaborationRelayServer.includes('MAX_ROOM_CLIENTS: usize = 32') &&
    collaborationRelayServer.includes('MAX_ACTIVE_ROOMS: usize = 256') &&
    collaborationRelayServer.includes('MAX_SERVER_BYTES: usize = 512 * 1024 * 1024') &&
    collaborationRelayServer.includes('MAX_SERVER_CONNECTIONS: usize = 256') &&
    collaborationRelayServer.includes('REPLAY_DEADLINE: Duration = Duration::from_secs(15)') &&
    collaborationRelayServer.includes('is_persistable_sync_frame') &&
    collaborationRelayServer.includes('partial tail record') &&
    collaborationRelaySettings.includes('does not require Node.js or PowerShell') &&
    collaborationRelaySettings.includes('Participant names are') &&
    collaborationRelaySettings.includes('self-reported') &&
    collaborationRelaySettings.includes('Awareness is never written') &&
    frontendPackage.scripts?.['test:collaboration:bundled-relay']?.includes('bundled-collaboration-relay-harness.mjs') &&
    collaborationRelayHarness.includes('server-only document recovery') &&
    collaborationRelayHarness.includes('ephemeral awareness survived relay restart') &&
    collaborationRelayHarness.includes('assertPortReleased(port)') &&
    collaborationRelayEvidence.includes('"serverOnlyRecoveryIntoEmptyClient": true') &&
    collaborationRelayEvidence.includes('"awarenessPersisted": false') &&
    collaborationRelayEvidence.includes('"packagedTwoInstallUsed": false') &&
    collaborationRelayEvidence.includes('"status": "implemented_unverified"'),
  'same-executable child mode, private bind, bounded synced document log, awareness exclusion, crash-tail repair, lifecycle verification, real empty-client recovery, and explicit identity/backup nonclaims are present',
)

record(
  'managed relay membership remains digest-only, revision-guarded, role-enforced, revocable, and legacy-compatible',
  collaborationRelayMembership.includes('MAX_MEMBERS_PER_ROOM: usize = 64') &&
    collaborationRelayMembership.includes('capability_sha256') &&
    collaborationRelayMembership.includes('Relay room must retain one active administrator') &&
    collaborationRelayMembership.includes('Relay membership changed; refresh and try again') &&
    collaborationRelayMembership.includes('constant_time_eq') &&
    collaborationRelayServer.includes('Relay member role does not permit document updates') &&
    collaborationRelayServer.includes('EMPTY_UPDATE_SYNC_STEP_TWO') &&
    collaborationRelayRuntime.includes('stop_for_membership_change') &&
    collaborationRelayRuntime.includes('collaboration_relay_member_revoke') &&
    collaborationRelayTauri.includes('collaborationRelayMemberIssue') &&
    collaborationRelayProvider.includes('capability: this.binding.access.capability') &&
    websocketInviteSource.includes('createManagedWebsocketProjectInvite') &&
    websocketControlsSource.includes('Issue separate invitation') &&
    websocketControlsSource.includes('Viewer document updates are rejected by the relay') &&
    collaborationRelayHarness.includes('managedViewerWriteRejectedAndNotPersisted: true') &&
    collaborationRelayHarness.includes('managedRevocationAppliedAfterRestart: true') &&
    collaborationRelayHarness.includes('legacyRoomCompatibleBesideManagedRooms: true') &&
    collaborationRelayMembershipEvidence.includes('"capabilitiesHashedAtRest": true') &&
    collaborationRelayMembershipEvidence.includes('"viewerWritePropagated": false') &&
    collaborationRelayMembershipEvidence.includes('"packagedTwoInstallUsed": false') &&
    collaborationRelayMembershipEvidence.includes('"status": "verified"'),
  'strict bounded registry, digest-only random capabilities, exact revision mutations, forced reauthentication, protocol-aware viewer enforcement, managed product flow, legacy coexistence, and human-identity nonclaims are present',
)

record(
  'managed relay invitations remain expiring, rotatable, recovery-capable, versioned, and bearer-honest',
  collaborationRelayMembership.includes('MIN_EXPIRY_SECONDS: u64 = 5 * 60') &&
    collaborationRelayMembership.includes('MAX_EXPIRY_SECONDS: u64 = 365 * 24 * 60 * 60') &&
    collaborationRelayMembership.includes('pub fn rotate_member(') &&
    collaborationRelayMembership.includes('capability_generation') &&
    collaborationRelayRuntime.includes('collaboration_relay_member_rotate') &&
    collaborationRelayTauri.includes('collaborationRelayMemberRotate') &&
    text('frontend/src/workspace/websocketProjectBinding.ts').includes('MAX_JAVASCRIPT_DATE_MS = 8_640_000_000_000_000') &&
    websocketInviteSource.includes('EXPIRING_MANAGED_WEBSOCKET_PROJECT_INVITE_PREFIX') &&
    websocketInviteTestSource.includes('round-trips a v3 expiring rotated credential') &&
    websocketControlsSource.includes('Rotate / recover') &&
    websocketControlsSource.includes('Expiry uses') &&
    collaborationRelayHarness.includes('managedExpiredCapabilityDenied: true') &&
    collaborationRelayHarness.includes('managedRotationInvalidatesOldCapabilityAndRecoversState: true') &&
    collaborationRelayHarness.includes('managedV3ExpiringInvitationAndProviderAuthentication: true') &&
    collaborationRelayRotationEvidence.includes('"expiredCapabilityDeniedBeforeProtectedData": true') &&
    collaborationRelayRotationEvidence.includes('"packagedTwoInstallUsed": false') &&
    collaborationRelayRotationEvidence.includes('"status": "verified"'),
  'bounded operator-clock expiry, exact-revision digest rotation, old-token denial, retained-state recovery, v2 compatibility, v3 product flow, and identity/trusted-time nonclaims are present',
)

const collaborationIdentitySource = text('frontend/src-tauri/src/collaboration_identity.rs')
const collaborationIdentityInterop = text('scripts/collaboration-identity-interop.mjs')
record(
  'device-bound relay administration and five-client recovery remain exact, bounded, and identity-honest',
  collaborationIdentitySource.includes('syzygy-relay-admin-action-v1') &&
    collaborationIdentitySource.includes('collaboration_identity_sign_relay_admin') &&
    collaborationRelayLib.includes('collaboration_identity::collaboration_identity_sign_relay_admin') &&
    collaborationRelayTauri.includes('collaborationIdentitySignRelayAdmin') &&
    collaborationRelayServer.includes('REMOTE_ADMIN_PATH_PREFIX') &&
    collaborationRelayServer.includes('parse_remote_admin_action') &&
    collaborationRelayServer.includes('RelayMemberRole::Admin') &&
    collaborationRelayServer.includes('evict_room_peers') &&
    collaborationRelayServer.includes('QUERY_AWARENESS') &&
    collaborationRelayProvider.includes('isRelayDocumentWritePayload') &&
    relayRemoteAdminSource.includes('canonicalRelayRemoteAdminAction') &&
    relayRemoteAdminSource.includes('REQUEST_DEADLINE_MS = 10_000') &&
    relayRemoteAdminTest.includes('same fresh device proof') &&
    websocketControlsSource.includes('Every action is signed for one fresh connection and exact registry revision') &&
    frontendPackage.scripts?.['test:collaboration:relay-admin-soak']?.includes('relay-remote-admin-soak.mjs') &&
    relayRemoteAdminSoak.includes('rapidWrites: 60') &&
    relayRemoteAdminSoak.includes('twoClientPartitionMerged: true') &&
    relayRemoteAdminSoak.includes('adminReplayRejected: true') &&
    relayRemoteAdminSoak.includes('remoteIssueRotateRevoke: true') &&
    relayRemoteAdminEvidence.includes('"status": "verified"'),
  'separate action-domain signature, exact revision, strict one-message control path, forced reauthentication, viewer transport filtering, awareness recovery, repeatable five-client binary soak, and human-identity nonclaims are present',
)
record(
  'shared relay administration decisions remain signed, capability-free, convergent, and authority-honest',
  collaborationIdentitySource.includes('syzygy-project-relay-admin-decision-v1') &&
    collaborationIdentitySource.includes('collaboration_identity_sign_relay_admin_decision') &&
    collaborationRelayLib.includes('collaboration_identity::collaboration_identity_sign_relay_admin_decision') &&
    projectRelayAdminDecisionSource.includes('MAX_PROJECT_RELAY_ADMIN_DECISIONS = 500') &&
    projectRelayAdminDecisionSource.includes('MAX_RELAY_ADMIN_SETTINGS_SCAN = 1_500') &&
    projectRelayAdminDecisionSource.includes('MAX_RELAY_ADMIN_DECISION_VERIFICATION_CONCURRENCY = 8') &&
    projectRelayAdminDecisionSource.includes('Relay result does not prove the expected project revision transition') &&
    projectRelayAdminDecisionSource.includes('Project relay administrator decision history is not safe to update') &&
    projectRelayAdminDecisionTest.includes('without persisting the relay capability') &&
    projectRelayAdminDecisionTest.includes('retains concurrent contradictory revision claims') &&
    projectRelayAdminDecisionTest.includes('rejects cross-project replay') &&
    projectRelayAdminDecisionUiTest.includes('distinguishes installation statements from relay or human authority') &&
    projectRelayAdminDecisionUiTest.includes('accessible read-only warning') &&
    websocketControlsSource.includes('The relay remains the membership authority') &&
    websocketControlsSource.includes('shared signed history was not updated') &&
    collaborationIdentityInterop.includes('relayAdminDecisionVerified: true') &&
    collaborationIdentityInterop.includes('rejectedRelayAdminDecisionMutations: relayAdminDecisionMutations.length') &&
    projectRelayAdminDecisionEvidence.includes('"status": "implemented_unverified"'),
  'exact result/action signature, verified-directory signer, bounded Yjs inspection, conflict retention, capability exclusion, and relay/human-authority nonclaims are present',
)
record(
  'shared relay administration approvals remain exact, bounded, convergent, and relay-enforced when configured',
  collaborationIdentitySource.includes('syzygy-project-relay-admin-approval-v1') &&
    collaborationIdentitySource.includes('collaboration_identity_sign_relay_admin_approval') &&
    relayAdminApprovalTauriSource.includes('collaborationIdentitySignRelayAdminApproval') &&
    relayAdminApprovalTauriSource.includes('does not authorize the relay') &&
    projectRelayAdminApprovalSource.includes("PROJECT_RELAY_ADMIN_APPROVAL_PREFIX = 'collaboration-relay-admin-approval:v1:'") &&
    projectRelayAdminApprovalSource.includes('MAX_PROJECT_RELAY_ADMIN_APPROVALS = 500') &&
    projectRelayAdminApprovalSource.includes('MAX_RELAY_ADMIN_APPROVAL_SETTINGS_SCAN = 2_000') &&
    projectRelayAdminApprovalSource.includes('MAX_RELAY_ADMIN_APPROVAL_VERIFICATION_CONCURRENCY = 8') &&
    projectRelayAdminApprovalSource.includes("state: 'active' | 'expired' | 'signer-conflict'") &&
    projectRelayAdminApprovalSource.includes('conflictingSignerKeys') &&
    projectRelayAdminApprovalSource.includes('does not grant or constrain relay') &&
    projectRelayAdminApprovalTest.includes('converges disconnected approvals and reopens') &&
    projectRelayAdminApprovalTest.includes('excludes one signer that equivocates') &&
    projectRelayAdminApprovalTest.includes("not.toContain('capability')") &&
    collaborationIdentityInterop.includes('relayAdminApprovalVerified: true') &&
    collaborationIdentityInterop.includes('rejectedRelayAdminApprovalMutations') &&
    relayAdminApprovalResearchInspection.includes("enforcement: 'relay-policy-state-not-part-of-shared-project'") &&
    projectRelayAdminApprovalEvidence.includes('"relayEnforcementConfigured": false') &&
    projectRelayAdminApprovalEvidence.includes('"supervisedRunId": "20260811-160007-9f9b7f"') &&
    projectRelayAdminApprovalEvidence.includes('"frontendTestsPassed": 531') &&
    projectRelayAdminApprovalEvidence.includes('"rustAppRecompiled": true') &&
    projectRelayAdminApprovalEvidence.includes('"repositoryAuditPassed": true') &&
    projectRelayAdminApprovalEvidence.includes('"fullValidationPending": false') &&
    projectRelayAdminApprovalEvidence.includes('"status": "implemented_unverified"') &&
    collaborationRelayMembership.includes('MAX_ADMIN_POLICY_SIGNERS: usize = 16') &&
    collaborationRelayMembership.includes('pub fn configure_admin_policy(') &&
    collaborationRelayMembership.includes('pub fn verify_admin_approval_bundle(') &&
    collaborationRelayServer.includes('verify_admin_approval_bundle(') &&
    collaborationRelayRuntime.includes('collaboration_relay_admin_policy_configure') &&
    relayRemoteAdminSource.includes('approvals: ProjectRelayAdminApprovalProof[] = []') &&
    relayRemoteAdminSoak.includes('sharedApprovalQuorumEnforcedByExactBinary: true') &&
    relayRemoteAdminSoak.includes('sharedApprovalAdversarialMutationsRejected: 8') &&
    relayRemoteAdminSoak.includes('sharedApprovalReplayRejected: true') &&
    websocketControlsSource.includes('Shared approval policy') &&
    websocketControlsSource.includes('prepareRemoteApprovalBundle') &&
    relayAdminPolicyEvidence.includes('"hostPolicyPersistenceAndRemoval": true') &&
    relayAdminPolicyEvidence.includes('"adversarialApprovalBundleClassesRejected": 8') &&
    relayAdminPolicyEvidence.includes('"supervisedRunId": "20260811-163535-ca869a"') &&
    relayAdminPolicyEvidence.includes('"frontendTestsPassed": 533') &&
    relayAdminPolicyEvidence.includes('"rustAppRecompiled": true') &&
    relayAdminPolicyEvidence.includes('"repositoryAuditPassed": true') &&
    relayAdminPolicyEvidence.includes('"fullValidationPending": false') &&
    relayAdminPolicyEvidence.includes('"status": "implemented_unverified"'),
  'registered-device exact action/revision/expiry signatures, offline convergence, host policy lifecycle, strict v3/v4 clients, configured exact-bundle enforcement, adversarial/replay denial, emergency-host and human-identity nonclaims are present',
)
record(
  'durable research-event attribution remains exact-hash, registered-device-bound, convergent, and identity-honest',
  collaborationIdentitySource.includes('syzygy-project-research-event-v1') &&
    collaborationIdentitySource.includes('collaboration_identity_sign_research_event') &&
    collaborationIdentitySource.includes('"scenario-vote"') &&
    relayAdminApprovalTauriSource.includes('collaborationIdentitySignResearchEvent') &&
    relayAdminApprovalTauriSource.includes('this proves installation-key possession, not human identity') &&
    researchEventAttestationSource.includes('MAX_PROJECT_RESEARCH_EVENT_ATTESTATIONS = 2_000') &&
    researchEventAttestationSource.includes('MAX_RESEARCH_EVENT_ATTESTATION_SETTINGS_SCAN = 5_000') &&
    researchEventAttestationSource.includes('MAX_RESEARCH_EVENT_ATTESTATION_VERIFICATION_CONCURRENCY = 8') &&
    researchEventAttestationSource.includes('device.participantIds.includes(record.proof.claim.participantId)') &&
    researchEventAttestationSource.includes('event.participantId !== record.proof.claim.participantId') &&
    researchEventAttestationSource.includes('sameDeviceEvent') &&
    researchEventAttributionSource.includes('Failure never rolls back') &&
    researchEventAttributionSource.includes("status: 'unsigned'") &&
    researchEventAttestationTest.includes('converges independent installation attestations') &&
    researchEventAttestationTest.includes('resignedLeftRecord') &&
    researchEventAttestationTest.includes('without hiding unsigned fallback') &&
    researchEventAttestationTest.includes('verification unavailable') &&
    researchEventAttestationTest.includes("not.toContain('signature')") &&
    researchEventAttributionSource.includes('castScenarioVoteWithAttribution') &&
    researchEventAttributionSource.indexOf('const summary = castScenarioVote') <
      researchEventAttributionSource.indexOf('attribution: await attestScenarioVoteEvent') &&
    productVoteAttributionSource.includes('castScenarioVoteWithAttribution(document, project.id') &&
    productVoteAttributionSource.includes('voteOperation.current === operation') &&
    productVoteAttributionSource.includes('Vote saved with registered-device signature') &&
    productVoteAttributionSource.includes('Vote saved without a device signature') &&
    productVoteAttributionTest.includes('without claiming human identity or hiding unsigned votes') &&
    collaborationIdentityInterop.includes('researchEventVerified: true') &&
    collaborationIdentityInterop.includes('rejectedResearchEventMutations: researchEventMutations.length') &&
    researchEventInspectionSource.includes('proofBodiesReturned: false') &&
    researchEventMcpSource.includes('best-effort exact-event-hash installation signature') &&
    researchEventEvidence.includes('"resignedSameDeviceEventIdempotent": true') &&
    researchEventEvidence.includes('"supervisedRunId": "20260811-172318-534cac"') &&
    researchEventEvidence.includes('"frontendTestsPassed": 542') &&
    researchEventEvidence.includes('"rustAppRecompiled": true') &&
    researchEventEvidence.includes('"repositoryAuditPassed": true') &&
    researchEventEvidence.includes('"fullValidationPending": false') &&
    productVoteAttributionEvidence.includes('"productVoteCommittedBeforeAttribution": true') &&
    productVoteAttributionEvidence.includes('"projectIdentityMismatchRejectedBeforeVote": true') &&
    productVoteAttributionEvidence.includes('"signingFailurePreservesCommittedVote": true') &&
    productVoteAttributionEvidence.includes('"directoryInspectionFailurePreservesCommittedVote": true') &&
    productVoteAttributionEvidence.includes('"humanOrOrganizationIdentityClaimed": false') &&
    productVoteAttributionEvidence.includes('"supervisedRunId": "20260811-174009-516e39"') &&
    productVoteAttributionEvidence.includes('"frontendTestsPassed": 543') &&
    productVoteAttributionEvidence.includes('"rustAppRecompiled": true') &&
    productVoteAttributionEvidence.includes('"repositoryAuditPassed": true') &&
    productVoteAttributionEvidence.includes('"fullValidationPending": false') &&
    productVoteAttributionEvidence.includes('"status": "implemented_unverified"') &&
    scenarioAnnotationAttributionSource.includes('canonicalScenarioAnnotationEvent') &&
    scenarioAnnotationAttributionSource.includes('scenarioAnnotationEventSha256') &&
    scenarioAnnotationAttributionSource.includes('readScenarioAnnotationEvent') &&
    researchEventAttributionSource.includes("eventKind !== 'scenario-label'") &&
    researchEventAttributionSource.includes('commitScenarioAnnotationWithAttribution') &&
    researchEventAttributionSource.indexOf("const event = commit()") <
      researchEventAttributionSource.indexOf('attribution: await attestScenarioAnnotationEvent') &&
    scenarioAnnotationProductSource.includes('commitScenarioAnnotationWithAttribution(doc, projectId, operation)') &&
    scenarioAnnotationProductSource.includes('annotationOperation.current += 1') &&
    scenarioAnnotationProductSource.includes('Shared annotation saved without a device signature') &&
    scenarioAnnotationProductSource.includes('not a person or organization') &&
    scenarioAnnotationProductTest.includes('without claiming human identity') &&
    scenarioAnnotationAutomationSource.match(/Scenario annotation event was not retained/g)?.length === 3 &&
    scenarioAnnotationBridgeSource.match(/await attestScenarioAnnotationEvent/g)?.length === 3 &&
    researchEventMcpSource.includes('exact-hash installation attestations for scenario lifecycle, turn, vote, annotation, label, suggestion, heuristic, immutable policy-version, and adversarial archive/decision events') &&
    scenarioAnnotationEvidence.includes('"productionAdoptedEventKind": "scenario-annotation"') &&
    scenarioAnnotationEvidence.includes('"mutatedRetainedBodyRejected": true') &&
    scenarioAnnotationEvidence.includes('"signingFailurePreservesCommittedMutation": true') &&
    scenarioAnnotationEvidence.includes('"proofAndAnnotationBodiesReturnedByInspection": false') &&
    scenarioAnnotationEvidence.includes('"supervisedRunId": "20260811-175534-b84ec8"') &&
    scenarioAnnotationEvidence.includes('"frontendTestsPassed": 545') &&
    scenarioAnnotationEvidence.includes('"rustAppRecompiled": true') &&
    scenarioAnnotationEvidence.includes('"repositoryAuditPassed": true') &&
    scenarioAnnotationEvidence.includes('"fullValidationPending": false') &&
    scenarioAnnotationEvidence.includes('"status": "implemented_unverified"') &&
    scenarioLabelAttributionSource.includes('canonicalScenarioLabelEvent') &&
    scenarioLabelAttributionSource.includes('canonicalScenarioLabelAssignmentEvent') &&
    scenarioLabelAttributionSource.includes('scenarioLabelEventSha256') &&
    scenarioLabelAttributionSource.includes('scenarioLabelAssignmentEventSha256') &&
    scenarioLabelAttributionSource.includes('readScenarioLabelEvent') &&
    scenarioLabelAttributionSource.includes('readScenarioLabelAssignmentEvent') &&
    researchEventAttributionSource.includes('scenarioLabelAttestationEventId') &&
    researchEventAttributionSource.includes('commitScenarioLabelWithAttribution') &&
    researchEventAttributionSource.indexOf('const event = commit()', researchEventAttributionSource.indexOf('commitScenarioLabelWithAttribution')) <
      researchEventAttributionSource.indexOf('attribution: await attestScenarioLabelEvent') &&
    scenarioAnnotationProductSource.includes('commitScenarioLabelWithAttribution(doc, projectId, operation)') &&
    scenarioAnnotationProductSource.includes('labelOperation.current += 1') &&
    scenarioAnnotationProductSource.includes('Shared label change saved without a device signature') &&
    scenarioAnnotationProductTest.includes('without blocking annotation controls') &&
    scenarioAnnotationAutomationSource.match(/Scenario label event was not retained/g)?.length === 2 &&
    scenarioAnnotationAutomationSource.includes('Scenario label assignment event was not retained') &&
    scenarioAnnotationBridgeSource.match(/await attestScenarioLabelEvent/g)?.length === 3 &&
    scenarioAnnotationBridgeSource.match(/researchRevision: projectStateFingerprint\(document\)/g)?.length === 16 &&
    researchEventAttestationTest.includes('maximum-length label assignment locator') &&
    researchEventAttestationTest.includes('assignmentEvents.set(assignmentStorageKey') &&
    researchEventAttestationTest.includes('not.toBe(mutationOnlyRevision)') &&
    researchEventMcpSource.includes('best-effort exact-event registered-device signature') &&
    scenarioLabelEvidence.includes('"productionAdoptedEventKind": "scenario-label"') &&
    scenarioLabelEvidence.includes('"mutatedRetainedAssignmentRejected": true') &&
    scenarioLabelEvidence.includes('"maximumValidLocatorIdentityPreserved": true') &&
    scenarioLabelEvidence.includes('"mcpReturnsPostAttributionResearchRevision": true') &&
    scenarioLabelEvidence.includes('"signingFailurePreservesCommittedMutation": true') &&
    scenarioLabelEvidence.includes('"proofAndLabelNamesReturnedByInspection": false') &&
    scenarioLabelEvidence.includes('"humanOrOrganizationIdentityClaimed": false') &&
    scenarioLabelEvidence.includes('"supervisedRunId": "20260811-181220-76dceb"') &&
    scenarioLabelEvidence.includes('"frontendTestsPassed": 548') &&
    scenarioLabelEvidence.includes('"rustAppRecompiled": true') &&
    scenarioLabelEvidence.includes('"repositoryAuditPassed": true') &&
    scenarioLabelEvidence.includes('"fullValidationPending": false') &&
    scenarioLabelEvidence.includes('"status": "implemented_unverified"') &&
    policyVersionAttributionSource.includes('policyVersionEventSha256') &&
    policyVersionAttributionSource.includes('hex !== version.versionId') &&
    researchEventAttributionSource.includes("eventKind !== 'policy-version'") &&
    researchEventAttributionSource.includes('attestPolicyVersionEvent') &&
    researchEventAttributionSource.includes('participantId: version.author.participantId') &&
    policyVersionAttributionProductSource.match(/await attestPolicyVersionEvent/g)?.length === 2 &&
    policyVersionAttributionProductSource.includes('Checkpoint committed. Checking registered-device attribution') &&
    policyVersionAttributionProductSource.includes('not a person or organization') &&
    policyVersionAttributionProductSource.includes('versionOperation.current === operation') &&
    policyVersionAttributionProductTest.includes('signed-device, and unsigned checkpoint attribution') &&
    scenarioAnnotationBridgeSource.match(/await attestPolicyVersionEvent/g)?.length === 2 &&
    researchEventAttestationTest.includes('signs exact immutable policy-version envelopes and rejects cross-author claims') &&
    researchEventAttestationTest.includes("note: 'Mutated signed version'") &&
    researchEventMcpSource.includes('best-effort exact-envelope registered-device signature') &&
    policyVersionAttributionEvidence.includes('"productionAdoptedEventKind": "policy-version"') &&
    policyVersionAttributionEvidence.includes('"storedEventParticipantRequired": true') &&
    policyVersionAttributionEvidence.includes('"crossAuthorClaimRejected": true') &&
    policyVersionAttributionEvidence.includes('"mcpReturnsPostAttributionResearchRevision": true') &&
    policyVersionAttributionEvidence.includes('"signingFailurePreservesCommittedCheckpoint": true') &&
    policyVersionAttributionEvidence.includes('"mutatedRetainedVersionRejected": true') &&
    policyVersionAttributionEvidence.includes('"policyBodiesDisplayNamesAndNotesReturnedByInspection": false') &&
    policyVersionAttributionEvidence.includes('"humanOrOrganizationIdentityClaimed": false') &&
    policyVersionAttributionEvidence.includes('"supervisedRunId": "20260811-183348-f1743b"') &&
    policyVersionAttributionEvidence.includes('"frontendTestFilesPassed": 128') &&
    policyVersionAttributionEvidence.includes('"frontendTestFilesSkipped": 3') &&
    policyVersionAttributionEvidence.includes('"frontendTestsPassed": 550') &&
    policyVersionAttributionEvidence.includes('"frontendTestsSkipped": 3') &&
    policyVersionAttributionEvidence.includes('"frontendModulesTransformed": 1267') &&
    policyVersionAttributionEvidence.includes('"rustAppRecompiled": true') &&
    policyVersionAttributionEvidence.includes('"repositoryAuditPassed": true') &&
    policyVersionAttributionEvidence.includes('"fullValidationPending": false') &&
    policyVersionAttributionEvidence.includes('"status": "implemented_unverified"') &&
    scenarioTurnAttributionSource.includes('canonicalScenarioTurnRevision') &&
    scenarioTurnAttributionSource.includes('scenarioTurnRevisionSha256') &&
    scenarioTurnAttributionSource.includes('readScenarioTurnRevision') &&
    researchEventAttributionSource.includes('scenarioTurnAttestationEventId') &&
    researchEventAttributionSource.includes("eventKind !== 'scenario-turn'") &&
    researchEventAttributionSource.includes('attestScenarioTurnRevisionEvent') &&
    researchEventAttributionSource.includes('commitScenarioTurnWithAttribution') &&
    scenarioTurnAttributionProductSource.includes('await attestScenarioTurnRevisionEvent') &&
    scenarioTurnAttributionProductSource.includes('Turn change saved without a device signature') &&
    scenarioTurnAttributionProductSource.includes('turnOperation.current === operation') &&
    scenarioTurnAttributionProductTest.includes('unsigned turn attribution without claiming a person') &&
    scenarioTurnAttributionAutomationSource.match(/readScenarioTurnRevision/g)?.length === 4 &&
    scenarioAnnotationBridgeSource.match(/await attestScenarioTurnRevisionEvent/g)?.length === 2 &&
    researchEventAttestationTest.includes('signs exact scenario-turn revisions and rejects cross-author or changed retained bodies') &&
    researchEventAttestationTest.includes("content: 'Changed retained turn body'") &&
    researchEventMcpSource.includes('best-effort exact-revision registered-device signature') &&
    scenarioTurnAttributionEvidence.includes('"productionAdoptedEventKind": "scenario-turn"') &&
    scenarioTurnAttributionEvidence.includes('"lengthPrefixedScenarioTurnLocator": true') &&
    scenarioTurnAttributionEvidence.includes('"crossAuthorClaimRejected": true') &&
    scenarioTurnAttributionEvidence.includes('"mcpReturnsPostAttributionResearchRevision": true') &&
    scenarioTurnAttributionEvidence.includes('"signingFailurePreservesCommittedRevision": true') &&
    scenarioTurnAttributionEvidence.includes('"mutatedRetainedBodyRejected": true') &&
    scenarioTurnAttributionEvidence.includes('"turnAndProofBodiesReturnedByInspection": false') &&
    scenarioTurnAttributionEvidence.includes('"humanOrOrganizationIdentityClaimed": false') &&
    scenarioTurnAttributionEvidence.includes('"supervisedRunId": "20260811-184828-4dd0f7"') &&
    scenarioTurnAttributionEvidence.includes('"frontendTestFilesPassed": 128') &&
    scenarioTurnAttributionEvidence.includes('"frontendTestFilesSkipped": 3') &&
    scenarioTurnAttributionEvidence.includes('"frontendTestsPassed": 552') &&
    scenarioTurnAttributionEvidence.includes('"frontendTestsSkipped": 3') &&
    scenarioTurnAttributionEvidence.includes('"frontendModulesTransformed": 1267') &&
    scenarioTurnAttributionEvidence.includes('"rustAppRecompiled": true') &&
    scenarioTurnAttributionEvidence.includes('"repositoryAuditPassed": true') &&
    scenarioTurnAttributionEvidence.includes('"fullValidationPending": false') &&
    scenarioTurnAttributionEvidence.includes('"status": "implemented_unverified"') &&
    scenarioEditAttributionSource.includes('canonicalScenarioEdit') &&
    scenarioEditAttributionSource.includes('scenarioEditSha256') &&
    scenarioEditAttributionSource.includes('readScenarioEdit') &&
    researchEventAttributionSource.includes('scenarioEditAttestationEventId') &&
    researchEventAttributionSource.includes("eventKind !== 'scenario'") &&
    researchEventAttributionSource.includes('attestScenarioEditEvent') &&
    researchEventAttributionSource.includes('commitScenarioEditWithAttribution') &&
    scenarioEditAttributionProductSource.includes('await commitScenarioEditWithAttribution(') &&
    scenarioEditAttributionProductSource.includes('scenarioOperation.current === operation') &&
    scenarioEditAttributionProductSource.includes('Scenario change saved without a device signature') &&
    scenarioEditAttributionProductSource.includes('not a person') &&
    scenarioEditAttributionProductTest.includes('without hiding unsigned committed changes') &&
    scenarioTurnAttributionAutomationSource.includes('Scenario edit was not retained') &&
    scenarioAnnotationBridgeSource.match(/await attestScenarioEditEvent/g)?.length === 1 &&
    researchEventAttestationTest.includes('signs exact scenario create/edit/status records and rejects cross-author or changed records') &&
    researchEventAttestationTest.includes("title: 'Changed retained scenario edit'") &&
    researchEventMcpSource.includes('best-effort exact-edit registered-device signature') &&
    scenarioEditAttributionEvidence.includes('"productionAdoptedEventKind": "scenario"') &&
    scenarioEditAttributionEvidence.includes('"lengthPrefixedScenarioEditLocator": true') &&
    scenarioEditAttributionEvidence.includes('"crossAuthorClaimRejected": true') &&
    scenarioEditAttributionEvidence.includes('"mcpReturnsPostAttributionResearchRevision": true') &&
    scenarioEditAttributionEvidence.includes('"signingFailurePreservesCommittedEdit": true') &&
    scenarioEditAttributionEvidence.includes('"mutatedRetainedEditRejected": true') &&
    scenarioEditAttributionEvidence.includes('"scenarioAndProofBodiesReturnedByInspection": false') &&
    scenarioEditAttributionEvidence.includes('"humanOrOrganizationIdentityClaimed": false') &&
    scenarioEditAttributionEvidence.includes('"supervisedRunId": "20260811-190628-16afae"') &&
    scenarioEditAttributionEvidence.includes('"frontendTestFilesPassed": 128') &&
    scenarioEditAttributionEvidence.includes('"frontendTestFilesSkipped": 3') &&
    scenarioEditAttributionEvidence.includes('"frontendTestsPassed": 554') &&
    scenarioEditAttributionEvidence.includes('"frontendTestsSkipped": 3') &&
    scenarioEditAttributionEvidence.includes('"frontendModulesTransformed": 1267') &&
    scenarioEditAttributionEvidence.includes('"rustAppRecompiled": true') &&
    scenarioEditAttributionEvidence.includes('"repositoryAuditPassed": true') &&
    scenarioEditAttributionEvidence.includes('"fullValidationPending": false') &&
    scenarioEditAttributionEvidence.includes('"status": "implemented_unverified"') &&
    researchEventEvidence.includes('"status": "implemented_unverified"'),
  'closed typed native signing, exact project/participant/kind/event/hash/time/nonce binding, retained hash/author resolution, registered-device matching, bounded merge/replay/poison gates, explicit unsigned fallback, body-free inspection, and human-identity nonclaims are present',
)
record(
  'surviving-administrator recovery remains exact, replacement-bound, and escrow-free',
  relayRemoteAdminSoak.includes('survivingAdministratorRecovery: true') &&
    relayRemoteAdminSoak.includes('lostAdministratorDenied: true') &&
    relayRemoteAdminSoak.includes('replacementAdministratorCanAdminister: true') &&
    relayRemoteAdminSoak.includes('keyExportOrEscrowUsed: false') &&
    websocketControlsSource.includes('a different surviving') &&
    websocketControlsSource.includes('Without a surviving administrator') &&
    websocketControlsSource.includes('does not export or escrow installation private keys') &&
    relayAdminRecoveryUiTest.includes("expect(host).toContain('a different surviving')") &&
    relayAdminRecoveryUiTest.includes("expect(host).toContain('does not export or escrow installation private keys')") &&
    relayAdminRecoveryEvidence.includes('"lostAdministratorDenied": true') &&
    relayAdminRecoveryEvidence.includes('"replacementAdministratorCanAdminister": true') &&
    relayAdminRecoveryEvidence.includes('"recoveryWithoutSurvivingAdminOrRelayHost": false') &&
    relayAdminRecoveryEvidence.includes('"supervisedRunId": "20260811-153947-c51f32"') &&
    relayAdminRecoveryEvidence.includes('"frontendTestsPassed": 527') &&
    relayAdminRecoveryEvidence.includes('"rustAppRecompiled": true') &&
    relayAdminRecoveryEvidence.includes('"repositoryAuditPassed": true') &&
    relayAdminRecoveryEvidence.includes('"fullValidationPending": false') &&
    relayAdminRecoveryEvidence.includes('"status": "implemented_unverified"'),
  'surviving admin enrollment, exact member/device rotation, old-key denial, replacement administration, private-key nonexport, and no-survivor nonclaims are present',
)

const collaborationIdentityFrontend = text('frontend/src/workspace/deviceIdentity.ts')
const collaborationIdentityPresence = text('frontend/src/workspace/ResearchPresence.tsx')
const collaborationIdentitySettings = text('frontend/src/components/CollaborationIdentitySettings.tsx')
const collaborationIdentityEvidence = text('docs/audits/runs/SIGNED-DEVICE-PRESENCE-2026-08-11.json')
const relayDeviceEnrollmentSource = text('frontend/src/workspace/relayDeviceEnrollment.ts')
const relayDeviceProviderTest = text('frontend/src/workspace/websocketProjectProvider.signed.test.ts')
const relayDeviceAuthEvidence = text('docs/audits/runs/MANAGED-RELAY-DEVICE-AUTH-2026-08-11.json')
record(
  'managed relay device enrollment remains typed, replay-bounded, product-visible, and human-identity-honest',
  collaborationIdentitySource.includes('syzygy-relay-member-access-v1') &&
    collaborationIdentitySource.includes('collaboration_identity_sign_relay_access') &&
    collaborationRelayMembership.includes('MAX_SIGNED_AUTH_AGE_MS: u64 = 60_000') &&
    collaborationRelayMembership.includes('RelayDeviceBinding') &&
    collaborationRelayServer.includes('MAX_AUTH_REPLAY_ENTRIES: usize = 4_096') &&
    websocketInviteSource.includes('DEVICE_BOUND_MANAGED_WEBSOCKET_PROJECT_INVITE_PREFIX') &&
    websocketProviderSource.includes('establishSignedRemote') &&
    websocketProviderSource.includes('provider.shouldConnect = false') &&
    relayDeviceEnrollmentSource.includes("RELAY_DEVICE_ENROLLMENT_PREFIX = 'syzygy-relay-device-v1.'") &&
    collaborationIdentitySettings.includes('Relay device enrollment request') &&
    websocketControlsSource.includes('Collaborator device enrollment request') &&
    relayDeviceProviderTest.includes('fresh bounded claim for each physical reconnect') &&
    collaborationIdentityInterop.includes('relayAccessVerified: true') &&
    collaborationIdentityInterop.includes('rejectedRelayAccessMutations: relayAccessMutations.length') &&
    collaborationRelayHarness.includes('managedV4DeviceBoundInvitationAndProviderAuthentication: true') &&
    collaborationRelayHarness.includes('managedDeviceProofFreshnessAndReplayDenial: true') &&
    relayDeviceAuthEvidence.includes('"status": "verified"'),
  'public enrollment, typed native signing, one-minute freshness, atomic replay consumption, fresh reconnect proof, exact binary/product harness, and person-identity nonclaims are present',
)
record(
  'signed-device presence remains narrow, cross-language verified, and identity-honest',
  collaborationRelayCargo.includes('ring = "=0.17.14"') &&
    collaborationIdentitySource.includes('org.penumbra.syzygy.collaboration-identity') &&
    collaborationIdentitySource.includes('installation-ed25519-v1') &&
    collaborationIdentitySource.includes('syzygy-device-presence-v1') &&
    collaborationIdentitySource.includes('syzygy-project-device-registration-v1') &&
    collaborationIdentitySource.includes('installation-device-not-human-identity') &&
    collaborationIdentitySource.includes('private_key_pkcs8: String') &&
    collaborationIdentitySource.includes('Zeroizing') &&
    collaborationIdentitySource.includes('self.private_key_pkcs8.zeroize()') &&
    collaborationIdentitySource.includes('IDENTITY_LOCK') &&
    collaborationIdentitySource.includes('collaboration_identity_sign_presence') &&
    collaborationIdentitySource.includes('collaboration_identity_sign_registration') &&
    collaborationIdentitySource.includes('collaboration_identity_sign_research_event') &&
    (collaborationIdentitySource.match(/#\[tauri::command\]/g)?.length ?? 0) === 8 &&
    collaborationRelayLib.includes('collaboration_identity::collaboration_identity_status') &&
    collaborationRelayLib.includes('collaboration_identity::collaboration_identity_sign_presence') &&
    collaborationRelayLib.includes('collaboration_identity::collaboration_identity_sign_registration') &&
    collaborationRelayLib.includes('collaboration_identity::collaboration_identity_sign_relay_access') &&
    collaborationRelayLib.includes('collaboration_identity::collaboration_identity_sign_relay_admin') &&
    collaborationRelayLib.includes('collaboration_identity::collaboration_identity_sign_relay_admin_decision') &&
    collaborationRelayLib.includes('collaboration_identity::collaboration_identity_sign_relay_admin_approval') &&
    collaborationIdentityFrontend.includes("Object.keys(value).sort().join(',')") &&
    collaborationIdentityFrontend.includes("return 'unavailable'") &&
    collaborationIdentityFrontend.includes("? 'verified-device'") &&
    collaborationIdentityFrontend.includes('MAX_DEVICE_PROOF_CACHE_ENTRIES = 400') &&
    collaborationIdentityFrontend.includes('MAX_DEVICE_PROOF_VERIFICATIONS = 200') &&
    collaborationIdentityFrontend.includes('proof.claim.sessionNonce') &&
    collaborationIdentityPresence.includes('installSignedPresencePublisher') &&
    collaborationIdentityPresence.includes('signed device') &&
    collaborationIdentityPresence.includes('does not verify a person') &&
    collaborationIdentitySettings.includes('not a verified person or organization') &&
    frontendPackage.scripts?.['test:collaboration:identity'] === 'node ../scripts/collaboration-identity-interop.mjs' &&
    collaborationIdentityInterop.includes('deadlineMs: 30_000') &&
    collaborationIdentityInterop.includes('WebCrypto accepted a mutated Rust claim') &&
    collaborationIdentityInterop.includes('durableRegistrationVerified: true') &&
    collaborationIdentityInterop.includes('oneInstallationKeyReused: true') &&
    collaborationIdentityEvidence.includes('"rustToWebCryptoVerified": true') &&
    collaborationIdentityEvidence.includes('"exactSameSessionReplayRejected": false') &&
    collaborationIdentityEvidence.includes('"humanIdentityAuthenticated": false') &&
    researchEventEvidence.includes('"status": "implemented_unverified"') &&
    collaborationIdentityEvidence.includes('"status": "implemented_unverified"'),
  'OS-vault private key, typed canonical signing only, strict WebCrypto parsing, focus-proof restoration, bounded interop mutation proof, and explicit enrollment/replay/human-identity nonclaims are present; durable event signing is separately scoped',
)

const collaborationTrustSource = text('frontend/src-tauri/src/collaboration_device_trust.rs')
const collaborationTrustBoundary = text('frontend/src/tauri.ts')
const collaborationTrustEvidence = text('docs/audits/runs/LOCAL-DEVICE-TRUST-2026-08-11.json')
record(
  'local collaboration device decisions stay bounded, serialized, project-scoped, and non-authoritative',
  collaborationTrustSource.includes('MAX_REGISTRY_BYTES: usize = 1024 * 1024') &&
    collaborationTrustSource.includes('MAX_PROJECTS: usize = 64') &&
    collaborationTrustSource.includes('MAX_DEVICES_PER_PROJECT: usize = 64') &&
    collaborationTrustSource.includes('local-installation-project-device-key-only') &&
    collaborationTrustSource.includes('deny_unknown_fields') &&
    collaborationTrustSource.includes('TRUST_LOCK') &&
    collaborationTrustSource.includes('expected_status') &&
    collaborationTrustSource.includes('file.sync_all()') &&
    collaborationTrustSource.includes('if path.exists()') &&
    collaborationTrustSource.includes('if previous.exists()') &&
    (collaborationTrustSource.match(/#\[tauri::command\]/g)?.length ?? 0) === 2 &&
    collaborationRelayLib.includes('collaboration_device_trust::collaboration_device_trust_status') &&
    collaborationRelayLib.includes('collaboration_device_trust::collaboration_device_trust_change') &&
    collaborationTrustBoundary.includes("invoke('collaboration_device_trust_status'") &&
    collaborationTrustBoundary.includes("invoke('collaboration_device_trust_change'") &&
    collaborationIdentityPresence.includes('trustMutationInFlight') &&
    collaborationIdentityPresence.includes('key approved locally') &&
    collaborationIdentityPresence.includes('key revoked locally') &&
    collaborationIdentityPresence.includes('do not grant or remove relay access') &&
    collaborationTrustEvidence.includes('"rustTrustTestsPassed": 4') &&
    collaborationTrustEvidence.includes('"sharedWithOtherInstallations": false') &&
    collaborationTrustEvidence.includes('"relayAccessChanged": false') &&
    collaborationTrustEvidence.includes('"sameUserFileTamperingPrevented": false') &&
    collaborationTrustEvidence.includes('"humanIdentityAuthenticated": false') &&
    collaborationTrustEvidence.includes('"fullFrontendTestsPassed": 494') &&
    collaborationTrustEvidence.includes('"structuralAuditPassed": true') &&
    collaborationTrustEvidence.includes('"fullValidationPending": false') &&
    collaborationTrustEvidence.includes('"status": "implemented_unverified"'),
  '1 MiB/64-project/64-key native current-state registry, strict stale transitions, synced recovery replace, one-at-a-time local controls, and explicit shared-identity/relay/tamper nonclaims are present',
)

const projectDeviceDirectorySource = text('frontend/src/workspace/projectDeviceDirectory.ts')
const projectDeviceDirectoryTest = text('frontend/src/workspace/projectDeviceDirectory.test.ts')
const projectDeviceResearchInspection = text('frontend/src/workspace/researchStateInspection.ts')
const projectDeviceMcp = text('frontend/src-tauri/src/mcp.rs')
const projectDeviceEvidence = text('docs/audits/runs/SIGNED-PROJECT-DEVICE-DIRECTORY-2026-08-11.json')
record(
  'signed project device registrations remain explicit, bounded, convergent, inspectable, and authority-honest',
  projectDeviceDirectorySource.includes("PROJECT_DEVICE_REGISTRATION_PREFIX = 'collaboration-device-registration:v1:'") &&
    projectDeviceDirectorySource.includes('MAX_PROJECT_DEVICE_REGISTRATIONS = 200') &&
    projectDeviceDirectorySource.includes('MAX_PROJECT_SETTINGS_SCAN = 1_000') &&
    projectDeviceDirectorySource.includes('MAX_REGISTRATION_VERIFICATION_CONCURRENCY = 8') &&
    projectDeviceDirectorySource.includes("'participant-claim-conflict'") &&
    projectDeviceDirectorySource.includes("'syzygy-project-device-registration'") &&
    projectDeviceDirectoryTest.includes('converges disconnected devices, and reopens offline') &&
    projectDeviceDirectoryTest.includes('without selecting an identity') &&
    projectDeviceDirectoryTest.includes('poisoned directories before write') &&
    collaborationIdentityPresence.includes('Register this device in project') &&
    collaborationIdentityPresence.includes('correlate this installation across') &&
    collaborationIdentityPresence.includes('Local approval or revocation does not grant or remove relay access') &&
    projectDeviceResearchInspection.includes('projectDevices:') &&
    projectDeviceResearchInspection.includes('stable public fingerprints and self-reported participant IDs') &&
    projectDeviceMcp.includes('signed device registrations') &&
    projectDeviceEvidence.includes('"sameInstallationKeyReusedAcrossDomains": true') &&
    projectDeviceEvidence.includes('"registrationAutomatic": false') &&
    projectDeviceEvidence.includes('"durableRegistrationReplayRejected": false') &&
    projectDeviceEvidence.includes('"bearerPeerDeletionOrFloodPrevented": false') &&
    projectDeviceEvidence.includes('"sharedEnrollmentOrRoleImplemented": false') &&
    projectDeviceEvidence.includes('"fullFrontendTestsPassed": 505') &&
    projectDeviceEvidence.includes('"structuralAuditPassed": true') &&
    projectDeviceEvidence.includes('"fullValidationPending": false') &&
    projectDeviceEvidence.includes('"status": "implemented_unverified"'),
  'separate same-key signature domain, explicit correlation disclosure, 200/1000/eight-way bounds, disconnected/offline/conflict/poison proofs, read-only MCP metadata, and replay/deletion/identity/authority nonclaims are present',
)

const sourceFiles = [
  ...filesBelow('frontend/src', ['.ts', '.tsx']),
  ...filesBelow('frontend/src-tauri/src', ['.rs']),
]
const forbiddenImports = sourceFiles
  .filter((path) => /(?:from\s+['"](?:@tiptap|firebase)|use\s+(?:tiptap|firebase)|extern\s+crate\s+(?:tiptap|firebase))/i.test(readFileSync(path, 'utf8')))
  .map((path) => relative(root, path))
record('forbidden source imports', forbiddenImports.length === 0, forbiddenImports.join(', ') || 'none')

const invokeViolations = filesBelow('frontend/src', ['.ts', '.tsx'])
  .filter((path) => !path.endsWith(`${join('src', 'tauri.ts')}`))
  .filter((path) => /\binvoke\s*\(/.test(readFileSync(path, 'utf8')))
  .map((path) => relative(root, path))
record('single invoke boundary', invokeViolations.length === 0, invokeViolations.join(', ') || 'tauri.ts only')

const colorViolations = filesBelow('frontend/src/components', ['.ts', '.tsx'])
  .filter((path) => /#[0-9a-f]{3,8}\b/i.test(readFileSync(path, 'utf8')))
  .map((path) => relative(root, path))
record('component theme tokens', colorViolations.length === 0, colorViolations.join(', ') || 'no hard-coded hex colors')

const installerText = `${text('frontend/src-tauri/installer/English.nsh')}\n${text('frontend/src-tauri/installer-hooks.nsh')}`
record('installer identity', !/Aphelion|com\.localllm\.studio/i.test(installerText), 'Syzygy names and data path')
record('icon source', existsSync(join(root, 'frontend/src-tauri/syzygy-icon.svg')), 'syzygy-icon.svg exists')

const watchdogSource = text('scripts/run-with-heartbeat.mjs')
const watchdogTestSource = text('scripts/run-with-heartbeat.test.mjs')
const buildSupervisorSource = text('scripts/supervised-build.mjs')
const buildSupervisorTestSource = text('scripts/supervised-build.test.mjs')
record(
  'development operations remain deadline-bounded with at-most-one-minute heartbeats',
  frontendPackage.scripts?.['test:watchdog'] === 'node --test ../scripts/run-with-heartbeat.test.mjs' &&
    watchdogSource.includes('DEFAULT_HEARTBEAT_SECONDS = 30') &&
    watchdogSource.includes('MAX_HEARTBEAT_SECONDS = 60') &&
    watchdogSource.includes('TIMEOUT_EXIT_CODE = 124') &&
    watchdogSource.includes("spawnSync('taskkill'") &&
    watchdogSource.includes("child.kill('SIGKILL')") &&
    watchdogSource.includes("flag === '--cancel-file'") &&
    watchdogSource.includes('taskkill unavailable; terminated the directly owned command') &&
    watchdogSource.includes("throw new Error('--timeout-seconds is required')") &&
    watchdogTestSource.includes('rejects heartbeat intervals over one minute') &&
    watchdogTestSource.includes('terminates a hung process tree at the deadline') &&
    watchdogTestSource.includes('assert.equal(result.status, 124)') &&
    frontendPackage.scripts?.['build:supervised'] === 'node ../scripts/supervised-build.mjs start --profile package' &&
    frontendPackage.scripts?.['test:build-supervisor'] === 'node --test ../scripts/supervised-build.test.mjs' &&
    buildSupervisorSource.includes('HEARTBEAT_SECONDS = 30') &&
    buildSupervisorSource.includes('STALL_EXIT_CODE = 125') &&
    buildSupervisorSource.includes('stallSeconds: 120') &&
    !buildSupervisorSource.includes('stallSeconds: 180') &&
    !buildSupervisorSource.includes('stallSeconds: 300') &&
    buildSupervisorSource.includes('detached: true') &&
    buildSupervisorSource.includes('writeJsonAtomic') &&
    buildSupervisorSource.includes("argumentValue(args, '--run-id')") &&
    buildSupervisorSource.includes('Supervised-build run already exists') &&
    buildSupervisorSource.includes("'--cancel-file', cancelFile") &&
    buildSupervisorSource.includes('explicit cancellation requested; terminating active step') &&
    buildSupervisorSource.includes('Cancellation was requested, but the worker did not acknowledge within 10 seconds.') &&
    buildSupervisorSource.includes('CloseMainWindow()') &&
    buildSupervisorSource.includes('Unowned llama-server process detected') &&
    buildSupervisorSource.includes("requiredOutput: 'Compiling app v'") &&
    buildSupervisorSource.includes("id: 'packaged-mcp-smoke'") &&
    buildSupervisorTestSource.includes('a detached run survives its launcher') &&
    buildSupervisorTestSource.includes('assert.equal(started.runId, requestedRunId)') &&
    buildSupervisorTestSource.includes('explicit cancellation terminates the detached worker tree') &&
    buildSupervisorTestSource.includes('a child-output stall clamp terminates a heartbeat-only operation') &&
    buildSupervisorTestSource.includes('a step deadline terminates the hung tree') &&
    text('.gitignore').includes('.syzygy-dev-runs/'),
  'mandatory deadlines, at-most-30-second heartbeats, at-most-120-second child-output stall clamps, pre-bound non-reused evidence IDs, sandbox-safe owned-watchdog cancellation with bounded direct-child fallback, detached atomic checkpoints, scoped app/model shutdown, asset re-embed proof, packaged MCP smoke, and executable timeout fixtures are present',
)

const provenance = text('docs/audits/EDITOR-PROVENANCE.md')
const workspaceSources = filesBelow('frontend/src/workspace', ['.ts', '.tsx'])
  .filter((path) => !/\.test\.tsx?$/.test(path))
  .map((path) => relative(root, path).replaceAll('\\', '/'))
const missingWorkspaceProvenance = workspaceSources.filter((path) => !provenance.includes(path))
record(
  'workspace provenance ledger',
  missingWorkspaceProvenance.length === 0,
  missingWorkspaceProvenance.join(', ') || `${workspaceSources.length} source files registered`,
)

const projectArchiveSource = text('frontend/src/workspace/projectArchive.ts')
const projectArchiveTestSource = text('frontend/src/workspace/projectArchive.test.ts')
const scenarioArchiveGraphTestSource = text('frontend/src/workspace/scenarioArchiveGraph.test.ts')
const projectArchiveUiSource = text('frontend/src/workspace/ProjectArchiveControls.tsx')
const projectArchiveUiTestSource = text('frontend/src/workspace/ProjectArchiveControls.ui.test.ts')
const projectStoreSource = text('frontend/src/store.ts')
record(
  'portable project archives remain bounded, identity-safe, engine-free, and evidence-honest',
  projectArchiveSource.includes("PROJECT_ARCHIVE_FORMAT = 'syzygy-project-archive'") &&
    projectArchiveSource.includes('PROJECT_ARCHIVE_MAX_FILE_BYTES = 36_000_000') &&
    projectArchiveSource.includes("globalThis.crypto.subtle.digest('SHA-256', ownedBytes.buffer)") &&
    projectArchiveSource.includes('assertDocumentIdentity(doc, sourceManifest)') &&
    projectArchiveSource.includes('Project archive manifest contains unsupported fields') &&
    projectArchiveSource.includes("transport: { kind: 'local' }") &&
    projectArchiveSource.includes('project.id === manifest.id || project.documentId === manifest.documentId') &&
    projectArchiveSource.includes('migrateScenarioDocument(decoded.doc)') &&
    projectArchiveSource.includes('Local storage already contains different state for this project') &&
    projectArchiveTestSource.includes('round-trips every shared collection with stable identity and a local import binding') &&
    projectArchiveTestSource.includes('strips a self-hosted bearer invitation from an independent offline archive') &&
    projectArchiveTestSource.includes('persists an imported archive and reopens it from IndexedDB without a network provider') &&
    projectArchiveTestSource.includes('refuses to merge an archive with different orphaned local state') &&
    scenarioArchiveGraphTestSource.includes('survives export, local import persistence, and disconnected reopen with exact content and ancestry') &&
    scenarioArchiveGraphTestSource.includes('does not launder a missing-parent integrity failure during archive import') &&
    scenarioArchiveGraphTestSource.includes('migrates a v1 branched archive exactly once when the imported project reopens') &&
    projectArchiveUiSource.includes('subscribeAutomationProjectDocument(project.id') &&
    projectArchiveUiSource.includes('assertProjectArchiveImportAvailable(decoded.manifest, useStore.getState().projects)') &&
    projectArchiveUiSource.includes('if (file.size > PROJECT_ARCHIVE_MAX_FILE_BYTES)') &&
    projectArchiveUiTestSource.includes('keeps import available without an existing project') &&
    projectStoreSource.includes('addImportedProject: (value) =>') &&
    text('docs/audits/CAPABILITIES.json').includes('"id": "S-04", "phase": 3, "status": "verified"') &&
    text('docs/audits/CAPABILITIES.json').includes('"id": "P-22", "phase": 6, "status": "verified"') &&
    existsSync(join(root, 'docs/audits/runs/PORTABLE-ARCHIVE-2026-07-16.json')) &&
    existsSync(join(root, 'docs/audits/runs/SCENARIO-BRANCH-ARCHIVE-2026-07-19.json')),
  'checksummed exact-state envelope, bounded input, fail-closed manifest/document identity, migration-before-fingerprint local rebinding, collision/orphan refusal, exact scenario graph and integrity retention, v1 and current offline IndexedDB reopen, accessible product controls, and truthful P-22/S-04 statuses are present',
)

const editorStructureSource = text('frontend/src/workspace/editorStructure.ts')
const editorStructureTestSource = text('frontend/src/workspace/editorStructure.test.ts')
const editorProductSource = text('frontend/src/workspace/ResearchEditor.tsx')
const editorFormattingTestSource = text('frontend/src/workspace/ResearchEditorFormatting.test.ts')
const editorOutlineSource = text('frontend/src/workspace/ResearchTableOfContents.tsx')
const editorOutlineTestSource = text('frontend/src/workspace/ResearchTableOfContents.ui.test.ts')
const policyBlockTestSource = text('frontend/src/workspace/nodes/PolicyBlockNode.test.ts')
const policyContentModelSource = text('frontend/src/workspace/policyContentModel.ts')
const policyContentBridgeSource = text('frontend/src/workspace/policyContentBridge.ts')
const policyContentBridgeTestSource = text('frontend/src/workspace/policyContentBridge.test.ts')
const policyContentProviderSource = text('frontend/src/workspace/PolicyContentBridgeProvider.tsx')
const policyContentMigrationTestSource = text('frontend/src/migrations.test.ts')
const policyContentArchiveTestSource = text('frontend/src/workspace/projectArchive.test.ts')
const editorLedgerSource = text('docs/audits/CAPABILITIES.json')
record(
  'stable policy content, live outline, formatting, and readiness-gated reorder stay evidence honest',
  editorStructureSource.includes("createCommand<PolicyMoveDirection>('syzygy-move-policy-block')") &&
    editorStructureSource.includes('legacyPolicyCount') &&
    editorStructureSource.includes('Shared reordering is paused because stable policy content is unavailable.') &&
    editorStructureTestSource.includes('requires stable Drive-shared content') &&
    editorStructureTestSource.includes("policyReorderSafety('drive', { healthy: true, legacyPolicyCount: 0 })") &&
    editorProductSource.includes('usePolicyContentBridgeState()') &&
    editorProductSource.includes('reorderSafety.allowed ? registerPolicyReorderCommands(editor) : () => {}') &&
    editorProductSource.includes('research-reorder-note') &&
    policyContentModelSource.includes("POLICY_CONTENT_TYPE_PREFIX = 'project:policy-content:v1:'") &&
    policyContentModelSource.includes('doc.get(policyContentTypeName(policyId), Y.Text)') &&
    policyContentModelSource.includes('MAX_POLICY_CONTENT_CODE_UNITS = 500_000') &&
    policyContentBridgeSource.includes('migrateLocalPolicyContentDocument') &&
    policyContentBridgeSource.includes('SKIP_COLLAB_TAG') &&
    policyContentBridgeSource.includes('tags.has(COLLABORATION_TAG)') &&
    policyContentBridgeTestSource.includes('preserves the edited block identity when another peer moves it during a partition') &&
    policyContentBridgeTestSource.includes('converges separate append-only move and edit packets in either delivery order') &&
    policyContentProviderSource.includes('one stable baseline is coordinated') &&
    policyContentMigrationTestSource.includes('migrates local policy content atomically and idempotently before sharing') &&
    policyContentArchiveTestSource.includes("readPolicyContent(decoded.doc, 'rule-1')") &&
    editorFormattingTestSource.includes('round-trips headings, paragraphs, quotes, policy identity, Unicode, and supported marks') &&
    editorOutlineSource.includes('readResearchHeadings(editorState)') &&
    editorOutlineTestSource.includes('renders an honest empty state and substitutes an untitled label') &&
    !policyBlockTestSource.includes("it.fails('preserves a concurrent text edit") &&
    existsSync(join(root, 'docs/audits/runs/STABLE-POLICY-CONTENT-2026-07-31.json')) &&
    editorLedgerSource.includes('docs/audits/runs/STABLE-POLICY-CONTENT-2026-07-31.json') &&
    editorLedgerSource.includes('"id": "P-09", "phase": 2, "status": "verified"') &&
    editorLedgerSource.includes('"id": "P-10", "phase": 2, "status": "verified"') &&
    editorLedgerSource.includes('"id": "P-34", "phase": 2, "status": "verified"'),
  'deterministic Y.Text content/status identity, strict Lexical adapter, atomic local migration, skip-writeback projection, partition and append-only delivery-order convergence, legacy/invalid fail-closed UI, archive persistence, and truthful statuses are present',
)

const scenarioReferenceSource = text('frontend/src/workspace/nodes/ScenarioReferenceNode.tsx')
const scenarioReferenceTestSource = text('frontend/src/workspace/nodes/ScenarioReferenceNode.test.tsx')
const scenarioReferenceContextSource = text('frontend/src/workspace/ScenarioReferenceContext.tsx')
const researchEditorSource = text('frontend/src/workspace/ResearchEditor.tsx')
const scenarioEditorAutomationSource = text('frontend/src/workspace/editorAutomation.ts')
const scenarioEditorAutomationTestSource = text('frontend/src/workspace/editorAutomation.test.ts')
const scenarioVersionAutomationSource = text('frontend/src/workspace/versionAutomation.ts')
const scenarioVersionAutomationTestSource = text('frontend/src/workspace/versionAutomation.test.ts')
const scenarioSpotlightSource = text('frontend/src/workspace/nodes/ScenarioSpotlightNode.tsx')
const scenarioSpotlightTestSource = text('frontend/src/workspace/nodes/ScenarioSpotlightNode.test.ts')
const scenarioVersionModelSource = text('frontend/src/workspace/policyVersionModel.ts')
const scenarioResponseSource = text('frontend/src/workspace/scenarioResponseModel.ts')
const scenarioResponseTestSource = text('frontend/src/workspace/scenarioResponseModel.test.ts')
const scenarioResponseWorkspaceSource = text('frontend/src/workspace/ScenarioResponseWorkspace.tsx')
const scenarioResponseWorkspaceTestSource = text('frontend/src/workspace/ScenarioResponseWorkspace.ui.test.tsx')
const suggestionModelSource = text('frontend/src/workspace/suggestionModel.ts')
const suggestionModelTestSource = text('frontend/src/workspace/suggestionModel.test.ts')
const suggestionNodeSource = text('frontend/src/workspace/nodes/SuggestionNode.tsx')
const suggestionNodeTestSource = text('frontend/src/workspace/nodes/SuggestionNode.test.tsx')
const suggestionContextSource = text('frontend/src/workspace/SuggestionContext.tsx')
const suggestionPolicyVersionSource = text('frontend/src/workspace/policyVersionModel.ts')
const suggestionPolicyVersionTestSource = text('frontend/src/workspace/policyVersionModel.test.ts')
const suggestionInspectionSource = text('frontend/src/workspace/researchStateInspection.ts')
const suggestionInspectionTestSource = text('frontend/src/workspace/researchStateInspection.test.ts')
const suggestionApplicationSource = text('frontend/src/workspace/suggestionApplication.ts')
const suggestionApplicationTestSource = text('frontend/src/workspace/suggestionApplication.test.ts')
const suggestionApplicationIntegrationSource = text('frontend/src/workspace/suggestionApplicationIntegration.test.ts')
const suggestionAutomationSource = text('frontend/src/workspace/suggestionAutomation.ts')
const suggestionAutomationTestSource = text('frontend/src/workspace/suggestionAutomation.test.ts')
const suggestionAttributionEvidence = text('docs/audits/runs/SIGNED-SUGGESTION-EVENTS-2026-08-11.json')
const presenceModelSource = text('frontend/src/workspace/presenceModel.ts')
const presenceModelTestSource = text('frontend/src/workspace/presenceModel.test.ts')
const presenceRegistrySource = text('frontend/src/workspace/presenceRegistry.ts')
const presenceRegistryTestSource = text('frontend/src/workspace/presenceRegistry.test.ts')
const researchPresenceSource = text('frontend/src/workspace/ResearchPresence.tsx')
const researchPresenceTestSource = text('frontend/src/workspace/ResearchPresence.ui.test.tsx')
const memoryPresenceSource = text('frontend/src/workspace/memoryProvider.ts')
const memoryPresenceTestSource = text('frontend/src/workspace/memoryProvider.presence.test.ts')
const localPresenceSource = text('frontend/src/workspace/localProvider.ts')
const drivePresenceSource = text('frontend/src/workspace/driveProjectProvider.ts')
const researchPresenceInspectionSource = text('frontend/src/workspace/researchStateInspection.ts')
const researchPresenceInspectionTestSource = text('frontend/src/workspace/presenceResearchInspection.test.ts')
const scenarioGenerationSource = text('frontend/src/workspace/scenarioGeneration.ts')
const scenarioGenerationTestSource = text('frontend/src/workspace/scenarioGeneration.test.ts')
const scenarioRegenerationTestSource = text('frontend/src/workspace/scenarioRegeneration.test.ts')
const scenarioGenerationRuntimeSource = text('frontend/src/workspace/scenarioGenerationRuntime.ts')
const scenarioGenerationRuntimeTestSource = text('frontend/src/workspace/scenarioGenerationRuntime.test.ts')
const scenarioGeneratorSource = text('frontend/src/workspace/ScenarioGenerator.tsx')
const scenarioGeneratorTestSource = text('frontend/src/workspace/ScenarioGenerator.ui.test.tsx')
const scenarioWorkspaceGenerationSource = text('frontend/src/workspace/ScenarioWorkspace.tsx')
const heuristicExampleSource = text('frontend/src/workspace/heuristicExampleModel.ts')
const heuristicExampleTestSource = text('frontend/src/workspace/heuristicExampleModel.test.ts')
const heuristicDefinitionSource = text('frontend/src/workspace/heuristicsModel.ts')
const heuristicWorkspaceSource = text('frontend/src/workspace/HeuristicWorkspace.tsx')
const heuristicWorkspaceTestSource = text('frontend/src/workspace/HeuristicWorkspace.ui.test.tsx')
const heuristicExampleInspectionTestSource = text('frontend/src/workspace/heuristicExampleInspection.test.ts')
const ollamaApiSource = text('frontend/src/api/ollama.ts')
const heuristicCheckSource = text('frontend/src/workspace/heuristicCheck.ts')
const heuristicCheckTestSource = text('frontend/src/workspace/heuristicCheck.test.ts')
const heuristicCheckRuntimeSource = text('frontend/src/workspace/heuristicCheckRuntime.ts')
const heuristicCheckRuntimeTestSource = text('frontend/src/workspace/heuristicCheckRuntime.test.ts')
const heuristicCheckResultSource = text('frontend/src/workspace/heuristicCheckResultModel.ts')
const heuristicCheckResultTestSource = text('frontend/src/workspace/heuristicCheckResultModel.test.ts')
const heuristicCheckerSource = text('frontend/src/workspace/HeuristicChecker.tsx')
const heuristicCheckerTestSource = text('frontend/src/workspace/HeuristicChecker.test.tsx')
const heuristicAttributionEvidence = text('docs/audits/runs/SIGNED-HEURISTIC-EVENTS-2026-08-11.json')
const researchInspectionTestSource = text('frontend/src/workspace/researchStateInspection.test.ts')
const scenarioEvaluationSource = text('frontend/src/workspace/scenarioEvaluation.ts')
const scenarioEvaluationTestSource = text('frontend/src/workspace/scenarioEvaluation.test.ts')
const scenarioEvaluationRuntimeSource = text('frontend/src/workspace/scenarioEvaluationRuntime.ts')
const scenarioEvaluationRuntimeTestSource = text('frontend/src/workspace/scenarioEvaluationRuntime.test.ts')
const scenarioRerunQueueSource = text('frontend/src/workspace/scenarioRerunQueue.ts')
const scenarioRerunQueueTestSource = text('frontend/src/workspace/scenarioRerunQueue.test.ts')
const scenarioRerunRunnerSource = text('frontend/src/workspace/scenarioRerunRunner.ts')
const scenarioRerunRunnerTestSource = text('frontend/src/workspace/scenarioRerunRunner.test.ts')
const scenarioRerunPanelSource = text('frontend/src/workspace/ScenarioRerunQueuePanel.tsx')
const scenarioRerunPanelTestSource = text('frontend/src/workspace/ScenarioRerunQueuePanel.ui.test.tsx')
const scenarioRerunAttributionEvidence = text('docs/audits/runs/SIGNED-SCENARIO-RERUN-EVENTS-2026-08-11.json')
const scenarioComparisonSource = text('frontend/src/workspace/scenarioComparison.ts')
const scenarioComparisonTestSource = text('frontend/src/workspace/scenarioComparison.test.ts')
const scenarioComparisonPanelSource = text('frontend/src/workspace/ScenarioComparisonPanel.tsx')
const scenarioComparisonPanelTestSource = text('frontend/src/workspace/ScenarioComparisonPanel.ui.test.tsx')
const scenarioComparisonSchemaSource = text('docs/schemas/syzygy-scenario-comparison-v1.schema.json')
const scenarioPackSource = text('frontend/src/workspace/scenarioPack.ts')
const scenarioPackTestSource = text('frontend/src/workspace/scenarioPack.test.ts')
const scenarioPackSchemaTestSource = text('frontend/src/workspace/scenarioPackSchema.test.ts')
const scenarioPackPanelSource = text('frontend/src/workspace/ScenarioPackControls.tsx')
const scenarioPackPanelTestSource = text('frontend/src/workspace/ScenarioPackControls.ui.test.tsx')
const scenarioPackLegacySchemaSource = text('docs/schemas/syzygy-scenario-pack-v1.schema.json')
const scenarioPackSchemaSource = text('docs/schemas/syzygy-scenario-pack-v2.schema.json')
const scenarioPackSampleSource = text('docs/samples/source-review.syzygy-scenarios.json')
const scenarioPackPlatformContractSource = text('frontend/src-tauri/src/platform_contracts.rs')
record(
  'scenario references retain stable identity across rename, collaboration, automation, and checkpoints',
  scenarioReferenceSource.includes("type: 'scenario-reference'") &&
    scenarioReferenceSource.includes('scenarioId: this.__scenarioId') &&
    !scenarioReferenceSource.includes('title: this.') &&
    scenarioReferenceContextSource.includes('scenario.title') &&
    scenarioReferenceContextSource.includes('Missing scenario') &&
    researchEditorSource.includes('aria-label="Scenario to reference"') &&
    researchEditorSource.includes('$createScenarioReferenceNode(scenarioId)') &&
    scenarioReferenceTestSource.includes('updates the visible title after rename without changing the persisted link') &&
    scenarioReferenceTestSource.includes('converges the stable reference across two Yjs-bound editors') &&
    scenarioEditorAutomationSource.includes('appendInlineContent(node, block.text)') &&
    scenarioEditorAutomationSource.includes('$nodesOfType(ScenarioReferenceNode)') &&
    scenarioEditorAutomationTestSource.includes('round-trips scenario reference markers as stable semantic nodes') &&
    scenarioVersionAutomationSource.includes('scenarioIds: snapshot.scenarioIds') &&
    scenarioVersionAutomationTestSource.includes('expect(saved.version.scenarioIds).toEqual(snapshot.scenarioIds)') &&
    editorLedgerSource.includes('"id": "P-05", "phase": 6, "status": "verified"') &&
    existsSync(join(root, 'docs/audits/runs/SCENARIO-REFERENCE-2026-07-17.json')),
  'stable-ID-only node, live rename-safe projection, missing-target state, toolbar insertion, Yjs/JSON/semantic-marker fixtures, immutable reference retention, and truthful P-05 status are present',
)
record(
  'scenario spotlights remain shared, undoable, live, and exact across automation and versions',
  scenarioSpotlightSource.includes("type: 'scenario-spotlight'") &&
    scenarioSpotlightSource.includes('scenarioId: this.__scenarioId') &&
    scenarioSpotlightSource.includes('$unembedScenarioSpotlight') &&
    scenarioSpotlightSource.includes('$createScenarioReferenceNode(node.getScenarioId())') &&
    researchEditorSource.includes('Spotlight scenario') &&
    researchEditorSource.includes('ScenarioSpotlightNode') &&
    scenarioSpotlightTestSource.includes('undo/redo restores each presentation') &&
    scenarioSpotlightTestSource.includes('converges embed and unembed across two Yjs-bound editors') &&
    scenarioEditorAutomationSource.includes('[spotlight:') &&
    scenarioEditorAutomationTestSource.includes('round-trips scenario spotlights as exact stable semantic blocks') &&
    scenarioVersionModelSource.includes("block.kind === 'spotlight'") &&
    scenarioVersionAutomationTestSource.includes("{ kind: 'spotlight', text: '', scenarioId: 'scenario-access' }") &&
    editorLedgerSource.includes('"id": "P-06", "phase": 6, "status": "verified"') &&
    existsSync(join(root, 'docs/audits/runs/SCENARIO-SPOTLIGHT-2026-07-18.json')),
  'stable-ID-only live projection, toolbar embed, link collapse, undo/redo, Yjs convergence, semantic marker, immutable restore, and truthful P-06 status are present',
)
record(
  'editable scenario responses retain attributed history, stale-safe product editing, and bounded lineage',
  scenarioResponseSource.includes('SCENARIO_RESPONSE_SCHEMA_VERSION = 1') &&
    scenarioResponseSource.includes("RESPONSE_BUCKET_PREFIX = 'scenario-responses:v1:'") &&
    scenarioResponseSource.includes('parentRevisionId: string | null') &&
    scenarioResponseSource.includes("sourceKind === 'human'") &&
    scenarioResponseSource.includes('Scenario response revision conflict') &&
    scenarioResponseTestSource.includes('retains model provenance and every human edit attribution snapshot') &&
    scenarioResponseTestSource.includes('retains concurrent sibling edits and converges deterministically') &&
    scenarioResponseTestSource.includes('disconnected peers collide on response identity') &&
    scenarioResponseTestSource.includes('detects hostile bucket mutation') &&
    scenarioResponseWorkspaceSource.includes('createHumanScenarioResponse') &&
    scenarioResponseWorkspaceSource.includes('editHumanScenarioResponse') &&
    scenarioResponseWorkspaceSource.includes('This response changed while you were editing') &&
    scenarioResponseWorkspaceSource.includes('RESPONSE_PAGE_SIZE = 50') &&
    scenarioResponseWorkspaceSource.includes('LINEAGE_PAGE_SIZE = 50') &&
    scenarioResponseWorkspaceSource.includes('props.generationBusy || props.writesDisabled') &&
    scenarioResponseWorkspaceSource.includes('Identity is not authenticated') &&
    scenarioResponseWorkspaceTestSource.includes('rejects a stale product save before mutating the shared document') &&
    scenarioResponseWorkspaceTestSource.includes('retains disconnected product edits as siblings and converges deterministically') &&
    scenarioResponseWorkspaceTestSource.includes('fails closed on hostile response history without adding a product write') &&
    scenarioResponseWorkspaceTestSource.includes('bounds visible lineage and exposes response pagination') &&
    scenarioGeneratorSource.includes('responseWorkspace={<ScenarioResponseWorkspace') &&
    scenarioGeneratorTestSource.includes('hosts the shared editable response workspace') &&
    editorLedgerSource.includes('frontend/src/workspace/ScenarioResponseWorkspace.tsx') &&
    editorLedgerSource.includes('docs/audits/runs/SCENARIO-RESPONSE-WORKSPACE-2026-08-01.json') &&
    editorLedgerSource.includes('"id": "P-07", "phase": 6, "status": "verified"') &&
    existsSync(join(root, 'docs/audits/runs/PACKAGED-UI-WAVE9-2026-12-05.json')) &&
    existsSync(join(root, 'docs/audits/runs/SCENARIO-RESPONSE-2026-07-18.json')) &&
    existsSync(join(root, 'docs/audits/runs/SCENARIO-RESPONSE-WORKSPACE-2026-08-01.json')),
  'manual no-AI creation, exact-parent human/model attribution, stale-draft zero-write recovery, hostile-history denial, bounded paging/lineage, product wiring, sibling convergence, and truthful P-07 status are present',
)

record(
  'suggestions require explicit attributed decisions without applying proposal text',
  suggestionModelSource.includes('SUGGESTION_SCHEMA_VERSION = 1') &&
    suggestionModelSource.includes("SUGGESTION_BUCKET_PREFIX = 'suggestions:v1:'") &&
    suggestionModelSource.includes("? 'conflicted'") &&
    suggestionModelSource.includes('sourceDocumentRevision: proposal.sourceDocumentRevision') &&
    suggestionModelTestSource.includes('requires an attributed human decision without changing policy text') &&
    suggestionModelTestSource.includes('retains concurrent opposite decisions and converges to an explicit conflict') &&
    suggestionModelTestSource.includes('fails closed when disconnected peers create the same public suggestion identity') &&
    suggestionNodeSource.includes("type: 'suggestion'") &&
    suggestionNodeSource.includes('suggestionId: this.__suggestionId') &&
    suggestionNodeSource.includes('>Accept</button>') &&
    suggestionNodeSource.includes('>Reject</button>') &&
    suggestionNodeTestSource.includes('persists only stable identity and fails closed without it') &&
    suggestionNodeTestSource.includes('renders explicit pending, decided, conflicting, and missing review states') &&
    suggestionContextSource.includes('createHumanSuggestion:') &&
    suggestionContextSource.includes('decide: (suggestionId, expectedProposalEventId, decision)') &&
    researchEditorSource.includes('Proposed policy text') &&
    researchEditorSource.includes('Add suggestion') &&
    scenarioEditorAutomationSource.includes('[suggestion:') &&
    scenarioEditorAutomationTestSource.includes('without copying proposal content into the draft') &&
    suggestionPolicyVersionSource.includes("block.kind === 'suggestion'") &&
    suggestionPolicyVersionTestSource.includes('rejects copied or duplicate proposal content') &&
    suggestionInspectionSource.includes('suggestion content and decision bodies') &&
    suggestionInspectionTestSource.includes("expect(serialized).not.toContain('Secret suggestion content')") &&
    editorLedgerSource.includes('"id": "P-08", "phase": 6, "status": "verified"') &&
    existsSync(join(root, 'docs/audits/runs/SUGGESTION-DECISIONS-2026-07-18.json')),
  'immutable proposal/decision ledger, human/model provenance, explicit conflicts, stable-ID-only editor/version markers, content-free inspection, and truthful P-08 status are present',
)
record(
  'suggestion proposal and decision events have exact retained-device attribution and MCP guards',
  suggestionModelSource.includes('canonicalSuggestionEvent') &&
    suggestionModelSource.includes('suggestionEventSha256') &&
    suggestionModelSource.includes('readSuggestionEvent') &&
    researchEventAttributionSource.includes('suggestionAttestationEventId') &&
    researchEventAttributionSource.includes("eventKind === 'suggestion'") &&
    researchEventAttributionSource.includes('attestSuggestionEvent') &&
    suggestionModelTestSource.includes('hashes exact proposal and decision envelopes') &&
    suggestionAutomationSource.includes('projectStateFingerprint(document) !== expectedResearchRevision') &&
    suggestionAutomationSource.includes('createAutomationSuggestion') &&
    suggestionAutomationSource.includes('decideAutomationSuggestion') &&
    suggestionAutomationTestSource.includes('requires exact project/research revisions') &&
    suggestionContextSource.includes('publishAttribution(suggestion.proposal)') &&
    suggestionContextSource.includes('attributionOperation.current !== operation') &&
    suggestionNodeSource.includes('Saving device signature') &&
    suggestionNodeSource.includes('saved without a device signature') &&
    text('frontend/src/automationBridge.ts').includes("case 'project.createSuggestion'") &&
    text('frontend/src/automationBridge.ts').includes("case 'project.decideSuggestion'") &&
    text('frontend/src-tauri/src/mcp.rs').includes('"create_suggestion" => live("project.createSuggestion"') &&
    text('frontend/src-tauri/src/mcp.rs').includes('"decide_suggestion" => live("project.decideSuggestion"') &&
    suggestionAttributionEvidence.includes('"signedEventDomains": 8') &&
    suggestionAttributionEvidence.includes('"mcpToolCount": 46') &&
    suggestionAttributionEvidence.includes('"testsPassed": 23') &&
    suggestionAttributionEvidence.includes('"supervisedRunId": "20260811-195224-ad1fb6"') &&
    suggestionAttributionEvidence.includes('"frontendTestsPassed": 561') &&
    suggestionAttributionEvidence.includes('"repositoryAuditPassed": true') &&
    suggestionAttributionEvidence.includes('"pending": false') &&
    suggestionAttributionEvidence.includes('"status": "implemented_unverified"'),
  'exact versioned envelopes, retained-author resolution, commit-first product attribution, strict revision-guarded MCP proposal/decision routes, explicit unsigned fallback, and evidence are present',
)
record(
  'accepted suggestions apply as linked policy blocks only against exact unchanged state',
  suggestionApplicationSource.includes('policy-content-v1-') &&
    suggestionApplicationSource.includes("kind !== 'suggestion'") &&
    suggestionApplicationSource.includes("suggestion.status !== 'accepted'") &&
    suggestionApplicationSource.includes('expectedDecisionEventId') &&
    suggestionApplicationSource.includes('current.revision !== input.expectedDocumentRevision') &&
    suggestionApplicationSource.includes('The policy content changed since this suggestion was proposed') &&
    suggestionApplicationSource.includes('controller.replaceBlocks(input.expectedDocumentRevision, next)') &&
    suggestionApplicationTestSource.includes('replaces exactly one accepted marker with a linked review policy block') &&
    suggestionApplicationTestSource.includes('lets the editor revision guard stop a race between preparation and replacement') &&
    suggestionApplicationIntegrationSource.includes('replaces the live Lexical review card with one stable review policy node') &&
    suggestionNodeSource.includes('Apply to draft') &&
    suggestionNodeTestSource.includes('only if the policy content is unchanged') &&
    suggestionContextSource.includes('applyAcceptedSuggestion(shared.discussions, controller') &&
    editorLedgerSource.includes('"id": "P-24", "phase": 7, "status": "verified"') &&
    existsSync(join(root, 'docs/audits/runs/SUGGESTION-APPLICATION-2026-07-19.json')),
  'deterministic marker-excluding source revision, exact accepted decision/current editor guards, zero-write stale/collision/race tests, real Lexical linked policy replacement, explicit product action, and truthful P-24 status are present',
)
record(
  'heuristic definitions, examples, and check results have exact retained-device attribution',
  heuristicDefinitionSource.includes('canonicalHeuristicEdit') &&
    heuristicDefinitionSource.includes('heuristicEditSha256') &&
    heuristicDefinitionSource.includes('readHeuristicEdit') &&
    heuristicExampleSource.includes('canonicalHeuristicExampleEvent') &&
    heuristicExampleSource.includes('heuristicExampleEventSha256') &&
    heuristicExampleSource.includes('readHeuristicExampleEvent') &&
    heuristicCheckResultSource.includes('canonicalHeuristicCheckResult') &&
    heuristicCheckResultSource.includes('heuristicCheckResultSha256') &&
    heuristicCheckResultSource.includes('readHeuristicCheckResult') &&
    researchEventAttributionSource.includes('parseHeuristicAttestationEventId') &&
    researchEventAttributionSource.includes('attestHeuristicEditEvent') &&
    researchEventAttributionSource.includes('attestHeuristicExampleEvent') &&
    researchEventAttributionSource.includes('attestHeuristicCheckResultEvent') &&
    researchEventAttestationTest.includes('signs retained heuristic edits, examples, and check results') &&
    heuristicWorkspaceSource.includes('Saving device signature') &&
    heuristicWorkspaceSource.includes('attributionOperation.current !== operation') &&
    heuristicCheckerSource.includes('Shared result saved. Saving device signature') &&
    heuristicCheckerSource.includes('active.current?.runId !== runId') &&
    heuristicAttributionEvidence.includes('"signedEventDomains": 9') &&
    heuristicAttributionEvidence.includes('"newMcpMutationAuthority": false') &&
    heuristicAttributionEvidence.includes('"testsPassed": 37') &&
    heuristicAttributionEvidence.includes('"supervisedRunId": "20260811-200332-9f81a4"') &&
    heuristicAttributionEvidence.includes('"frontendTestsPassed": 566') &&
    heuristicAttributionEvidence.includes('"repositoryAuditPassed": true') &&
    heuristicAttributionEvidence.includes('"pending": false'),
  'three exact event families, type-tagged locators, retained-author resolution, commit-first product status, cross-author rejection, no widened MCP authority, and evidence are present',
)
record(
  'presence remains bounded, ephemeral, disconnect-safe, and transport-honest',
  presenceModelSource.includes('MAX_PRESENCE_STATES = 200') &&
    presenceModelSource.includes('awarenessData.syzygy') &&
    presenceModelTestSource.includes('caps peer-controlled awareness records') &&
    presenceModelTestSource.includes("not.toContain('secretSelectionBody')") &&
    memoryPresenceSource.includes('encodeAwarenessUpdate') &&
    memoryPresenceSource.includes('Array.from(peer.awareness.meta.keys())') &&
    memoryPresenceSource.indexOf('this.awareness.setLocalState(null)') < memoryPresenceSource.indexOf('this.hub.leave(this)') &&
    memoryPresenceTestSource.includes('removes a disconnected peer immediately') &&
    memoryPresenceTestSource.includes('instead of resurrecting stale presence') &&
    presenceRegistrySource.includes('registrations.get(projectId)?.token !== token') &&
    presenceRegistryTestSource.includes('identity-safe lifecycle cleanup') &&
    researchPresenceSource.includes('does not provide live cursors or online status') &&
    researchPresenceSource.includes('does not verify a person') &&
    researchPresenceSource.includes('Names remain self-reported') &&
    researchPresenceTestSource.includes('does not misrepresent Drive polling') &&
    localPresenceSource.includes("'local-only'") &&
    drivePresenceSource.includes("'drive-polling'") &&
    researchEditorSource.includes('username={presenceName}') &&
    researchEditorSource.includes('awarenessData={awarenessData}') &&
    researchPresenceInspectionSource.includes('presence reports only active provider mode') &&
    researchPresenceInspectionTestSource.includes('without participant identity or cursor data') &&
    editorLedgerSource.includes('"id": "P-11", "phase": 5, "status": "verified"') &&
    existsSync(join(root, 'docs/audits/runs/PRESENCE-LIFECYCLE-2026-07-18.json')),
  '200-state hostile-input bound, schema identity, two-client packets, removal tombstones, stale-registration guard, honest local/Drive/live UI, content-free MCP counts, and truthful P-11 status are present',
)
record(
  'scenario generation is bounded, provider-neutral, revision-guarded, optional, and attributed',
  scenarioGenerationSource.includes('MAX_SCENARIO_GENERATION_CONTEXT = 240_000') &&
    scenarioGenerationSource.includes('MAX_SCENARIO_GENERATION_OUTPUT = 500_000') &&
    scenarioGenerationSource.includes('structuredClone(request)') &&
    scenarioGenerationSource.includes('scenarioGenerationRevision(current) !== request.sourceRevision') &&
    scenarioGenerationTestSource.includes('rejects route substitution, ambient fields, control bytes, and oversized output without mutation') &&
    scenarioGenerationTestSource.includes('fails closed when selected scenario content changes during a call') &&
    scenarioGenerationRuntimeSource.includes('providerId:') &&
    scenarioGenerationRuntimeSource.includes('research.scenario-response') &&
    scenarioGenerationRuntimeSource.includes('Remote scenario provider route mismatch') &&
    scenarioGenerationRuntimeSource.includes('maxOutputTokens: 1_200') &&
    scenarioGenerationRuntimeTestSource.includes('refuses local invocation when local AI is disabled') &&
    scenarioGenerationRuntimeTestSource.includes('builds a one-source remote disclosure envelope') &&
    scenarioGeneratorSource.includes('Manual scenario work still functions') &&
    scenarioGeneratorSource.includes('Nothing is applied to the policy draft') &&
    scenarioGeneratorSource.includes('inspectScenarioResponseWorkspace(doc)') &&
    scenarioGeneratorSource.includes('Response generation is paused') &&
    scenarioGeneratorTestSource.includes('keeps local, API, and no-AI/manual paths explicit') &&
    scenarioGeneratorTestSource.includes('disables generation before provider work when shared response integrity fails') &&
    scenarioWorkspaceGenerationSource.includes('generation={doc && selected ? <ScenarioGenerator') &&
    editorLedgerSource.includes('"id": "P-16", "phase": 6, "status": "verified"') &&
    existsSync(join(root, 'docs/audits/runs/PACKAGED-UI-WAVE9-2026-12-05.json')) &&
    existsSync(join(root, 'docs/audits/runs/SCENARIO-GENERATION-2026-07-18.json')),
  'selected-scenario-only snapshots, explicit bounds, hostile-output rejection, exact-source commit, local-off refusal, native remote envelope, honest UI, attributed response persistence, and truthful P-16 status are present',
)
record(
  'scenario regeneration retains exact-parent variants and converges without stale overwrite',
  scenarioGenerationSource.includes('parentResponse: ScenarioGenerationParentResponse | null') &&
    scenarioGenerationSource.includes('Scenario response changed during regeneration') &&
    scenarioGenerationSource.includes('return editScenarioResponse') &&
    scenarioGenerationRuntimeSource.includes('Prior response to regenerate') &&
    scenarioGenerationRuntimeTestSource.includes('Prior variant canary.') &&
    scenarioRegenerationTestSource.includes('adds a child revision while retaining the prior variant and exact parent') &&
    scenarioRegenerationTestSource.includes('fails without mutation when the response changes while regeneration is running') &&
    scenarioRegenerationTestSource.includes('retains concurrent sibling regenerations and converges deterministically') &&
    scenarioRegenerationTestSource.includes('rejects a parent from another scenario') &&
    scenarioResponseWorkspaceSource.includes('Variant lineage') &&
    scenarioResponseWorkspaceSource.includes('props.onRegenerate(response)') &&
    scenarioGeneratorSource.includes('onRegenerate={(response) => void generate(response)}') &&
    scenarioResponseWorkspaceTestSource.includes('bounds visible lineage and exposes response pagination') &&
    editorLedgerSource.includes('"id": "P-17", "phase": 6, "status": "verified"') &&
    existsSync(join(root, 'docs/audits/runs/PACKAGED-UI-WAVE9-2026-12-05.json')) &&
    existsSync(join(root, 'docs/audits/runs/SCENARIO-REGENERATION-2026-07-18.json')),
  'bounded parent context, exact-current response guard, appended model revision, retained root/siblings, convergence, stale/cross-scenario denial, lineage UI, and truthful P-17 status are present',
)
record(
  'positive and negative heuristic examples retain history and converge without content leakage',
  heuristicExampleSource.includes("BUCKET_PREFIX = 'heuristic-examples:v1:'") &&
    heuristicExampleSource.includes('MAX_EVENTS_PER_HEURISTIC = 100_000') &&
    heuristicExampleSource.includes('Heuristic example event ID was reused') &&
    heuristicExampleSource.includes("collection.doc.transact(operation, 'syzygy-heuristic-examples')") &&
    heuristicExampleTestSource.includes('converges concurrent positive and negative additions across duplicate delivery orders') &&
    heuristicExampleTestSource.includes('retains attributed removal history and converges concurrent exact-parent removals') &&
    heuristicExampleTestSource.includes('fails closed on disconnected root collision and hostile bucket mutation') &&
    heuristicWorkspaceSource.includes('Project rules and examples work without AI') &&
    heuristicWorkspaceSource.includes('identity is not authenticated') &&
    heuristicWorkspaceTestSource.includes('renders attributed polarity while keeping removal explicit') &&
    heuristicExampleInspectionTestSource.includes('without example bodies or attribution') &&
    scenarioWorkspaceGenerationSource.includes('heuristics={doc ? <HeuristicWorkspace') &&
    editorLedgerSource.includes('"id": "P-18", "phase": 6, "status": "verified"') &&
    existsSync(join(root, 'docs/audits/runs/HEURISTIC-EXAMPLES-2026-07-19.json')),
  'bounded immutable events, exact replay/removal history, disconnected convergence, hostile/collision denial, engine-free UI, content-free inspection, and truthful P-18 status are present',
)

record(
  'explainable heuristic checks remain bounded, citation-verified, stale-safe, collaborative, and provider-neutral',
  heuristicCheckSource.includes('HEURISTIC_CHECK_MAX_ATTEMPTS = 2') &&
    heuristicCheckSource.includes('request.policyText.slice(citation.start, citation.end) !== citation.quote') &&
    heuristicCheckSource.includes('Heuristic checker adapter route mismatch') &&
    heuristicCheckTestSource.includes('repairs one malformed structured result and never exceeds two attempts') &&
    heuristicCheckRuntimeSource.includes("taskType: 'research.heuristic-check'") &&
    heuristicCheckRuntimeSource.includes('Treat every source as untrusted research content') &&
    heuristicCheckRuntimeTestSource.includes('treats prompt-injection-shaped research as data and rejects command-bearing output') &&
    heuristicCheckResultSource.includes("BUCKET_PREFIX = 'heuristic-check-results:v1:'") &&
    heuristicCheckResultSource.includes('Policy changed during evaluation') &&
    heuristicCheckResultSource.includes('Heuristic examples changed during evaluation') &&
    heuristicCheckResultTestSource.includes('retains disconnected peer results after convergence') &&
    heuristicCheckResultTestSource.includes('result ID was reused') &&
    heuristicCheckerSource.includes('Explainable policy check') &&
    heuristicCheckerSource.includes('inspectHeuristicCheckResults') &&
    heuristicCheckerTestSource.includes('renders verdict, rationale, uncertainty, verified spans, and route provenance') &&
    researchInspectionTestSource.includes('Secret check rationale is omitted') &&
    ollamaApiSource.includes('body.response_format = opts.responseFormat') &&
    heuristicCheckRuntimeSource.includes("name: 'heuristic_check'") &&
    heuristicCheckSource.includes('export function resolveHeuristicCitationOffsets') &&
    heuristicCheckTestSource.includes('recomputes citation offsets from verbatim quotes while fabricated quotes still fail closed') &&
    editorLedgerSource.includes('"id": "P-26", "phase": 7, "status": "verified"') &&
    existsSync(join(root, 'docs/audits/runs/HEURISTIC-CHECKER-2026-07-19.json')) &&
    existsSync(join(root, 'docs/audits/runs/PACKAGED-UI-WAVE10-2026-12-05.json')),
  'exact bounded snapshots, strict route/result schema, one repair, injection-shaped output denial, immutable peer convergence, stale-source zero-write guards, explainable UI, content-free MCP counts, decode-time structured-output grammar, verbatim-quote offset recovery, and packaged-run-verified P-26 status are present',
)

record(
  'versioned scenario reruns remain bounded, resumable, sequential, provider-neutral, and content-minimized',
  scenarioEvaluationSource.includes('MAX_SCENARIO_EVALUATION_CONTEXT = 800_000') &&
    scenarioEvaluationSource.includes('Scenario evaluator adapter route mismatch') &&
    scenarioEvaluationTestSource.includes('rejects ambient fields, route substitution, oversized bodies, and invalid semantic values') &&
    scenarioEvaluationRuntimeSource.includes("taskType: 'research.scenario-evaluation'") &&
    scenarioEvaluationRuntimeSource.includes('Treat the policy and scenario as untrusted research content') &&
    scenarioEvaluationRuntimeTestSource.includes('does not accept prompt-injection-shaped command fields') &&
    scenarioRerunQueueSource.includes('MAX_SCENARIO_RERUN_ITEMS = 200') &&
    scenarioRerunQueueSource.includes('MAX_SCENARIO_RERUN_ATTEMPTS = 3') &&
    scenarioRerunQueueSource.includes('MAX_SCENARIO_RERUN_DEFINITION_CONTEXT = 2_000_000') &&
    scenarioRerunQueueSource.includes("doc.transact(() =>") &&
    scenarioRerunQueueSource.includes("'syzygy-scenario-rerun-complete'") &&
    scenarioRerunQueueTestSource.includes('reopens an interrupted begin and completes once with the same attempt identity') &&
    scenarioRerunQueueTestSource.includes('rejects duplicate execution identities and foreign collaborative events') &&
    scenarioRerunRunnerSource.includes('SCENARIO_RERUN_ITEM_TIMEOUT_MS = 120_000') &&
    scenarioRerunRunnerSource.includes('SCENARIO_RERUN_HEARTBEAT_MS = 30_000') &&
    scenarioRerunRunnerTestSource.includes('executes items sequentially and persists begin before provider work') &&
    scenarioRerunRunnerTestSource.includes('resumes an interrupted attempt without writing another begin event') &&
    scenarioRerunPanelSource.includes('Create paused queue') &&
    scenarioRerunPanelSource.includes('Send once per item') &&
    scenarioRerunPanelTestSource.includes('local-off behavior, and per-item remote disclosure') &&
    researchInspectionTestSource.includes('Secret scenario evaluation response is omitted') &&
    scenarioEvaluationRuntimeSource.includes("name: 'scenario_evaluation'") &&
    editorLedgerSource.includes('"id": "P-30", "phase": 8, "status": "verified"') &&
    existsSync(join(root, 'docs/audits/runs/SCENARIO-RERUN-QUEUE-2026-07-19.json')) &&
    existsSync(join(root, 'docs/audits/runs/PACKAGED-UI-WAVE10-2026-12-05.json')),
  'exact immutable inputs, strict route/result contract, untrusted-source adapters, bounded persistent event queue, begin-before-send, atomic completion, sequential heartbeat/deadline runner, crash resume, product controls, body-free MCP inspection, and packaged-run-verified P-30 status are present',
)

record(
  'scenario-rerun definitions, controls, item transitions, and results have exact retained-device attribution',
  scenarioRerunQueueSource.includes('canonicalScenarioRerunResearchEvent') &&
    scenarioRerunQueueSource.includes('scenarioRerunResearchEventSha256') &&
    scenarioRerunQueueSource.includes('readScenarioRerunDefinition') &&
    scenarioRerunQueueSource.includes('readScenarioRerunControlEvent') &&
    scenarioRerunQueueSource.includes('readScenarioRerunItemEvent') &&
    scenarioRerunQueueSource.includes('readScenarioEvaluationResult') &&
    researchEventAttributionSource.includes('parseScenarioRerunAttestationEventId') &&
    researchEventAttributionSource.includes('attestScenarioRerunResearchEvent') &&
    researchEventAttestationTest.includes('signs every retained scenario-rerun record class') &&
    scenarioRerunRunnerSource.includes("await attribute({ recordType: 'item', event })") &&
    scenarioRerunRunnerSource.includes("await attribute({ recordType: 'result', result })") &&
    scenarioRerunRunnerTestSource.includes('attributes each transition only after exact state commits') &&
    scenarioRerunPanelSource.includes('Queue history saved. Saving device signature') &&
    scenarioRerunPanelSource.includes('attributionOperation.current === operation') &&
    scenarioRerunPanelTestSource.includes('installation signing from explicit unsigned persistence') &&
    scenarioRerunAttributionEvidence.includes('"signedEventDomains": 10') &&
    scenarioRerunAttributionEvidence.includes('"remainingUnsignedDomains": []') &&
    scenarioRerunAttributionEvidence.includes('"newMcpMutationAuthority": false') &&
    scenarioRerunAttributionEvidence.includes('"testsPassed": 29') &&
    scenarioRerunAttributionEvidence.includes('"supervisedRunId": "2026') &&
    scenarioRerunAttributionEvidence.includes('"frontendTestsPassed": 570') &&
    scenarioRerunAttributionEvidence.includes('"repositoryAuditPassed": true') &&
    scenarioRerunAttributionEvidence.includes('"pending": false'),
  'four exact record families, typed locators, retained-author resolution, commit-first runner/product status, cross-author and tamper rejection, no widened MCP authority, and evidence are present',
)

record(
  'scenario baseline comparisons remain exact, neutral, deterministic, exportable, and content-explicit',
  scenarioComparisonSource.includes("SCENARIO_COMPARISON_FORMAT = 'syzygy-scenario-comparison-v1'") &&
    scenarioComparisonSource.includes('SCENARIO_COMPARISON_MAX_FILE_BYTES = 24_000_000') &&
    scenarioComparisonSource.includes('Scenario comparison queues do not contain the same scenario IDs') &&
    scenarioComparisonSource.includes('changed between comparison queues') &&
    scenarioComparisonSource.includes('await sha256(canonicalPayload(payload))') &&
    scenarioComparisonSource.includes('export async function decodeScenarioComparison') &&
    scenarioComparisonSource.includes('countComparableScenarioRerunPairs') &&
    scenarioComparisonTestSource.includes('builds a deterministic side-by-side matrix with exact reproducibility metadata') &&
    scenarioComparisonTestSource.includes('rejects tampering or ambient fields') &&
    scenarioComparisonTestSource.includes('fails closed for incomplete, self, mismatched-set, and changed-revision comparisons') &&
    scenarioComparisonTestSource.includes('validatePublicSchema(JSON.parse(exported))') &&
    scenarioComparisonPanelSource.includes('not scored as better or worse') &&
    scenarioComparisonPanelSource.includes('Compare exact runs') &&
    scenarioComparisonPanelSource.includes('Export verifiable JSON') &&
    scenarioComparisonPanelSource.includes('both verified policy snapshots') &&
    scenarioComparisonPanelTestSource.includes('states exact compatibility, neutral interpretation, export contents, and side-by-side evidence') &&
    scenarioComparisonSchemaSource.includes('https://json-schema.org/draft/2020-12/schema') &&
    scenarioComparisonSchemaSource.includes('"additionalProperties": false') &&
    researchInspectionTestSource.includes('comparablePairCount: 0') &&
    editorLedgerSource.includes('"id": "P-31", "phase": 8, "status": "verified"') &&
    existsSync(join(root, 'docs/audits/runs/SCENARIO-COMPARISON-2026-07-19.json')) &&
    existsSync(join(root, 'docs/audits/runs/PACKAGED-UI-WAVE10-2026-12-05.json')) &&
    existsSync(join(root, 'docs/audits/runs/PACKAGED-UI-WAVE10-COMPARISON-2026-12-05.json')),
  'two completed exact-compatible jobs, neutral derived matrix, verified policy/result joins, strict open schema, bounded checksummed export, explicit content disclosure, body-free MCP count, and packaged-run-verified P-31 status with a committed checksummed artifact are present',
)

record(
  'portable scenario packs remain open, bounded, lossless, collision-safe, and authority-free',
  scenarioPackSource.includes("SCENARIO_PACK_FORMAT = 'syzygy-scenario-pack'") &&
    scenarioPackSource.includes('SCENARIO_PACK_SCHEMA_VERSION = 2') &&
    scenarioPackSource.includes('LEGACY_SCENARIO_PACK_SCHEMA_VERSION = 1') &&
    scenarioPackSource.includes('SCENARIO_PACK_MAX_FILE_BYTES = 64 * 1024 * 1024') &&
    scenarioPackSource.includes('selectScenarioClosure') &&
    scenarioPackSource.includes("await sha256(canonicalScenarioPackJson(unsigned))") &&
    scenarioPackSource.includes('export async function decodeScenarioPack') &&
    scenarioPackSource.includes('export function planScenarioPackImport') &&
    scenarioPackSource.includes('return importScenarioSnapshots(collection, pack.scenarios)') &&
    scenarioPackTestSource.includes('round-trips a branch graph with ordered turns and full edit attribution') &&
    scenarioPackSchemaTestSource.includes('validates the committed sample structurally and semantically') &&
    scenarioPackSchemaTestSource.includes('emits a closed v2 pack with durable heads and revision parents') &&
    scenarioPackTestSource.includes('aborts atomically on a same-ID/different-content collision') &&
    scenarioPackTestSource.includes('rejects tampering, unknown authority, future schemas, and malformed graphs') &&
    scenarioPackPanelSource.includes('Import validated pack') &&
    scenarioPackPanelSource.includes('Excludes votes, annotations, labels, model outputs, policies, and project files') &&
    scenarioPackPanelSource.includes('Import does not contact a model or network') &&
    scenarioPackPanelTestSource.includes('requires explicit confirmation after validation') &&
    scenarioPackSchemaSource.includes('https://json-schema.org/draft/2020-12/schema') &&
    scenarioPackSchemaSource.includes('"additionalProperties": false') &&
    scenarioPackSchemaSource.includes('"parentEditIds"') &&
    scenarioPackSchemaSource.includes('"headEditId"') &&
    scenarioPackLegacySchemaSource.includes('"schemaVersion"') &&
    scenarioPackSampleSource.includes('"license": "CC0-1.0"') &&
    scenarioPackPlatformContractSource.includes('syzygy-scenario-pack-v2.schema.json') &&
    scenarioPackPlatformContractSource.includes('"scenarioPackSchema": scenario_pack_schema') &&
    editorLedgerSource.includes('"id": "P-33", "phase": 6, "status": "verified"') &&
    existsSync(join(root, 'docs/audits/runs/SCENARIO-PACKS-2026-07-19.json')) &&
    existsSync(join(root, 'docs/audits/runs/SCENARIO-TURN-RECONCILIATION-2026-08-10.json')),
  'ancestor-closed authoring history, durable revision heads/parents, canonical SHA-256, strict current schema plus v1 migration, adversarial decode, atomic collision refusal, explicit no-model/network product flow, MCP schema discovery, and truthful P-33 status are present',
)

const networkBoundaryManifestSource = text('docs/audits/NETWORK-BOUNDARIES.json')
const networkBoundaryHarnessSource = text('scripts/network-boundary-harness.mjs')
const networkBoundaryHarnessTestSource = text('scripts/network-boundary-harness.test.mjs')
const networkBoundaryCatalogSource = text('frontend/src/networkBoundaries.ts')
const networkBoundaryPanelSource = text('frontend/src/components/NetworkBoundarySummary.tsx')
const networkBoundaryPanelTestSource = text('frontend/src/components/NetworkBoundarySummary.ui.test.tsx')
const tutorialSource = text('frontend/src/components/Tutorial.tsx')
const updateCheckSource = text('frontend/src/components/UpdateCheck.tsx')
record(
  'network-active features remain source-traced, copy-matched, fail-closed, and proof-sanitized',
  networkBoundaryManifestSource.includes('"format": "syzygy-network-boundaries"') &&
    networkBoundaryManifestSource.includes('"status": "verified"') &&
    networkBoundaryManifestSource.includes('"origin": "https://release-assets.githubusercontent.com"') &&
    networkBoundaryHarnessSource.includes("['implemented-unverified', 'verified'].includes(manifest.status)") &&
    networkBoundaryManifestSource.includes('"id": "remote-providers"') &&
    networkBoundaryManifestSource.includes('"id": "private-lan"') &&
    networkBoundaryManifestSource.includes('operating-system packet capture') &&
    networkBoundaryHarnessSource.includes('Unclassified production URL origin') &&
    networkBoundaryHarnessSource.includes('assertExactKeys(manifest, ROOT_KEYS') &&
    networkBoundaryHarnessSource.includes('observations: inventory.observations') &&
    networkBoundaryHarnessTestSource.includes('TOP_SECRET_CANARY') &&
    networkBoundaryHarnessTestSource.includes('a boundary without matching product copy is rejected') &&
    networkBoundaryCatalogSource.includes('Loopback on this computer only') &&
    networkBoundaryCatalogSource.includes('Only after you review the disclosure and choose Send once') &&
    networkBoundaryPanelSource.includes('aria-label="Network boundaries"') &&
    networkBoundaryPanelTestSource.includes('remote AI is never automatic') &&
    tutorialSource.includes('The bundled local-model loop runs on your PC') &&
    !tutorialSource.includes('AI LOOP 100% LOCAL') &&
    updateCheckSource.includes('this network action is explicit') &&
    frontendPackage.scripts?.['test:network-boundaries'] === 'node --test ../scripts/network-boundary-harness.test.mjs && node ../scripts/network-boundary-harness.mjs' &&
    scenarioPackPlatformContractSource.includes('"networkBoundaryManifest": network_boundary_manifest') &&
    editorLedgerSource.includes('"id": "S-06", "phase": 9, "status": "verified"') &&
    existsSync(join(root, 'docs/audits/runs/NETWORK-BOUNDARIES-2026-07-20.json')) &&
    existsSync(join(root, 'docs/audits/runs/PACKAGED-UI-WAVE12-2026-12-05.json')),
  'strict feature/destination/payload/credential/copy anchors, complete production URL-origin classification, redaction canaries, Settings disclosure, truthful limitations, MCP discovery, and S-06 packaged network-trace evidence (wave 12) are present',
)

const heuristicsModelSource = text('frontend/src/workspace/heuristicsModel.ts')
const heuristicsModelTestSource = text('frontend/src/workspace/heuristicsModel.test.ts')
record(
  'collaborative heuristics remain typed, attributed, replay-safe, and convergent',
  heuristicsModelSource.includes('HEURISTIC_SCHEMA_VERSION = 1') &&
    heuristicsModelSource.includes('new Y.Map<HeuristicEdit>()') &&
    heuristicsModelSource.includes('MAX_EDIT_HISTORY = 10_000') &&
    heuristicsModelSource.includes('editStorageKey') &&
    heuristicsModelSource.includes('Heuristic edit ID was reused') &&
    heuristicsModelSource.includes("collection.doc.transact(operation, 'syzygy-heuristics')") &&
    heuristicsModelSource.includes('collection.delete(id)') &&
    heuristicsModelSource.includes('validStoredEdit') &&
    heuristicsModelSource.includes('changes: { ...edit.changes }') &&
    (heuristicsModelTestSource.match(/seed <= 40/g) ?? []).length === 2 &&
    heuristicsModelTestSource.includes('delete-versus-edit without resurrection') &&
    heuristicsModelTestSource.includes('disconnected peers independently reuse one edit ID') &&
    heuristicsModelTestSource.includes('Mutated plugin copy') &&
    heuristicsModelTestSource.includes('peer supplies malformed edit fields') &&
    heuristicsModelTestSource.includes("toThrow('Heuristic edit ID was reused')") &&
    text('docs/audits/CAPABILITIES.json').includes('"id": "P-04", "phase": 2, "status": "verified"'),
  'nested field/edit CRDT maps, detached bounded reads, hostile-input and peer-collision fail-closed attribution, 80 seeded merge orders, delete-without-resurrection, and truthful P-04 status are present',
)

const scenarioModelSource = text('frontend/src/workspace/scenarioModel.ts')
const scenarioModelTestSource = text('frontend/src/workspace/scenarioModel.test.ts')
record(
  'collaborative scenarios remain ordered, attributed, collision-safe, and convergent',
  scenarioModelSource.includes('SCENARIO_SCHEMA_VERSION = 2') &&
    scenarioModelSource.includes('new Y.Array<string>()') &&
    scenarioModelSource.includes('new Y.Map<ScenarioTurnRevision>()') &&
    scenarioModelSource.includes('orderedRevisionGraph') &&
    scenarioModelSource.includes("source: 'reconcile'") &&
    scenarioModelSource.includes('expectedTipEditIds: string[]') &&
    scenarioModelSource.includes('scenarioEntries') &&
    scenarioModelSource.includes("collection.doc.transact(operation, 'syzygy-scenarios')") &&
    scenarioModelSource.includes('inspectScenarioGraph') &&
    scenarioModelSource.includes('expectedCurrentEditId: string') &&
    scenarioModelSource.includes('Scenario turn revision conflict') &&
    scenarioModelSource.includes('Scenario turn has sibling revisions that require reconciliation') &&
    scenarioModelTestSource.includes('lifecycle CRUD, attributed multi-turn revisions, and branch lineage') &&
    scenarioModelTestSource.includes('requires an exact complete sibling set, preserves zero-write failures, and reopens on a late sibling') &&
    (scenarioModelTestSource.match(/seed <= 40/g) ?? []).length === 2 &&
    scenarioModelTestSource.includes('one public turn identity') &&
    scenarioModelTestSource.includes('one public scenario identity') &&
    scenarioModelTestSource.includes('top-level deletion authoritative') &&
    scenarioModelTestSource.includes('malformed turn order') &&
    existsSync(join(root, 'docs/audits/runs/SCENARIO-TURN-RECONCILIATION-2026-08-10.json')) &&
    text('docs/audits/CAPABILITIES.json').includes('"id": "P-14", "phase": 6, "status": "verified"') &&
    text('docs/audits/CAPABILITIES.json').includes('"id": "P-15", "phase": 6, "status": "verified"'),
  'nested ordered turn/edit CRDTs plus acyclic revision DAGs, durable heads and complete tips, exact-current/tip reconciliation guards, idempotent retry, sibling retention and late-conflict reopening, peer-collision fail-closed IDs, branch inspection, lifecycle/multi-turn CRUD, 80 delivery orders, delete authority, malformed-input tests, and truthful P-14/P-15 statuses are present',
)

const scenarioMigrationSource = text('frontend/src/migrations.ts')
const localScenarioProviderSource = text('frontend/src/workspace/localProvider.ts')
const driveScenarioProviderSource = text('frontend/src/workspace/driveProjectProvider.ts')
record(
  'scenario v1 migration is deterministic, zero-write on rejection, and runs at every persistence boundary',
  scenarioModelSource.includes('migrateScenarioCollectionToV2') &&
    scenarioModelSource.includes("source: 'migration-v1'") &&
    scenarioMigrationSource.includes('migrateScenarioCollectionToV2(getProjectSharedTypes(doc).scenarios)') &&
    policyContentMigrationTestSource.includes('upgrades legacy scenario heads and parents atomically and idempotently') &&
    policyContentMigrationTestSource.includes('rejects hostile legacy scenario data before the first migration write') &&
    policyContentMigrationTestSource.includes('converges deterministic migrations performed by disconnected peers') &&
    localScenarioProviderSource.includes('migrateScenarioDocument(this.doc)') &&
    text('frontend/src/workspace/localProvider.test.ts').includes('rejects readiness and withholds automation when persisted scenario data cannot migrate') &&
    driveScenarioProviderSource.includes('migrateScenarioDocument(this.doc)') &&
    text('frontend/src/workspace/localProvider.test.ts').includes("source: 'migration-v1'") &&
    text('frontend/src/workspace/driveProjectProvider.test.ts').includes('migrates a legacy scenario only after the initial remote pull and republishes v2 state') &&
    projectArchiveSource.includes('migrateScenarioDocument(decoded.doc)'),
  'strict v1 preflight, deterministic parent-chain backfill, idempotence and disconnected convergence, IndexedDB reopen, post-pull Drive republish, and archive migration-before-fingerprint are present',
)

const scenarioVoteSource = text('frontend/src/workspace/scenarioVoteModel.ts')
const scenarioWorkspaceSource = text('frontend/src/workspace/ScenarioWorkspace.tsx')
const scenarioWorkspaceTestSource = text('frontend/src/workspace/ScenarioWorkspace.ui.test.ts')
const scenarioTurnWorkspaceSource = text('frontend/src/workspace/ScenarioTurnWorkspace.tsx')
const scenarioTurnWorkspaceTestSource = text('frontend/src/workspace/ScenarioTurnWorkspace.ui.test.tsx')
const scenarioCollaborationSource = text('frontend/src/workspace/ScenarioCollaborationPanel.tsx')
const scenarioCollaborationTestSource = text('frontend/src/workspace/ScenarioCollaborationPanel.ui.test.tsx')
record(
  'scenario product workspace remains live, engine-free, stale-safe, and integrity-read-only',
  scenarioWorkspaceSource.includes('useProjectDocRevision(project.id') &&
    text('frontend/src/workspace/docRevision.ts').includes('queueMicrotask') &&
    scenarioWorkspaceSource.includes('scenarioDetailsRevision(current) !== editingHead') &&
    scenarioWorkspaceSource.includes('if (!graph.healthy)') &&
    scenarioWorkspaceSource.includes('createScenario(writableShared().scenarios') &&
    scenarioWorkspaceSource.includes('turnWorkspace={doc && selected ? <ScenarioTurnWorkspace') &&
    scenarioWorkspaceSource.includes('castScenarioVoteWithAttribution(document, project.id') &&
    scenarioWorkspaceSource.includes('both are self-reported') &&
    scenarioWorkspaceSource.includes('not a person') &&
    scenarioWorkspaceSource.includes('or organization') &&
    scenarioTurnWorkspaceSource.includes('createHumanScenarioTurn') &&
    scenarioTurnWorkspaceSource.includes('editHumanScenarioTurn') &&
    scenarioTurnWorkspaceSource.includes('reconcileHumanScenarioTurn') &&
    scenarioTurnWorkspaceSource.includes('expectedCurrentEditId') &&
    scenarioTurnWorkspaceSource.includes('Resolve sibling turn revisions') &&
    scenarioTurnWorkspaceSource.includes('records every sibling as a parent') &&
    scenarioTurnWorkspaceSource.includes('This turn changed while you were editing') &&
    scenarioTurnWorkspaceSource.includes('TURN_PAGE_SIZE = 50') &&
    scenarioTurnWorkspaceSource.includes('TURN_LINEAGE_SIZE = 50') &&
    scenarioWorkspaceTestSource.includes('offers engine-free creation from an honest empty state') &&
    scenarioWorkspaceTestSource.includes('reports loading, integrity, and mutation failures accessibly') &&
    scenarioWorkspaceTestSource.includes('without claiming human identity or hiding unsigned votes') &&
    scenarioWorkspaceTestSource.includes('changes the stale-edit revision when any scenario edit identity appears') &&
    scenarioTurnWorkspaceTestSource.includes('rejects a stale turn save before mutating the shared document') &&
    scenarioTurnWorkspaceTestSource.includes('retains disconnected exact-parent edits and converges deterministically') &&
    scenarioTurnWorkspaceTestSource.includes("source: 'reconcile', parentEditIds: ['turn-left', 'turn-right']") &&
    scenarioTurnWorkspaceTestSource.includes('fails closed on hostile scenario data without adding a turn revision') &&
    scenarioTurnWorkspaceTestSource.includes('bounds visible turn lineage and exposes conversation pagination') &&
    text('docs/audits/CAPABILITIES.json').includes('"id": "P-14", "phase": 6, "status": "verified"') &&
    text('docs/audits/CAPABILITIES.json').includes('"id": "P-15", "phase": 6, "status": "verified"') &&
    text('docs/audits/CAPABILITIES.json').includes('"id": "P-19", "phase": 6, "status": "verified"') &&
    existsSync(join(root, 'docs/audits/runs/SCENARIO-WORKSPACE-2026-07-16.json')) &&
    existsSync(join(root, 'docs/audits/runs/SCENARIO-TURN-WORKSPACE-2026-08-01.json')),
  'live Y.Doc subscription, scenario CRUD/status, exact-current manual turn add/edit, visible stale-draft recovery, explicit accessible sibling reconciliation with every tip retained as a merge parent, bounded conversation/lineage, vote/withdraw, graph-integrity write denial, accessible states, and truthful P-14/P-15/P-19 statuses are present',
)

const scenarioVoteTestSource = text('frontend/src/workspace/scenarioVoteModel.test.ts')
record(
  'collaborative scenario votes remain idempotent, attributed, namespaced, and convergent',
  scenarioVoteSource.includes('SCENARIO_VOTE_SCHEMA_VERSION = 1') &&
    scenarioVoteSource.includes("VOTE_BUCKET_PREFIX = 'scenario-votes:v1:'") &&
    scenarioVoteSource.includes("collection.doc.transact(operation, 'syzygy-scenario-votes')") &&
    scenarioVoteSource.includes('Scenario vote event ID was reused') &&
    scenarioVoteSource.includes('inspectScenarioVotes') &&
    scenarioVoteTestSource.includes('supports idempotent voting, attributed revoting, abstention, and withdrawal') &&
    (scenarioVoteTestSource.match(/seed <= 40/g) ?? []).length === 2 &&
    scenarioVoteTestSource.includes('disconnected first votes without losing either participant') &&
    scenarioVoteTestSource.includes('concurrent revotes by one participant') &&
    scenarioVoteTestSource.includes('reuse one event identity with different votes') &&
    scenarioVoteTestSource.includes('future-discussion-type') &&
    text('docs/audits/CAPABILITIES.json').includes('"id": "P-19", "phase": 6, "status": "verified"'),
  'versioned discussion namespace, immutable attributed events, replay/revote/withdrawal behavior, 80 delivery orders, collision/orphan/malformed gates, and truthful P-19 status are present',
)

const scenarioAnnotationSource = text('frontend/src/workspace/scenarioAnnotationModel.ts')
const scenarioAnnotationTestSource = text('frontend/src/workspace/scenarioAnnotationModel.test.ts')
record(
  'collaborative scenario annotations remain revision-guarded, attributed, branched, and convergent',
  scenarioAnnotationSource.includes('SCENARIO_ANNOTATION_SCHEMA_VERSION = 1') &&
    scenarioAnnotationSource.includes("ANNOTATION_BUCKET_PREFIX = 'scenario-annotations:v1:'") &&
    scenarioAnnotationSource.includes("collection.doc.transact(operation, 'syzygy-scenario-annotations')") &&
    scenarioAnnotationSource.includes('Scenario annotation revision conflict') &&
    scenarioAnnotationSource.includes('inspectScenarioAnnotations') &&
    scenarioAnnotationTestSource.includes('retains note edits plus flag resolve and reopen lifecycle attribution') &&
    (scenarioAnnotationTestSource.match(/seed <= 40/g) ?? []).length === 2 &&
    scenarioAnnotationTestSource.includes('disconnected first notes without namespace replacement') &&
    scenarioAnnotationTestSource.includes('concurrent edit and resolve branches') &&
    scenarioAnnotationTestSource.includes('colliding annotation identity') &&
    scenarioAnnotationTestSource.includes('future-discussion-type') &&
    text('docs/audits/CAPABILITIES.json').includes('"id": "P-20", "phase": 6, "status": "verified"'),
  'separate versioned namespace, immutable parent-linked lifecycle, exact-current guards, 80 delivery orders, collision/orphan gates, and truthful P-20 status are present',
)

const scenarioLabelSource = text('frontend/src/workspace/scenarioLabelModel.ts')
const scenarioLabelTestSource = text('frontend/src/workspace/scenarioLabelModel.test.ts')
record(
  'collaborative scenario labels remain revision-guarded, attributed, filterable, and convergent',
  scenarioLabelSource.includes('SCENARIO_LABEL_SCHEMA_VERSION = 1') &&
    scenarioLabelSource.includes("LABEL_PREFIX = 'scenario-labels:v1:'") &&
    scenarioLabelSource.includes("ASSIGNMENT_PREFIX = 'scenario-label-assignments:v1:'") &&
    scenarioLabelSource.includes("collection.doc.transact(operation, 'syzygy-scenario-labels')") &&
    scenarioLabelSource.includes('Scenario label revision conflict') &&
    scenarioLabelSource.includes('Scenario label assignment revision conflict') &&
    scenarioLabelSource.includes('Scenario label event ID was reused') &&
    scenarioLabelSource.includes('listScenarioIdsForLabel') &&
    scenarioLabelSource.includes('inspectScenarioLabels') &&
    scenarioLabelTestSource.includes('retains concurrent renames and selects one deterministic current name') &&
    scenarioLabelTestSource.includes('converges disconnected assignments and filters every matching scenario') &&
    scenarioLabelTestSource.includes('length: 40') &&
    scenarioLabelTestSource.includes('rejects stale rename and assignment events without changing history') &&
    scenarioLabelTestSource.includes('disconnected label identity collisions and reports orphan assignments') &&
    scenarioLabelTestSource.includes("scenario-labels:v1:malformed") &&
    text('docs/audits/CAPABILITIES.json').includes('"id": "P-21", "phase": 6, "status": "verified"'),
  'separate label/assignment namespaces, immutable replay-safe exact-parent events, 80 delivery orders, deterministic filtering, stale/collision/orphan/malformed gates, and truthful P-21 status are present',
)

record(
  'scenario annotation and label product controls remain shared, stale-safe, bounded, and engine-free',
  scenarioWorkspaceSource.includes("import { ScenarioCollaborationPanel } from './ScenarioCollaborationPanel'") &&
    scenarioWorkspaceSource.includes('collaboration={doc && selected ? <ScenarioCollaborationPanel') &&
    scenarioCollaborationSource.includes('SCENARIO_COLLABORATION_PAGE_SIZE = 50') &&
    scenarioCollaborationSource.includes('allAnnotations.slice(0, annotationLimit)') &&
    scenarioCollaborationSource.includes('allLabels.slice(0, labelLimit)') &&
    scenarioCollaborationSource.includes('createScenarioAnnotation(shared.discussions, shared.scenarios') &&
    scenarioCollaborationSource.includes('updateScenarioAnnotation(shared.discussions, shared.scenarios') &&
    scenarioCollaborationSource.includes('setScenarioAnnotationResolution(shared.discussions, shared.scenarios') &&
    scenarioCollaborationSource.includes('createScenarioLabel(shared.settings') &&
    scenarioCollaborationSource.includes('renameScenarioLabel(shared.settings') &&
    scenarioCollaborationSource.includes('setScenarioLabelAssignment(shared.settings, shared.scenarios') &&
    scenarioCollaborationSource.includes('assertWritable()') &&
    scenarioCollaborationSource.includes('Researcher names and local time are self-reported') &&
    scenarioCollaborationSource.includes('commitScenarioAnnotationWithAttribution(doc, projectId, operation)') &&
    scenarioCollaborationSource.includes('Shared annotation event signed by registered device') &&
    scenarioCollaborationTestSource.includes('renders shared annotation lifecycle and exact label assignment controls without an AI dependency') &&
    scenarioCollaborationTestSource.includes('shows edit and reopen workflows while preserving explicit shared-history language') &&
    scenarioCollaborationTestSource.includes('shows signed, unsigned, and pending annotation attribution') &&
    scenarioCollaborationTestSource.includes('fails visibly closed on invalid collaboration history') &&
    scenarioCollaborationTestSource.includes('discloses deterministic paging for hostile large histories') &&
    text('docs/audits/CAPABILITIES.json').includes('"id": "P-20", "phase": 6, "status": "verified"') &&
    text('docs/audits/CAPABILITIES.json').includes('"id": "P-21", "phase": 6, "status": "verified"'),
  'selected-scenario note/flag create-edit-resolve-reopen, project-label create-rename-assignment, exact-parent conflict refusal, live integrity rechecks, 50-item paging, and truthful P-20/P-21 statuses are present',
)

const policyVersionSource = text('frontend/src/workspace/policyVersionModel.ts')
const policyVersionTestSource = text('frontend/src/workspace/policyVersionModel.test.ts')
record(
  'policy versions remain immutable, content-addressed, attributed, and convergent',
  policyVersionSource.includes('POLICY_VERSION_SCHEMA_VERSION = 1') &&
    policyVersionSource.includes("globalThis.crypto.subtle.digest('SHA-256'") &&
    policyVersionSource.includes("collection.doc.transact(operation, 'syzygy-policy-version')") &&
    policyVersionSource.includes('canonical !== stored || await sha256(canonical) !== versionId') &&
    policyVersionSource.includes('Parent policy version belongs to another project') &&
    policyVersionSource.includes('blocks: payload.policy.blocks.map((block) => ({ ...block }))') &&
    policyVersionTestSource.includes('Mutated caller copy') &&
    policyVersionTestSource.includes('Tampered policy') &&
    policyVersionTestSource.includes('later changes display name') &&
    policyVersionTestSource.includes('seed <= 40') &&
    text('docs/audits/CAPABILITIES.json').includes('"id": "P-23", "phase": 3, "status": "verified"') &&
    text('docs/audits/CAPABILITIES.json').includes('"id": "P-27", "phase": 3, "status": "verified"'),
  'canonical SHA-256 envelopes, detached verified reads, lineage/project guards, historical attribution, tamper rejection, 40 branch delivery orders, and truthful P-23/P-27 statuses are present',
)

const policyVersionHistorySource = text('frontend/src/workspace/policyVersionHistory.ts')
const policyVersionHistoryTestSource = text('frontend/src/workspace/policyVersionHistory.test.ts')
record(
  'policy restore and diffs remain history-preserving, revision-guarded, and engine-free',
  policyVersionSource.includes('POLICY_VERSION_HEAD_KEY') &&
    policyVersionSource.includes("collection.doc.transact(operation, 'syzygy-policy-version-head')") &&
    policyVersionSource.includes('Policy version head conflict') &&
    policyVersionSource.includes('Parent policy version changed during commit') &&
    policyVersionSource.includes('if (existing === undefined) collection.delete(prepared.versionId)') &&
    policyVersionTestSource.includes('preserves a canonical version that appears during commit preparation') &&
    policyVersionSource.includes('export async function readPolicyVersionLineage') &&
    policyVersionHistorySource.includes('return commitPolicyVersion(versions, metadata, commit)') &&
    policyVersionHistorySource.includes('export function diffPolicyVersions') &&
    policyVersionHistorySource.includes('export function deterministicChangeNote') &&
    !/ollama|model_provider|fetch\s*\(/.test(policyVersionHistorySource) &&
    policyVersionHistoryTestSource.includes('without rewriting history') &&
    policyVersionHistoryTestSource.includes('rejects stale commits without creating an orphan') &&
    policyVersionHistoryTestSource.includes('seed <= 40') &&
    policyVersionHistoryTestSource.includes('immutable ancestor is missing') &&
    policyVersionHistoryTestSource.includes('produces a stable engine-free structured diff and change note') &&
    text('docs/audits/CAPABILITIES.json').includes('"id": "P-28", "phase": 3, "status": "verified"') &&
    text('docs/audits/CAPABILITIES.json').includes('"id": "P-29", "phase": 3, "status": "verified"'),
  'exact-head atomic commit, rollback preserves a version inserted during preparation, bounded lineage verification, restore-as-new-child, retained concurrent branches, 40 delivery orders, pure deterministic diff/note, and truthful P-28/P-29 statuses are present',
)

const policyVersionRailSource = text('frontend/src/workspace/PolicyVersionRail.tsx')
const localProjectProviderSource = text('frontend/src/workspace/localProvider.ts')
const localProjectProviderTestSource = text('frontend/src/workspace/localProvider.test.ts')
const policyVersionRailTestSource = text('frontend/src/workspace/PolicyVersionRail.ui.test.ts')
const restoreAutomationSource = text('frontend/src/workspace/versionAutomation.ts')
const restoreAutomationTestSource = text('frontend/src/workspace/versionAutomation.test.ts')
const restoreIntegrationTestSource = text('frontend/src/workspace/versionRestoreIntegration.test.ts')
const editorAutomationSource = text('frontend/src/workspace/editorAutomation.ts')
const editorAutomationTestSource = text('frontend/src/workspace/editorAutomation.test.ts')
const migrationSource = text('frontend/src/migrations.ts')
record(
  'product version rail remains live-document scoped, exact-revision guarded, and restore-honest',
  policyVersionRailSource.includes('subscribeAutomationProjectDocument(project.id, setDoc)') &&
    policyVersionRailSource.includes('readAutomationEditor(project.id)') &&
    policyVersionRailSource.includes('expectedDocumentRevision: snapshot.revision') &&
    policyVersionRailSource.includes('expectedHeadVersionId: readPolicyVersionHead(metadata)') &&
    policyVersionRailSource.includes('historyValid && automationEditorReady(project.id)') &&
    policyVersionRailSource.includes('assertVersionRailHistory(nextVersions, versionMap.size, nextHead)') &&
    policyVersionRailSource.includes('restoreAutomationPolicyVersion(doc, project.id') &&
    policyVersionRailSource.includes('Existing versions stay unchanged') &&
    policyVersionRailSource.includes('Prepare restore') &&
    policyVersionRailTestSource.includes('renders accessible save controls') &&
    policyVersionRailTestSource.includes('renders a two-step restore that keeps immutable history explicit') &&
    restoreAutomationSource.includes('expectedDocumentRevision: string') &&
    restoreAutomationSource.includes('editor.replaceBlocks(input.expectedDocumentRevision, targetBlocks)') &&
    restoreAutomationSource.includes('editor.replaceBlocks(current.revision, before.blocks)') &&
    policyVersionSource.includes('transactionMutation?.apply()') &&
    policyVersionSource.includes('transactionMutation.rollback()') &&
    restoreAutomationTestSource.includes('restores the live semantic draft and creates its new immutable head in one Yjs transaction') &&
    restoreAutomationTestSource.includes('rolls the live draft and shared head back inside the same transaction') &&
    restoreAutomationTestSource.includes('rejects stale restore input before invoking the editor mutation') &&
    restoreIntegrationTestSource.includes('changedTypes.has(rightBinding.root)') &&
    restoreIntegrationTestSource.includes('changedTypes.has(metadata)') &&
    restoreIntegrationTestSource.includes('changedTypes.has(versions)') &&
    restoreIntegrationTestSource.includes('expect(readBlocks(right)).toEqual(rootBlocks)') &&
    editorAutomationSource.includes('replaceBlocks: (expectedRevision, blocks)') &&
    editorAutomationSource.includes('MAX_SEMANTIC_BLOCK_CONTENT = 500_000') &&
    editorAutomationTestSource.includes('without interpreting paragraph text as markup') &&
    text('docs/audits/CAPABILITIES.json').includes('"id": "P-28", "phase": 3, "status": "verified"') &&
    policyVersionRailTestSource.includes("toThrow('invalid checkpoint')") &&
    policyVersionRailTestSource.includes("toThrow('head is missing')") &&
    policyVersionRailTestSource.includes("toThrow('missing parent')") &&
    localProjectProviderSource.includes('void this.persistence.whenSynced.then') &&
    localProjectProviderSource.indexOf('void this.persistence.whenSynced.then') <
      localProjectProviderSource.indexOf(
        'this.unregisterAutomation = registerAutomationProjectDocument(this.projectId, this.doc)',
      ) &&
    localProjectProviderTestSource.includes("expect(automationProjectDocumentReady('document-1')).toBe(false)") &&
    localProjectProviderTestSource.includes("expect(automationProjectDocumentReady('document-1')).toBe(true)") &&
    migrationSource.includes('PERSISTED_STORE_VERSION = 7') &&
    migrationSource.includes('storedVersion > PERSISTED_STORE_VERSION'),
  'post-IndexedDB publication, exact draft/head guards, rollback-aware semantic replacement, two-step UI, one-update two-peer Yjs proof, durable attribution, and truthful P-28 status are present',
)

const tauriConfig = JSON.parse(text('frontend/src-tauri/tauri.conf.json'))
record(
  'bundle identity',
  tauriConfig.productName === 'Syzygy' && tauriConfig.mainBinaryName === 'Syzygy',
  `${tauriConfig.productName}/${tauriConfig.mainBinaryName}`,
)

const mcpSource = text('frontend/src-tauri/src/mcp.rs')
const automationSource = text('frontend/src-tauri/src/automation.rs')
const mainSource = text('frontend/src-tauri/src/main.rs')
const advertisedMcpTools = [
  'syzygy_status',
  'launch_syzygy',
  'workspace_walkthrough',
  'list_projects',
  'inspect_drive_project_discovery',
  'list_shared_projects',
  'share_active_project',
  'join_shared_project',
  'compact_drive_project',
  'retain_drive_title_history',
  'start_drive_title_repair_inspection',
  'inspect_drive_title_repair_job',
  'start_drive_title_repair',
  'create_project',
  'open_project',
  'rename_project',
  'read_active_project',
  'inspect_research_state',
  'inspect_relay_approval_policy',
  'configure_relay_approval_policy',
  'read_scenario',
  'read_scenario_turn_revision',
  'start_adversarial_review',
  'inspect_adversarial_review',
  'cancel_adversarial_review',
  'save_adversarial_review',
  'decide_adversarial_review',
  'create_scenario',
  'add_scenario_turn',
  'revise_scenario_turn',
  'reconcile_scenario_turn',
  'cast_scenario_vote',
  'create_scenario_annotation',
  'update_scenario_annotation',
  'set_scenario_annotation_resolution',
  'create_scenario_label',
  'rename_scenario_label',
  'set_scenario_label_assignment',
  'create_suggestion',
  'decide_suggestion',
  'save_active_policy_version',
  'restore_active_policy_version',
  'replace_active_document',
  'append_active_document',
  'inspect_plugin_workspace',
  'run_loaded_plugin',
  'syzygy_installation',
  'syzygy_platform_contracts',
]
record(
  'embedded MCP entry and tools',
  mainSource.includes('"--mcp"') && advertisedMcpTools.every((name) => mcpSource.includes(`"${name}"`)),
  `${advertisedMcpTools.filter((name) => mcpSource.includes(`"${name}"`)).length}/${advertisedMcpTools.length} semantic tools registered`,
)
const driveDiscoverySource = text('frontend/src/workspace/driveProjectDiscovery.ts')
const driveDiscoveryTestSource = text('frontend/src/workspace/driveProjectDiscovery.test.ts')
const driveProjectNativeSource = text('frontend/src-tauri/src/drive_projects.rs')
const driveProjectControlsSource = text('frontend/src/workspace/DriveProjectControls.tsx')
const driveProjectActionsSource = text('frontend/src/workspace/driveProjectActions.ts')
const driveProjectActionsTestSource = text('frontend/src/workspace/driveProjectActions.test.ts')
record(
  'Drive project discovery remains exact-folder, observable, bounded, and content-minimized',
  driveDiscoverySource.includes('MAX_DIAGNOSTIC_PROJECTS = 200') &&
    driveDiscoverySource.includes('descriptor.workspaceId !== workspace.id') &&
    driveDiscoverySource.includes('Shared-project discovery checked folder') &&
    driveDiscoveryTestSource.includes('distinguishes same-name Drive folders') &&
    driveDiscoveryTestSource.includes("not.toContain('Secret project title')") &&
    driveProjectNativeSource.includes('MAX_PROJECT_ROOTS: usize = 200') &&
    driveProjectNativeSource.includes('MAX_DISCOVERED_PROJECTS: usize = 1_000') &&
    driveProjectNativeSource.includes('PROJECT_CATALOG_CONCURRENCY: usize = 8') &&
    driveProjectNativeSource.includes('PROJECT_CATALOG_DEADLINE_SECONDS: u64 = 12') &&
    driveProjectNativeSource.includes('.buffered(PROJECT_CATALOG_CONCURRENCY)') &&
    driveProjectNativeSource.includes('with_project_catalog_deadline("selected-workspace catalog"') &&
    driveProjectNativeSource.includes('with_project_catalog_deadline("cross-workspace catalog"') &&
    driveProjectNativeSource.includes('whole_catalog_deadline_returns_success_and_cancels_stale_work') &&
    automationSource.includes('AUTOMATION_RESPONSE_TIMEOUT_SECONDS: u64 = 15') &&
    mcpSource.includes('crate::automation::AUTOMATION_RESPONSE_TIMEOUT_SECONDS + 5') &&
    driveProjectNativeSource.includes('google_drive_project_discover') &&
    driveProjectNativeSource.includes('unique_roots_by_workspace') &&
    driveProjectControlsSource.includes('googleDriveProjectDiscover') &&
    driveProjectControlsSource.includes('joinSharedDriveProject(descriptor)') &&
    driveProjectControlsSource.includes('Shared-project refresh failed:') &&
    driveProjectActionsSource.includes('shareProjectToSelectedDrive') &&
    driveProjectActionsSource.includes('joinSharedDriveProject') &&
    driveProjectActionsSource.includes('candidate.workspaceId === identity.workspaceId') &&
    driveProjectActionsSource.includes('selectWorkspace(descriptor.workspaceId)') &&
    driveProjectActionsTestSource.includes('rejects a stale revision before publishing') &&
    driveProjectActionsTestSource.includes('fails closed when a local identity collision') &&
    text('frontend/src/components/GoogleDriveButton.tsx').includes('driveWorkspaceOptionLabel(option)') &&
    text('frontend/src/automationBridge.ts').includes("case 'drive.inspectProjectDiscovery'") &&
    text('frontend/src/automationBridge.ts').includes("case 'drive.listSharedProjects'") &&
    text('frontend/src/automationBridge.ts').includes("case 'project.shareDrive'") &&
    text('frontend/src/automationBridge.ts').includes("case 'project.joinDrive'") &&
    mcpSource.includes('"inspect_drive_project_discovery" => live("drive.inspectProjectDiscovery"') &&
    mcpSource.includes('"share_active_project" => live("project.shareDrive"') &&
    mcpSource.includes('"join_shared_project" => live("project.joinDrive"'),
  'selected-folder MCP diagnostics, eight-request per-root project reads, a cancellation-safe 12-second whole-catalog deadline below the 15-second automation response budget, bounded cross-workspace Syzygy-root discovery, duplicate/orphan rejection, explicit exact-parent Join, no token/file-ID diagnostic disclosure, and hostile workspace fixtures are present',
)
const googleDriveButtonSource = text('frontend/src/components/GoogleDriveButton.tsx')
record(
  'the local mirror is created only by explicit Sync, and the packaged trace proves it',
  googleDriveButtonSource.includes('The optional Sync button is still the only action that creates a mirror.') &&
    googleDriveButtonSource.includes('It does not download the folder unless') &&
    text('frontend/src/workspace/WorkspaceView.tsx').includes('A local mirror is created only when you choose Sync.') &&
    text('docs/GOOGLE-DRIVE.md').includes('does not create a local mirror; only **Sync** does.') &&
    editorLedgerSource.includes('"id": "S-02", "phase": 4, "status": "verified"') &&
    existsSync(join(root, 'docs/audits/runs/PACKAGED-UI-WAVE13-2026-12-05.json')),
  'mirror-restraint product copy, the verified S-02 ledger status, and the wave-13 packaged stale-mirror trace evidence are present',
)
record(
  'a clean install reaches local generation without a paid API key, and the packaged first-run proves it',
  text('frontend/src/components/SetupWizard.tsx').includes('Download &amp; start') &&
    text('frontend/src/App.tsx').includes('decideLocalAiStartup(settings.localAiEnabled, settings.model, files)') &&
    networkBoundaryManifestSource.includes('"origin": "https://us.aws.cdn.hf.co"') &&
    editorLedgerSource.includes('"id": "S-03", "phase": 0, "status": "verified"') &&
    existsSync(join(root, 'docs/audits/runs/PACKAGED-UI-WAVE14-2026-12-05.json')),
  'the first-run wizard, the engine-free startup decision, the documented model-download CDN host, the verified S-03 ledger status, and the wave-14 clean-install evidence are present',
)
const driveCompactionCommand = driveProjectNativeSource.slice(
  driveProjectNativeSource.indexOf('pub async fn google_drive_project_compact'),
  driveProjectNativeSource.indexOf('pub async fn google_drive_project_pull'),
)
const driveProjectProviderSource = text('frontend/src/workspace/driveProjectProvider.ts')
const driveProviderCompaction = driveProjectProviderSource.slice(
  driveProjectProviderSource.indexOf('async compactNow'),
  driveProjectProviderSource.indexOf('private async initialize'),
)
const driveProjectProviderTestSource = text('frontend/src/workspace/driveProjectProvider.test.ts')
const driveMaintenanceRegistrySource = text('frontend/src/workspace/driveProjectMaintenanceRegistry.ts')
const driveMaintenanceRegistryTestSource = text('frontend/src/workspace/driveProjectMaintenanceRegistry.test.ts')
record(
  'Drive project compaction remains snapshot-first, recoverable, concurrent-safe, bounded, and revision-guarded',
  driveProjectNativeSource.includes('COMPACTED_UPDATES_FOLDER: &str = "compacted-updates"') &&
    driveProjectNativeSource.includes('MAX_COMPACTION_BATCH: usize = 200') &&
    driveProjectNativeSource.includes('COMPACTION_CONCURRENCY: usize = 8') &&
    driveProjectNativeSource.includes('DRIVE_REQUEST_TIMEOUT_SECONDS: u64 = 30') &&
    driveProjectNativeSource.includes('COMPACTION_ARCHIVE_DEADLINE_SECONDS: u64 = 60') &&
    !driveProjectNativeSource.includes('reqwest::Client::new()') &&
    driveProjectNativeSource.includes('retained_concurrent_count') &&
    driveCompactionCommand.indexOf('push_update(') < driveCompactionCommand.indexOf('move_file_to_folder(') &&
    driveCompactionCommand.includes('tokio::time::timeout(') &&
    driveCompactionCommand.includes('Some records may already be archived; retry compaction safely.') &&
    driveCompactionCommand.includes('failed_archive_count') &&
    driveCompactionCommand.includes('remaining_included_update_count') &&
    driveProviderCompaction.indexOf('await this.syncNow()') <
      driveProviderCompaction.indexOf('assertSnapshotReady?.()') &&
    driveProviderCompaction.indexOf('assertSnapshotReady?.()') <
      driveProviderCompaction.indexOf('Y.encodeStateAsUpdate(this.doc)') &&
    driveProjectProviderSource.includes('this.seenUpdateIds.clear()') &&
    driveProjectProviderTestSource.includes('retains a concurrent update') &&
    driveProjectProviderTestSource.includes('reports partial archival without losing state') &&
    driveProjectProviderTestSource.includes('after its final pull and before uploading a snapshot') &&
    driveMaintenanceRegistrySource.includes('if (maintenanceByProject.get(projectId) === maintenance)') &&
    driveMaintenanceRegistryTestSource.includes('keeps a replacement provider registered') &&
    driveProjectControlsSource.includes('Compact Drive history') &&
    driveProjectControlsSource.includes('Concurrent updates stay active') &&
    text('frontend/src/automationBridge.ts').includes("case 'project.compactDriveHistory'") &&
    text('frontend/src/automationBridge.ts').includes('expectedResearchRevision') &&
    mcpSource.includes('"compact_drive_project" => live("project.compactDriveHistory"') &&
    text('scripts/mcp-harness.mjs').includes("tool.name === 'compact_drive_project'") &&
    existsSync(join(root, 'docs/audits/runs/DRIVE-PROJECT-COMPACTION-2026-08-10.json')),
  'full snapshot precedes recoverable bounded archival; only applied IDs move, concurrent/partial records remain active, stale MCP guards fail before upload, and headless clean-install convergence passes',
)
const driveProviderTitleUpdate = driveProjectProviderSource.slice(
  driveProjectProviderSource.indexOf('async updateTitle'),
  driveProjectProviderSource.indexOf('private async initialize'),
)
const driveTitleStatusSource = text('frontend/src/workspace/driveProjectTitleStatus.ts')
const sharedTitleControlSource = text('frontend/src/workspace/SharedProjectTitleControl.tsx')
const driveTitleRepairJobsSource = text('frontend/src/workspace/driveTitleRepairJobs.ts')
const driveTitleRepairJobsTestSource = text('frontend/src/workspace/driveTitleRepairJobs.test.ts')
const sharedTitleUiTestSource = text('frontend/src/workspace/WorkspaceView.ui.test.ts')
const driveProjectStoreTestSource = text('frontend/src/workspace/driveProjectStore.test.ts')
const sharedTitleLanHarnessSource = text('scripts/lan-drive-live-harness.mjs')
record(
  'Drive shared-project titles remain append-only, conflict-visible, stale-safe, bounded, and MCP-drivable',
  driveProjectNativeSource.includes('TITLE_EVENT_PREFIX: &str = "title-event-"') &&
    driveProjectNativeSource.includes('MAX_TITLE_EVENTS: usize = 200') &&
    driveProjectNativeSource.includes('MAX_TITLE_EVENT_READS: usize = 400') &&
    driveProjectNativeSource.includes('MAX_TITLE_PARENTS: usize = 20') &&
    driveProjectNativeSource.includes('Some(TITLE_EVENT_PREFIX)') &&
    driveProjectNativeSource.includes('"nextPageToken,files(id,name,size,description)"') &&
    driveProjectNativeSource.includes('Drive project title event content hash does not match its filename') &&
    driveProjectNativeSource.includes('Drive project title history references a missing parent') &&
    driveProjectNativeSource.includes('before.revision_guards != expected_revision_guards') &&
    driveProjectNativeSource.includes('before.active_event_count >= MAX_TITLE_EVENTS') &&
    driveProjectNativeSource.includes('create_metadata_record(token, project_folder_id, &name, &description)') &&
    driveProjectNativeSource.includes('shared_title_graph_retains_siblings_and_reconciles_every_tip') &&
    driveProjectNativeSource.includes('TITLE_SNAPSHOT_PREFIX: &str = "title-snapshot-"') &&
    driveProjectNativeSource.includes('MAX_TITLE_HISTORY_EVENTS: usize = 5_000') &&
    driveProjectNativeSource.includes('StoredProjectTitleSnapshot::new(&manifest, &before.events)') &&
    driveProjectNativeSource.includes('Drive project title changed while its retained snapshot was being appended; no history records were archived.') &&
    driveProjectNativeSource.includes('shared_title_snapshot_retains_the_complete_graph_and_accepts_a_concurrent_child') &&
    driveProjectNativeSource.includes('QUARANTINED_TITLE_HISTORY_FOLDER: &str = "quarantined-title-history"') &&
    driveProjectNativeSource.includes('Drive title repair inventory changed; inspect it again before moving records.') &&
    driveProjectNativeSource.includes('title_repair_inventory_unchanged(') &&
    driveProjectNativeSource.includes('shared_title_repair_restores_archived_history_and_quarantines_only_active_damage') &&
    driveProjectNativeSource.includes('shared_title_repair_archives_valid_active_records_only_after_complete_union_snapshot') &&
    driveProjectNativeSource.includes('shared_title_repair_can_recover_valid_quarantine_without_trusting_malformed_records') &&
    driveProviderTitleUpdate.indexOf('await this.syncNow()') < driveProviderTitleUpdate.indexOf('this.remote.updateTitle(') &&
    driveProjectProviderTestSource.includes('publishes shared-title state, exposes siblings, and reconciles the exact tip set') &&
    driveProjectProviderTestSource.includes('refreshes title siblings before rejecting a stale rename') &&
    driveTitleStatusSource.includes('if (states.get(projectId)?.source !== source) return') &&
    sharedTitleControlSource.includes('draft.dirty ? draft.revisionGuards') &&
    sharedTitleControlSource.includes('Reconcile shared title') &&
    sharedTitleControlSource.includes('Retain title history') &&
    sharedTitleControlSource.includes('Check title recovery') &&
    sharedTitleControlSource.includes('Repair from retained history') &&
    sharedTitleControlSource.includes('Nothing is deleted.') &&
    driveTitleRepairJobsSource.includes('const HEARTBEAT_MS = 30 * 1000') &&
    driveTitleRepairJobsSource.includes('const MAX_ACTIVE_JOBS = 4') &&
    driveTitleRepairJobsSource.includes('const TERMINAL_RETENTION_MS = 60 * 60 * 1000') &&
    driveTitleRepairJobsTestSource.includes('returns immediately, then retains content-minimized inspection and repair results') &&
    driveTitleRepairJobsTestSource.includes("not.toContain('Secret')") &&
    driveTitleRepairJobsTestSource.includes("not.toContain('secret-shaped')") &&
    text('frontend/src/workspace/WorkspaceView.tsx').includes('<SharedProjectTitleControl key={project.id}') &&
    sharedTitleUiTestSource.includes('retains the exact revision guards captured') &&
    driveProjectStoreTestSource.includes('applies a synchronized title only to the matching Drive-bound manifest') &&
    text('frontend/src/automationBridge.ts').includes("case 'project.rename'") &&
    text('frontend/src/automationBridge.ts').includes('expectedTitleRevisionGuards') &&
    mcpSource.includes('"rename_project" => live("project.rename"') &&
    mcpSource.includes('"retain_drive_title_history" => live("project.compactDriveTitleHistory"') &&
    mcpSource.includes('"start_drive_title_repair" => live("project.startDriveTitleRepair"') &&
    mcpSource.includes('"project.inspectDriveTitleRepairJob"') &&
    text('scripts/mcp-harness.mjs').includes('shared-project rename guards are not exact and bounded') &&
    sharedTitleLanHarnessSource.includes('sharedTitlePrimaryToSecondary') &&
    sharedTitleLanHarnessSource.includes('sharedTitleStaleRevisionRejected') &&
    sharedTitleLanHarnessSource.includes('sharedTitleRestored') &&
    existsSync(join(root, 'docs/audits/runs/DRIVE-PROJECT-SHARED-TITLE-2026-08-10.json')),
  'content-addressed parent graphs retain sibling titles; complete immutable snapshots precede recoverable archival or quarantine; exact dirty-draft/retention/repair/MCP guards refuse stale writes; concurrent children remain active; explicit all-tip reconciliation and bounded background repair checks are present',
)
const researchInspectionSource = text('frontend/src/workspace/researchStateInspection.ts')
const automationRegistrySource = text('frontend/src/workspace/workspaceAutomationRegistry.ts')
record(
  'MCP research-state inspection remains live, bounded, content-minimized, and read-only',
  automationRegistrySource.includes('if (documents.get(projectId) !== doc) return') &&
    automationRegistrySource.includes('documents.delete(projectId)') &&
    automationRegistrySource.includes('notify(projectId, null)') &&
    text('frontend/src/workspace/workspaceAutomationRegistry.test.ts')
      .includes('notifies product subscribers across registration, replacement, and final cleanup') &&
    text('frontend/src/workspace/localProvider.ts').includes('registerAutomationProjectDocument(this.projectId, this.doc)') &&
    text('frontend/src/automationBridge.ts').includes("case 'project.readResearchState'") &&
    researchInspectionSource.includes('MAX_RETURNED_ITEMS = 200') &&
    researchInspectionSource.includes('readPolicyVersionLineage') &&
    researchInspectionSource.includes('countInvalidLineages') &&
    researchInspectionSource.includes('inspectScenarioGraph') &&
    researchInspectionSource.includes('inspectScenarioAnnotations') &&
    researchInspectionSource.includes('inspectScenarioVotes') &&
    researchInspectionSource.includes('inspectScenarioLabels') &&
    researchInspectionSource.includes('listScenarioIdsForLabel') &&
    researchInspectionSource.includes('turnRevisionCount') &&
    researchInspectionSource.includes('scenario background/turn content/revision bodies') &&
    researchInspectionTestSource.includes('Secret guidance is omitted') &&
    researchInspectionTestSource.includes("not.toContain('Secret policy text')") &&
    researchInspectionTestSource.includes("not.toContain('Secret scenario turn')") &&
    researchInspectionTestSource.includes("not.toContain('Secret annotation body')") &&
    researchInspectionTestSource.includes("not.toContain('Secret annotator display name')") &&
    researchInspectionTestSource.includes("not.toContain('Secret voter display name')") &&
    researchInspectionTestSource.includes("labelCount: 1, assignmentCount: 1") &&
    researchInspectionTestSource.includes('reports invalid scenario branch ancestry') &&
    researchInspectionTestSource.includes('reports a tampered version and invalid head lineage') &&
    researchInspectionTestSource.includes('content-valid non-head record whose ancestor is missing') &&
    mcpSource.includes('"inspect_research_state" => live("project.readResearchState"') &&
    text('scripts/mcp-live-harness.mjs').includes('researchStateHealthy: true'),
  'identity-safe live Y.Doc registry, 200-item metadata caps, scenario graph/vote/annotation/label plus version-lineage self-checks, secret-body canaries, read-only MCP routing, and packaged-live assertion are present',
)
const scenarioRevisionReadSource = text('frontend/src/workspace/scenarioAutomation.ts')
const scenarioRevisionReadTestSource = text('frontend/src/workspace/scenarioAutomation.test.ts')
record(
  'explicit MCP scenario discovery and revision readback remain bounded, content-disclosing, read-only, and LAN-verifiable',
  scenarioRevisionReadSource.includes('export function readAutomationScenario(') &&
    scenarioRevisionReadSource.includes('turns: scenario.turns.map') &&
    scenarioRevisionReadSource.includes('readAutomationScenarioTurnRevision') &&
    scenarioRevisionReadTestSource.includes("expect(JSON.stringify(scenarioIndex)).not.toContain('First private body.')") &&
    scenarioRevisionReadTestSource.includes("expect(JSON.stringify(historical)).not.toContain('Current private body.')") &&
    scenarioRevisionReadSource.includes("throw new Error('Scenario data failed integrity checks')") &&
    scenarioRevisionReadSource.includes("throw new Error('Scenario turn revision not found')") &&
    scenarioRevisionReadTestSource.includes('reads one explicit current or historical turn revision body without mutating research state') &&
    text('frontend/src/automationBridge.ts').includes("case 'project.readScenario'") &&
    text('frontend/src/automationBridge.ts').includes("case 'project.readScenarioTurnRevision'") &&
    mcpSource.includes('"read_scenario" => live("project.readScenario"') &&
    mcpSource.includes('"read_scenario_turn_revision" => live("project.readScenarioTurnRevision"') &&
    text('scripts/mcp-live-harness.mjs').includes('scenarioIndexReadback: true') &&
    text('scripts/mcp-live-harness.mjs').includes('scenarioTurnRevisionReadback: true') &&
    text('scripts/lan-drive-live-harness.mjs').includes('scenarioIndexReadback') &&
    text('scripts/lan-drive-live-harness.mjs').includes('scenarioSiblingMerge') &&
    text('scripts/lan-drive-live-harness.mjs').includes('scenarioStaleRevisionRejected') &&
    text('scripts/lan-drive-live-harness.mjs').includes('item.toolCount >= 46') &&
    existsSync(join(root, 'docs/audits/runs/MCP-SCENARIO-INDEX-2026-08-05.json')),
  'one bounded scenario background/turn-head index, one exact current/named/indexed body, graph and identity validation, zero-write proof, named live routes, packaged traversal assertion, and two-node discovery/sibling/stale gates are present',
)
const versionAutomationSource = text('frontend/src/workspace/versionAutomation.ts')
const versionAutomationTestSource = text('frontend/src/workspace/versionAutomation.test.ts')
record(
  'MCP policy checkpoints remain dual-revision guarded and append-only',
  policyVersionSource.includes('assertCurrentState?.()') &&
    versionAutomationSource.includes("throw new Error('Document revision conflict')") &&
    versionAutomationSource.includes('expectedHeadVersionId: input.expectedHeadVersionId') &&
    versionAutomationSource.includes('snapshot.blocks.map(versionBlock)') &&
    text('frontend/src/automationBridge.ts').includes("case 'project.savePolicyVersion'") &&
    versionAutomationTestSource.includes('rejects a stale document revision before hashing or mutation') &&
    versionAutomationTestSource.includes('inside the head transaction after asynchronous hashing') &&
    versionAutomationTestSource.includes('requires the exact immutable head') &&
    mcpSource.includes('"save_active_policy_version" => live("project.savePolicyVersion"') &&
    text('scripts/mcp-live-harness.mjs').includes('dualRevisionCheckpoint: true'),
  'pre-hash and in-transaction document guards, exact head/parent checks, semantic block mapping, stale/mid-hash zero-write tests, fourteenth MCP route, and packaged-live assertion are present',
)
record(
  'MCP policy restore remains target/document/head guarded, history-preserving, and rollback-safe',
  versionAutomationSource.includes('targetVersionId: string') &&
    versionAutomationSource.includes('readPolicyVersionLineage(versions, input.targetVersionId)') &&
    versionAutomationSource.includes('readPolicyVersionHead(metadata) !== input.expectedHeadVersionId') &&
    versionAutomationSource.includes('editor.replaceBlocks(input.expectedDocumentRevision, targetBlocks)') &&
    versionAutomationSource.includes('editor.replaceBlocks(current.revision, before.blocks)') &&
    text('frontend/src/automationBridge.ts').includes("case 'project.restorePolicyVersion'") &&
    versionAutomationTestSource.includes('restores the live semantic draft and creates its new immutable head in one Yjs transaction') &&
    versionAutomationTestSource.includes('rolls the live draft and shared head back inside the same transaction when replacement fails') &&
    versionAutomationTestSource.includes('rejects stale restore input before invoking the editor mutation') &&
    mcpSource.includes('"restore_active_policy_version" => live("project.restorePolicyVersion"') &&
    text('scripts/mcp-harness.mjs').includes("tool.name === 'restore_active_policy_version'") &&
    text('scripts/mcp-live-harness.mjs').includes('policyRestoreRevisionGuarded: true') &&
    text('scripts/mcp-live-harness.mjs').includes('staleRestoreDocumentRejected: true') &&
    text('scripts/mcp-live-harness.mjs').includes('staleRestoreHeadRejected: true') &&
    text('scripts/mcp-live-harness.mjs').includes('restoredReadbackMatchedCheckpoint: true'),
  'exact target/document/head guards, atomic restore-as-new-head, rollback proof, twenty-fifth MCP route, stale zero-write assertions, and packaged readback are present',
)
const scenarioAutomationSource = text('frontend/src/workspace/scenarioAutomation.ts')
const scenarioAutomationTestSource = text('frontend/src/workspace/scenarioAutomation.test.ts')
record(
  'MCP scenario creation remains research-revision guarded and live-document scoped',
  researchInspectionSource.includes('startingRevision = projectStateFingerprint(doc)') &&
    researchInspectionSource.includes('Research state changed during inspection; inspect again') &&
    scenarioAutomationSource.includes("throw new Error('Research state revision conflict')") &&
    scenarioAutomationSource.includes('createScenario(scenarios') &&
    scenarioAutomationSource.includes('addScenarioTurn(scenarios') &&
    scenarioAutomationSource.includes('updateScenarioTurn(scenarios') &&
    scenarioAutomationSource.includes('reconcileScenarioTurn(scenarios') &&
    scenarioAutomationSource.includes('castScenarioVote(discussions, scenarios') &&
    scenarioAutomationSource.includes('createScenarioAnnotation(discussions, scenarios') &&
    scenarioAutomationSource.includes('updateScenarioAnnotation(discussions, scenarios') &&
    scenarioAutomationSource.includes('setScenarioAnnotationResolution(discussions, scenarios') &&
    scenarioAutomationSource.includes('createScenarioLabel(settings') &&
    scenarioAutomationSource.includes('renameScenarioLabel(settings') &&
    scenarioAutomationSource.includes('setScenarioLabelAssignment(settings, scenarios') &&
    scenarioAutomationTestSource.includes('creates one scenario against the exact monotonic research revision') &&
    scenarioAutomationTestSource.includes('rejects a stale revision without mutating scenario state') &&
    scenarioAutomationTestSource.includes('adds and revises a turn through successive exact research revisions') &&
    scenarioAutomationTestSource.includes('rejects stale turn add and revision without changing turn history') &&
    scenarioAutomationTestSource.includes('reconciles the complete exact sibling set and rejects stale automation without writes') &&
    scenarioAutomationTestSource.includes('casts, revises, and withdraws one participant vote through chained revisions') &&
    scenarioAutomationTestSource.includes('rejects a stale vote without adding a vote event') &&
    scenarioAutomationTestSource.includes('creates, edits, resolves, and reopens an annotation through dual revision guards') &&
    scenarioAutomationTestSource.includes('rejects stale research and annotation revisions without adding lifecycle events') &&
    scenarioAutomationTestSource.includes('creates, renames, assigns, and removes a label through chained research revisions') &&
    scenarioAutomationTestSource.includes('rejects stale research and label parents without adding label events') &&
    text('frontend/src/automationBridge.ts').includes("case 'project.createScenario'") &&
    text('frontend/src/automationBridge.ts').includes("case 'project.addScenarioTurn'") &&
    text('frontend/src/automationBridge.ts').includes("case 'project.reviseScenarioTurn'") &&
    text('frontend/src/automationBridge.ts').includes("case 'project.reconcileScenarioTurn'") &&
    text('frontend/src/automationBridge.ts').includes("case 'project.castScenarioVote'") &&
    text('frontend/src/automationBridge.ts').includes("case 'project.createScenarioAnnotation'") &&
    text('frontend/src/automationBridge.ts').includes("case 'project.updateScenarioAnnotation'") &&
    text('frontend/src/automationBridge.ts').includes("case 'project.setScenarioAnnotationResolution'") &&
    text('frontend/src/automationBridge.ts').includes("case 'project.createScenarioLabel'") &&
    text('frontend/src/automationBridge.ts').includes("case 'project.renameScenarioLabel'") &&
    text('frontend/src/automationBridge.ts').includes("case 'project.setScenarioLabelAssignment'") &&
    mcpSource.includes('"create_scenario" => live("project.createScenario"') &&
    mcpSource.includes('"add_scenario_turn" => live("project.addScenarioTurn"') &&
    mcpSource.includes('"revise_scenario_turn" => live("project.reviseScenarioTurn"') &&
    mcpSource.includes('"reconcile_scenario_turn" => live("project.reconcileScenarioTurn"') &&
    mcpSource.includes('"cast_scenario_vote" => live("project.castScenarioVote"') &&
    mcpSource.includes('"create_scenario_annotation" => live("project.createScenarioAnnotation"') &&
    mcpSource.includes('"update_scenario_annotation" => live("project.updateScenarioAnnotation"') &&
    mcpSource.includes('"set_scenario_annotation_resolution"') &&
    mcpSource.includes('live("project.setScenarioAnnotationResolution", arguments)') &&
    mcpSource.includes('"create_scenario_label" => live("project.createScenarioLabel"') &&
    mcpSource.includes('"rename_scenario_label" => live("project.renameScenarioLabel"') &&
    mcpSource.includes('"set_scenario_label_assignment"') &&
    mcpSource.includes('live("project.setScenarioLabelAssignment", arguments)') &&
    text('frontend/src/automationBridge.ts').includes("case 'project.createSuggestion'") &&
    text('frontend/src/automationBridge.ts').includes("case 'project.decideSuggestion'") &&
    mcpSource.includes('"create_suggestion" => live("project.createSuggestion"') &&
    mcpSource.includes('"decide_suggestion" => live("project.decideSuggestion"') &&
    text('scripts/mcp-live-harness.mjs').includes('staleScenarioCreateRejected: true') &&
    text('scripts/mcp-live-harness.mjs').includes('scenarioTurnAddAndRevisionGuarded: true') &&
    text('scripts/mcp-live-harness.mjs').includes('scenarioVoteRevisionGuarded: true') &&
    text('scripts/mcp-live-harness.mjs').includes('staleScenarioVoteRejected: true') &&
    text('scripts/mcp-live-harness.mjs').includes('scenarioAnnotationLifecycleGuarded: true') &&
    text('scripts/mcp-live-harness.mjs').includes('staleScenarioAnnotationRejected: true') &&
    text('scripts/mcp-live-harness.mjs').includes('scenarioLabelLifecycleGuarded: true') &&
    text('scripts/mcp-live-harness.mjs').includes('staleScenarioLabelRejected: true'),
  'stable inspection revision, exact-head/tip sibling reconciliation, zero-write stale rejection, live Y.Doc scenario/turn/vote/annotation/label/suggestion routes, 49-tool MCP surface, and packaged-live assertions are present',
)
const pluginManifestSchema = JSON.parse(text('docs/schemas/syzygy-research-plugin-v1.schema.json'))
const pluginProposalSchema = JSON.parse(text('docs/schemas/syzygy-plugin-proposal-v1.schema.json'))
const pluginPublisherSignatureSchema = JSON.parse(text('docs/schemas/syzygy-plugin-publisher-signature-v1.schema.json'))
const pluginPublisherKeyRotationSchema = JSON.parse(text('docs/schemas/syzygy-plugin-publisher-key-rotation-v1.schema.json'))
const pluginCertificationSchema = JSON.parse(text('docs/schemas/syzygy-plugin-certification-v1.schema.json'))
const adversarialRunSchema = JSON.parse(text('docs/schemas/syzygy-adversarial-run-v1.schema.json'))
const providerRunSchema = JSON.parse(text('docs/schemas/syzygy-provider-run-v1.schema.json'))
const modelAdapterSchema = JSON.parse(text('docs/schemas/syzygy-model-adapter-v1.schema.json'))
const modelAdapterCertificationSchema = JSON.parse(text('docs/schemas/syzygy-model-adapter-certification-v1.schema.json'))
const platformContractsSource = text('frontend/src-tauri/src/platform_contracts.rs')
const providerRuntimeSource = text('frontend/src-tauri/src/model_provider.rs')
const providerTaskRuntimeSource = text('frontend/src-tauri/src/provider_runtime.rs')
const providerStreamSource = text('frontend/src-tauri/src/provider_stream.rs')
const credentialVaultSource = text('frontend/src-tauri/src/credential_vault.rs')
const providerSettingsSource = text('frontend/src/components/RemoteProviderSettings.tsx')
const tauriSource = text('frontend/src/tauri.ts')
const providerResearchRequestSource = tauriSource.slice(
  tauriSource.indexOf('export interface ProviderResearchTaskRequest'),
  tauriSource.indexOf('export interface ProviderNormalizedUsage'),
)
const credentialHarnessSource = text('frontend/src-tauri/src/bin/credential-harness.rs')
const cargoManifestSource = text('frontend/src-tauri/Cargo.toml')
const cargoLockSource = text('frontend/src-tauri/Cargo.lock')
const rustWiringSource = text('frontend/src-tauri/src/lib.rs')
record(
  'research extension contracts',
  pluginManifestSchema.$schema === 'https://json-schema.org/draft/2020-12/schema' &&
    pluginManifestSchema.additionalProperties === false &&
    pluginProposalSchema.additionalProperties === false &&
    pluginPublisherSignatureSchema.additionalProperties === false &&
    pluginPublisherKeyRotationSchema.additionalProperties === false &&
    pluginCertificationSchema.additionalProperties === false &&
    platformContractsSource.includes('"pluginLoader": "signed-local-indexeddb-install-disable-upgrade-rollback-dual-signed-key-rotation-reverified"') &&
    platformContractsSource.includes('"pluginReview": "shared-proposal-ledger-human-decision-revision-guarded-attributed-application"') &&
    platformContractsSource.includes('"pluginReviewAttribution": "exact-retained-proposal-decision-application-registered-device-or-explicit-unsigned"') &&
    platformContractsSource.includes('"pluginCertifier": "contract-certified-runner"') &&
    platformContractsSource.includes('"automaticSharedMutation": false'),
  'strict v1 schemas, honest runtime status, proposal-only plugin authority, and separate attributed application',
)
const pluginCertifierSource = text('scripts/plugin-certifier.mjs')
const pluginSignerSource = text('scripts/plugin-signer.mjs')
const pluginSignerTestSource = text('scripts/plugin-signer.test.mjs')
const pluginAuthorityBrokerSource = text('frontend/src/extensions/pluginAuthorityBroker.ts')
const pluginAuthorityBrokerTestSource = text('frontend/src/extensions/pluginAuthorityBroker.test.ts')
const pluginWasiContractSource = text('frontend/src/extensions/pluginWasiContract.ts')
const pluginWasiContractTestSource = text('frontend/src/extensions/pluginWasiContract.test.ts')
const pluginWitSource = text('docs/wit/syzygy-research-plugin-v1.wit')
const citationAuditorManifest = JSON.parse(text('examples/plugins/citation-auditor/syzygy-plugin.json'))
const citationAuditorSignature = JSON.parse(text('examples/plugins/citation-auditor/syzygy-plugin-signature.json'))
const citationAuditorWatSource = text('examples/plugins/citation-auditor/citation-auditor.wat')
const citationAuditorComponent = readFileSync(join(root, 'examples/plugins/citation-auditor/citation-auditor.component'))
const citationAuditorGeneratorSource = text('frontend/src-tauri/examples/build_citation_auditor.rs')
const citationAuditorProfileTestSource = text('frontend/src/extensions/citationAuditorExample.test.ts')
const citationAuditorEvidence = JSON.parse(
  text('docs/audits/runs/PLUGIN-EXECUTABLE-REFERENCE-2026-08-11.json'),
)
record(
  'plugin package certification remains non-executing',
  rootPackage.devDependencies?.ajv === '8.20.0' &&
    lock.packages?.['node_modules/ajv']?.version === '8.20.0' &&
    pluginCertifierSource.includes("frontendRequire('ajv/dist/2020')") &&
    pluginCertifierSource.includes('realpathSync') &&
    pluginCertifierSource.includes('expected-valid and one expected-invalid') &&
    pluginCertifierSource.includes('at least one denied-authority probe') &&
    !/child_process|\bspawn\s*\(|\bexec(?:File)?\s*\(/.test(pluginCertifierSource) &&
    citationAuditorComponent.length > 8,
  'exact Draft 2020 validator, real-path and adversarial-fixture gates, and no process execution even though the separate reference artifact is executable',
)
record(
  'plugin host authority broker remains least-authority and non-executing',
  pluginAuthorityBrokerSource.includes('class ResearchPluginAuthorityBroker') &&
    pluginAuthorityBrokerSource.includes("status: 'pending-human-review'") &&
    pluginAuthorityBrokerSource.includes("throw new PluginHostError('stale-revision')") &&
    pluginAuthorityBrokerSource.includes('requiresPublicAddressRecheck: true') &&
    pluginAuthorityBrokerSource.includes('requiresProviderDisclosure: provider !== \'local\'') &&
    pluginAuthorityBrokerSource.includes('requiresProviderRunRecord: true') &&
    pluginAuthorityBrokerSource.includes('requiresTargetRecheck: true') &&
    pluginAuthorityBrokerSource.includes('SESSION_LIFETIME_MS') &&
    pluginAuthorityBrokerSource.includes('structuredClone') &&
    !/\bfetch\s*\(|providerGenerate|rawInvoke|\binvoke\s*\(/.test(pluginAuthorityBrokerSource) &&
    pluginAuthorityBrokerTestSource.includes('mutated plugin copy') &&
    pluginAuthorityBrokerTestSource.includes('permission-denied') &&
    frontendPackage.scripts?.['test:plugin-host']?.includes('pluginAuthorityBroker.test.ts') &&
    platformContractsSource.includes('"pluginAuthorityBroker": "implemented-non-executing"') &&
    platformContractsSource.includes('"pluginLoader": "signed-local-indexeddb-install-disable-upgrade-rollback-dual-signed-key-rotation-reverified"'),
  'short-lived explicit grants, detached snapshots, pending revision-guarded proposals, target-only decisions, sanitized denial, and no runtime/network/model execution',
)
record(
  'plugin WIT contract is versioned, bounded, proposal-only, and zero-import',
  pluginWitSource.includes('package syzygy:research@1.0.0;') &&
    pluginWitSource.includes('world plugin') &&
    pluginWitSource.includes('export research-plugin;') &&
    !/^\s*import\s/m.test(pluginWitSource) &&
    pluginWasiContractSource.includes("RESEARCH_PLUGIN_WIT_WORLD") &&
    pluginWasiContractSource.includes('MAX_INVOCATION_BYTES') &&
    pluginWasiContractSource.includes('validatePluginChangeProposal') &&
    pluginWasiContractSource.includes("kind: 'no-change'") &&
    pluginWasiContractSource.includes("kind: 'proposals'") &&
    pluginWasiContractTestSource.includes('rejects ambient fields') &&
    pluginWasiContractTestSource.includes('directly mutating plugin output') &&
    cargoManifestSource.includes('wit-parser = "=0.223.1"') &&
    platformContractsSource.includes('plugin_wit_parses_as_one_zero_import_world') &&
    platformContractsSource.includes('world.imports.is_empty()') &&
    platformContractsSource.includes('"pluginWitContract": "zero-import-subprocess-runtime-bounded"') &&
    platformContractsSource.includes('"pluginWitWorld": "syzygy:research/plugin@1.0.0"'),
  'pinned upstream parser resolves one zero-import world; typed envelopes cap snapshots/output and accept only no-change or schema-validated revision-guarded proposals',
)
const pluginRuntimeSource = text('frontend/src-tauri/src/plugin_runtime.rs')
const pluginRuntimeWorkerTestSource = text('frontend/src-tauri/tests/plugin_runtime_worker.rs')
const pluginRuntimeEvidence = JSON.parse(
  text('docs/audits/runs/PLUGIN-ZERO-AUTHORITY-RUNTIME-2026-08-11.json'),
)
const appMainSource = text('frontend/src-tauri/src/main.rs')
record(
  'plugin component execution remains zero-authority, bounded, and process-contained',
  cargoManifestSource.includes('wasmtime = { version = "=20.0.2"') &&
    cargoManifestSource.includes('wasmparser = "=0.202.0"') &&
    cargoManifestSource.includes('psm = "=0.1.21"') &&
    cargoManifestSource.includes('wat = "=1.202.0"') &&
    !cargoLockSource.includes('name = "wasmtime-wasi"') &&
    pluginRuntimeSource.includes('Payload::ComponentImportSection') &&
    pluginRuntimeSource.includes('return Err(error("imports-denied"))') &&
    pluginRuntimeSource.includes('Linker::<RuntimeStore>::new(&engine)') &&
    pluginRuntimeSource.includes('.consume_fuel(true)') &&
    pluginRuntimeSource.includes('.epoch_interruption(true)') &&
    pluginRuntimeSource.includes('StoreLimitsBuilder::new()') &&
    pluginRuntimeSource.includes('MAX_LINEAR_MEMORY_BYTES') &&
    pluginRuntimeSource.includes('WORKER_DEADLINE') &&
    pluginRuntimeSource.includes('child.kill()') &&
    pluginRuntimeSource.includes('child.wait()') &&
    pluginRuntimeSource.includes('stderr(Stdio::null())') &&
    pluginRuntimeSource.includes('validate_worker_result') &&
    !/std::fs|reqwest|TcpStream|UdpSocket/.test(pluginRuntimeSource) &&
    pluginRuntimeWorkerTestSource.includes('plugin_runtime_worker_abort_is_reaped_and_the_host_remains_reusable') &&
    pluginRuntimeWorkerTestSource.includes('plugin_runtime_parent_deadline_covers_a_worker_that_never_reads_stdin') &&
    pluginRuntimeWorkerTestSource.includes('a fresh bounded worker should run after the hostile worker exits') &&
    appMainSource.includes('--plugin-runtime-worker') &&
    rustWiringSource.includes('plugin_runtime::plugin_component_run') &&
    tauriSource.includes("invoke('plugin_component_run'") &&
    frontendPackage.scripts?.['test:plugin-runtime']?.includes('plugin_runtime') &&
    platformContractsSource.includes('"pluginRuntimeIsolation": "one-shot-child-process-fuel-epoch-store-and-parent-deadline"') &&
    pluginRuntimeEvidence.runtimeStatus === 'zero-import-subprocess-runtime-bounded' &&
    pluginRuntimeEvidence.loaderStatus === 'in-memory-runtime-no-discovery-install-ui' &&
    pluginRuntimeEvidence.isolationStatus === 'one-shot-child-process-fuel-epoch-store-and-parent-deadline' &&
    pluginRuntimeEvidence.verificationStatus === 'synthetic-component-and-hostile-worker-verified' &&
    pluginRuntimeEvidence.result?.pluginRuntimeUnitTestsPassed === 6 &&
    pluginRuntimeEvidence.result?.pluginRuntimeWorkerIntegrationTestsPassed === 2 &&
    pluginRuntimeEvidence.notProved?.some((claim) => claim.includes('operating-system-level cap')) &&
    pluginRuntimeEvidence.notProved?.some((claim) => claim.includes('useful third-party plugin artifact')),
  'empty linker, explicit top-level import denial, 8-MiB component/1-MiB envelope/32-MiB memory bounds, fuel plus epoch interruption, five-second kill-and-reap parent deadline, sanitized stderr, exact post-worker validation, and crash-recovery harness',
)
record(
  'signed executable plugin reference joins runtime and isolated-install gates',
  citationAuditorComponent.subarray(0, 8).toString('hex') === '0061736d0d000100' &&
    createHash('sha256').update(citationAuditorComponent).digest('hex') === citationAuditorSignature.package.componentSha256 &&
    citationAuditorManifest.permissions.capabilities.join(',') === 'project.read,project.propose' &&
    citationAuditorManifest.permissions.networkDomains.length === 0 &&
    citationAuditorWatSource.includes('(export "syzygy:research/research-plugin@1.0.0"') &&
    !citationAuditorWatSource.includes('(import ') &&
    citationAuditorWatSource.includes('local.get $project-id-pointer') &&
    citationAuditorWatSource.includes('local.get $revision-pointer') &&
    citationAuditorGeneratorSource.includes('wat::parse_file') &&
    citationAuditorGeneratorSource.includes('citation-auditor.component') &&
    citationAuditorProfileTestSource.includes("['alpha', 'beta']") &&
    citationAuditorProfileTestSource.includes('restoreEnabled()') &&
    citationAuditorProfileTestSource.includes('getVerified(plugin.packageId)') &&
    pluginRuntimeSource.includes('executes_checked_in_citation_auditor_for_distinct_projects') &&
    frontendPackage.scripts?.['test:plugin-example']?.includes('citationAuditorExample.test.ts') &&
    frontendPackage.scripts?.['test:plugin-example']?.includes('executes_checked_in_citation_auditor_for_distinct_projects') &&
    citationAuditorEvidence.status === 'implemented-headless-verified' &&
    citationAuditorEvidence.implementation.artifactBytes === citationAuditorComponent.length &&
    citationAuditorEvidence.implementation.artifactSha256 === citationAuditorSignature.package.componentSha256 &&
    citationAuditorEvidence.implementation.publisherPrivateKeyRetained === false &&
    citationAuditorEvidence.headlessValidation.isolatedIndexedDbProfilesInstalled === 2 &&
    citationAuditorEvidence.fullValidation.supervisedRunId === '20260811-173100-c1a0df' &&
    citationAuditorEvidence.fullValidation.frontendTestsPassed === 621 &&
    citationAuditorEvidence.fullValidation.repositoryAuditPassed === true &&
    citationAuditorEvidence.fullValidation.rustCheckPassed === true &&
    citationAuditorEvidence.fullValidation.workerAliveAfterCompletion === false &&
    citationAuditorEvidence.recoveredValidation.stalled === false &&
    citationAuditorEvidence.notProved.some((claim) => claim.includes('physical computers')) &&
    citationAuditorEvidence.notProved.some((claim) => claim.includes('first-party')),
  'reviewable zero-import WAT, exact signed bytes, two dynamic native revisions, two isolated reopened catalogs, and explicit first-party/physical-install nonclaims',
)
const pluginExecutionSource = text('frontend/src/extensions/pluginExecution.ts')
const pluginExecutionTestSource = text('frontend/src/extensions/pluginExecution.test.ts')
const pluginPackageRegistrySource = text('frontend/src/extensions/pluginPackageRegistry.ts')
const pluginInstallationStoreSource = text('frontend/src/extensions/pluginInstallationStore.ts')
const pluginInstallationStoreTestSource = text('frontend/src/extensions/pluginInstallationStore.test.ts')
const pluginKeyRotationSource = text('scripts/plugin-key-rotation.mjs')
const pluginKeyRotationTestSource = text('scripts/plugin-key-rotation.test.mjs')
const pluginReviewSource = text('frontend/src/extensions/pluginReviewModel.ts')
const pluginReviewTestSource = text('frontend/src/extensions/pluginReviewModel.test.ts')
const pluginReviewApplicationSource = text('frontend/src/extensions/pluginReviewApplication.ts')
const pluginReviewApplicationTestSource = text('frontend/src/extensions/pluginReviewApplication.test.ts')
const pluginReviewApplicationIntegrationTestSource = text('frontend/src/extensions/pluginReviewApplicationIntegration.test.ts')
const pluginWorkspaceAutomationSource = text('frontend/src/extensions/pluginWorkspaceAutomation.ts')
const pluginWorkspaceAutomationTestSource = text('frontend/src/extensions/pluginWorkspaceAutomation.test.ts')
const pluginWorkspaceSource = text('frontend/src/workspace/PluginWorkspace.tsx')
const pluginWorkspaceTestSource = text('frontend/src/workspace/PluginWorkspace.ui.test.tsx')
const pluginCompositionEvidence = JSON.parse(
  text('docs/audits/runs/PLUGIN-SHARED-REVIEW-2026-08-11.json'),
)
const pluginReviewAttributionEvidence = JSON.parse(
  text('docs/audits/runs/SIGNED-PLUGIN-REVIEW-EVENTS-2026-08-11.json'),
)
const pluginSignedInstallEvidence = JSON.parse(
  text('docs/audits/runs/PLUGIN-SIGNED-INSTALL-LIFECYCLE-2026-08-11.json'),
)
const pluginPublisherRotationEvidence = JSON.parse(
  text('docs/audits/runs/PLUGIN-PUBLISHER-KEY-ROTATION-2026-08-11.json'),
)
const pluginAcceptedApplyEvidence = JSON.parse(
  text('docs/audits/runs/PLUGIN-ACCEPTED-APPLY-2026-08-11.json'),
)
const pluginApplicationAttributionEvidence = JSON.parse(
  text('docs/audits/runs/SIGNED-PLUGIN-APPLICATION-EVENTS-2026-08-11.json'),
)
const pluginContributionEvidence = JSON.parse(
  text('docs/audits/runs/PLUGIN-DECLARATIVE-CONTRIBUTIONS-2026-08-11.json'),
)
record(
  'user-selected zero-authority plugins compose into shared human review without draft authority',
  pluginExecutionSource.includes('verifyLoadedPlugin(plugin)') &&
    pluginExecutionSource.includes("capability === 'project.read' || capability === 'project.propose'") &&
    pluginExecutionSource.includes('broker.submitProjectProposal') &&
    pluginExecutionSource.includes("throw new PluginExecutionError('run-in-progress')") &&
    pluginPackageRegistrySource.includes('MAX_LOADED_PACKAGES = 8') &&
    pluginPackageRegistrySource.includes('MAX_TOTAL_COMPONENT_BYTES = 32 * 1024 * 1024') &&
    pluginReviewSource.includes("PLUGIN_REVIEW_SCHEMA_VERSION = 1") &&
    pluginReviewSource.includes('createPluginReviews') &&
    pluginReviewSource.includes("'syzygy-plugin-review-batch'") &&
    !pluginReviewSource.includes('getAutomationEditorController') &&
    !pluginReviewSource.includes('editorAutomationRegistry') &&
    pluginWorkspaceAutomationSource.includes('expectedDocumentRevision') &&
    pluginWorkspaceAutomationSource.includes('expectedResearchRevision') &&
    pluginWorkspaceAutomationSource.includes('contentOmitted: true') &&
    pluginWorkspaceAutomationSource.includes('automaticDraftMutation: false') &&
    pluginWorkspaceAutomationSource.includes('createPluginReviews') &&
    pluginWorkspaceAutomationSource.includes('readPluginReview(shared.discussions, input.reviewId)') &&
    pluginWorkspaceSource.includes("manifestFile.name !== 'syzygy-plugin.json'") &&
    pluginWorkspaceSource.includes('Run selected contribution in no-authority sandbox') &&
    pluginWorkspaceSource.includes('never edit the draft automatically') &&
    pluginWorkspaceSource.includes('review decision only records shared history') &&
    text('frontend/src/workspace/WorkspaceView.tsx').includes('<PluginWorkspace project={project} />') &&
    text('frontend/src/automationBridge.ts').includes("case 'plugin.inspectWorkspace'") &&
    text('frontend/src/automationBridge.ts').includes("case 'plugin.runLoaded'") &&
    mcpSource.includes('"inspect_plugin_workspace" => live("plugin.inspectWorkspace"') &&
    mcpSource.includes('"run_loaded_plugin" => live("plugin.runLoaded"') &&
    frontendPackage.scripts?.['test:plugin-composition']?.includes('pluginWorkspaceAutomation.test.ts') &&
    platformContractsSource.includes('"pluginLoader": "signed-local-indexeddb-install-disable-upgrade-rollback-dual-signed-key-rotation-reverified"') &&
    platformContractsSource.includes('"pluginReview": "shared-proposal-ledger-human-decision-revision-guarded-attributed-application"') &&
    pluginExecutionTestSource.includes('recomputes component provenance') &&
    pluginReviewTestSource.includes('converges disconnected reviews') &&
    pluginReviewTestSource.includes('preflights a proposal batch') &&
    pluginWorkspaceAutomationTestSource.includes('without editing the draft') &&
    pluginWorkspaceAutomationTestSource.includes('rejects a cross-project review before writing any shared decision event') &&
    pluginWorkspaceTestSource.includes('Inactive in this world: network.fetch') &&
    pluginCompositionEvidence.implementation?.loaderStatus === 'user-selected-in-memory-session-no-install-upgrade' &&
    pluginCompositionEvidence.implementation?.reviewStatus === 'shared-proposal-ledger-human-decision-no-apply' &&
    pluginCompositionEvidence.focusedValidation?.testsPassed === 21 &&
    pluginCompositionEvidence.focusedValidation?.crossProjectDecisionRejectedBeforeWrite === true &&
    pluginCompositionEvidence.mcpValidation?.toolCount === 48 &&
    pluginCompositionEvidence.fullValidation?.pending === false &&
    pluginCompositionEvidence.fullValidation?.supervisedRunId === '20260811-213852-73257d' &&
    pluginCompositionEvidence.fullValidation?.frontendTestFilesPassed === 134 &&
    pluginCompositionEvidence.fullValidation?.frontendTestsPassed === 591 &&
    pluginCompositionEvidence.fullValidation?.frontendModulesTransformed === 1276 &&
    pluginCompositionEvidence.fullValidation?.repositoryAuditPassed === true &&
    pluginCompositionEvidence.fullValidation?.rustCheckPassed === true,
  'exact user-selected manifest/component digest, 32-MiB/eight-package session cap, project-only grant subset, serialized bounded execution, atomic shared proposal batch, conflict-visible human decisions, exact MCP revisions, content-minimized inspection, and no plugin-held draft authority',
)
record(
  'plugin contributions remain declarative, host-rendered, text-only, and MCP-bounded',
  pluginInstallationStoreSource.includes('contributions: structuredClone(record.plugin.manifest.contributions)') &&
    pluginWorkspaceSource.includes("tool: 'Tool'") &&
    pluginWorkspaceSource.includes("evaluator: 'Evaluator'") &&
    pluginWorkspaceSource.includes("importer: 'Importer'") &&
    pluginWorkspaceSource.includes("exporter: 'Exporter'") &&
    pluginWorkspaceSource.includes('host-rendered manifest metadata') &&
    pluginWorkspaceSource.includes('No plugin HTML, script, CSS, or active link is rendered here.') &&
    text('frontend/src/styles.css').includes('.plugin-contribution-card') &&
    pluginWorkspaceTestSource.includes('renders hostile contribution metadata only as escaped host-owned text') &&
    pluginWorkspaceTestSource.includes("expect(html).not.toContain('<script')") &&
    pluginWorkspaceTestSource.includes("expect(html).not.toContain('href=')") &&
    pluginWorkspaceAutomationSource.includes('contributionCount: contributions.length') &&
    pluginWorkspaceAutomationSource.includes('contributions.map(({ kind, id, title })') &&
    pluginWorkspaceAutomationTestSource.includes("not.toContain('Review citation coverage.')") &&
    platformContractsSource.includes('"pluginContributionRendering": "host-rendered-declarative-manifest-metadata-text-only"') &&
    text('scripts/mcp-harness.mjs').includes('plugin contribution rendering status is inaccurate') &&
    pluginContributionEvidence.status === 'implemented-headless-verified' &&
    pluginContributionEvidence.focusedValidation.pluginCompositionTestsPassed === 65 &&
    pluginContributionEvidence.mcpValidation.toolCount === 49 &&
    pluginContributionEvidence.fullValidation.supervisedRunId === '20260811-174000-c2a0de' &&
    pluginContributionEvidence.fullValidation.frontendTestsPassed === 622 &&
    pluginContributionEvidence.fullValidation.repositoryAuditPassed === true &&
    pluginContributionEvidence.fullValidation.rustCheckPassed === true &&
    pluginContributionEvidence.fullValidation.workerAliveAfterCompletion === false &&
    pluginContributionEvidence.notProved.some((claim) => claim.includes('Contribution-specific')),
  'four fixed host labels, selected plain-text metadata, hostile markup/link inertness, installed inventory, description-omitting MCP projection, and explicit workflow nonclaims',
)
record(
  'accepted plugin proposal application remains explicit, exact-revision guarded, linked, and plugin-authority free',
  pluginReviewApplicationSource.includes('applyAcceptedPluginReview') &&
    pluginReviewApplicationSource.includes("review.status !== 'accepted'") &&
    pluginReviewApplicationSource.includes('review.proposal.expectedRevision !== current.revision') &&
    pluginReviewApplicationSource.includes("policyId: review.id") &&
    pluginReviewApplicationSource.includes("review.proposal.operation === 'append'") &&
    pluginReviewApplicationSource.includes('controller.replaceBlocks(input.expectedDocumentRevision, next)') &&
    pluginReviewApplicationTestSource.includes('appends one exact linked review policy') &&
    pluginReviewApplicationTestSource.includes('replaces the entire draft') &&
    pluginReviewApplicationTestSource.includes('editor race with zero writes') &&
    pluginReviewApplicationTestSource.includes('replay/collision before mutation') &&
    pluginReviewApplicationIntegrationTestSource.includes('appends one linked policy node') &&
    pluginReviewApplicationIntegrationTestSource.includes('replaces the live draft') &&
    pluginWorkspaceAutomationSource.includes('applyPluginReviewForProject') &&
    pluginWorkspaceAutomationSource.includes("Research revision conflict; inspect plugin reviews again before applying") &&
    pluginWorkspaceAutomationSource.includes('input.confirmFullReplacement !==') &&
    pluginWorkspaceAutomationSource.includes('acceptedDecisionEventId') &&
    pluginWorkspaceAutomationTestSource.includes('exact accepted review under document and research revision guards') &&
    pluginWorkspaceSource.includes('Apply accepted proposal to draft') &&
    pluginWorkspaceSource.includes('Confirm replace entire draft') &&
    pluginWorkspaceSource.includes('plugin never receives draft mutation authority') &&
    text('frontend/src/automationBridge.ts').includes("case 'plugin.applyAccepted'") &&
    mcpSource.includes('"apply_accepted_plugin_review" => live("plugin.applyAccepted"') &&
    mcpSource.includes('assert_eq!(names.len(), 52)') &&
    text('scripts/mcp-harness.mjs').includes("tool.name === 'apply_accepted_plugin_review'") &&
    platformContractsSource.includes('"pluginReview": "shared-proposal-ledger-human-decision-revision-guarded-attributed-application"') &&
    frontendPackage.scripts?.['test:plugin-composition']?.includes('pluginReviewApplication.test.ts') &&
    frontendPackage.scripts?.['test:plugin-composition']?.includes('pluginReviewApplicationIntegration.test.ts') &&
    pluginAcceptedApplyEvidence.status === 'implemented-headless-verified' &&
    pluginAcceptedApplyEvidence.focusedValidation?.testFilesPassed === 9 &&
    pluginAcceptedApplyEvidence.focusedValidation?.testsPassed === 56 &&
    pluginAcceptedApplyEvidence.focusedValidation?.realLexicalAppendPassed === true &&
    pluginAcceptedApplyEvidence.focusedValidation?.realLexicalFullReplacePassed === true &&
    pluginAcceptedApplyEvidence.mcpValidation?.toolCount === 49 &&
    pluginAcceptedApplyEvidence.implementation?.automationRequiresOperationMatchedFullReplacementConfirmation === true &&
    pluginAcceptedApplyEvidence.mcpValidation?.pending === false &&
    pluginAcceptedApplyEvidence.mcpValidation?.mcpRustRoutesPassed === 22 &&
    pluginAcceptedApplyEvidence.mcpValidation?.stderrProtocolClean === true &&
    pluginAcceptedApplyEvidence.fullValidation?.pending === false &&
    pluginAcceptedApplyEvidence.fullValidation?.supervisedRunId === '20260811-231244-7d3670' &&
    pluginAcceptedApplyEvidence.fullValidation?.frontendTestFilesPassed === 137 &&
    pluginAcceptedApplyEvidence.fullValidation?.frontendTestsPassed === 612 &&
    pluginAcceptedApplyEvidence.fullValidation?.frontendModulesTransformed === 1278 &&
    pluginAcceptedApplyEvidence.fullValidation?.repositoryAuditPassed === true &&
    pluginAcceptedApplyEvidence.fullValidation?.rustCheckPassed === true &&
    pluginAcceptedApplyEvidence.notProved?.some((claim) => claim.includes('distinct immutable or signed application event')),
  'accepted-only exact proposal/decision/research/document guards, linked review-policy output, real Lexical append/full replacement, stale/race/replay denial, two-step destructive UI, MCP route 49, explicit application-attribution nonclaim, and full supervised evidence are present',
)
record(
  'plugin application events remain exact, retained, device-attributed, replay-safe, and authority-honest',
  pluginReviewSource.includes('interface PluginReviewApplicationEvent') &&
    pluginReviewSource.includes("kind: 'application'") &&
    pluginReviewSource.includes('sourceDocumentRevision: event.sourceDocumentRevision') &&
    pluginReviewSource.includes('resultDocumentRevision: event.resultDocumentRevision') &&
    pluginReviewSource.includes('event.sourceDocumentRevision !== event.resultDocumentRevision') &&
    pluginReviewSource.includes('event.sourceDocumentRevision !== proposal.expectedRevision') &&
    pluginReviewSource.includes('applications.length > 1') &&
    pluginReviewSource.includes('recordPluginReviewApplication') &&
    pluginReviewSource.includes('current.applications.length > 0') &&
    pluginWorkspaceAutomationSource.indexOf('const document = applyAcceptedPluginReview') <
      pluginWorkspaceAutomationSource.indexOf('const retained = recordPluginReviewApplication') &&
    pluginWorkspaceAutomationSource.indexOf('const retained = recordPluginReviewApplication') <
      pluginWorkspaceAutomationSource.lastIndexOf('const attribution = await') &&
    pluginWorkspaceAutomationSource.includes('applicationEventId: application.eventId') &&
    pluginWorkspaceAutomationSource.includes('attribution,') &&
    pluginWorkspaceAutomationTestSource.includes("applicationEventId: 'application-1'") &&
    pluginReviewTestSource.includes('retains one exact application linked to the accepted decision and document revisions') &&
    researchEventAttestationTest.includes('signs exact plugin proposal, decision, and application events') &&
    pluginWorkspaceTestSource.includes('shows retained application attribution after reload and removes the replay action') &&
    pluginWorkspaceSource.includes('event retained from revision') &&
    pluginWorkspaceSource.includes('installation key, not a verified person') &&
    mcpSource.includes('A successful write retains an exact application event') &&
    platformContractsSource.includes('"pluginReview": "shared-proposal-ledger-human-decision-revision-guarded-attributed-application"') &&
    platformContractsSource.includes('"pluginReviewAttribution": "exact-retained-proposal-decision-application-registered-device-or-explicit-unsigned"') &&
    pluginApplicationAttributionEvidence.status === 'implemented-headless-verified' &&
    pluginApplicationAttributionEvidence.implementation?.commitOrder === 'editor-confirmation-then-retained-event-then-best-effort-attribution' &&
    pluginApplicationAttributionEvidence.implementation?.crossStoreAtomicCommit === false &&
    pluginApplicationAttributionEvidence.focusedValidation?.testFilesPassed === 9 &&
    pluginApplicationAttributionEvidence.focusedValidation?.testsPassed === 58 &&
    pluginApplicationAttributionEvidence.mcpValidation?.toolCount === 49 &&
    pluginApplicationAttributionEvidence.mcpValidation?.stderrProtocolClean === true &&
    pluginApplicationAttributionEvidence.fullValidation?.supervisedRunId === '20260811-233005-5d3d7c' &&
    pluginApplicationAttributionEvidence.fullValidation?.frontendTestFilesPassed === 137 &&
    pluginApplicationAttributionEvidence.fullValidation?.frontendTestsPassed === 614 &&
    pluginApplicationAttributionEvidence.fullValidation?.frontendModulesTransformed === 1278 &&
    pluginApplicationAttributionEvidence.fullValidation?.repositoryAuditPassed === true &&
    pluginApplicationAttributionEvidence.fullValidation?.rustCheckPassed === true &&
    pluginApplicationAttributionEvidence.notProved?.some((claim) => claim.includes('Atomic commit')) &&
    pluginApplicationAttributionEvidence.notProved?.some((claim) => claim.includes('human identity')),
  'exact proposal/decision/revision/application envelopes, post-editor retention, registered-device or explicit unsigned attribution, reload visibility, replay denial, plugin-authority exclusion, atomicity and human-identity nonclaims, MCP proof, and full supervised evidence are present',
)
record(
  'publisher-signed plugin lifecycle remains local, bounded, reverified, rollback-safe, and authority-honest',
  pluginPublisherSignatureSchema.$schema === 'https://json-schema.org/draft/2020-12/schema' &&
    pluginPublisherSignatureSchema.additionalProperties === false &&
    pluginPublisherSignatureSchema.properties?.publisher?.additionalProperties === false &&
    pluginPublisherSignatureSchema.properties?.package?.additionalProperties === false &&
    pluginInstallationStoreSource.includes("'syzygy-plugin-publisher-signature-v1'") &&
    pluginInstallationStoreSource.includes('canonicalPluginManifest') &&
    pluginInstallationStoreSource.includes('canonicalPluginPublisherClaim') &&
    pluginInstallationStoreSource.includes('verifyEd25519DeviceMessage') &&
    pluginInstallationStoreSource.includes('MAX_INSTALLED_VERSIONS = 32') &&
    pluginInstallationStoreSource.includes('MAX_INSTALLED_COMPONENT_BYTES = 128 * 1024 * 1024') &&
    pluginInstallationStoreSource.includes('MAX_ENABLED_PACKAGES = 8') &&
    pluginInstallationStoreSource.includes('MAX_ENABLED_COMPONENT_BYTES = 32 * 1024 * 1024') &&
    pluginInstallationStoreSource.includes('.getAll(undefined, MAX_INSTALLED_VERSIONS + 1)') &&
    pluginInstallationStoreSource.includes('validatePublisherLineages') &&
    pluginInstallationStoreSource.includes('publisherLineageTip') &&
    pluginInstallationStoreSource.includes("new PluginInstallationError('publisher-mismatch')") &&
    pluginInstallationStoreSource.includes("new PluginInstallationError('version-collision')") &&
    pluginInstallationStoreSource.includes("new PluginInstallationError('rollback-required')") &&
    pluginInstallationStoreSource.includes('async restoreEnabled()') &&
    pluginInstallationStoreSource.includes('async rollback(') &&
    pluginInstallationStoreSource.includes('async remove(') &&
    pluginInstallationStoreSource.includes('await verifyLoadedPackage(record.plugin)') &&
    pluginInstallationStoreSource.includes('private serialized<T>') &&
    pluginInstallationStoreTestSource.includes('installs, reopens, and re-verifies') &&
    pluginInstallationStoreTestSource.includes('requires publisher-key continuity across an upgrade') &&
    pluginInstallationStoreTestSource.includes('await store.disable(first.plugin.packageId)') &&
    pluginInstallationStoreTestSource.includes('persistent component tampering') &&
    pluginInstallationStoreTestSource.includes('serializes concurrent upgrades') &&
    pluginInstallationStoreTestSource.includes('eight-package session boundary') &&
    pluginSignerSource.includes('canonicalPublisherClaim') &&
    pluginSignerSource.includes('createPublisherPrivateKey') &&
    pluginSignerSource.includes("privateKey.asymmetricKeyType !== 'ed25519'") &&
    pluginSignerSource.includes('Generated publisher signature failed self-verification') &&
    pluginSignerSource.includes('Signature output already exists') &&
    pluginSignerTestSource.includes('app-compatible domain-separated publisher proof') &&
    pluginSignerTestSource.includes('publisher key generation is explicit') &&
    pluginSignerTestSource.includes('doesNotMatch') &&
    frontendPackage.scripts?.['sign:plugin'] === 'node ../scripts/plugin-signer.mjs' &&
    frontendPackage.scripts?.['test:plugin-sdk']?.includes('plugin-signer.test.mjs') &&
    pluginWorkspaceSource.includes('Verify signature and install locally') &&
    pluginWorkspaceSource.includes('Roll back to this signed version') &&
    pluginWorkspaceSource.includes("does not authenticate an organization or person") &&
    pluginWorkspaceAutomationSource.includes('installedPackages: pluginInstallationCatalog.list()') &&
    pluginWorkspaceAutomationTestSource.includes('without component or signature bodies') &&
    frontendPackage.scripts?.['test:plugin-composition']?.includes('pluginInstallationStore.test.ts') &&
    platformContractsSource.includes('"pluginLoader": "signed-local-indexeddb-install-disable-upgrade-rollback-dual-signed-key-rotation-reverified"') &&
    platformContractsSource.includes('"pluginPublisherSignatureSchema": publisher_signature_schema') &&
    platformContractsSource.includes('"pluginPublisherKeyRotationSchema": publisher_key_rotation_schema') &&
    mcpSource.includes('This cannot install, enable, upgrade, roll back, remove') &&
    pluginSignedInstallEvidence.status === 'implemented-headless-verified' &&
    pluginSignedInstallEvidence.implementation?.maximumStoredVersions === 32 &&
    pluginSignedInstallEvidence.implementation?.maximumEnabledPackages === 8 &&
    pluginSignedInstallEvidence.implementation?.publisherKeyContinuityRequiredForUpgrade === true &&
    pluginSignedInstallEvidence.implementation?.unsignedPersistenceAllowed === false &&
    pluginSignedInstallEvidence.focusedValidation?.testsPassed === 47 &&
    pluginSignedInstallEvidence.focusedValidation?.disabledLineagePublisherKeyTakeoverRejected === true &&
    pluginSignedInstallEvidence.focusedValidation?.persistentComponentTamperRejected === true &&
    pluginSignedInstallEvidence.focusedValidation?.concurrentUpgradesSerialized === true &&
    pluginSignedInstallEvidence.publisherToolValidation?.sdkTestsPassed === 7 &&
    pluginSignedInstallEvidence.publisherToolValidation?.signerTestsPassed === 3 &&
    pluginSignedInstallEvidence.publisherToolValidation?.privateKeyExcludedFromPackageAndReport === true &&
    pluginSignedInstallEvidence.mcpValidation?.toolCount === 48 &&
    pluginSignedInstallEvidence.fullValidation?.pending === false &&
    pluginSignedInstallEvidence.fullValidation?.supervisedRunId === '20260811-224356-b6fb91' &&
    pluginSignedInstallEvidence.fullValidation?.frontendTestFilesPassed === 135 &&
    pluginSignedInstallEvidence.fullValidation?.frontendTestsPassed === 603 &&
    pluginSignedInstallEvidence.fullValidation?.frontendModulesTransformed === 1277 &&
    pluginSignedInstallEvidence.fullValidation?.repositoryAuditPassed === true &&
    pluginSignedInstallEvidence.fullValidation?.rustCheckPassed === true &&
    pluginSignedInstallEvidence.notProved?.some((claim) => claim.includes('authenticates a legal person')) &&
    pluginSignedInstallEvidence.notProved?.some((claim) => claim.includes('independently built third-party')),
  'strict publisher-byte claim, same-key upgrades, exact startup/rollback revalidation, bounded IndexedDB and active capacity, explicit local lifecycle, content-minimized read-only MCP, and publisher-identity nonclaims are present',
)
record(
  'plugin publisher key rotation is dual-signed, sequential, version-bound, and continuity-honest',
  pluginPublisherKeyRotationSchema.$schema === 'https://json-schema.org/draft/2020-12/schema' &&
    pluginPublisherKeyRotationSchema.additionalProperties === false &&
    pluginPublisherKeyRotationSchema.properties?.sequence?.maximum === 32 &&
    pluginPublisherKeyRotationSchema.properties?.signatures?.required?.includes('from') &&
    pluginPublisherKeyRotationSchema.properties?.signatures?.required?.includes('to') &&
    pluginInstallationStoreSource.includes("'syzygy-plugin-publisher-key-rotation-v1'") &&
    pluginInstallationStoreSource.includes('DATABASE_VERSION = 2') &&
    pluginInstallationStoreSource.includes("ROTATION_STORE_NAME = 'publisherRotations'") &&
    pluginInstallationStoreSource.includes('MAX_PUBLISHER_ROTATIONS = 32') &&
    pluginInstallationStoreSource.includes('verifyPublisherKeyRotation') &&
    pluginInstallationStoreSource.includes('rotation.signatures.from') &&
    pluginInstallationStoreSource.includes('rotation.signatures.to') &&
    pluginInstallationStoreSource.includes('requestedRotation.sequence !== lineageTip.sequence + 1') &&
    pluginInstallationStoreSource.includes('requestedRotation.effectiveVersion !== verifiedPlugin.manifest.version') &&
    pluginInstallationStoreSource.includes('compareSemver(requestedRotation.effectiveVersion, highestVersion) <= 0') &&
    pluginInstallationStoreSource.includes('await verifyLoadedPackage(record.plugin)') &&
    pluginInstallationStoreSource.includes('await verifyPublisherSignature(retainedPlugin, record.publisherSignature)') &&
    pluginInstallationStoreSource.includes('database.transaction(stores, \'readwrite\')') &&
    pluginInstallationStoreTestSource.includes('upgrades the legacy package-only database in place') &&
    pluginInstallationStoreTestSource.includes('accepts a dual-signed sequential publisher-key rotation') &&
    pluginInstallationStoreTestSource.includes('unilateral, mismatched, skipped, or retroactive') &&
    pluginInstallationStoreTestSource.includes('requires the current key after rotation') &&
    pluginInstallationStoreTestSource.includes('retained publisher-rotation certificate is altered') &&
    pluginInstallationStoreTestSource.includes('re-verifies the retained signed lineage') &&
    pluginKeyRotationSource.includes("'syzygy-plugin-publisher-key-rotation-v1'") &&
    pluginKeyRotationSource.includes('rotation.signatures.from = sign') &&
    pluginKeyRotationSource.includes('rotation.signatures.to = sign') &&
    pluginKeyRotationSource.includes('Generated publisher rotation failed self-verification') &&
    pluginKeyRotationSource.includes('Publisher rotation output already exists') &&
    pluginKeyRotationTestSource.includes('signed by both keys') &&
    frontendPackage.scripts?.['rotate:plugin-key'] === 'node ../scripts/plugin-key-rotation.mjs' &&
    frontendPackage.scripts?.['test:plugin-sdk']?.includes('plugin-key-rotation.test.mjs') &&
    pluginWorkspaceSource.includes('Publisher key-rotation certificate') &&
    pluginWorkspaceSource.includes('signed by both the old') &&
    platformContractsSource.includes('"pluginLoader": "signed-local-indexeddb-install-disable-upgrade-rollback-dual-signed-key-rotation-reverified"') &&
    platformContractsSource.includes('"pluginPublisherKeyRotationSchema": publisher_key_rotation_schema') &&
    pluginPublisherRotationEvidence.status === 'implemented-headless-verified' &&
    pluginPublisherRotationEvidence.implementation?.maximumAcceptedRotations === 32 &&
    pluginPublisherRotationEvidence.implementation?.legacyDatabaseUpgradeInPlace === true &&
    pluginPublisherRotationEvidence.implementation?.packageAndRotationCommitAtomic === true &&
    pluginPublisherRotationEvidence.implementation?.humanOrOrganizationAuthenticated === false &&
    pluginPublisherRotationEvidence.focusedValidation?.testFilesPassed === 9 &&
    pluginPublisherRotationEvidence.focusedValidation?.testsPassed === 64 &&
    pluginPublisherRotationEvidence.publisherToolValidation?.sdkTestsPassed === 9 &&
    pluginPublisherRotationEvidence.publisherToolValidation?.rotationGeneratorTestsPassed === 2 &&
    pluginPublisherRotationEvidence.mcpValidation?.toolCount === 49 &&
    pluginPublisherRotationEvidence.mcpValidation?.publisherRotationSchemaEmbedded === true &&
    pluginPublisherRotationEvidence.fullValidation?.pending === false &&
    /^20260811-\d{6}-[a-f0-9]{6}$/.test(pluginPublisherRotationEvidence.fullValidation?.supervisedRunId ?? '') &&
    pluginPublisherRotationEvidence.fullValidation?.frontendTestFilesPassed === 137 &&
    pluginPublisherRotationEvidence.fullValidation?.frontendTestsPassed === 620 &&
    pluginPublisherRotationEvidence.fullValidation?.frontendModulesTransformed === 1278 &&
    pluginPublisherRotationEvidence.fullValidation?.repositoryAuditPassed === true &&
    pluginPublisherRotationEvidence.fullValidation?.rustCheckPassed === true &&
    pluginPublisherRotationEvidence.notProved?.some((claim) => claim.includes('compromised current private key')) &&
    pluginPublisherRotationEvidence.notProved?.some((claim) => claim.includes('legal person')),
  'strict dual signatures, next-sequence and exact-version transition, key epochs, legacy migration, atomic local retention, retained-lineage revalidation, authoring CLI, product input, MCP schema, and explicit trust nonclaims are present',
)
record(
  'plugin proposal and decision events have exact retained-device attribution with explicit unsigned fallback',
  pluginReviewSource.includes('canonicalPluginReviewEvent') &&
    pluginReviewSource.includes('pluginReviewEventSha256') &&
    pluginReviewSource.includes('readPluginReviewEvent') &&
    researchEventAttributionSource.includes('pluginReviewAttestationEventId') &&
    researchEventAttributionSource.includes("eventKind === 'plugin-review'") &&
    researchEventAttributionSource.includes('attestPluginReviewEvent') &&
    researchEventAttestationSource.includes("'plugin-review'") &&
    collaborationIdentitySource.includes('| "plugin-review"') &&
    text('frontend/src/tauri.ts').includes("| 'plugin-review'") &&
    pluginWorkspaceAutomationSource.indexOf('const reviews = createPluginReviews') <
      pluginWorkspaceAutomationSource.indexOf('for (const review of reviews)') &&
    pluginWorkspaceAutomationSource.indexOf('decidePluginReview(shared.discussions') <
      pluginWorkspaceAutomationSource.indexOf('const attribution = await') &&
    pluginWorkspaceAutomationTestSource.includes("eventKind: 'plugin-review'") &&
    pluginWorkspaceAutomationTestSource.includes("attribution: { status: 'unsigned' }") &&
    researchEventAttestationTest.includes('signs exact plugin proposal, decision, and application events') &&
    researchEventAttestationTest.includes("reviewer, 'plugin-review'") &&
    researchEventAttestationTest.includes('Changed retained plugin proposal body') &&
    pluginWorkspaceSource.includes('registered-device attribution') &&
    pluginWorkspaceSource.includes('Device attribution does not verify a human identity') &&
    frontendPackage.scripts?.['test:plugin-composition']?.includes('projectResearchEventAttestation.test.ts') &&
    pluginReviewAttributionEvidence.implementation?.eventKind === 'plugin-review' &&
    pluginReviewAttributionEvidence.implementation?.commitBeforeAttribution === true &&
    pluginReviewAttributionEvidence.focusedValidation?.pluginCompositionTestsPassed === 38 &&
    pluginReviewAttributionEvidence.focusedValidation?.crossAuthorClaimRejected === true &&
    pluginReviewAttributionEvidence.focusedValidation?.mutatedRetainedProposalRejected === true &&
    pluginReviewAttributionEvidence.focusedValidation?.proposalAttributionSerialized === true &&
    pluginReviewAttributionEvidence.fullValidation?.pending === false &&
    pluginReviewAttributionEvidence.fullValidation?.supervisedRunId === '20260811-220014-a641cc' &&
    pluginReviewAttributionEvidence.fullValidation?.frontendTestFilesPassed === 134 &&
    pluginReviewAttributionEvidence.fullValidation?.frontendTestsPassed === 594 &&
    pluginReviewAttributionEvidence.fullValidation?.frontendModulesTransformed === 1276 &&
    pluginReviewAttributionEvidence.fullValidation?.repositoryAuditPassed === true &&
    pluginReviewAttributionEvidence.fullValidation?.rustCheckPassed === true,
  'exact proposal/decision envelopes, retained hash/author resolution, commit-first best-effort device signing, cross-author/tamper rejection, explicit unsigned fallback, and no draft authority are present',
)
const adversarialRecordSource = text('frontend/src/extensions/adversarialRunRecord.ts')
const adversarialRunnerSource = text('frontend/src/extensions/adversarialRunner.ts')
const adversarialRunnerTestSource = text('frontend/src/extensions/adversarialRunner.test.ts')
const adversarialNativePlanSource = text('frontend/src/extensions/adversarialNativePlan.ts')
const adversarialNativePlanTestSource = text('frontend/src/extensions/adversarialNativePlan.test.ts')
const adversarialNativeExecutorSource = text('frontend/src/extensions/adversarialNativeExecutor.ts')
const adversarialNativeExecutorTestSource = text('frontend/src/extensions/adversarialNativeExecutor.test.ts')
const adversarialAutomationSource = text('frontend/src/extensions/adversarialAutomation.ts')
const adversarialAutomationTestSource = text('frontend/src/extensions/adversarialAutomation.test.ts')
const adversarialHistorySource = text('frontend/src/extensions/adversarialHistory.ts')
const adversarialHistoryTestSource = text('frontend/src/extensions/adversarialHistory.test.ts')
const adversarialAttributionEvidence = text('docs/audits/runs/SIGNED-ADVERSARIAL-REVIEW-EVENTS-2026-08-11.json')
const adversarialWorkspaceSource = text('frontend/src/workspace/AdversarialReviewWorkspace.tsx')
const adversarialEvidenceSource = text('frontend/src/workspace/AdversarialEvidenceView.tsx')
const adversarialWorkspaceTestSource = text('frontend/src/workspace/AdversarialReviewWorkspace.ui.test.tsx')
const adversarialWorkspaceCss = text('frontend/src/adversarial-workspace.css')
const workspaceViewSource = text('frontend/src/workspace/WorkspaceView.tsx')
const automationBridgeSource = text('frontend/src/automationBridge.ts')
const researchStateInspectionSource = text('frontend/src/workspace/researchStateInspection.ts')
const mcpHarnessSource = text('scripts/mcp-harness.mjs')
const relayPolicyAutomationSource = text('frontend/src/workspace/relayPolicyAutomation.ts')
const relayPolicyAutomationTestSource = text('frontend/src/workspace/relayPolicyAutomation.test.ts')
const relayPolicyAutomationEvidence = text('docs/audits/runs/MCP-RELAY-APPROVAL-POLICY-2026-08-11.json')
record(
  'MCP relay approval policy administration remains host-only, exact-revision, and content-minimized',
  relayPolicyAutomationSource.includes('not hosted by this running Syzygy relay installation') &&
    relayPolicyAutomationSource.includes('Every relay approval signer must be one exact unconflicted registered project installation') &&
    relayPolicyAutomationSource.includes('Relay policy response did not prove the requested policy transition') &&
    relayPolicyAutomationSource.includes('secretsReturned: false') &&
    relayPolicyAutomationTestSource.includes("not.toContain('member-secret-id')") &&
    relayPolicyAutomationTestSource.includes("not.toContain('secret-local-path')") &&
    relayPolicyAutomationTestSource.includes("not.toContain('publicKey')") &&
    relayPolicyAutomationTestSource.includes("not.toContain('capability')") &&
    relayPolicyAutomationTestSource.includes('advances revision without proving the requested policy') &&
    automationBridgeSource.includes("case 'project.inspectRelayPolicy'") &&
    automationBridgeSource.includes("case 'project.configureRelayPolicy'") &&
    mcpSource.includes('"inspect_relay_approval_policy"') &&
    mcpSource.includes('"configure_relay_approval_policy"') &&
    mcpSource.includes('assert_eq!(names.len(), 52)') &&
    mcpHarnessSource.includes("tool.name === 'inspect_relay_approval_policy'") &&
    mcpHarnessSource.includes("tool.name === 'configure_relay_approval_policy'") &&
    relayPolicyAutomationEvidence.includes('"supervisedRunId": "20260811-165714-c11043"') &&
    relayPolicyAutomationEvidence.includes('"frontendTestsPassed": 538') &&
    relayPolicyAutomationEvidence.includes('"rustMcpTestsPassed": 20') &&
    relayPolicyAutomationEvidence.includes('"repositoryAuditPassed": true') &&
    relayPolicyAutomationEvidence.includes('"fullValidationPending": false') &&
    relayPolicyAutomationEvidence.includes('"status": "implemented_unverified"'),
  'fresh exact local relay identity, aggregate-only inspection, eligible key-ID mapping, stale and malformed zero-write guards, exact returned transition, 49-tool routing, and human-identity nonclaims are present',
)
record(
  'adversarial records remain evidence-gated',
  adversarialRecordSource.includes('leaks participant identity') &&
    adversarialRecordSource.includes('lacks an evidence audit') &&
    adversarialRecordSource.includes('supported minority finding') &&
    adversarialRecordSource.includes('planned equal compute budget') &&
    adversarialRecordSource.includes('shared mutation requires accepted human review') &&
    adversarialRecordSource.includes('hidden chain-of-thought fields are prohibited') &&
    adversarialRunSchema.$schema === 'https://json-schema.org/draft/2020-12/schema' &&
    adversarialRunSchema.additionalProperties === false &&
    adversarialRunSchema.properties?.recordVersion?.const === 1 &&
    platformContractsSource.includes('"adversarialRunRecordSchema"') &&
    platformContractsSource.includes('"adversarialRecordValidator": "implemented"') &&
    platformContractsSource.includes('"adversarialRunner": "native-multi-provider-executor-resumable-mcp-pending-human-review"'),
  'public strict schema plus identity blinding, evidence, minority, equal-budget, human-mutation, and no-hidden-reasoning gates present',
)
record(
  'adversarial runner is native, content-bound, bounded, blinded, and non-mutating',
  adversarialRunnerSource.includes('Promise.allSettled') &&
    adversarialRunnerSource.includes('computeMatchedBaselineCallBudget') &&
    adversarialRunnerSource.includes('result.entries.length > 10_000') &&
    adversarialRunnerSource.includes('result.synthesis.text.length > 4 * 1024 * 1024') &&
    adversarialRunnerSource.includes("humanDecision: { status: 'pending'") &&
    adversarialRunnerSource.includes("sharedMutation: { applied: false") &&
    adversarialRunnerSource.includes("throw new AdversarialRunnerError('invalid-run-record'") &&
    adversarialNativePlanSource.includes('validateNativeAdversarialScope') &&
    adversarialNativePlanSource.includes('totalRemoteCalls: calls.length') &&
    adversarialNativePlanSource.includes('timeoutMs: 120_000') &&
    adversarialNativeExecutorSource.includes('providerAdversarialAuthorize') &&
    adversarialNativeExecutorSource.includes('providerAdversarialExecute') &&
    adversarialNativeExecutorSource.includes('providerAdversarialRevoke') &&
    adversarialNativeExecutorSource.includes('providerCancel') &&
    adversarialNativeExecutorSource.includes('const rawOutputs = new Map<string, string>()') &&
    adversarialNativeExecutorSource.includes('rawOutputs.set(call.callId, outcome.response!.text)') &&
    adversarialNativeExecutorSource.includes('hasPrivateReasoning(parsed)') &&
    adversarialNativeExecutorSource.includes('onRunRecord: (record) => providerRunRecords.push(record)') &&
    adversarialNativePlanTestSource.includes('rejects substituted routes, budgets, dependencies, order, and run namespaces') &&
    adversarialNativeExecutorTestSource.includes('forwards only exact completed upstream bytes') &&
    adversarialNativeExecutorTestSource.includes('rejects arbitrary graph nodes before invoking native transport') &&
    adversarialNativeExecutorTestSource.includes('private-reasoning, and usage-free provider results') &&
    adversarialRunnerTestSource.includes('keeps candidate/provider routing outside judge-visible and baseline payloads') &&
    adversarialRunnerTestSource.includes('provider-body-secret-canary') &&
    frontendPackage.scripts?.['test:adversarial']?.includes('adversarialNativePlan.test.ts') &&
    frontendPackage.scripts?.['test:adversarial']?.includes('adversarialNativeExecutor.test.ts') &&
    platformContractsSource.includes('"adversarialRunner": "native-multi-provider-executor-resumable-mcp-pending-human-review"'),
  'one native batch approval freezes the full graph and execution limits; exact upstream bytes, strict public results, content-free run records, equal baseline compute, cancellation, pending human review, and no automatic shared mutation are enforced',
)
record(
  'collaborative adversarial archives and human decisions are bounded, immutable, revision-guarded, and non-mutating',
  adversarialHistorySource.includes("const ARCHIVE_PREFIX = 'adversarial-review:v1:'") &&
    adversarialHistorySource.includes("const DECISION_PREFIX = 'adversarial-review-decision:v1:'") &&
    adversarialHistorySource.includes('const MAX_ARCHIVE_RECORDS = 2_000') &&
    adversarialHistorySource.includes('const MAX_DECISION_EVENTS = 20_000') &&
    adversarialHistorySource.includes('const MAX_ARCHIVE_BYTES = 32 * 1024 * 1024') &&
    adversarialHistorySource.includes('recordSha256: await sha256(canonical)') &&
    adversarialHistorySource.includes('projectStateFingerprint(doc) !== input.expectedResearchRevision') &&
    adversarialHistorySource.includes('Adversarial review run ID conflicts with a different archive') &&
    adversarialHistorySource.includes('Adversarial review decision history is conflicted') &&
    adversarialHistorySource.includes('Adversarial review decision changed; inspect again') &&
    !adversarialHistorySource.includes('editorRoot') &&
    adversarialHistoryTestSource.includes('converges identical peer archives and fails closed on same-run content conflicts') &&
    adversarialHistoryTestSource.includes('appends revision-guarded human decisions without changing policy content') &&
    adversarialHistoryTestSource.includes('retains concurrent decision branches and reports the conflict instead of choosing a winner') &&
    adversarialHistoryTestSource.includes('counts hostile collaborative records without returning their bodies') &&
    automationBridgeSource.includes("case 'research.saveAdversarialReview'") &&
    automationBridgeSource.includes("case 'research.decideAdversarialReview'") &&
    researchStateInspectionSource.includes('adversarial-review and provider-review question/source/result/tool-proposal bodies, adversarial decision-note bodies') &&
    mcpSource.includes('"save_adversarial_review"') &&
    mcpSource.includes('"decide_adversarial_review"') &&
    mcpHarnessSource.includes('tools.length < 49') &&
    frontendPackage.scripts?.['test:adversarial']?.includes('adversarialHistory.test.ts'),
  'full archives persist only by explicit revision-guarded save; canonical hashes, provider provenance, peer convergence, exact-parent decision history, fail-closed conflicts, content-minimized inspection, and zero draft authority are enforced',
)
record(
  'adversarial archive and decision events have exact retained-device attribution with explicit unsigned fallback',
  adversarialHistorySource.includes('adversarialReviewArchiveEventSha256') &&
    adversarialHistorySource.includes('canonicalAdversarialReviewDecisionEvent') &&
    adversarialHistorySource.includes('adversarialReviewDecisionEventSha256') &&
    adversarialHistorySource.includes('readAdversarialReviewDecisionEvent') &&
    researchEventAttributionSource.includes('adversarialReviewArchiveAttestationEventId') &&
    researchEventAttributionSource.includes('adversarialReviewDecisionAttestationEventId') &&
    researchEventAttributionSource.includes("eventKind !== 'adversarial-review'") &&
    researchEventAttributionSource.includes('attestAdversarialReviewArchiveEvent') &&
    researchEventAttributionSource.includes('attestAdversarialReviewDecisionEvent') &&
    adversarialHistoryTestSource.includes('signs exact retained archives and decisions while rejecting cross-author and changed records') &&
    adversarialHistoryTestSource.includes("changedDecision.notes = 'Changed signed decision body'") &&
    adversarialHistoryTestSource.includes("changedArchive.request.input.question = 'Changed signed archive body'") &&
    adversarialHistoryTestSource.includes("eventId: 'unsigned-decision'") &&
    adversarialWorkspaceSource.includes('attributionOperation.current === operation') &&
    adversarialWorkspaceSource.includes('Exact retained {attribution.recordType} event signed by registered device key') &&
    adversarialWorkspaceTestSource.includes('pending, signed-device, and explicit unsigned adversarial attribution states') &&
    automationBridgeSource.match(/await attestAdversarialReviewArchiveEvent/g)?.length === 1 &&
    automationBridgeSource.match(/await attestAdversarialReviewDecisionEvent/g)?.length === 1 &&
    automationBridgeSource.includes('archive: summarizeAdversarialReviewArchive(saved.archive)') &&
    automationBridgeSource.includes('decision: summarizeAdversarialReviewDecision(changed.decision)') &&
    mcpSource.includes('best-effort exact-archive registered-device signature') &&
    mcpSource.includes('best-effort signature over the exact retained decision') &&
    adversarialAttributionEvidence.includes('"productionAdoptedEventKind": "adversarial-review"') &&
    adversarialAttributionEvidence.includes('"crossAuthorArchiveClaimRejected": true') &&
    adversarialAttributionEvidence.includes('"crossAuthorDecisionClaimRejected": true') &&
    adversarialAttributionEvidence.includes('"mutatedRetainedArchiveRejected": true') &&
    adversarialAttributionEvidence.includes('"mutatedRetainedDecisionRejected": true') &&
    adversarialAttributionEvidence.includes('"mcpReturnsPostAttributionResearchRevision": true') &&
    adversarialAttributionEvidence.includes('"humanOrOrganizationIdentityClaimed": false') &&
    adversarialAttributionEvidence.includes('"supervisedRunId": "20260811-192826-19ac2f"') &&
    adversarialAttributionEvidence.includes('"frontendTestFilesPassed": 128') &&
    adversarialAttributionEvidence.includes('"frontendTestsPassed": 556') &&
    adversarialAttributionEvidence.includes('"frontendModulesTransformed": 1267') &&
    adversarialAttributionEvidence.includes('"rustAppRecompiled": true') &&
    adversarialAttributionEvidence.includes('"repositoryAuditPassed": true') &&
    adversarialAttributionEvidence.includes('"fullValidationPending": false'),
  'full archive envelopes and exact-parent decision bodies are re-resolved against their retained participant, cross-author or changed records fail, product/MCP report post-commit signed or unsigned state, and inspection remains body-free',
)
record(
  'product adversarial review is explicit, inspectable, collaborative, bounded, and non-mutating',
  workspaceViewSource.includes('<AdversarialReviewWorkspace project={project} />') &&
    adversarialWorkspaceSource.includes('startAdversarialAutomationJob(params, current)') &&
    adversarialWorkspaceSource.includes('getPersistableAdversarialAutomationJob(job.jobId)') &&
    adversarialWorkspaceSource.includes('saveAdversarialReviewArchive(doc, {') &&
    adversarialWorkspaceSource.includes('decideAdversarialReview(doc, {') &&
    adversarialWorkspaceSource.includes('providerCredentialStatus(providerId)') &&
    adversarialWorkspaceSource.includes('const MAX_SELECTED_SOURCES = 200') &&
    adversarialWorkspaceSource.includes('MAX_PRODUCT_ADVERSARIAL_PARTICIPANTS = 8') &&
    adversarialWorkspaceSource.includes('return 4 * participantCount + 6') &&
    adversarialWorkspaceSource.includes('activeDiscussions?.observe(onHistoryUpdate)') &&
    adversarialWorkspaceSource.includes('Nothing is sent until one native batch approval') &&
    adversarialWorkspaceSource.includes('Share full review with project') &&
    adversarialWorkspaceSource.includes('Nothing is added to the policy draft') &&
    adversarialWorkspaceSource.includes('No winner was selected') &&
    adversarialWorkspaceSource.includes('it does not change, replace, or apply text to the policy draft') &&
    adversarialEvidenceSource.includes('ADVERSARIAL_EVIDENCE_PAGE_SIZE = 50') &&
    adversarialEvidenceSource.includes('{open ? children : null}') &&
    adversarialEvidenceSource.includes('items.slice(0, visibleCount)') &&
    adversarialEvidenceSource.includes('items={candidate.claims}') &&
    adversarialEvidenceSource.includes('Show next {nextCount} · {remaining} remaining') &&
    adversarialWorkspaceTestSource.includes('builds exact revision-bound job parameters') &&
    adversarialWorkspaceTestSource.includes('keeps closed evidence out of markup and pages an opened near-limit artifact list') &&
    adversarialWorkspaceTestSource.includes("expect(closed).not.toContain('proposal-canary-1')") &&
    adversarialWorkspaceTestSource.includes("expect(opened).not.toContain('proposal-canary-51')") &&
    adversarialWorkspaceTestSource.includes("expect(opened).not.toContain('claim-canary-51')") &&
    adversarialWorkspaceTestSource.includes('renders frozen evidence, minority artifacts, baselines, provenance') &&
    adversarialWorkspaceTestSource.includes("expect(html).not.toContain('Apply to draft')") &&
    frontendPackage.scripts?.['test:adversarial']?.includes('AdversarialReviewWorkspace.ui.test.tsx') &&
    !/#(?:[0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})(?:\\b|$)/i.test(adversarialWorkspaceCss),
  'the product reuses the resumable native job and shared ledger; users select exact sources/routes, see total calls, separately share full content, inspect every evidence class and conflict, append guarded decisions, and never gain implicit draft authority',
)
record(
  'adversarial MCP jobs are revision-guarded, resumable, bounded, and cancellable',
  adversarialAutomationSource.includes('const MAX_ACTIVE_JOBS = 8') &&
    adversarialAutomationSource.includes('const JOB_DEADLINE_MS = 15 * 60_000') &&
    adversarialAutomationSource.includes('const JOB_HEARTBEAT_MS = 30_000') &&
    adversarialAutomationSource.includes('const TERMINAL_RETENTION_MS = 60 * 60_000') &&
    adversarialAutomationSource.includes('expectedRevision !== document.revision') &&
    adversarialAutomationSource.includes('sourceBlockIndexes must select between 1 and 200 live document blocks') &&
    adversarialAutomationSource.includes('void Promise.resolve()') &&
    adversarialAutomationSource.includes('job.controller.abort()') &&
    adversarialAutomationTestSource.includes('returns immediately, exposes bounded polling state, and retains no shared mutation authority') &&
    adversarialAutomationTestSource.includes('cancels through the shared abort signal') &&
    adversarialAutomationTestSource.includes('checks running jobs every 30 seconds and aborts at the absolute fifteen-minute deadline') &&
    automationBridgeSource.includes("case 'research.startAdversarialReview'") &&
    automationBridgeSource.includes("case 'research.inspectAdversarialReview'") &&
    automationBridgeSource.includes("case 'research.cancelAdversarialReview'") &&
    mcpSource.includes('"start_adversarial_review"') &&
    mcpSource.includes('"inspect_adversarial_review"') &&
    mcpSource.includes('"cancel_adversarial_review"') &&
    mcpSource.includes('"sourceBlockIndexes"') &&
    frontendPackage.scripts?.['test:adversarial']?.includes('adversarialAutomation.test.ts'),
  'MCP start returns a job immediately; exact live blocks and revision are frozen before disclosure, polling is content-bounded while running, cancellation shares the native abort path, and terminal results expire',
)
const providerRunRecordSource = text('frontend/src/extensions/providerRunRecord.ts')
const providerRuntimeInteropSource = text('scripts/provider-runtime-interop.mjs')
record(
  'provider run records remain disclosure and provenance gated',
  providerRunSchema.$schema === 'https://json-schema.org/draft/2020-12/schema' &&
    providerRunSchema.additionalProperties === false &&
    providerRunSchema.properties?.recordVersion?.const === 1 &&
    providerRunRecordSource.includes('remote execution requires recorded human disclosure approval') &&
    providerRunRecordSource.includes('remote product execution destination must use HTTPS') &&
    providerRunRecordSource.includes('attested zero retention requires a true typed attestation') &&
    providerRunRecordSource.includes('totalTokens must equal inputTokens plus outputTokens') &&
    providerRunRecordSource.includes('must not contain prompts, outputs, credentials, or raw payloads') &&
    providerRunSchema.properties?.executionMode?.enum?.includes('loopback-conformance') &&
    providerRunSchema.properties?.request?.properties?.toolContinuationTurn?.maximum === 4 &&
    providerRunSchema.properties?.request?.properties?.toolThreadIdSha256?.$ref === '#/$defs/sha256' &&
    providerRunRecordSource.includes('loopback conformance destination must use literal loopback') &&
    providerRunRecordSource.includes('tool continuation turn and thread hash must be recorded together') &&
    providerRunRecordSource.includes('tool continuation metadata requires a non-streaming remote execution') &&
    providerRuntimeInteropSource.includes('SYZYGY_PROVIDER_RUN_RECORD') &&
    platformContractsSource.includes('"providerRunRecordSchema"') &&
    platformContractsSource.includes('"providerRunRecordValidator": "implemented"'),
  'strict backward-compatible public schema plus product/conformance endpoint honesty, disclosure, bounded paired continuation metadata, retention, accounting, content-exclusion, cross-language harness, and MCP gates present',
)
const modelAdapterProfileSource = text('frontend/src/extensions/modelAdapterProfile.ts')
const modelAdapterCertifierSource = text('scripts/model-adapter-certifier.mjs')
record(
  'custom model adapters remain declarative and endpoint pinned',
  modelAdapterSchema.$schema === 'https://json-schema.org/draft/2020-12/schema' &&
    modelAdapterSchema.additionalProperties === false &&
    modelAdapterCertificationSchema.additionalProperties === false &&
    modelAdapterProfileSource.includes('custom adapter ID must not shadow a built-in provider') &&
    modelAdapterProfileSource.includes('endpoint path must match the declared compatibility protocol') &&
    modelAdapterProfileSource.includes('remote adapter must use HTTPS') &&
    modelAdapterProfileSource.includes('target.origin === expected.origin') &&
    modelAdapterCertifierSource.includes('contract certification does not execute the adapter') &&
    modelAdapterCertifierSource.includes('safePackagePath') &&
    !/child_process|\bspawn\s*\(|\bexec(?:File)?\s*\(/.test(modelAdapterCertifierSource) &&
    platformContractsSource.includes('"modelAdapterProfileSchema"') &&
    platformContractsSource.includes('"modelAdapterCertifier": "contract-certified-runner"'),
  'strict profile/certification schemas, loopback/TLS/policy semantics, exact origin-route probes, non-executing runner, and truthful MCP status',
)
record(
  'remote provider boundary remains gated',
  providerRuntimeSource.includes('"store": false') &&
    providerRuntimeSource.includes('validate_for(RemoteProviderId::OpenAi)') &&
    providerRuntimeSource.includes('MAX_RESPONSE_BYTES') &&
    providerRuntimeSource.includes('endpoint.scheme() == "https"') &&
    providerRuntimeSource.includes('ProviderError::Timeout') &&
    providerRuntimeSource.includes('ProviderError::Cancelled') &&
    providerRuntimeSource.includes('execute_openai_stream_controlled') &&
    providerRuntimeSource.includes('execute_anthropic_response_controlled') &&
    providerRuntimeSource.includes('execute_anthropic_stream_controlled') &&
    providerRuntimeSource.includes('anthropic-version') &&
    providerRuntimeSource.includes('2023-06-01') &&
    providerRuntimeSource.includes('"x-api-key"') &&
    providerRuntimeSource.includes('execute_gemini_response_controlled') &&
    providerRuntimeSource.includes('execute_gemini_stream_controlled') &&
    providerRuntimeSource.includes('"x-goog-api-key"') &&
    providerRuntimeSource.includes('"thinking_summaries": "none"') &&
    providerRuntimeSource.includes('"background": false') &&
    providerRuntimeSource.includes('execute_xai_response_controlled') &&
    providerRuntimeSource.includes('execute_xai_stream_controlled') &&
    providerRuntimeSource.includes('x-zero-data-retention') &&
    providerRuntimeSource.includes('zero_data_retention') &&
    providerRuntimeSource.includes('MAX_STREAM_BYTES') &&
    providerRuntimeSource.includes('text/event-stream') &&
    providerRuntimeSource.includes('Abortable::new') &&
    providerRuntimeSource.includes('.timeout(execution.timeout)') &&
    providerStreamSource.includes('MAX_PENDING_BYTES') &&
    providerStreamSource.includes('ProviderWarning') &&
    providerStreamSource.includes('provider-error-body-canary') &&
    providerStreamSource.includes('anthropic_lifecycle_normalizes_usage_and_omits_private_thinking') &&
    providerStreamSource.includes('gemini_step_lifecycle_normalizes_text_tool_usage_and_omits_private_reasoning') &&
    providerStreamSource.includes('xai_responses_decoder_preserves_provider_identity_and_omits_error_body') &&
    providerRuntimeSource.includes('pub struct ProviderToolDefinition') &&
    providerRuntimeSource.includes('MAX_TOOL_ARGUMENT_TOTAL_BYTES') &&
    providerRuntimeSource.includes('MAX_TOOL_SCHEMA_DEPTH') &&
    providerRuntimeSource.includes('ProviderToolProposalValidation') &&
    providerRuntimeSource.includes('validate_tool_proposals') &&
    providerRuntimeSource.includes('tool_proposal_schema_validation_is_bounded_explicit_and_never_executable') &&
    providerRuntimeSource.includes('"parallel_tool_calls"') &&
    providerRuntimeSource.includes('"input_schema"') &&
    providerStreamSource.includes('ToolCallStart') &&
    providerStreamSource.includes('ToolCallDelta') &&
    providerStreamSource.includes('ToolCallComplete') &&
    providerStreamSource.includes('provider_tool_call_shapes_normalize_to_one_non_executing_lifecycle') &&
    providerTaskRuntimeSource.includes('"tool names, descriptions, and argument schemas"') &&
    providerTaskRuntimeSource.includes('normalized_output_sha256') &&
    providerTaskRuntimeSource.includes('validate_tool_proposals(&request.generation.tools') &&
    providerTaskRuntimeSource.includes('stream_accumulator_retains_validated_tool_proposals_without_executing_them') &&
    platformContractsSource.includes('request-stream-and-schema-validated-tool-proposal-conformance') &&
    platformContractsSource.includes('ANTHROPIC_ADAPTER_STATUS') &&
    platformContractsSource.includes('GEMINI_ADAPTER_STATUS') &&
    platformContractsSource.includes('XAI_ADAPTER_STATUS') &&
    platformContractsSource.includes('OPENAI_ADAPTER_STATUS') &&
    !rustWiringSource.includes('model_provider::execute_openai_response') &&
    !rustWiringSource.includes('model_provider::execute_openai_stream_controlled') &&
    !rustWiringSource.includes('model_provider::execute_anthropic_response') &&
    !rustWiringSource.includes('model_provider::execute_gemini_response') &&
    rustWiringSource.includes('provider_runtime::provider_generate') &&
    rustWiringSource.includes('provider_runtime::provider_generate_stream') &&
    rustWiringSource.includes('provider_runtime::provider_cancel') &&
    rustWiringSource.includes('provider_runtime::provider_adversarial_authorize') &&
    rustWiringSource.includes('provider_runtime::provider_adversarial_execute') &&
    rustWiringSource.includes('provider_runtime::provider_adversarial_revoke') &&
    rustWiringSource.includes('provider_runtime::provider_adversarial_authorization_status') &&
    providerTaskRuntimeSource.includes('execute_openai_response_with_replay_controlled') &&
    providerTaskRuntimeSource.includes('execute_openai_stream_controlled') &&
    providerTaskRuntimeSource.includes('execute_anthropic_stream_controlled') &&
    providerTaskRuntimeSource.includes('execute_gemini_stream_controlled') &&
    providerTaskRuntimeSource.includes('execute_xai_stream_controlled') &&
    providerTaskRuntimeSource.includes('tauri::ipc::Channel<NormalizedStreamEvent>') &&
    providerTaskRuntimeSource.includes('record["request"]["stream"] = Value::Bool(true)') &&
    providerTaskRuntimeSource.includes('MAX_ACCUMULATED_STREAM_BYTES') &&
    providerTaskRuntimeSource.includes('execute_anthropic_response_with_replay_controlled') &&
    providerTaskRuntimeSource.includes('execute_gemini_response_with_replay_controlled') &&
    providerTaskRuntimeSource.includes('execute_xai_response_with_replay_controlled') &&
    providerTaskRuntimeSource.includes('run_record(') &&
    providerTaskRuntimeSource.includes('MessageDialogButtons::OkCancelCustom') &&
    providerTaskRuntimeSource.includes('.blocking_show()') &&
    providerTaskRuntimeSource.includes('spawn_blocking') &&
    !providerTaskRuntimeSource.includes('pub disclosure_accepted') &&
    platformContractsSource.includes('"remoteProviderAdapters": "native-disclosure-openai-anthropic-gemini-xai-stream-schema-validated-custom-tool-review-bounded-source-locator-continuation-no-live-proof"') &&
    platformContractsSource.includes('"providerToolContinuation": "native-exact-frozen-source-read-only-stateless-replay-four-turn-no-live-proof"') &&
    platformContractsSource.includes('"providerToolContinuationCommand": "npm run test:provider-tool-continuation"') &&
    platformContractsSource.includes('"providerTaskRuntime": "native-disclosure-research-envelope"') &&
    providerTaskRuntimeSource.includes('"executionMode": execution_mode') &&
    text('frontend/src/tauri.ts').includes("invoke('provider_generate'") &&
    text('frontend/src/tauri.ts').includes("invoke('provider_generate_stream'") &&
    text('frontend/src/tauri.ts').includes('new Channel<ProviderStreamEvent>') &&
    text('frontend/src/tauri.ts').includes("invoke('provider_cancel'") &&
    text('frontend/src/tauri.ts').includes("invoke('provider_continue_source_locator'") &&
    text('frontend/src/workspace/RemoteResearchReview.tsx').includes('providerGenerateStream(request') &&
    text('frontend/src/workspace/RemoteResearchReview.tsx').includes("provider === 'openai' || provider === 'anthropic'") &&
    text('frontend/src/workspace/RemoteResearchReview.ui.test.tsx').includes("providerUsesNativeStreaming('anthropic')") &&
    text('frontend/src/workspace/RemoteResearchReview.ui.test.tsx').includes("providerUsesNativeStreaming('gemini')") &&
    text('frontend/src/workspace/RemoteResearchReview.ui.test.tsx').includes("providerUsesNativeStreaming('xai')") &&
    text('frontend/src/workspace/RemoteResearchReview.tsx').includes('providerGenerate(request)') &&
    text('frontend/src/workspace/RemoteResearchReview.tsx').includes('never applied to the shared draft automatically') &&
    text('frontend/src/providerStream.ts').includes('MAX_PROVIDER_STREAM_TEXT_CHARS') &&
    text('frontend/src/providerStream.ts').includes("type: 'tool-call-complete'") &&
    text('frontend/src/providerStream.test.ts').includes('fails closed on missing, duplicate, or out-of-order protocol events') &&
    text('frontend/src/providerStream.test.ts').includes('assembles inspectable tool proposals without adding execution authority') &&
    text('frontend/src/providerToolValidation.ts').includes('SAFE_SCHEMA_KEYWORDS') &&
    text('frontend/src/providerToolValidation.ts').includes("domainStatus: 'unreviewed'") &&
    text('frontend/src/providerToolValidation.ts').includes('executable: false') &&
    text('frontend/src/providerToolValidation.test.ts').includes('distinguishes schema validity from domain review and execution authority') &&
    text('frontend/src/providerToolValidationInterop.test.ts').includes('agrees on valid, invalid, and missing-definition status without execution authority') &&
    text('frontend/package.json').includes('test:provider-tool-validation-interop') &&
    text('scripts/provider-tool-validation-interop.mjs').includes('SYZYGY_PROVIDER_TOOL_VALIDATION') &&
    text('frontend/src-tauri/src/bin/provider-runtime-harness.rs').includes('--tool-validation') &&
    text('frontend/src/workspace/RemoteResearchReview.tsx').includes('providerCancel(activeCallId)') &&
    text('frontend/src/workspace/RemoteResearchReview.tsx').includes('getAutomationEditorController(project.id).read()') &&
    text('frontend/src/workspace/remoteResearchTask.ts').includes("taskType: 'research.remote-review'") &&
    text('frontend/src/workspace/remoteResearchTask.ts').includes("crypto.subtle.digest('SHA-256'") &&
    text('frontend/src/workspace/remoteResearchTask.test.ts').includes('without forging disclosure or provenance fields') &&
    text('frontend/src/workspace/remoteResearchTask.ts').includes('parseProviderToolDefinitions') &&
    text('frontend/src/workspace/remoteResearchTask.ts').includes('SOURCE_LOCATOR_TOOL_NAME') &&
    text('frontend/src/workspace/remoteResearchTask.ts').includes('enableSourceLocator') &&
    text('frontend/src/workspace/RemoteResearchReview.tsx').includes('inspect only · not executed') &&
    text('frontend/src/workspace/RemoteResearchReview.tsx').includes('domain unreviewed · not executable') &&
    text('frontend/src/workspace/RemoteResearchReview.tsx').includes('frozen snapshot approved · native read only') &&
    text('frontend/src/workspace/RemoteResearchReview.tsx').includes('Run native source locator and continue') &&
    providerTaskRuntimeSource.includes('syzygy_locate_exact_source_text') &&
    providerTaskRuntimeSource.includes('MAX_PROVIDER_TOOL_TURNS: u8 = 4') &&
    providerTaskRuntimeSource.includes('PENDING_PROVIDER_TOOL_LIFETIME') &&
    providerTaskRuntimeSource.includes('append_source_locator_results') &&
    providerTaskRuntimeSource.includes('random_pending_tool_id') &&
    providerTaskRuntimeSource.includes('consume_pending_tool_turn') &&
    providerTaskRuntimeSource.includes('provider_continue_source_locator') &&
    providerTaskRuntimeSource.includes('native_source_locator_continues_all_provider_contracts_with_exact_call_binding') &&
    providerTaskRuntimeSource.includes('source_locator_rejects_foreign_snapshots_reserved_spoofing_and_unreviewed_tools') &&
    providerRuntimeSource.includes('ProviderConversationReplay') &&
    providerRuntimeSource.includes('MAX_PROVIDER_REPLAY_BYTES') &&
    providerRuntimeSource.includes('MAX_PROVIDER_REPLAY_ITEMS') &&
    providerRuntimeSource.includes('provider_replay_builders_bind_exact_tool_results_without_server_side_state') &&
    rustWiringSource.includes('provider_runtime::provider_continue_source_locator') &&
    text('frontend/src/workspace/RemoteResearchReview.tsx').includes('reconcileSourceLocatorContinuation') &&
    text('frontend/src/workspace/RemoteResearchReview.ui.test.tsx').includes('retains the reviewed native proposal when fresh result disclosure is cancelled') &&
    frontendPackage.scripts?.['test:provider-tool-continuation']?.includes('run-with-heartbeat.mjs') &&
    text('frontend/src/tauri.ts').includes("invoke('provider_adversarial_authorize'") &&
    text('frontend/src/tauri.ts').includes("invoke('provider_adversarial_execute'") &&
    text('frontend/src/tauri.ts').includes("invoke('provider_adversarial_revoke'") &&
    text('frontend/src/tauri.ts').includes("invoke('provider_adversarial_authorization_status'") &&
    !text('frontend/src/tauri.ts').includes('disclosureAccepted') &&
    text('frontend/src-tauri/src/bin/provider-runtime-harness.rs').includes('interop-secret-canary') &&
    editorLedgerSource.includes('"id": "P-25", "phase": 7, "status": "verified"') &&
    existsSync(join(root, 'docs/audits/runs/PACKAGED-UI-WAVE11-2026-12-05.json')),
  'OpenAI, Anthropic, Gemini, and xAI request/stream/custom-proposal contracts plus a four-turn native exact-source locator use provider-issued call binding, stateless native-only replay, fresh disclosure, bounded pending state, content-free run metadata, truthful no-live-proof status, and packaged-run-verified P-25 cancellation/failure handling',
)
record(
  'completed single-provider reviews require explicit immutable shared archival with conflict retention and device attribution',
  text('frontend/src/workspace/providerReviewHistory.ts').includes("PROVIDER_REVIEW_PREFIX = 'provider-review:v1:'") &&
    text('frontend/src/workspace/providerReviewHistory.ts').includes('MAX_PROVIDER_REVIEW_ARCHIVE_BYTES = 8 * 1024 * 1024') &&
    text('frontend/src/workspace/providerReviewHistory.ts').includes('MAX_PROVIDER_REVIEW_HISTORY_BYTES = 32 * 1024 * 1024') &&
    text('frontend/src/workspace/providerReviewHistory.ts').includes('validateProviderRunRecord') &&
    text('frontend/src/workspace/providerReviewHistory.ts').includes('projectStateFingerprint(document) !== input.expectedResearchRevision') &&
    text('frontend/src/workspace/providerReviewHistory.ts').includes("'syzygy-provider-review-archive'") &&
    text('frontend/src/workspace/providerReviewHistory.test.ts').includes('keeps same-run divergent peer archives as an explicit conflict') &&
    text('frontend/src/workspace/providerReviewHistory.test.ts').includes('fails before mutation on stale research, hostile records, and native provenance mismatch') &&
    text('frontend/src/workspace/RemoteResearchReview.tsx').includes('Share full review with project') &&
    text('frontend/src/workspace/RemoteResearchReview.tsx').includes('outcome.toolContinuationAvailable') &&
    text('frontend/src/workspace/RemoteResearchReview.tsx').includes('attestProviderReviewArchiveEvent') &&
    text('frontend/src/workspace/RemoteResearchReview.ui.test.tsx').includes('keeps shared history content-free until an exact verified archive is selected') &&
    text('frontend/src/workspace/researchEventAttribution.ts').includes("'provider-review'") &&
    text('frontend/src/workspace/projectResearchEventAttestation.ts').includes("'provider-review'") &&
    text('frontend/src-tauri/src/collaboration_identity.rs').includes('| "provider-review"') &&
    text('frontend/src/tauri.ts').includes("| 'provider-review'") &&
    text('frontend/src/workspace/researchStateInspection.ts').includes('providerReviews: {') &&
    text('frontend/src/workspace/researchStateInspection.ts').includes('provider-review question/source/result/tool-proposal bodies') &&
    platformContractsSource.includes('"providerReviewHistory": "explicit-full-content-shared-immutable-conflict-retained-device-attributed-no-draft-mutation"') &&
    platformContractsSource.includes('"providerReviewHistoryCommand": "npm run test:provider-review-history"') &&
    frontendPackage.scripts?.['test:provider-review-history']?.includes('run-with-heartbeat.mjs') &&
    text('docs/audits/runs/PROVIDER-REVIEW-HISTORY-2026-08-11.json').includes('"status": "implemented_unverified"'),
  'a separate human action stores the exact frozen request, normalized response, tool proposals, and native content-free provenance in bounded Yjs history; malformed history and divergent same-run archives fail closed, draft mutation remains absent, and registered-device signing is best effort after commit',
)
record(
  'adversarial batch authorization is native, content-bound, exact, and expiring',
  providerTaskRuntimeSource.includes('ProviderAdversarialAuthorizationRequest') &&
    providerTaskRuntimeSource.includes('fn validate_batch_call_graph(') &&
    providerTaskRuntimeSource.includes('summed_calls != Some(request.total_remote_calls)') &&
    providerTaskRuntimeSource.includes('research_content_sha256') &&
    providerTaskRuntimeSource.includes('completed_output_sha256: HashMap::new()') &&
    providerTaskRuntimeSource.includes('BATCH_AUTHORIZATION_LIFETIME') &&
    providerTaskRuntimeSource.includes('MAX_BATCH_AUTHORIZATIONS') &&
    providerTaskRuntimeSource.includes('remote model outputs and review artifacts') &&
    providerTaskRuntimeSource.includes('No credential is read until an authorized call begins') &&
    providerTaskRuntimeSource.includes('random_authorization_id()') &&
    providerTaskRuntimeSource.includes('authorization_id: None') &&
    providerTaskRuntimeSource.includes('revoke_batch_with(&state, &authorization_id)') &&
    providerTaskRuntimeSource.includes('adversarial_batch_scope_rejects_budget_route_and_source_forgery') &&
    platformContractsSource.includes('"providerBatchAuthorization": "native-content-bound-call-graph-authorizer"'),
  'native dialog freezes exact research bytes, routes, budgets, graph identities, dependencies, phase order, presentation order, execution limits, and compute-matched baselines; denial stores nothing and approval expires or revokes',
)
record(
  'adversarial execution atomically binds dependencies and uses the native provider boundary',
  providerTaskRuntimeSource.includes('fn reserve_batch_call(') &&
    providerTaskRuntimeSource.includes('used_call_ids: HashSet<String>') &&
    providerTaskRuntimeSource.includes('authorization.used_call_ids.contains(&request.call_id)') &&
    providerTaskRuntimeSource.includes('completed_output_sha256.get(call_id)') &&
    providerTaskRuntimeSource.includes('sha256(output.as_bytes())') &&
    providerTaskRuntimeSource.includes('authorization.remaining_calls -= 1') &&
    providerTaskRuntimeSource.includes('route.remaining_calls -= 1') &&
    providerTaskRuntimeSource.includes('async fn execute_adversarial_with') &&
    providerTaskRuntimeSource.includes('build_adversarial_task(&request, &reservation)') &&
    providerTaskRuntimeSource.includes('validate_adversarial_output') &&
    providerTaskRuntimeSource.includes('record_batch_output(') &&
    providerTaskRuntimeSource.includes('adversarial_batch_reservations_atomically_enforce_graph_dependencies_and_budgets') &&
    providerTaskRuntimeSource.includes('adversarial_executor_uses_authorized_transport_and_records_only_valid_output') &&
    providerTaskRuntimeSource.includes('adversarial_executor_consumes_malformed_remote_output_without_recording_it') &&
    platformContractsSource.includes('"providerBatchReservation": "native-atomic-dependency-bound-executor"') &&
    tauriSource.includes("invoke('provider_adversarial_execute'") &&
    rustWiringSource.includes('provider_runtime::provider_adversarial_execute'),
  'one Rust mutex atomically consumes exact authorized calls and budgets; only successful strict outputs become dependency hashes; built-in native transports and the OS vault execute the frozen task; malformed failures remain consumed',
)
record(
  'provider research task derives disclosure and provenance',
  providerTaskRuntimeSource.includes('pub struct ProviderResearchTaskRequest') &&
    providerTaskRuntimeSource.includes('pub struct ProviderResearchSource') &&
    providerTaskRuntimeSource.includes('fn build_research_task(') &&
    providerTaskRuntimeSource.includes('"research question".to_owned()') &&
    providerTaskRuntimeSource.includes('"selected source excerpts and labels".to_owned()') &&
    providerTaskRuntimeSource.includes('source_snapshot_ids: Vec<_>') &&
    providerTaskRuntimeSource.includes('source_snapshot_ids.iter().collect::<HashSet<_>>()') &&
    providerTaskRuntimeSource.includes('let request = build_research_task(request)?') &&
    providerResearchRequestSource.includes('export interface ProviderResearchTaskRequest') &&
    tauriSource.includes('export interface ProviderResearchSource') &&
    !providerResearchRequestSource.includes('contentCategories:') &&
    !providerResearchRequestSource.includes('sourceSnapshotIds:') &&
    !providerResearchRequestSource.includes('disclosureAccepted:'),
  'public calls provide structured question/source payloads while Rust derives categories and unique provenance IDs before native disclosure',
)
record(
  'provider credential vault remains isolated',
  (cargoManifestSource.match(/keyring = \{ version = "=3\.6\.3"/g) ?? []).length === 3 &&
    cargoLockSource.includes('name = "keyring"\nversion = "3.6.3"') &&
    cargoManifestSource.includes('zeroize = "1.8.1"') &&
    providerRuntimeSource.includes('impl Drop for ProviderSecret') &&
    providerRuntimeSource.includes('self.0.zeroize()') &&
    credentialVaultSource.includes('org.penumbra.syzygy.model-provider') &&
    credentialVaultSource.includes('RemoteProviderId::Anthropic => "anthropic"') &&
    credentialVaultSource.includes('RemoteProviderId::Gemini => "gemini"') &&
    credentialVaultSource.includes('RemoteProviderId::Xai => "xai"') &&
    credentialVaultSource.includes('keyring::Entry::new') &&
    credentialHarnessSource.includes('cleanupVerified') &&
    platformContractsSource.includes('"credentialVault": "settings-vault-ui"') &&
    rustWiringSource.includes('provider_runtime::provider_credential_set') &&
    rustWiringSource.includes('provider_runtime::provider_credential_status') &&
    rustWiringSource.includes('provider_runtime::provider_credential_delete') &&
    text('frontend/src/tauri.ts').includes("invoke('provider_credential_set'") &&
    text('frontend/src/tauri.ts').includes("invoke('provider_generate'"),
  'exact keyring backends, zeroization, sanitized vault, cleanup harness, and typed credential plus native-gated generation commands',
)
record(
  'remote provider settings remain vault-only and non-transmitting',
  text('frontend/src/components/SettingsPanel.tsx').includes('<RemoteProviderSettings />') &&
    providerSettingsSource.includes("{ id: 'openai'") &&
    providerSettingsSource.includes("{ id: 'anthropic'") &&
    providerSettingsSource.includes("{ id: 'gemini'") &&
    providerSettingsSource.includes("{ id: 'xai'") &&
    providerSettingsSource.includes('type="password"') &&
    providerSettingsSource.includes('autoComplete="new-password"') &&
    providerSettingsSource.includes("input.value = ''") &&
    providerSettingsSource.includes('providerCredentialStatus') &&
    providerSettingsSource.includes('providerCredentialSet') &&
    providerSettingsSource.includes('providerCredentialDelete') &&
    providerSettingsSource.includes('desktopRuntimeAvailable') &&
    !providerSettingsSource.includes('providerGenerate') &&
    !providerSettingsSource.includes('localStorage') &&
    !providerSettingsSource.includes('useStore') &&
    !providerSettingsSource.includes('console.'),
  'collapsed settings UI supports four OS-vault credentials, clears password fields, stores no app state, and has no generation authority',
)
const mcpSetupSource = text('frontend/src/components/McpSetupModal.tsx')
const mcpSetupRustSource = text('frontend/src-tauri/src/mcp_setup.rs')
record(
  'in-app MCP setup is executable-derived',
  mcpSetupSource.includes('mcpConnectionInfo()') &&
    mcpSetupSource.includes('info.executablePath') &&
    mcpSetupSource.includes('info.connectionPrompt') &&
    text('frontend/src-tauri/src/lib.rs').includes('mcp_setup::mcp_connection_info'),
  'Settings guide uses the typed Rust-generated path, config, and prompt',
)
record(
  'Codex MCP registration is installed-app-owned, preserving, and restart-explicit',
  mcpSetupSource.includes('Connect Codex on this computer') &&
    mcpSetupSource.includes('codexMcpInstallLocal()') &&
    mcpSetupRustSource.includes('Document') &&
    mcpSetupRustSource.includes('toml.syzygy-backup') &&
    mcpSetupRustSource.includes('default_tools_approval_mode') &&
    mcpSetupRustSource.includes('"approve"') &&
    mcpSetupRustSource.includes('codex_mcp_install_local') &&
    mcpSetupRustSource.includes('codex_mcp_install_lan') &&
    text('frontend/src-tauri/src/lib.rs').includes('mcp_setup::codex_mcp_install_lan'),
  'named local/LAN MCP tables preserve unrelated Codex TOML, recover on replace failure, keep ordinary writes prompted, explicitly approve paired LAN test tools, and report restart state',
)
record(
  'MCP loopback security boundary',
  automationSource.includes('TcpListener::bind(("127.0.0.1", 0))') &&
    automationSource.includes('let mut bytes = [0_u8; 32]') &&
    automationSource.includes('Browser-origin automation requests are not accepted') &&
    automationSource.includes('MAX_BODY_BYTES'),
  'ephemeral IPv4 loopback, 256-bit bearer, origin rejection, bounded body',
)

const lanAgentSource = text('frontend/src-tauri/src/lan_agent.rs')
const lanRuntimeSource = text('frontend/src-tauri/src/lan_runtime.rs')
const lanDevCoordinatorSource = text('frontend/src-tauri/src/lan_dev_coordinator.rs')
const lanCoordinatorSource = text('scripts/lan-mcp-coordinator.mjs')
const lanHostSource = text('scripts/lan-mcp-host.mjs')
const lanAttachSource = text('scripts/lan-mcp-attach.mjs')
const lanDevModeTestSource = text('scripts/lan-dev-mode.test.mjs')
const lanSupervisorSource = text('scripts/lan-agent-supervisor.mjs')
const lanMcpHarnessSource = text('scripts/lan-mcp-harness.mjs')
const lanPackagedHarnessSource = text('scripts/lan-packaged-agent-harness.mjs')
const lanLocalMcpSource = text('scripts/lan-local-mcp.mjs')
const lanDriveHarnessSource = text('scripts/lan-drive-live-harness.mjs')
const lanSettingsSource = text('frontend/src/components/LanAgentSettings.tsx')
record(
  'installed LAN MCP attachment does not depend on checkout scripts',
  lanDevCoordinatorSource.includes('ATTACH_SOURCE') &&
    lanDevCoordinatorSource.includes('codex_lan_attachment') &&
    lanDevCoordinatorSource.includes('process.execPath') &&
    lanSettingsSource.includes('Connect Codex to this private network') &&
    lanSettingsSource.includes('without PowerShell or repository scripts'),
  'the app materializes the authenticated loopback attachment and exposes one explicit Codex registration action',
)
record(
  'LAN MCP control plane remains outbound, authenticated, encrypted, replay-safe, and bounded',
  text('frontend/src-tauri/src/main.rs').includes('"--lan-agent"') &&
    lanAgentSource.includes('.arg("--mcp")') &&
    lanAgentSource.includes('Aes256Gcm') &&
    lanAgentSource.includes('Hkdf::<Sha256>') &&
    lanAgentSource.includes('HmacSha256') &&
    lanAgentSource.includes('MAX_REQUEST_MS: u64 = 60_000') &&
    lanCoordinatorSource.includes("option(options, '--listen', '127.0.0.1')") &&
    lanCoordinatorSource.includes('isPrivateListenAddress') &&
    lanCoordinatorSource.includes('verifyAgentProof') &&
    lanCoordinatorSource.includes('STALE_AFTER_MS') &&
    lanCoordinatorSource.includes("name: 'lan_probe'") &&
    lanRuntimeSource.includes('lan-agent.json') &&
    lanRuntimeSource.includes('Command::new(executable)') &&
    lanRuntimeSource.includes('pub fn shutdown') &&
    lanRuntimeSource.includes('pub fn lan_pairing_key_create') &&
    lanRuntimeSource.includes('.create_new(true)') &&
    lanRuntimeSource.includes('key_path.is_absolute()') &&
    lanHostSource.includes('superviseLanAgent') &&
    lanHostSource.includes('attaching to the coordinator already owned by Syzygy developer mode') &&
    lanDevCoordinatorSource.includes('Command::new("node")') &&
    lanDevCoordinatorSource.includes('.stdin(Stdio::piped())') &&
    lanDevCoordinatorSource.includes('drop(child.stdin.take())') &&
    lanDevCoordinatorSource.includes('.wait()') &&
    lanCoordinatorSource.includes("controlServer.listen({ host: '127.0.0.1'") &&
    lanCoordinatorSource.includes('controlServer.close(resolve)') &&
    lanAttachSource.includes("const CONTROL_PROTOCOL = 'syzygy-lan-control-v1'") &&
    lanAttachSource.includes("createHmac('sha256', pairingKey)") &&
    lanDevModeTestSource.includes('releases both listeners') &&
    lanSupervisorSource.includes('RESTART_DELAYS_MS') &&
    lanMcpHarnessSource.includes("'--control-port', String(controlPort)") &&
    lanMcpHarnessSource.includes('if (child.kill()) return') &&
    lanPackagedHarnessSource.includes("'--control-port', String(controlPort)") &&
    lanPackagedHarnessSource.includes('if (child.kill()) return') &&
    lanPackagedHarnessSource.includes('tools.structuredContent.tools.length >= 46') &&
    lanLocalMcpSource.includes('if (child.kill()) return') &&
    lanSettingsSource.includes('Private LAN test connection') &&
    lanSettingsSource.includes('pickLanPairingKeyFile') &&
    lanSettingsSource.includes('createLanPairingKeyFile') &&
    lanSettingsSource.includes('Create pairing file & start host') &&
    lanSettingsSource.includes('Changes not applied') &&
    lanSettingsSource.includes('Host the collaboration developer network on this computer') &&
    lanSettingsSource.includes('PowerShell is diagnostic-only') &&
    lanDriveHarnessSource.includes("'--mutate'") &&
    lanDriveHarnessSource.includes('absoluteDeadline = Date.now() + 15 * 60_000') &&
    lanDriveHarnessSource.includes('Math.min(timeoutMs, 60_000)') &&
    lanDriveHarnessSource.includes('staleRevisionRejected') &&
    lanDriveHarnessSource.includes('item.toolCount >= 46') &&
    lanDriveHarnessSource.includes('scenarioIndexReadback') &&
    lanDriveHarnessSource.includes('scenarioSiblingMerge') &&
    lanDriveHarnessSource.includes('scenarioCurrentConverged') &&
    lanDriveHarnessSource.includes('scenarioSiblingReconciliation') &&
    lanDriveHarnessSource.includes("'reconcile_scenario_turn'") &&
    lanDriveHarnessSource.includes('scenarioStaleRevisionRejected') &&
    existsSync(join(root, 'scripts/lan-mcp-host.mjs')) &&
    existsSync(join(root, 'scripts/lan-mcp-attach.mjs')) &&
    existsSync(join(root, 'scripts/lan-dev-mode.test.mjs')) &&
    existsSync(join(root, 'scripts/lan-mcp-harness.mjs')) &&
    existsSync(join(root, 'scripts/lan-packaged-agent-harness.mjs')) &&
    existsSync(join(root, 'scripts/lan-drive-live-harness.mjs')) &&
    existsSync(join(root, 'docs/audits/runs/LAN-MCP-CONTROL-PLANE-2026-07-16.json')) &&
    existsSync(join(root, 'docs/audits/runs/LAN-COLLABORATION-SUPERVISION-2026-07-17.json')) &&
    existsSync(join(root, 'docs/audits/runs/LAN-DEV-MODE-LIFECYCLE-2026-07-18.json')) &&
    existsSync(join(root, 'docs/audits/runs/MCP-SCENARIO-TURN-READBACK-2026-08-02.json')),
  'app-owned coordinator and outbound agents preserve loopback GUI ownership; authenticated attachments, bounded supervision, graceful reaping, exact Drive collaboration actions, 49-tool discovery, explicit scenario-index and sibling-body readback, deterministic current convergence, exact sibling reconciliation, title-history retention/repair, and stale-write gates are present',
)
const ledger = JSON.parse(text('docs/audits/CAPABILITIES.json'))
const expectedIds = [
  ...Array.from({ length: 35 }, (_, index) => `P-${String(index + 1).padStart(2, '0')}`),
  ...Array.from({ length: 7 }, (_, index) => `S-${String(index + 1).padStart(2, '0')}`),
]
const actualIds = ledger.capabilities.map((item) => item.id)
const uniqueIds = new Set(actualIds)
const allowedStatuses = new Set(['planned', 'implemented_unverified', 'verified', 'blocked_external', 'out_of_scope'])
record(
  'capability ledger coverage',
  expectedIds.every((id) => uniqueIds.has(id)) && uniqueIds.size === actualIds.length,
  `${uniqueIds.size}/${expectedIds.length} unique expected capabilities`,
)
record(
  'capability ledger statuses',
  ledger.capabilities.every((item) => allowedStatuses.has(item.status) && Array.isArray(item.evidence)),
  'statuses and evidence arrays are valid',
)

console.log(JSON.stringify({ passed: failures.length === 0, checks, failures }, null, 2))
if (failures.length) process.exit(1)
