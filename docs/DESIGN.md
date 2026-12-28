# Syzygy Design System

> Paper & ink research aesthetic. Sister app to Aphelion (dark void / corona glow) —
> deliberately its visual opposite, the way the names are astronomical opposites.

## Name & mark

- **Syzygy** (n.) — an alignment of celestial bodies. Aphelion = the farthest orbital
  point (solitary, offline AI); Syzygy = alignment (people and documents converging).
- **The mark**: three bodies on a horizontal orbital axis — two ink satellites flanking
  an Observatory-Blue primary (`SyzygyMark.tsx`). The animated splash version
  (`SyzygySplashMark`) drifts the satellites in from off-axis and fires a **small,
  thin-rayed ochre glint just off the primary's upper-right limb** at the moment of
  alignment (the Penumbra flair — subtle, never an emoji-style star). Its **resting
  (unanimated) state is perfect alignment**, so reduced-motion shows a clean static mark.
- **Wordmark**: `SYZYGY` letterspaced (`.brand-word` / `.splash-title`: IBM Plex Mono,
  700, tracking ~0.32–0.42em).

### Shipping identity assets

- `frontend/src-tauri/syzygy-icon.svg` is the single OS icon source. Tauri derives Windows,
  macOS, Linux, iOS, Android, and Store sizes from it.
- `scripts/generate-brand-assets.ps1` regenerates the platform icon set plus the NSIS header and
  sidebar bitmaps. Installer artwork is committed so release builds are reproducible.
- The audit fails if installer copy returns to Aphelion or the old app-data identifier.

## Palette

| Token | Hex | Use |
|---|---|---|
| Warm Paper | `#F6F2E7` | app background (`--bg`) |
| Panel Paper | `#FBF8F0` | cards/panels (`--panel`) |
| Research Ink | `#0B1D2A` | text (`--text`), borders (ink-mix, not accent-mix) |
| Observatory Blue | `#2E5C8A` | primary accent (`--accent`) — buttons, active states |
| Muted Teal | `#4C7F7A` | secondary accent (`--accent-2`) — success-ish notes |
| Oxidized Copper | `#B26D4A` | warnings (`--magenta`/`--warn` slot) |
| Ochre | `#D6A24C` | sparkle/highlights (`--violet` slot) |
| Danger | `#B3382E` | destructive |

## Typography

**IBM Plex** family, bundled via `@fontsource` (offline — never a CDN):
- **Plex Sans** — everything human (body, headings).
- **Plex Mono** — "machine" type: labels, data, metadata stamps, the wordmark.
  Section labels render as mono small-caps (`.side-head span`, field labels — 10.5px,
  letterspaced, uppercase).
- **Plex Serif** — installed for future document-editor surfaces (mockup uses it for
  editorial headings); largely unused today.

## How theming works (don't fight it)

Three layers, all CSS:
1. `brand-tokens.css` — the Penumbra brand constants (Aphelion's palette lives here).
2. `styles.css :root` — app tokens (`--accent`, `--bg`, `--panel`, `--text`, `--border`,
   `--font`…) aliased to brand tokens; borders/glows **derive** from `--accent` via
   `color-mix`.
3. `[data-theme='…']` presets — override accent + surfaces (+ for the light `syzygy`
   theme: text, borders as **ink**-mix, flat shadows instead of glows, IBM Plex fonts,
   tighter radii). `App.tsx` stamps `data-theme` on `<html>` from settings.

**Rules:**
- **Never hard-code a color in a component.** Use tokens (`var(--accent)` etc.). The
  paper theme exposed every hard-coded dark hex as a bug (SetupWizard had ~8).
- `syzygy` is the default theme; the dark presets (penumbra/synthwave/cyber/ember/
  bloodmoon) remain selectable, so styles must work on paper *and* void → always pair
  colored backgrounds with token text colors.
- Paper is **flat**: no glow, no starfield. `[data-theme='syzygy'] body` kills the
  Aphelion background stack.

## Shell

- The window never scrolls: `html/body/#root` are viewport-pinned with `overflow: hidden`,
  and only inner panel scrollers move. A page scrollbar scrolls the title bar and workspace
  header out of view (seen 2026-11-06: a visually-hidden file input without `top/left` kept
  its static position ~27,000px down and stretched the document — anchor sr-only elements).

- Rows that live inside resizable columns (presence strip, toolbars) wrap on their own
  (flex-wrap): a page-width media query cannot see a narrow COLUMN in a wide window
  (three-pane layouts broke the presence strip 2026-11-06).

- Everything between the workspace header and the editor grid lives in one `.workspace-controls`
  region capped at 42vh with its own scroller. A relay room's controls are 800+ px. Unbounded,
  they once squeezed the editor grid to about 60 px in a 1400×900 window, under a toolbar that
  covered **Register this device** (2026-12-28).
- The formatting toolbar is pinned (sticky) only when the editor column is wider than 760 px,
  checked with a container query on the column. Narrower, it wraps to many rows, and pinned it
  would cover most of the column, so it scrolls with the page.

## Motion

- Subtle and purposeful; the splash alignment loop (4.6s) is the ceiling for flourish.
- Respect reduced motion: `a11y.css` globally freezes animations when
  `html[data-reduce-motion='true']`; design animated elements so their **base state is
  the finished state** (see the splash mark).

## Voice (copy rules)

- **Local-first, not offline-absolute.** Local inference needs no paid API and stays on this
  computer. The app also supports explicitly approved remote-provider calls, model downloads,
  update checks, and Google Drive. Absolute claims like "nothing ever leaves this PC" are
  **Aphelion's** hallmark and are now false here; they were audited out — don't
  reintroduce them.
- Plain, concrete, a little warm. Explain what a thing does and where files land
  (real paths beat abstractions: "Documents\Syzygy Drive\you@example.com\…, synced with this workspace").
- Errors: say what failed, why, and the one action that fixes it (see the consent-
  checkbox helper modal for tone).

Local inference is a reversible resource choice, not an onboarding requirement. First run offers
**Continue without local AI** alongside model download. The title bar places a labeled, accessible
switch beside VRAM; off means the model is unloaded and the Ask composer explains that projects
and configured remote-provider reviews remain available. Turning it on with no downloaded model
opens model setup. Never describe an API-only or no-AI session as degraded.

## Reference

The approved mockup (brand sheet: logo variants, research-editor concept, design tokens,
applications) lives in the project chat history; palette + type above are its canonical
extraction. The **research editor** panel of that mockup is the design target for the
future collaborative workspace view (version rail, scenario/evaluate panels, metadata
stamps in mono small-caps).

## Research workspace slice

The first workspace implementation follows the approved structure without reproducing another
product's interface: a narrow version rail, a centered paper document, and a private scenario/
evaluation panel. Versioning is live: the rail provides a compact optional note, an explicit
**Save current draft** action, current-head marking, historical author/time/hash stamps, and a
bounded block-change list. Saving and diffing require no model. The researcher display name is
editable in Settings and old attribution remains visually historical.

The optional **Remote perspective** advanced tool panel accepts custom functions only from the
documented bounded schema subset. A returned custom function call is always labeled
**inspect only · not executed**. Each custom call shows one separate structural state—schema
pending, matches, mismatch, or definition missing—alongside **domain unreviewed · not executable**.
Validation failures may show bounded path/keyword codes but never a custom execution affordance. A
green structural match must not look like approval, truth, safety, or permission.

A separate unchecked control may allow Syzygy's native exact-text locator over the frozen source
snapshots in that request. Its nearby copy must state that it is read-only/bounded, uses one-shot
native-memory continuation, requires a fresh disclosure per result turn, and cannot reach Drive,
files, MCP, plugins, the editor, or the network. Only Rust-authorized locator proposals receive
**frozen snapshot approved · native read only** and the explicit **Run native source locator and
continue · turn N** action. Rejected source scope remains **not executable**; custom proposals never
inherit this affordance. A successful continuation remains a transient review and never edits the
shared draft automatically.

Restore is a deliberate two-step action on a non-head checkpoint. **Prepare restore** reveals the
exact short checkpoint ID, a cancel action, and **Restore as new version**. The copy states that the
live draft is replaced, a new child is created on the current head, and existing versions remain.
After either save or restore commits, the rail keeps checkpoint success visible while registered-
device attribution is pending, then reports either the short signing-key fingerprint or an explicit
unsigned result. Signing failure never changes a committed checkpoint into a failed save or restore.
The copy always says that a signature proves installation-key possession, not a person or
organization. Switching projects invalidates any late attribution result so one project's status
cannot appear in another project.
The UI identifies local, Drive-shared, and self-hosted relay projects precisely. Scenario response generation, versioned scenario-rerun evaluation, and exact baseline comparison/export are available. Live presence is claimed only while the WebSocket provider reports a real live transport; Drive remains polling-only.

Sources are first-class shared references. The **Sources** panel records bounded typed citations
(title, kind, locator, note); its copy must state that Syzygy stores only what the researcher types
and never fetches a locator. Citing from the toolbar inserts a stable-ID chip that projects the
live source title and shows explicit missing and archived states. Archiving is reversible, keeps
the full event history, and removes the source from the cite control without disturbing existing
chips; copy never describes archiving as deletion. Each listed source states its citation count in
the live draft plainly — `cited <n>× in the draft` or `not cited in the draft` — and when the live
editor is not mounted the count is omitted entirely rather than shown as zero, so the panel never
claims an absence it cannot see. Each committed source change reports its
device-attribution outcome in a status line: a shortened registered-device key described as an
installation key, not a person, or an explicit unsigned reason that confirms the shared source
history is unchanged.

Portable project movement is available from both the empty workspace and an open project. **Export
offline copy** stays disabled until the live collaboration document is ready; **Import offline
copy** remains available with no project open. Archives use the visible `.syzygy-project.json` suffix, report
cancel/success/failure in accessible live text, and open imports locally after validating identity,
checksums, size, and existing-install collisions. Copy must not imply that an imported archive is
still connected to another researcher's Drive folder or that credentials/model settings moved with it.
The project sharing strip explicitly says offline copies do not keep syncing.


Drive connection belongs to the research workspace as well as Ask. The sidebar keeps a permanent
**Drive** destination plus **Drive & shared projects** in the project list; both switch to the
project/collaboration home without archiving, deleting, or changing an existing project. That home
shows account link, exact folder selection, optional mirror Sync, offline import, and shared-project
discovery together.

Drive sharing is an explicit project action. Every open local project shows a persistent
**Project sharing** strip that distinguishes ongoing Drive collaboration from an independent offline
copy. **Share this project** is disabled until the live local document is ready, publishes its exact Yjs state into the selected workspace, and then remounts the
same project identity on the Drive provider. With no project open, **Shared Drive projects** explicitly
searches bounded Syzygy-owned roots visible to the connected Google account; it must work before a
workspace has been selected locally. Each row shows the exact parent folder name and short code and
offers **Join** unless the project/document identity already exists. Join validates and selects that
exact folder before adding the project. Every refresh reports check time, project/folder counts, skipped
ambiguous or unreadable roots, or a visible sanitized error; an empty list may never look like a button
that did nothing. The header reports connecting, synced time, error, or offline-copy state. A ready
Drive-shared project offers **Compact Drive history** as an explicit maintenance action. Its tooltip
states that a complete snapshot is appended before only already-applied records are archived, while
concurrent records remain active. Success and partial results report archived, remaining, and
concurrent counts; a partial run is safe to repeat and is never described as data deletion. Shared
titles use an explicit **Rename shared project** action. The field becomes editable only after the
current title state is loaded. Editing captures the exact shared revision guards at that moment;
an incoming rename leaves the draft visible but makes the save fail stale instead of silently
overwriting the peer. Simultaneous renames display every current title and author in an accessible
alert. **Reconcile shared title** requires choosing or editing a title against the complete current
tip set, while copy states that every competing title remains in history. The deterministic title
shown while conflicted is a stable projection, not an adjudication. **Retain title history** is a
separate maintenance action: it reports retained/active/snapshot counts, creates a complete immutable
snapshot before recoverable archival, and reports partial work as safely retryable. It must never
suggest that retention resolved a title conflict or authenticated its authors. Researcher names and
timestamps remain self-reported; 200 active event files stop new renames and require retention
(reads tolerate a bounded 400-file concurrency overflow), and the retained graph
still fails closed at its explicit 5,000-event/4-MiB bounds rather than hiding history.
**Check title recovery** remains available even while normal shared-title loading is blocked. It is
an inspect-first maintenance flow, not an automatic repair banner: the first action reports only
recoverable/active/archive/quarantine counts. When repair is required, the confirmation states that
a complete validated snapshot is appended before any move, invalid active records go to a
recoverable quarantine folder, invalid archived records remain untouched, and nothing is deleted.
**Repair from retained history** consumes the exact inspection revision; stale inventory fails with
an instruction to inspect again. Partial work reports the remaining count and requires another
inspection. Successful copy says to reopen a project if the earlier provider initialization was
already blocked. The surface never displays repair record names or Drive IDs, calls quarantined data
trusted, adjudicates title conflicts, or suggests authenticated provenance.
Self-hosted collaboration is an advanced, explicit flow. A local project accepts a canonical WS/WSS
relay endpoint only after the user acknowledges bearer access. The empty workspace can join only from
a complete bounded invitation. A third-party or unprotected legacy room exposes one v1 read/edit
bearer invitation. A room hosted by this app creates an admin credential and issues a distinct v2
viewer/editor/admin invitation per collaborator. Newly issued v3 invitations also show a bounded
relay-host-clock expiry and capability generation; v2 invitations remain readable as legacy managed
credentials without an expiry claim. A collaborator copies the public enrollment request from
Settings; the relay operator pastes it when issuing a new member. The resulting v4 invitation is
bound to that installation key and every connection/reconnect uses a fresh signed proof. Active
relay projects show the configured endpoint,
live/connecting/offline/error state, actual assigned role, and **Leave relay · keep local copy**.
Legacy copy must say anyone with that invitation can read and edit. Managed host controls list only
public member ID/role/status, use exact revisions, show each newly issued capability once, and explain
that revocation forces room clients to reauthenticate. Hosts select one hour, 24 hours, seven days, 30 days, or no
automatic expiry. **Rotate / recover** preserves the member ID and role, applies the selected new
lifetime, increments the generation, replaces the capability, forces room clients to authenticate again, and presents the
only new invitation copy. It must say every prior copy is invalid and must update this installation's
own saved access when rotating its current member. Viewer copy must say relay writes are rejected while local edits
remain local. Participant names remain self-reported, IndexedDB is the durable local copy, and the
relay log is not a backup. Public plaintext, endpoint credentials/query/fragment/path, weak rooms,
partial access objects, and extra invitation fields fail before persistence. Offline archive export
strips the entire endpoint/room/member binding.

A v4 device-bound admin can inspect and change that room's membership from its enrolled installation,
including when the relay is hosted elsewhere. The controls must state that this proves possession of a
self-issued installation key rather than a person or organization. Every action is signed for one
fresh connection and exact registry revision; a successful mutation disconnects room clients so they
reauthenticate. Issuing a member still requires that recipient's public enrollment request, and a new
or rotated capability is shown only in that response. Legacy v1-v3 bearer admins remain document
writers without remote administration. Never imply that the shared project-device directory grants
the admin role, that an administrator can recover a lost installation key, or that the action is
confidential from the relay host. The active remote administrator cannot revoke its own credential
from these controls; the relay-host installation or a different administrator must perform that
irreversible handoff so the current installation is not silently stranded.

**Rotate / recover** is also the administrator-recovery surface. Copy must explain that a different
surviving administrator can paste a replacement installation enrollment and rotate the lost admin
member onto it. State that the old capability and installation binding stop working, the member ID
and role remain, and the replacement invitation is shown once. If no other administrator survives,
the relay-host operator is required. Never promise private-key export/escrow, recovery after both all
admins and the relay host are lost, or automatic delivery to the replacement installation.

Shared relay approvals are an optional host-installed device-key authorization control. The host
surface must list only healthy registered project installations, show short key fingerprints and
self-reported participant claims, constrain the threshold to the selected signer count, and state
that host-local administration remains an emergency authority. A configured remote mutation must
show its exact action and registry revision; attempting it publishes this installation's bounded
approval, reports the current `N of M` quorum without claiming a relay change, and submits only after
enough active configured proofs exist. Duplicate, expired, foreign, future-dated, mutated, or
same-revision conflicting approvals must never appear sufficient. Policy changes advance the relay
revision and make earlier approvals stale. When no policy is installed, say **Shared approval policy:
off** rather than implying approvals constrain remote administrators. Read-only shared-state/MCP
inspection must say that relay policy state is not part of the shared project; only a fresh relay
room report can attest the current policy. Registration and quorum signatures are self-issued
installation continuity/authorization, not verified human or organizational identity or consent.

After a successful remote issue, rotate, or revoke, the controls attempt to add an
installation-signed statement to **Shared signed decisions** in the collaborative project. Show the
action, resulting relay revision, short installation fingerprint, and record time, never a member
capability. Copy must say the relay remains the membership authority and that this project record is
not a relay receipt, person, or organization. A missing project mount, unregistered/conflicted key,
invalid history, or signature failure must not hide or roll back the already successful relay
mutation; instead, state that the relay changed but shared history did not. Conflicting claims for
one resulting revision remain visible and make the history read-only. Do not record host-local
commands through this remote-device path or imply that the directory itself granted admin access.

Settings includes **App-managed research relay**, visibly separate from the developer MCP network.
The control owns enablement, one explicit private/loopback IP, port, real process status, storage
path, bounded-persistence label, and a copyable endpoint. It says the relay is bundled and requires
neither Node.js nor PowerShell. It distinguishes managed role-specific bearer capabilities from
legacy room-bearer access, keeps participant names self-reported, requires a separately managed
TLS/WSS proxy for public hosting, never stores awareness, and calls the bounded update log recovery
storage rather than a backup. A local project may fill its endpoint from a running app-managed relay,
but acknowledgement remains mandatory. Do not imply that a bound installation key authenticates a
person, accepts the signed-device directory, or administers public
hosting/backups. Expiry is only as trustworthy as the relay host's clock, and rotation does not
deliver the replacement invitation or prevent a recipient from copying it again.
If any owned LAN or research-relay child does not release its process/listener during shutdown,
Syzygy remains open and the native dialog names the failing service instead of disappearing.
The UI must not describe polling as real-time presence.
A compact **Presence** strip below the editor toolbar always names the actual capability. Local
projects say that no remote editing session is connected. Drive-shared projects say edits sync
but live cursors and online status are unavailable. The self-hosted live provider shows bounded
session chips with **this device**, **editing**, or **viewing** state. Invalid/excess peer records
produce an accessible warning rather than rendering attacker-controlled identity data. Live mode
labels schema-v1 peers **unsigned device** and a valid schema-v2 Ed25519 session proof **signed
device**; invalid or unverifiable proofs remain visibly distinct. Copy must say that the proof
establishes possession of a self-issued installation key for this session, not a verified person or
organization, and that names remain self-reported. A verified remote session shows a short key
fingerprint plus **Approve key**, **Revoke key**, or **Re-approve key**. The resulting label must say
**approved locally** or **revoked locally**, and adjacent copy must state that the decision applies
only to this installation and project and does not grant or remove relay access. All trust controls
are disabled while one mutation is pending; native stale-state rejection surfaces as an accessible
error. Settings exposes the local public fingerprint plus a copyable relay enrollment request and
repeats the device-only boundary; it offers no installation-key rotate control before recovery
exists. Signature or local-registry
failure must degrade to an explicit unsigned/unavailable state without blocking editing.
Drive-shared and live projects add a separate **Project devices** section. Registration is never
automatic: **Register this device in project** must disclose that the stable public fingerprint and
self-reported project name become shared durable project state and may correlate the installation
across projects where it is registered. Verified entries remain visible while their publisher is
offline and may receive the same **Approve key**, **Revoke key**, or **Re-approve key** local label.
More than one participant claim for a key is shown as **conflicting self-reported names**; the UI
must not choose an identity. Invalid, excess, or unverifiable directory state blocks registration and
trust actions but not editing. Existing registrations remain readable if the local OS identity vault
is unavailable. Copy must say that registration does not verify a person or assign a role and that
local approval/revocation does not grant or remove relay access. Local-only projects do not show the
shared directory action.
Self-hosted WS/WSS synchronization, an app-managed private-LAN relay, relay-enforced
viewer/editor/admin roles, optional signed installation-key-to-role binding, and device-bound remote
room administration are implemented. Human/organizational identity, project-shared approval,
sole-administrator recovery without the relay host, durable research-event signatures beyond
scenario votes, relay-signed administration receipts, public
WSS hosting, and backup administration remain open. The portable archive is still a separate
handoff that creates independent local state after import and contains no relay invitation.
The scenario panel is an engine-free shared workspace, not an AI demo. It shows honest loading,
empty, integrity-error, and mutation-error states; creates and selects stable scenarios; edits title,
background, and workflow state; creates ordered role/content turns; and appends attributed immutable
turn revisions. An edit session captures the exact current revision. If a peer advances that turn
or adds a sibling while the selected head remains unchanged, Save is disabled while the unsaved
draft remains visible until Reload shared is chosen. Conversation
pages and visible revision lineage are each bounded to 50 items without deleting shared history.
If disconnected peers create sibling revisions, the turn shows a prominent conflict card with the
complete sibling count, disables ordinary **Edit**, and offers one explicit action per sibling.
Choosing a sibling does not erase the others: the confirmation copy states that every sibling is
recorded as a parent, and the resulting attributed merge revision becomes the new shared head.
Stale or incomplete sibling choices fail visibly without changing history; a later sibling makes
the conflict visible again. This flow performs no model call and never labels a selection correct.
After a turn create, edit, or sibling reconciliation commits, the conversation panel reports
registered-device attribution as pending, signed with a short key fingerprint, or explicitly
unsigned. Signing failure never changes a saved turn into a failed edit, and the copy states that an
installation signature is not a person or organization. A scenario/project switch suppresses any
late attribution result.
The panel also exposes support, oppose, abstain, and withdraw controls with aggregate counts, shared
scenario/turn notes and flags with edit, resolve, and reopen history, plus project context-label
creation, assignment, removal, and rename. A stale detail, turn, annotation, label, or assignment
write must fail instead of overwriting newer shared history. When scenario, turn, annotation, or
label integrity fails, the affected mutation controls are disabled. Copy states that installation
researcher identity and local time are not authenticated. After a product vote, annotation
create/edit/resolve/reopen, or label create/rename/assignment/removal action commits, the app
best-effort signs its exact retained event only
when this installation has an unconflicted project registration for the participant claim. The
status says signed or explicitly unsigned; signing failure never hides or rolls back the mutation,
and the copy never upgrades a device-key signature into person or organization identity. Annotation
and label signing have independent pending states, so one collaboration surface remains usable while
the other checks attribution.

**Portable scenario packs** sit inside the scenario workspace and remain usable without AI. New
exports use the strict v2 format with durable turn heads and revision-parent sets; checksummed v1
packs remain importable through deterministic migration. Researchers
can export the selected scenario plus its required ancestors or every scenario, and can set a title,
description, and optional license. Copy names the included authoring history and explicitly excludes
votes, annotations, labels, model outputs, policies, and project files. Import is two-step: choose and
validate the checksum/schema/graph first, then explicitly confirm the collision-free plan. Exact
duplicates are skipped; a same-ID/different-content collision blocks the entire import. Neither path
contacts a model or network. The hidden file input follows the existing portable-archive affordance.

The **Response variants** surface is optional and never blocks manual scenario work. **Write
response** creates a shared human variant without starting a model; **Edit** appends an attributed
revision against the exact displayed parent and retains every earlier model or human version.
Installation-provided researcher identity is explicitly unauthenticated. If the shared current
revision changes during editing, the unsaved draft remains visible, saving is disabled, and **Reload
shared** is the explicit recovery. Invalid scenario or response history pauses manual edits,
**Generate variant**, and **Regenerate** before model, credential, or network work. The surface distinguishes local generation on this computer from API routes that require the native
**Send once** disclosure. With local AI off or unloaded, local generation is disabled while manual
editing and API selection remain available. Provider/model metadata is visible; copy must not imply
that a variant changed the policy draft, was evaluated, or is true. **Regenerate** creates a child of
the exact current revision. It never replaces or hides earlier content. Response lists page at 50;
expanded **Variant lineage** shows at most the 50 most recent revisions while reporting the complete
retained count. If a response changes while a provider runs, the stale result is refused.

The **Shared evaluation examples** surface remains useful with AI disabled. Researchers can create
project heuristics, select required/recommended/watch priority, and attach explicit positive or
negative examples. Every active example shows its polarity and historical display-name attribution;
removal is an explicit action that retains shared history rather than erasing it. Loading and failure
states are accessible, all treatments use theme tokens, and copy states that collaboration identity
is installation-provided rather than authenticated. The surface must not imply that examples have
been scored, validated as true, or applied to policy text.
After a heuristic definition or example mutation commits, the surface shows device-signature
progress followed by a shortened installation-key confirmation or explicit unsigned reason. The
same status follows a saved explainable check result. Copy must not imply verified human authorship.

The selected heuristic includes an **Explainable policy check** below its shared examples. The
provider and model are explicit; local-unavailable copy preserves manual work, while API copy names
the bounded heuristic/examples/current-policy disclosure and native **Send once** approval. A result
must show PASS, FAIL, or UNCERTAIN with rationale, a separate residual-uncertainty statement, exact
expandable policy quotes and offsets, human attribution, provider/model, run, and source revision.
**Run again** creates another immutable shared result; it does not overwrite history or alter the
draft. Cancellation or stale-source failure saves nothing. Copy must not call a model verdict true,
validated, consensus, or a substitute for researcher review.

The **Versioned scenario reruns** surface sits in the shared scenario workspace. It requires a
verified immutable policy head, defaults to ready non-archived scenarios, and creates a paused queue
before any model work. Provider/model and every included scenario are explicit. Local-unavailable
copy preserves queues, results, and manual research; remote copy states that one exact policy version
and one exact scenario revision are prepared for each native **Send once** approval. Creator controls
are **Start / resume**, **Continue queue**, **Pause**, **Cancel**, and bounded **Retry item**. Every
item shows state/attempt, handled/unhandled/uncertain response, rationale, uncertainty, route/model,
attribution, and run identity. Collaborators can inspect results but installation-provided identity
is not authentication. Copy must not imply that evaluation is truth, consensus, a baseline
comparison, or an automatic policy edit.

Every queue definition, control, item transition, and completed result commits before best-effort
device signing. The surface separately shows **Saving device signature…**, a shortened
installation-key confirmation, or an explicit unsigned reason. A later queue/run operation suppresses
stale signature status from an earlier operation. Copy must never imply that the signature is a
person, organization, role, approval, or that signing failure discarded the already-saved queue event.

The nested **Baseline comparison** surface lists completed queues only. **Baseline queue** and
**Candidate queue** remain explicit; **Compare exact runs** fails closed unless project, document,
prompt, scenario IDs, and exact revisions match. The matrix labels baseline rows and candidate
columns and reports only outcome transitions. It never labels a transition improved, regressed,
correct, or true. Each scenario shows responsive side-by-side response, rationale, uncertainty,
model, and run evidence. **Export verifiable JSON** remains disabled until a verified preview exists.
The disclosure states that both policy snapshots, exact scenarios, and all evaluation bodies will be
written, names the unavailable seed/sampler/model-hash fields, and asks the researcher to review the
destination. The comparison requires no AI, provider key, or network.

The editor uses Plex Serif for document content and Plex Mono metadata stamps, with every surface,
border, status, and selection derived from theme tokens.

The first original research node is a **policy block**: an editable statement with a stable ID and
`draft`, `review`, or `approved` state. Its paper treatment uses a quiet token-derived tint, ink
border, colored left rule, and mono status stamp. The status is descriptive, not a truth claim or
access-control decision. A toolbar action adds a block; later review controls and keyboard/pointer
reordering must preserve the same node contract. The toolbar exposes matching Move up/down
buttons and Alt+Shift+Arrow shortcuts, with unavailable directions disabled. Local projects
idempotently backfill stable content records. A Drive-shared project enables the commands only
after its live bridge reports every policy block has stable content and review-state identity;
while checking, unhealthy, or carrying legacy tree-only blocks, both controls stay disabled and
show the exact reason. A compact horizontal
outline derives from the live Heading 1/2 nodes, announces its empty state, scrolls on narrow
surfaces, and focuses the selected heading. All outline states use theme tokens.

A **scenario link** is inserted from a labeled toolbar selector and rendered as a compact inline
chip. The chip stores no title snapshot: it resolves the current title from the shared project and
shows a token-derived danger treatment plus stable ID when the target is missing. Renaming a
scenario therefore updates every open chip without changing document history. The control is
disabled while scenario data is loading or empty.

**Spotlight scenario** uses the same labeled selection and inserts a full-width paper card showing
the live scenario title, state, background, and turns. The card uses theme-token borders and quiet
panel tints, preserves long content, exposes its stable ID, and shows the same danger treatment for
a missing target. **Collapse to scenario link** changes presentation without copying scenario
content; the action is collaborative and undoable. The card must never imply that its projection is
an independent scenario copy.

A **suggestion** begins in the labeled **Proposed policy text** composer and is inserted as a
full-width review card. The card previews the shared proposal, its source revision, author or model
provenance, and stable ID without copying proposal text into the policy draft. Pending cards expose
explicit **Accept** and **Reject** actions. Decided cards show reviewer attribution and history;
opposite disconnected decisions show a prominent conflict state rather than silently choosing one.
Missing or invalid suggestions remain visible and fail closed. **Accept** records the human review
decision without changing the draft. An accepted, non-conflicted card separately exposes **Apply to
draft**, with copy that it replaces only that card with a `review` policy block and only when the
semantic policy content is unchanged. Stale policy content, stale editor revisions, missing/duplicate
cards, and policy-identity collisions stay visible as errors and leave the draft untouched. Rejected
or conflicted suggestions never expose Apply. After each proposal or decision commits, the card
shows **Saving device signature…**, a shortened installation-key signature confirmation, or an
explicit unsigned reason. This copy must say installation/device—not verified person or reviewer—and
must never imply that signature failure discarded the already-saved suggestion event.

**Suggest with local AI** sits beside the manual composer and runs the bundled local model with an
optional researcher direction. Copy keeps the local-first voice: the run needs no account or key,
and the generated proposal "is added for review; the draft is unchanged." The control never hides
itself — when local AI is off or no text model is loaded it stays visible, disabled, with the honest
note that manual suggestions still work. A run exposes **Cancel** while in flight; cancellation and
failures state plainly that nothing was proposed. A draft edited during generation surfaces the
zero-write error ("nothing was proposed") instead of committing against stale content. The resulting
card is the same review card with model provenance (`local · <model> · run <id>`); the copy must
never present a model proposal as applied, accepted, or human-authored.

The same control offers the four remote providers as explicitly non-default routes. The route
select names the local model as the default; choosing a remote route must disclose, in the control
itself, that the frozen draft and direction are sent to that provider and that the native
disclosure asks before anything leaves this computer — the native dialog remains authoritative for
exact bytes and routes, and the button names the provider ("Suggest with Anthropic"), never a
generic "AI". Remote failures, refusals, and declined disclosures state plainly that nothing was
proposed; the resulting card carries the provider's own provenance (`openai · <model> · run <id>`)
and a per-provider model author, never a human one.

## MCP connection guide

Settings includes a **Connect an LLM** guide for people who should not need to understand MCP
internals. Codex gets a primary **Connect Codex on this computer** action that preserves unrelated
Codex configuration, registers the exact installed executable, and says clearly when one client
restart is required. Copyable host configuration and prompts remain secondary paths for other MCP
clients. Paths and generated text come from the running Rust executable, not UI constants. Technical values use Plex Mono;
explanations stay in plain Plex Sans. Copy success is expressed in text, errors say what failed,
and all cards, borders, states, and narrow-layout behavior use theme tokens.

The copy must distinguish configuration from capability. A successful setup does not imply that
unfinished evaluation or presence features are available. Drive project sharing is controlled in the Workspace UI and is not ambient MCP authority.
It must also say that MCP does not automatically gain Drive, filesystem, or local-model authority.

Settings also includes **Private LAN test connection** as an opt-in advanced control. It asks for
a plain-language computer label and one explicit private coordinator address and port. Host setup
can create a fresh `.syzygy-lan.key` through the native Save dialog; key generation and writing stay
native-only. Nearby copy tells the host to copy that file securely to each client and tells a client
to choose the copied file. It also says to treat the file like a password. The status distinguishes
unapplied draft controls, saved configuration, a running outbound agent, a running app-owned host,
recovery, and actionable failure. Merely checking a box must never report host mode as enabled.
The UI must not infer connectivity from a child PID. It reports authenticated only after the
encrypted handshake event, otherwise shows starting, retrying, recovering, or stopped; it also exposes
the last successful handshake, retry count, sanitized failure, and an explicit **Reconnect now**
control.

The default client state says that the installation makes an outbound encrypted connection and opens
no LAN listener. The optional **Host the collaboration developer network on this computer** toggle says
that the primary opens one encrypted private listener and one authenticated loopback MCP attachment,
requires Node.js, starts and supervises the server with Syzygy, and stops/reaps it during shutdown.
An applied host exposes **Connect Codex to this private network**. That action registers an
app-materialized loopback attachment in Codex; it must never point at a repository script or invent
a pairing-key path. After the one required Codex restart, copy says the assistant can discover and
probe authenticated installations itself instead of asking the person to run PowerShell checks.
Because this is an explicit developer-network authorization protected by the pairing key, its Codex
registration approves the LAN MCP tools for unattended test writes; it must say so beside the button.
PowerShell is explicitly diagnostic-only. Both modes must say that the control network does not itself
synchronize research data. Disabling or reconfiguring stops the old process before reporting new state;
app shutdown stops the outbound agent before the host coordinator.

## Future provider, panel, and plugin surfaces

Remote models are opt-in additions to a local-first product. Before first transmission, show the
provider, exact content categories, provider storage/training profile, and estimated call count.
Never collapse this into an unexplained "cloud mode," imply that every zero-retention option is
available, or place API keys in a web field that persists to app state.
The UI supplies structured question, task-instruction, and labeled-source fields; Rust derives the
human-readable categories. A component must never author a free-form category list that can
misdescribe what will be transmitted.

Provider key entry lives in a collapsed advanced Settings section so the local path stays primary.
Each row names the provider, uses a masked non-autofill field, reports only stored/not-stored, and
offers explicit replace/remove actions. The field clears immediately after a save attempt. Copy
must say that saving a key sends no research and that every remote task still gets a native
**Send once** disclosure. Status and errors use theme tokens and remain legible on paper and dark
themes.
Browser-only design previews show a neutral **Available in the installed app** state rather than a
false credential failure; the installed Tauri webview performs the real vault presence check.

The single-provider **Remote perspective** remains transient after a response until the researcher
chooses **Share full review with project**. That action must say that the full question, frozen
source excerpts, normalized response, retained tool proposals, and content-free provider provenance
enter collaborative project history and may travel through the configured Drive or relay transport.
It never changes the policy draft. A pending native source-locator turn cannot be archived. Shared
history lists only provider/model/author/time/source/token metadata until a researcher explicitly
opens one verified archive. Same-run divergent peer archives remain visible conflicts with no
selected winner; malformed history disables new shares. After commit, show pending, shortened
registered-device signature, or explicit unsigned status, while stating that an installation key is
not a person or organization and signing failure did not discard the archive.

The **Local perspective** sits above the Remote perspective and runs the same draft-review question
on the bundled local model with no account or key. Copy stays local-first: the run itself says the
question and draft "stay on this computer", while **Share full review with project** must say the
archive enters collaborative project history and syncs with the project's transport — sharing is
the explicit act that lets a local review leave the machine. The control never hides itself: when
local AI is off or no text model is loaded it stays visible, disabled, and names the alternative
(Remote perspective, manual review). Results are labeled `local · <model> · <seconds>s on this
computer` and keep the transient-review line; cancellation says nothing was produced. Shared local
archives show the immutable hash, source revision, and installation-provided author. After a share
commits, the panel reports the device-attribution outcome exactly like the provider panel: a
shortened registered-device signature, or an explicit unsigned status with its reason — always
stating that an installation key is not a person or organization and that signing failure did not
discard the archive. Integrity failures and same-run conflicts stay visible and disable new shares,
exactly like the provider history.

The **Adversarial review** surface is a distinct, optional workflow below the single-provider
perspective. It lets the researcher select 1–200 exact non-empty draft blocks, configure two to
eight independent perspectives plus a blinded judge and compute-matched baseline, and see the exact
total remote-call count before native batch approval. Provider-key preflight reveals only
stored/not-stored state. The native dialog remains authoritative for exact bytes, routes, call graph,
limits, and budget.

While running, the product polls the same resumable registry exposed to MCP, reports its 30-second
heartbeat and absolute deadline, and offers cancellation. A completed result remains transient until
**Share full review with project** explicitly discloses that question, excerpts, outputs, baselines,
and provenance enter shared Yjs history and may sync through Drive. The history view exposes the
frozen question/sources, blinded proposals, cross-critiques, claim audit, minority findings,
order-swapped judgment evidence, compute-matched baseline, separate route provenance, token/cost
accounting, and immutable decision history. Conflicting archives or decision branches remain visible
with no selected winner. Evidence categories start closed so large bodies are not eagerly materialized;
opening one renders at most 50 artifacts per list, including nested proposal claims, with an explicit
bounded **Show next** control until every stored item is reachable. The synthesis and safety warning remain immediately visible.

After a full archive or accept/reject decision commits, the surface reports registered-device
attribution as pending, signed with a short key fingerprint, or explicitly unsigned. Copy names the
exact retained archive or decision event, states that the research mutation remains committed when
signing is unavailable, and says that the signature proves installation-key possession rather than
a person or organization. Selecting another run or project suppresses a late result. Share and
decision controls remain busy through this post-commit check so repeated clicks cannot disguise the
state transition.

Call the result "review" or "panel," never consensus or truth. **Record accepted** and **Record
rejected** append exact-parent human judgment only. Neither action changes, replaces, proposes, or
applies policy text. Any later apply workflow must be a separate revision-guarded proposal and diff.
Installation researcher names and timestamps remain self-reported, not authenticated; a signed
decision is still a device-continuity claim rather than authenticated human or organizational consent.

Plugin permission screens use plain verbs and concrete scope: "Read this project," "Propose a
change," "Fetch from doi.org," or "Use the configured local model." Native MCP plugins carry a
stronger trust warning than capability-sandboxed WASI plugins. Advanced controls may be tucked
away, but requested authority and remote transmission are never hidden there.

The first **Research plugins** product surface sits below adversarial review. Unsigned development
loading remains an explicit two-file action for `syzygy-plugin.json` plus the exact component named
by it; both remain in memory only for the current app session. Durable local installation additionally
requires the strict publisher-signature JSON. A fourth optional **Publisher key-rotation
certificate** JSON input is used only for the first package signed by a changed key. Show the
component SHA-256/size, every requested capability, the
active baseline subset, and every inactive capability before **Run in no-authority sandbox**.
Installed package cards also show the bounded declared contribution count and host-owned kind names.
For an active package, the contribution picker prefixes every title with **Tool**, **Evaluator**,
**Importer**, or **Exporter**, then shows the selected manifest description in a Syzygy-owned panel.
Treat title and description as plain text even when they resemble HTML, Markdown, CSS, script, or a
URL; never create an active link or inject package markup. Importer/exporter labels describe the
declaration onlyâ€”the zero-import world still has no file, Drive, or network authority.
Never imply that contract certification, a structural match, or successful execution establishes
publisher trust, semantic safety, or useful research quality. Returned proposal bodies enter
**Shared plugin review** with plugin/version/component/contribution/runner provenance. Collaborators
may record accept/reject decisions; stale revisions and disconnected conflicting decisions remain
visible. After commit, the product reports whether each local proposal/decision received exact-body
registered-device attribution or remains explicitly unsigned, and must state that a device key does
not authenticate a person. Copy must say that a decision alone does not apply, append, or replace
policy text. Once a proposal has one accepted, non-conflicted outcome, show a separate Apply action
that repeats the exact proposal operation and remains disabled when the source draft revision is
stale. Append creates one linked policy block in review status without changing existing blocks.
Replace first arms a visible warning, then requires a second explicit confirmation that every current
draft block will be removed and replaced by one linked review-policy block. Both paths recheck the
exact proposal event, accepted decision event, research revision, and live document revision; the
shared automation boundary also requires an operation-matched full-replacement confirmation boolean,
so MCP cannot omit or ambiguously reuse replacement intent. The plugin never receives mutation
authority. After the exact editor result is confirmed, retain an application event that binds the
proposal, accepted decision, source/result revisions, operation, linked policy, configured researcher,
and timestamp. Report whether that event received registered-device attribution or explicit unsigned
fallback, while stating that a device key does not authenticate the person who clicked Apply.
Signed installs show the self-described publisher name and stable key fingerprint, explicitly deny
that the key authenticates a person or organization, retain older exact versions, and expose
separate disable, upgrade, rollback, and disabled-version removal actions. If a key changes, report
the retained rotation sequence and explain that the exact plugin/version/sequence certificate was
signed by both the previously established key and the new key. Never call that legal identity,
reputation, revocation, safety review, or recovery. Unsigned packages never silently become durable.
Package discovery/reputation, organizational publisher trust, key revocation/recovery,
capability-bearing worlds, cross-store atomic apply/event commit, and edited-before-apply proposal
variants remain unavailable.

## Network-boundary copy

Settings must expose one expandable **What can use the network** summary. It distinguishes the bundled loopback model, one-use remote-provider sends, selected-workspace Google access, manual model/update downloads, off-by-default crash reporting, and local/private-LAN automation. Each item names when it activates, where it connects, and the data class involved.

Do not say that the whole AI loop or the whole application “never phones home.” The accurate claim is narrower: the bundled local-model path stays on this computer; remote providers receive the disclosed request only after **Send once**; every other network feature follows the user action stated in the summary. Advanced placement may reduce clutter but must not hide authority or transmission.
