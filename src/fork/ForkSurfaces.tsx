import { useSyncExternalStore } from 'react'
import type { AppLocale } from '../lib/i18n'
import type { VaultEntry } from '../types'
import { GraphDialog } from './graph/GraphDialog'
import { TasksDialog } from './tasks/TasksDialog'
import { closeForkSurface, forkSurfaceStore } from './surfaces'

/**
 * Host for every fork-owned dialog. Mounted once from the App anchor; palette
 * commands open surfaces through `openForkSurface`.
 */
export interface ForkSurfacesProps {
  entries: readonly VaultEntry[]
  locale?: AppLocale
  onOpenNote: (entry: VaultEntry) => void
}

export function ForkSurfaces({ entries, locale, onOpenNote }: ForkSurfacesProps): React.JSX.Element | null {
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
    default:
      return null
  }
}
