# Roadmap & History

The comprehensive delivery program, capability ledger, hard gates, and adversarial review
protocol are in [`END-GOAL-PLAN.md`](END-GOAL-PLAN.md). This file remains the short history.

> Where Syzygy came from, what's done, and what's next — so decisions don't get re-made.

## Lineage

1. Existing collaborative research tools demonstrated a valuable workflow, but commonly
   rely on paid editor/collaboration services, hosted databases, and large-model APIs.
   They are product comparisons only—not source material for Syzygy.
2. **syzygy-web** (`D:\PolicyPad\syzygy-web`) was an early experiment and is abandoned.
   None of its code, prompts, schemas, fixtures, assets, templates, or UI may be ported.
3. **Syzygy** (this repo) — pivot to desktop: fork of **Aphelion**'s proven Tauri shell
   (installer, auto-updater, bundled llama.cpp engine, Rust file access), roleplay
   surface removed, document/collab surface being built.

## Done (shipped)

- **v0.1.0** — Aphelion shell stripped to the Ask surface (experts, folder knowledge,
  document generation, optional vision). Real dead-code removal; store/types rewritten;
  persist key `syzygy`.
- **v0.1.1** — Google Drive auth (loopback + PKCE, cancelable, scope fail-fast + helper
  modal); Drive file primitives + per-thread prompt mirroring; **paper/ink design
  system** (default theme, IBM Plex, aligned-bodies mark, animated splash); diagnostic
  log + Settings viewer; renameable/scrolling ask threads; reopenable model wizard;
  **live update pipeline** (signed releases, in-app updater, 3-OS CI).
- **v0.1.2** — **Drive folder mirror** (`Documents/Syzygy` ↔ Drive, two-way LWW sync);
  📂 Use Drive folder (knowledge reads + documents land there, auto-push after
  generation); offline-claims copy audit → local-first voice.
- **v0.1.4** — initial remote-first Drive retrieval/native Google export, OAuth/file-boundary
  hardening, paper-theme token repairs, signed updater validation, and the auditable end-goal plan.
- **v0.1.5** — replaced all shipping Aphelion icon/installer artwork and strings with reproducible
  Syzygy assets; fixed the stale uninstaller data path; added explicit Drive workspace selection,
  consented collaboration access, recursive native Google export, fail-closed Shared Ask, and a
  real Drive→local-model headless harness; began Phase 0 with a 41-item capability ledger,
  provenance/data-flow/threat-model evidence, ADR-0001, and CI structural audits.

## Current validation tranche

- The current post-0.1.10 local-inference slice makes the bundled engine optional without making
  projects or remote providers conditional on it. First run can continue without a download; a
  persisted title-bar switch beside VRAM unloads/reloads the real text and vision processes; native
  startup now waits for the frontend's migrated preference. Focused policy/migration tests, the
  production frontend build, and `cargo check --locked` pass. Packaged pointer/keyboard interaction
  and restart process/VRAM proof remain open, so S-03 stays `implemented_unverified`.

- The reauthorized Windows account now passes the headless collaborator-created native Google
  Doc→local-model canary proof without a mirror. S-01 is `implemented_unverified` pending the
  planned second-account/second-install reproduction.
- The v0.1.6 patch adds the required shared-drive flag to traversal/read/write/sync requests,
  distinguishes OAuth success from workspace setup failures, and persists sanitized diagnostics
  across restarts.
- The v0.1.7 patch closes the observed Ask-to-native-Sheet gap: Drive evidence no longer lets the
  model imply an unperformed write; bounded literal cell proposals require exact human
  confirmation, are scoped again in Rust, and have a temporary-Sheet write/readback/cleanup
  harness. Its production-grant proof wrote, read back, and cleaned up a 20×10/200-cell native
  Sheet. Native Docs and Slides remain explicitly read-only until their own typed edit contracts
  exist, although their Cloud APIs are enabled for that future work.
- The v0.1.8 workspace slice pins the independently licensed Lexical/Yjs stack and adds
  a schema-versioned local project, original research-editor shell, local IndexedDB Yjs provider,
  and a headless project harness. The harness covers malformed schemas, idempotent save migration,
  duplicate/reordered update convergence, concurrent offline domain edits, and close/reopen local
  persistence. This is scaffolding, not a claim of two-user rich-text or Drive CRDT completion.
- The v0.1.9 workspace slice embeds a stdio MCP mode in the Syzygy executable and an authenticated
  loopback bridge to the live webview. Its first ten semantic tools inspect and explain the
  workspace, navigate project identity, and read/replace/append the active Lexical draft with
  optimistic revision guards. The MCP explicitly reports disabled versions, scenarios, Drive
  project transport, and real-time presence instead of implying those placeholders work.
- The v0.1.10 MCP onboarding slice moves connection instructions into Settings. Rust derives
  the exact executable/install folder and produces JSON, Codex TOML, a connection prompt, and a
  starter task used by both the UI and the new `syzygy_installation` MCP tool. The headless harness
  rejects relative paths or configuration that is not tied to the binary under test; the packaged
  proof is recorded in `docs/audits/runs/MCP-SETUP-2026-07-14.json`.
- The post-0.1.10 provider/extension foundation now includes provider-neutral descriptors,
  strict plugin/proposal schemas, the public adversarial record, native content-bound
  multi-provider execution, and three resumable MCP job tools. The execution path is loopback
  conformance-tested and remains non-mutating/pending-human-review; live-provider compatibility,
  benchmark quality, plugin discovery/publisher trust, and capability-
  bearing plugin hosts remain open. The zero-import runtime now has explicit session loading,
  publisher-signed local lifecycle, product/MCP execution, and shared non-applying review.
  Evidence and
  falsifiers are in `RESEARCH-EXTENSIONS.md`; APIs are in `ADVERSARIAL-API.md`,
  `PROVIDER-API.md`, and `PLUGIN-API.md`.
- The same slice adds a provider-neutral collaboration lifecycle and a deterministic two-editor
  Memory transport. Its headless suite proves bidirectional live document/domain updates,
  partition isolation, offline edits, reconnect merging, awareness cleanup, and identical final
  state. Drive adds append-only selected-workspace updates; WebSocket now adds live awareness, a
  persisted legacy or role-specific bearer-invite product binding, and an app-managed private-LAN
  relay with bounded native lifecycle, recovery storage, digest-only member capabilities, enforced
  viewer/editor/admin writes, device-bound role enrollment, and signed remote room administration.
  Successful remote mutations can now add a bounded, convergent, capability-free installation-signed
  decision to shared project history; contradictory revision claims are retained and block extension.
  This is explicitly not a relay receipt or directory-granted role. A five-client partition/reconnect
  soak now passes. A separately enrolled surviving admin can recover a lost admin member onto a
  replacement installation without private-key export/escrow; the old capability/key is denied and
  the replacement can administer. Authenticated human identity,
  recovery with no surviving admin or relay host, and packaged multi-install proof remain open.
  A bounded capability-free signed approval ledger now supplies the shared-directory prerequisite:
  registered devices can converge exact action/revision approvals, while expiry, mutation, unknown
  signers, and same-signer equivocation fail closed. The host can now install a bounded exact signer
  set and threshold. The exact relay binary refuses protected remote mutations without a valid
  project/room/revision/action-bound quorum, preserves no-policy compatibility, and rejects eight
  adversarial bundle classes plus stale replay. Product controls select registered installation
  keys, publish partial approvals into shared Yjs state, and automatically submit a completed
  quorum. Shared research-state inspection reports that host policy state is not part of the
  project rather than falsely attesting it; separate host-only MCP tools now inspect the fresh local
  room report and install/remove policy under the exact registry revision without returning member
  IDs, capabilities, public keys, storage paths, or research bodies. Packaged physical two-install
  interaction remains open.
- The first original product node is now implemented but not yet interaction-verified: a Lexical
  `PolicyBlockNode` with stable
  identity, editable text, draft/review/approved state, strict JSON import, theme-token UI, and a
  semantic MCP round-trip that preserves identity/state. The headless fixture covers add, edit,
  reorder, serialize, restore, malformed identity, partitioned concurrent edits, and connected
  reorder convergence. The first apparent reorder failure was a harness defect: it compared
  Lexical node-map enumeration rather than root document order. The corrected oracle passes and
  is documented in the run evidence. P-03 is `implemented_unverified`. The product now has one
  semantic reorder command shared by pointer controls and Alt+Shift+Arrow shortcuts, plus a live
  heading-derived outline and formatting fixtures. Policy content, inline marks/embeds, and review
  state now live in a stable ID-keyed Y.Text independently of root placement. The live bridge
  passes the former move-versus-edit partition case and separate append-only move/edit delivery in
  both orders without projecting remote changes into local undo history. Local documents migrate
  atomically and idempotently; stable Drive documents enable reorder, while checking, malformed,
  or legacy tree-only documents fail visibly closed. P-03/P-09/P-10/P-34 remain
  `implemented_unverified` pending packaged physical Drive interaction and stress/visual gates.
  Evidence: `docs/audits/runs/POLICY-REORDER-SAFETY-2026-07-31.json` and
  `docs/audits/runs/STABLE-POLICY-CONTENT-2026-07-31.json`.
- P-05 now has a Penumbra-original inline `ScenarioReferenceNode`. The toolbar inserts links from
  the live shared scenario list; persisted state contains only the stable scenario ID; current
  titles resolve reactively from the project Y.Doc; missing targets stay visible. JSON reload,
  rename-safe rendering, two-editor Yjs convergence, MCP semantic-marker round-trip, and production
  build gates pass. Immutable checkpoints now retain the reference ID set. Packaged pointer
  interaction remains unverified.
  Evidence: `docs/audits/runs/SCENARIO-REFERENCE-2026-07-17.json`.
- P-06 now has a Penumbra-original block-level `ScenarioSpotlightNode`. The toolbar embeds the
  selected scenario as a live Y.Doc projection and the card collapses back to its stable link.
  Persisted/editor/version state contains only `scenarioId`; automation round-trips the exact
  `[spotlight:<stable-id>]` marker. Undo/redo, two-editor Yjs convergence, immutable restore,
  TSX test discovery, focused suites, and production build pass. Packaged two-install pointer
  interaction remains unverified, so status is `implemented_unverified`.
  Evidence: `docs/audits/runs/SCENARIO-SPOTLIGHT-2026-07-18.json`.
- P-07 now has a Penumbra-original collaborative response-revision domain and visible product
  workspace. Researchers can create manual responses without AI, edit the exact current revision,
  retain human/model attribution and complete immutable lineage, and recover visibly when a shared
  response changes without losing their draft. Product writes and model starts recheck scenario/
  response integrity; stale saves and hostile history write nothing, while generation is refused before
  credential or provider work. Two disconnected product-controller edits survive
  as siblings and converge deterministically. Response cards page at 50 and lineage renders the 50
  most recent revisions while naming the complete retained count. Focused tests and the production
  build pass. Authenticated identity, trusted clocks, explicit sibling resolution, near-limit
  performance, and packaged physical two-client interaction remain open, so P-07 stays
  `implemented_unverified`. Evidence: `docs/audits/runs/SCENARIO-RESPONSE-2026-07-18.json` and
  `docs/audits/runs/SCENARIO-RESPONSE-WORKSPACE-2026-08-01.json`.
- P-08 now has a Penumbra-original collaborative suggestion review surface. Immutable proposals
  retain source revision and human/model provenance; accept/reject decisions retain reviewer
  snapshots and name the exact proposal event. Stale or reused identities fail before mutation,
  disconnected opposite decisions remain visible as a conflict, and proposal/decision writes do
  not apply policy text. The editor, semantic automation, immutable versions, and bounded MCP
  inspection carry only stable identity or content-free metadata. Proposal and decision events now
  have exact retained-event hashes and best-effort installation signatures with explicit unsigned
  fallback in both product and revision-guarded MCP paths; MCP never edits the draft. Focused tests
  and the production build pass. Authenticated human identity, packaged two-client interaction, and model generation
  remain open, so P-08 status is `implemented_unverified`. Evidence:
  `docs/audits/runs/SUGGESTION-DECISIONS-2026-07-18.json` and
  `docs/audits/runs/SIGNED-SUGGESTION-EVENTS-2026-08-11.json`.
- P-24 adds a distinct revision-guarded **Apply to draft** action for accepted, non-conflicted
  suggestions. A deterministic semantic fingerprint excludes review cards but detects any policy
  content change; application also requires the exact proposal, accepted decision, live editor
  revision, one marker, and a free stable policy identity. The existing controller rechecks the
  revision during replacement, and the real Lexical gate proves the card becomes one linked review
  policy block. Authenticated identity, packaged two-client interaction, MCP application, partial
  edit, and semantic-quality claims remain open, so status is `implemented_unverified`. Evidence:
  `docs/audits/runs/SUGGESTION-APPLICATION-2026-07-19.json`.
- P-11 now has a provider-neutral bounded presence model, identity-safe active-provider registry,
  installation-identity Lexical wiring, remote cursor theme, product strip, and content-free MCP
  counts. The Memory provider now exchanges real awareness packets and removal tombstones:
  connected peers disappear immediately, and a partitioned stale peer cannot resurrect presence
  after reconnect. Local and Drive modes are deliberately honest; Drive polling still synchronizes
  edits but does not claim live cursors or online status. Focused tests and the production build
  pass. A live WebSocket provider plus bundled private-LAN relay now exist. Live schema-v2 presence
  is self-signed by an OS-vault Ed25519 installation key and independently verified in WebCrypto;
  legacy, invalid, and unsupported-verifier states remain explicit, and focus changes cannot silently
  discard the proof. This proves only possession of a self-issued device key for the current bounded
  session. Verified fingerprints can now be approved, revoked, and re-approved in a bounded native
  current-state registry scoped to one installation and project. The UI explicitly denies that these
  local labels change relay access. An explicit second signature now publishes a deterministic
  project/participant/key registration into bounded shared Yjs state. Disconnected registrations
  converge and reopen offline; same-key participant conflicts stay visible; Drive/live UI and the
  read-only MCP inspection expose the exact device-only boundary; offline entries can receive local
  approval labels. The app-managed relay now separately binds an operator-issued role to an
  explicitly enrolled installation key, rejects stale/replayed connection proofs, and permits only
  that device-bound admin role to execute one fresh action-bound exact-revision room-management
  request. A repeatable five-client binary soak covers 60 rapid writes, two-client partition/rejoin,
  awareness cleanup/recovery, forced reauthentication, and remote issue/rotate/revoke. All ten
  named durable research-event domains now have exact retained-device attribution, including full
  adversarial archives and decisions, suggestion proposals/decisions, and heuristic definition,
  example, and check-result events plus scenario-rerun definitions, controls, item transitions, and
  completed results. Human identity, shared-directory approval, propagated identity revocation,
  device-identity key rotation/recovery and physical two-install product proof remain
  open, so P-11 remains
  `implemented_unverified`. Evidence:
  `docs/audits/runs/PRESENCE-LIFECYCLE-2026-07-18.json` and
  `docs/audits/runs/SIGNED-DEVICE-PRESENCE-2026-08-11.json` and
  `docs/audits/runs/LOCAL-DEVICE-TRUST-2026-08-11.json` and
  `docs/audits/runs/SIGNED-PROJECT-DEVICE-DIRECTORY-2026-08-11.json`.
  Signed suggestion-event adoption is recorded in
  `docs/audits/runs/SIGNED-SUGGESTION-EVENTS-2026-08-11.json`.
  Signed heuristic definition/example/check-result adoption is recorded in
  `docs/audits/runs/SIGNED-HEURISTIC-EVENTS-2026-08-11.json`.
  Signed scenario-rerun adoption is recorded in
  `docs/audits/runs/SIGNED-SCENARIO-RERUN-EVENTS-2026-08-11.json`.
- P-16 now connects selected scenarios to one bounded provider-neutral response contract. Local
  generation uses the optional loopback model; OpenAI, Anthropic, Gemini, and xAI reuse the native
  Send once boundary. Output enters the existing collaborative response lineage only when the exact
  scenario revision is unchanged. Hostile envelopes, cancellation, local-AI-off behavior, remote
  task construction, separate concurrent variants, focused UI, and production build gates pass.
  Live paid-provider proof, response editing/regeneration, and quality claims remain open, so status
  is `implemented_unverified`. Evidence:
  `docs/audits/runs/SCENARIO-GENERATION-2026-07-18.json`.
- P-17 adds non-destructive regeneration on top of that contract. The exact current response
  revision becomes bounded provider context and the result is appended as its attributed child;
  prior and concurrent sibling variants remain inspectable and converge. Stale response heads and
  cross-scenario parents fail before mutation. The product exposes Regenerate plus complete collapsed
  lineage. Historical-parent selection, sibling conflict resolution, live-provider proof, and quality
  claims remain open, so status is `implemented_unverified`. Evidence:
  `docs/audits/runs/SCENARIO-REGENERATION-2026-07-18.json`.
- P-18 adds collaborative positive and negative examples to the shared heuristic domain. Immutable
  peer-namespaced add/removal events preserve attribution, replay safely, retain concurrent exact-
  parent removals, and converge after disconnected positive/negative additions. Hostile records,
  reused identities, and colliding roots fail closed. The engine-free product surface creates and
  selects heuristics, adds/removes attributed examples, and exposes accessible failure states; MCP
  inspection returns content-free counts and integrity only. Packaged two-install interaction,
  authenticated identity, semantic quality, and evaluation remain open, so status is
  `implemented_unverified`. Evidence: `docs/audits/runs/HEURISTIC-EXAMPLES-2026-07-19.json`.

- P-26 adds a provider-neutral explainable heuristic checker over an exact bounded snapshot of the
  current semantic policy, selected enabled heuristic, and active positive/negative examples. Local
  and four native Send-once API routes share one strict pass/fail/uncertain contract; rationale and
  uncertainty are mandatory, every cited quote/UTF-16 span is verified, malformed output gets one
  repair attempt, and cancellation or stale policy/heuristic/example revisions add nothing. Results
  are immutable, attributed, peer-namespaced collaborative records with provider/model/run/source
  provenance. Product UI shows the complete evidence; MCP inspection returns only counts/integrity.
  Live paid-provider proof, semantic/model quality, authenticated identity, manual verdict override,
  and packaged two-install interaction remain open, so status is `implemented_unverified`. Evidence:
  `docs/audits/runs/HEURISTIC-CHECKER-2026-07-19.json`.

- P-30 adds a persistent versioned scenario-evaluation queue. Each job freezes one verified
  immutable policy version, exact scenario revisions, one provider/model route, unique execution
  identities, and at most 200 items/three attempts under aggregate bounds. Peer-namespaced strict
  events persist begin before provider work, commit result plus completion atomically, reject forks
  and identity reuse, and reopen interrupted attempts without rerunning completed items. The
  sequential runner has 30-second progress heartbeats and a hard two-minute item deadline; pause,
  cancel, explicit retry, local-off behavior, and local/OpenAI/Anthropic/Gemini/xAI routing are
  product-visible. Remote items retain native Send once approval. MCP inspection exposes only
  counts/integrity and omits every research/result body. Live-provider quality, authenticated
  identity, and packaged two-install crash/convergence remain open, so status is
  `implemented_unverified`; portable interchange is proven separately by P-33. Evidence:
  `docs/audits/runs/SCENARIO-RERUN-QUEUE-2026-07-19.json`.

- P-31 adds a deterministic side-by-side comparison over two distinct completed P-30 queues. It
  requires the same project, document, prompt version, scenario IDs, and byte-exact scenario
  revisions, then derives a neutral nine-cell handled/unhandled/uncertain transition matrix without
  claiming improvement or truth. The product shows full response/rationale/uncertainty evidence and
  explicitly saves a bounded open JSON artifact containing both verified policy snapshots, exact
  scenario revisions, model/run/attribution, explicit unavailable seed/sampler/model-hash fields,
  and policy/revision/artifact SHA-256 checks. Strict Draft 2020-12 plus runtime verification rejects
  unknown fields, identity/route mismatch, tampering, noncanonical order, and inconsistent summaries.
  MCP inspection exposes only compatible-pair count. Live-provider reproducibility, authenticated
  identity, semantic-quality judgment, and packaged interaction remain unproven, so status is
  `implemented_unverified`. Evidence: `docs/audits/runs/SCENARIO-COMPARISON-2026-07-19.json`.

- The first remote-model execution boundary is now headlessly testable with a bounded product caller.
  Rust constructs and normalizes an OpenAI Responses one-shot request, requires matching content
  disclosure, forces `store:false`, accepts only HTTPS or literal loopback test endpoints, bounds
  the response, and sanitizes failures. A fake server captures the real wire request and fifteen tests
  cover secret redaction, unsafe endpoints, disclosure, response parsing, and malformed/error
  responses. Its incremental SSE decoder now passes byte-fragmented Unicode, multiline, unknown
  future event, usage/finish, sanitized error, malformed, mismatched, oversized, and truncated
  fixtures. Bounded request and stalled-body deadlines plus idempotent in-flight/inter-event
  cancellation now have fake-server evidence. Real HTTP SSE chunks are incrementally normalized,
  terminal order and aggregate size are enforced, and sanitized provider errors remain distinct.
  The adapter is labeled `request-stream-and-schema-validated-tool-proposal-conformance`; its scoped frontend streaming
  bridge and bounded non-executing custom-function proposal lifecycle have landed. Complete
  proposals now receive safe-subset schema valid/invalid/missing-definition status while domain
  review remains unreviewed and execution remains false. A separately enabled native exact-source
  locator now has bounded one-shot exact-call continuation over already-disclosed frozen excerpts.
  Arbitrary/custom execution, streamed continuation, slow-consumer stress, and opt-in live-provider proof remain gates before
  broader availability.
- The provider credential vault now has a collapsed product Settings caller. Its provider-neutral
  trait passes an in-memory set/read/delete/error-redaction suite; secret strings zeroize on drop;
  and a Windows Credential Manager harness created, read, deleted, and independently proved absence
  of a random canary without printing it. Native macOS Keychain and persistent Linux backend builds
  are configured, but their live canaries and transient DOM/heap leak proof remain open. The UI
  supports OpenAI, Anthropic, Gemini, and xAI set/replace/remove without persisting a key or gaining
  generation authority.
  Evidence: `docs/audits/runs/PROVIDER-SETTINGS-2026-07-15.json`.
- P-04 now has a typed collaborative heuristics domain service. Nested Yjs maps merge concurrent
  field edits, retain per-edit author/time/value attribution, reject invalid or conflicting replay
  locally, and fail closed when disconnected peers collide on one edit ID,
  and make deletion win over concurrent nested edits without resurrection. Eighty seeded delivery
  permutations plus invalid-state tests pass. UI, positive/negative examples, voting, evaluation,
  and remote transport remain open, so the capability is `implemented_unverified` rather than a
  product-complete claim.
  Evidence: `docs/audits/runs/HEURISTICS-CONVERGENCE-2026-07-15.json`.
- The open researcher API now has a non-executing package certifier and an executable signed
  citation-auditor reference. Draft 2020-12 schemas, bounded JSON, real-path containment, valid and
  invalid proposal fixtures, plugin identity, documentation/license/runtime-file presence, and
  five explicit authority allow/deny probes run headlessly. The report says
  `contract-certified`, never runtime-safe; plugin discovery, install, permission-broker product
  package discovery and capability-bearing interfaces remain open. A separate gate rebuilds the
  zero-import WAT, executes the exact component for two project revisions, and installs/reopens its
  Ed25519-signed package in two isolated catalogs. Independent third-party and physical-install
  interoperability remain open. The zero-authority product composition and review surface are below.
- The non-executing plugin authority broker now enforces explicit grant subsets in 15-minute
  sessions, detached bounded project snapshots, pending revision-guarded proposals, selected-Drive
  identity, granted HTTPS host patterns, and configured model providers. It returns decisions only:
  no package loader, fetch, provider call, Drive call, or mutation is wired. The separate
  zero-import component executor has no route to these decisions; capability-host composition,
  DNS/redirect enforcement, UI, native-MCP hosting, and composition tests remain open.
  Evidence: `docs/audits/runs/PLUGIN-AUTHORITY-BROKER-2026-07-15.json`.
- The public `syzygy:research/plugin@1.0.0` WIT world now has zero host imports and one bounded
  invocation/output surface. Tests reject ambient fields, duplicate sources, cyclic/oversized
  envelopes, direct mutation, and malformed proposals; pinned upstream `wit-parser` resolves one
  zero-import/one-export world. Rust now inspects and instantiates that exact world with an empty
  linker, explicit top-level import denial, 8-MiB component/1-MiB envelope/32-MiB memory limits,
  200-source/32-proposal bounds, fixed fuel, a two-second epoch deadline, and exact output identity/
  revision checks. Every invocation runs in a hidden one-shot child under a five-second parent
  kill-and-reap deadline. The Windows hostile-fuel fixture may abort the worker; the integration
  proof requires the parent and a clean successor to survive. MCP reports
  `zero-import-subprocess-runtime-bounded`. Package discovery, authority-broker capability
  composition, useful third-party artifacts, and every capability-bearing WIT world
  remain open.
  Evidence: `docs/audits/runs/PLUGIN-WIT-CONTRACT-2026-07-15.json` and
  `docs/audits/runs/PLUGIN-ZERO-AUTHORITY-RUNTIME-2026-08-11.json`.
- Researchers can now explicitly select one exact manifest/component pair into a bounded in-memory
  session registry or install it locally with a strict Ed25519 publisher-package proof. The durable
  store retains 32 versions/128 MiB, enforces one active version and current publisher-key
  continuity, preserves rollback versions, and rechecks exact bytes before startup activation,
  upgrade, or rollback. A different publisher key requires the next plugin/version-bound transition
  signed by both old and new keys; key epochs prevent an old key from signing later versions. The
  legacy database upgrades in place and stores bounded certificates separately. Non-executing CLIs
  create external Ed25519 keys, exact public signature files, and dual-signed transitions without
  putting private material in the package. The product exposes disable, upgrade, rollback,
  and removal. SHA-256 is also recomputed
  before execution; only project read/propose can activate.
  Valid output becomes one preflighted shared Yjs proposal batch. Human accept/reject decisions
  converge and expose conflicts; a decision alone never applies the draft. A separate guarded Apply
  service now re-resolves the exact accepted proposal/decision plus research/document revisions.
  Append retains all blocks and adds one linked review-policy block; replace requires a second UI
  confirmation and replaces the full draft with one linked block. Real Lexical fixtures prove both,
  while stale, conflicted, cross-project, replay/collision, and final editor races write nothing. After
  exact editor confirmation, one immutable application event binds proposal, accepted decision,
  source/result revisions, operation, linked policy, configured researcher, and timestamp, then
  receives registered-device attribution or explicit unsigned fallback. MCP
  exposes the same content-minimized mutation as tool 49 and requires a boolean matching append versus
  explicit full replacement. MCP can inspect metadata and run only an
  already-active package with exact document/research revisions and content-minimized installed
  metadata. Publisher identity/reputation/revocation/recovery, package discovery, independently
  authored third-party interoperability, capability-bearing worlds, cross-store atomic apply/event commit, and editable apply
  variants remain open. Evidence:
  `docs/audits/runs/PLUGIN-SIGNED-INSTALL-LIFECYCLE-2026-08-11.json`.
  Declarative contribution metadata now has fixed host kind labels, an installed count/kind inventory,
  selected plain-text title/description rendering, hostile-markup SSR proof, and a description-omitting
  installed-package MCP projection. Contribution-specific forms/actions and package-controlled UI
  remain open. Evidence: `docs/audits/runs/PLUGIN-DECLARATIVE-CONTRIBUTIONS-2026-08-11.json`.
  Publisher-key rotation evidence:
  `docs/audits/runs/PLUGIN-PUBLISHER-KEY-ROTATION-2026-08-11.json`.
  Accepted-review Apply evidence:
  `docs/audits/runs/PLUGIN-ACCEPTED-APPLY-2026-08-11.json`. Exact retained application-event and
  device-attribution evidence:
  `docs/audits/runs/SIGNED-PLUGIN-APPLICATION-EVENTS-2026-08-11.json`.
- The adversarial protocol now has an executable run-record validator and synthetic benchmark
  fixture. Eight tests enforce blinded artifacts, complete candidates/critiques, claim-level source
  audits, planned reversed judge order, equal actual call budgets, supported-minority retention,
  finite accounting, prohibited hidden reasoning, and revision-guarded human acceptance before
  mutation. This validates evidence structure, not multi-model quality; model-call orchestration,
  real benchmark fixtures, statistics, and any superiority claim remain open.
- Adversarial run record v1 is now a public strict Draft 2020-12 schema, embedded in the headless
  MCP platform contract and checked for drift against the typed valid fixture. Structural schema
  success is explicitly separate from plan-relative semantic validation and any quality claim.
- The adversarial protocol now has a native product executor behind one content-bound batch
  approval. For `N` participants it freezes `N` proposals, `N` cyclic critiques, one audit,
  two reversed-order judgments, and a `2N + 3` call baseline. Exact question/source bytes,
  routes, dependencies, presentation order, timeouts, output ceilings, and budgets are authorized
  together. Rust atomically consumes calls, verifies prior-output hashes, derives prompts, uses the
  OS vault/fixed endpoints, and records only validated outputs as dependencies. Loopback tests prove
  transport, forgery rejection, concurrency, duplicate refusal, malformed-output consumption, and
  secret/content/token exclusion.
- Three MCP tools bring semantic discovery to 32 tools: start returns a revision-guarded job
  immediately from selected live blocks, inspect polls bounded state/result, and cancel reaches the
  native provider call. Jobs heartbeat every 30 seconds, abort at 15 minutes, expire after one hour,
  and never mutate shared work. At that checkpoint durable product history/UI was still open;
  the later collaborative-history and product-workflow slices below close it. Packaged native-dialog
  proof, live provider evidence, public fixtures/statistics, and any superiority claim remain open.
  Evidence: `docs/audits/runs/ADVERSARIAL-NATIVE-EXECUTION-2026-07-29.json`.
- Anthropic Messages now has `request-stream-and-schema-validated-tool-proposal-conformance`. Fake servers prove the
  current `/v1/messages` path, `x-api-key`, pinned API version, system/user mapping, bounds,
  normalized text/cumulative usage, thinking-body non-retention, sanitized failure, timeout,
  cancellation, SSE lifecycle/terminal ordering, partial-JSON tool assembly, exact safe-subset schema validation, and product review
  routing. Its separately enabled native exact-source locator now has one-shot `tool_use`/
  `tool_result` fake-server continuation with exact call binding. Arbitrary/custom tool execution,
  streamed continuation, packaged-dialog interaction, and live proof remain open; the shared
  adversarial product workflow continues to route bounded Anthropic calls.
- Gemini Interactions now has stable-v1 `request-stream-and-schema-validated-tool-proposal-conformance`. Fake servers
  prove header auth, storage/background off, thought-summary suppression, system/user mapping,
  output bounds, text-only retention, consistent aggregate usage, sanitized failure, timeout,
  cancellation, indexed SSE step lifecycle, complete function-call proposal normalization/schema validation, and
  product review routing. Its separately enabled native exact-source locator now has one-shot
  `function_call`/`function_result` fake-server continuation with exact call binding and native-only
  step replay. Arbitrary/custom tool execution, streamed continuation, packaged-dialog interaction,
  and live proof remain open.
- xAI Responses now has `request-stream-and-schema-validated-tool-proposal-conformance`. Fake servers prove storage-off/
  no-threading request shape, bearer auth, event-stream negotiation, bounded fragmented delivery,
  terminal ordering, controls, product review routing, documented whole function-call proposals with schema validation, and mandatory
  boolean ZDR attestation before dispatch without confusing standard retention with enterprise ZDR.
  Its separately enabled native exact-source locator now has one-shot fake-server continuation with
  exact call binding, `store:false`, and native-only opaque response replay. Arbitrary/custom tool
  execution, streamed/WebSocket continuation, packaged-dialog interaction, and live policy/rate/
  cost proof remain open.
- Provider-neutral tool-proposal bounds, cross-provider lifecycle mapping, hostile malformed/
  incomplete fixtures, inspect-only UI, authority exclusions, and explicit non-claims are recorded
  in `docs/audits/runs/PROVIDER-TOOL-PROPOSALS-2026-08-11.json`.
- The safe JSON Schema subset, cross-language valid/invalid/missing-definition results, bounded
  diagnostics, and explicit domain-unreviewed/executable-false state are recorded in
  `docs/audits/runs/PROVIDER-TOOL-SCHEMA-VALIDATION-2026-08-11.json`.
- The one executable provider tool is the host-owned, separately enabled exact-source locator. It
  searches only already-disclosed frozen excerpts, returns bounded context, keeps provider replay
  in native process memory, expires pending state after ten minutes, stops after four turns, and
  requires a fresh native disclosure for every result transmission. Cross-provider exact-carrier/
  call-ID fixtures and hostile snapshot/spoof/custom-tool denials are recorded in
  `docs/audits/runs/PROVIDER-SOURCE-LOCATOR-CONTINUATION-2026-08-11.json`; packaged-dialog and live
  provider evidence remain open.
- A strict public provider-run record now captures content-free call provenance, disclosure,
  destination, dated policy, storage/ZDR state, terminal outcome, usage, and cost. Its semantic
  validator and MCP embedding are implemented; the Rust task command now emits authoritative
  records. The ordinary Remote perspective now has explicit workflow persistence: a completed
  response can be shared as one immutable, bounded, conflict-retaining full archive with exact
  frozen request/response/run provenance and best-effort registered-device attribution. Routine
  inspection stays body-free and the draft remains untouched. Packaged two-install propagation,
  live-provider evidence, near-limit usability, and a durable local history for failed/cancelled
  calls remain open.
- Custom compatible model adapters now have strict profile/certification schemas, a non-executing
  package runner, hostile profile fixtures, exact endpoint probes, and a documented local-vLLM
  example. Runtime transport and credentials remain `contract-only`.
- The built-in provider task bridge proves vault lookup, fixed-endpoint dispatch, sanitized
  normalized output, disclosure denial without network contact, and Rust-authored content-free
  provenance. Generation always asks through a Rust-owned native **Send once** dialog; approval is
  absent from the request, and denial is proven to avoid both vault reads and network. The public
  request carries a structured question plus labeled source snapshots; Rust derives disclosure
  categories and unique provenance IDs from those same bytes. All four built-in remote providers use
  a scoped ordered Tauri channel, bounded Rust accumulator, shared timeout/cancellation registry, and
  incremental transient workspace result. No result automatically mutates shared work.
  Fake-network, reducer, UI, and non-claim evidence is in
  `docs/audits/runs/REMOTE-PROVIDER-STREAMING-2026-07-20.json`; native disclosure and envelope
  evidence remain in `NATIVE-PROVIDER-DISCLOSURE-2026-07-15.json` and
  `PROVIDER-RESEARCH-ENVELOPE-2026-07-15.json`.
- The actual Rust-authored task record now crosses process serialization and passes the public
  TypeScript schema plus semantic validator. Loopback evidence is explicitly marked and cannot be
  mistaken for a production HTTPS call.
- Immutable policy checkpoints now use a canonical semantic-block envelope stored under its
  SHA-256 address. Readback re-canonicalizes and rehashes; direct tampering fails closed, returned
  values are detached, parent links are validated, and the author's stable participant ID plus
  display-name-at-save survive later name changes. Forty reordered/duplicate branch deliveries
  converge. The workspace version rail now saves the exact active semantic revision under the exact
  current head, lists verified checkpoints, and shows author, note, time, hash, and current-head
  metadata. Store migration v3 makes the generated per-install participant ID durable. Safe
  restore now has a product caller; Drive/WebSocket transport and packaged
  pointer/keyboard validation remain open.
- Exact-head version commits and restore-as-new-child are now implemented at the domain layer.
  Stale commits fail before insertion; concurrent restores retain both immutable branches while
  Yjs selects one deterministic head. A pure structured block diff and stable count note operate
  with the model engine off. The rail now renders that note and up to eight ordered block changes
  for the selected checkpoint, with a server-rendered accessible-control harness. P-28 now has a
  two-step product caller: exact semantic editor replacement and the new immutable child/head share
  one Yjs transaction, synthetic partial failure rolls back, and a real two-peer Lexical/Yjs
  fixture receives root/version/head in one update. P-28/P-29 remain `implemented_unverified`;
  conflict reconciliation, exports, Drive/WebSocket convergence, crash-durability injection, and
  packaged interaction tests remain open.
- Portable project archives now serialize the exact Yjs document plus the project manifest in a
  size-bounded, SHA-256-protected open JSON envelope. Product controls export from a live project
  and import even when no project exists; import verifies identity and checksums, refuses project
  or document collisions and different orphaned IndexedDB state, strips the old transport binding,
  and reopens locally without an engine or network provider. Headless fake-IndexedDB reopen and UI
  contracts pass. S-04 remains `implemented_unverified` until two clean packaged installations
  complete an offline file transfer and import.
- The live MCP now advertises a thirteenth semantic tool, `inspect_research_state`. A lifecycle-
  safe registry points it at the same active Y.Doc as the editor. The tool validates heuristic
  records, immutable version hashes, project ownership, head shape, and complete ancestor lineage,
  but returns only bounded metadata summaries and no policy/guidance/edit/note bodies. Pure
  frontend, Rust routing, and compiled debug-executable stdio tests are committed; the mutation-
  capable packaged live harness is updated but was not run by this non-interactive checkpoint.
- MCP can now save the exact active semantic draft as an immutable attributed checkpoint. The tool
  requires the document revision from `read_active_project` and the current head from
  `inspect_research_state`; the document revision is rechecked inside the same final transaction
  that rechecks the head and inserts the content-addressed version. Four headless tests prove stale
  and mid-hash document changes create no version, while Rust routes the fourteenth semantic tool.
  Packaged MCP checkpoint and restore mutation now pass; authenticated participant identity remains open.
- Collaborative scenario foundations now cover lifecycle CRUD, ordered multi-turn content,
  attributed turn revisions, scenario edit history, and branch parents. Forty seeded concurrent
  field/turn-add deliveries and forty delete-versus-turn-edit deliveries converge; disconnected
  public scenario/turn ID collisions, malformed order, unknown fields, and missing parents fail
  closed. The product panel exposes engine-free create/select/edit/status plus manual ordered-turn
  creation and exact-current revision editing. Stale drafts remain visible but cannot write; sibling
  revisions remain retained and converge deterministically; conversation and lineage views are bounded
  to 50 items. Authenticated identity/time, explicit branch reconciliation, packaged interaction, and
  physical two-install reconnect proof remain open.
- P-33 adds a strict checksummed open scenario-pack codec and product workflow. Selected exports include
  required ancestors and preserve ordered turns plus complete revision/edit attribution; import validates
  the public Draft 2020-12 schema semantics, checksum, canonical history, and closed graph before one
  atomic collision-safe Yjs transaction. Exact duplicates are idempotent. A CC0 sample pack and MCP-
  discoverable schema support independent readers; packaged OS file-dialog and third-party interop remain
  unverified. Evidence: `docs/audits/runs/SCENARIO-PACKS-2026-07-19.json`.
- P-22 now proves the real scenario domain graph—not placeholder objects—survives portable export,
  local import persistence, and disconnected IndexedDB reopen. A root, sibling branches, a nested
  branch, workflow state, ordered turns, and immutable turn/edit attribution round-trip exactly.
  Missing-parent integrity failures also survive instead of being laundered. Packaged two-install
  interaction remains open, so status is `implemented_unverified`. Evidence:
  `docs/audits/runs/SCENARIO-BRANCH-ARCHIVE-2026-07-19.json`.
- The existing `inspect_research_state` MCP self-check now reports bounded scenario metadata and
  validates scenario records plus missing/cyclic branch ancestry alongside heuristics and immutable
  history. Scenario background, turn content, and revision bodies remain excluded, and the route
  remains read-only; this improves live harness coverage without claiming scenario UI or mutation.
- Collaborative scenario voting now uses immutable, attributed vote events in peer-specific
  namespaced discussion buckets. Replay is idempotent, re-votes/withdrawals retain history,
  disconnected first votes and concurrent same-participant re-votes converge across eighty seeded
  deliveries, and conflicting event IDs or orphan targets fail closed. MCP inspection exposes only
  aggregate counts and event totals. Product vote/withdraw controls disclose that identity is unauthenticated.
- Collaborative flags and notes now use their own versioned discussion namespace and immutable
  parent-linked lifecycle events. Edit, resolve, and reopen retain historical attribution; stale
  writes reject; disconnected creation and concurrent edit-versus-resolve converge across eighty
  seeded deliveries; collisions and orphan scenario/turn targets surface in MCP integrity metadata.
  The product now creates scenario/turn notes or flags, edits open bodies, resolves/reopens lifecycle
  history, pages large projections, and rechecks integrity before each write. Moderation,
  notifications, authenticated identity, trusted clocks, and packaged two-install interaction remain open.
  Evidence: `docs/audits/runs/SCENARIO-COLLABORATION-CONTROLS-2026-07-31.json`.
- Collaborative context labels now use immutable create/rename and scenario add/remove events in
  separate settings namespaces. Exact-current guards reject stale writes; disconnected assignments
  and concurrent rename branches converge across eighty duplicate/reordered deliveries; filtering,
  collision, and orphan checks fail closed. The product now creates and renames project labels and
  assigns/removes them on the selected scenario with exact-parent conflict refusal and bounded paging.
  Authentication, moderation, trusted clocks, and packaged remote interaction remain open.
  Evidence: `docs/audits/runs/SCENARIO-COLLABORATION-CONTROLS-2026-07-31.json`.
- MCP now advertises a fifteenth semantic tool, `create_scenario`. Research inspection returns a
  monotonic Yjs revision and rejects a read that changes during validation; scenario creation
  requires that exact revision and live project identity. Pure tests prove stale zero-write and
  branch creation, while Rust/stdio/live harnesses lock the route. Turn mutation, generation, and
  turn revision editing and scenario generation remain unavailable.
- The MCP scenario surface now has seventeenth-tool coverage: `add_scenario_turn` stores one
  explicit role/content turn and `revise_scenario_turn` retains attributed immutable revisions.
  Each mutation consumes the exact research revision from inspection or the prior mutation; stale
  add/revise tests leave turn history unchanged. The live harness chains create→add→revise and
  verifies turn/revision counts through inspection without invoking a model.
- The MCP scenario surface now includes an eighteenth tool, `cast_scenario_vote`. It chains the
  exact research revision, retains support/re-vote/withdrawal history, returns aggregate counts,
  and rejects stale calls without adding events. Identity remains unauthenticated and no UI or
  evaluation claim follows from the automation route.
- Three annotation tools bring MCP discovery to twenty-one. They create scenario/turn flags or
  notes, edit bodies, and resolve/reopen while retaining immutable lifecycle history. Edit and
  status changes require both the current research revision and exact annotation event; stale
  project or lifecycle calls add nothing. Bodies remain omitted from MCP readback and no UI,
  moderation, or authenticated-identity claim is made.
- Three shared-label tools bring MCP discovery to twenty-four. They create and rename labels, then
  assign or remove them from scenarios. Every call consumes the exact research revision; rename
  and follow-up assignment also consume their exact current event. Stale project or lifecycle
  calls add nothing. Event bodies remain omitted and no label UI, moderation, or authenticated-
  identity claim is made.
- MCP now advertises a twenty-fifth semantic tool, `restore_active_policy_version`. It requires
  the exact inspected target version, live document revision, and current immutable head, then
  reuses the product's rollback-aware restore transaction to replace exact semantic blocks and
  append a new child head. The packaged live harness checkpoints a temporary divergence, restores
  the earlier checkpoint, proves exact readback and healthy bounded inspection, and proves stale
  document/head calls add no version. P-28 stays `implemented_unverified`: this is one Windows
  profile with caller-supplied attribution, not authenticated identity, crash injection,
  Drive/WebSocket convergence, or two-install evidence.
- A clean-room public literature pass now constrains the adversarial-panel roadmap: preserve
  independent/minority artifacts, blind route identity, reverse judge order, audit frozen sources,
  compare against an equal-call baseline, and never treat agreement as truth. The source list,
  derived requirements, and falsification gates are in
  `docs/audits/LITERATURE-NOTES-2026-07-15.md`; it is requirements evidence, not a quality claim.

- The LAN collaboration follow-up makes the outbound agent an opt-in installed-app setting, stores
  only routing metadata/key-file path, restarts it on launch, and reaps it on disable, reconfigure,
  or shutdown. The repository host also supervises its primary packaged agent with bounded backoff.
  Three MCP tools expose exact bounded Drive catalog/share/join actions; share requires the current
  document revision and join refetches exact workspace/project/document identity before registration.
  Two explicit MCP reads now provide a bounded scenario traversal chain while broad inspection stays
  body-free: `read_scenario` returns one background plus ordered turn identity/head/tip metadata,
  then `read_scenario_turn_revision` returns one chosen selected-head, named, or indexed body. The
  two-minute physical harness now requires both nodes and all 46 current tools. It discovers the turn on
  both installations, reads both simultaneous scenario siblings, requires the same head/tip set,
  appends one exact all-parent reconciliation, requires the four-revision merge on both nodes, and
  rejects stale document and scenario writes with boolean-only output. Component, Rust, MCP, and synthetic host gates pass;
  S-07 stays `implemented_unverified` until this build is installed on both profiles and the physical
  harness produces its evidence record. Conflict-safe shared-project rename now appends
  content-addressed parent-linked title events, retains simultaneous siblings, exposes exact product
  and MCP reconciliation, and extends the physical harness with two-way propagation, stale rejection,
  and restoration. Its deterministic gates pass; packaged two-install execution remains open.
  Shared-project catalog refresh is now supervised end-to-end: selected and cross-workspace reads
  cancel after 12 seconds, run at most eight project-detail requests per root, keep roots serial,
  and fail before the 15-second live automation bridge budget. Rust proves cancellation drops stale
  work and the structural audit locks the MCP timeout ordering; real large-account/quota behavior
  remains unverified.
  Presence and non-Drive transports remain open.

- The app-owned LAN developer-host slice removes the primary PowerShell babysitting requirement. A
  Settings toggle now persists and supervises the embedded coordinator, starts it before the local
  outbound agent, and stops the agent before a graceful coordinator drain with a bounded kill-and-reap
  fallback. The coordinator adds a pairing-key-authenticated loopback MCP attachment; the repository
  host attaches to it without binding a duplicate server. A headless lifecycle harness proves wrong-key
  rejection, MCP negotiation, process exit, and release of both listener ports. Physical proof remains
  pending until this build is installed on both office computers.
- The outbound LAN diagnostics slice closes a false-positive status path: a living retry-loop process
  is no longer called connected. Rust consumes bounded sanitized handshake events, reports
  connected/retrying timestamps and counts, supervises crash restart every two seconds, and exposes
  an immediate reconnect command through the single typed frontend boundary. Focused Rust/UI tests
  and the production frontend build pass. The 2026-07-18 physical probe still found only
  `office-primary` on v0.1.19; `office-secondary` and the physical convergence gate remain open.

- The installed MCP onboarding follow-up closes the distinction between shipping a server and making
  it available to the actual assistant host. Syzygy can now explicitly register its exact local
  executable and its app-materialized LAN loopback attachment in Codex while preserving unrelated
  configuration. One Codex restart is still required by the host; after that, node discovery and
  probing belong to the assistant, not the person operating the two computers.

- S-06 now publishes a strict eight-feature network-boundary manifest, product Settings summary,
  complete production URL-origin classifier, adversarial redaction tests, sanitized proof artifact, and
  MCP discovery. It catches stale local-only copy and any new unclassified literal origin. Runtime packet
  capture, DNS/CDN behavior, SDK internals, and live paid-provider calls remain unproven, so the honest
  status is `implemented_unverified`. Evidence: `docs/audits/runs/NETWORK-BOUNDARIES-2026-07-20.json`.

- The adversarial workflow now has an explicit durable collaboration boundary. Completed jobs
  remain transient until `save_adversarial_review` stores the full canonical question, selected
  source excerpts, results, baselines, and content-free provider provenance in the existing Yjs
  discussions namespace against the exact research revision. `decide_adversarial_review` appends
  immutable exact-parent accept/reject events and never edits policy text. Identical peer archives
  converge; conflicting archives or decision branches remain visible and fail closed; hostile
  records and stale writes add nothing; routine MCP inspection omits all research and note bodies.
  Both archive and decision paths now commit first and then best-effort sign their exact retained
  body under the stored participant's unconflicted registered installation key. Product and MCP
  report signed-device or explicit unsigned attribution; signing failure never rolls back history,
  cross-author claims and changed retained bodies fail verification, and MCP returns the
  post-attribution research revision.
  The product now reuses that exact job and ledger: researchers select exact draft blocks, configure
  two to eight panel routes plus judge/baseline, see the deterministic total call count, cancel the
  bounded job, separately share full content, inspect frozen evidence/provenance/baselines, and append
  accept/reject history. Conflicts stay visible and no action edits the draft. This closes the
  headless plus product workflow implementation slice. Evidence categories now stay out of the
  DOM until opened and advance in deterministic 50-item pages. Remaining gaps include authenticated
  identity, packaged two-install interaction, live-provider proof, near-32-MiB decode/memory and
  usability evidence, benchmark quality, and a separate revision-guarded proposal/apply workflow.
  Evidence: `docs/audits/runs/ADVERSARIAL-PRODUCT-WORKFLOW-2026-07-30.json`,
  `docs/audits/runs/ADVERSARIAL-EVIDENCE-PAGING-2026-07-31.json`, and
  `docs/audits/runs/SIGNED-ADVERSARIAL-REVIEW-EVENTS-2026-08-11.json`.

- Scenario turn history now uses schema v2: every turn persists one selected head, every revision
  persists its parent set and source, and projection derives the complete acyclic tip set. Concurrent
  exact-parent edits remain visible siblings; ordinary edits stop until an exact all-tip merge is
  appended. The engine-free UI exposes explicit sibling selection without deleting alternatives,
  and MCP discovery now exposes 42 tools including `reconcile_scenario_turn`, revision-guarded
  `compact_drive_project`, exact-guard `retain_drive_title_history`, and bounded title-repair jobs. Valid v1 IndexedDB,
  Drive, project-archive, and scenario-pack histories migrate deterministically; malformed/future
  records fail before the first migration write. Headless domain, provider, archive, schema, Rust,
  stdio, and structural gates pass. A packaged physical two-install merge remains unverified and is
  required before this collaboration slice can move beyond `implemented_unverified`.

- **2026-10-28 — first passing physical two-install probe.** Both office machines now run
  v0.1.23 (darktower updated over SSH via silent NSIS install; pairing keys verified identical).
  The secondary's outbound agent runs as a Windows scheduled task (`SyzygyLanAgent`) to survive
  SSH session teardown, and its GUI was launched remotely with `lan_call office-secondary
  launch_syzygy`. The read-only physical harness passed for the first time:
  `{"passed":true,"mode":"read-only-probe","authenticatedNodes":2,"exactSharedIdentity":true}` —
  both installations resolve the same Drive workspace (`1ayhlbUS19jQ3fkZfqo0S84gXL7ybUosw`).
  The `--mutate` convergence gate (S-07) and the second-install Drive gate (S-01) are blocked
  solely by fleet-wide expired Drive refresh tokens (OAuth consent screen still in Testing →
  7-day token lifetime; links dated 07/14 and 07/17). Unblock: publish the consent screen to
  Production, re-link Drive on both installs, then re-run
  `scripts/lan-drive-live-harness.mjs --mutate` and `npm run test:drive-live`.
  New operational gotchas recorded in `DEVELOPMENT.md` (SSH job-object reaping, GUI-not-running
  probe failures, sanitized `invalid_grant`).

- **2026-10-29 — overnight hardening run; S-07 advanced to its final phase.** With fresh Drive
  auth, the physical mutate gate exposed and fixed five real defects in sequence:
  (1) same-named Drive update duplicates from the non-atomic push race (v0.1.24: deterministic
  lowest-id winner + recoverable self-healing trash); (2) permanently-dead providers after one
  transient connect failure (v0.1.25: capped-backoff retry); (3) quota-hostile 3-second polling
  that saturated Google's per-minute query-cost cap fleet-wide (v0.1.25: 30 s poll + 90 s quota
  backoff); (4) untimed reqwest clients in `google_drive.rs`/`google_auth.rs` that could hang
  sync forever on a dead socket (30 s timeouts everywhere); (5) a render feedback loop that
  reconnect-thrashed the provider ~14 times/second via an unstable `initialEditorState` prop
  (stable bootstrap callback + no-op title writes). New diagnostics: `read_active_project`
  returns `syncStatus`, `syzygy_status` returns the log tail, and provider initialize logs
  step breadcrumbs. Harness fixes: fresh revision before `replace_active_document`, and timing
  rescaled to the 30 s sync cadence (15 min ledger budget, 90 s propagation windows).
  Gate progress: title baseline, two-way shared-title renames, restore, and primary→secondary
  document propagation all **passed physically for the first time**. Remaining blocker at the
  time: after provider reconnects, the Lexical↔Yjs binding could detach — editors showed empty
  content and stopped applying remote updates while every update was verifiably present on
  Drive. (v0.1.25 released; both office installs run it.)

- **2026-10-29 (daytime) — binding-detach root cause found and fixed (defect #6).** The Drive
  provider emitted `'reload'` after **every successful sync**. Lexical's CollaborationPlugin
  reserves `'reload'` for a transport handing over a brand-new Y.Doc: its handler clears the
  editor *without writing to Yjs* (Lexical and the Y.Doc permanently diverge — later events
  sync deltas, not state), swaps the tracked doc for the event payload (here a junk
  `{transport,syncedAt}` object), and flips an internal `isReloadingDoc` flag that only a
  `'sync'` emit resets — which this provider sends once per initialize, i.e. on reconnect,
  explaining the reconnect correlation and the sequence resets. The doc-state change also
  triggers the plugin's binding-effect cleanup, destroying the binding root with no rebuild.
  Fix: routine syncs never emit `'reload'` (remote changes reach Lexical via `Y.applyUpdate` →
  `observeDeep` alone); regression test pins the behavior. The event had been emitted since the
  original Drive-share commit — previously masked by the reconnect-thrash (#5) rebuilding the
  binding nonstop. With the fix installed as v0.1.26 on both machines, **S-07 passed the full
  physical `--mutate` ledger** (two-way document mutation, concurrent Yjs merge, stale-revision
  rejection, shared-title ledger both directions, and the complete scenario suite —
  `docs/audits/runs/LAN-DRIVE-LIVE-2026-10-29.json`), and **S-01 passed on both installations**
  (141-file workspace, native Google-file canary answered by the bundled local model on each
  machine's own stored grant — `docs/audits/runs/DRIVE-LIVE-2026-10-29.json`, closing the
  July record's second-install limitation). Both capabilities are now `verified` in the ledger —
  the first two verified capabilities in the project.

- **2026-11-06 — ledger verification wave 1: twelve capabilities physically verified.** A
  scripted harness drove both installed applications through the authenticated LAN MCP control
  plane against the live shared Drive project and passed all 27 decisive checks on the first
  run (`docs/audits/runs/LEDGER-WAVE1-2026-11-06.json`): shared project identity (P-01),
  suggestion propose/decide without draft mutation (P-08), concurrent-edit convergence without
  text loss (P-12/P-13), scenario CRUD propagation with fail-closed guards (P-14), sibling
  reconciliation evidence carried from 2026-10-29 (P-15), per-participant idempotent votes
  (P-19), cross-install flag lifecycle (P-20), concurrent label rename with retained branches
  (P-21), immutable content-addressed versions and restore-as-new-head across installs
  (P-27/P-28), and research-content-free diagnostics (P-32). P-29 followed the same day: with the engine off, a save on the installed app produced the exact deterministic change note (ENGINE-OFF-CHANGE-NOTE-2026-11-06.json).

- **2026-11-06 — ledger verification wave 2: packaged pointer/keyboard gates closed by real UI
  automation.** The installed GUI was relaunched with a WebView2 remote-debugging port
  (`WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS=--remote-debugging-port`), and a CDP harness dispatched
  REAL mouse and keyboard events into the packaged app — no DOM shortcuts for the interactions
  under test — while the LAN control plane asserted convergence on the second install. All ten
  checks passed (`PACKAGED-UI-WAVE2-2026-11-06.json`): P-05 (pointer chip insert, stable-ID
  serialization), P-06 (pointer spotlight embed, packaged Undo/Redo, two-install propagation),
  P-10 (Alt+Shift keyboard reorder and pointer Move control), P-34 (outline derived live from
  headings). 19/42 verified at the time. Wave 3 followed the same day via the same pattern (PACKAGED-UI-WAVE3-2026-11-06.json): P-23 (Settings rename preserves historical attribution under one participant identity), P-02/P-03/P-09 (typed formatting fixture, reload round trip, cross-install convergence) — 23/42 verified at that point. Wave 4 closed P-35 (PACKAGED-UI-WAVE4-A11Y-2026-11-06.json): all six themes apply with WCAG AA contrast on every measured sample (min 4.95), prefers-reduced-motion freezes the steady-state tip-rotator animation through the global a11y.css rule, and real Tab events traverse the packaged UI (skip link included) with no trap — 24/42 at that point; wave 5 closed P-24 (typed proposal applied through the real suggestion card to the exact unchanged draft, drifted draft refused — PACKAGED-UI-WAVE5-P24-2026-11-06.json) — 25/42 verified. Run finding: inline [suggestion:<id>] editor anchors are local to the proposing installation; the shared proposal/decision records are the replicated surface. Wave 6 went dual: the darktower agent task now runs under a wrapper that sets the debugging port, an SSH tunnel exposes it locally, and BOTH installed GUIs were driven concurrently by real input — P-04 (concurrent heuristic creation converged into both real UIs) and P-18 (cross-install attributed example add/remove lifecycle) are verified (DUAL-PACKAGED-UI-WAVE6-2026-11-06.json) — 27/42. Wave 7 stood a y-websocket relay on the LAN, switched a real project local→websocket through the product controls, joined it on the second install via the product invitation form, and proved ~15 ms realtime convergence, live presence, and ghost-free disconnect cleanup (WEBSOCKET-PHYSICAL-WAVE7-2026-11-06.json): P-11 and S-05 verified — 29/42. Wave 8 (2026-12-05, DUAL-PACKAGED-UI-WAVE8-2026-12-05.json) closed the portable-interchange trio with both signed 0.1.27 installs: a branchy project (two child scenarios, a thrice-revised turn) was exported through the product serializers via the read-only MCP export tools, a byte-flipped copy failed closed on the envelope checksum, the genuine archive imported through the packaged UI on the second machine while an outbound firewall rule (by remote IP) observably severed every path to the primary, and the branch graph verified identical after the cut lifted; the CC0 sample pack imported through the validated plan flow, a malformed pack failed closed with zero writes, and the exported pack re-imported cross-install into a fresh project (the plan dedupes identical scenarios by design) — P-22, P-33, and S-04 verified, 32/42. The CDP relaunch pattern is the packaged-UI verification tool;
  remaining UI-bucket gates (websocket transport
  switch for S-05/P-11) can now be driven the same way. The audit's truthful-status pins
  moved in the same commit. Also: release CI's `macos-14` image was retired by GitHub (jobs
  cancelled at queue time), fixed to `macos-15`; v0.1.26 stayed an unpublished draft, superseded
  by the v0.1.27 tag. Wave 9 (2026-12-05, `PACKAGED-UI-WAVE9-2026-12-05.json`) closed the live
  generation trio on the signed 0.1.28 install with the real bundled engine: the ModelBar toggle
  started the local engine, the packaged generator produced an attributed model variant
  (sourceKind/providerId/modelId/runId/author all recorded), the Regenerate control appended a
  second variant whose `parentRevisionId` is exactly the first revision with the original intact,
  and the Edit → Save revision form stored a human revision with author identity, exact parent,
  and untouched model history — P-16, P-17, and P-07 verified. The wave's first run also exposed
  and fixed a real product defect: scenario-detail DOM duplicated on every shared write because
  two adjacent prop elements shared one React key (plus a secondary synchronous-setState-from-Yjs
  tearing class, both documented in `DEVELOPMENT.md` gotchas and asserted by the wave evidence,
  which requires the generator section count to stay at one). The engine was stopped through the
  product toggle after the run and the VRAM release is recorded in the evidence. Wave 10
  (2026-12-05, `PACKAGED-UI-WAVE10-2026-12-05.json`) closed the evaluation trio on the same
  signed 0.1.28 install with the bundled engine doing every generation: a heuristic check run
  through the packaged checker landed one shared verdict with rationale, uncertainty, and a
  citation whose span the harness independently re-verified against the exact policy snapshot,
  and cancelling a running check added nothing (P-26); a paused rerun queue bound to an
  immutable policy version was started, paused mid-generation (INTERRUPTED attempt preserved),
  resumed to completion, and a second queue survived a hard kill of the app process tree
  mid-item — the relaunched app showed durable progress, auto-resumed, and completed with the
  pre-crash item's run id byte-identical (P-30); the comparison panel derived the exact
  transition matrix from the two completed queues, exported verifiable JSON through the
  OS-native save dialog whose sha256 recomputes from its own payload and matches the UI
  checksum, and re-comparison was deterministic (P-31, artifact committed as
  `PACKAGED-UI-WAVE10-COMPARISON-2026-12-05.json`). The wave's first run exposed and fixed two
  real product defects in the local structured-output path: the engine fenced its JSON in
  markdown (fixed with decode-time `response_format` json_schema grammars, which llama.cpp
  compiles to GBNF so fences and schema violations cannot be emitted at all) and model citation
  offsets were unreliable arithmetic (fixed by recomputing spans from verbatim quotes in code,
  fabricated quotes still failing closed) — both documented in `DEVELOPMENT.md` gotchas with
  regression tests. Run finding for the roadmap: a killed GUI orphans its llama-server child;
  the relaunched app adopts the listening port but its toggle cannot stop a process it did not
  spawn — orphan-engine adoption for lifecycle control is a candidate. Wave 11 (2026-12-05,
  `PACKAGED-UI-WAVE11-2026-12-05.json`) closed P-25 with a zero-leak hostile-network gate: the
  installed exe honors the standard `HTTPS_PROXY` environment variable, so the harness pointed it
  at a dead-end local proxy sink and produced five hostile outcomes physically — no-key preflight
  (honest Settings error, zero connects), declined native disclosure (disclosure-required, zero
  connects), in-flight cancellation through the product control (one stalled CONNECT with zero
  payload bytes past the proxy header, so the key and research content never left the machine),
  the native 60-second timeout, and a refused-transport failure — every one surfacing truthfully
  in the product status with zero shared archives, an untouched draft, and a recoverable panel.
  The placeholder key was stored and removed through the product Settings; no real key and no
  engine were involved. The fragmented/malformed/overflow stream cases remain covered by the
  headless per-provider conformance suites because the packaged endpoints are deliberately not
  configurable. Wave 12 (2026-12-05, `PACKAGED-UI-WAVE12-2026-12-05.json`) closed S-06 by
  turning the same proxy into a logging CONNECT relay (plain byte piping, no TLS interception,
  only host:port observed) and adding an independent webview witness through the CDP Network
  domain: four trace windows on the signed 0.1.28 install showed boot, a full local research
  workflow, and a REAL bundled-engine generation each producing zero remote connections (the
  generation's only traffic was the loopback engine port, physically grounding the "Loopback on
  this computer only" copy), while the manual disclosed update check produced exactly two hosts —
  github.com and release-assets.githubusercontent.com, the latter an observed-drift finding now
  listed explicitly in the manifest's updates boundary (it falls under the documented unpinned-CDN
  limitation; the manifest moved to `verified` and the proof was regenerated in the same commit).
  The opt-in crash-report boundary stayed silent throughout as the negative control. Scope stated
  honestly in the evidence: the relay witnesses the app's native egress and CDP the webview;
  OS/WebView2-runtime background traffic is outside both, matching the manifest's packet-capture
  limitation. Wave 13 (2026-12-05, `PACKAGED-UI-WAVE13-2026-12-05.json`) closed S-02 with a
  stale-mirror tripwire that needed no credential handling and no Drive mutation: the mirror
  (Tauri `document_dir()/Syzygy` — the OneDrive-redirected known Documents folder on this
  machine, a July fixpoint of five files) had every local mtime backdated to 2000-01-01, making
  every remote copy strictly newer, so ANY eager download would surface as a changed file. Boot
  produced zero egress and touched nothing; a direct-access window drove the two heaviest
  non-Sync Drive surfaces in the packaged UI (the auto-running shared-project catalog, which
  found both wave-7/8 shared projects, and the workspace-discovery picker) producing 82 KB of
  observed download-direction googleapis traffic while every stale file kept its backdated
  mtime — metadata flowed, content did not land; the product's ☁ Sync control then re-downloaded
  exactly the five stale files (flash `✅ Synced ⬇5 ⬆0`, matching disk) and its mtime pinning
  restored the original July timestamps, making the run self-cleaning. Run findings: the mirror
  path follows the Windows known-folder redirect into OneDrive (a harness watching
  `%USERPROFILE%\Documents` literally sees nothing), and the catalog auto-runs on opening the
  Drive home, so its Refresh button reads "Checking…" at first paint. Wave 14 (2026-12-05,
  `PACKAGED-UI-WAVE14-2026-12-05.json`) closed S-03 — the last open capability — by making the
  signed install's PROFILE virgin (both `com.penumbra.syzygy` app-data folders moved aside, then
  restored byte-for-byte afterward) and walking the real first run: the app booted into the
  SetupWizard with ZERO egress until the user's explicit download choice, the wizard's own
  control downloaded Gemma 3 4B (2.49 GB, exactly two hosts: huggingface.co metadata plus the
  us.aws.cdn.hf.co CDN that served the weights — an observed-drift finding now listed in the
  manifest's model-downloads boundary), the engine started from the fresh download, and a real
  Ask generation returned a 1,268-character answer with zero remote connections and loopback-only
  webview traffic — no API key existed anywhere in the profile. Run finding: a virgin profile has
  no Ask thread, so the Ask surface shows a "+ New ask" empty state before any composer exists.

## 2026-12-05 — the sources surface opens the editor lane

With the ledger complete and v0.1.28 shipped, work moved to the roadmap's editor lane. The target
architecture's `sources` surface now exists. `researchSourceModel.ts` is a new shared research
domain: immutable create/edit/archive/restore events in peer-namespaced settings buckets with
exact-parent revision guards, deterministic concurrent projection, replay idempotency, and
fail-closed collision/hostile-record inspection — reusing the reserved settings collection, so no
save-shape migration. `SourcesPanel.tsx` is the product registry (bounded add/edit/archive/restore
with exact-current-event guards, 50-item paging, integrity gating, and explicit copy that Syzygy
stores only the typed citation and never fetches a locator). `nodes/SourceReferenceNode.tsx` is the
fourth original inline research node: a stable-ID citation chip whose semantic/automation form is
`[source:<stable-id>]`, projected live (title, missing, and archived states) from the same project
Y.Doc, and round-tripped by the automation inline parser beside `[scenario:…]`. Research-state
inspection adds body-free source counts/metadata (locators and notes stay out). Verified in the dev
app end-to-end: add → cite → archive (chip flips archived, toolbar select empties) → restore → edit
(live title propagation to chip and toolbar) → reload (registry and chip persist through IndexedDB
reopen). Every follow-up in this lane is now closed: the source-event attestation resolver and the
per-source citation counts landed 2026-12-14, and the packaged two-install interaction passed
physically on 2026-12-15 (both below).

## 2026-12-14 — local-AI suggestion task (first workspace-AI increment on the bundled model)

The research-workflow lane gained its first generation task that runs end-to-end on the bundled
local engine with no account or key: **Suggest with local AI**. A survey of the existing routes
showed scenario generation, heuristic checks, and scenario evaluation were already properly
engineered for the local model (decode-time `json_schema` grammars, temperature 0 for judgments,
one repair attempt, bounded budgets, injection-resistant snapshots), while the suggestion lifecycle
(P-24) had human proposals only and the draft-review surface was remote-only — contradicting the
product's own thesis. `suggestionGeneration.ts` is the bounded contract (frozen semantic draft
snapshot + suggestion-excluding policy fingerprint + researcher direction; exact output envelope;
commit recomputes the live fingerprint so a draft edited mid-generation is a zero-write failure).
`suggestionGenerationRuntime.ts` is the local-only adapter, reusing the Aphelion-derived generator
discipline (single-artifact output contract, fence stripping) over `streamChat`. The committed
proposal carries `model · local · <model> · run <id>` provenance and enters the untouched human
decide/apply path, so accepted AI work stays attributed to its human accepter. The toolbar control
stays visible-but-disabled with honest copy when the engine is off, and exposes cancellation.
Open follow-ups: a local route for the draft-review/discussion surface (today remote-only), and
remote adapters for the suggestion task behind the same contract (both closed later the same
day, below).

## 2026-12-14 — the Local perspective closes the review gap

The draft-review surface no longer requires an API key. `localResearchTask.ts` is the bundled-engine
review contract (fingerprinted frozen draft snapshot, injection-resistant instruction, bounded
cancellable run), and `LocalResearchReview.tsx` is the **Local perspective** panel above the Remote
perspective — same question, same transient-until-shared discipline, no account. Sharing writes an
immutable archive through `localReviewHistory.ts`, a sibling of the provider-review domain under its
own `local-review:v1:` namespace: the provider schema fixes the four remote provider IDs, and a new
provider there would have broken older peers' fail-closed history inspection, so local archives get
their own strictly parsed, hash-chained, conflict-surfacing, revision-guarded domain that old builds
simply never read. Research-state inspection aggregates the new domain's counts and issues
(bodies omitted). The verified Remote perspective surface is untouched. Local archives were saved
without device attestation in this increment — extending the closed Rust attestation event-kind list
was one shared follow-up with source events (closed later the same day, below) — and the
suggestion-task remote adapters stay open.

## 2026-12-14 — local-review and source events gain device attestation

The closed Rust event-kind list in `collaboration_identity.rs` now accepts `local-review` and
`source`, closing the shared follow-up from the Local perspective and sources increments. The whole
chain is wired, not just the signer: the TS kind union and the attestation ledger's `EVENT_KINDS`
match the Rust list, `localReviewHistory.ts` exposes the `archive:<runId>` attestation locator and a
canonical-JSON base64url event hash over the verified archive, `researchSourceModel.ts` exposes
exact retained-event readback and a versioned canonical event hash, and
`researchEventAttribution.ts` resolves both kinds (local-review archives from discussions, source
events from settings) so research-state inspection verifies their attestations like every other
kind. The Local perspective attests after each share and reports the signed/unsigned outcome with
the same honest copy as the provider panel; the Sources panel attests after each
create/edit/archive/restore and states the outcome in a status line. Attribution failure never
rolls back an archive or a source event. Remaining in this lane at the time: suggestion-task remote
adapters (closed the same day, below).

## 2026-12-14 — the suggestion task gains remote adapters behind the same contract

The suggestion-generation contract is no longer local-only: `SuggestionGenerationProviderId` covers
the bundled engine plus the four remote providers, and `suggestionGenerationRuntime.ts` adds a
remote adapter that maps the same frozen request (draft snapshot, suggestion-excluding fingerprint,
researcher direction) into one `research.suggestion` call through the native `provider_generate`
command. Nothing about provider governance was re-implemented: Rust keeps the per-send disclosure,
OS-vault key access, transport validation, and content-free run record it already owns for remote
reviews; `valid_task_type` already accepted the new dotted task type, so no Rust change was needed.
The adapter fails closed on provider errors, refusals, empty text, and any tool continuation (none
are ever defined for this task), and cancellation flows through `provider_cancel`. Committed
proposals carry the provider's own provenance and a per-route model author (`model-openai` and
friends) through the unchanged decide/apply lifecycle and the existing `suggestion` attestation
kind. The toolbar control keeps the local model as the named default; a remote route shows a
provider/model picker and in-control disclosure copy before the native dialog ever appears. The
zero-write drift guard and the human reviewer attribution are identical on every route.

## 2026-12-14 — the Sources panel shows per-source citation counts

`countSourceCitations` in `researchSourceModel.ts` counts semantic `[source:<stable-id>]` markers
with the exact automation inline-parser pattern, so citation chips and typed citation forms count
identically and malformed or overlong IDs never match. `SourcesPanel.tsx` reads the live automation
editor's semantic text, recomputes on the shared document's coalesced revision, and states each
source's count plainly (`cited <n>× in the draft` / `not cited in the draft`); when no live editor
is mounted the count is unknown and omitted rather than rendered as a false zero. This closes the
per-source-count follow-up from the sources increment; packaged two-install interaction remains the
one open item in that lane.

## 2026-12-15 — packaged two-install sources interaction verified on signed 0.1.29

Release 0.1.29 was cut for this gate and both physical installations took it through the product's
own disclosed in-app updater (manual check → signed download → self-relaunch), re-proving the
release channel from 0.1.28 on real hardware. The decisive run
(`docs/audits/runs/PACKAGED-UI-WAVE15-SOURCES-2026-12-15.json`, nine checks, all passed) drove the
primary packaged UI with real CDP pointer and keyboard events and reached the second machine only
through the encrypted LAN MCP control plane, with the live shared Drive proof project carrying
convergence: a typed-and-clicked source add listed the source with the honest `not cited in the
draft` count and an explicit attribution status (unsigned on this unregistered-device project —
`signing-or-registration-unavailable` — reported plainly, history unchanged); the record converged
to the second installation with the exact id, title, and current event; a pointer toolbar citation
flipped the live count to `cited 1×` and serialized the exact `[source:<id>]` marker; the second
installation appended its own citation through the revision-guarded document write and the primary
panel's live count rose to `cited 2×` from a remote edit; and a pointer archive converged back as
a recoverable archived record with both events intact. This closes the sources lane's last open
follow-up. Registering installation devices in shared projects so source attestations can sign
(rather than fail closed) was verified physically the next day (see 2026-12-16 below).



## 2026-12-16 — shared-project device registration verified; source attestations sign

Wave 15 recorded its attestations honestly unsigned because the proof project had no registered
devices — the product's registration flow existed but had never been physically exercised. Wave 16
(`docs/audits/runs/PACKAGED-UI-WAVE16-DEVICE-REGISTRATION-2026-12-16.json`, nine checks, all
passed) closed that: on a fresh Drive-shared project whose directory showed zero registered keys, a
real CDP pointer click on the product's "Register this device in project" control stored the
installation's Ed25519 key as an unconflicted registered-device record; the registration converged
to the second physical installation and independently re-verified there; a typed-and-clicked source
add then attested SIGNED — the panel attribution named the registered key fingerprint and
disclaimed human identity ("an installation key, not a person") — with the attestation retained in
a healthy ledger under that key; a pointer archive attested its own event too; and both signed
attestations converged to the second installation, whose inspection re-resolved the live event
hashes and re-verified them with zero invalid records. The wave also promoted the packaged-UI
harness into the repository (`scripts/packaged-ui-cdp.mjs`, `scripts/packaged-wave-lib.mjs`,
`scripts/packaged-update-via-cdp.mjs`, `scripts/packaged-wave16-device-registration.mjs`), so
future waves run from committed, documented drivers — see `docs/DEVELOPMENT.md` § "Packaged-UI
wave harness".

## 2026-12-16 — two-install Drive convergence/reconciliation/title ledger rerun on signed 0.1.29

The full `lan-drive-live-harness.mjs --mutate` ledger passed on the current signed installations
(`docs/audits/runs/LAN-DRIVE-LIVE-2026-12-16.json`, sixteen booleans, all true), closing the
LAN-MCP honest-limit note that required a rerun on a build exposing the complete ≥46-tool native
catalog: exact shared project identity; guarded shared-title rename primary→secondary, stale-guard
rejection, rename back secondary→primary, and restoration of the original title; bidirectional
guarded document appends with deterministic concurrent merge and stale-revision rejection; and the
scenario lane — turn creation, simultaneous revisions with both exact sibling bodies read back from
both nodes under one selected head and complete two-tip set, explicit all-parent reconciliation to
one four-revision merged head on both installations, and stale follow-up rejection. No product
defects were found or fixed to reach this pass. An initial attempt failed closed at the first
rename because the harness started while the freshly launched primary was still connecting its
Drive provider — recorded as a harness-sequencing note, not a product defect. Large-account
catalog latency and real-Drive update/title compaction plus interruption repair remain the lane's
open evidence.

## 2026-12-16 — large-account catalog latency measured at a 24-project live catalog

`scripts/drive-catalog-latency-harness.mjs`
(`docs/audits/runs/DRIVE-CATALOG-LATENCY-2026-12-16.json`, five checks, all passed) grew the live
Drive workspace from 12 to 24 shared projects through the product's own guarded share flow, then
measured the supervised reads on both physical installations: five timed samples each of the
shared-project catalog (~3.4-4.5 s) and the explicit discovery inspection (~3.1-3.6 s) on the
primary, and the full identity set converging to and listing identically from the second
installation (~4.6 s) — every read inside the 12-second Rust cancellation deadline, complete and
untruncated (the diagnostic bound is 200). Share cost at this scale stayed ~5-7 s with one
quota-shaped fail-closed transient; rapid-fire sharing saturates Drive's per-minute quota and fails
closed with a sanitized error, so the harness paces shares 15 seconds apart. Honest scope: this
measures a 24-project catalog, not a multi-hundred-project account, and the 200-project truncation
bound remains unexercised. Real-Drive update/title compaction plus interruption repair stays the
lane's open evidence.

## 2026-12-16 — real-Drive update/title compaction and interruption repair verified

`scripts/drive-compaction-repair-harness.mjs`
(`docs/audits/runs/DRIVE-COMPACTION-REPAIR-2026-12-16.json`, seven checks, all passed) exercised
the maintenance lane on live Drive. A dedicated shared project accumulated five guarded title
events and four pushed document updates; `retain_drive_title_history` appended a canonical
snapshot and recoverably archived all five title records with zero failures. Then the decisive
interruption: a compaction was fired and the packaged GUI was force-killed ~400 ms in — the call
failed closed, and after relaunch the document text and title were byte-identical; the compaction
rerun completed with exact accounting (seven update records before, six recoverably archived, one
active snapshot after, zero failed moves), and the bounded background title-repair inspection
reported a canonical recoverable graph (repair not required, zero invalid archived or quarantined
records). The aged live proof project then took retention and compaction over its real
accumulated history (fifteen retained title events, a 50 KB canonical document snapshot) with the
document text and title unchanged, and a secondary-installation append converged to the compacted
primary — two-way sync alive after compaction. Honest observations recorded in the run: a
synchronous `compact_drive_project` over a large backlog can exceed the live bridge's 15-second
response budget and fails closed ("did not answer in time") while completed Drive moves persist,
so a bounded retry resumes and completes — the proof project's backlog archiving physically spanned
one timed-out run plus one completing run; a freshly shared project rejects title maintenance with
an explicit "not ready for maintenance" error until its provider registers, and the harness
tolerates both fail-closed windows with bounded retries.

## 2026-12-16 — release 0.1.30: relay login tokens that start with `-` or `_`

The packaged relay-policy gate (still in progress) found that the installed 0.1.29 app could create
a self-hosted room its own host could never join. Relay room IDs, member IDs, and capabilities are
random base64url, so about one in thirty-two starts with `-` or `_`. The relay registry and every
TypeScript validator accept that, but `collaboration_identity.rs` checked them with the rule for
readable record IDs, which requires a leading letter or digit. Signing then failed with
"Collaboration identity claim is invalid" on every attempt. With three such values in each login,
about 9% of new managed rooms were affected. The earlier fixtures all used readable prefixes such as
`room_` and never exercised it. Relay tokens now have their own validator matching the registry, and
a regression test covers every leading-character class across the access, administration, decision,
and approval claims. Existing affected rooms recover without being recreated once every installation
involved, including the relay host, runs 0.1.30.

The same release corrects a Rust contract test that still expected the network-boundary manifest to
be `implemented-unverified` after wave 12 promoted it. That stale assertion had kept CI red on `main`
since 2026-12-05, including for the 0.1.29 release commit.

Known issue, not fixed in 0.1.30: when a remote administrator rotates its own credential, the open
project keeps the old one and goes offline. The live provider is keyed only by relay endpoint and
room, so it is not rebuilt when the credential changes. Local edits and the signed decision are
kept, and reopening the project reconnects and synchronizes them. Fixed in release 0.1.32 (next
section).

## 2026-12-18 — fixed: rotating your own relay credential took the project offline

The fix shipped in release 0.1.32.

Any installation that rotated the credential it was itself connected with went offline until the
project was reopened. That covered both a remote administrator and the relay host's own admin.
The relay rejected the old capability, and the open editor never picked up the new one. Lexical's
`CollaborationPlugin` builds its provider once per mount, and the editor was keyed only on
endpoint and room. One `projectTransportKey` now keys the editor. For a relay binding it includes
member, role, capability generation, enrolled device, and a non-secret fingerprint of the
capability. A changed credential therefore remounts the editor, which reconnects with the
credential now in the store. The signed decision is already queued to IndexedDB before the store
changes, so the remount keeps it, exactly as reopening did.

Verified on this PC with the relay host's admin rotating its own credential through the real
**Rotate / recover** control. On the installed 0.1.29, the project showed "offline copy
available" for the full 30-second watch. On a packaged build of the fix, the editor remounted and
stayed live throughout, at generation 2. A store-level regression test covers the key: it changes
for each part the provider sends or signs, not for an expiry-only change, and it never contains
the capability itself. The test fails on the old key.

The two-install relay policy gate then passed on 2026-12-28, with both machines on the signed 0.1.32
Windows build (`scripts/packaged-relay-policy-gate.mjs`, evidence
`audits/runs/PACKAGED-RELAY-POLICY-GATE-2026-12-28.json`). All 17 checks passed. That includes the
leg that had failed on 0.1.29: after the remote administrator rotated its own credential, its
installation-signed decision reached the relay host's shared history. The quorum legs also passed.
A 2-of-2 policy refused the remote mutation without a bundle and at 1 of 2, and a 1-of-1 policy
held by the remote installation let it through relay-side verification. The relay host remains
emergency local authority, so a quorum with the host as co-signer is still covered only by the
headless relay soak.

Found while running it: in a 1400×900 window, a relay-hosted project's controls panel (828 px)
left the editor column about 60 px tall. The sticky formatting toolbar wrapped to 340 px in that
column and covered the device directory's **Register this device in project** button, so it could
not be clicked. The gate ran with enlarged windows; see the evidence's `operatorNotes`. Fixed on
`main` the same day, for the next release. The controls between the header and the editor now
share one region capped at 42vh that scrolls on its own. The toolbar is pinned only in editor
columns wider than 760 px.

Checked on a packaged build at the default 1400×900 window on the gate's relay-hosted project:
the controls region took 378 px and scrolled its 1069 px of content, the editor grid got 392 px,
and the toolbar was unpinned. The device directory, this installation's **Rotate / recover**, and
the editor text were all clickable. Maximized (2560×1392), the 1400 px editor column kept the
pinned toolbar and the grid got 677 px, up from 434. Still open: in that wide column the pinned
toolbar is 213 px tall, about a third of the column.

## 2026-12-28 — fixed: Drive mirror sync was not isolated per account and workspace

Found in a source review on 2026-12-18; no transfer was observed. Every Google account and
workspace shared one optional mirror folder, `<Documents>/Syzygy`. Sync uploaded every local file
missing from, or older in, the *currently selected* workspace. After switching workspace or account,
files left there from the previous one could therefore be uploaded into the new one. Closing the
document dialog triggered that sync for any knowledge folder ending in `Syzygy`. The saved
workspace choice also did not record its account. A newly linked account could reuse the previous
account's workspace if it had access to that folder.

On `main` for the next release:

- Each account and workspace has its own mirror, `<Documents>/Syzygy Drive/<account>/<workspace
  id>`, outside the old folder. A `.syzygy-mirror.json` marker names its owner. Sync refuses a
  folder whose marker names anything else, or one that holds unmarked files. The marker is never
  synced either way.
- The saved workspace records its account. Another account must choose a workspace again.
  Pre-binding choices are adopted by the account linked when they are next read.
- Just before uploading, sync rechecks the account and workspace. Only the bound folder's own
  files can be uploaded.
- The old `<Documents>/Syzygy` is left untouched and never synced. **Sync** says so while it still
  holds files, so they can be moved by hand.
- The document dialog syncs only when its folder is exactly the current mirror.

Verified offline with synthetic files only; no Drive account was used. Rust tests cover:
- separate folders per account and workspace;
- refusal of other or unmarked folders;
- an upload set after a workspace or account switch that never includes the other workspace's or
  the old folder's files;
- account-bound workspace choices.

Vitest covers the exact-folder check for the document dialog.

## 2026-12-18 — fixed: local AI could not be unloaded and the app would not close

Reported by Wes on the installed 0.1.29 app: the **LOCAL AI** switch did not unload the model, and
closing the window was refused with "Local AI did not finish closing". The running `llama-server`
had been started by an earlier Syzygy process that no longer existed (most likely the one
`scripts/drive-compaction-repair-harness.mjs` force-ended on purpose; a crash or Task Manager does
the same). Each window only knew the engines it had started itself, but the shutdown check waited
for the engine's port to close, so a leftover engine blocked the switch, model changes, and closing.

The fix shipped in release 0.1.31:

- On Windows every helper process Syzygy starts (text and vision engines, the app-managed relay,
  the LAN connection, the developer network, the LAN agent's local MCP) joins a kill-on-close job
  object, so Windows ends it when Syzygy exits for any reason.
- At startup, and whenever the port is still busy after Syzygy's own engines stop, Syzygy stops
  leftover engines from an earlier session. It matches the exact engine executable path and
  requires the starting Syzygy to be gone; engines of this window or of another open Syzygy window
  are never stopped, and other programs on the port are named as such rather than killed.
- A shutdown that cannot be confirmed no longer traps the user: closing explains the problem and
  offers **Close anyway** or **Keep open**. The collaboration-service check uses the same prompt.

Verified on a packaged build with the GPU hidden from the engine: a leftover engine with a dead
parent was stopped at launch; force-ending the app stopped its engine and relay within 3 seconds
and freed both ports; the switch unloaded the model; a normal close exited and stopped the relay;
and with another program holding the port, closing showed the prompt and **Close anyway** exited
and stopped the relay. Rust tests cover the job mechanism, the ownership rule, and an exact-path
reclaim that leaves both this process's own engine and the same program at another path running.
Limit: on macOS and Linux helpers are not yet tied to the app's lifetime and leftover engines are
not reclaimed; only the **Close anyway** prompt applies there.

## Current completion snapshot

The machine-readable end-goal ledger currently contains **42 capabilities**: **all 42 are
`verified`**, none `implemented_unverified`, none `planned` — S-01 and S-07
(2026-10-29), then the wave series through 2026-11-06 (see above), P-22, P-33, and S-04
(2026-12-05), P-07, P-16, and P-17 (wave 9, 2026-12-05), P-26, P-30, and
P-31 (wave 10, 2026-12-05), P-25 (wave 11, 2026-12-05), S-06 (wave 12, 2026-12-05), S-02
(wave 13, 2026-12-05), and finally S-03 (wave 14, 2026-12-05), every one physically verified
in the installed application(s) through the LAN MCP control plane and CDP-driven packaged UI.
MCP onboarding improves operability and automated testing but does not close a
research-workflow capability by itself. The definitive contracts and gates remain in
`END-GOAL-PLAN.md` and `docs/audits/CAPABILITIES.json`.

## Next (in intended order)

Shared-folder Ask now uses remote-first Drive retrieval, including native Google
Docs/Sheets/Slides export. The local mirror remains available through explicit Sync so
collaborators are not required to download large project folders.

1. **Continue the Penumbra collaborative editor independently**:
   - Exact-version Lexical/Yjs packages and the initial provenance gate are now in place; continue
     authoring every node, plugin, command, schema, test, and UI here.
   - Keep domain and provider interfaces independent from editor, Drive, and AI vendors.
   - Design target: the "research editor" panel of the approved mockup (version rail,
     evaluation panel, mono metadata stamps).
2. **Certify the open research platform boundary** — the first OpenAI fake-server/key-canary
   request/stream/control gates, Windows credential-vault canary, native disclosure, provider
   settings/task workflow, scoped OpenAI/Anthropic/Gemini/xAI streaming event bridge, and bounded
   custom proposal normalization, safe-subset schema-validation proof, and the narrowly authorized
   native exact-source locator loop have landed; next add opt-in live/provider-policy evidence and
   a general capability/authority design before any broader tool-result loop.
   Build the adversarial benchmark before claiming panel quality. The no-authority component host
   now composes user-selected session packages with project-only grants and shared human proposal
   review. Exact retained proposal and decision events now receive best-effort registered-device
   attribution with explicit unsigned fallback and cross-author/tamper rejection. Publisher-signed
   local install/disable/upgrade/rollback with exact startup re-verification and dual-signed
   sequential publisher-key rotation has now landed. Next add a useful independently built
   third-party artifact and publisher identity/reputation/revocation/recovery before
   introducing any capability-bearing world.
3. **Harden collaboration beyond the first Drive transport** — append-only Yjs Drive sharing,
   share/join UI, deterministic partition convergence, a real Drive canary, persistent outbound LAN
   agents, guarded MCP catalog/share/join tooling, and exact scenario sibling reconciliation have
   landed. Snapshot-first bounded compaction is now an explicit product and MCP action: it archives
   only applied records into a recoverable Drive folder, keeps concurrent/partial records active,
   and has clean-install convergence and retry fixtures. Conflict-safe shared rename has also landed
   as a bounded append-only event graph with visible siblings, stale-draft refusal, exact all-tip
   reconciliation, product/MCP controls, and a two-way physical harness extension. Shared-title
   retention now canonicalizes the complete validated graph into an immutable content-addressed
   snapshot before recoverably archiving observed title events/superseded snapshots; exact guards,
   concurrent children, partial retry, 200-record/eight-request movement, 5,000-event/4-MiB bounds,
   product counts, and a dedicated MCP action are headlessly covered. Retained-title recovery now
   inspects active, archived, and quarantined history under an exact content fingerprint, reconstructs only the
   maximal parent-complete graph, appends its canonical snapshot before any move, quarantines invalid
   active records without deletion, leaves invalid archive/quarantine records untouched while allowing
   later-valid parent-complete quarantine to re-enter a canonical snapshot, and exposes four-slot
   30-second-heartbeat background jobs to MCP so the 15-second live bridge never owns the mutation.
   The first self-hosted non-Drive protocol/provider spine has now landed separately: stable-Yjs-13
   `y-websocket` is composed with local IndexedDB and live awareness behind the provider-neutral
   capability contract. A real two-client loopback harness proves relay restart, partition
   convergence, awareness propagation, stale-presence cleanup, and process reaping without claiming
   relay persistence. The packaged two-install Drive convergence/reconciliation/title harness was
   rerun and recorded on the signed 0.1.29 installs on 2026-12-16 (see below), large-account
   catalog latency was measured the same day at a 24-project live catalog (see below), and
   real-Drive update/title compaction plus interruption repair passed the same day (see below) —
   closing this lane's named evidence list. Remaining hardening (cross-account share, presence,
   non-Drive transports at scale) stays as stated elsewhere. WebSocket bindings now persist through store v7; explicit advanced product
   controls create/join/leave bounded v1 legacy, v2 managed-member, v3 expiring/rotatable bearer,
   and v4 device-bound invitations; connection state is visible, offline
   archives redact the live binding, CSP/network copy is activated, and a real relay harness proves
   two provider instances plus one IndexedDB destroy/reopen. The app-managed private-LAN relay is now
   a bundled Syzygy child with saved enable/listen/port settings, supervised restart, graceful
   shutdown plus listener-release verification, and bounded document-sync recovery logs that exclude
   awareness. A native-executable harness proves all-source-client exit, process restart, server-only
   recovery into an empty client, product-provider compatibility, and listener reuse. Managed rooms
   now store only member-capability SHA-256 digests, enforce viewer/editor/admin document writes,
   require exact-revision issue/revoke operations, restart to reauthenticate every connection, and
   leave unregistered rooms in explicit legacy mode. The native harness rejects missing, wrong, and
   revoked credentials, proves viewer updates neither propagate nor persist, and runs the managed
   invitation/provider flow. Managed v3 invitations now add an explicit capability generation and
   optional one-hour/24-hour/seven-day/30-day/operator-unbounded expiry while keeping v2 readable.
   Host-local exact-revision rotation preserves member ID/role, replaces only the digest, restarts
   every connection, and exposes the only replacement invitation once; the native harness proves
   expiry denial, old-capability denial, retained-state recovery, and real v3 provider reopen. A first
   identity foundation now gives each installation an OS-vault Ed25519 key and signs only bounded
   ephemeral presence. Cross-language mutation tests pass, and a local project-scoped registry now
   labels verified fingerprints approved or revoked without changing relay access. Managed member
   credentials can now be bound by the relay operator to an explicit public installation-key
   enrollment. The native relay checks a typed Ed25519 claim over the room/member/capability/
   generation/timestamp/nonce, consumes it once under a one-minute window, and the product creates a
   fresh proof on reconnect. Keys remain self-issued; an explicit signed project directory keeps device registrations available
   offline and exposes participant-claim conflicts, but local decisions are neither shared nor
   authoritative, awareness-proof replay and participant-ID impersonation remain possible. A
   separate bounded exact-hash attestation ledger now signs MCP-created and product-created scenario
   create/edit/status records, turn create/edit/reconciliation, vote, annotation lifecycle, label
   lifecycle/assignment, immutable policy save/restore events, and adversarial archive/decision events
   when the installation is an unconflicted registered device for the participant claim; inspection
   re-resolves the live event hash and retained author, rejecting cross-author claims, and omits proof
   and research bodies or label names. Signing failure is explicitly unsigned and never rolls back
   the mutation or checkpoint. Suggestion, heuristic, and scenario-rerun adoption now complete the
   exact retained-state resolver set for all twelve named research-event domains, including full
   single-provider review archives. Device-bound admin credentials now expose a strict reserved
   control channel: the relay consumes the ordinary fresh proof, verifies a second action/revision
   signature, durably mutates/reloads membership, and evicts room peers. The product exposes those
   controls on a remotely hosted project only for the enrolled admin installation. A repeatable exact
   binary soak proves five clients, 60 rapid writes, two-client partition merge, viewer reconnect,
   awareness recovery, replay/stale-revision denial, forced reauthentication, and remote issue/
   rotate/revoke. A surviving-admin recovery gate now rotates the lost original admin onto a
   replacement installation, denies the lost binding, and proves the replacement can administer
   without private-key export or escrow. The shared project now has an exact-revision signed
   approval ledger with convergence/equivocation/expiry gates. A host-installed 1-16 signer policy
   and bounded threshold are persisted in the relay registry; protected remote mutations require
   exact configured proofs, while absent policy remains compatible and the host retains emergency
   local authority. Product controls configure the policy and publish/collect/submit exact
   approvals; the deterministic exact-binary gate covers quorum success, eight adversarial bundle
   rejections, and stale replay. Host-only MCP automation now reads authoritative content-minimized
   policy state and applies an exact-revision install/remove transition using eligible registered
   key IDs. Next: run packaged physical two-install policy interaction, then
   recovery when no admin survives (which still requires the relay host), device-key
   rotation/recovery, trusted time and replacement-invitation
   delivery, public WSS operations, compaction/export/backups
   and broader abuse controls, then run packaged physical two-install gates.
   The v0.1.13 hotfix kept shared-project discovery reachable from every active-project state.
   v0.1.14 added same-name folder codes and the bounded MCP/LAN diagnostic; the two-physical-install
   run then proved the client had no selected workspace rather than a failed project upload.
   v0.1.15 added bounded cross-workspace discovery and exact-parent Join. The current follow-up makes
   Drive setup globally reachable, separates live sharing from offline-copy handoff, and removes
   manual secondary-agent babysitting. Physical Join/convergence still decides the gate. Self-hosted
   y-websocket-compatible and P2P transports remain siblings behind the abstraction.
4. **Independent research workflows on top** — scenarios, structured policy blocks,
   heuristics, evaluation, versions, and review, designed and prompted from scratch for
   Syzygy's local model.

## Backlog (unordered)

- Sync watcher/interval instead of manual+event sync.
- Per-project Drive folders (folder picker instead of fixed "Syzygy").
- Settings surface for the updater channel / release notes display.
- macOS/Linux smoke testing (CI builds them; nobody has run them).
- Code-signing certificate (kills the "Windows protected your PC" interstitial) — cost.
- Re-link UX when Google tokens are revoked server-side.
- Trim `VisionEngine` plumbing if vision is ever dropped (currently kept + used).

## Decision log (the why behind the shape)

| Decision | Why |
|---|---|
| Fork Aphelion's shell instead of wrapping the Next app | Installer/updater/engine/file-access already proven; no mandatory Penumbra backend fits the product; optional self-hosted collaboration remains possible. |
| Penumbra-original editor | No Tiptap or PolicyPad implementation material enters Syzygy; exact-version MIT Lexical/Yjs packages are the baseline candidate and all product code is authored here. |
| Shared-folder collab before CRDT | A folder is comprehensible, debuggable, and useful alone (docs + knowledge); CRDT rides on top later. |
| Remote-first shared-folder reads + optional mirror | Collaborators avoid mandatory large local copies; explicit sync still supports offline/local workflows. |
| Google creds injected at build time | Public repo + push protection; binaries may carry them (Google: non-confidential for installed apps), plaintext repos shouldn't. |
| New Syzygy signing key (not Aphelion's) | Separate products, separate trust roots; Aphelion's private key wasn't on this machine anyway. |
