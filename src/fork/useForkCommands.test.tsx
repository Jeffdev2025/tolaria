import { act, renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { VaultEntry } from '../types'
import { forkFlagsStore, setForkFeatureEnabled } from './flags'
import { useForkCommands } from './useForkCommands'
import { useForkNoteBridge } from './useForkNoteBridge'

const input = {
  entries: [] as VaultEntry[],
  activeNoteTitle: null,
  locale: 'en' as const,
  onCreateNoteWithTitle: vi.fn(),
  onOpenNote: vi.fn(),
}

describe('useForkCommands', () => {
  beforeEach(() => {
    localStorage.clear()
    forkFlagsStore.replaceSnapshot({})
  })

  it('returns nothing when the host has not wired the fork anchor', () => {
    const { result } = renderHook(() => useForkCommands(undefined))
    expect(result.current).toEqual([])
  })

  it('re-renders when a feature flag changes in another window', () => {
    const { result } = renderHook(() => useForkCommands(input))
    expect(result.current.map((command) => command.id)).toContain('fork-daily-today')

    act(() => { setForkFeatureEnabled('dailyNotes', false) })

    expect(result.current.map((command) => command.id)).not.toContain('fork-daily-today')
  })
})

describe('useForkNoteBridge', () => {
  it('keeps a stable identity while the host actions are stable', () => {
    const host = { handleCreateNote: vi.fn().mockResolvedValue(true), handleSelectNote: vi.fn().mockResolvedValue(undefined) }
    const { result, rerender } = renderHook(() => useForkNoteBridge(host))
    const first = result.current

    rerender()

    expect(result.current).toBe(first)
  })

  it('logs instead of leaving an unhandled rejection when a host action fails', async () => {
    const failure = new Error('disk full')
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    const host = {
      handleCreateNote: vi.fn().mockRejectedValue(failure),
      handleSelectNote: vi.fn().mockRejectedValue(failure),
    }
    const { result } = renderHook(() => useForkNoteBridge(host))

    result.current.onCreateNoteWithTitle('2026-07-21', 'Daily')
    result.current.onOpenNote({ path: '/vault/a.md' } as VaultEntry)
    await vi.waitFor(() => { expect(consoleError).toHaveBeenCalledTimes(2) })

    consoleError.mockRestore()
  })
})
