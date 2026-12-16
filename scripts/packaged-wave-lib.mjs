// Shared plumbing for packaged-UI verification waves: the stdio MCP session
// against scripts/lan-mcp-host.mjs, routed lan_call with fail-closed remote
// error surfacing, polling with heartbeats, and the evidence-file contract
// (<NAME>.json on pass, <NAME>.FAILED.json on failure, never both).
//
// A wave script composes this with packaged-ui-cdp.mjs: decisive product
// actions run as real input events on the primary packaged UI; the second
// physical installation is reached only through the encrypted LAN control
// plane; a passing synthetic or single-profile run never substitutes.
import { spawn, spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

export const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

export function terminate(child) {
  if (!child?.pid || child.exitCode !== null) return
  if (process.platform === 'win32') {
    spawnSync('taskkill', ['/pid', String(child.pid), '/t', '/f'], { stdio: 'ignore', windowsHide: true })
  } else child.kill('SIGTERM')
}

export class McpSession {
  constructor(child, deadline) {
    this.child = child
    this.deadline = deadline
    this.nextId = 1
    this.pending = new Map()
    this.buffer = ''
    child.stdout.setEncoding('utf8')
    child.stdout.on('data', (chunk) => {
      this.buffer += chunk
      for (;;) {
        const newline = this.buffer.indexOf('\n')
        if (newline < 0) break
        const line = this.buffer.slice(0, newline).trim()
        this.buffer = this.buffer.slice(newline + 1)
        if (!line) continue
        let message
        try { message = JSON.parse(line) } catch { continue }
        const waiter = this.pending.get(message.id)
        if (!waiter) continue
        this.pending.delete(message.id)
        clearTimeout(waiter.timer)
        message.error ? waiter.reject(new Error(message.error.message)) : waiter.resolve(message.result)
      }
    })
  }

  request(method, params = {}, timeoutMs = 20_000) {
    if (this.deadline && Date.now() >= this.deadline) {
      return Promise.reject(new Error('wave absolute deadline elapsed'))
    }
    const id = this.nextId++
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id)
        reject(new Error(`LAN MCP ${method} timed out after ${timeoutMs}ms`))
      }, Math.min(timeoutMs, 90_000))
      this.pending.set(id, { resolve, reject, timer })
      this.child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id, method, params })}\n`)
    })
  }

  tool(name, args = {}, timeoutMs = 20_000) {
    return this.request('tools/call', { name, arguments: args }, timeoutMs)
  }
}

export function remoteResult(result, label) {
  if (result?.isError) {
    const remoteDetail = result?.structuredContent?.remote?.content?.[0]?.text
    const detail = remoteDetail ?? result?.content?.[0]?.text ?? 'no coordinator detail'
    throw new Error(`${label} failed at the LAN coordinator: ${String(detail).slice(0, 300)}`)
  }
  const remote = result?.structuredContent?.remote
  if (!remote || remote.isError) {
    const detail = remote?.structuredContent?.error ?? remote?.content?.[0]?.text ?? 'unknown remote failure'
    throw new Error(`${label} failed: ${detail}`)
  }
  return remote.structuredContent
}

export async function lanCall(session, nodeId, name, args = {}, timeoutMs = 25_000) {
  return remoteResult(
    await session.tool('lan_call', { nodeId, name, arguments: args, timeoutMs }, timeoutMs + 5_000),
    `${nodeId}:${name}`,
  )
}

export function spawnHost({ listen, port = 37_663, primaryNode = 'office-primary', keyFile, localExecutable }) {
  const host = spawn(process.execPath, [
    path.join(repoRoot, 'scripts', 'lan-mcp-host.mjs'),
    '--listen', listen,
    '--port', String(port),
    '--key-file', keyFile ?? path.join(os.homedir(), '.syzygy-lan.key'),
    '--local-executable', localExecutable ?? path.join(process.env.LOCALAPPDATA, 'Syzygy', 'Syzygy.exe'),
    '--local-node-id', primaryNode,
  ], { stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true })
  host.stderr.setEncoding('utf8')
  host.stderr.on('data', (chunk) => process.stderr.write(chunk))
  return host
}

export async function waitFor(action, predicate, timeoutMs, label, { deadline, tag = 'wave' } = {}) {
  const limit = deadline ? Math.min(Date.now() + timeoutMs, deadline) : Date.now() + timeoutMs
  let nextHeartbeat = Date.now() + 15_000
  let last
  while (Date.now() < limit) {
    try {
      last = await action()
      if (predicate(last)) return last
    } catch (error) {
      last = undefined
      process.stderr.write(`[${tag}] retryable while waiting for ${label}: ${error.message}\n`)
    }
    if (Date.now() >= nextHeartbeat) {
      process.stderr.write(`[${tag}] waiting for ${label}\n`)
      nextHeartbeat = Date.now() + 15_000
    }
    await new Promise((resolve) => setTimeout(resolve, 2_000))
  }
  throw new Error(`Timed out waiting for ${label}`)
}

export function evidenceRecorder({ name, mode, environment, tag = 'wave' }) {
  const evidence = {
    runDate: new Date().toISOString(),
    runId: Math.random().toString(36).slice(2, 10),
    mode,
    environment,
    checks: {},
    passed: false,
  }
  const runsDir = path.join(repoRoot, 'docs', 'audits', 'runs')
  return {
    evidence,
    log: (line) => process.stdout.write(`[${tag}] ${line}\n`),
    check: (label, value) => {
      evidence.checks[label] = Boolean(value)
      process.stdout.write(`[${tag}] ${value ? 'PASS' : 'FAIL'} ${label}\n`)
      if (!value) throw new Error(`check failed: ${label}`)
    },
    pass: () => {
      evidence.passed = true
      const outPath = path.join(runsDir, `${name}.json`)
      fs.writeFileSync(outPath, `${JSON.stringify(evidence, null, 2)}\n`)
      fs.rmSync(path.join(runsDir, `${name}.FAILED.json`), { force: true })
      process.stdout.write(`[${tag}] PASSED — evidence written to ${outPath}\n`)
    },
    fail: (error) => {
      evidence.error = error.message
      const outPath = path.join(runsDir, `${name}.FAILED.json`)
      fs.writeFileSync(outPath, `${JSON.stringify(evidence, null, 2)}\n`)
      process.stderr.write(`[${tag}] FAILED: ${error.stack}\n`)
      process.exitCode = 1
    },
  }
}
