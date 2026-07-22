import { shiftDailyNoteTitle } from '../dailyNotes'

/**
 * Habit tracking (fork feature #24) — pure parsing/matrix logic, no React, no I/O.
 *
 * Habits are logged in daily notes as dataview-style lines `habitname:: value`.
 */
export interface HabitLog {
  /** Habit name, trimmed and lowercased. */
  habit: string
  /** ISO calendar day (YYYY-MM-DD) of the daily note the log came from. */
  date: string
  /** Raw logged value, trimmed. */
  value: string
  /** Whether the value counts as a completed habit. */
  done: boolean
}

/** Matrix of habits × days ready for rendering. */
export interface HabitMatrix {
  /** Unique habit names, sorted. */
  habits: string[]
  /** ISO days ascending, ending at `today` inclusive. */
  days: string[]
  /** Logs keyed `${habit}|${date}`; absent key = no log that day. */
  cells: Map<string, HabitLog | undefined>
}

const HABIT_LINE_PATTERN = /^([\p{L}\p{N} _-]+)::\s*(.+)$/u
const DONE_WORDS = new Set(['yes', 'true', 'done', 'x', '✅', 'oui'])

function isDone(value: string): boolean {
  if (DONE_WORDS.has(value.toLowerCase())) return true
  const numeric = Number.parseFloat(value)
  return Number.isFinite(numeric) && numeric > 0
}

/** True when `title` is a real calendar day in YYYY-MM-DD form. */
function isDailyTitle(title: string): boolean {
  // ponytail: shift-by-zero reuses the fork's existing calendar validation.
  return shiftDailyNoteTitle(title, 0) === title
}

/**
 * Extracts `habitname:: value` lines from a daily note's content.
 *
 * Only lines outside fenced code blocks count. Returns `[]` when
 * `dailyNoteTitle` is not a valid YYYY-MM-DD calendar date.
 */
export function extractHabitLogs(dailyNoteTitle: string, content: string): HabitLog[] {
  if (!isDailyTitle(dailyNoteTitle)) return []

  const logs: HabitLog[] = []
  let inFence = false
  for (const line of content.split('\n')) {
    if (line.trimStart().startsWith('```')) {
      inFence = !inFence
      continue
    }
    if (inFence) continue

    const match = HABIT_LINE_PATTERN.exec(line)
    if (!match) continue
    const habit = match[1].trim().toLowerCase()
    const value = match[2].trim()
    if (!habit || !value) continue
    logs.push({ habit, date: dailyNoteTitle, value, done: isDone(value) })
  }
  return logs
}

/**
 * Lays `logs` out as a habits × days matrix: the `days` ISO dates ending at
 * `today` inclusive (ascending), unique habit names sorted, and cells keyed
 * `${habit}|${date}`.
 */
export function buildHabitMatrix(logs: HabitLog[], today: string, days: number): HabitMatrix {
  const dayList: string[] = []
  for (let offset = days - 1; offset >= 0; offset--) {
    const day = shiftDailyNoteTitle(today, -offset)
    if (day !== null) dayList.push(day)
  }

  const cells = new Map<string, HabitLog | undefined>()
  for (const log of logs) {
    cells.set(`${log.habit}|${log.date}`, log)
  }

  return {
    habits: [...new Set(logs.map((log) => log.habit))].sort(),
    days: dayList,
    cells,
  }
}
