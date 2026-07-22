import type { VaultEntry } from '../types'

/**
 * Daily notes (fork feature #19) — pure date/lookup logic, no React, no I/O.
 *
 * A daily note is an ordinary markdown note titled with its ISO calendar day
 * (`2026-07-21`) and typed `Daily`, so a vanilla Tolaria still reads it fine.
 */
export const DAILY_NOTE_TYPE = 'Daily'

const DAILY_NOTE_TITLE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/

function pad(value: number): string {
  return String(value).padStart(2, '0')
}

/** ISO calendar day of `date` in the *local* timezone (never UTC-shifted). */
export function dailyNoteTitle(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

function parseDailyNoteTitle(title: string): Date | null {
  const match = DAILY_NOTE_TITLE_PATTERN.exec(title)
  if (!match) return null

  const [year, month, day] = match.slice(1).map(Number)
  const date = new Date(year, month - 1, day)
  // Rejects impossible days (2026-02-30) that the Date constructor silently rolls over.
  return dailyNoteTitle(date) === title ? date : null
}

/** `shiftDailyNoteTitle('2026-03-01', -1) === '2026-02-28'`; null when `title` is not a daily note. */
export function shiftDailyNoteTitle(title: string, days: number): string | null {
  const date = parseDailyNoteTitle(title)
  if (!date) return null

  date.setDate(date.getDate() + days)
  return dailyNoteTitle(date)
}

/** The live note for `title`, matched by note title then by filename. */
export function findDailyNote(entries: readonly VaultEntry[], title: string): VaultEntry | undefined {
  const candidates = entries.filter((entry) => !entry.archived)
  return candidates.find((entry) => entry.title === title)
    ?? candidates.find((entry) => entry.filename === `${title}.md`)
}
