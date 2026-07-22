import { dailyNoteTitle } from '../dailyNotes'

/**
 * Template variables (fork feature) — expands `{{variable}}` placeholders in
 * per-type note templates. Pure string logic: `now` is always injected, never
 * read from the clock, so every expansion is deterministic and testable.
 */
export interface TemplateContext {
  title: string
  now: Date
}

/** `{{date+7d}}` / `{{date-1d}}` — a day-shifted local ISO date. */
const DATE_SHIFT_PATTERN = /^date([+-]\d+)d$/

/** Fresh regex per call so the `g` flag's lastIndex never leaks between uses. */
function placeholderPattern(): RegExp {
  return /\{\{\s*([^{}\s]+)\s*\}\}/g
}

function pad(value: number): string {
  return String(value).padStart(2, '0')
}

function timeOf(now: Date): string {
  return `${pad(now.getHours())}:${pad(now.getMinutes())}`
}

function shiftedDate(now: Date, days: number): string {
  // Date constructor normalizes day overflow/underflow across month and year boundaries.
  return dailyNoteTitle(new Date(now.getFullYear(), now.getMonth(), now.getDate() + days))
}

/** Resolves a lowercased placeholder name, or null when unknown. */
function resolvePlaceholder(name: string, context: TemplateContext): string | null {
  const shift = DATE_SHIFT_PATTERN.exec(name)
  if (shift) return shiftedDate(context.now, Number(shift[1]))

  switch (name) {
    case 'title': return context.title
    case 'date': return dailyNoteTitle(context.now)
    case 'time': return timeOf(context.now)
    case 'datetime': return `${dailyNoteTitle(context.now)} ${timeOf(context.now)}`
    case 'year': return String(context.now.getFullYear())
    case 'month': return pad(context.now.getMonth() + 1)
    case 'day': return pad(context.now.getDate())
    case 'weekday': return context.now.toLocaleDateString('en-US', { weekday: 'long' }).toLowerCase()
    default: return null
  }
}

/**
 * Expands every known `{{variable}}` in `template` (case-insensitive names,
 * optional spaces inside the braces). Unknown placeholders stay verbatim.
 */
export function expandTemplateVariables(template: string, context: TemplateContext): string {
  return template.replace(placeholderPattern(), (match, name: string) =>
    resolvePlaceholder(name.toLowerCase(), context) ?? match)
}

const PROBE_CONTEXT: TemplateContext = { title: '', now: new Date(0) }

/** True when `template` contains at least one known placeholder. */
export function containsTemplateVariables(template: string): boolean {
  for (const [, name] of template.matchAll(placeholderPattern())) {
    if (resolvePlaceholder(name.toLowerCase(), PROBE_CONTEXT) !== null) return true
  }
  return false
}
