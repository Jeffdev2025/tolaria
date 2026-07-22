import { describe, expect, it } from 'vitest'
import type { VaultEntry } from '../../types'
import { monthGrid, noteCalendarDate, notesByDay } from './calendarData'

function entry(overrides: Partial<VaultEntry> & { title: string }): VaultEntry {
  return {
    path: `/v/${overrides.title}.md`,
    filename: `${overrides.title}.md`,
    archived: false,
    createdAt: null,
    ...overrides,
  } as VaultEntry
}

describe('noteCalendarDate', () => {
  it('prefers a YYYY-MM-DD start_date property', () => {
    const note = entry({ title: 'Trip', properties: { start_date: '2026-07-04' }, createdAt: new Date(2026, 0, 1, 12).getTime() })
    expect(noteCalendarDate(note)).toBe('2026-07-04')
  })

  it('falls back to the local creation day when start_date is not a calendar day', () => {
    const note = entry({ title: 'Trip', properties: { start_date: 'next week' }, createdAt: new Date(2026, 6, 15, 12).getTime() })
    expect(noteCalendarDate(note)).toBe('2026-07-15')
  })

  it('returns null without start_date or createdAt', () => {
    expect(noteCalendarDate(entry({ title: 'Ghost' }))).toBeNull()
  })
})

describe('monthGrid', () => {
  it('returns 42 Monday-first cells covering the month plus padding', () => {
    const cells = monthGrid(2026, 7) // July 2026 starts on a Wednesday
    expect(cells).toHaveLength(42)
    expect(cells[0]).toEqual({ date: '2026-06-29', inMonth: false })
    expect(cells[2]).toEqual({ date: '2026-07-01', inMonth: true })
    expect(cells[41]).toEqual({ date: '2026-08-09', inMonth: false })
  })

  it('pads January with days from the previous year', () => {
    const cells = monthGrid(2026, 1) // Jan 1 2026 is a Thursday
    expect(cells[0]).toEqual({ date: '2025-12-29', inMonth: false })
    expect(cells[3]).toEqual({ date: '2026-01-01', inMonth: true })
  })
})

describe('notesByDay', () => {
  it('keys non-archived notes by calendar day, sorted by title', () => {
    const day = new Date(2026, 6, 4, 12).getTime()
    const zebra = entry({ title: 'Zebra', createdAt: day })
    const apple = entry({ title: 'Apple', createdAt: day })
    const archived = entry({ title: 'Old', createdAt: day, archived: true })
    const dateless = entry({ title: 'Ghost' })

    const byDay = notesByDay([zebra, archived, apple, dateless])

    expect([...byDay.keys()]).toEqual(['2026-07-04'])
    expect(byDay.get('2026-07-04')?.map((note) => note.title)).toEqual(['Apple', 'Zebra'])
  })
})
