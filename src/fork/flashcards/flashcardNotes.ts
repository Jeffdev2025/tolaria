import { parseFrontmatter } from '../../utils/frontmatter'
import type { VaultEntry } from '../../types'
import { parseReviewState, serializeReviewState, type ReviewState } from './sm2'

/**
 * Flashcard notes (fork feature #23): front = note title, back = note body,
 * SM-2 state stored in underscore-prefixed frontmatter so the file stays a
 * plain markdown note for vanilla Tolaria and agents.
 */
export const FLASHCARD_TYPE = 'Flashcard'

export interface Flashcard {
  entry: VaultEntry
  back: string
  state: ReviewState | null
}

const FRONTMATTER_BLOCK = /^---\r?\n[\s\S]*?\r?\n---\r?\n?/

function noteBody(content: string): string {
  return content.replace(FRONTMATTER_BLOCK, '').trim()
}

export function cardFromNote(entry: VaultEntry, content: string): Flashcard {
  return {
    entry,
    back: noteBody(content),
    state: parseReviewState(parseFrontmatter(content)),
  }
}

/** Flashcard-typed notes that are new or due on `today`, most overdue first. */
export function dueFlashcards(
  entries: readonly VaultEntry[],
  contents: ReadonlyMap<string, string>,
  today: string,
): Flashcard[] {
  return entries
    .filter((entry) => !entry.archived && entry.isA === FLASHCARD_TYPE)
    .flatMap((entry) => {
      const content = contents.get(entry.path)
      return content === undefined ? [] : [cardFromNote(entry, content)]
    })
    .filter((card) => card.state === null || card.state.due <= today)
    .sort((a, b) =>
      (a.state?.due ?? today).localeCompare(b.state?.due ?? today) || a.entry.title.localeCompare(b.entry.title))
}

/** Upserts the SM-2 keys into the note's frontmatter block, creating one if needed. */
export function patchReviewFrontmatter(content: string, state: ReviewState): string {
  const serialized = serializeReviewState(state)
  const lines = Object.entries(serialized).map(([key, value]) => `${key}: ${value}`)
  const block = FRONTMATTER_BLOCK.exec(content)

  if (!block) return `---\n${lines.join('\n')}\n---\n\n${content}`

  const withoutReviewKeys = block[0]
    .split(/\r?\n/)
    .filter((line) => !/^_review_(ease|interval|reps|due):/.test(line))
  // Re-insert before the closing fence (last two lines are "---" and "").
  const closingIndex = withoutReviewKeys.lastIndexOf('---')
  const patchedBlock = [
    ...withoutReviewKeys.slice(0, closingIndex),
    ...lines,
    ...withoutReviewKeys.slice(closingIndex),
  ].join('\n')
  return content.replace(FRONTMATTER_BLOCK, patchedBlock)
}
