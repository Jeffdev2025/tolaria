import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { VaultEntry } from '../../types'
import type { SaveNoteContent } from '../vaultContent'
import { AppendDialog } from './AppendDialog'

function entry(title: string): VaultEntry {
  return { path: `/v/${title}.md`, filename: `${title}.md`, title, archived: false, modifiedAt: 1 } as VaultEntry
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

interface RenderOptions {
  entries?: VaultEntry[]
  notes?: Map<string, string>
  saveContent?: SaveNoteContent
  onCreateNoteWithTitle?: (title: string, type: string) => void
  onClose?: () => void
}

function renderDialog({
  entries = [entry('Stream')],
  notes = new Map(),
  saveContent = () => Promise.resolve(),
  onCreateNoteWithTitle = vi.fn(),
  onClose = vi.fn(),
}: RenderOptions): void {
  render(
    <AppendDialog
      entries={entries}
      onClose={onClose}
      onCreateNoteWithTitle={onCreateNoteWithTitle}
      fetchContent={(path) => Promise.resolve(notes.get(path) ?? '')}
      saveContent={saveContent}
      now={() => new Date(2026, 6, 21, 14, 30)}
    />,
  )
}

function typeAndSubmit(text: string, submit: () => void): void {
  fireEvent.change(screen.getByTestId('fork-append-input'), { target: { value: text } })
  submit()
}

describe('AppendDialog', () => {
  it('appends a timestamped bullet to the Stream note and clears the input', async () => {
    const { saved, saveContent } = recordingSaver()
    const notes = new Map([['/v/Stream.md', '- 2026-07-20 09:00 old\n']])
    renderDialog({ notes, saveContent })

    await waitFor(() => { expect(screen.getByTestId('fork-append-row-1')).toBeInTheDocument() })
    typeAndSubmit('new idea', () => fireEvent.click(screen.getByTestId('fork-append-submit')))

    await waitFor(() => {
      expect(saved).toEqual([['/v/Stream.md', '- 2026-07-20 09:00 old\n- 2026-07-21 14:30 new idea\n']])
    })
    expect(screen.getByTestId('fork-append-input')).toHaveValue('')
    expect(screen.getByTestId('fork-append-row-2')).toHaveTextContent('2026-07-21 14:30 new idea')
  })

  it('submits on Enter in the capture input', async () => {
    const { saved, saveContent } = recordingSaver()
    renderDialog({ notes: new Map([['/v/Stream.md', '']]), saveContent })

    await waitFor(() => { expect(screen.getByTestId('fork-append-empty')).toBeInTheDocument() })
    typeAndSubmit('quick note', () => fireEvent.keyDown(screen.getByTestId('fork-append-input'), { key: 'Enter' }))

    await waitFor(() => {
      expect(saved).toEqual([['/v/Stream.md', '- 2026-07-21 14:30 quick note\n']])
    })
  })

  it('lists stream lines and rewrites the note without a deleted line', async () => {
    const { saved, saveContent } = recordingSaver()
    const notes = new Map([['/v/Stream.md', '- a\n- b\n- c\n']])
    renderDialog({ notes, saveContent })

    await waitFor(() => { expect(screen.getByTestId('fork-append-row-3')).toBeInTheDocument() })
    fireEvent.click(screen.getByTestId('fork-append-delete-2'))

    await waitFor(() => {
      expect(saved).toEqual([['/v/Stream.md', '- a\n- c\n']])
    })
    expect(screen.queryByText('b')).not.toBeInTheDocument()
    expect(screen.getByTestId('fork-append-row-2')).toHaveTextContent('c')
  })

  it('creates the missing Stream note and closes instead of appending', async () => {
    const onCreateNoteWithTitle = vi.fn()
    const onClose = vi.fn()
    const { saved, saveContent } = recordingSaver()
    renderDialog({ entries: [entry('Plan')], saveContent, onCreateNoteWithTitle, onClose })

    await waitFor(() => { expect(screen.getByTestId('fork-append-empty')).toBeInTheDocument() })
    typeAndSubmit('first thought', () => fireEvent.click(screen.getByTestId('fork-append-submit')))

    await waitFor(() => { expect(onCreateNoteWithTitle).toHaveBeenCalledWith('Stream', 'Note') })
    expect(onClose).toHaveBeenCalled()
    expect(saved).toEqual([])
  })
})
