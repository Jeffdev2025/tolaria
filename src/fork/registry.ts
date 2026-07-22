import type { AppLocale } from '../lib/i18n'
import type { CommandAction } from '../hooks/commands/types'
import { trackEvent } from '../lib/telemetry'
import type { VaultEntry } from '../types'
import { DAILY_NOTE_TYPE, dailyNoteTitle, findDailyNote, shiftDailyNoteTitle } from './dailyNotes'
import { FORK_FEATURE_IDS, isForkFeatureEnabled, toggleForkFeature, type ForkFeatureId } from './flags'
import { createForkTranslator, type ForkTranslationKey } from './locales'
import { forkPinsStore, isPinned, togglePin } from './pins'
import { pickRandomNote } from './resurface/resurface'
import { openForkSurface, type ForkSurfaceId } from './surfaces'

/**
 * The fork's single command registry (fork feature #1).
 *
 * Upstream is touched only by the anchors listed in FORK.md; everything the
 * fork adds to the command palette is declared here.
 */
export interface ForkCommandContext {
  entries: readonly VaultEntry[]
  activeNoteTitle: string | null
  activePath: string | null
  /** Read at execution time, not at build time — the app stays open past midnight. */
  now: () => Date
  locale?: AppLocale
  onCreateNoteWithTitle: (title: string, type: string) => void
  onOpenNote: (entry: VaultEntry) => void
}

const FORK_FEATURE_LABEL_KEYS: Record<ForkFeatureId, ForkTranslationKey> = {
  dailyNotes: 'fork.feature.dailyNotes',
  graphView: 'fork.feature.graphView',
  globalTasks: 'fork.feature.globalTasks',
  similarNotes: 'fork.feature.similarNotes',
  vaultAudit: 'fork.feature.vaultAudit',
  findReplace: 'fork.feature.findReplace',
  resurfacing: 'fork.feature.resurfacing',
  flashcards: 'fork.feature.flashcards',
  pinnedNotes: 'fork.feature.pinnedNotes',
  templateVariables: 'fork.feature.templateVariables',
  calendarView: 'fork.feature.calendarView',
  agentLint: 'fork.feature.agentLint',
  weeklyDigest: 'fork.feature.weeklyDigest',
  habitTracking: 'fork.feature.habitTracking',
  contextPacks: 'fork.feature.contextPacks',
  appendStream: 'fork.feature.appendStream',
  kanbanView: 'fork.feature.kanbanView',
  tableView: 'fork.feature.tableView',
  tagManager: 'fork.feature.tagManager',
  vaultEvals: 'fork.feature.vaultEvals',
  homeDashboard: 'fork.feature.homeDashboard',
}

type Translate = ReturnType<typeof createForkTranslator>

type DailyNoteOrigin = 'today' | 'previous' | 'next'

function openOrCreateDailyNote(context: ForkCommandContext, title: string, origin: DailyNoteOrigin): void {
  const existing = findDailyNote(context.entries, title)
  // Safe metadata only: which command ran and whether the note already existed.
  trackEvent('fork_daily_note', { action: existing ? 'opened' : 'created', origin })
  if (existing) {
    context.onOpenNote(existing)
    return
  }

  context.onCreateNoteWithTitle(title, DAILY_NOTE_TYPE)
}

/** The day the prev/next commands step from: the open daily note, else today. */
function anchorDay(context: ForkCommandContext): string {
  const activeTitle = context.activeNoteTitle
  const isDailyNote = activeTitle !== null && shiftDailyNoteTitle(activeTitle, 0) !== null
  return isDailyNote ? activeTitle : dailyNoteTitle(context.now())
}

function stepDailyNote(context: ForkCommandContext, days: number, origin: DailyNoteOrigin): void {
  const target = shiftDailyNoteTitle(anchorDay(context), days)
  if (target) openOrCreateDailyNote(context, target, origin)
}

function buildDailyNoteCommands(context: ForkCommandContext, t: Translate): CommandAction[] {
  if (!isForkFeatureEnabled('dailyNotes')) return []

  return [
    {
      id: 'fork-daily-today',
      label: t('fork.dailyNotes.today'),
      group: 'Note',
      keywords: ['daily', 'journal', 'today', 'fork'],
      enabled: true,
      execute: () => openOrCreateDailyNote(context, dailyNoteTitle(context.now()), 'today'),
    },
    {
      id: 'fork-daily-previous',
      label: t('fork.dailyNotes.previous'),
      group: 'Note',
      keywords: ['daily', 'journal', 'previous', 'yesterday', 'fork'],
      enabled: true,
      execute: () => stepDailyNote(context, -1, 'previous'),
    },
    {
      id: 'fork-daily-next',
      label: t('fork.dailyNotes.next'),
      group: 'Note',
      keywords: ['daily', 'journal', 'next', 'tomorrow', 'fork'],
      enabled: true,
      execute: () => stepDailyNote(context, 1, 'next'),
    },
  ]
}

interface SurfaceCommandSpec {
  flag: ForkFeatureId
  surface: ForkSurfaceId
  id: string
  labelKey: ForkTranslationKey
  keywords: string[]
  requiresActiveNote?: boolean
}

const SURFACE_COMMANDS: SurfaceCommandSpec[] = [
  { flag: 'graphView', surface: 'graph', id: 'fork-graph-open', labelKey: 'fork.graph.open', keywords: ['graph', 'network', 'links', 'visualize', 'fork'] },
  { flag: 'globalTasks', surface: 'tasks', id: 'fork-tasks-open', labelKey: 'fork.tasks.open', keywords: ['tasks', 'todo', 'checkbox', 'due', 'fork'] },
  { flag: 'similarNotes', surface: 'similar', id: 'fork-similar-open', labelKey: 'fork.similar.open', keywords: ['similar', 'related', 'suggest', 'links', 'fork'], requiresActiveNote: true },
  { flag: 'vaultAudit', surface: 'audit', id: 'fork-audit-open', labelKey: 'fork.audit.open', keywords: ['audit', 'duplicates', 'broken', 'links', 'health', 'fork'] },
  { flag: 'findReplace', surface: 'findReplace', id: 'fork-find-replace-open', labelKey: 'fork.findReplace.open', keywords: ['find', 'replace', 'search', 'regex', 'rename', 'fork'] },
  { flag: 'resurfacing', surface: 'onThisDay', id: 'fork-otd-open', labelKey: 'fork.otd.open', keywords: ['resurface', 'history', 'anniversary', 'past', 'fork'] },
  { flag: 'flashcards', surface: 'flashcards', id: 'fork-cards-open', labelKey: 'fork.cards.open', keywords: ['flashcards', 'review', 'spaced', 'repetition', 'srs', 'fork'] },
  { flag: 'calendarView', surface: 'calendar', id: 'fork-calendar-open', labelKey: 'fork.calendar.open', keywords: ['calendar', 'month', 'dates', 'timeline', 'fork'] },
  { flag: 'agentLint', surface: 'agentLint', id: 'fork-lint-open', labelKey: 'fork.lint.open', keywords: ['agent', 'lint', 'readability', 'llms', 'health', 'fork'] },
  { flag: 'weeklyDigest', surface: 'digest', id: 'fork-digest-open', labelKey: 'fork.digest.open', keywords: ['digest', 'weekly', 'review', 'summary', 'fork'] },
  { flag: 'habitTracking', surface: 'habits', id: 'fork-habits-open', labelKey: 'fork.habits.open', keywords: ['habits', 'tracker', 'heatmap', 'streak', 'fork'] },
  { flag: 'contextPacks', surface: 'contextPacks', id: 'fork-packs-open', labelKey: 'fork.packs.open', keywords: ['context', 'pack', 'bundle', 'prompt', 'export', 'fork'] },
  { flag: 'appendStream', surface: 'append', id: 'fork-append-open', labelKey: 'fork.append.open', keywords: ['append', 'capture', 'stream', 'inbox', 'quick', 'fork'] },
  { flag: 'kanbanView', surface: 'kanban', id: 'fork-kanban-open', labelKey: 'fork.kanban.open', keywords: ['kanban', 'board', 'status', 'columns', 'fork'] },
  { flag: 'tableView', surface: 'table', id: 'fork-table-open', labelKey: 'fork.table.open', keywords: ['table', 'database', 'grid', 'sort', 'fork'] },
  { flag: 'tagManager', surface: 'tags', id: 'fork-tags-open', labelKey: 'fork.tags.open', keywords: ['tags', 'hashtag', 'rename', 'taxonomy', 'fork'] },
  { flag: 'vaultEvals', surface: 'evals', id: 'fork-evals-open', labelKey: 'fork.evals.open', keywords: ['evals', 'benchmark', 'search', 'quality', 'fork'] },
  { flag: 'homeDashboard', surface: 'home', id: 'fork-home-open', labelKey: 'fork.home.open', keywords: ['home', 'dashboard', 'today', 'morning', 'fork'] },
]

function buildSurfaceCommands(context: ForkCommandContext, t: Translate): CommandAction[] {
  return SURFACE_COMMANDS
    .filter((spec) => isForkFeatureEnabled(spec.flag))
    .map((spec): CommandAction => ({
      id: spec.id,
      label: t(spec.labelKey),
      group: 'View',
      keywords: spec.keywords,
      enabled: spec.requiresActiveNote ? context.activeNoteTitle !== null : true,
      execute: () => {
        trackEvent(`fork_${spec.surface}_opened`)
        openForkSurface(spec.surface)
      },
    }))
}

function buildRandomNoteCommand(context: ForkCommandContext, t: Translate): CommandAction[] {
  if (!isForkFeatureEnabled('resurfacing')) return []
  return [{
    id: 'fork-random-note',
    label: t('fork.random.open'),
    group: 'Navigation',
    keywords: ['random', 'shuffle', 'discover', 'fork'],
    enabled: context.entries.length > 0,
    execute: () => {
      const entry = pickRandomNote(context.entries, context.now().getTime())
      if (entry) {
        trackEvent('fork_random_note_opened')
        context.onOpenNote(entry)
      }
    },
  }]
}

function buildPinCommands(context: ForkCommandContext, t: Translate): CommandAction[] {
  if (!isForkFeatureEnabled('pinnedNotes')) return []

  const commands: CommandAction[] = [{
    id: 'fork-pin-toggle',
    label: t(context.activePath !== null && isPinned(context.activePath) ? 'fork.pins.unpin' : 'fork.pins.pin'),
    group: 'Note',
    keywords: ['pin', 'favorite', 'bookmark', 'fork'],
    enabled: context.activePath !== null,
    execute: () => {
      if (context.activePath !== null) togglePin(context.activePath)
    },
  }]

  const entryByPath = new Map(context.entries.map((entry) => [entry.path, entry]))
  for (const path of forkPinsStore.getSnapshot()) {
    const entry = entryByPath.get(path)
    if (!entry) continue
    commands.push({
      id: `fork-pin-open-${path}`,
      label: t('fork.pins.openPinned', { title: entry.title }),
      group: 'Navigation',
      keywords: ['pinned', 'pin', 'open', 'fork'],
      enabled: true,
      execute: () => context.onOpenNote(entry),
    })
  }
  return commands
}

function buildFeatureFlagCommands(t: Translate): CommandAction[] {
  return FORK_FEATURE_IDS.map((id) => {
    const feature = t(Reflect.get(FORK_FEATURE_LABEL_KEYS, id) as ForkTranslationKey)
    return {
      id: `fork-flag-${id}`,
      label: t(isForkFeatureEnabled(id) ? 'fork.flags.disable' : 'fork.flags.enable', { feature }),
      group: 'Settings' as const,
      keywords: ['fork', 'feature', 'flag', 'toggle'],
      enabled: true,
      execute: () => { toggleForkFeature(id) },
    }
  })
}

export function buildForkCommands(context: ForkCommandContext): CommandAction[] {
  const t = createForkTranslator(context.locale)
  return [
    ...buildDailyNoteCommands(context, t),
    ...buildSurfaceCommands(context, t),
    ...buildRandomNoteCommand(context, t),
    ...buildPinCommands(context, t),
    ...buildFeatureFlagCommands(t),
  ]
}
