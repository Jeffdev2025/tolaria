import { beforeEach, describe, expect, it } from 'vitest'
import {
  addEval,
  evalSummary,
  removeEval,
  runEvals,
  sanitizeVaultEvals,
  vaultEvalsStore,
  type EvalResult,
} from './evals'

describe('sanitizeVaultEvals', () => {
  it('drops malformed entries and dedupes by question, first wins', () => {
    expect(sanitizeVaultEvals([
      { question: 'q1', expectedPath: '/v/a.md' },
      { question: 'q1', expectedPath: '/v/late.md' },
      { question: '', expectedPath: '/v/a.md' },
      { question: 'q2', expectedPath: '' },
      { question: 'q3' },
      { expectedPath: '/v/a.md' },
      'nope',
      null,
      { question: 'q4', expectedPath: '/v/b.md' },
    ])).toEqual([
      { question: 'q1', expectedPath: '/v/a.md' },
      { question: 'q4', expectedPath: '/v/b.md' },
    ])
  })

  it('survives non-array garbage', () => {
    expect(sanitizeVaultEvals('garbage')).toEqual([])
    expect(sanitizeVaultEvals(null)).toEqual([])
    expect(sanitizeVaultEvals({ question: 'q', expectedPath: '/v/a.md' })).toEqual([])
  })
})

describe('eval store operations', () => {
  beforeEach(() => {
    localStorage.clear()
    vaultEvalsStore.replaceSnapshot([])
  })

  it('adds, replaces on duplicate question, removes and persists', () => {
    addEval('what is rust ownership', '/v/rust.md')
    addEval('best pasta recipe', '/v/cooking.md')
    addEval('what is rust ownership', '/v/rust-2.md')
    expect(vaultEvalsStore.getSnapshot()).toEqual([
      { question: 'best pasta recipe', expectedPath: '/v/cooking.md' },
      { question: 'what is rust ownership', expectedPath: '/v/rust-2.md' },
    ])
    expect(localStorage.getItem('tolaria-fork-vault-evals')).toContain('rust-2.md')

    removeEval('best pasta recipe')
    removeEval('unknown question')
    expect(vaultEvalsStore.getSnapshot()).toEqual([
      { question: 'what is rust ownership', expectedPath: '/v/rust-2.md' },
    ])
  })
})

describe('runEvals', () => {
  const docs = [
    { path: '/v/rust.md', title: 'Rust', text: 'rust borrow checker ownership lifetimes compiler' },
    { path: '/v/cooking.md', title: 'Cooking', text: 'pasta tomato sauce recipe basil garlic' },
    { path: '/v/jazz.md', title: 'Jazz', text: 'jazz saxophone improvisation bebop swing' },
  ]

  it('ranks the right note first for a distinctive question', () => {
    const results = runEvals(
      [{ question: 'how does the rust borrow checker work', expectedPath: '/v/rust.md' }],
      docs,
    )
    expect(results).toEqual([
      { question: 'how does the rust borrow checker work', expectedPath: '/v/rust.md', rank: 1, passed: true },
    ])
  })

  it('fails with a null rank when nothing matches the question', () => {
    const results = runEvals([{ question: 'zzzz qqqq', expectedPath: '/v/rust.md' }], docs)
    expect(results).toEqual([
      { question: 'zzzz qqqq', expectedPath: '/v/rust.md', rank: null, passed: false },
    ])
  })

  it('fails when the question retrieves a different note than expected', () => {
    const results = runEvals([{ question: 'pasta tomato recipe', expectedPath: '/v/rust.md' }], docs)
    expect(results[0]).toMatchObject({ rank: null, passed: false })
  })
})

describe('evalSummary', () => {
  it('counts passed over total', () => {
    const results: EvalResult[] = [
      { question: 'a', expectedPath: '/v/a.md', rank: 1, passed: true },
      { question: 'b', expectedPath: '/v/b.md', rank: null, passed: false },
      { question: 'c', expectedPath: '/v/c.md', rank: 2, passed: true },
    ]
    expect(evalSummary(results)).toEqual({ passed: 2, total: 3 })
    expect(evalSummary([])).toEqual({ passed: 0, total: 0 })
  })
})
