import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { useStore } from '../store'
import { createProjectManifest, projectTransportKey, type ResearchProjectManifest } from './schema'

let projects: ResearchProjectManifest[]
let activeProjectId: string | null

beforeEach(() => {
  projects = useStore.getState().projects
  activeProjectId = useStore.getState().activeProjectId
  useStore.setState({ projects: [], activeProjectId: null })
})

afterEach(() => useStore.setState({ projects, activeProjectId }))

describe('self-hosted project store binding', () => {
  it('binds only a local project, normalizes its endpoint, and can leave without deleting local state', () => {
    const project = createProjectManifest({ id: 'project-a', documentId: 'document-a', timestamp: 1 })
    useStore.setState({ projects: [project], activeProjectId: project.id })
    useStore.getState().bindProjectToWebsocket(project.id, {
      endpoint: 'ws://192.168.1.20:1234/',
      roomId: 'room_' + 'a'.repeat(40),
    })
    expect(useStore.getState().projects[0].transport).toEqual({
      kind: 'websocket', endpoint: 'ws://192.168.1.20:1234', roomId: 'room_' + 'a'.repeat(40),
    })
    const access = {
      schemaVersion: 1 as const,
      memberId: 'member_' + 'b'.repeat(24),
      capability: 'c'.repeat(43),
      role: 'admin' as const,
    }
    useStore.getState().setSelfHostedProjectAccess(project.id, access)
    expect(useStore.getState().projects[0].transport).toEqual({
      kind: 'websocket', endpoint: 'ws://192.168.1.20:1234', roomId: 'room_' + 'a'.repeat(40), access,
    })
    const rotatedAccess = {
      schemaVersion: 2 as const,
      memberId: access.memberId,
      capability: 'd'.repeat(43),
      role: 'admin' as const,
      capabilityGeneration: 2,
      expiresAtMs: 2_000_000_000_000,
    }
    useStore.getState().setSelfHostedProjectAccess(project.id, rotatedAccess)
    expect(useStore.getState().projects[0].transport).toMatchObject({ access: rotatedAccess })
    useStore.getState().leaveSelfHostedProject(project.id)
    expect(useStore.getState().projects[0].transport).toEqual({ kind: 'local' })
  })

  it('joins an exact invitation once and rejects identity collisions or another transport', () => {
    const shared: ResearchProjectManifest = {
      ...createProjectManifest({ id: 'shared', documentId: 'shared-doc', timestamp: 1 }),
      transport: { kind: 'websocket', endpoint: 'wss://relay.example.test', roomId: 'room_' + 'b'.repeat(40) },
    }
    useStore.getState().addSelfHostedProject(shared)
    expect(useStore.getState().projects).toEqual([shared])
    expect(useStore.getState().activeProjectId).toBe(shared.id)
    expect(() => useStore.getState().addSelfHostedProject(shared)).toThrow('already exists')
    expect(() => useStore.getState().addSelfHostedProject({ ...shared, id: 'other' })).toThrow('already exists')
    expect(() => useStore.getState().addSelfHostedProject({ ...shared, transport: { kind: 'local' } }))
      .toThrow('active WebSocket')
  })

  it('refuses rebinding Drive or already self-hosted projects', () => {
    const drive: ResearchProjectManifest = {
      ...createProjectManifest({ id: 'drive', documentId: 'drive-doc', timestamp: 1 }),
      transport: { kind: 'drive', workspaceId: 'workspace' },
    }
    useStore.setState({ projects: [drive] })
    expect(() => useStore.getState().bindProjectToWebsocket(drive.id, {
      endpoint: 'ws://127.0.0.1:1234', roomId: 'room_' + 'c'.repeat(40),
    })).toThrow('Only an active local')
  })

  it('gives a rotated credential a new connection key so the open editor reconnects with it', () => {
    const project = createProjectManifest({ id: 'project-r', documentId: 'document-r', timestamp: 1 })
    useStore.setState({ projects: [project], activeProjectId: project.id })
    useStore.getState().bindProjectToWebsocket(project.id, {
      endpoint: 'ws://192.168.1.20:1234', roomId: 'room_' + 'r'.repeat(40),
    })
    const access = {
      schemaVersion: 3 as const,
      memberId: 'member_' + 'm'.repeat(24),
      capability: 'k'.repeat(43),
      role: 'admin' as const,
      capabilityGeneration: 1,
      expiresAtMs: null,
      deviceKeyId: 'ed25519-sha256:' + 'D'.repeat(43),
    }
    const keyOf = () => projectTransportKey(useStore.getState().projects[0].transport)
    const unbound = keyOf()
    useStore.getState().setSelfHostedProjectAccess(project.id, access)
    const original = keyOf()
    expect(original).not.toBe(unbound)
    // The secret itself never enters the key; a fingerprint stands in for it.
    expect(original).not.toContain(access.capability)

    // Same credential written again (e.g. an unrelated store update): no reconnect.
    useStore.getState().setSelfHostedProjectAccess(project.id, { ...access })
    expect(keyOf()).toBe(original)

    // Self-rotation by a remote administrator: new capability and generation.
    useStore.getState().setSelfHostedProjectAccess(project.id, {
      ...access, capability: 'n'.repeat(43), capabilityGeneration: 2,
    })
    const rotated = keyOf()
    expect(rotated).not.toBe(original)

    // Each part the provider sends or signs changes the key on its own.
    const variants = [
      { ...access, capability: 'z'.repeat(43) },
      { ...access, capabilityGeneration: 7 },
      { ...access, deviceKeyId: 'ed25519-sha256:' + 'E'.repeat(43) },
      { ...access, role: 'editor' as const },
    ]
    for (const variant of variants) {
      useStore.getState().setSelfHostedProjectAccess(project.id, variant)
      expect(keyOf()).not.toBe(original)
    }

    // An expiry change alone does not alter what the provider sends.
    useStore.getState().setSelfHostedProjectAccess(project.id, { ...access, expiresAtMs: 2_000_000_000_000 })
    expect(keyOf()).toBe(original)
  })
})
