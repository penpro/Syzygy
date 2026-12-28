import { googleDriveMirrorDir } from './tauri'

function normalizedPath(path: string): string {
  const slashes = path.trim().replace(/\\/g, '/').replace(/\/+$/, '')
  // Windows paths compare case-insensitively; others exactly.
  return /^[A-Za-z]:\//.test(slashes) ? slashes.toLowerCase() : slashes
}

export function sameLocalPath(a: string, b: string): boolean {
  return normalizedPath(a) === normalizedPath(b)
}

/**
 * True only when `folder` is exactly the mirror of the linked account's selected workspace, so a
 * document written anywhere else (including the old shared Documents/Syzygy folder) is never
 * pushed to Drive by an automatic sync.
 */
export async function isCurrentDriveMirror(folder: string | undefined): Promise<boolean> {
  // Cheap pre-check keeps unrelated folders from touching the Drive command (and its error log).
  if (!folder || !/[\\/]Syzygy Drive[\\/]/i.test(folder)) return false
  try {
    return sameLocalPath(await googleDriveMirrorDir(), folder)
  } catch {
    return false
  }
}
