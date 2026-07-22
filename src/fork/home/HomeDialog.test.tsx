import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { VaultEntry } from '../../types'
import { resetVaultContentCache } from '../vaultContent'
import { HomeDialog } from './HomeDialog'

const TODAY = new Date(2026, 6, 21)

function entry(title: string, overrides: Partial<VaultEntry> = {}): VaultEntry {
  return {
    path: `/v/${title}.md`,
    filename: `${title}.md`,
    title,
    archived: false,
    createdAt: null,
    modifiedAt: TODAY.getTime(),
    ...overrides,
  } as VaultEntry
}

const noContent = (): Promise<string> => Promise.resolve('')

function renderHome(entries: VaultEntry[], fetchContent = noContent) {
  const callbacks = { onOpenNote: vi.fn(), onCreateNoteWithTitle: vi.fn(), onClose: vi.fn() }
  render(
    <HomeDialog
      entries={entries}
      onOpenNote={callbacks.onOpenNote}
      onCreateNoteWithTitle={callbacks.onCreateNoteWithTitle}
      onClose={callbacks.onClose}
      fetchContent={fetchContent}
      today={TODAY}
    />,
  )
  return callbacks
}

/** Lets the async vault scan land inside act (macrotask outlives its microtask chain). */
async function flushScan(): Promise<void> {
  await act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)) })
}

describe('HomeDialog', () => {
  beforeEach(() => {
    resetVaultContentCache()
  })

  it('creates the daily note when none exists for today', async () => {
    const callbacks = renderHome([entry('Elsewhere')])
    await flushScan()

    fireEvent.click(within(screen.getByTestId('fork-home-daily')).getByText("Create today's note"))

    expect(callbacks.onCreateNoteWithTitle).toHaveBeenCalledWith('2026-07-21', 'Daily')
    expect(callbacks.onClose).toHaveBeenCalled()
  })

  it('opens the existing daily note', async () => {
    const daily = entry('2026-07-21')
    const callbacks = renderHome([daily])
    await flushScan()

    fireEvent.click(within(screen.getByTestId('fork-home-daily')).getByText('2026-07-21'))

    expect(callbacks.onOpenNote).toHaveBeenCalledWith(daily)
    expect(callbacks.onClose).toHaveBeenCalled()
    expect(callbacks.onCreateNoteWithTitle).not.toHaveBeenCalled()
  })

  it('lists an overdue task from the scan and opens its source note', async () => {
    const callbacks = renderHome(
      [entry('Plan')],
      () => Promise.resolve('- [ ] Pay rent due:2026-07-01\n- [x] Done thing\n'),
    )

    const tasks = await screen.findByTestId('fork-home-tasks')
    fireEvent.click(within(tasks).getByText('Pay rent'))

    expect(callbacks.onOpenNote).toHaveBeenCalledWith(expect.objectContaining({ path: '/v/Plan.md' }))
    expect(callbacks.onClose).toHaveBeenCalled()
  })

  it('shows a note created on this day in an earlier year and opens it', async () => {
    const memory = entry('Memory', { createdAt: new Date(2024, 6, 21).getTime() })
    const callbacks = renderHome([memory])
    await flushScan()

    fireEvent.click(within(screen.getByTestId('fork-home-otd')).getByText('Memory'))

    expect(callbacks.onOpenNote).toHaveBeenCalledWith(memory)
    expect(callbacks.onClose).toHaveBeenCalled()
  })

  it('shows a note untouched for more than 180 days and opens it', async () => {
    const dusty = entry('Old idea', { modifiedAt: new Date(2025, 6, 21).getTime() })
    const callbacks = renderHome([dusty])
    await flushScan()

    fireEvent.click(within(screen.getByTestId('fork-home-stale')).getByText('Old idea'))

    expect(callbacks.onOpenNote).toHaveBeenCalledWith(dusty)
    expect(callbacks.onClose).toHaveBeenCalled()
  })

  it('renders only the daily shortcut when every widget is empty', async () => {
    renderHome([entry('Fresh')], () => Promise.resolve('no tasks here'))
    await flushScan()

    expect(screen.getByTestId('fork-home-daily')).toBeInTheDocument()
    expect(screen.queryByTestId('fork-home-tasks')).toBeNull()
    expect(screen.queryByTestId('fork-home-otd')).toBeNull()
    expect(screen.queryByTestId('fork-home-stale')).toBeNull()
  })
})
