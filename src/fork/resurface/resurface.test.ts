import { describe, expect, it } from 'vitest'
import type { VaultEntry } from '../../types'
import { onThisDay, pickRandomNote, staleNotes } from './resurface'

const entry = (partial: Partial<VaultEntry>): VaultEntry =>
  ({
    path: 'note.md',
    title: 'Note',
    archived: false,
    createdAt: null,
    modifiedAt: null,
    ...partial,
  }) as VaultEntry

const today = new Date(2026, 6, 21)
const createdOn = (year: number, month: number, day: number): number =>
  new Date(year, month, day).getTime()

describe('onThisDay', () => {
  it('groups same month/day from earlier years by yearsAgo, ascending', () => {
    const result = onThisDay(
      [
        entry({ path: 'b.md', title: 'Beta', createdAt: createdOn(2024, 6, 21) }),
        entry({ path: 'a.md', title: 'Alpha', createdAt: createdOn(2024, 6, 21) }),
        entry({ path: 'c.md', title: 'Gamma', createdAt: createdOn(2020, 6, 21) }),
      ],
      today,
    )

    expect(result).toHaveLength(2)
    expect(result[0].yearsAgo).toBe(2)
    expect(result[0].entries.map((e) => e.title)).toEqual(['Alpha', 'Beta'])
    expect(result[1].yearsAgo).toBe(6)
    expect(result[1].entries.map((e) => e.title)).toEqual(['Gamma'])
  })

  it('excludes different days, current-year creations, archived, and null createdAt', () => {
    const result = onThisDay(
      [
        entry({ path: 'other-day.md', createdAt: createdOn(2024, 6, 20) }),
        entry({ path: 'this-year.md', createdAt: createdOn(2026, 6, 21) }),
        entry({ path: 'archived.md', createdAt: createdOn(2024, 6, 21), archived: true }),
        entry({ path: 'no-date.md', createdAt: null }),
      ],
      today,
    )

    expect(result).toEqual([])
  })
})

describe('pickRandomNote', () => {
  const notes = [
    entry({ path: 'a.md', title: 'A' }),
    entry({ path: 'b.md', title: 'B' }),
    entry({ path: 'c.md', title: 'C' }),
  ]

  it('is deterministic for the same seed', () => {
    expect(pickRandomNote(notes, 42)).toBe(pickRandomNote(notes, 42))
  })

  it('gives different picks for seeds 1 and 2', () => {
    expect(pickRandomNote(notes, 1)).not.toBe(pickRandomNote(notes, 2))
  })

  it('ignores archived entries and returns null when no candidate', () => {
    const archived = entry({ path: 'x.md', archived: true })
    expect(pickRandomNote([archived], 7)).toBeNull()
    expect(pickRandomNote([], 7)).toBeNull()
  })
})

describe('staleNotes', () => {
  const DAY_MS = 86_400_000
  const cutoff = today.getTime() - 30 * DAY_MS

  it('treats exactly olderThanDays old as fresh and one ms older as stale', () => {
    const boundary = entry({ path: 'boundary.md', modifiedAt: cutoff })
    const stale = entry({ path: 'stale.md', modifiedAt: cutoff - 1 })

    expect(staleNotes([boundary, stale], today, 30)).toEqual([stale])
  })

  it('sorts oldest first, skips archived and null modifiedAt, caps at 50', () => {
    const many = Array.from({ length: 60 }, (_, i) =>
      entry({ path: `n${i}.md`, modifiedAt: cutoff - 1 - i }),
    )
    const extras = [
      entry({ path: 'archived.md', modifiedAt: cutoff - 1000, archived: true }),
      entry({ path: 'no-date.md', modifiedAt: null }),
    ]

    const result = staleNotes([...many, ...extras], today, 30)

    expect(result).toHaveLength(50)
    expect(result[0].path).toBe('n59.md')
    expect(result[49].path).toBe('n10.md')
    expect(result.some((e) => e.path === 'archived.md' || e.path === 'no-date.md')).toBe(false)
  })
})
