import { useSyncExternalStore } from 'react'
import type { AppLocale } from '../lib/i18n'
import type { VaultEntry } from '../types'
import { GraphDialog } from './graph/GraphDialog'
import { TasksDialog } from './tasks/TasksDialog'
import { SimilarDialog } from './similarity/SimilarDialog'
import { AuditDialog } from './similarity/AuditDialog'
import { OnThisDayDialog } from './resurface/OnThisDayDialog'
import { FlashcardsDialog } from './flashcards/FlashcardsDialog'
import { FindReplaceDialog } from './findReplace/FindReplaceDialog'
import { CalendarDialog } from './calendar/CalendarDialog'
import { AgentLintDialog } from './agentLint/AgentLintDialog'
import { DigestDialog } from './digest/DigestDialog'
import { ContextPacksDialog } from './contextPacks/ContextPacksDialog'
import { AppendDialog } from './append/AppendDialog'
import { HabitsDialog } from './habits/HabitsDialog'
import { KanbanDialog } from './kanban/KanbanDialog'
import { TableDialog } from './table/TableDialog'
import { closeForkSurface, forkSurfaceStore } from './surfaces'

/**
 * Host for every fork-owned dialog. Mounted once from the App anchor; palette
 * commands open surfaces through `openForkSurface`.
 */
export interface ForkSurfacesProps {
  entries: readonly VaultEntry[]
  activePath: string | null
  locale?: AppLocale
  onOpenNote: (entry: VaultEntry) => void
  onCreateNoteWithTitle: (title: string, type: string) => void
}

export function ForkSurfaces({ entries, activePath, locale, onOpenNote, onCreateNoteWithTitle }: ForkSurfacesProps): React.JSX.Element | null {
  const surface = useSyncExternalStore(
    forkSurfaceStore.subscribe,
    forkSurfaceStore.getSnapshot,
    forkSurfaceStore.getSnapshot,
  )

  switch (surface) {
    case 'graph':
      return <GraphDialog entries={entries} activePath={activePath} locale={locale} onOpenNote={onOpenNote} onClose={closeForkSurface} />
    case 'tasks':
      return <TasksDialog entries={entries} locale={locale} onOpenNote={onOpenNote} onClose={closeForkSurface} />
    case 'similar':
      return <SimilarDialog entries={entries} activePath={activePath} locale={locale} onOpenNote={onOpenNote} onClose={closeForkSurface} />
    case 'audit':
      return <AuditDialog entries={entries} locale={locale} onOpenNote={onOpenNote} onClose={closeForkSurface} />
    case 'onThisDay':
      return <OnThisDayDialog entries={entries} locale={locale} onOpenNote={onOpenNote} onClose={closeForkSurface} />
    case 'flashcards':
      return <FlashcardsDialog entries={entries} locale={locale} onClose={closeForkSurface} />
    case 'findReplace':
      return <FindReplaceDialog entries={entries} locale={locale} onClose={closeForkSurface} />
    case 'calendar':
      return <CalendarDialog entries={entries} locale={locale} onOpenNote={onOpenNote} onClose={closeForkSurface} />
    case 'agentLint':
      return <AgentLintDialog entries={entries} locale={locale} onOpenNote={onOpenNote} onClose={closeForkSurface} />
    case 'digest':
      return <DigestDialog entries={entries} locale={locale} onClose={closeForkSurface} />
    case 'contextPacks':
      return <ContextPacksDialog entries={entries} activePath={activePath} locale={locale} onClose={closeForkSurface} />
    case 'append':
      return <AppendDialog entries={entries} locale={locale} onCreateNoteWithTitle={onCreateNoteWithTitle} onClose={closeForkSurface} />
    case 'habits':
      return <HabitsDialog entries={entries} locale={locale} onClose={closeForkSurface} />
    case 'kanban':
      return <KanbanDialog entries={entries} locale={locale} onOpenNote={onOpenNote} onClose={closeForkSurface} />
    case 'table':
      return <TableDialog entries={entries} locale={locale} onOpenNote={onOpenNote} onClose={closeForkSurface} />
    default:
      return null
  }
}
