import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  FORK_FEATURE_DEFAULTS,
  FORK_FLAGS_STORAGE_KEY,
  forkFlagsStore,
  isForkFeatureEnabled,
  sanitizeForkFlags,
  setForkFeatureEnabled,
  toggleForkFeature,
} from './flags'

describe('sanitizeForkFlags', () => {
  it('keeps only known boolean overrides', () => {
    expect(sanitizeForkFlags({ dailyNotes: false, unknown: true, bad: 'yes' })).toEqual({ dailyNotes: false })
  })

  it('survives corrupted storage shapes', () => {
    expect(sanitizeForkFlags(null)).toEqual({})
    expect(sanitizeForkFlags('not an object')).toEqual({})
    expect(sanitizeForkFlags([1, 2])).toEqual({})
  })
})

describe('fork feature flags', () => {
  beforeEach(() => {
    localStorage.clear()
    forkFlagsStore.replaceSnapshot({})
  })

  it('falls back to the declared default when nothing is stored', () => {
    expect(isForkFeatureEnabled('dailyNotes')).toBe(FORK_FEATURE_DEFAULTS.dailyNotes)
  })

  it('persists an explicit override', () => {
    setForkFeatureEnabled('dailyNotes', false)

    expect(isForkFeatureEnabled('dailyNotes')).toBe(false)
    expect(localStorage.getItem(FORK_FLAGS_STORAGE_KEY)).toBe('{"dailyNotes":false}')
  })

  it('toggles relative to the effective value and returns the new one', () => {
    expect(toggleForkFeature('dailyNotes')).toBe(!FORK_FEATURE_DEFAULTS.dailyNotes)
    expect(toggleForkFeature('dailyNotes')).toBe(FORK_FEATURE_DEFAULTS.dailyNotes)
  })

  it('notifies subscribers so the command palette re-renders', () => {
    const listener = vi.fn()
    const unsubscribe = forkFlagsStore.subscribe(listener)

    setForkFeatureEnabled('dailyNotes', false)

    expect(listener).toHaveBeenCalled()
    unsubscribe()
  })
})
