import { createCrossWindowPersistedStore } from '../lib/crossWindowPersistedStore'

/**
 * Pinned notes (fork feature #18): a small ordered set of note paths kept per
 * machine, surfaced as palette commands for one-keystroke access.
 */
export const PINS_STORAGE_KEY = 'tolaria-fork-pinned-notes'

export function sanitizePinnedPaths(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return [...new Set(value.filter((item): item is string => typeof item === 'string'))]
}

export const forkPinsStore = createCrossWindowPersistedStore<string[]>({
  broadcastChannelName: 'tolaria-fork-pinned-notes',
  broadcastMessage: 'fork-pins-changed',
  emptySnapshot: [],
  sanitizeStoredValue: sanitizePinnedPaths,
  storageKey: PINS_STORAGE_KEY,
})

forkPinsStore.ensureCrossWindowSync()

export function isPinned(path: string): boolean {
  return forkPinsStore.getSnapshot().includes(path)
}

export function togglePin(path: string): void {
  const current = forkPinsStore.getSnapshot()
  forkPinsStore.publishSnapshot(
    current.includes(path) ? current.filter((pinned) => pinned !== path) : [...current, path],
  )
}
