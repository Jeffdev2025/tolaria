import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { VaultEntry } from '../../types'
import { TableDialog } from './TableDialog'

function entry(overrides: Partial<VaultEntry> & { title: string }): VaultEntry {
  return {
    path: `/v/${overrides.title}.md`,
    filename: `${overrides.title}.md`,
    archived: false,
    isA: null,
    status: null,
    createdAt: null,
    modifiedAt: null,
    wordCount: 0,
    ...overrides,
  } as VaultEntry
}

function rowTitles(): string[] {
  return screen.getAllByTestId(/^fork-table-row-/)
    .map((row) => row.getAttribute('data-testid')?.replace('fork-table-row-', '') ?? '')
}

const ENTRIES = [
  entry({ title: 'Old', isA: 'Project', modifiedAt: new Date(2026, 0, 1).getTime() }),
  entry({ title: 'New', status: 'active', modifiedAt: new Date(2026, 6, 1).getTime() }),
  entry({ title: 'Mid', modifiedAt: new Date(2026, 3, 1).getTime() }),
]

describe('TableDialog', () => {
  it('sorts by modified date, newest first, by default', () => {
    render(<TableDialog entries={ENTRIES} onOpenNote={vi.fn()} onClose={vi.fn()} />)

    expect(rowTitles()).toEqual(['New', 'Mid', 'Old'])
  })

  it('re-sorts when a header is clicked and toggles on the second click', () => {
    render(<TableDialog entries={ENTRIES} onOpenNote={vi.fn()} onClose={vi.fn()} />)

    fireEvent.click(screen.getByTestId('fork-table-sort-title'))
    expect(rowTitles()).toEqual(['Mid', 'New', 'Old'])

    fireEvent.click(screen.getByTestId('fork-table-sort-title'))
    expect(rowTitles()).toEqual(['Old', 'New', 'Mid'])
  })

  it('narrows rows by title, type, or status substring, case-insensitively', () => {
    render(<TableDialog entries={ENTRIES} onOpenNote={vi.fn()} onClose={vi.fn()} />)

    fireEvent.change(screen.getByTestId('fork-table-filter'), { target: { value: 'project' } })
    expect(rowTitles()).toEqual(['Old'])

    fireEvent.change(screen.getByTestId('fork-table-filter'), { target: { value: 'ACTIVE' } })
    expect(rowTitles()).toEqual(['New'])
    expect(screen.getByTestId('fork-table-count')).toHaveTextContent('1/1')
  })

  it('opens the note and closes the dialog when a row is clicked', () => {
    const onOpenNote = vi.fn()
    const onClose = vi.fn()
    render(<TableDialog entries={ENTRIES} onOpenNote={onOpenNote} onClose={onClose} />)

    fireEvent.click(screen.getByTestId('fork-table-row-Mid'))
    expect(onOpenNote).toHaveBeenCalledWith(ENTRIES[2])
    expect(onClose).toHaveBeenCalled()
  })

  it('caps rendered rows at 500 and reports shown/total', () => {
    const many = Array.from({ length: 501 }, (_, index) => entry({ title: `Note${index}` }))
    render(<TableDialog entries={many} onOpenNote={vi.fn()} onClose={vi.fn()} />)

    expect(rowTitles()).toHaveLength(500)
    expect(screen.getByTestId('fork-table-count')).toHaveTextContent('500/501')
  })
})
