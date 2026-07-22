import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { VaultEntry } from '../../types'
import { resetVaultContentCache, type SaveNoteContent } from '../vaultContent'
import { FindReplaceDialog } from './FindReplaceDialog'

function entry(title: string, modifiedAt = 1): VaultEntry {
  return { path: `/v/${title}.md`, filename: `${title}.md`, title, archived: false, modifiedAt } as VaultEntry
}

function recordingSaver(): { saved: [string, string][]; saveContent: SaveNoteContent } {
  const saved: [string, string][] = []
  return {
    saved,
    saveContent: (path, content) => {
      saved.push([path, content])
      return Promise.resolve()
    },
  }
}

function renderDialog(
  entries: VaultEntry[],
  notes: Map<string, string>,
  saveContent: SaveNoteContent = () => Promise.resolve(),
): void {
  render(
    <FindReplaceDialog
      entries={entries}
      onClose={vi.fn()}
      fetchContent={(path) => {
        const content = notes.get(path)
        return content === undefined ? Promise.reject(new Error(`missing ${path}`)) : Promise.resolve(content)
      }}
      saveContent={saveContent}
      debounceMs={0}
    />,
  )
}

function searchFor(query: string): void {
  fireEvent.change(screen.getByTestId('fork-fr-search'), { target: { value: query } })
}

describe('FindReplaceDialog', () => {
  beforeEach(() => {
    resetVaultContentCache()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('lists matches from multiple notes, grouped by note title', async () => {
    const notes = new Map([
      ['/v/Alpha.md', 'foo bar\nnothing here\nsecond foo\n'],
      ['/v/Beta.md', 'plain line\n  foo again\n'],
    ])
    renderDialog([entry('Alpha'), entry('Beta')], notes)

    searchFor('foo')

    await waitFor(() => { expect(screen.getByTestId('fork-fr-results')).toBeInTheDocument() })
    expect(screen.getByText('Alpha')).toBeInTheDocument()
    expect(screen.getByText('Beta')).toBeInTheDocument()
    expect(screen.getByText('foo bar')).toBeInTheDocument()
    expect(screen.getByText('second foo')).toBeInTheDocument()
    expect(screen.getByText('foo again')).toBeInTheDocument()
    expect(screen.queryByText('nothing here')).not.toBeInTheDocument()
  })

  it('shows the invalid-regex message and no results for a broken regex', async () => {
    renderDialog([entry('Alpha')], new Map([['/v/Alpha.md', 'foo (bar\n']]))

    fireEvent.click(screen.getByTestId('fork-fr-regex'))
    searchFor('(')

    await waitFor(() => { expect(screen.getByTestId('fork-fr-invalid')).toBeInTheDocument() })
    expect(screen.queryByTestId('fork-fr-results')).not.toBeInTheDocument()
  })

  it('replaces all matches across notes and reports the replaced count', async () => {
    const notes = new Map([
      ['/v/Alpha.md', 'foo bar\n'],
      ['/v/Beta.md', 'x foo\nfoo y\n'],
    ])
    const { saved, saveContent } = recordingSaver()
    renderDialog([entry('Alpha'), entry('Beta')], notes, saveContent)

    searchFor('foo')
    await waitFor(() => { expect(screen.getByTestId('fork-fr-results')).toBeInTheDocument() })

    fireEvent.change(screen.getByTestId('fork-fr-replace'), { target: { value: 'baz' } })
    fireEvent.click(screen.getByTestId('fork-fr-replace-all'))

    await waitFor(() => { expect(screen.getByTestId('fork-fr-replaced')).toBeInTheDocument() })
    expect(saved).toEqual([
      ['/v/Alpha.md', 'baz bar\n'],
      ['/v/Beta.md', 'x baz\nbaz y\n'],
    ])
    expect(screen.queryByText('foo bar')).not.toBeInTheDocument()
  })

  it('skips a note whose fetch fails and never writes it', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const notes = new Map([['/v/Good.md', 'foo here\n']])
    const { saved, saveContent } = recordingSaver()
    renderDialog([entry('Good'), entry('Bad')], notes, saveContent)

    searchFor('foo')
    await waitFor(() => { expect(screen.getByTestId('fork-fr-results')).toBeInTheDocument() })
    expect(screen.getByText('foo here')).toBeInTheDocument()
    expect(screen.queryByText('Bad')).not.toBeInTheDocument()

    fireEvent.click(screen.getByTestId('fork-fr-replace-all'))

    await waitFor(() => { expect(screen.getByTestId('fork-fr-replaced')).toBeInTheDocument() })
    expect(saved.map(([path]) => path)).toEqual(['/v/Good.md'])
  })

  it('continues replacing other notes when one save fails', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const notes = new Map([
      ['/v/Alpha.md', 'foo one\n'],
      ['/v/Beta.md', 'foo two\n'],
    ])
    const saved: [string, string][] = []
    const saveContent: SaveNoteContent = (path, content) => {
      if (path === '/v/Alpha.md') return Promise.reject(new Error('disk full'))
      saved.push([path, content])
      return Promise.resolve()
    }
    renderDialog([entry('Alpha'), entry('Beta')], notes, saveContent)

    searchFor('foo')
    await waitFor(() => { expect(screen.getByTestId('fork-fr-results')).toBeInTheDocument() })

    fireEvent.change(screen.getByTestId('fork-fr-replace'), { target: { value: 'baz' } })
    fireEvent.click(screen.getByTestId('fork-fr-replace-all'))

    await waitFor(() => { expect(screen.getByTestId('fork-fr-replaced')).toBeInTheDocument() })
    expect(saved).toEqual([['/v/Beta.md', 'baz two\n']])
    expect(errorSpy).toHaveBeenCalled()
    // The failed note keeps its matches; the replaced one is gone.
    expect(screen.getByText('foo one')).toBeInTheDocument()
    expect(screen.queryByText('foo two')).not.toBeInTheDocument()
  })
})
