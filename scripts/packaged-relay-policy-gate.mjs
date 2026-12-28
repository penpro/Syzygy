// PACKAGED-RELAY-POLICY-GATE: the shared relay approval policy exercised on
// two physical installations — the gap the 2026-08-11 MCP policy run left
// explicitly not proved ("physical packaged two-install interaction").
//
// Primary machine hosts the app-managed relay and a room created through
// real UI input; the second physical installation joins through the real
// product invitation form as a device-bound remote administrator. The
// decisive ledger: an MCP-installed 2-of-2 installation-key policy makes
// the secondary's remote mutation fail closed (both without a bundle and
// at a 1-of-2 quorum shortfall, with its installation-signed approval
// published into shared project state and converged to the host), and a
// 1-of-1 policy scoped to the secondary lets the exact same mutation pass
// relay-side signature verification, appending an installation-signed
// decision that converges back to the host.
//
// Honest boundary: the relay host remains emergency local authority, so
// host-side mutations bypass the quorum by design and the host cannot
// publish approvals through the product surface — a full N-of-M quorum
// with the host as co-signer is therefore not exercisable with two
// installations and stays with the headless relay soak.
//
// Usage: node scripts/packaged-relay-policy-gate.mjs <primary-cdp-port> <secondary-cdp-port> <listen-ip>
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import process from 'node:process'
import { Cdp, byText } from './packaged-ui-cdp.mjs'
import { McpSession, evidenceRecorder, lanCall, spawnHost, terminate, waitFor } from './packaged-wave-lib.mjs'

const primaryCdpPort = Number(process.argv[2])
const secondaryCdpPort = Number(process.argv[3])
const listen = process.argv[4]
if (!primaryCdpPort || !secondaryCdpPort || !listen) {
  throw new Error('usage: node packaged-relay-policy-gate.mjs <primary-cdp-port> <secondary-cdp-port> <listen-ip>')
}
const primaryNode = 'office-primary'
const secondaryNode = 'office-secondary'
const runId = Date.now().toString(36)
const projectTitle = `Relay policy gate ${runId}`
const deadline = Date.now() + 18 * 60_000
// Both installations must run the version this checkout releases.
const expectedVersion = JSON.parse(readFileSync(new URL('../frontend/package.json', import.meta.url), 'utf8')).version
const runDate = new Date().toISOString().slice(0, 10)

const { evidence, log, check, pass, fail } = evidenceRecorder({
  name: `PACKAGED-RELAY-POLICY-GATE-${runDate}`,
  mode: 'packaged-two-install-relay-approval-policy',
  environment: `Two physical Windows machines on the signed ${expectedVersion} installs. Both packaged GUIs driven with real CDP pointer/keyboard events (the second machine over an SSH tunnel to its loopback WebView2 debugger); policy inspection and configuration through the encrypted LAN MCP control plane; the app-managed relay hosted by the primary installation on the private LAN.`,
  tag: 'relay-policy',
})

const settingsButton = `[...document.querySelectorAll('button.foot-icon')].find((el) => el.textContent.trim() === 'Settings')`
const relaySection = `document.querySelector('div[aria-label="App-managed research relay"]')`
// Panel labels are uppercased by CSS, which innerText reflects; match their
// source copy through textContent.
const selfHostedSection = `document.querySelector('section[aria-label="Self-hosted collaboration"]')`
const directorySection = `document.querySelector('section[aria-label="Project device directory"]')`

async function openSettings(cdp, label) {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    if (await cdp.eval(`!!(${relaySection})`)) return
    await cdp.click(settingsButton)
    try {
      await cdp.waitFor(`!!(${relaySection})`, 15_000, `${label} settings panel`)
      return
    } catch {}
  }
  throw new Error(`${label} settings panel did not open`)
}

async function closeSettings(cdp, label) {
  await cdp.click(byText('button', 'Done'))
  await cdp.waitFor(`!(${relaySection})`, 20_000, `${label} settings panel closed`)
}

async function registerDevice(cdp, label) {
  const sectionText = await cdp.waitFor(`(() => { const s = ${directorySection}; return s ? s.innerText : null; })()`,
    120_000, `${label} project device directory`)
  if (sectionText.includes('This installation key is registered')) return false
  const registerButton = byText('section[aria-label="Project device directory"] button', 'Register this device in project')
  // Panels keep mounting around the directory right after a project opens,
  // so a click measured against a settling layout can land elsewhere;
  // re-measure and re-click until the registration confirmation renders.
  for (let attempt = 0; attempt < 6; attempt += 1) {
    await cdp.waitFor(`(() => { const b = ${registerButton}; return !!b && !b.disabled; })()`,
      60_000, `${label} enabled register control`)
    await cdp.click(registerButton)
    try {
      await cdp.waitFor(`${directorySection}.innerText.includes('This installation key is registered')`,
        20_000, `${label} registered confirmation`)
      return true
    } catch {}
  }
  throw new Error(`${label}: device registration did not confirm after repeated real clicks`)
}

// A <details> toggle measured against a still-settling layout can land
// beside the summary; re-measure and re-click until it is actually open.
async function openDetails(cdp, detailsSelector, label) {
  for (let attempt = 0; attempt < 6; attempt += 1) {
    if (await cdp.eval(`(() => { const d = document.querySelector(${JSON.stringify(detailsSelector)}); return !!d && d.open; })()`)) return
    await cdp.click(`document.querySelector(${JSON.stringify(`${detailsSelector} summary`)})`)
    await new Promise((resolve) => setTimeout(resolve, 1_500))
  }
  throw new Error(`${label} did not open after repeated real clicks`)
}

const host = spawnHost({ listen })
let primary
let secondary
try {
  const session = new McpSession(host, deadline)
  await session.request('initialize', {
    protocolVersion: '2025-11-25',
    capabilities: {},
    clientInfo: { name: 'syzygy-relay-policy-gate', version: '1' },
  })
  await waitFor(
    () => session.tool('lan_nodes'),
    (result) => {
      const ids = result.structuredContent.nodes.map((node) => node.nodeId)
      return ids.includes(primaryNode) && ids.includes(secondaryNode)
    },
    90_000, 'both authenticated physical installations', { deadline, tag: 'relay-policy' },
  )
  const [primaryInstall, secondaryInstall] = await Promise.all([
    lanCall(session, primaryNode, 'syzygy_installation'),
    lanCall(session, secondaryNode, 'syzygy_installation'),
  ])
  evidence.primaryVersion = primaryInstall.appVersion
  evidence.secondaryVersion = secondaryInstall.appVersion
  check(`both installations report version ${expectedVersion}`,
    String(evidence.primaryVersion).includes(expectedVersion) && String(evidence.secondaryVersion).includes(expectedVersion))

  primary = await Cdp.connect(primaryCdpPort)
  secondary = await Cdp.connect(secondaryCdpPort)
  await primary.waitFor(`document.body && document.body.innerText.length > 100`, 120_000, 'primary UI')
  await secondary.waitFor(`document.body && document.body.innerText.length > 100`, 120_000, 'secondary UI')

  // ---- Leg 0: start the app-managed relay on the primary through Settings.
  await openSettings(primary, 'primary')
  const relayState = await primary.eval(`${relaySection}.innerText`)
  const expectedEndpoint = `ws://${listen}:`
  if (!relayState.includes('Relay process: running') || !relayState.includes(expectedEndpoint)) {
    await primary.fill(`${relaySection}.querySelector('input:not([type="checkbox"]):not([type="number"])')`, listen)
    const enabled = await primary.eval(`${relaySection}.querySelector('input[type="checkbox"]').checked`)
    if (!enabled) await primary.click(`${relaySection}.querySelector('input[type="checkbox"]')`)
    await primary.click(byText('div[aria-label="App-managed research relay"] button', 'Apply relay settings'))
    await primary.waitFor(
      `(() => { const t = ${relaySection}.innerText; return t.includes('Relay process: running') && t.includes(${JSON.stringify(`ws://${listen}:`)}); })()`,
      60_000, 'relay running on the LAN address')
  }
  const relayEndpoint = (await primary.eval(`${relaySection}.innerText`)).match(/ws:\/\/[0-9.]+:\d+/)?.[0]
  assert.ok(relayEndpoint, 'relay endpoint visible in settings')
  evidence.relayEndpoint = relayEndpoint
  check('app-managed relay running on the private LAN address', relayEndpoint.includes(listen))
  await closeSettings(primary, 'primary')
  log(`relay running at ${relayEndpoint}`)

  // Secondary's public installation-key enrollment request, from its own
  // Settings surface.
  await openSettings(secondary, 'secondary')
  const enrollment = await secondary.waitFor(
    `(() => { const t = document.querySelector('textarea[aria-label="Relay device enrollment request"]'); return t && t.value.length > 10 ? t.value : null; })()`,
    60_000, 'secondary enrollment request')
  await closeSettings(secondary, 'secondary')
  evidence.enrollmentLength = enrollment.length

  // ---- Leg 1: fresh project on the primary, hosted on this relay through
  // the real product controls.
  await lanCall(session, primaryNode, 'create_project', { title: projectTitle }, 40_000)
  await primary.waitFor(`!!${byText('details.self-hosted-project-controls summary', 'Self-hosted relay (advanced)')}`,
    60_000, 'primary connect form')
  await openDetails(primary, 'details.self-hosted-project-controls', 'primary connect form')
  await primary.waitFor(`!!${byText('button', 'Use this app’s relay')}`, 30_000, 'managed relay endpoint loaded into the connect form')
  await primary.click(byText('button', 'Use this app’s relay'))
  await primary.click(`document.querySelector('label.self-hosted-warning input[type="checkbox"]')`)
  await primary.waitFor(`(() => {
    const ack = document.querySelector('label.self-hosted-warning input[type="checkbox"]');
    const btn = ${byText('button', 'Create invitation and connect')};
    return !!ack && ack.checked && !!btn && !btn.disabled;
  })()`, 20_000, 'acknowledged connect control enabled')
  await primary.click(byText('button', 'Create invitation and connect'))
  const hostText = await primary.waitFor(`(() => {
    const s = ${selfHostedSection};
    return s && s.innerText.includes('Member access · admin') ? s.innerText : null;
  })()`, 60_000, 'host room created')
  check('room hosted through real UI with the host installation key enrolled as a signed device-bound admin',
    hostText.includes('Member access · admin') && hostText.includes('signed device'))

  // Builds up to 0.1.29 refuse to sign a relay login whose random room ID,
  // member ID, or capability starts with "-" or "_" (about 9% of new rooms).
  // The host then never connects, so name that here instead of timing out on
  // a later sync check.
  const hostConnection = await primary.waitFor(`(() => {
    const s = ${selfHostedSection};
    if (!s) return null;
    const alert = s.querySelector('p[role="alert"]');
    if (alert) return 'error: ' + alert.innerText;
    return s.querySelector('strong')?.innerText.includes('live') ? 'live' : null;
  })()`, 60_000, 'host connection to its own relay')
  evidence.hostConnection = hostConnection
  check('relay host authenticated to its own room and is live', hostConnection === 'live')

  // ---- Leg 2: register the primary device in the shared project directory.
  await registerDevice(primary, 'primary')
  log('primary device registered')

  // ---- Leg 3: issue a device-bound ADMIN invitation for the secondary's
  // exact enrollment request, through real input.
  await primary.selectByKey(`[...${selfHostedSection}.querySelectorAll('select')].find((el) => [...el.options].some((o) => o.value === 'admin'))`, 'a')
  await primary.fill(`document.querySelector('textarea[aria-label="Collaborator device enrollment request"]')`, enrollment)
  await primary.click(byText('button', 'Issue separate invitation'))
  const invite = await primary.waitFor(
    `(() => { const t = document.querySelector('textarea[aria-label="Issued member invitation"]'); return t && t.value.length > 10 ? t.value : null; })()`,
    60_000, 'issued admin invitation')
  const inviteLabel = await primary.eval(`${byText('label.self-hosted-invite-field span', 'invitation · ')}.innerText`)
  check('admin invitation issued bound to the secondary installation key', inviteLabel.includes('admin'))
  evidence.inviteLength = invite.length

  // ---- Leg 4: join on the secondary through the real invitation form.
  await secondary.click(byText('button.sidebar-empty-action', 'Drive & shared projects'))
  await secondary.waitFor(`!!${byText('details.self-hosted-project-join summary', 'Join a self-hosted project (advanced)')}`,
    30_000, 'secondary join form')
  await openDetails(secondary, 'details.self-hosted-project-join', 'secondary join form')
  await secondary.waitFor(`(() => { const d = document.querySelector('details.self-hosted-project-join'); return d.open && !!d.querySelector('textarea'); })()`,
    20_000, 'secondary join form open')
  await secondary.fill(`document.querySelector('textarea[aria-label="Join self-hosted project invitation"]')`, invite)
  await secondary.click(`document.querySelector('label.self-hosted-warning input[type="checkbox"]')`)
  await secondary.waitFor(`(() => {
    const d = document.querySelector('details.self-hosted-project-join');
    const ta = d.querySelector('textarea');
    const ack = d.querySelector('label.self-hosted-warning input[type="checkbox"]');
    const btn = ${byText('button', 'Join self-hosted project')};
    return ta.value.length > 10 && ack.checked && !!btn && !btn.disabled;
  })()`, 20_000, 'join control enabled with the pasted invitation')
  await secondary.click(byText('button', 'Join self-hosted project'))
  const joinedText = await secondary.waitFor(`(() => {
    const s = ${selfHostedSection};
    return s && s.innerText.includes('Member access') ? s.innerText : null;
  })()`, 60_000, 'secondary joined project')
  check('secondary joined as a device-bound admin member through the real invitation form',
    joinedText.includes('admin') && /signed device/.test(joinedText))

  // ---- Leg 5: register the secondary device, then prove live two-way sync.
  await registerDevice(secondary, 'secondary')
  log('secondary device registered')
  const marker = `Relay policy gate convergence marker ${runId}.`
  const secondaryRead = await lanCall(session, secondaryNode, 'read_active_project')
  assert.equal(secondaryRead.project.title, projectTitle, 'secondary active project is the gate project')
  await lanCall(session, secondaryNode, 'append_active_document', {
    expectedRevision: secondaryRead.document.revision,
    content: marker,
  }, 40_000)
  await waitFor(
    () => lanCall(session, primaryNode, 'read_active_project'),
    (read) => read.document.text.includes(marker),
    60_000, 'secondary append converged to the primary over the relay', { deadline, tag: 'relay-policy' },
  )
  check('live two-way document sync over the self-hosted relay (secondary append reached the host)', true)

  // ---- Leg 6: MCP-installed 2-of-2 installation-key approval policy —
  // the physical gap of the 2026-08-11 run.
  const inspection = await lanCall(session, primaryNode, 'inspect_relay_approval_policy', {}, 40_000)
  const eligible = inspection.relay.projectDeviceDirectory.eligibleSigners.filter((signer) => signer.eligible)
  assert.ok(eligible.length >= 2, `two eligible registered installation signers (saw ${eligible.length})`)
  const signerKeyIds = eligible.map((signer) => signer.keyId).sort()
  evidence.signerKeyIds = signerKeyIds
  const beforeRevision = inspection.relay.room.registryRevision
  const configured = await lanCall(session, primaryNode, 'configure_relay_approval_policy', {
    enabled: true,
    expectedRegistryRevision: beforeRevision,
    requiredApprovals: 2,
    signerKeyIds,
  }, 40_000)
  const installedPolicy = configured.relay.room.policy
  check('2-of-2 installation-key policy installed over MCP under the exact registry revision',
    installedPolicy && installedPolicy.requiredApprovals === 2 &&
    JSON.stringify([...installedPolicy.signerKeyIds].sort()) === JSON.stringify(signerKeyIds) &&
    configured.relay.room.registryRevision > beforeRevision)
  evidence.policyRevisionAfterInstall = configured.relay.room.registryRevision

  // ---- Leg 7a: the relay itself refuses the un-approved remote mutation.
  // The secondary UI still holds the pre-policy membership report, so its
  // rotate submits without an approval bundle. The relay must name its policy
  // as the reason, so a mere stale-revision refusal does not pass here.
  const ownRow = byText('section[aria-label="Self-hosted collaboration"] li', 'this credential')
  const generationOf = (text) => Number(text.match(/generation (\d+)/)?.[1])
  const beforeRotate = await secondary.eval(`${ownRow}.innerText`)
  evidence.generationBefore = generationOf(beforeRotate)
  await secondary.click(`${byText('section[aria-label="Self-hosted collaboration"] li', 'this credential')}.querySelector('button')`)
  const relayRefusal = await secondary.waitFor(`(() => {
    const s = ${selfHostedSection};
    const err = s && s.querySelector('p[role="alert"]');
    return err ? err.innerText : null;
  })()`, 60_000, 'relay-side refusal of the bundle-less mutation')
  evidence.relayRefusal = relayRefusal.slice(0, 300)
  const afterBundleless = await secondary.eval(`${ownRow}.innerText`)
  check('relay refused the bundle-less remote mutation because its approval policy was not satisfied (credential unchanged)',
    /approval policy was not satisfied/.test(relayRefusal) &&
    generationOf(afterBundleless) === evidence.generationBefore)
  log(`relay-side refusal: ${relayRefusal.slice(0, 160)}`)

  // ---- Leg 7b: with the policy visible, the configured secondary signer's
  // attempt publishes its own installation-signed approval and still fails
  // closed at 1 of 2.
  await secondary.eval('window.location.reload()')
  await secondary.waitFor(`(() => { const s = ${selfHostedSection}; return !!s && s.textContent.includes('Shared approval policy · 2 of 2'); })()`,
    90_000, 'secondary sees the 2-of-2 policy')
  await secondary.click(`${byText('section[aria-label="Self-hosted collaboration"] li', 'this credential')}.querySelector('button')`)
  const quorumShortfall = await secondary.waitFor(`(() => {
    const s = ${selfHostedSection};
    const err = s && s.querySelector('p[role="alert"]');
    return err && err.innerText.includes('required installation-key approvals') ? err.innerText : null;
  })()`, 60_000, 'quorum shortfall fail-closed message')
  evidence.quorumShortfall = quorumShortfall.slice(0, 300)
  check('configured-signer attempt failed closed at 1 of 2 with its approval published to the shared project',
    quorumShortfall.includes('1 of 2 required installation-key approvals are active'))
  const afterShortfall = await secondary.eval(`${ownRow}.innerText`)
  assert.equal(generationOf(afterShortfall), evidence.generationBefore, 'credential still unchanged after the shortfall')

  // ---- Leg 7c: the installation-signed approval intent converges to the
  // relay host's own UI through shared project state.
  await primary.eval('window.location.reload()')
  const intentText = await primary.waitFor(`(() => {
    const s = ${selfHostedSection};
    if (!s) return null;
    const t = s.textContent;
    return t.includes('Active shared approval intents') && /intents · [1-9]/.test(t) ? t : null;
  })()`, 120_000, 'approval intent visible on the relay host')
  check('the secondary\'s installation-signed approval intent converged to the relay host',
    /installation-key approval/.test(intentText))

  // ---- Leg 8: re-scope the policy over MCP to a 1-of-1 quorum held by the
  // secondary installation key (the host cannot co-sign through the product
  // surface — it is emergency local authority by design).
  // Identify the secondary's key as the one bound to its admin member row.
  const deviceSuffix = beforeRotate.match(/device ([A-Za-z0-9_-]{8})/)?.[1]
  const secondarySigner = signerKeyIds.find((keyId) => keyId.endsWith(deviceSuffix ?? '@'))
  assert.ok(secondarySigner, `secondary signer key resolved from its member row (suffix ${deviceSuffix})`)
  const reInspect = await lanCall(session, primaryNode, 'inspect_relay_approval_policy', {}, 40_000)
  const reScoped = await lanCall(session, primaryNode, 'configure_relay_approval_policy', {
    enabled: true,
    expectedRegistryRevision: reInspect.relay.room.registryRevision,
    requiredApprovals: 1,
    signerKeyIds: [secondarySigner],
  }, 40_000)
  check('policy re-scoped over MCP to a 1-of-1 quorum held by the secondary installation key',
    reScoped.relay.room.policy?.requiredApprovals === 1 &&
    reScoped.relay.room.policy?.signerKeyIds.length === 1)

  // ---- Leg 9: the exact same remote mutation now passes relay-side
  // verification with the complete installation-signed bundle.
  await secondary.eval('window.location.reload()')
  await secondary.waitFor(`(() => { const s = ${selfHostedSection}; return !!s && s.textContent.includes('Shared approval policy · 1 of 1'); })()`,
    90_000, 'secondary sees the 1-of-1 policy')
  await secondary.click(`${byText('section[aria-label="Self-hosted collaboration"] li', 'this credential')}.querySelector('button')`)
  const rotated = await secondary.waitFor(`(() => {
    const s = ${selfHostedSection};
    const msg = s && s.querySelector('p[role="status"]');
    return msg && msg.innerText.includes('rotated') ? msg.innerText : null;
  })()`, 90_000, 'relay-verified rotate under the satisfied quorum')
  evidence.rotateMessage = rotated.slice(0, 300)
  check('remote mutation executed through the relay-verified approval bundle (capability rotated)',
    /rotated to generation \d+/.test(rotated))
  check('successful remote mutation appended an installation-signed decision to shared project history',
    rotated.includes('installation-signed decision was added to shared project history'))
  const afterRotate = await secondary.eval(`${ownRow}.innerText`)
  evidence.generationAfter = generationOf(afterRotate)
  check('member capability generation advanced exactly once under the quorum',
    evidence.generationAfter === evidence.generationBefore + 1)

  // ---- Leg 10: the signed decision record converges to the relay host.
  await primary.eval('window.location.reload()')
  const historyText = await primary.waitFor(`(() => {
    const h = document.querySelector('div[aria-label="Shared relay administration history"]');
    const entries = h ? [...h.querySelectorAll('li')].map((el) => el.textContent) : [];
    return entries.length ? entries.join(' | ') : null;
  })()`, 120_000, 'shared administration history on the relay host')
  check('the installation-signed remote-administration decision converged to the relay host',
    /rotated member/.test(historyText) && historyText.includes(secondarySigner.slice(-8)))
  evidence.decisionHistoryExcerpt = historyText.slice(0, 400)

  const finalInspection = await lanCall(session, primaryNode, 'inspect_relay_approval_policy', {}, 40_000)
  evidence.finalRegistryRevision = finalInspection.relay.room.registryRevision
  evidence.finalMemberCounts = finalInspection.relay.room.memberCounts
  check('relay registry advanced and the admin member survived rotation (same member, new capability)',
    finalInspection.relay.room.memberCounts.admins >= 2 &&
    finalInspection.relay.room.registryRevision > evidence.policyRevisionAfterInstall)

  evidence.notProved = [
    'Host-side approval publication: the relay host is emergency local authority, its mutations bypass the quorum by design, and the product surface gives it no approval-publishing control, so a full N-of-M quorum with the host as co-signer is not exercisable with two installations.',
    'Authenticated human identity behind either installation key.',
    'Adversarial bundle classes and stale replay (covered by the headless relay soak, not re-run here).',
  ]
  await pass()
} catch (error) {
  await fail(error)
} finally {
  primary?.close()
  secondary?.close()
  terminate(host)
}
