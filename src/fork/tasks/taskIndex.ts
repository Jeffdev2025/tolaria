/**
 * Global aggregated tasks (fork feature) — pure GitHub-checkbox parsing and
 * vault-wide bucketing. No React, no I/O, no clock: `today` is passed in.
 */

export interface VaultTask {
  notePath: string
  noteTitle: string
  /** 1-indexed line number in the note. */
  line: number
  /** Checkbox text without the marker and without the due token. */
  text: string
  done: boolean
  /** ISO YYYY-MM-DD, null when absent or not a real calendar date. */
  due: string | null
}

export interface TaskIndex {
  open: VaultTask[]
  overdue: VaultTask[]
  today: VaultTask[]
  upcoming: VaultTask[]
  noDue: VaultTask[]
}

const CHECKBOX_PATTERN = /^\s*[-*+]\s+\[([ xX])\]\s+(.*)$/
// ponytail: fence = line starting with ``` or ~~~; closes on the same marker.
// Ignores CommonMark fence-length rules; upgrade if real notes ever need them.
const FENCE_PATTERN = /^\s*(```|~~~)/
const DUE_PATTERN = /(?:due:|📅)\s*(\d{4})-(\d{2})-(\d{2})/u

function isRealDate(year: number, month: number, day: number): boolean {
  const date = new Date(year, month - 1, day)
  // The Date constructor silently rolls impossible days (2026-02-30) forward.
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day
}

function parseDue(rawText: string): { text: string; due: string | null } {
  const match = DUE_PATTERN.exec(rawText)
  if (!match) return { text: rawText, due: null }

  const [token, year, month, day] = match
  if (!isRealDate(Number(year), Number(month), Number(day))) return { text: rawText, due: null }

  const text = rawText.replace(token, ' ').replace(/\s+/g, ' ').trim()
  return { text, due: `${year}-${month}-${day}` }
}

/**
 * Extracts GitHub-style checkboxes (`- [ ]`, `* [x]`, `+ [X]`, indented or not)
 * from `markdown`, skipping fenced code blocks. A `due:YYYY-MM-DD` or
 * `📅 YYYY-MM-DD` token is parsed, validated, and stripped from the text;
 * invalid dates leave the text untouched and `due` null.
 */
export function extractTasks(notePath: string, noteTitle: string, markdown: string): VaultTask[] {
  const tasks: VaultTask[] = []
  let openFence: string | null = null

  for (const [index, lineText] of markdown.split('\n').entries()) {
    const fence = FENCE_PATTERN.exec(lineText)
    if (fence) {
      const [, marker] = fence
      if (openFence === null) openFence = marker
      else if (openFence === marker) openFence = null
      continue
    }
    if (openFence !== null) continue

    const checkbox = CHECKBOX_PATTERN.exec(lineText)
    if (!checkbox) continue

    const [, state, rest] = checkbox
    const { text, due } = parseDue(rest)
    tasks.push({ notePath, noteTitle, line: index + 1, text, done: state !== ' ', due })
  }

  return tasks
}

function compareTasks(a: VaultTask, b: VaultTask): number {
  if (a.due !== b.due) {
    if (a.due === null) return 1
    if (b.due === null) return -1
    return a.due < b.due ? -1 : 1
  }
  if (a.noteTitle !== b.noteTitle) return a.noteTitle < b.noteTitle ? -1 : 1
  return a.line - b.line
}

/**
 * Buckets not-done tasks relative to `today` (ISO YYYY-MM-DD). Every bucket is
 * sorted by due date ascending, then note title, then line; tasks without a
 * due date sort last in `open` and make up `noDue`.
 */
export function buildTaskIndex(tasks: VaultTask[], today: string): TaskIndex {
  const open = tasks.filter((task) => !task.done).sort(compareTasks)
  return {
    open,
    overdue: open.filter((task) => task.due !== null && task.due < today),
    today: open.filter((task) => task.due === today),
    upcoming: open.filter((task) => task.due !== null && task.due > today),
    noDue: open.filter((task) => task.due === null),
  }
}
