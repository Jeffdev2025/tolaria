import { beforeEach, describe, expect, it } from 'vitest'
import { forkPinsStore, isPinned, PINS_STORAGE_KEY, sanitizePinnedPaths, togglePin } from './pins'

describe('sanitizePinnedPaths', () => {
  it('keeps only unique strings and survives garbage', () => {
    expect(sanitizePinnedPaths(['/a.md', '/a.md', 7, null, '/b.md'])).toEqual(['/a.md', '/b.md'])
    expect(sanitizePinnedPaths('nope')).toEqual([])
    expect(sanitizePinnedPaths(null)).toEqual([])
  })
})

describe('pin toggling', () => {
  beforeEach(() => {
    localStorage.clear()
    forkPinsStore.replaceSnapshot([])
  })

  it('pins, persists and unpins a path', () => {
    togglePin('/v/a.md')
    expect(isPinned('/v/a.md')).toBe(true)
    expect(localStorage.getItem(PINS_STORAGE_KEY)).toBe('["/v/a.md"]')

    togglePin('/v/a.md')
    expect(isPinned('/v/a.md')).toBe(false)
  })

  it('keeps pin order stable', () => {
    togglePin('/v/a.md')
    togglePin('/v/b.md')
    expect(forkPinsStore.getSnapshot()).toEqual(['/v/a.md', '/v/b.md'])
  })
})
