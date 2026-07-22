import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { VaultEntry } from '../../types'
import { resetVaultContentCache } from '../vaultContent'
import { TasksDialog } from './TasksDialog'

function entry(title: string, modifiedAt = 1): VaultEntry {
  return { path: `/v/${title}.md`, filename: `${title}.md`, title, archived: false, modifiedAt } as VaultEntry
}

describe('TasksDialog', () => {
  beforeEach(() => {
    resetVaultContentCache()
  })

  it('lists open tasks grouped with their source note and opens it on click', async () => {
    const onOpenNote = vi.fn()
    const onClose = vi.fn()
    const notes = new Map([
      ['/v/Plan.md', '- [ ] Ship the fork due:2020-01-01\n- [x] Done thing\n'],
      ['/v/Journal.md', '- [ ] Write more\n'],
    ])
    render(
      <TasksDialog
        entries={[entry('Plan'), entry('Journal')]}
        onOpenNote={onOpenNote}
        onClose={onClose}
        fetchContent={(path) => Promise.resolve(notes.get(path) ?? '')}
      />,
    )

    await waitFor(() => { expect(screen.getByText('Ship the fork')).toBeInTheDocument() })
    expect(screen.getByText('Overdue')).toBeInTheDocument()
    expect(screen.queryByText('Done thing')).not.toBeInTheDocument()

    fireEvent.click(screen.getByText('Ship the fork'))
    expect(onOpenNote).toHaveBeenCalledWith(expect.objectContaining({ path: '/v/Plan.md' }))
    expect(onClose).toHaveBeenCalled()
  })

  it('shows the empty state when the vault has no open tasks', async () => {
    render(
      <TasksDialog
        entries={[entry('Plan')]}
        onOpenNote={vi.fn()}
        onClose={vi.fn()}
        fetchContent={() => Promise.resolve('- [x] all done\n')}
      />,
    )

    await waitFor(() => { expect(screen.getByTestId('fork-tasks-empty')).toBeInTheDocument() })
  })
})
