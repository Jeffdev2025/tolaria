/**
 * SM-2 spaced-repetition scheduling (fork feature "Répétition espacée").
 *
 * State round-trips through YAML frontmatter: every field serializes as a
 * plain number or string, dates are pure `YYYY-MM-DD` calendar arithmetic
 * with no timezone involvement.
 */

export interface ReviewState {
  ease: number
  intervalDays: number
  repetitions: number
  /** ISO calendar date, `YYYY-MM-DD`. */
  due: string
}

/** Self-assessed recall quality, 0 (blackout) to 5 (perfect). */
export type ReviewGrade = 0 | 1 | 2 | 3 | 4 | 5

export const INITIAL_EASE = 2.5

const EASE_FLOOR = 1.3

/** Fresh scheduling state: never reviewed, due immediately. */
export function initialReviewState(today: string): ReviewState {
  return { ease: INITIAL_EASE, intervalDays: 0, repetitions: 0, due: today }
}

/** Adds whole days to an ISO date via calendar arithmetic (month/year rollover handled by Date). */
function addDays(isoDate: string, days: number): string {
  const [year, month, day] = isoDate.split('-').map(Number)
  const date = new Date(year, month - 1, day + days)
  const mm = String(date.getMonth() + 1).padStart(2, '0')
  const dd = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${mm}-${dd}`
}

function nextIntervalDays(state: ReviewState, repetitions: number): number {
  if (repetitions <= 1) return 1
  if (repetitions === 2) return 6
  return Math.round(state.intervalDays * state.ease)
}

/** Applies one SM-2 review: grade < 3 resets the card, ease never drops below 1.3. */
export function review(state: ReviewState, grade: ReviewGrade, today: string): ReviewState {
  const repetitions = grade >= 3 ? state.repetitions + 1 : 0
  const intervalDays = nextIntervalDays(state, repetitions)
  const miss = 5 - grade
  const ease = Math.max(EASE_FLOOR, state.ease + (0.1 - miss * (0.08 + miss * 0.02)))
  return { ease, intervalDays, repetitions, due: addDays(today, intervalDays) }
}

function asFiniteNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

/** True for a real `YYYY-MM-DD` calendar date (rejects e.g. `2026-02-30`). */
function isCalendarDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const [year, month, day] = value.split('-').map(Number)
  const date = new Date(year, month - 1, day)
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day
}

/** Reads SM-2 state from frontmatter; null when any key is missing or malformed. */
export function parseReviewState(frontmatter: Record<string, unknown>): ReviewState | null {
  const ease = asFiniteNumber(Reflect.get(frontmatter, '_review_ease'))
  const intervalDays = asFiniteNumber(Reflect.get(frontmatter, '_review_interval'))
  const repetitions = asFiniteNumber(Reflect.get(frontmatter, '_review_reps'))
  const due = Reflect.get(frontmatter, '_review_due')
  if (ease === null || intervalDays === null || repetitions === null || !isCalendarDate(due)) {
    return null
  }
  return { ease, intervalDays, repetitions, due }
}

/** Frontmatter payload: four flat keys, ease rounded to 2 decimals. */
export function serializeReviewState(state: ReviewState): Record<string, string | number> {
  return {
    _review_ease: Math.round(state.ease * 100) / 100,
    _review_interval: state.intervalDays,
    _review_reps: state.repetitions,
    _review_due: state.due,
  }
}
