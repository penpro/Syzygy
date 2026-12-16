// DRIVE-COMPACTION-REPAIR: real-Drive update/title compaction plus
// interruption repair on the physical installations. A dedicated shared
// project takes the forced mid-run interruption (bounded blast radius); the
// aged long-lived proof project then takes retention + compaction over real
// months-old history, and the second installation proves two-way sync is
// alive after compaction.
//
// Usage: node scripts/drive-compaction-repair-harness.mjs <listen-ip>
// Requires: the packaged GUI running on the primary (this harness will kill
// and relaunch it once, by design), the secondary reachable through the LAN
// coordinator, Drive linked on both.

import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import {
  McpSession, lanCall, spawnHost, terminate, waitFor, evidenceRecorder,
} from './packaged-wave-lib.mjs'

const listen = process.argv[2]
if (!listen) throw new Error('usage: node drive-compaction-repair-harness.mjs <listen-ip>')
const primaryNode = 'office-primary'
const secondaryNode = 'office-secondary'
const runId = Date.now().toString(36)
const dedicatedTitle = `Drive compaction proof ${runId}`
const proofTitle = 'Syzygy live collaboration proof'
const deadline = Date.now() + 14 * 60_000

const { evidence, log, check, pass, fail } = evidenceRecorder({
  name: 'DRIVE-COMPACTION-REPAIR-2026-12-16',
  mode: 'real-drive-compaction-and-interruption-repair',
  environment: 'Two physical Windows installations on the signed 0.1.29 builds; live Google Drive '
    + 'workspace on the production OAuth consent screen. A dedicated shared project takes a forced '
    + 'mid-compaction process kill and relaunch; the aged live proof project takes title retention '
    + 'and update compaction over real accumulated history with a two-way sync proof after.',
  tag: 'compaction',
})

const sleep = (ms) => new Promise((resolve) => { setTimeout(resolve, ms) })
const powershell = (command) => new Promise((resolve, reject) => {
  execFile('powershell.exe', ['-NoProfile', '-Command', command], (error, stdout) => {
    if (error) reject(error)
    else resolve(stdout.trim())
  })
})
const guiPid = async () => {
  const out = await powershell(
    "Get-CimInstance Win32_Process -Filter \"Name='Syzygy.exe'\" | "
    + "Where-Object { $_.CommandLine -notmatch '--lan-agent' -and $_.CommandLine -notmatch '--mcp' } | "
    + 'Select-Object -ExpandProperty ProcessId')
  const pids = out.split(/\s+/).filter(Boolean).map(Number)
  assert.equal(pids.length, 1, `exactly one GUI process expected, saw [${pids.join(', ')}]`)
  return pids[0]
}

const host = spawnHost({ listen })
try {
  const session = new McpSession(host, deadline)
  await session.request('initialize', {
    protocolVersion: '2025-11-25',
    capabilities: {},
    clientInfo: { name: 'drive-compaction-repair-harness', version: '1' },
  })
  await waitFor(
    () => session.tool('lan_nodes'),
    (result) => {
      const ids = result.structuredContent.nodes.map((node) => node.nodeId)
      return ids.includes(primaryNode) && ids.includes(secondaryNode)
    },
    90_000, 'both authenticated physical installations', { deadline, tag: 'compaction' },
  )
  log('both nodes authenticated')

  const readPrimary = () => lanCall(session, primaryNode, 'read_active_project', {}, 40_000)
  const researchRevision = async () =>
    (await lanCall(session, primaryNode, 'inspect_research_state', {}, 40_000)).researchState.revision
  const compactOnce = async () => {
    const read = await readPrimary()
    return lanCall(session, primaryNode, 'compact_drive_project', {
      expectedDocumentRevision: read.document.revision,
      expectedResearchRevision: await researchRevision(),
    }, 55_000)
  }
  const compactToCompletion = async (label) => {
    let last = null
    let bridgeTimeouts = 0
    for (let round = 0; round < 16; round += 1) {
      let result
      try {
        result = await compactOnce()
      } catch (error) {
        if (/not ready for maintenance/.test(error.message)) {
          await sleep(10_000)
          continue
        }
        // A large backlog can exceed the live bridge's 15-second response
        // budget; completed Drive moves persist, so a bounded retry resumes
        // where the previous run got to.
        if (/did not answer in time/.test(error.message)) {
          bridgeTimeouts += 1
          await sleep(20_000)
          continue
        }
        throw error
      }
      last = result.compaction
      assert.equal(last.failedArchiveCount, 0, `${label}: no failed archive moves`)
      if (last.complete) return { ...last, bridgeTimeouts }
    }
    throw new Error(`${label}: compaction did not complete within the bounded runs`)
  }
  const retainWhenReady = async (label) => waitFor(async () => {
    const read = await readPrimary()
    try {
      return await lanCall(session, primaryNode, 'retain_drive_title_history', {
        expectedTitleRevisionGuards: read.sharedTitle.revisionGuards,
      }, 55_000)
    } catch (error) {
      if (/not ready for maintenance/.test(error.message)) return null
      throw error
    }
  }, (result) => result !== null, 120_000, label, { deadline, tag: 'compaction' })
  const pollRepairJob = async (jobId, label) => waitFor(
    () => lanCall(session, primaryNode, 'inspect_drive_title_repair_job', { jobId }, 40_000),
    (result) => result.titleRepairJob.status !== 'running' && result.titleRepairJob.status !== 'queued',
    120_000, label, { deadline, tag: 'compaction' },
  )

  // ---- Leg A: dedicated project, real history, forced interruption ----
  const created = await lanCall(session, primaryNode, 'create_project', { title: dedicatedTitle }, 40_000)
  const firstRead = await readPrimary()
  await lanCall(session, primaryNode, 'share_active_project', {
    expectedDocumentRevision: firstRead.document.revision,
  }, 55_000)
  log('dedicated project shared')
  await waitFor(
    () => readPrimary(),
    (read) => Boolean(read.sharedTitle) && read.sharedTitle.conflict === false,
    90_000, 'shared-title state ready on the fresh dedicated project', { deadline, tag: 'compaction' },
  )

  // The provider registers project maintenance asynchronously after a share;
  // title mutations fail closed with "not ready for maintenance" until then.
  const renameWhenReady = async (title) => waitFor(async () => {
    const read = await readPrimary()
    try {
      await lanCall(session, primaryNode, 'rename_project', {
        projectId: created.project.id,
        title,
        expectedTitleRevisionGuards: read.sharedTitle.revisionGuards,
      }, 40_000)
      return true
    } catch (error) {
      if (/not ready for maintenance/.test(error.message)) return false
      throw error
    }
  }, Boolean, 120_000, `maintenance-ready rename to "${title.slice(-14)}"`, { deadline, tag: 'compaction' })

  // Real title history: five guarded renames, then back to the original.
  for (let index = 1; index <= 5; index += 1) {
    await renameWhenReady(index === 5 ? dedicatedTitle : `${dedicatedTitle} r${index}`)
  }
  // Real update history: four appends spread across push cycles.
  for (let index = 1; index <= 4; index += 1) {
    const read = await readPrimary()
    await lanCall(session, primaryNode, 'append_active_document', {
      expectedRevision: read.document.revision,
      content: `Compaction history paragraph ${index} ${runId}.`,
    }, 40_000)
    await sleep(9_000)
  }
  await sleep(15_000) // let the final push settle so records are applied
  const historyRead = await readPrimary()
  evidence.dedicated = {
    titleEventCount: historyRead.sharedTitle.eventCount,
    titleActiveEventCount: historyRead.sharedTitle.activeEventCount,
  }
  check('dedicated project accumulated real title history on Drive',
    historyRead.sharedTitle.eventCount >= 5 && historyRead.sharedTitle.conflict === false)

  // Title retention: snapshot first, then recoverable archive of title records.
  const retention = await retainWhenReady('title retention on the dedicated project')
  evidence.titleRetention = retention.titleRetention
  check('title retention appended a canonical snapshot and recoverably archived title records',
    retention.titleRetention.complete === true
    && retention.titleRetention.failedArchiveCount === 0
    && retention.titleRetention.archivedRecordCount >= 1
    && retention.sharedTitle.title === dedicatedTitle
    && retention.sharedTitle.snapshotCount >= 1)

  // Capture pre-interruption truth.
  const beforeKill = await readPrimary()
  const beforeDocText = beforeKill.document.text
  const beforeTitle = beforeKill.sharedTitle.title

  // Forced interruption: fire a compaction and kill the GUI ~400 ms in.
  const pid = await guiPid()
  evidence.interruptedGuiPid = pid
  const interrupted = compactOnce().then(
    (result) => ({ outcome: 'completed-before-kill', compaction: result.compaction }),
    (error) => ({ outcome: 'failed-closed', error: error.message.slice(0, 120) }),
  )
  await sleep(400)
  await powershell(`Stop-Process -Id ${pid} -Force`)
  evidence.interruption = await interrupted
  log(`interruption outcome: ${evidence.interruption.outcome}`)

  // Relaunch and wait for the live bridge to answer again.
  await powershell('Start-Process "$env:LOCALAPPDATA\\Syzygy\\Syzygy.exe"')
  await sleep(20_000)
  await waitFor(
    () => lanCall(session, primaryNode, 'syzygy_status', {}, 30_000).then(() => true).catch(() => false),
    (ok) => ok === true,
    120_000, 'relaunched GUI answering on the live bridge', { deadline, tag: 'compaction' },
  )
  await sleep(30_000) // Drive provider reconnect
  await lanCall(session, primaryNode, 'open_project', { projectId: created.project.id }, 40_000)
  const afterKill = await waitFor(
    () => readPrimary(),
    (read) => Boolean(read.sharedTitle) && read.sharedTitle.conflict === false,
    90_000, 'dedicated project shared-title state ready after relaunch', { deadline, tag: 'compaction' },
  )
  check('forced mid-compaction kill lost nothing: document and title intact after relaunch',
    afterKill.document.text === beforeDocText && afterKill.sharedTitle.title === beforeTitle)

  // Recovery: rerun compaction to completion on the survivor.
  const recovered = await compactToCompletion('post-interruption compaction')
  evidence.postInterruptionCompaction = recovered
  check('compaction rerun after the interruption completed with exact accounting and zero failed moves',
    recovered.complete === true && recovered.failedArchiveCount === 0)

  // Repair lane: bounded background inspection, repair only if required.
  const inspectionJob = await lanCall(session, primaryNode, 'start_drive_title_repair_inspection', {}, 40_000)
  const inspected = await pollRepairJob(inspectionJob.titleRepairJob.jobId, 'title repair inspection job')
  assert.equal(inspected.titleRepairJob.status, 'succeeded', 'inspection job succeeded')
  const inspection = inspected.titleRepairJob.inspection
  evidence.titleRepairInspection = inspection
  if (inspection.repairRequired) {
    const repairJob = await lanCall(session, primaryNode, 'start_drive_title_repair', {
      expectedRepairRevision: inspection.repairRevision,
    }, 40_000)
    const repaired = await pollRepairJob(repairJob.titleRepairJob.jobId, 'title repair job')
    assert.equal(repaired.titleRepairJob.status, 'succeeded', 'repair job succeeded')
    evidence.titleRepair = repaired.titleRepairJob.repair
    const reinspectJob = await lanCall(session, primaryNode, 'start_drive_title_repair_inspection', {}, 40_000)
    const reinspected = await pollRepairJob(reinspectJob.titleRepairJob.jobId, 'post-repair inspection job')
    evidence.postRepairInspection = reinspected.titleRepairJob.inspection
    check('title repair restored a canonical graph (post-repair inspection requires nothing)',
      reinspected.titleRepairJob.status === 'succeeded'
      && reinspected.titleRepairJob.inspection.repairRequired === false)
  } else {
    check('title repair inspection after the interruption reports a canonical recoverable graph '
      + '(no repair required, no invalid archived records)',
      inspection.invalidArchivedRecordCount === 0 && inspection.invalidQuarantinedRecordCount === 0)
  }

  // ---- Leg B: the aged live proof project, real accumulated history ----
  const list = await lanCall(session, primaryNode, 'list_projects')
  const proof = list.projects.find((project) => !project.archivedAt && project.title === proofTitle)
  assert.ok(proof, 'live proof project present')
  await lanCall(session, primaryNode, 'open_project', { projectId: proof.id }, 40_000)
  const proofBefore = await waitFor(
    () => readPrimary(),
    (read) => Boolean(read.sharedTitle) && read.sharedTitle.conflict === false,
    90_000, 'proof project shared-title state ready', { deadline, tag: 'compaction' },
  )
  evidence.proofProject = {
    titleEventCountBefore: proofBefore.sharedTitle.eventCount,
    titleActiveEventCountBefore: proofBefore.sharedTitle.activeEventCount,
    snapshotCountBefore: proofBefore.sharedTitle.snapshotCount,
  }
  const proofRetention = await retainWhenReady('title retention on the proof project')
  evidence.proofTitleRetention = proofRetention.titleRetention
  const proofCompaction = await compactToCompletion('proof project compaction')
  evidence.proofCompaction = proofCompaction
  const proofAfter = await readPrimary()
  check('aged proof project: retention and compaction completed over real accumulated history '
    + 'with the document text and title unchanged',
    proofRetention.titleRetention.complete === true
    && proofRetention.titleRetention.failedArchiveCount === 0
    && proofRetention.sharedTitle.title === proofTitle
    && proofCompaction.complete === true
    && proofAfter.document.text === proofBefore.document.text
    && proofAfter.sharedTitle.title === proofTitle)

  // Two-way sync must be alive after compaction: the secondary appends and the
  // compacted primary converges on it.
  const marker = `Post-compaction convergence marker ${runId}.`
  const secondaryList = await lanCall(session, secondaryNode, 'list_projects')
  const secondaryProof = secondaryList.projects.find((project) =>
    !project.archivedAt && project.id === proof.id && project.documentId === proof.documentId)
  assert.ok(secondaryProof, 'proof project present on the secondary')
  await lanCall(session, secondaryNode, 'open_project', { projectId: secondaryProof.id }, 40_000)
  const secondaryRead = await waitFor(
    () => lanCall(session, secondaryNode, 'read_active_project', {}, 40_000),
    (read) => read.project.id === proof.id,
    90_000, 'proof project active on the secondary', { deadline, tag: 'compaction' },
  )
  await lanCall(session, secondaryNode, 'append_active_document', {
    expectedRevision: secondaryRead.document.revision,
    content: marker,
  }, 40_000)
  await waitFor(
    () => readPrimary(),
    (read) => read.document.text.includes(marker),
    150_000, 'secondary append visible on the compacted primary', { deadline, tag: 'compaction' },
  )
  check('two-way sync alive after compaction: a secondary append converged to the compacted primary', true)

  pass()
} catch (error) {
  fail(error)
} finally {
  terminate(host)
}
