import { render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { VaultEntry } from '../../types'
import { resetVaultContentCache } from '../vaultContent'
import { HabitsDialog } from './HabitsDialog'

function entry(title: string, archived = false): VaultEntry {
  return { path: `/v/${title}.md`, filename: `${title}.md`, title, archived, modifiedAt: 1 } as VaultEntry
}

const TODAY = '2026-07-21'
const CONTENTS = new Map([
  ['/v/2026-07-20.md', 'sport:: yes\nlecture:: 0'],
  ['/v/2026-07-21.md', 'sport:: no\nlecture:: 25 pages'],
  ['/v/2026-07-19.md', 'yoga:: yes'],
  ['/v/Cooking.md', 'cookinghabit:: yes'],
])
const fetchContent = (path: string) => Promise.resolve(CONTENTS.get(path) ?? '')

beforeEach(() => {
  resetVaultContentCache()
})

describe('HabitsDialog', () => {
  it('renders habits from daily notes only, marking done cells', async () => {
    const entries = [entry('2026-07-20'), entry('2026-07-21'), entry('2026-07-19', true), entry('Cooking')]
    render(<HabitsDialog entries={entries} onClose={vi.fn()} fetchContent={fetchContent} today={TODAY} />)

    await waitFor(() => { expect(screen.getByText('sport')).toBeInTheDocument() })
    expect(screen.getByText('lecture')).toBeInTheDocument()
    // Archived dailies and non-daily notes are filtered out before loading.
    expect(screen.queryByText('yoga')).not.toBeInTheDocument()
    expect(screen.queryByText('cookinghabit')).not.toBeInTheDocument()

    expect(screen.getByTestId('fork-habits-cell-sport-2026-07-20')).toHaveClass('bg-green-500/60')
    expect(screen.getByTestId('fork-habits-cell-lecture-2026-07-21')).toHaveClass('bg-green-500/60')
    expect(screen.getByTestId('fork-habits-cell-sport-2026-07-21')).not.toHaveClass('bg-green-500/60')
    expect(screen.getByTestId('fork-habits-cell-lecture-2026-07-20')).not.toHaveClass('bg-green-500/60')
  })

  it('shows the empty state when no habit lines exist', async () => {
    render(
      <HabitsDialog
        entries={[entry('2026-07-21')]}
        onClose={vi.fn()}
        fetchContent={() => Promise.resolve('just some prose')}
        today={TODAY}
      />,
    )

    await waitFor(() => { expect(screen.getByTestId('fork-habits-empty')).toBeInTheDocument() })
  })
})
