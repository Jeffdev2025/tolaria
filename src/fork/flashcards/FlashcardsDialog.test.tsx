import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { VaultEntry } from '../../types'
import { resetVaultContentCache } from '../vaultContent'
import { FlashcardsDialog } from './FlashcardsDialog'

function card(title: string): VaultEntry {
  return { path: `/v/${title}.md`, filename: `${title}.md`, title, isA: 'Flashcard', archived: false, modifiedAt: 1 } as VaultEntry
}

describe('FlashcardsDialog', () => {
  beforeEach(() => {
    resetVaultContentCache()
  })

  it('reveals the answer, grades the card and persists the SM-2 state', async () => {
    const saveContent = vi.fn().mockResolvedValue(undefined)
    render(
      <FlashcardsDialog
        entries={[card('Capital of France')]}
        onClose={vi.fn()}
        fetchContent={() => Promise.resolve('---\ntype: Flashcard\n---\nParis\n')}
        saveContent={saveContent}
      />,
    )

    await waitFor(() => { expect(screen.getByTestId('fork-cards-front')).toHaveTextContent('Capital of France') })
    expect(screen.queryByTestId('fork-cards-back')).not.toBeInTheDocument()

    fireEvent.click(screen.getByTestId('fork-cards-reveal'))
    expect(screen.getByTestId('fork-cards-back')).toHaveTextContent('Paris')

    fireEvent.click(screen.getByTestId('fork-cards-good'))
    await waitFor(() => { expect(screen.getByTestId('fork-cards-done')).toBeInTheDocument() })

    expect(saveContent).toHaveBeenCalledTimes(1)
    const [path, content] = saveContent.mock.calls.at(0) as [string, string]
    expect(path).toBe('/v/Capital of France.md')
    expect(content).toContain('_review_reps: 1')
    expect(content).toContain('Paris')
  })

  it('shows the done state when no cards are due', async () => {
    render(
      <FlashcardsDialog
        entries={[{ ...card('Note'), isA: 'Note' }]}
        onClose={vi.fn()}
        fetchContent={() => Promise.resolve('body')}
      />,
    )

    await waitFor(() => { expect(screen.getByTestId('fork-cards-done')).toBeInTheDocument() })
  })
})
