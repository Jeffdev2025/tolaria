import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { VaultEntry } from '../../types'
import { resetVaultContentCache } from '../vaultContent'
import { AgentLintDialog } from './AgentLintDialog'

function entry(title: string, overrides: Partial<VaultEntry> = {}): VaultEntry {
  return {
    path: `/v/${title}.md`,
    filename: `${title}.md`,
    title,
    isA: 'Note',
    archived: false,
    modifiedAt: 1,
    ...overrides,
  } as VaultEntry
}

const CONTENTS = new Map([
  ['/v/Typed.md', 'contenu correct avec assez de texte'],
  ['/v/Untyped.md', 'note sans type mais avec du contenu'],
])

const fetchContent = (path: string): Promise<string> => Promise.resolve(CONTENTS.get(path) ?? '')

beforeEach(() => {
  resetVaultContentCache()
})

describe('AgentLintDialog', () => {
  it('shows the score, groups issues by rule and opens the offending note on click', async () => {
    const onOpenNote = vi.fn()
    const onClose = vi.fn()
    render(
      <AgentLintDialog
        entries={[entry('Typed'), entry('Untyped', { isA: null })]}
        onOpenNote={onOpenNote}
        onClose={onClose}
        fetchContent={fetchContent}
      />,
    )

    await waitFor(() => { expect(screen.getByTestId('fork-lint-score')).toHaveTextContent('50/100') })
    expect(screen.getByTestId('fork-lint-rule-missing-type')).toBeInTheDocument()

    fireEvent.click(screen.getByText('Untyped'))
    expect(onOpenNote).toHaveBeenCalledWith(expect.objectContaining({ path: '/v/Untyped.md' }))
    expect(onClose).toHaveBeenCalled()
  })

  it('shows the clean state with a perfect score for a healthy vault', async () => {
    render(
      <AgentLintDialog entries={[entry('Typed')]} onOpenNote={vi.fn()} onClose={vi.fn()} fetchContent={fetchContent} />,
    )

    await waitFor(() => { expect(screen.getByTestId('fork-lint-clean')).toBeInTheDocument() })
    expect(screen.getByTestId('fork-lint-score')).toHaveTextContent('100/100')
  })
})
