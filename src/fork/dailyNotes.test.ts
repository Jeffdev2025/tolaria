import { describe, expect, it } from 'vitest'
import type { VaultEntry } from '../types'
import { DAILY_NOTE_TYPE, dailyNoteTitle, findDailyNote, shiftDailyNoteTitle } from './dailyNotes'

function entry(title: string, path = `/vault/${title}.md`): VaultEntry {
  return { path, filename: `${title}.md`, title, isA: DAILY_NOTE_TYPE } as VaultEntry
}

describe('dailyNoteTitle', () => {
  it('formats the local calendar day, not the UTC day', () => {
    // 23:30 local on the 21st stays the 21st even when UTC has already rolled over.
    expect(dailyNoteTitle(new Date(2026, 6, 21, 23, 30))).toBe('2026-07-21')
    expect(dailyNoteTitle(new Date(2026, 0, 5, 0, 15))).toBe('2026-01-05')
  })
})

describe('shiftDailyNoteTitle', () => {
  it('walks across month and year boundaries', () => {
    expect(shiftDailyNoteTitle('2026-07-21', -1)).toBe('2026-07-20')
    expect(shiftDailyNoteTitle('2026-03-01', -1)).toBe('2026-02-28')
    expect(shiftDailyNoteTitle('2026-12-31', 1)).toBe('2027-01-01')
  })

  it('returns null for anything that is not a daily note title', () => {
    expect(shiftDailyNoteTitle('Meeting notes', 1)).toBeNull()
    expect(shiftDailyNoteTitle('2026-13-01', 1)).toBeNull()
    expect(shiftDailyNoteTitle('2026-02-30', 1)).toBeNull()
    expect(shiftDailyNoteTitle('', 1)).toBeNull()
  })
})

describe('findDailyNote', () => {
  it('matches on title first and falls back to the filename', () => {
    const byTitle = entry('2026-07-21')
    const byFilename = { ...entry('Journal'), filename: '2026-07-22.md' }
    const entries = [entry('Something else'), byTitle, byFilename]

    expect(findDailyNote(entries, '2026-07-21')).toBe(byTitle)
    expect(findDailyNote(entries, '2026-07-22')).toBe(byFilename)
    expect(findDailyNote(entries, '2026-07-23')).toBeUndefined()
  })

  it('ignores archived entries so an archived day is recreated', () => {
    const archived = { ...entry('2026-07-21'), archived: true }
    expect(findDailyNote([archived], '2026-07-21')).toBeUndefined()
  })
})
