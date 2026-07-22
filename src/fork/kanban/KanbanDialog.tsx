import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { ScrollArea } from '@/components/ui/scroll-area'
import type { AppLocale } from '../../lib/i18n'
import type { VaultEntry } from '../../types'
import { createForkTranslator } from '../locales'
import { loadVaultContents, saveNoteContent, type FetchNoteContent, type SaveNoteContent } from '../vaultContent'
import { NO_STATUS, groupByStatus, kanbanColumns, patchStatusFrontmatter, removeStatusFrontmatter } from './kanban'

/**
 * Kanban view (fork feature #14): notes as cards in columns derived from the
 * `status:` frontmatter key; moving a card rewrites that key on disk.
 */
interface KanbanDialogProps {
  entries: readonly VaultEntry[]
  locale?: AppLocale
  onOpenNote: (entry: VaultEntry) => void
  onClose: () => void
  /** Test seams; default to the shared vault content loader/writer. */
  fetchContent?: FetchNoteContent
  saveContent?: SaveNoteContent
}

function columnOf(entry: VaultEntry): string {
  return entry.status ? entry.status : NO_STATUS
}

interface KanbanCardProps {
  card: VaultEntry
  atStart: boolean
  atEnd: boolean
  onOpen: (card: VaultEntry) => void
  onMove: (card: VaultEntry, direction: -1 | 1) => void
}

function KanbanCard({ card, atStart, atEnd, onOpen, onMove }: KanbanCardProps): React.JSX.Element {
  return (
    <div data-testid={`fork-kanban-card-${card.title}`} className="flex items-center gap-1 rounded border bg-card p-2 mb-2">
      <Button
        variant="ghost"
        size="icon"
        className="h-6 w-6 shrink-0"
        disabled={atStart}
        data-testid={`fork-kanban-left-${card.title}`}
        onClick={() => onMove(card, -1)}
      >
        ◀
      </Button>
      <button type="button" onClick={() => onOpen(card)} className="flex-1 min-w-0 text-left rounded hover:bg-accent px-1">
        <span className="block text-sm truncate">{card.title}</span>
        {card.isA && <span className="block text-xs text-muted-foreground truncate">{card.isA}</span>}
      </button>
      <Button
        variant="ghost"
        size="icon"
        className="h-6 w-6 shrink-0"
        disabled={atEnd}
        data-testid={`fork-kanban-right-${card.title}`}
        onClick={() => onMove(card, 1)}
      >
        ▶
      </Button>
    </div>
  )
}

export function KanbanDialog(
  { entries, locale, onOpenNote, onClose, fetchContent, saveContent }: KanbanDialogProps,
): React.JSX.Element {
  const t = createForkTranslator(locale)
  // ponytail: board state seeded once per open; the dialog remounts on reopen.
  const [board, setBoard] = useState<readonly VaultEntry[]>(entries)
  const columns = kanbanColumns(board)
  const groups = groupByStatus(board)

  async function move(card: VaultEntry, direction: -1 | 1): Promise<void> {
    const index = columns.indexOf(columnOf(card))
    const target = index >= 0 && index + direction >= 0 ? columns.at(index + direction) : undefined
    if (target === undefined) return
    try {
      const contents = await loadVaultContents([card], fetchContent)
      const content = contents.get(card.path)
      if (content === undefined) return
      const patched = target === NO_STATUS ? removeStatusFrontmatter(content) : patchStatusFrontmatter(content, target)
      await (saveContent ?? saveNoteContent)(card.path, patched)
      setBoard((current) => current.map((row) =>
        row.path === card.path ? { ...row, status: target === NO_STATUS ? null : target } : row))
    } catch (error) {
      console.error('[fork] kanban move failed', card.path, error)
    }
  }

  function openCard(card: VaultEntry): void {
    onOpenNote(card)
    onClose()
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose() }}>
      <DialogContent className="max-w-[90vw] w-[90vw] h-[80vh] flex flex-col" data-testid="fork-kanban-dialog">
        <DialogHeader>
          <DialogTitle>{t('fork.kanban.title')}</DialogTitle>
        </DialogHeader>
        <div className="flex gap-3 overflow-x-auto flex-1 min-h-0">
          {columns.map((status, colIndex) => {
            const cards = groups.get(status) ?? []
            return (
              <section key={status} data-testid={`fork-kanban-col-${status}`} className="w-64 shrink-0 flex flex-col min-h-0">
                <h3 className="text-xs font-semibold uppercase text-muted-foreground mb-2">
                  {status} <span className="font-normal">({cards.length})</span>
                </h3>
                <ScrollArea className="flex-1 min-h-0 pr-2">
                  {cards.map((card) => (
                    <KanbanCard
                      key={card.path}
                      card={card}
                      atStart={colIndex === 0}
                      atEnd={colIndex === columns.length - 1}
                      onOpen={openCard}
                      onMove={(row, direction) => { void move(row, direction) }}
                    />
                  ))}
                </ScrollArea>
              </section>
            )
          })}
        </div>
      </DialogContent>
    </Dialog>
  )
}
