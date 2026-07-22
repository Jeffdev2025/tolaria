import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { VaultEntry } from '../../types'
import { GraphDialog } from './GraphDialog'

function entry(title: string, relationships: Record<string, string[]> = {}): VaultEntry {
  return { path: `/v/${title}.md`, filename: `${title}.md`, title, isA: null, archived: false, relationships } as VaultEntry
}

describe('GraphDialog', () => {
  it('renders the canvas and the vault stats', () => {
    render(
      <GraphDialog
        entries={[entry('Alpha', { related_to: ['Beta'] }), entry('Beta')]}
        onOpenNote={vi.fn()}
        onClose={vi.fn()}
      />,
    )

    expect(screen.getByTestId('fork-graph-canvas')).toBeInTheDocument()
    expect(screen.getByText('2 notes · 1 links')).toBeInTheDocument()
  })

  it('filters nodes by title', async () => {
    render(
      <GraphDialog
        entries={[entry('Alpha', { related_to: ['Beta'] }), entry('Beta')]}
        onOpenNote={vi.fn()}
        onClose={vi.fn()}
      />,
    )

    fireEvent.change(screen.getByTestId('fork-graph-filter'), { target: { value: 'Alpha' } })
    expect(screen.getByText('1 notes · 0 links')).toBeInTheDocument()
  })

  it('focus mode restricts the graph to the active note neighborhood', () => {
    const entries = [
      entry('Alpha', { related_to: ['Beta'] }),
      entry('Beta', { related_to: ['Gamma'] }),
      entry('Gamma', { related_to: ['Delta'] }),
      entry('Delta'),
    ]
    render(<GraphDialog entries={entries} activePath="/v/Alpha.md" onOpenNote={vi.fn()} onClose={vi.fn()} />)
    expect(screen.getByText('4 notes · 3 links')).toBeInTheDocument()

    fireEvent.click(screen.getByTestId('fork-graph-focus'))
    // Depth 2 from Alpha: Alpha, Beta, Gamma — Delta is 3 hops away.
    expect(screen.getByText('3 notes · 2 links')).toBeInTheDocument()
  })

  it('closes through the dialog dismiss control', () => {
    const onClose = vi.fn()
    render(<GraphDialog entries={[entry('Alpha')]} onOpenNote={vi.fn()} onClose={onClose} />)

    fireEvent.keyDown(screen.getByTestId('fork-graph-dialog'), { key: 'Escape' })
    expect(onClose).toHaveBeenCalled()
  })
})
