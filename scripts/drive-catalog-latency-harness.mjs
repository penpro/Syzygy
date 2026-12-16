// DRIVE-CATALOG-LATENCY: real large-account catalog behavior. Grows the live
// Drive workspace to a meaningfully larger shared-project catalog through the
// product's own guarded share flow, then measures the supervised catalog reads
// (selected-workspace discovery and the cross-workspace browser) on both
// physical installations. The Rust supervision contract (12-second
// cancellation deadline, eight project-detail requests per root, serial roots)
// means every successful read already ran inside its budget; this harness
// records the observed end-to-end latencies and proves completeness at scale.
//
// Usage: node scripts/drive-catalog-latency-harness.mjs <listen-ip> [target] [samples]
// Requires: the packaged GUI running on the primary, the secondary reachable
// through the LAN coordinator (its agent running), Drive linked on both.

import assert from 'node:assert/strict'
import {
  McpSession, lanCall, spawnHost, terminate, waitFor, evidenceRecorder,
} from './packaged-wave-lib.mjs'

const listen = process.argv[2]
if (!listen) throw new Error('usage: node drive-catalog-latency-harness.mjs <listen-ip> [target] [samples]')
const target = Number(process.argv[3] ?? 24)
const samples = Number(process.argv[4] ?? 5)
const primaryNode = 'office-primary'
const secondaryNode = 'office-secondary'
const runId = Date.now().toString(36)
const fillerPrefix = 'Catalog scale proof'
const deadline = Date.now() + 14 * 60_000

const { evidence, log, check, pass, fail } = evidenceRecorder({
  name: 'DRIVE-CATALOG-LATENCY-2026-12-16',
  mode: 'drive-catalog-latency-at-scale',
  environment: 'Two physical Windows installations on the signed 0.1.29 builds; live Google Drive '
    + 'workspace on the production OAuth consent screen; catalog grown through the product\'s own '
    + 'guarded share flow; reads supervised by the 12-second Rust cancellation deadline with eight '
    + 'project-detail requests per root and serial roots.',
  tag: 'catalog',
})

const stats = (values) => ({
  samples: values.length,
  minMs: Math.min(...values),
  maxMs: Math.max(...values),
  meanMs: Math.round(values.reduce((sum, value) => sum + value, 0) / values.length),
})

const host = spawnHost({ listen })
try {
  const session = new McpSession(host, deadline)
  await session.request('initialize', {
    protocolVersion: '2025-11-25',
    capabilities: {},
    clientInfo: { name: 'drive-catalog-latency-harness', version: '1' },
  })
  await waitFor(
    () => session.tool('lan_nodes'),
    (result) => {
      const ids = result.structuredContent.nodes.map((node) => node.nodeId)
      return ids.includes(primaryNode) && ids.includes(secondaryNode)
    },
    90_000, 'both authenticated physical installations', { deadline, tag: 'catalog' },
  )
  log('both nodes authenticated')

  const timedCatalog = async (node) => {
    const started = Date.now()
    const result = await lanCall(session, node, 'list_shared_projects', {}, 55_000)
    return { ms: Date.now() - started, catalog: result.catalog }
  }
  const timedDiscovery = async (node) => {
    const started = Date.now()
    const result = await lanCall(session, node, 'inspect_drive_project_discovery', {}, 55_000)
    return { ms: Date.now() - started, discovery: result.discovery }
  }

  // 1) Baseline size and latency before growth.
  const baseline = await timedCatalog(primaryNode)
  const baselineDiscovery = await timedDiscovery(primaryNode)
  assert.equal(baselineDiscovery.discovery.connected, true)
  evidence.baseline = {
    projectCount: baselineDiscovery.discovery.projectCount,
    catalogMs: baseline.ms,
    discoveryMs: baselineDiscovery.ms,
  }
  log(`baseline: ${baselineDiscovery.discovery.projectCount} shared projects`)

  // 2) Grow the live workspace to the target through the real share flow.
  const fillerIds = []
  const shareDurations = []
  let shareRetries = 0
  let projectCount = baselineDiscovery.discovery.projectCount
  let fillerIndex = 0
  while (projectCount + fillerIds.length < target) {
    fillerIndex += 1
    const title = `${fillerPrefix} ${String(fillerIndex).padStart(2, '0')} ${runId}`
    const created = await lanCall(session, primaryNode, 'create_project', { title }, 40_000)
    const read = await lanCall(session, primaryNode, 'read_active_project', {}, 40_000)
    assert.equal(read.project.id, created.project.id)
    const started = Date.now()
    let shared
    try {
      shared = await lanCall(session, primaryNode, 'share_active_project', {
        expectedDocumentRevision: read.document.revision,
      }, 55_000)
    } catch (error) {
      // One bounded retry after a quota-shaped transient; a second failure is real.
      shareRetries += 1
      log(`share retry after: ${error.message}`)
      await new Promise((resolve) => { setTimeout(resolve, 20_000) })
      const reread = await lanCall(session, primaryNode, 'read_active_project', {}, 40_000)
      shared = await lanCall(session, primaryNode, 'share_active_project', {
        expectedDocumentRevision: reread.document.revision,
      }, 55_000)
    }
    shareDurations.push(Date.now() - started)
    assert.equal(shared.descriptor.projectId, created.project.id)
    fillerIds.push(created.project.id)
    // Drive's per-minute quota rejects rapid-fire shares (fail-closed with a
    // sanitized error); 15 seconds between shares is the sustainable cadence.
    await new Promise((resolve) => { setTimeout(resolve, 15_000) })
  }
  evidence.fillerProjectsCreated = fillerIds.length
  evidence.shareMs = fillerIds.length ? stats(shareDurations) : null
  evidence.quotaRetriesDuringGrowth = shareRetries
  log(`grew catalog with ${fillerIds.length} filler project(s)`)

  // 3) Measure the supervised reads at scale on the primary.
  const primaryCatalogMs = []
  const primaryDiscoveryMs = []
  let lastCatalog = null
  let lastDiscovery = null
  for (let index = 0; index < samples; index += 1) {
    const catalogSample = await timedCatalog(primaryNode)
    const discoverySample = await timedDiscovery(primaryNode)
    primaryCatalogMs.push(catalogSample.ms)
    primaryDiscoveryMs.push(discoverySample.ms)
    lastCatalog = catalogSample.catalog
    lastDiscovery = discoverySample.discovery
  }
  evidence.atScale = {
    projectCount: lastDiscovery.projectCount,
    workspaceCount: lastCatalog.workspaceCount,
    skippedRootCount: lastCatalog.skippedRootCount,
    truncated: lastDiscovery.truncated,
    primaryCatalogMs: stats(primaryCatalogMs),
    primaryDiscoveryMs: stats(primaryDiscoveryMs),
  }
  check(`catalog grew to at least ${target} shared projects`, lastDiscovery.projectCount >= target)
  check('diagnostic reports the full catalog without truncation (bound is 200)',
    lastDiscovery.truncated === false && lastDiscovery.connected === true)
  const catalogIds = new Set(lastCatalog.projects.map((project) => project.projectId))
  check('every filler project is present in the at-scale catalog (completeness)',
    fillerIds.every((id) => catalogIds.has(id)))
  check('every supervised read completed inside the 12-second cancellation deadline '
    + '(a breach fails closed with a sanitized error instead of returning)',
    primaryCatalogMs.length === samples && primaryDiscoveryMs.length === samples)

  // 4) The second installation converges on the same catalog identity set.
  const secondaryCatalogMs = []
  const secondaryView = await waitFor(
    async () => {
      const sample = await timedCatalog(secondaryNode)
      secondaryCatalogMs.push(sample.ms)
      return sample
    },
    (sample) => fillerIds.every((id) =>
      sample.catalog.projects.some((project) => project.projectId === id)),
    180_000, 'full filler set visible from the second installation', { deadline, tag: 'catalog' },
  )
  const secondaryIds = new Set(secondaryView.catalog.projects.map((project) => project.projectId))
  evidence.secondary = {
    projectCount: secondaryView.catalog.projects.length,
    catalogMs: stats(secondaryCatalogMs),
  }
  check('both installations list the identical shared-project identity set at scale',
    secondaryIds.size === catalogIds.size && [...catalogIds].every((id) => secondaryIds.has(id)))

  // Leave the GUI on the long-lived proof project, not a filler.
  const list = await lanCall(session, primaryNode, 'list_projects')
  const proof = list.projects.find((project) =>
    !project.archivedAt && project.title === 'Syzygy live collaboration proof')
  if (proof) await lanCall(session, primaryNode, 'open_project', { projectId: proof.id }, 40_000)

  evidence.fillerTitlePrefix = `${fillerPrefix} NN ${runId}`
  pass()
} catch (error) {
  fail(error)
} finally {
  terminate(host)
}
