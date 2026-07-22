import { useMemo } from 'react'
import type { VaultEntry } from '../types'
import type { ForkCommandInput } from './useForkCommands'

type ForkNoteBridge = Pick<ForkCommandInput, 'onCreateNoteWithTitle' | 'onOpenNote'>

interface ForkNoteHost {
  handleCreateNote: (title: string, type: string) => Promise<boolean>
  handleSelectNote: (entry: VaultEntry) => Promise<unknown>
}

/**
 * Adapts the host's async note actions to the fork's fire-and-forget command API.
 *
 * The host already surfaces its own failures through toasts, so rejections are
 * logged rather than re-thrown: an unhandled rejection inside a palette command
 * would otherwise surface as a crash report.
 */
export function useForkNoteBridge(host: ForkNoteHost): ForkNoteBridge {
  const { handleCreateNote, handleSelectNote } = host

  return useMemo(() => ({
    onCreateNoteWithTitle: (title, type) => {
      handleCreateNote(title, type).catch((error: unknown) => {
        console.error('[fork] failed to create note', title, error)
      })
    },
    onOpenNote: (entry) => {
      handleSelectNote(entry).catch((error: unknown) => {
        console.error('[fork] failed to open note', entry.path, error)
      })
    },
  }), [handleCreateNote, handleSelectNote])
}
