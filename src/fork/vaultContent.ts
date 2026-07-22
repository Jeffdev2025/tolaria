import { invoke } from '@tauri-apps/api/core'
import { isTauri, mockInvoke } from '../mock-tauri'
import type { VaultEntry } from '../types'

/**
 * Bulk note-content loader for vault-wide fork features (tasks, similarity,
 * find & replace). Caches by path + modifiedAt so repeated scans only refetch
 * notes that actually changed.
 */
export type FetchNoteContent = (path: string) => Promise<string>

const CONCURRENCY = 8

interface CachedContent {
  modifiedAt: number | null
  content: string
}

const cache = new Map<string, CachedContent>()

export function resetVaultContentCache(): void {
  cache.clear()
}

/** Default fetcher: native Tauri when available, dev vault API otherwise. */
export const fetchNoteContent: FetchNoteContent = (path) => {
  const request = { path }
  return isTauri() ? invoke<string>('get_note_content', request) : mockInvoke<string>('get_note_content', request)
}

export type SaveNoteContent = (path: string, content: string) => Promise<void>

/** Default writer; keeps the scan cache coherent with what was just written. */
export const saveNoteContent: SaveNoteContent = async (path, content) => {
  const request = { path, content }
  await (isTauri() ? invoke('save_note_content', request) : mockInvoke('save_note_content', request))
  const cached = cache.get(path)
  if (cached) cache.set(path, { ...cached, content })
}

async function loadOne(entry: VaultEntry, readContent: FetchNoteContent, result: Map<string, string>): Promise<void> {
  const cached = cache.get(entry.path)
  if (cached && cached.modifiedAt === entry.modifiedAt) {
    result.set(entry.path, cached.content)
    return
  }

  try {
    const content = await readContent(entry.path)
    cache.set(entry.path, { modifiedAt: entry.modifiedAt, content })
    result.set(entry.path, content)
  } catch (error) {
    // A single unreadable note must not abort a vault-wide scan.
    console.warn('[fork] failed to load note content', entry.path, error)
  }
}

/** Loads the content of every entry, bounded concurrency, unreadable notes skipped. */
export async function loadVaultContents(
  entries: readonly VaultEntry[],
  readContent: FetchNoteContent = fetchNoteContent,
): Promise<Map<string, string>> {
  const result = new Map<string, string>()
  const queue = [...entries]

  async function worker(): Promise<void> {
    try {
      for (let entry = queue.shift(); entry; entry = queue.shift()) {
        await loadOne(entry, readContent, result)
      }
    } catch (error) {
      // loadOne guards each note; this catch keeps a worker crash from rejecting the scan.
      console.error('[fork] vault scan worker failed', error)
    }
  }

  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, queue.length) }, worker))
  return result
}
