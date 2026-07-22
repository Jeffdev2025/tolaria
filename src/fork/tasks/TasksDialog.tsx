import { useEffect, useMemo, useState } from 'react'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { ScrollArea } from '@/components/ui/scroll-area'
import type { AppLocale } from '../../lib/i18n'
import type { VaultEntry } from '../../types'
import { dailyNoteTitle } from '../dailyNotes'
import { createForkTranslator, type ForkTranslationKey } from '../locales'
import { loadVaultContents, type FetchNoteContent } from '../vaultContent'
import { buildTaskIndex, extractTasks, type VaultTask } from './taskIndex'

/**
 * Global tasks (fork feature #21): every open checkbox in the vault, grouped by
 * due date, each row linking back to its source note.
 */
interface TasksDialogProps {
  entries: readonly VaultEntry[]
  locale?: AppLocale
  onOpenNote: (entry: VaultEntry) => void
  onClose: () => void
  /** Test seam; defaults to the shared vault content loader. */
  fetchContent?: FetchNoteContent
}

interface TaskBuckets {
  overdue: VaultTask[]
  today: VaultTask[]
  upcoming: VaultTask[]
  noDue: VaultTask[]
}

const BUCKETS: { key: keyof TaskBuckets; labelKey: ForkTranslationKey }[] = [
  { key: 'overdue', labelKey: 'fork.tasks.overdue' },
  { key: 'today', labelKey: 'fork.tasks.today' },
  { key: 'upcoming', labelKey: 'fork.tasks.upcoming' },
  { key: 'noDue', labelKey: 'fork.tasks.noDue' },
]

function bucketRows(buckets: TaskBuckets, key: keyof TaskBuckets): VaultTask[] {
  return Reflect.get(buckets, key) as VaultTask[]
}

function useTaskBuckets(
  entries: readonly VaultEntry[],
  fetchContent: FetchNoteContent | undefined,
): TaskBuckets | null {
  const [buckets, setBuckets] = useState<TaskBuckets | null>(null)

  useEffect(() => {
    let cancelled = false
    async function scan(): Promise<void> {
      try {
        const live = entries.filter((entry) => !entry.archived)
        const contents = await loadVaultContents(live, fetchContent)
        const tasks = live.flatMap((entry) => {
          const content = contents.get(entry.path)
          return content === undefined ? [] : extractTasks(entry.path, entry.title, content)
        })
        if (!cancelled) setBuckets(buildTaskIndex(tasks, dailyNoteTitle(new Date())))
      } catch (error) {
        console.error('[fork] task scan failed', error)
        if (!cancelled) setBuckets({ overdue: [], today: [], upcoming: [], noDue: [] })
      }
    }
    void scan()
    return () => { cancelled = true }
  }, [entries, fetchContent])

  return buckets
}

export function TasksDialog({ entries, locale, onOpenNote, onClose, fetchContent }: TasksDialogProps): React.JSX.Element {
  const t = createForkTranslator(locale)
  const buckets = useTaskBuckets(entries, fetchContent)
  const entryByPath = useMemo(() => new Map(entries.map((entry) => [entry.path, entry])), [entries])
  const isEmpty = buckets !== null && BUCKETS.every(({ key }) => bucketRows(buckets, key).length === 0)

  function openTask(task: VaultTask): void {
    const entry = entryByPath.get(task.notePath)
    if (entry) {
      onOpenNote(entry)
      onClose()
    }
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose() }}>
      <DialogContent className="max-w-2xl h-[70vh] flex flex-col" data-testid="fork-tasks-dialog">
        <DialogHeader>
          <DialogTitle>{t('fork.tasks.title')}</DialogTitle>
        </DialogHeader>
        {buckets === null && <p className="text-sm text-muted-foreground">{t('fork.tasks.loading')}</p>}
        {isEmpty && <p className="text-sm text-muted-foreground" data-testid="fork-tasks-empty">{t('fork.tasks.empty')}</p>}
        {buckets !== null && !isEmpty && (
          <ScrollArea className="flex-1 min-h-0 pr-3">
            {BUCKETS.map(({ key, labelKey }) => bucketRows(buckets, key).length > 0 && (
              <section key={key} className="mb-4">
                <h3 className="text-xs font-semibold uppercase text-muted-foreground mb-1">{t(labelKey)}</h3>
                <ul>
                  {bucketRows(buckets, key).map((task) => (
                    <li key={`${task.notePath}:${task.line}`}>
                      <button
                        type="button"
                        onClick={() => openTask(task)}
                        className="w-full text-left text-sm py-1 px-2 rounded hover:bg-accent flex items-baseline gap-2"
                      >
                        <span className="flex-1">{task.text}</span>
                        {task.due && <span className="text-xs text-muted-foreground shrink-0">{task.due}</span>}
                        <span className="text-xs text-muted-foreground shrink-0">{task.noteTitle}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </ScrollArea>
        )}
      </DialogContent>
    </Dialog>
  )
}
