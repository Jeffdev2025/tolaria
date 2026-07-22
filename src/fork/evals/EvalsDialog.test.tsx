import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { VaultEntry } from '../../types'
import { resetVaultContentCache } from '../vaultContent'
import { addEval, vaultEvalsStore } from './evals'
import { EvalsDialog } from './EvalsDialog'

function entry(title: string, modifiedAt = 1): VaultEntry {
  return { path: `/v/${title}.md`, filename: `${title}.md`, title, archived: false, modifiedAt } as VaultEntry
}

const CONTENT = new Map([
  ['/v/Rust.md', 'rust borrow checker ownership lifetimes compiler'],
  ['/v/Cooking.md', 'pasta tomato sauce recipe basil garlic'],
])

function renderDialog(overrides: {
  activePath?: string | null
  fetchContent?: (path: string) => Promise<string>
} = {}): void {
  render(
    <EvalsDialog
      entries={[entry('Rust'), entry('Cooking')]}
      activePath={overrides.activePath ?? null}
      onClose={vi.fn()}
      fetchContent={overrides.fetchContent ?? ((path) => Promise.resolve(CONTENT.get(path) ?? ''))}
    />,
  )
}

describe('EvalsDialog', () => {
  beforeEach(() => {
    localStorage.clear()
    vaultEvalsStore.replaceSnapshot([])
    resetVaultContentCache()
  })

  it('adds an eval for the active note and persists it', () => {
    renderDialog({ activePath: '/v/Rust.md' })
    expect(screen.getByTestId('fork-evals-empty')).toBeInTheDocument()

    fireEvent.change(screen.getByTestId('fork-evals-question'), { target: { value: '  rust borrow checker  ' } })
    fireEvent.click(screen.getByTestId('fork-evals-add'))

    expect(vaultEvalsStore.getSnapshot()).toEqual([
      { question: 'rust borrow checker', expectedPath: '/v/Rust.md' },
    ])
    expect(screen.getByTestId('fork-evals-row-0')).toBeInTheDocument()
    expect(screen.queryByTestId('fork-evals-empty')).not.toBeInTheDocument()
  })

  it('disables the add button without an active note or with an empty question', () => {
    renderDialog({ activePath: null })
    fireEvent.change(screen.getByTestId('fork-evals-question'), { target: { value: 'anything' } })
    expect(screen.getByTestId('fork-evals-add')).toBeDisabled()
  })

  it('runs the evals against loaded vault content and renders the summary', async () => {
    addEval('rust borrow checker ownership', '/v/Rust.md')
    addEval('zzzz qqqq', '/v/Cooking.md')
    renderDialog()

    fireEvent.click(screen.getByTestId('fork-evals-run'))

    await waitFor(() => { expect(screen.getByTestId('fork-evals-summary')).toHaveTextContent('1/2') })
    expect(screen.getByTestId('fork-evals-row-0')).toHaveTextContent('✓ #1')
    expect(screen.getByTestId('fork-evals-row-1')).toHaveTextContent('✗')
  })

  it('deletes an eval and returns to the empty state', () => {
    addEval('rust borrow checker', '/v/Rust.md')
    renderDialog()

    fireEvent.click(screen.getByTestId('fork-evals-delete-0'))

    expect(vaultEvalsStore.getSnapshot()).toEqual([])
    expect(screen.getByTestId('fork-evals-empty')).toBeInTheDocument()
  })
})
