import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { VaultEntry } from '../../types'
import { resetVaultContentCache } from '../vaultContent'
import { KanbanDialog } from './KanbanDialog'

function entry(title: string, status: string | null): VaultEntry {
  return {
    path: `/v/${title}.md`, filename: `${title}.md`, title, status, isA: 'Task', archived: false, modifiedAt: 1,
  } as VaultEntry
}

const NOTES = new Map([
  ['/v/Alpha.md', '---\nstatus: Backlog\n---\n\nAlpha body\n'],
  ['/v/Beta.md', '---\nstatus: Active\n---\n\nBeta body\n'],
])

function renderBoard(overrides?: Partial<Parameters<typeof KanbanDialog>[0]>): { saveContent: ReturnType<typeof vi.fn> } {
  const saveContent = vi.fn(() => Promise.resolve())
  render(
    <KanbanDialog
      entries={[entry('Alpha', 'Backlog'), entry('Beta', 'Active'), entry('Gamma', null)]}
      onOpenNote={vi.fn()}
      onClose={vi.fn()}
      fetchContent={(path) => Promise.resolve(NOTES.get(path) ?? '')}
      saveContent={saveContent}
      {...overrides}
    />,
  )
  return { saveContent }
}

describe('KanbanDialog', () => {
  beforeEach(() => {
    resetVaultContentCache()
  })

  it('renders cards inside their status columns with edge arrows disabled', () => {
    renderBoard()

    expect(within(screen.getByTestId('fork-kanban-col-Backlog')).getByTestId('fork-kanban-card-Alpha')).toBeInTheDocument()
    expect(within(screen.getByTestId('fork-kanban-col-Active')).getByTestId('fork-kanban-card-Beta')).toBeInTheDocument()
    expect(within(screen.getByTestId('fork-kanban-col-No status')).getByTestId('fork-kanban-card-Gamma')).toBeInTheDocument()
    expect(screen.getByTestId('fork-kanban-left-Alpha')).toBeDisabled()
    expect(screen.getByTestId('fork-kanban-right-Gamma')).toBeDisabled()
  })

  it('moves a card right by saving patched frontmatter through the seam', async () => {
    const { saveContent } = renderBoard()

    fireEvent.click(screen.getByTestId('fork-kanban-right-Alpha'))

    await waitFor(() => { expect(saveContent).toHaveBeenCalledTimes(1) })
    expect(saveContent).toHaveBeenCalledWith('/v/Alpha.md', '---\nstatus: Active\n---\n\nAlpha body\n')
    await waitFor(() => {
      expect(within(screen.getByTestId('fork-kanban-col-Active')).getByTestId('fork-kanban-card-Alpha')).toBeInTheDocument()
    })
  })

  it('moves a card into the no-status column by removing the status line', async () => {
    const { saveContent } = renderBoard()

    fireEvent.click(screen.getByTestId('fork-kanban-right-Beta'))

    await waitFor(() => { expect(saveContent).toHaveBeenCalledTimes(1) })
    expect(saveContent).toHaveBeenCalledWith('/v/Beta.md', '---\n---\n\nBeta body\n')
    await waitFor(() => {
      expect(within(screen.getByTestId('fork-kanban-col-No status')).getByTestId('fork-kanban-card-Beta')).toBeInTheDocument()
    })
  })

  it('opens the note and closes the dialog when a card is clicked', () => {
    const onOpenNote = vi.fn()
    const onClose = vi.fn()
    renderBoard({ onOpenNote, onClose })

    fireEvent.click(screen.getByText('Alpha'))

    expect(onOpenNote).toHaveBeenCalledWith(expect.objectContaining({ path: '/v/Alpha.md' }))
    expect(onClose).toHaveBeenCalled()
  })
})
