import { useEffect, useMemo, useState } from 'react'
import { ScrollArea } from '@/components/ui/scroll-area'
import type { AppLocale } from '../../lib/i18n'
import type { VaultEntry } from '../../types'
import { Button } from '@/components/ui/button'
import { ForkDialog } from '../components/ForkDialog'
import { DAILY_NOTE_TYPE, dailyNoteTitle, findDailyNote } from '../dailyNotes'
import { isForkFeatureEnabled, type ForkFeatureId } from '../flags'
import { createForkTranslator, type ForkTranslationKey } from '../locales'
import { onThisDay, staleNotes } from '../resurface/resurface'
import { openForkSurface, type ForkSurfaceId } from '../surfaces'
import { buildTaskIndex, extractTasks, type VaultTask } from '../tasks/taskIndex'
import { loadVaultContents, type FetchNoteContent } from '../vaultContent'

/**
 * Home dashboard (fork feature #58) — the morning view: today's daily note,
 * due tasks, on-this-day resurfacing, and dusty notes composed in one dialog.
 */
interface HomeDialogProps {
  entries: readonly VaultEntry[]
  locale?: AppLocale
  onOpenNote: (entry: VaultEntry) => void
  onCreateNoteWithTitle: (title: string, type: string) => void
  onClose: () => void
  /** Test seam; defaults to the shared vault content loader. */
  fetchContent?: FetchNoteContent
  /** Test seam; defaults to the current date. */
  today?: Date
}

const MAX_TASK_ROWS = 8
const MAX_ENTRY_ROWS = 5
const STALE_AFTER_DAYS = 180

/** The feature tiles the dashboard offers as one-click entry points. */
const LAUNCH_TILES: { flag: ForkFeatureId; surface: ForkSurfaceId; labelKey: ForkTranslationKey }[] = [
  { flag: 'graphView', surface: 'graph', labelKey: 'fork.feature.graphView' },
  { flag: 'globalTasks', surface: 'tasks', labelKey: 'fork.feature.globalTasks' },
  { flag: 'calendarView', surface: 'calendar', labelKey: 'fork.feature.calendarView' },
  { flag: 'kanbanView', surface: 'kanban', labelKey: 'fork.feature.kanbanView' },
  { flag: 'tableView', surface: 'table', labelKey: 'fork.feature.tableView' },
  { flag: 'findReplace', surface: 'findReplace', labelKey: 'fork.feature.findReplace' },
  { flag: 'tagManager', surface: 'tags', labelKey: 'fork.feature.tagManager' },
  { flag: 'habitTracking', surface: 'habits', labelKey: 'fork.feature.habitTracking' },
  { flag: 'flashcards', surface: 'flashcards', labelKey: 'fork.feature.flashcards' },
  { flag: 'weeklyDigest', surface: 'digest', labelKey: 'fork.feature.weeklyDigest' },
  { flag: 'vaultAudit', surface: 'audit', labelKey: 'fork.feature.vaultAudit' },
  { flag: 'contextPacks', surface: 'contextPacks', labelKey: 'fork.feature.contextPacks' },
  { flag: 'appendStream', surface: 'append', labelKey: 'fork.feature.appendStream' },
  { flag: 'agentLint', surface: 'agentLint', labelKey: 'fork.feature.agentLint' },
  { flag: 'vaultEvals', surface: 'evals', labelKey: 'fork.feature.vaultEvals' },
]

// ponytail: fork-only section headers stay plain English; move them into
// locales.ts if the fork ever localizes the dashboard.
const HEADING_CLASS = 'text-xs font-semibold uppercase text-muted-foreground mb-1'
const ROW_CLASS = 'w-full text-left text-sm py-1 px-2 rounded hover:bg-accent'

/** Scans the vault and returns overdue + today tasks (max 8); null while scanning. */
function useDueTasks(
  entries: readonly VaultEntry[],
  fetchContent: FetchNoteContent | undefined,
  todayIso: string,
): VaultTask[] | null {
  const [tasks, setTasks] = useState<VaultTask[] | null>(null)

  useEffect(() => {
    let cancelled = false
    async function scan(): Promise<void> {
      try {
        const live = entries.filter((entry) => !entry.archived)
        const contents = await loadVaultContents(live, fetchContent)
        const found = live.flatMap((entry) => {
          const content = contents.get(entry.path)
          return content === undefined ? [] : extractTasks(entry.path, entry.title, content)
        })
        const index = buildTaskIndex(found, todayIso)
        if (!cancelled) setTasks([...index.overdue, ...index.today].slice(0, MAX_TASK_ROWS))
      } catch (error) {
        console.error('[fork] home task scan failed', error)
        if (!cancelled) setTasks([])
      }
    }
    void scan()
    return () => { cancelled = true }
  }, [entries, fetchContent, todayIso])

  return tasks
}

interface TaskSectionProps {
  tasks: readonly VaultTask[] | null
  onOpenTask: (task: VaultTask) => void
}

/** Overdue + today tasks; renders nothing while scanning or when none are due. */
function TaskSection({ tasks, onOpenTask }: TaskSectionProps): React.JSX.Element | null {
  if (tasks === null || tasks.length === 0) return null
  return (
    <section data-testid="fork-home-tasks" className="mb-4">
      <h3 className={HEADING_CLASS}>Tasks</h3>
      <ul>
        {tasks.map((task) => (
          <li key={`${task.notePath}:${task.line}`}>
            <button
              type="button"
              onClick={() => onOpenTask(task)}
              className={`${ROW_CLASS} flex items-baseline gap-2`}
            >
              <span className="flex-1">{task.text}</span>
              {task.due && <span className="text-xs text-muted-foreground shrink-0">{task.due}</span>}
              <span className="text-xs text-muted-foreground shrink-0">{task.noteTitle}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}

interface EntrySectionProps {
  testId: string
  title: string
  rows: readonly VaultEntry[]
  onOpen: (entry: VaultEntry) => void
}

/** Titled list of note rows; renders nothing when there are no rows. */
function EntrySection({ testId, title, rows, onOpen }: EntrySectionProps): React.JSX.Element | null {
  if (rows.length === 0) return null
  return (
    <section data-testid={testId} className="mb-4">
      <h3 className={HEADING_CLASS}>{title}</h3>
      <ul>
        {rows.map((row) => (
          <li key={row.path}>
            <button type="button" onClick={() => onOpen(row)} className={ROW_CLASS}>
              {row.title}
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}

/** Home dashboard dialog (fork feature #58) composing the morning-view widgets. */
export function HomeDialog({
  entries,
  locale,
  onOpenNote,
  onCreateNoteWithTitle,
  onClose,
  fetchContent,
  today,
}: HomeDialogProps): React.JSX.Element {
  const t = createForkTranslator(locale)
  const effectiveToday = today ?? new Date()
  const todayIso = dailyNoteTitle(effectiveToday)
  const tasks = useDueTasks(entries, fetchContent, todayIso)
  const entryByPath = useMemo(() => new Map(entries.map((entry) => [entry.path, entry])), [entries])
  const existingDaily = findDailyNote(entries, todayIso)
  const onThisDayRows = onThisDay(entries, effectiveToday)
    .flatMap((group) => group.entries)
    .slice(0, MAX_ENTRY_ROWS)
  const staleRows = staleNotes(entries, effectiveToday, STALE_AFTER_DAYS).slice(0, MAX_ENTRY_ROWS)

  function openEntry(entry: VaultEntry): void {
    onOpenNote(entry)
    onClose()
  }

  function openTask(task: VaultTask): void {
    const source = entryByPath.get(task.notePath)
    if (source) openEntry(source)
  }

  function openOrCreateDaily(): void {
    if (existingDaily) {
      openEntry(existingDaily)
      return
    }
    onCreateNoteWithTitle(todayIso, DAILY_NOTE_TYPE)
    onClose()
  }

  return (
    <ForkDialog title={t('fork.home.title')} size="lg" testId="fork-home-dialog" onClose={onClose}>
      <ScrollArea className="flex-1 min-h-0 pr-3">
        <section data-testid="fork-home-launch" className="mb-4">
          <h3 className={HEADING_CLASS}>Fork features</h3>
          <div className="grid grid-cols-3 gap-2">
            {LAUNCH_TILES.filter((tile) => isForkFeatureEnabled(tile.flag)).map((tile) => (
              <Button
                key={tile.surface}
                variant="outline"
                size="sm"
                data-testid={`fork-home-launch-${tile.surface}`}
                onClick={() => openForkSurface(tile.surface)}
                className="justify-start text-xs h-8"
              >
                {t(tile.labelKey)}
              </Button>
            ))}
          </div>
        </section>
        <section data-testid="fork-home-daily" className="mb-4">
          <h3 className={HEADING_CLASS}>Daily note</h3>
          <button type="button" onClick={openOrCreateDaily} className={ROW_CLASS}>
            {existingDaily ? todayIso : "Create today's note"}
          </button>
        </section>
        <TaskSection tasks={tasks} onOpenTask={openTask} />
        <EntrySection testId="fork-home-otd" title="On this day" rows={onThisDayRows} onOpen={openEntry} />
        <EntrySection testId="fork-home-stale" title="Dusty notes" rows={staleRows} onOpen={openEntry} />
      </ScrollArea>
    </ForkDialog>
  )
}
