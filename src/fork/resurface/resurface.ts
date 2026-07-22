import type { VaultEntry } from '../../types'

/** Non-archived entries only. */
const active = (entries: readonly VaultEntry[]): VaultEntry[] =>
  entries.filter((entry) => !entry.archived)

/** Notes created on today's local month+day in earlier years, grouped by yearsAgo ascending. */
export function onThisDay(
  entries: readonly VaultEntry[],
  today: Date,
): { yearsAgo: number; entries: VaultEntry[] }[] {
  const groups = new Map<number, VaultEntry[]>()
  for (const entry of active(entries)) {
    if (entry.createdAt === null) continue
    const created = new Date(entry.createdAt)
    const sameDay =
      created.getMonth() === today.getMonth() && created.getDate() === today.getDate()
    const yearsAgo = today.getFullYear() - created.getFullYear()
    if (!sameDay || yearsAgo < 1) continue
    const group = groups.get(yearsAgo)
    if (group) {
      group.push(entry)
    } else {
      groups.set(yearsAgo, [entry])
    }
  }
  return [...groups.entries()]
    .sort(([a], [b]) => a - b)
    .map(([yearsAgo, grouped]) => ({
      yearsAgo,
      entries: grouped.sort((a, b) => a.title.localeCompare(b.title)),
    }))
}

/** mulberry32 — deterministic float in [0, 1) from an integer seed. */
function mulberry32(seed: number): number {
  const state = ((seed >>> 0) + 0x6d2b79f5) >>> 0
  let t = state
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

/** Deterministic random non-archived note for a seed; null when none. */
export function pickRandomNote(
  entries: readonly VaultEntry[],
  seed: number,
): VaultEntry | null {
  const candidates = active(entries)
  if (candidates.length === 0) return null
  return candidates[Math.floor(mulberry32(seed) * candidates.length)]
}

const DAY_MS = 86_400_000
const STALE_CAP = 50

/** Non-archived notes not modified for more than olderThanDays days, oldest first, max 50. */
export function staleNotes(
  entries: readonly VaultEntry[],
  today: Date,
  olderThanDays: number,
): VaultEntry[] {
  const cutoff = today.getTime() - olderThanDays * DAY_MS
  return active(entries)
    .filter((entry) => entry.modifiedAt !== null && entry.modifiedAt < cutoff)
    .sort((a, b) => (a.modifiedAt ?? 0) - (b.modifiedAt ?? 0))
    .slice(0, STALE_CAP)
}
