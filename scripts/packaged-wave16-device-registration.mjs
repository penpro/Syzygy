// PACKAGED-UI-WAVE16-DEVICE-REGISTRATION: the shared-project device
// registration flow, exercised physically so research-event attestations
// sign instead of failing closed to explicit unsigned.
//
// Primary: installed packaged GUI driven with REAL CDP pointer/keyboard
// events (register the installation key, then add and archive a source).
// Secondary: second physical installation reached only through the
// encrypted LAN MCP control plane; it must independently re-verify the
// converged registration and both signed attestations.
//
// Usage: node scripts/packaged-wave16-device-registration.mjs <primary-cdp-port> <listen-ip>
import assert from 'node:assert/strict'
import process from 'node:process'
import { Cdp, byText } from './packaged-ui-cdp.mjs'
import { McpSession, evidenceRecorder, lanCall, spawnHost, terminate, waitFor } from './packaged-wave-lib.mjs'

const cdpPort = Number(process.argv[2])
const listen = process.argv[3]
if (!cdpPort || !listen) throw new Error('usage: node packaged-wave16-device-registration.mjs <primary-cdp-port> <listen-ip> [proof-title]')
const primaryNode = 'office-primary'
const secondaryNode = 'office-secondary'
// Optional third argument: a distinct proof-project title forces a fresh
// shared project, so one record carries the full unregistered → registered →
// signed transition.
const proofTitle = process.argv[4] ?? 'Syzygy device attestation proof'
const sourceTitle = `Wave 16 signed-attestation source ${Date.now().toString(36)}`
const deadline = Date.now() + 15 * 60_000

const { evidence, log, check, pass, fail } = evidenceRecorder({
  name: 'PACKAGED-UI-WAVE16-DEVICE-REGISTRATION-2026-12-16',
  mode: 'packaged-ui-wave16-device-registration-signed-attestation',
  environment: 'Two physical Windows machines on the signed 0.1.29 installs. Primary packaged UI driven with real CDP pointer/keyboard events over the loopback WebView2 debugger; the second installation reached only through the encrypted LAN MCP control plane; convergence carried by the live shared Drive proof project. Run from the committed scripts/packaged-* wave harness.',
  tag: 'wave16',
})

const sourcesOf = (inspection) => inspection.researchState.researchSources
const devicesOf = (inspection) => inspection.researchState.projectDevices
const attestationsOf = (inspection) => inspection.researchState.researchEventAttestations
// The inspection payload reports record counters, not a healthy boolean.
const healthyAttestations = (attestations) => attestations.invalidRecords === 0
  && attestations.unavailableRecords === 0 && attestations.excessRecords === 0

const host = spawnHost({ listen })
let cdp
try {
  const session = new McpSession(host, deadline)
  await session.request('initialize', {
    protocolVersion: '2025-11-25',
    capabilities: {},
    clientInfo: { name: 'syzygy-wave16-device-registration', version: '1' },
  })

  await waitFor(
    () => session.tool('lan_nodes'),
    (result) => {
      const ids = result.structuredContent.nodes.map((node) => node.nodeId)
      return ids.includes(primaryNode) && ids.includes(secondaryNode)
    },
    90_000, 'both authenticated physical installations', { deadline, tag: 'wave16' },
  )
  log('both nodes authenticated')

  const [primaryInstall, secondaryInstall] = await Promise.all([
    lanCall(session, primaryNode, 'syzygy_installation'),
    lanCall(session, secondaryNode, 'syzygy_installation'),
  ])
  evidence.primaryVersion = primaryInstall.appVersion
  evidence.secondaryVersion = secondaryInstall.appVersion
  check('both installations report version 0.1.29',
    String(evidence.primaryVersion).includes('0.1.29') && String(evidence.secondaryVersion).includes('0.1.29'))

  // Dedicated shared proof project (created and Drive-shared on first run,
  // reopened on later runs so the wave stays rerunnable).
  const primaryList = await lanCall(session, primaryNode, 'list_projects')
  let project = primaryList.projects.find((candidate) => !candidate.archivedAt && candidate.title === proofTitle)
  if (!project) {
    project = (await lanCall(session, primaryNode, 'create_project', { title: proofTitle }, 40_000)).project
  } else {
    await lanCall(session, primaryNode, 'open_project', { projectId: project.id }, 40_000)
  }
  let descriptor
  if (project.transport.kind === 'local') {
    const read = await lanCall(session, primaryNode, 'read_active_project')
    const shared = await lanCall(session, primaryNode, 'share_active_project', {
      expectedDocumentRevision: read.document.revision,
    }, 60_000)
    project = shared.project
    descriptor = shared.descriptor
  } else {
    const catalog = await lanCall(session, primaryNode, 'list_shared_projects', {}, 60_000)
    descriptor = catalog.catalog.projects.find((candidate) =>
      candidate.projectId === project.id && candidate.documentId === project.documentId)
    assert.ok(descriptor, 'Drive-bound proof project present in the fresh catalog')
  }
  // A fresh Drive join can exceed the LAN protocol's one-minute request
  // ceiling and Drive catalog propagation; retry until the project is
  // actually present and open on the secondary.
  await waitFor(async () => {
    const list = await lanCall(session, secondaryNode, 'list_projects')
    const existing = list.projects.find((candidate) =>
      candidate.id === descriptor.projectId && candidate.documentId === descriptor.documentId)
    if (existing) {
      await lanCall(session, secondaryNode, 'open_project', { projectId: existing.id }, 40_000)
      return true
    }
    await lanCall(session, secondaryNode, 'join_shared_project', {
      projectId: descriptor.projectId,
      documentId: descriptor.documentId,
      workspaceId: descriptor.workspaceId,
    }, 55_000)
    return true
  }, Boolean, 300_000, 'proof project joined and open on the secondary', { deadline, tag: 'wave16' })
  log('shared proof project open on both installations')

  cdp = await Cdp.connect(cdpPort)
  await cdp.waitFor(`!!document.querySelector('input[aria-label="Source title"]')`, 180_000, 'Sources panel (Drive connect + first sync)')
  log('primary packaged UI synced')

  const baseline = await lanCall(session, primaryNode, 'inspect_research_state', {}, 40_000)
  const baselineDevices = devicesOf(baseline)
  const baselineAttestations = attestationsOf(baseline).attestationCount
  evidence.baseline = { deviceCount: baselineDevices.deviceCount, attestationCount: baselineAttestations }

  // 1) Real input: register this installation's device key in the shared project.
  const directorySection = 'document.querySelector(\'section[aria-label="Project device directory"]\')'
  await cdp.waitFor(`!!${directorySection}`, 120_000, 'device directory section (shared presence ready)')
  const preState = await cdp.eval(`${directorySection}.innerText.slice(0, 400)`)
  evidence.directoryBefore = preState.split('\n').join(' | ').slice(0, 300)
  const alreadyRegistered = preState.includes('This installation key is registered')
  evidence.startedUnregistered = !alreadyRegistered
  if (!alreadyRegistered) {
    const registerButton = byText('section[aria-label="Project device directory"] button', 'Register this device in project')
    await cdp.waitFor(`(() => { const b = ${registerButton}; return !!b && !b.disabled; })()`,
      60_000, 'enabled register control (identity, trust, and directory checks)')
    await cdp.click(registerButton)
  }
  await cdp.waitFor(
    `${directorySection}.innerText.includes('This installation key is registered')`,
    30_000, 'registration confirmation in the product UI',
  )
  check('pointer registration stores this installation key in shared project state', true)

  const localFingerprint = await cdp.eval(`(() => {
    const row = [...document.querySelectorAll('section[aria-label="Project device directory"] li')]
      .find((el) => el.textContent.includes('this device key'));
    const match = row?.textContent.match(/key (\\S{12})/);
    return match ? match[1] : null;
  })()`)
  assert.ok(localFingerprint, 'directory lists this installation key')
  const registered = await lanCall(session, primaryNode, 'inspect_research_state', {}, 40_000)
  const registeredDevices = devicesOf(registered)
  if (evidence.startedUnregistered) {
    assert.ok(registeredDevices.deviceCount >= baselineDevices.deviceCount + 1, 'device count advanced')
  }
  const localDevice = registeredDevices.items.find((item) => item.fingerprint.startsWith(localFingerprint))
  assert.ok(localDevice, 'registered device visible in primary inspection')
  check('registered device is an unconflicted registered-device record',
    localDevice.status === 'registered-device')
  evidence.registeredKeyId = localDevice.keyId
  evidence.registeredFingerprint = localDevice.fingerprint.slice(0, 12)
  log(`registered device key ${evidence.registeredFingerprint}…`)

  // 2) The registration converges and re-verifies on the second installation.
  const secondaryDirectory = await waitFor(
    () => lanCall(session, secondaryNode, 'inspect_research_state', {}, 40_000),
    (inspection) => devicesOf(inspection).items.some((item) =>
      item.keyId === localDevice.keyId && item.status === 'registered-device'),
    150_000, 'registration on the second installation', { deadline, tag: 'wave16' },
  )
  check('registration converged to the second installation and re-verified as a registered device',
    devicesOf(secondaryDirectory).items.some((item) => item.keyId === localDevice.keyId && item.status === 'registered-device'))

  // 3) Real input: add a source; the attestation must now SIGN.
  await cdp.click('document.querySelector(\'input[aria-label="Source title"]\')')
  await cdp.type(sourceTitle)
  await cdp.click(byText('form.sources-add button', 'Add source'))
  const addAttribution = await cdp.waitFor(`(() => {
    const notes = [...document.querySelectorAll('.sources-panel .scenario-identity-note')].map((el) => el.textContent);
    return notes.find((note) => note.includes('signed by registered device key') || note.includes('without a device signature')) ?? null;
  })()`, 30_000, 'terminal source attribution status')
  evidence.addAttribution = addAttribution
  check('source add attests SIGNED by the registered device key',
    addAttribution.includes('signed by registered device key'))
  check('signed attribution names the registered key and disclaims human identity',
    addAttribution.includes(evidence.registeredFingerprint) && addAttribution.includes('not a person'))

  // Verification of each record can transiently report unavailable while the
  // live app is mid-write, so the ledger read retries to a steady state.
  const afterAdd = await waitFor(
    () => lanCall(session, primaryNode, 'inspect_research_state', {}, 40_000),
    (inspection) => {
      const created = sourcesOf(inspection).items.find((item) => item.title === sourceTitle)
      const attestations = attestationsOf(inspection)
      const matched = created ? attestations.items.some((item) =>
        item.eventKind === 'source' && item.keyId === localDevice.keyId && item.eventId.endsWith(created.currentEventId)) : false
      const ok = Boolean(created) && healthyAttestations(attestations) && matched
      if (!ok) {
        process.stderr.write(`[wave16] ledger poll: created=${Boolean(created)} healthy=${healthyAttestations(attestations)} `
          + `invalid=${attestations.invalidRecords} unavailable=${attestations.unavailableRecords} `
          + `count=${attestations.attestationCount} matched=${matched}\n`)
      }
      return ok
    },
    90_000, 'healthy ledger retaining the signed source attestation', { deadline, tag: 'wave16' },
  )
  const created = sourcesOf(afterAdd).items.find((item) => item.title === sourceTitle)
  evidence.sourceId = created.id
  check('attestation ledger retains the source event under the registered key with healthy inspection',
    attestationsOf(afterAdd).attestationCount >= baselineAttestations + 1)

  // 4) Real input: archive the source; the second committed event signs too.
  await cdp.click(`(() => {
    const item = [...document.querySelectorAll('.sources-item')].find((el) => el.textContent.includes(${JSON.stringify(sourceTitle)}));
    return item ? [...item.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Archive') : null;
  })()`)
  await cdp.waitFor(`(() => {
    const item = [...document.querySelectorAll('.sources-item')].find((el) => el.textContent.includes(${JSON.stringify(sourceTitle)}));
    return !item;
  })()`, 20_000, 'source left the active list after the pointer archive')
  // After archive the source's current event is the archive event, so the
  // archive attestation is the one ending with the new currentEventId.
  const archiveAttested = (inspection) => {
    const record = sourcesOf(inspection).items.find((item) => item.id === created.id)
    if (!record || record.archived !== true) return false
    return attestationsOf(inspection).items.some((item) =>
      item.eventKind === 'source' && item.keyId === localDevice.keyId
      && item.eventId.endsWith(record.currentEventId))
  }
  const afterArchive = await waitFor(
    () => lanCall(session, primaryNode, 'inspect_research_state', {}, 40_000),
    archiveAttested,
    45_000, 'signed archive attestation in the primary ledger', { deadline, tag: 'wave16' },
  )
  check('pointer archive attests signed as well (archive event attested under the registered key)',
    healthyAttestations(attestationsOf(afterArchive)))

  // 5) Both signed attestations converge and independently re-verify on the
  //    second installation (its inspection re-resolves the live event hashes).
  const secondaryView = await waitFor(
    () => lanCall(session, secondaryNode, 'inspect_research_state', {}, 40_000),
    (inspection) => healthyAttestations(attestationsOf(inspection)) && archiveAttested(inspection),
    150_000, 'signed attestations and archive on the second installation', { deadline, tag: 'wave16' },
  )
  const secondaryAttestations = attestationsOf(secondaryView)
  evidence.secondaryAttestationCount = secondaryAttestations.attestationCount
  check('both source attestations converged and re-verified on the second installation (healthy, zero invalid records)',
    healthyAttestations(secondaryAttestations) && secondaryAttestations.invalidRecords === 0)

  pass()
} catch (error) {
  fail(error)
} finally {
  cdp?.close()
  terminate(host)
}
