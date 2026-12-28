# Google Drive Integration

> Auth + file primitives + the folder mirror. Everything Google lives in two Rust
> modules; the webview never sees a credential.

## Why Drive at all

Syzygy's collaboration model is a **shared folder**: documents and (eventually) CRDT
state live in a folder both collaborators can reach. Drive is the first transport —
free, ubiquitous, no server for us to run. Self-hosted and P2P transports can slot in
later behind the same folder abstraction.

## Auth (`google_auth.rs`)

**Flow:** OAuth 2.0 for installed apps — loopback redirect + PKCE (RFC 8252 §7.3).
1. Bind a one-shot listener on `127.0.0.1:<random>`; single-flight guard (`PENDING_PORT`).
2. Open the consent URL in the system browser — via `rundll32 url.dll,FileProtocolHandler`
   (**never `cmd /C start`** — cmd splits URLs at `&`, truncating the query string).
3. Catch the redirect, verify `state`, exchange the code (+ PKCE verifier +
   **client_secret** — see quirks) at Google's token endpoint over TLS in Rust.
4. Persist `{client_id, client_secret, refresh_token, email, scope}` →
   `<app-data>/google_auth.json`. Access tokens are minted on demand from the refresh
   token (no caching yet).

**Cancel:** `google_oauth_cancel` pokes the listener with a `/cancel` request so the
blocking wait aborts instantly; the UI's "Waiting for browser…" button is the cancel
control. Hard timeout 300s. Every exit path clears the pending flag.

**Scopes:** `openid email` (display) + the restricted **`drive`** collaboration scope.
Google does not provide a folder-only OAuth scope that lets this loopback desktop flow enumerate
present and future collaborator-created children. Syzygy therefore stores one explicitly selected
workspace in `<app-data>/drive_workspace.json` and constrains product operations to its descendants
in Rust. This is an application boundary, not a narrower Google token; the re-link UI says so.
The evidence and alternatives are in `audits/DECISIONS/ADR-0001-DRIVE-WORKSPACE-AUTH.md`.

**Fail-fast:** the token response's `scope` field is checked for the exact collaboration scope.
Older auth files have no stored scope and remain visibly app-file-only until the user re-links.
Shared Ask and Sync reject those legacy grants before the model runs; an empty filtered listing is
never treated as evidence.

### Google quirks (hard-won; all bit us)

| Quirk | Consequence → handling |
|---|---|
| Desktop-type clients **require `client_secret` at the token endpoint even with PKCE** (Google's RFC-8252 deviation) | Exchange fails `client_secret is missing` without it. Google documents it as non-confidential for installed apps. Injected at build time — see DEVELOPMENT.md secrets. |
| Consent screen omits or denies the requested scope | Link fails immediately; the UI explains why collaborator-created files require re-linking. |
| Consent screen in **Testing** mode | Only listed test users may auth (`403 access_denied`), and refresh tokens expire in **7 days**. Public use of the restricted scope requires Google's verification process; do not describe it as instant. |
| **Publish app** greyed out on the Google Auth Platform **Audience** page ("complete your configuration on the Branding page") | The redesigned console gates publishing on the full branding set even for personal-use desktop apps: home page, privacy policy, terms of service, and an authorized domain you control. Syzygy's registered set lives on penumbra-tech.com (WebDevClass repo, `src/pages/syzygy/`): home `https://penumbra-tech.com/syzygy`, privacy `…/syzygy/privacy`, terms `…/syzygy/terms`, authorized domain `penumbra-tech.com`. Do **not** upload a logo — a logo forces verification review. |
| **Drive API disabled** on the Cloud project | Every Drive call 403s (`Drive API has not been used in project…`). Enable at console.cloud.google.com → APIs & Services → Library. |
| **Google Sheets API disabled** on the Cloud project | Native Sheet reads still work through Drive export, but confirmed cell writes 403 (`Google Sheets API has not been used in project…`). Enable **Google Sheets API** in the same Cloud project; the existing `drive` grant is accepted by `spreadsheets.values.update`. |
| Selected folder is inside a shared drive | Every compatible `files.list/get/create/update` and upload request must send `supportsAllDrives=true`; listings also send `includeItemsFromAllDrives=true`. Missing the first flag returns Google's literal `supportsAllDrives parameter was not set to true` error. |
| **"Quota exceeded … Total Query Cost / Units per minute per user" (403)** saturates with only two live installations | Every provider sync costs ~10+ queries (workspace validation, manifest lookup, folder resolution, listings, title state); seconds-scale polling across two nodes alone exceeds the per-minute cost cap, and once saturated every reconnect 403s too — the fleet looks "down" while actually self-throttled (first hit physically 2026-10-29, amplified by a duplicate-record retry storm that logged ×2651). Fixed structurally in `driveProjectProvider.ts`: 30 s remote poll (local edits still push within ~750 ms), quota-aware 90 s backoff, and connect retries with capped exponential backoff instead of a permanently dead provider. |
| **Drive allows same-named siblings**, and name-check-then-create is not atomic | Two installs pushing the same content-addressed `update-<sha256>.json` concurrently both land, and every strict lookup then fails (`duplicate entries named … resolve them before syncing`), wedging sync on **all** nodes (first physically hit 2026-10-28; 12 latent pairs dated back to July). Fixed structurally in `drive_projects.rs`: push resolves same-named update records to the deterministic lowest-id winner (copies are byte-identical by construction), and pull passively trashes extras (bounded, recoverable trash — never permanent delete). `find_child` stays strict for manifests/folders, where duplicates are real conflicts. |
| `cmd /C start <url>` truncates at `&` | Google errors `Required parameter is missing: response_type`. Use rundll32 (above). |

## Selected workspace and direct research (`google_drive.rs`)

- `google_drive_list_workspaces()` lists folders only after collaboration access is present.
- `google_drive_select_workspace(id)` validates the item is a live folder and persists its ID/name.
- Legacy calls that still pass `folder_name` resolve through the selected ID; name lookup/create is
  only a first-use fallback.
- `google_drive_retrieve_context(...)` recursively enumerates up to 2,000 files / 12 folder levels,
  paginates Drive listings (including shared-drive items), exports Docs/Sheets/Slides in memory,
  extracts supported text/PDFs, retrieves relevant labeled chunks, and returns a structured evidence
  report.
- `google_drive_read_file(id)` first proves the ID is a descendant of the selected workspace.
- `google_drive_append_text(...)` creates/updates transcripts only inside the selected workspace.
- `google_drive_write_sheet_range(...)` accepts only a validated rectangular literal-value block,
  re-enumerates the selected tree, proves the file ID is a native Sheet descendant, then calls
  `spreadsheets.values.update` with `RAW` values. Ask shows the complete proposal and requires a
  separate confirmation before this command runs. The model sees numbered paths, never file IDs.
- Shared Ask logs counts for visible/readable/native files without logging names or content. A Drive
  error aborts the turn instead of silently falling back to the mirror.
- Connection diagnostics distinguish OAuth success from later workspace discovery/selection failure;
  sanitized milestones and backend errors persist across restarts in the diagnostic log.

The local model sees only the resulting text labels/passages. It never receives an OAuth token or
an ambient Drive tool.


## Shared research projects (`drive_projects.rs`)

The selected workspace now contains an app-owned `.syzygy-projects` folder. Each published project
has an immutable schema-v1 `manifest.json` and an `updates/` folder of content-addressed,
immutable update envelopes. A writer never replaces another writer's project state. The frontend
coalesces local Yjs updates, appends them, polls unseen Drive file IDs, validates base64/identity/
SHA-256/size bounds in Rust, and gives the decoded updates to Yjs as the merge authority. IndexedDB
remains the local offline cache. Scenario schema migration runs only after the initial remote pull
and before the document is exposed to UI/MCP automation. A valid v1 scenario history receives
deterministic heads and revision parents and is republished as an ordinary append-only v2 Yjs update;
malformed or future records fail provider readiness without a partial migration write.

The immutable manifest remains the initial title; renames do not patch it. The current Drive v3
[`files.update`](https://developers.google.com/workspace/drive/api/reference/rest/v3/files/update)
contract and [Drive discovery document](https://www.googleapis.com/discovery/v1/apis/drive/v3/rest)
do not expose a documented conditional ETag compare-and-swap contract for this path, so Syzygy uses
an append-only title event graph instead of last-writer-wins metadata. Each metadata-only
`title-event-<sha256>.json` file stores one strict project/document/title/author/time/parent envelope
in its Drive description. Reads rehash it, reject missing parents and malformed identity, and derive
the complete sorted tip set. The first rename consumes the immutable manifest's `base-<sha256>`
guard. A normal rename names the current event tip; simultaneous writers can append sibling tips;
an explicit reconciliation names every current tip as a parent and preserves every earlier title.
The product and MCP both require the exact 1-20 current guards, and stale drafts add nothing. History
retention is an explicit, independently guarded action. It serializes the complete validated graph
in canonical revision order as `title-snapshot-<sha256>.json`, rehashes that immutable content on
every read, then moves only the already-observed active title events and superseded snapshots into
the recoverable `compacted-title-history/` folder. The snapshot is visible and the exact current tip
set is rechecked before the first move. A rename arriving before that check aborts archival; one
arriving after it stays active and resolves its archived parent from the snapshot. Partial moves and
duplicate snapshot/event overlap remain valid and retryable. Product and MCP results return counts,
never Drive file IDs. New renames stop at 200 active files, while reads/retention tolerate a bounded
400-file concurrency overflow so maintenance cannot deadlock at 201; snapshots are bounded at eight, retained unique events at
5,000, snapshot JSON at 4 MiB, and each run moves at most 200 records with eight requests in flight
inside a 60-second post-snapshot deadline. Real-Drive interruption/quota evidence remains open.

**Check title recovery** is the explicit fail-closed repair path. It can run even when malformed
active title history prevented normal title state from loading. Inspection reads only recognized
active records, the recoverable `compacted-title-history/` archive, and prior
`quarantined-title-history/` records; it validates identity, schema,
content hashes, parent closure, tip bounds, and byte/file ceilings, and returns only counts plus a
SHA-256 `repairRevision`; titles, author metadata, filenames, Drive file IDs, and snapshot bodies do
not cross into automation. **Repair from retained history** requires that exact revision. It derives
the maximal parent-complete graph, appends or reuses its canonical snapshot, re-reads the exact
inventory, and moves nothing if any pre-existing record changed or a concurrent record appeared.
Only then can invalid active records move to recoverable `quarantined-title-history/` and valid active
records move back to `compacted-title-history/`; nothing is trashed or deleted and invalid archived
records remain untouched. A later inspection can include a now-valid parent-complete quarantined
record in a new canonical snapshot without moving or trusting malformed quarantine. Quarantine moves
are prioritized so a bounded partial run can restore readability sooner. Each run inspects at most
501 active, 5,200 archived, and 5,200 quarantined recognized records, at
most 64 snapshots per location and 32 MiB of snapshot bodies, retains the 5,000-event/20-tip/4-MiB
canonical limits, moves at most 200 records with eight in flight, and stops after 120 seconds overall
or 60 seconds in the move phase. Product controls are synchronous; MCP starts bounded background jobs
that heartbeat every 30 seconds and retain count-only terminal results for one hour.

Explicit **Compact Drive history** maintenance first performs a normal pull/flush, checks any MCP
document and research revision guards, and appends one complete content-addressed Yjs snapshot. Only
active update file IDs that this live provider has already applied are then moved, in batches of at
most 200 with eight requests in flight, to the same project's recoverable `compacted-updates/`
folder. An update uploaded concurrently is not in that applied-ID set and remains active. Partial
move failures also remain active and are reported rather than hidden; repeating the action is safe.
Afterward the provider forgets archived file IDs and pulls every remaining active record again. The
webview and MCP response expose counts but never Drive file IDs. Every Drive-project HTTP request,
including each archive move, has a 30-second native deadline. The entire validation/archive phase
also stops after 60 seconds; because the complete snapshot is appended first, a deadline may leave
some records active or archived but cannot invalidate the project, and the action can be retried.
Headless fake-transport and Rust planning tests pass; a real-Drive interruption/cleanup canary and
storage-retention policy remain open.

**Drive & shared projects** is always available from the project sidebar, with a second permanent
**Drive** footer destination. Both open the collaboration home without archiving the current project.
The same reusable connection control used by Ask is present there, so linking an account, choosing
the exact folder, unlinking, and optional mirror Sync are not coupled to an AI menu. Direct access
does not create a local mirror; only **Sync** does.

The explicit catalog query can locate only app-owned `.syzygy-projects` roots across Drive folders visible to the connected account, even when no workspace has been selected locally. Results show the parent folder name and short code; **Join** first validates and persists that exact parent as the single selected workspace, then registers the shared manifest. Ambiguous duplicate roots, orphan roots, unreadable roots, and global root/project counts over the documented bounds fail or are reported as skipped rather than silently rebinding a workspace. Selected-workspace and cross-workspace catalog calls share a 12-second whole-operation deadline. Within each root, at most eight manifest/title reads run concurrently and retain Drive listing order; roots stay serial so an account with many roots cannot multiply that request limit. Pending futures are dropped on timeout and the caller receives a sanitized retry error before the 15-second live-automation response deadline. Individual Drive-project HTTP requests retain their 30-second client deadline, but the catalog deadline cancels them first. Selected-workspace research reads, writes, sync, publishing, polling, and MCP diagnostics remain unchanged and fail closed outside that one persisted folder.

Every local project shows a project-sharing strip. **Share this project** publishes the current full
Yjs state before changing the persisted transport binding. **Join** constructs the same project/document identity from the remote manifest and pulls
before registering the document for UI/MCP automation. The product reports connecting, synced,
error, and disconnected states; it does not claim presence or sub-second real-time delivery.
**Export offline copy** is separate: another installation can import it locally, but the copies have
no ongoing synchronization.

The explicit MCP tool `inspect_drive_project_discovery` invokes the same refresh through the live
webview for LAN testing. It returns at most 200 project/document identities plus a short folder code,
count, truncation state, and time. It returns no OAuth data, Drive file IDs, project titles, or document
content and grants no project mutation authority.
The separate `list_shared_projects` tool returns the same bounded catalog. `share_active_project`
is limited to the active local project, requires the exact current document revision, captures that
exact Yjs state before publishing, and binds only when Drive returns the expected workspace/project/
document identity. `join_shared_project` refetches the catalog, requires all three exact identities,
persists the exact parent workspace, rejects local identity collisions, and waits for the joined
Drive editor to become ready. These explicit calls use the live product boundary; they are not
ambient Drive authority.

`scripts/lan-drive-live-harness.mjs` drives those tools through two exact physical node labels. Its
mutating mode proves guarded share/join; shared-title propagation from each node, stale-title guard
rejection, and restoration; bidirectional and concurrent document convergence; stale-document
rejection; simultaneous scenario-turn siblings; explicit reads of both bodies on both nodes; and
one exact-head/complete-tip reconciliation whose merge revision retains both siblings as parents.
The bounded harness must observe that four-revision merged head on both installations. This remains
pending physical packaged execution for each new build; component or single-profile tests do not
substitute for it.

`npm run test:drive-project-live` creates a temporary project through the real Google endpoints,
appends two logical-writer records, lists/reads them back, and trashes the project folder. The
2026-07-16 run passed listing, round-trip, and cleanup. The deterministic frontend provider fixture
separately proves Yjs state-vector equality after offline edits and reconnect.

## The folder mirror (what makes Drive a first-class destination)

> **Current behavior:** Shared-folder Ask reads directly, logs transcripts through Drive, and can
> apply confirmed literal-value edits to existing native Google Sheets through the Sheets API.
> Plain text, Markdown, JSON, and PDFs are read directly; Google Docs, Sheets, and Slides
> are exported in memory as text or CSV. The mirror below is now an explicit sync option
> for offline/local workflows rather than a prerequisite for collaboration. Manual sync
> also exports native Google files as read-only `.txt`/`.csv` snapshots and never pushes
> those snapshots back as duplicate Drive files.

**Design decision:** direct research reads stay remote-first. The optional local folder is a
user-triggered export/sync surface, not the source of truth and not a collaboration prerequisite.

**One mirror per account and workspace.** The folder is
**`<Documents>/Syzygy Drive/<account email>/<workspace id>`**, created by the first Sync. A
`.syzygy-mirror.json` marker inside names its account and workspace. Sync refuses to run against a
folder whose marker names anything else, or a folder that holds files without a marker, and the
marker is never synced in either direction. The saved workspace choice records the account that
made it. Linking a different account requires choosing a workspace again instead of reusing the
previous account's workspace. Just before uploading, sync rechecks that the account and workspace
did not change while it was pulling. Only the bound folder's own top-level files can be uploaded.

Before 0.1.33 every account and workspace shared `<Documents>/Syzygy`, so files left from one
workspace could be uploaded into another after a switch. That folder is now left exactly as it is
and never synced. **Sync** reports it while it still holds files ("old shared folder not synced"),
so the user can move what belongs to the current workspace by hand.

`google_drive_sync_folder(name)` (two-way, last-write-wins):
- Remote inventory via `files.list`; native Google files export as read-only `.txt`/`.csv`
  snapshots that are never pushed back as duplicates.
- **Pull** remote-newer/missing → write bytes → pin local mtime to Drive's
  `modifiedTime` (via `filetime`).
- **Push** local-newer/missing → media PATCH or multipart create → pin local mtime to
  the returned `modifiedTime`.
- ±2s slack for clock skew. Mtime pinning makes a completed sync a **fixpoint** — no
  echo ping-pong. Subfolders are not synced (v1 is flat).
- Remote filenames that contain traversal, separators, control characters, or Windows-hostile
  characters fail safely with a rename/direct-mode instruction.

**UI surface (Ask top bar):**
- **📁 Folder** — chooses the persisted Drive workspace; direct research uses it immediately.
- **☁ Shared folder** — the per-thread mode toggle. Each exchange retrieves directly from Drive
  before the model call and appends the completed prompt/response to the selected workspace.
- **Confirmed Sheet edits** — requests such as “write this grid to the spreadsheet” become typed
  proposals. The confirmation names the target, starting cell, dimensions, and every value; only
  **Write values** performs the remote mutation. Success copy comes from Google's response.
- **Transcripts**: `ask_<TabName>_001.md` in Drive (name sanitized from the Ask title).
- **☁ Sync** — manual two-way sync, flashes `✓ ⬇pulled ⬆pushed`.
- Closing the Document modal auto-syncs only when the thread folder is exactly the current
  account's selected-workspace mirror (`driveMirror.ts`); any other folder, including the old
  shared `Documents/Syzygy`, never triggers a sync.

## Headless validation

`npm run test:drive-live` uses the normal stored grant and selected workspace. It requires at least
one visible native Google file, extracts the canary value specifically from native Google-file
evidence rather than transcripts or a hard-coded value, sends the normal retrieved context to the
loaded loopback model, and exits nonzero unless the answer contains the canary. Rust tests cover
native export decoding, mirror traversal names, and mirror isolation (offline, with synthetic
files: separate folders per account and workspace, marker refusal, legacy and other-workspace files
never in the upload set);
Vitest covers the final evidence-to-system-prompt boundary.

`npm run test:drive-write-live` creates a temporary native Sheet in the selected workspace, writes
a deterministic 20×10 literal grid through the same Sheets primitive, reads `A1:J20` back through
the Sheets API, compares all 200 values, and trashes the probe. It exits nonzero on write, readback,
comparison, or cleanup failure. Parser tests independently prove malformed, ragged, formula-bearing,
oversized, and out-of-workspace proposals cannot reach the command.
The passing 2026-07-14 production-grant run is recorded in
`audits/runs/DRIVE-WRITE-LIVE-2026-07-14.json`; it confirms all 200 values matched and cleanup
succeeded without committing cell content, file names, file IDs, OAuth data, or the Cloud project
identifier. The same Cloud project now has Drive, Sheets, Docs, and Slides APIs enabled; only the
typed Sheet action is exposed by v0.1.7.

## Known limitations / next steps

- Sync is manual + event-triggered; no watcher/interval yet.
- The optional human-readable mirror remains last-write-wins; shared research projects do not use
  it and instead merge append-only Yjs updates.
- Drive project delivery is polling-based (currently three seconds), not presence or sub-second
  real-time collaboration.
- One selected workspace at a time. Each project binding records that workspace ID and fails closed
  if code attempts to rebind it silently. Shared-title retention is explicit rather than automatic;
  200 active events stop new renames and require a retention run; reads remain bounded at 400 so a
  concurrent overflow can still be retained. A total of 5,000 retained events or a 4-MiB canonical
  snapshot fail closed. Retained title/update archives are not deleted automatically.
- Title repair preserves malformed records in quarantine but does not make them trustworthy, infer
  missing content, adjudicate more than 20 competing tips, delete archives, or authenticate authors.
  A completed repair may require reopening a project whose initial Drive provider was already blocked.
- Native Google Docs and Slides remain read-only research sources in Ask. Native Sheet support is
  currently literal rectangular value replacement from one starting cell; formatting, formulas,
  named-tab selection, structural edits, and conflict-aware revision controls are not yet exposed.
- The restricted Google scope requires consent-screen configuration and public verification.
- Existing v0.1.4 grants must be re-linked once. The reauthorized primary Windows test account
  passed the native-file Drive→local-model harness on 2026-07-14, and the reproduction passed on
  2026-10-29 (`docs/audits/runs/DRIVE-LIVE-2026-10-29.json`), so S-01 is `verified`.
- Refresh-token revocation (user revokes in Google account) surfaces as errors on next
  call → the UI should offer re-link (currently: unlink + link manually).
