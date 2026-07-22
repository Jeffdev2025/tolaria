import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import type { AppLocale } from '../../lib/i18n'
import type { VaultEntry } from '../../types'
import { dailyNoteTitle } from '../dailyNotes'
import { createForkTranslator, type ForkTranslationKey } from '../locales'
import { loadVaultContents, saveNoteContent, type FetchNoteContent, type SaveNoteContent } from '../vaultContent'
import { dueFlashcards, patchReviewFrontmatter, type Flashcard } from './flashcardNotes'
import { initialReviewState, review, type ReviewGrade } from './sm2'

/**
 * Spaced-repetition review (fork feature #23): cycles through due Flashcard
 * notes, grades them with SM-2 and writes the schedule back to frontmatter.
 */
interface FlashcardsDialogProps {
  entries: readonly VaultEntry[]
  locale?: AppLocale
  onClose: () => void
  /** Test seams; default to the shared vault content loader/writer. */
  fetchContent?: FetchNoteContent
  saveContent?: SaveNoteContent
}

const GRADES: { grade: ReviewGrade; labelKey: ForkTranslationKey; testId: string }[] = [
  { grade: 1, labelKey: 'fork.cards.again', testId: 'fork-cards-again' },
  { grade: 3, labelKey: 'fork.cards.hard', testId: 'fork-cards-hard' },
  { grade: 4, labelKey: 'fork.cards.good', testId: 'fork-cards-good' },
  { grade: 5, labelKey: 'fork.cards.easy', testId: 'fork-cards-easy' },
]

interface ReviewQueue {
  cards: Flashcard[]
  contents: Map<string, string>
}

function useReviewQueue(entries: readonly VaultEntry[], fetchContent: FetchNoteContent | undefined): ReviewQueue | null {
  const [queue, setQueue] = useState<ReviewQueue | null>(null)

  useEffect(() => {
    let cancelled = false
    async function scan(): Promise<void> {
      try {
        const contents = await loadVaultContents(entries.filter((entry) => !entry.archived), fetchContent)
        if (!cancelled) setQueue({ cards: dueFlashcards(entries, contents, dailyNoteTitle(new Date())), contents })
      } catch (error) {
        console.error('[fork] flashcard scan failed', error)
        if (!cancelled) setQueue({ cards: [], contents: new Map() })
      }
    }
    void scan()
    return () => { cancelled = true }
  }, [entries, fetchContent])

  return queue
}

export function FlashcardsDialog({ entries, locale, onClose, fetchContent, saveContent }: FlashcardsDialogProps): React.JSX.Element {
  const t = createForkTranslator(locale)
  const queue = useReviewQueue(entries, fetchContent)
  const [position, setPosition] = useState(0)
  const [revealed, setRevealed] = useState(false)
  const card = queue?.cards.at(position) ?? null

  async function grade(grade: ReviewGrade): Promise<void> {
    if (!card || !queue) return
    const today = dailyNoteTitle(new Date())
    const nextState = review(card.state ?? initialReviewState(today), grade, today)
    const content = queue.contents.get(card.entry.path)
    if (content !== undefined) {
      const write = saveContent ?? saveNoteContent
      await write(card.entry.path, patchReviewFrontmatter(content, nextState)).catch((error: unknown) => {
        console.error('[fork] failed to save review state', card.entry.path, error)
      })
    }
    setRevealed(false)
    setPosition((current) => current + 1)
  }

  const remaining = queue ? queue.cards.length - position : 0

  return (
    <Dialog open onOpenChange={(isOpen) => { if (!isOpen) onClose() }}>
      <DialogContent className="max-w-lg flex flex-col gap-4" data-testid="fork-cards-dialog">
        <DialogHeader>
          <DialogTitle>{t('fork.cards.title')}</DialogTitle>
        </DialogHeader>
        {queue === null && <p className="text-sm text-muted-foreground">{t('fork.tasks.loading')}</p>}
        {queue !== null && !card && (
          <p className="text-sm text-muted-foreground" data-testid="fork-cards-done">{t('fork.cards.done')}</p>
        )}
        {card && (
          <div className="flex flex-col gap-4">
            <p className="text-lg font-medium" data-testid="fork-cards-front">{card.entry.title}</p>
            {revealed
              ? <p className="text-sm whitespace-pre-wrap border-t pt-3" data-testid="fork-cards-back">{card.back}</p>
              : (
                <Button variant="outline" onClick={() => setRevealed(true)} data-testid="fork-cards-reveal">
                  {t('fork.cards.reveal')}
                </Button>
              )}
            {revealed && (
              <div className="flex gap-2 justify-center">
                {GRADES.map(({ grade: value, labelKey, testId }) => (
                  <Button key={testId} variant="secondary" size="sm" data-testid={testId} onClick={() => { void grade(value) }}>
                    {t(labelKey)}
                  </Button>
                ))}
              </div>
            )}
            <p className="text-xs text-muted-foreground text-center">{t('fork.cards.remaining', { count: String(remaining) })}</p>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
