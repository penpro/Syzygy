# Syzygy LAN MCP control plane

Syzygy can expose two or more installed applications to one MCP-capable test host on a private
local network. This is an offline-capable **control and test plane**. It does not yet synchronize
research by itself: shared Drive-backed Yjs is the current project transport, while WebSocket and
direct peer transports remain future siblings.

## Shape

```text
ChatGPT / Codex
  `- stdio MCP: lan-mcp-host.mjs
       `- authenticated 127.0.0.1 control attachment
            `- coordinator owned by primary Syzygy app (explicit private-LAN listener)
                 |- Syzygy.exe --lan-agent (primary, outbound)
                 |    `- Syzygy.exe --mcp -> authenticated 127.0.0.1 GUI bridge
                 `- Syzygy.exe --lan-agent (second computer, outbound)
                      `- Syzygy.exe --mcp -> authenticated 127.0.0.1 GUI bridge
```

The app's GUI bridge never listens on the LAN. Each packaged agent connects outbound, starts the
installed binary's normal stdio MCP mode, and forwards only MCP JSON-RPC. The coordinator exposes
four stable tools:

- `lan_nodes` lists authenticated installations.
- `lan_node_tools` discovers the native tools on one installation.
- `lan_call` invokes one native tool on one installation. Native revision guards still apply.
- `lan_probe` runs bounded read-only status and tool discovery on every connected installation.

## Security contract

- The coordinator binds `127.0.0.1` unless an explicit address is provided. For LAN use, bind the
  primary computer's private address, not `0.0.0.0` and never a public interface.
- A 256-bit pairing key is read from a file, not accepted on the command line. Copy that file to
  the second computer through a trusted local channel. Do not put it in the repository or Drive.
- A fresh server and client nonce authenticate the node with HMAC-SHA-256. HKDF-SHA-256 derives
  direction-specific session keys. Every subsequent frame uses AES-256-GCM with a monotonic
  replay counter bound into authenticated additional data.
- Frames are capped at 12 MiB. Operations default to 20 seconds and cannot exceed 60 seconds.
  Heartbeats run every 15 seconds and the coordinator evicts a silent node after 45 seconds.
- A node ID is a routing label, not a human identity or authorization claim. Possession of the
  pairing key authorizes access to the native MCP tools available on that installation.
- The control plane does not add ambient Drive, filesystem, model, or credential authority. Each
  native Syzygy tool keeps its existing proposal, confirmation, revision, and disclosure boundary.

Use this only on a trusted private LAN. Prefer an isolated research VLAN for sensitive work. The
pairing key protects and encrypts the protocol but cannot make a compromised endpoint trustworthy.

## One-time setup

On the primary computer, use **Create pairing file & start host** in Syzygy. The native app creates
the key without overwriting an existing file. Copy it securely to the second computer; do not put it
in Drive or the repository. Record the primary computer's private IPv4
address, for example `192.168.1.20`. Allow inbound TCP port `37663` only on the Windows **Private**
network profile and only from the office subnet. Do not configure router port forwarding.

The installed executable path is available in **Settings -> Connect an LLM** or through the local
`syzygy_installation` MCP tool.

## Configure the primary installed computer

Install Node.js once on the primary development computer. In Syzygy, open **Settings -> Private
LAN test connection**, enable the connection, and enable **Host the collaboration developer network
on this computer**. Enter a unique label such as `office-primary`, this computer's explicit private
IP, port `37663`, and the local pairing-key file. Choose **Apply developer connection**.

Syzygy now owns the coordinator and its primary outbound agent across launches. It starts the
coordinator first, supervises both processes, and stops/reaps the agent followed by the coordinator
during disable, reconfiguration, update, or app shutdown. The control attachment is available only
on `127.0.0.1:37664`; it uses a separate authenticated protocol and is never exposed on the LAN.

## Connect ChatGPT/Codex on the primary computer

After host mode is applied and running, choose **Connect Codex to this private network**. Syzygy
materializes the authenticated loopback attachment under its app cache, registers it in Codex's
shared MCP configuration, and tells you whether one Codex restart is required. After that restart,
the assistant should call `lan_nodes` and `lan_probe` itself; a person should not have to paste
commands or report booleans during normal operation.
The button is also the explicit authorization for Codex to run LAN test-tool writes without repeated
approval prompts. Native revision guards, bounded operations, and pairing-key authentication remain
in force; ordinary non-LAN Syzygy MCP writes retain their conservative prompt-on-write default.

The repository wrapper below is diagnostic-only. It remains useful for protocol development but is
not the installed product path.

The host wrapper first probes the authenticated loopback control port. When the app owns the
coordinator it attaches without starting a duplicate server or agent. If app host mode is off, the
wrapper retains the older self-owned coordinator/primary-agent behavior as a diagnostic fallback.
Use this stdio MCP shape, replacing the private address, executable, Node, and key paths:

```toml
[mcp_servers.syzygy_lan]
command = "C:\\Program Files\\nodejs\\node.exe"
args = [
  "D:\\PolicyPad\\syzygy\\scripts\\lan-mcp-host.mjs",
  "--listen", "192.168.1.20",
  "--port", "37663",
  "--key-file", "C:\\Users\\you\\.syzygy-lan.key",
  "--local-executable", "C:\\Program Files\\Syzygy\\Syzygy.exe",
  "--local-node-id", "office-primary"
]
```

Restart or reconnect the MCP host after changing its configuration. Keep the primary Syzygy app
open while using app-owned host mode; closing it intentionally closes the developer network.

## Join the second installed computer

In the installed app, open **Settings -> Private LAN test connection**, enable the connection, and
enter a unique computer label such as `office-secondary`, the primary computer's private address,
port `37663`, and the local copy of the pairing-key file. Leave host mode off and choose
**Apply developer connection**. The app starts
the outbound agent now and again on later launches; disabling, changing, or closing Syzygy stops and
reaps that child. Updates therefore no longer require a person to keep a PowerShell window alive.
Only routing metadata and the key-file path are persisted; key contents never enter the webview.
Settings reports the child process and encrypted handshake separately. **Authenticated** means the
coordinator completed the keyed handshake; **retrying** means the supervised child exists but has not
connected. The panel shows the last authenticated time, retry count, sanitized failure, and
**Reconnect now**. A two-second parent supervisor restarts a child that exits, while the child's
network retry loop remains bounded.

For diagnosis only, the equivalent foreground command is:

```powershell

& "C:\Program Files\Syzygy\Syzygy.exe" `
  --lan-agent `
  --node-id office-secondary `
  --coordinator 192.168.1.20 `
  --port 37663 `
  --key-file "$env:USERPROFILE\.syzygy-lan.key"
```

The agent reconnects with bounded exponential backoff if the coordinator restarts.

Ask the MCP host to call `lan_nodes`, then `lan_probe`. If a GUI is closed, call the native
`launch_syzygy` tool on that node through `lan_call`, then probe again.

## Headless evidence

All commands should be supervised through the repository watchdog:

```powershell
cd D:\PolicyPad\syzygy
node scripts\run-with-heartbeat.mjs --timeout-seconds 60 --heartbeat-seconds 15 -- node --test scripts\lan-bridge.test.mjs
node scripts\run-with-heartbeat.mjs --timeout-seconds 60 --heartbeat-seconds 15 -- node --test scripts\lan-agent-supervisor.test.mjs
node scripts\run-with-heartbeat.mjs --timeout-seconds 60 --heartbeat-seconds 15 -- node --test scripts\lan-dev-mode.test.mjs
node scripts\run-with-heartbeat.mjs --timeout-seconds 90 --heartbeat-seconds 15 -- node scripts\lan-mcp-harness.mjs
node scripts\run-with-heartbeat.mjs --timeout-seconds 90 --heartbeat-seconds 15 -- node scripts\lan-packaged-agent-harness.mjs
node scripts\run-with-heartbeat.mjs --timeout-seconds 120 --heartbeat-seconds 30 -- node scripts\lan-drive-live-harness.mjs --listen 192.168.1.20 --port 37663 --key-file "$env:USERPROFILE\.syzygy-lan.key" --local-executable "$env:LOCALAPPDATA\Syzygy\Syzygy.exe" --primary-node office-primary --secondary-node office-secondary --mutate
```

The first suite checks authentication, key separation, encryption, tamper detection, replay
rejection, identity bounds, and deadlines. The developer-mode lifecycle suite proves authenticated
loopback MCP attachment, invalid-key rejection, process exit, and release of both listeners. The
two-node harness starts a coordinator and two isolated fake
installations, proves independent mutation routing, rejects an invalid key, and proves disconnect
cleanup. The third connects the compiled Rust `Syzygy.exe --lan-agent` to the Node coordinator,
discovers all native MCP tools, and calls installation self-description through the encrypted path.
Both harnesses reserve agent and control ports independently, wait for both listeners, terminate
only their owned child handles before a checked `taskkill` fallback, wait for agent exit, and close
the coordinator through stdin. A discarded Windows termination failure is a test failure; success
must return to the command prompt rather than merely printing JSON and leaving a process alive.
The packaged-UI waves build on the same control plane from committed drivers:
`scripts/packaged-ui-cdp.mjs` (real pointer/keyboard events over the loopback WebView2 debugger),
`scripts/packaged-wave-lib.mjs` (MCP attach, routed `lan_call`, heartbeat polling, evidence
contract), and `scripts/packaged-update-via-cdp.mjs` (the product's own disclosed in-app update).
See `docs/DEVELOPMENT.md` § "Packaged-UI wave harness" for the launch/tunnel procedure; wave
scripts such as `scripts/packaged-wave16-device-registration.mjs` compose these.

The physical `--mutate` gate first reads the exact shared-title guards, renames from the primary and
waits for the secondary projection, proves an old guard is rejected, renames back through the
secondary and waits for the primary, then restores the original title. It additionally creates one
proof scenario and turn, makes simultaneous
exact-revision edits on both installations, explicitly reads both immutable sibling bodies back
from both nodes, requires the same selected head and complete two-tip set on each, invokes
`reconcile_scenario_turn` with those exact guards, and requires one four-revision merge head whose
parents are both siblings on both nodes. A stale follow-up must add no fifth revision. Output remains
limited to booleans and counts. The harness has a fifteen-minute absolute deadline (each cross-node
propagation wait rides the quota-bounded 30-second Drive poll); individual polling waits heartbeat
every 15 seconds and single MCP requests never exceed one minute.

## Honest current limit

The decisive packaged two-install run was rerun and recorded on 2026-12-16 against the signed
0.1.29 installations, which expose the full ≥46-tool native catalog
(`docs/audits/runs/LAN-DRIVE-LIVE-2026-12-16.json`: all sixteen mutate-ledger booleans passed,
including the scenario sibling-reconciliation and shared-title loops added after the 2026-10-29
pass). The physical harness fails
unless the exact two nodes connect, expose guarded catalog/share/join plus explicit scenario index and
turn-revision readback, propagate guarded title changes both ways, reject a stale title guard,
restore the original title, discover the same turn identity/head on both nodes, converge the document
baseline and concurrent appends, retain both simultaneous scenario revision bodies on both
installations, project the same selected head and complete tip set, converge the explicit all-parent
merge revision, and reject stale document and scenario writes
without printing proof text. That proves the tested Drive path only; it does not
claim presence, sub-second delivery, WebSocket or peer transport, authenticated human identity,
packaged pointer interaction, or arbitrary crash recovery.
