import { beforeEach, describe, expect, it, vi } from 'vitest'

const mirrorDir = vi.fn<() => Promise<string>>()
vi.mock('./tauri', () => ({ googleDriveMirrorDir: () => mirrorDir() }))

const { isCurrentDriveMirror, sameLocalPath } = await import('./driveMirror')

const current = 'C:\\Users\\ana\\Documents\\Syzygy Drive\\ana@example.com\\wsA'

describe('automatic Drive sync folder check', () => {
  beforeEach(() => {
    mirrorDir.mockReset()
    mirrorDir.mockResolvedValue(current)
  })

  it('accepts only the selected workspace mirror of the linked account', async () => {
    expect(await isCurrentDriveMirror(current)).toBe(true)
    expect(await isCurrentDriveMirror('c:/users/ana/documents/syzygy drive/ana@example.com/wsA/')).toBe(true)
    expect(await isCurrentDriveMirror('C:\\Users\\ana\\Documents\\Syzygy Drive\\ana@example.com\\wsB')).toBe(false)
    expect(await isCurrentDriveMirror('C:\\Users\\ana\\Documents\\Syzygy Drive\\bo@example.org\\wsA')).toBe(false)
  })

  it('never syncs from the old shared folder or unrelated folders, without asking the backend', async () => {
    expect(await isCurrentDriveMirror('C:\\Users\\ana\\Documents\\Syzygy')).toBe(false)
    expect(await isCurrentDriveMirror('D:\\Research')).toBe(false)
    expect(await isCurrentDriveMirror(undefined)).toBe(false)
    expect(mirrorDir).not.toHaveBeenCalled()
  })

  it('treats an unlinked account or missing workspace as not the mirror', async () => {
    mirrorDir.mockRejectedValue(new Error('Choose a Drive workspace before using its mirror folder.'))
    expect(await isCurrentDriveMirror(current)).toBe(false)
  })

  it('compares POSIX paths exactly', () => {
    expect(sameLocalPath('/home/ana/Documents/Syzygy Drive/a/wsA', '/home/ana/Documents/Syzygy Drive/a/wsA/')).toBe(true)
    expect(sameLocalPath('/home/ana/Documents/Syzygy Drive/a/wsA', '/home/ana/Documents/Syzygy Drive/a/wsa')).toBe(false)
  })
})
