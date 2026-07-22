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
}

export function ForkSurfaces({ entries, activePath, locale, onOpenNote }: ForkSurfacesProps): React.JSX.Element | null {
  const surface = useSyncExternalStore(
    forkSurfaceStore.subscribe,
    forkSurfaceStore.getSnapshot,
    forkSurfaceStore.getSnapshot,
  )

  switch (surface) {
    case 'graph':
      return <GraphDialog entries={entries} locale={locale} onOpenNote={onOpenNote} onClose={closeForkSurface} />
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
    default:
      return null
  }
}
