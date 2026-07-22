import { createCrossWindowPersistedStore } from '../lib/crossWindowPersistedStore'

/**
 * Fork feature flags (fork feature #2).
 *
 * Every fork feature ships behind a flag so a bad upstream merge can be
 * neutralised by turning the feature off instead of blocking a release.
 * Overrides are local to the machine — they never touch the vault.
 */
export const FORK_FEATURE_DEFAULTS = {
  dailyNotes: true,
  graphView: true,
  globalTasks: true,
  similarNotes: true,
  vaultAudit: true,
  findReplace: true,
  resurfacing: true,
  flashcards: true,
  pinnedNotes: true,
  templateVariables: true,
  calendarView: true,
  agentLint: true,
  weeklyDigest: true,
  habitTracking: true,
  contextPacks: true,
  appendStream: true,
  kanbanView: true,
  tableView: true,
  tagManager: true,
  vaultEvals: true,
  homeDashboard: true,
} as const

export type ForkFeatureId = keyof typeof FORK_FEATURE_DEFAULTS

export const FORK_FEATURE_IDS = Object.keys(FORK_FEATURE_DEFAULTS) as ForkFeatureId[]

export const FORK_FLAGS_STORAGE_KEY = 'tolaria-fork-feature-flags'

type ForkFlagOverrides = Partial<Record<ForkFeatureId, boolean>>

function isForkFeatureId(key: string): key is ForkFeatureId {
  return key in FORK_FEATURE_DEFAULTS
}

/** Drops unknown keys and non-boolean values so corrupted storage cannot break startup. */
export function sanitizeForkFlags(value: unknown): ForkFlagOverrides {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return {}

  const overrides: ForkFlagOverrides = {}
  for (const [key, stored] of Object.entries(value)) {
    if (isForkFeatureId(key) && typeof stored === 'boolean') Reflect.set(overrides, key, stored)
  }
  return overrides
}

export const forkFlagsStore = createCrossWindowPersistedStore<ForkFlagOverrides>({
  broadcastChannelName: 'tolaria-fork-feature-flags',
  broadcastMessage: 'fork-flags-changed',
  emptySnapshot: {},
  sanitizeStoredValue: sanitizeForkFlags,
  storageKey: FORK_FLAGS_STORAGE_KEY,
})

forkFlagsStore.ensureCrossWindowSync()

export function isForkFeatureEnabled(id: ForkFeatureId): boolean {
  const override = Reflect.get(forkFlagsStore.getSnapshot(), id) as boolean | undefined
  return override ?? (Reflect.get(FORK_FEATURE_DEFAULTS, id) as boolean)
}

export function setForkFeatureEnabled(id: ForkFeatureId, enabled: boolean): void {
  forkFlagsStore.publishSnapshot({ ...forkFlagsStore.getSnapshot(), [id]: enabled })
}

/** Flips the flag and returns its new effective value. */
export function toggleForkFeature(id: ForkFeatureId): boolean {
  const next = !isForkFeatureEnabled(id)
  setForkFeatureEnabled(id, next)
  return next
}
