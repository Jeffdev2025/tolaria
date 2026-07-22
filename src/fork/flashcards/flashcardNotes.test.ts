import { describe, expect, it } from 'vitest'
import type { VaultEntry } from '../../types'
import { initialReviewState, review } from './sm2'
import { cardFromNote, dueFlashcards, FLASHCARD_TYPE, patchReviewFrontmatter } from './flashcardNotes'

function entry(title: string, isA: string | null = FLASHCARD_TYPE): VaultEntry {
  return { path: `/v/${title}.md`, filename: `${title}.md`, title, isA, archived: false } as VaultEntry
}

const TODAY = '2026-07-21'

describe('cardFromNote', () => {
  it('uses the title as front and the body without frontmatter as back', () => {
    const card = cardFromNote(entry('Capital of France'), '---\ntype: Flashcard\n---\n\nParis\n')
    expect(card).toEqual({ entry: expect.objectContaining({ title: 'Capital of France' }), back: 'Paris', state: null })
  })

  it('reads an existing review state from frontmatter', () => {
    const content = '---\ntype: Flashcard\n_review_ease: 2.5\n_review_interval: 6\n_review_reps: 2\n_review_due: 2026-07-20\n---\nBack\n'
    const card = cardFromNote(entry('Q'), content)
    expect(card.state).toMatchObject({ intervalDays: 6, repetitions: 2, due: '2026-07-20' })
  })
})

describe('dueFlashcards', () => {
  it('keeps flashcard-typed notes that are new or due, sorted overdue first', () => {
    const contents = new Map([
      ['/v/New.md', 'Back\n'],
      ['/v/Due.md', '---\n_review_ease: 2.5\n_review_interval: 1\n_review_reps: 1\n_review_due: 2026-07-10\n---\nBack\n'],
      ['/v/Later.md', '---\n_review_ease: 2.5\n_review_interval: 30\n_review_reps: 3\n_review_due: 2026-12-01\n---\nBack\n'],
      ['/v/Note.md', 'not a flashcard\n'],
    ])
    const entries = [entry('New'), entry('Due'), entry('Later'), entry('Note', 'Note')]

    const due = dueFlashcards(entries, contents, TODAY)

    expect(due.map((card) => card.entry.title)).toEqual(['Due', 'New'])
  })
})

describe('patchReviewFrontmatter', () => {
  it('inserts review keys into an existing frontmatter block', () => {
    const state = review(initialReviewState(TODAY), 4, TODAY)
    const patched = patchReviewFrontmatter('---\ntype: Flashcard\n---\nBack\n', state)

    expect(patched).toContain('type: Flashcard')
    expect(patched).toContain(`_review_due: ${state.due}`)
    expect(patched.indexOf('---')).toBe(0)
    expect(patched).toContain('Back')
  })

  it('replaces previous review keys instead of duplicating them', () => {
    const first = review(initialReviewState(TODAY), 4, TODAY)
    const once = patchReviewFrontmatter('---\ntype: Flashcard\n---\nBack\n', first)
    const second = review(first, 4, '2026-07-22')
    const twice = patchReviewFrontmatter(once, second)

    expect(twice.match(/_review_due:/g)).toHaveLength(1)
    expect(twice).toContain(`_review_due: ${second.due}`)
  })

  it('creates a frontmatter block when the note has none', () => {
    const state = initialReviewState(TODAY)
    const patched = patchReviewFrontmatter('Just a body\n', state)

    expect(patched.startsWith('---\n')).toBe(true)
    expect(patched).toContain('_review_due: 2026-07-21')
    expect(patched).toContain('Just a body')
  })
})
