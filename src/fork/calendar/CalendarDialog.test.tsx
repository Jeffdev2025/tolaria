import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { VaultEntry } from '../../types'
import { CalendarDialog } from './CalendarDialog'

const TODAY = new Date(2026, 6, 21)

function entry(overrides: Partial<VaultEntry> & { title: string }): VaultEntry {
  return {
    path: `/v/${overrides.title}.md`,
    filename: `${overrides.title}.md`,
    archived: false,
    createdAt: null,
    ...overrides,
  } as VaultEntry
}

describe('CalendarDialog', () => {
  it('renders a 42-cell month grid for the current month', () => {
    render(<CalendarDialog entries={[]} onOpenNote={vi.fn()} onClose={vi.fn()} today={TODAY} />)

    expect(screen.getByTestId('fork-cal-dialog')).toBeInTheDocument()
    expect(screen.getByTestId('fork-cal-month')).toHaveTextContent('2026-07')
    expect(screen.getAllByTestId(/^fork-cal-day-/)).toHaveLength(42)
  })

  it('shows a note on the day it was created and opens it on click', () => {
    const onOpenNote = vi.fn()
    const onClose = vi.fn()
    const picnic = entry({ title: 'Picnic', createdAt: new Date(2026, 6, 4, 12).getTime() })
    render(<CalendarDialog entries={[picnic]} onOpenNote={onOpenNote} onClose={onClose} today={TODAY} />)

    const cell = screen.getByTestId('fork-cal-day-2026-07-04')
    fireEvent.click(within(cell).getByText('Picnic'))
    expect(onOpenNote).toHaveBeenCalledWith(picnic)
    expect(onClose).toHaveBeenCalled()
  })

  it('collapses more than three notes on one day into a +N overflow marker', () => {
    const day = new Date(2026, 6, 4, 12).getTime()
    const notes = ['A', 'B', 'C', 'D'].map((title) => entry({ title, createdAt: day }))
    render(<CalendarDialog entries={notes} onOpenNote={vi.fn()} onClose={vi.fn()} today={TODAY} />)

    const cell = screen.getByTestId('fork-cal-day-2026-07-04')
    expect(within(cell).getAllByRole('button')).toHaveLength(3)
    expect(within(cell).getByText('+1')).toBeInTheDocument()
  })

  it('navigates prev/next across the year boundary', () => {
    render(<CalendarDialog entries={[]} onOpenNote={vi.fn()} onClose={vi.fn()} today={new Date(2026, 0, 15)} />)

    expect(screen.getByTestId('fork-cal-month')).toHaveTextContent('2026-01')
    fireEvent.click(screen.getByTestId('fork-cal-prev'))
    expect(screen.getByTestId('fork-cal-month')).toHaveTextContent('2025-12')
    fireEvent.click(screen.getByTestId('fork-cal-next'))
    fireEvent.click(screen.getByTestId('fork-cal-next'))
    expect(screen.getByTestId('fork-cal-month')).toHaveTextContent('2026-02')
  })
})
