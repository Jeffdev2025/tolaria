import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { VaultEntry } from '../../types'
import { OnThisDayDialog } from './OnThisDayDialog'

const TODAY = new Date(2026, 6, 21)

function entry(overrides: Partial<VaultEntry> & { title: string }): VaultEntry {
  return {
    path: `/v/${overrides.title}.md`,
    filename: `${overrides.title}.md`,
    archived: false,
    createdAt: null,
    modifiedAt: TODAY.getTime(),
    ...overrides,
  } as VaultEntry
}

describe('OnThisDayDialog', () => {
  it('lists a note created two years ago today and opens it on click', () => {
    const onOpenNote = vi.fn()
    const onClose = vi.fn()
    const retro = entry({ title: 'Retro', createdAt: new Date(2024, 6, 21).getTime() })
    render(<OnThisDayDialog entries={[retro]} onOpenNote={onOpenNote} onClose={onClose} today={TODAY} />)

    const groups = screen.getByTestId('fork-otd-groups')
    fireEvent.click(within(groups).getByText('Retro'))
    expect(onOpenNote).toHaveBeenCalledWith(retro)
    expect(onClose).toHaveBeenCalled()
  })

  it('ignores notes created this year', () => {
    const fresh = entry({ title: 'Fresh', createdAt: new Date(2026, 6, 21).getTime() })
    render(<OnThisDayDialog entries={[fresh]} onOpenNote={vi.fn()} onClose={vi.fn()} today={TODAY} />)

    expect(screen.queryByText('Fresh')).not.toBeInTheDocument()
    expect(screen.queryByTestId('fork-otd-groups')).not.toBeInTheDocument()
  })

  it('lists notes untouched for more than 180 days in the stale section', () => {
    const dusty = entry({ title: 'Dusty', modifiedAt: new Date(2025, 0, 1).getTime() })
    render(<OnThisDayDialog entries={[dusty]} onOpenNote={vi.fn()} onClose={vi.fn()} today={TODAY} />)

    expect(within(screen.getByTestId('fork-otd-stale')).getByText('Dusty')).toBeInTheDocument()
  })

  it('shows the empty state when nothing matches', () => {
    const fresh = entry({ title: 'Fresh' })
    render(<OnThisDayDialog entries={[fresh]} onOpenNote={vi.fn()} onClose={vi.fn()} today={TODAY} />)

    expect(screen.getByTestId('fork-otd-empty')).toBeInTheDocument()
    expect(screen.queryByTestId('fork-otd-stale')).not.toBeInTheDocument()
  })
})
