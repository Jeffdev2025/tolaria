import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { ScrollArea } from '@/components/ui/scroll-area'
import type { AppLocale } from '../../lib/i18n'
import type { VaultEntry } from '../../types'
import { createForkTranslator } from '../locales'
import { onThisDay, staleNotes } from './resurface'

/**
 * On this day (fork resurfacing): notes created on today's month+day in past
 * years, plus dusty notes untouched for 180+ days, each row opening its note.
 */
interface OnThisDayDialogProps {
  entries: readonly VaultEntry[]
  locale?: AppLocale
  onOpenNote: (entry: VaultEntry) => void
  onClose: () => void
  /** Test seam; defaults to the current date. */
  today?: Date
}

const STALE_AFTER_DAYS = 180
const MAX_STALE_SHOWN = 10

function NoteRow({ entry, onOpen }: { entry: VaultEntry; onOpen: (entry: VaultEntry) => void }): React.JSX.Element {
  return (
    <li>
      <button
        type="button"
        onClick={() => onOpen(entry)}
        className="w-full text-left text-sm py-1 px-2 rounded hover:bg-accent"
      >
        {entry.title}
      </button>
    </li>
  )
}

export function OnThisDayDialog({ entries, locale, onOpenNote, onClose, today }: OnThisDayDialogProps): React.JSX.Element {
  const t = createForkTranslator(locale)
  const effectiveToday = today ?? new Date()
  const groups = onThisDay(entries, effectiveToday)
  const stale = staleNotes(entries, effectiveToday, STALE_AFTER_DAYS).slice(0, MAX_STALE_SHOWN)
  const isEmpty = groups.length === 0 && stale.length === 0

  function open(entry: VaultEntry): void {
    onOpenNote(entry)
    onClose()
  }

  function groupHeader(yearsAgo: number): string {
    if (yearsAgo === 1) return t('fork.otd.oneYearAgo')
    return t('fork.otd.yearsAgo', { years: String(yearsAgo) })
  }

  return (
    <Dialog open onOpenChange={(isOpen) => { if (!isOpen) onClose() }}>
      <DialogContent className="max-w-lg h-[60vh] flex flex-col" data-testid="fork-otd-dialog">
        <DialogHeader>
          <DialogTitle>{t('fork.otd.title')}</DialogTitle>
        </DialogHeader>
        {isEmpty && <p className="text-sm text-muted-foreground" data-testid="fork-otd-empty">{t('fork.otd.empty')}</p>}
        {!isEmpty && (
          <ScrollArea className="flex-1 min-h-0 pr-3">
            {groups.length > 0 && (
              <section className="mb-4" data-testid="fork-otd-groups">
                {groups.map((group) => (
                  <div key={group.yearsAgo} className="mb-2">
                    <h3 className="text-xs font-semibold uppercase text-muted-foreground mb-1">{groupHeader(group.yearsAgo)}</h3>
                    <ul>
                      {group.entries.map((entry) => <NoteRow key={entry.path} entry={entry} onOpen={open} />)}
                    </ul>
                  </div>
                ))}
              </section>
            )}
            {stale.length > 0 && (
              <section className="mb-4" data-testid="fork-otd-stale">
                <h3 className="text-xs font-semibold uppercase text-muted-foreground mb-1">{t('fork.otd.stale')}</h3>
                <ul>
                  {stale.map((entry) => <NoteRow key={entry.path} entry={entry} onOpen={open} />)}
                </ul>
              </section>
            )}
          </ScrollArea>
        )}
      </DialogContent>
    </Dialog>
  )
}
