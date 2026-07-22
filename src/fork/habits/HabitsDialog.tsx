import { useEffect, useState } from 'react'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import type { AppLocale } from '../../lib/i18n'
import type { VaultEntry } from '../../types'
import { dailyNoteTitle, shiftDailyNoteTitle } from '../dailyNotes'
import { createForkTranslator } from '../locales'
import { loadVaultContents, type FetchNoteContent } from '../vaultContent'
import { buildHabitMatrix, extractHabitLogs, type HabitLog } from './habits'

/**
 * Habit tracking (fork feature #24): a habits × days matrix built from
 * `habitname:: value` lines in daily notes.
 */
interface HabitsDialogProps {
  entries: readonly VaultEntry[]
  locale?: AppLocale
  onClose: () => void
  /** Test seam; defaults to the shared vault content loader. */
  fetchContent?: FetchNoteContent
  /** Test seam; defaults to the local calendar day. */
  today?: string
}

const DAYS_SHOWN = 14

function useHabitLogs(entries: readonly VaultEntry[], fetchContent: FetchNoteContent | undefined): HabitLog[] | null {
  const [logs, setLogs] = useState<HabitLog[] | null>(null)

  useEffect(() => {
    let cancelled = false
    async function scan(): Promise<void> {
      try {
        const dailies = entries.filter((entry) => !entry.archived && shiftDailyNoteTitle(entry.title, 0) !== null)
        const contents = await loadVaultContents(dailies, fetchContent)
        const found = dailies.flatMap((entry) => {
          const text = contents.get(entry.path)
          return text === undefined ? [] : extractHabitLogs(entry.title, text)
        })
        if (!cancelled) setLogs(found)
      } catch (error) {
        console.error('[fork] habit scan failed', error)
        if (!cancelled) setLogs([])
      }
    }
    void scan()
    return () => { cancelled = true }
  }, [entries, fetchContent])

  return logs
}

/** Dialog rendering the last {@link DAYS_SHOWN} days of habit logs. */
export function HabitsDialog({ entries, locale, onClose, fetchContent, today }: HabitsDialogProps): React.JSX.Element {
  const t = createForkTranslator(locale)
  const logs = useHabitLogs(entries, fetchContent)
  const matrix = logs === null ? null : buildHabitMatrix(logs, today ?? dailyNoteTitle(new Date()), DAYS_SHOWN)

  return (
    <Dialog open onOpenChange={(isOpen) => { if (!isOpen) onClose() }}>
      <DialogContent className="max-w-3xl" data-testid="fork-habits-dialog">
        <DialogHeader>
          <DialogTitle>{t('fork.habits.title')}</DialogTitle>
        </DialogHeader>
        {matrix === null && <p className="text-sm text-muted-foreground">{t('fork.tasks.loading')}</p>}
        {matrix !== null && matrix.habits.length === 0 && (
          <p className="text-sm text-muted-foreground" data-testid="fork-habits-empty">{t('fork.habits.empty')}</p>
        )}
        {matrix !== null && matrix.habits.length > 0 && (
          <div className="overflow-x-auto">
            <table className="text-sm border-separate border-spacing-1">
              <thead>
                <tr>
                  <th />
                  {matrix.days.map((day) => (
                    <th key={day} className="text-[10px] font-normal text-muted-foreground">{day.slice(8)}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {matrix.habits.map((habit) => (
                  <tr key={habit}>
                    <th scope="row" className="text-left pr-3 font-normal whitespace-nowrap">{habit}</th>
                    {matrix.days.map((day) => {
                      const log = matrix.cells.get(`${habit}|${day}`)
                      return (
                        <td key={day}>
                          <div
                            data-testid={`fork-habits-cell-${habit}-${day}`}
                            className={`h-4 w-4 rounded ${log?.done ? 'bg-green-500/60' : 'border border-border'}`}
                            title={log?.value}
                          />
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
