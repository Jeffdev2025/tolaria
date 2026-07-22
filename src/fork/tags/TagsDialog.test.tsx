import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { VaultEntry } from '../../types'
import { resetVaultContentCache, type SaveNoteContent } from '../vaultContent'
import { TagsDialog } from './TagsDialog'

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
    <TagsDialog
      entries={entries}
      onClose={vi.fn()}
      fetchContent={(path) => {
        const content = notes.get(path)
        return content === undefined ? Promise.reject(new Error(`missing ${path}`)) : Promise.resolve(content)
      }}
      saveContent={saveContent}
    />,
  )
}

describe('TagsDialog', () => {
  beforeEach(() => {
    resetVaultContentCache()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('renders the tag tree with counts, synthesized parents, and depth indentation', async () => {
    const notes = new Map([
      ['/v/A.md', '#work/projects note\n#home\n'],
      ['/v/B.md', 'more #work/projects\n'],
    ])
    renderDialog([entry('A'), entry('B')], notes)

    const home = await screen.findByTestId('fork-tags-row-home')
    expect(home).toHaveTextContent('#home')
    expect(home).toHaveTextContent('1')
    expect(screen.getByTestId('fork-tags-row-work')).toHaveTextContent('0')
    const child = screen.getByTestId('fork-tags-row-work/projects')
    expect(child).toHaveTextContent('#work/projects')
    expect(child).toHaveTextContent('2')
    expect(child).toHaveStyle({ paddingLeft: '16px' })
  })

  it('renames a tag across every affected note through the save seam', async () => {
    const notes = new Map([
      ['/v/A.md', '#todo first\n'],
      ['/v/B.md', 'second #TODO\n'],
      ['/v/C.md', 'untouched #other\n'],
    ])
    const { saved, saveContent } = recordingSaver()
    renderDialog([entry('A'), entry('B'), entry('C')], notes, saveContent)

    fireEvent.click(await screen.findByTestId('fork-tags-rename-todo'))
    const input = screen.getByTestId('fork-tags-rename-input')
    expect(input).toHaveValue('todo')
    fireEvent.change(input, { target: { value: 'done' } })
    fireEvent.click(screen.getByTestId('fork-tags-rename-confirm'))

    await waitFor(() => { expect(saved).toHaveLength(2) })
    expect([...saved].sort((a, b) => a[0].localeCompare(b[0]))).toEqual([
      ['/v/A.md', '#done first\n'],
      ['/v/B.md', 'second #done\n'],
    ])
  })

  it('shows the empty state when no note contains a tag', async () => {
    renderDialog([entry('A')], new Map([['/v/A.md', 'plain text, no tags\n']]))

    expect(await screen.findByTestId('fork-tags-empty')).toBeInTheDocument()
  })
})
