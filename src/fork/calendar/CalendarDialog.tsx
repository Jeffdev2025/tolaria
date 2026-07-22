import { useMemo, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import type { AppLocale } from '../../lib/i18n'
import type { VaultEntry } from '../../types'
import { createForkTranslator } from '../locales'
import { monthGrid, notesByDay, type CalendarCell } from './calendarData'

/**
 * Calendar view (fork feature #16): a Monday-first month grid showing which
 * notes fall on each day, with prev/next month navigation.
 */
interface CalendarDialogProps {
  entries: readonly VaultEntry[]
  locale?: AppLocale
  onOpenNote: (entry: VaultEntry) => void
  onClose: () => void
  /** Test seam; defaults to the current date. */
  today?: Date
}

const MAX_NOTES_PER_DAY = 3

interface MonthView {
  year: number
  /** 1-12. */
  month: number
}

function shiftMonthView({ year, month }: MonthView, delta: number): MonthView {
  const shifted = new Date(year, month - 1 + delta, 1)
  return { year: shifted.getFullYear(), month: shifted.getMonth() + 1 }
}

function monthTitle({ year, month }: MonthView): string {
  return `${year}-${String(month).padStart(2, '0')}`
}

function DayCell({ cell, notes, onOpen }: {
  cell: CalendarCell
  notes: VaultEntry[]
  onOpen: (entry: VaultEntry) => void
}): React.JSX.Element {
  const shown = notes.slice(0, MAX_NOTES_PER_DAY)
  const overflow = notes.length - shown.length
  return (
    <div data-testid={`fork-cal-day-${cell.date}`} className="min-h-16 rounded border border-border p-1">
      <span className={cell.inMonth ? 'text-xs text-muted-foreground' : 'text-xs text-muted-foreground opacity-40'}>
        {Number(cell.date.slice(8))}
      </span>
      {shown.map((entry) => (
        <button
          key={entry.path}
          type="button"
          onClick={() => onOpen(entry)}
          className="block w-full truncate rounded px-1 text-left text-xs hover:bg-accent"
        >
          {entry.title}
        </button>
      ))}
      {overflow > 0 && <span className="block px-1 text-xs text-muted-foreground">+{overflow}</span>}
    </div>
  )
}

/** Month-grid dialog; clicking a note opens it and closes the dialog. */
export function CalendarDialog({ entries, locale, onOpenNote, onClose, today }: CalendarDialogProps): React.JSX.Element {
  const t = createForkTranslator(locale)
  const effectiveToday = today ?? new Date()
  const [view, setView] = useState<MonthView>({ year: effectiveToday.getFullYear(), month: effectiveToday.getMonth() + 1 })
  const byDay = useMemo(() => notesByDay(entries), [entries])
  const cells = monthGrid(view.year, view.month)

  function open(entry: VaultEntry): void {
    onOpenNote(entry)
    onClose()
  }

  return (
    <Dialog open onOpenChange={(isOpen) => { if (!isOpen) onClose() }}>
      <DialogContent className="max-w-3xl" data-testid="fork-cal-dialog">
        <DialogHeader>
          <DialogTitle>{t('fork.calendar.title')}</DialogTitle>
        </DialogHeader>
        <div className="flex items-center justify-between">
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label="Previous month"
            data-testid="fork-cal-prev"
            onClick={() => setView((current) => shiftMonthView(current, -1))}
          >
            ‹
          </Button>
          <span className="text-sm font-medium" data-testid="fork-cal-month">{monthTitle(view)}</span>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label="Next month"
            data-testid="fork-cal-next"
            onClick={() => setView((current) => shiftMonthView(current, 1))}
          >
            ›
          </Button>
        </div>
        <div className="grid grid-cols-7 gap-1">
          {cells.map((cell) => (
            <DayCell key={cell.date} cell={cell} notes={byDay.get(cell.date) ?? []} onOpen={open} />
          ))}
        </div>
      </DialogContent>
    </Dialog>
  )
}
