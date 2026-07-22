import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { VaultEntry } from '../../types'
import { resetVaultContentCache } from '../vaultContent'
import { AuditDialog } from './AuditDialog'
import { SimilarDialog } from './SimilarDialog'

function entry(title: string): VaultEntry {
  return { path: `/v/${title}.md`, filename: `${title}.md`, title, archived: false, modifiedAt: 1 } as VaultEntry
}

// An exact copy: the strongest duplicate signal, immune to tiny-doc idf skew.
const DUPLICATE_TEXT = 'recette cuisine four légumes carottes oignons sel poivre beurre farine'
const CONTENTS = new Map([
  ['/v/Cooking.md', DUPLICATE_TEXT],
  ['/v/Recipes.md', DUPLICATE_TEXT],
  ['/v/Astronomy.md', 'télescope étoiles planètes galaxie orbite lumière [[Missing Note]]'],
])

const fetchContent = (path: string) => Promise.resolve(CONTENTS.get(path) ?? '')
const allEntries = [entry('Cooking'), entry('Recipes'), entry('Astronomy')]

beforeEach(() => {
  resetVaultContentCache()
})

describe('SimilarDialog', () => {
  it('ranks the closest note first and opens it on click', async () => {
    const onOpenNote = vi.fn()
    render(
      <SimilarDialog
        entries={allEntries}
        activePath="/v/Cooking.md"
        onOpenNote={onOpenNote}
        onClose={vi.fn()}
        fetchContent={fetchContent}
      />,
    )

    await waitFor(() => { expect(screen.getByText('Recipes')).toBeInTheDocument() })

    fireEvent.click(screen.getByText('Recipes'))
    expect(onOpenNote).toHaveBeenCalledWith(expect.objectContaining({ path: '/v/Recipes.md' }))
  })

  it('shows the empty state without an active note', async () => {
    render(
      <SimilarDialog entries={allEntries} activePath={null} onOpenNote={vi.fn()} onClose={vi.fn()} fetchContent={fetchContent} />,
    )

    await waitFor(() => { expect(screen.getByTestId('fork-similar-empty')).toBeInTheDocument() })
  })
})

describe('AuditDialog', () => {
  it('reports near-duplicates and broken wikilinks', async () => {
    render(<AuditDialog entries={allEntries} onOpenNote={vi.fn()} onClose={vi.fn()} fetchContent={fetchContent} />)

    await waitFor(() => { expect(screen.getByText('[[Missing Note]]')).toBeInTheDocument() })
    expect(screen.getByText('Near-duplicate notes')).toBeInTheDocument()
  })

  it('reports a clean vault when nothing is wrong', async () => {
    render(
      <AuditDialog
        entries={[entry('Astronomy')]}
        onOpenNote={vi.fn()}
        onClose={vi.fn()}
        fetchContent={() => Promise.resolve('étoiles planètes')}
      />,
    )

    await waitFor(() => { expect(screen.getByTestId('fork-audit-clean')).toBeInTheDocument() })
  })
})
