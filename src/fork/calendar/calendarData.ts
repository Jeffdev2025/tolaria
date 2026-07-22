import type { VaultEntry } from '../../types'
import { dailyNoteTitle } from '../dailyNotes'

/**
 * Calendar view (fork feature #16) — pure month-grid and note-bucketing
 * logic, no React, no I/O.
 */
export interface CalendarNote {
  entry: VaultEntry
  /** ISO calendar day (`YYYY-MM-DD`) in the local timezone. */
  date: string
}

const ISO_DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/

/** One cell of the 6×7 month grid. */
export interface CalendarCell {
  /** ISO calendar day (`YYYY-MM-DD`). */
  date: string
  /** False for leading/trailing days that pad the grid to full weeks. */
  inMonth: boolean
}

/**
 * The calendar day a note falls on: its `start_date` frontmatter property when
 * it is a `YYYY-MM-DD` string, else its creation day, else null.
 */
export function noteCalendarDate(entry: VaultEntry): string | null {
  const startDate = Reflect.get(entry.properties ?? {}, 'start_date')
  if (typeof startDate === 'string' && ISO_DAY_PATTERN.test(startDate)) return startDate
  if (entry.createdAt !== null && entry.createdAt !== undefined) return dailyNoteTitle(new Date(entry.createdAt))
  return null
}

/**
 * The 42 cells (6 weeks, Monday-first) covering `month` (1-12) of `year`,
 * including the leading/trailing days that pad the first and last week.
 */
export function monthGrid(year: number, month: number): CalendarCell[] {
  const first = new Date(year, month - 1, 1)
  const leadingDays = (first.getDay() + 6) % 7
  return Array.from({ length: 42 }, (_, index) => {
    const day = new Date(year, month - 1, 1 - leadingDays + index)
    return { date: dailyNoteTitle(day), inMonth: day.getMonth() === month - 1 }
  })
}

/**
 * Non-archived entries keyed by their calendar day (see `noteCalendarDate`),
 * each day's notes sorted by title.
 */
export function notesByDay(entries: readonly VaultEntry[]): Map<string, VaultEntry[]> {
  const byDay = new Map<string, VaultEntry[]>()
  for (const entry of entries) {
    if (entry.archived) continue
    const date = noteCalendarDate(entry)
    if (date === null) continue
    const bucket = byDay.get(date) ?? []
    bucket.push(entry)
    byDay.set(date, bucket)
  }
  for (const bucket of byDay.values()) bucket.sort((a, b) => a.title.localeCompare(b.title))
  return byDay
}
