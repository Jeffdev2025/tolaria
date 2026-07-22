import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { VaultEntry } from '../../types'
import { resetVaultContentCache } from '../vaultContent'
import { contextPacksStore, upsertPack } from './contextPacks'
import { ContextPacksDialog } from './ContextPacksDialog'

function entry(title: string, modifiedAt = 1): VaultEntry {
  return { path: `/v/${title}.md`, filename: `${title}.md`, title, archived: false, modifiedAt } as VaultEntry
}

interface RenderOverrides {
  activePath?: string | null
  copyToClipboard?: (text: string) => Promise<void>
  fetchContent?: (path: string) => Promise<string>
}

function renderDialog(overrides: RenderOverrides = {}): void {
  render(
    <ContextPacksDialog
      entries={[entry('Alpha'), entry('Beta')]}
      activePath={overrides.activePath ?? null}
      onClose={vi.fn()}
      fetchContent={overrides.fetchContent}
      copyToClipboard={overrides.copyToClipboard}
    />,
  )
}

describe('ContextPacksDialog', () => {
  beforeEach(() => {
    localStorage.clear()
    contextPacksStore.replaceSnapshot([])
    resetVaultContentCache()
  })

  it('creates a pack from the new-name input', () => {
    renderDialog()
    expect(screen.getByTestId('fork-packs-empty')).toBeInTheDocument()

    fireEvent.change(screen.getByTestId('fork-packs-new-name'), { target: { value: '  research  ' } })
    fireEvent.click(screen.getByTestId('fork-packs-create'))

    expect(screen.getByTestId('fork-packs-row-research')).toBeInTheDocument()
    expect(screen.queryByTestId('fork-packs-empty')).not.toBeInTheDocument()
    expect(contextPacksStore.getSnapshot()).toEqual([{ name: 'research', paths: [] }])
  })

  it('adds the active note to a pack, disabled without an active note', () => {
    upsertPack('research', [])
    renderDialog({ activePath: '/v/Alpha.md' })

    fireEvent.click(screen.getByTestId('fork-packs-add-research'))
    expect(contextPacksStore.getSnapshot()).toEqual([{ name: 'research', paths: ['/v/Alpha.md'] }])
  })

  it('disables the add button when no note is active', () => {
    upsertPack('research', [])
    renderDialog({ activePath: null })
    expect(screen.getByTestId('fork-packs-add-research')).toBeDisabled()
  })

  it('copies the pack as markdown containing the note content', async () => {
    upsertPack('research', ['/v/Alpha.md'])
    const copyToClipboard = vi.fn<(text: string) => Promise<void>>(() => Promise.resolve())
    renderDialog({
      copyToClipboard,
      fetchContent: (path) => Promise.resolve(path === '/v/Alpha.md' ? 'alpha content' : ''),
    })

    fireEvent.click(screen.getByTestId('fork-packs-copy-research'))

    await waitFor(() => { expect(copyToClipboard).toHaveBeenCalledTimes(1) })
    const markdown = copyToClipboard.mock.calls[0][0]
    expect(markdown).toContain('# Context pack: research (1 notes, ~4 tokens)')
    expect(markdown).toContain('# Alpha\n\nalpha content')
  })

  it('deletes a pack and returns to the empty state', () => {
    upsertPack('research', [])
    renderDialog()

    fireEvent.click(screen.getByTestId('fork-packs-delete-research'))

    expect(screen.queryByTestId('fork-packs-row-research')).not.toBeInTheDocument()
    expect(screen.getByTestId('fork-packs-empty')).toBeInTheDocument()
  })
})
