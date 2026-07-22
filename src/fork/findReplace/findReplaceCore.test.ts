import { describe, expect, it } from 'vitest'
import {
  MAX_MATCHES,
  isValidSearchRegex,
  replaceInContent,
  searchInContents,
  type SearchOptions,
} from './findReplaceCore'

function options(overrides: Partial<SearchOptions> = {}): SearchOptions {
  return { query: '', caseSensitive: false, useRegex: false, wholeWord: false, ...overrides }
}

function note(content: string, title = 'Note', path = 'Note.md') {
  return { path, title, content }
}

describe('searchInContents', () => {
  it('treats metacharacters literally in literal mode', () => {
    const matches = searchInContents([note('aXb and a.b')], options({ query: 'a.b' }))
    expect(matches).toHaveLength(1)
    expect(matches.at(0)).toMatchObject({ column: 9, matchText: 'a.b' })
  })

  it('respects case sensitivity both ways', () => {
    const notes = [note('Foo foo FOO')]
    expect(searchInContents(notes, options({ query: 'foo', caseSensitive: true }))).toHaveLength(1)
    expect(searchInContents(notes, options({ query: 'foo', caseSensitive: false }))).toHaveLength(3)
  })

  it('applies unicode-aware whole-word boundaries to accented words', () => {
    const matches = searchInContents([note('état états')], options({ query: 'état', wholeWord: true }))
    expect(matches).toHaveLength(1)
    expect(matches.at(0)).toMatchObject({ line: 1, column: 1 })
  })

  it('does not match a whole word embedded in underscores or digits', () => {
    const matches = searchInContents([note('_état état2 état')], options({ query: 'état', wholeWord: true }))
    expect(matches).toHaveLength(1)
    expect(matches.at(0)?.column).toBe(13)
  })

  it('returns [] for invalid regex instead of throwing', () => {
    expect(searchInContents([note('anything')], options({ query: '(unclosed', useRegex: true }))).toEqual([])
  })

  it('terminates on zero-length-match regex and skips empty matches', () => {
    const matches = searchInContents([note('abc aaa')], options({ query: 'a*', useRegex: true }))
    expect(matches.map((m) => m.matchText)).toEqual(['a', 'aaa'])
  })

  it('reports 1-indexed line and column on multiline content', () => {
    const matches = searchInContents([note('first\nsecond hit\nhit')], options({ query: 'hit' }))
    expect(matches.map((m) => [m.line, m.column])).toEqual([
      [2, 8],
      [3, 1],
    ])
    expect(matches.at(0)?.lineText).toBe('second hit')
  })

  it('sorts matches by title, then line, then column', () => {
    const matches = searchInContents(
      [note('x\nx x', 'Zebra', 'z.md'), note('x', 'Alpha', 'a.md')],
      options({ query: 'x' }),
    )
    expect(matches.map((m) => [m.noteTitle, m.line, m.column])).toEqual([
      ['Alpha', 1, 1],
      ['Zebra', 1, 1],
      ['Zebra', 2, 1],
      ['Zebra', 2, 3],
    ])
  })

  it('caps results at MAX_MATCHES and stops scanning', () => {
    const big = Array.from({ length: MAX_MATCHES + 100 }, () => 'x').join('\n')
    const matches = searchInContents([note(big)], options({ query: 'x' }))
    expect(matches).toHaveLength(MAX_MATCHES)
  })
})

describe('isValidSearchRegex', () => {
  it('accepts valid patterns and rejects invalid ones', () => {
    expect(isValidSearchRegex('\\d+ (\\w+)')).toBe(true)
    expect(isValidSearchRegex('(unclosed')).toBe(false)
  })
})

describe('replaceInContent', () => {
  it('replaces literally with metacharacters intact', () => {
    const result = replaceInContent('a.b aXb a.b', options({ query: 'a.b' }), 'ok')
    expect(result).toEqual({ content: 'ok aXb ok', replacedCount: 2 })
  })

  it('supports $1..$9 group references in regex mode', () => {
    const result = replaceInContent('2026-07-21', options({ query: '(\\d+)-(\\d+)-(\\d+)', useRegex: true }), '$3/$2/$1')
    expect(result).toEqual({ content: '21/07/2026', replacedCount: 1 })
  })

  it('keeps $ verbatim in literal mode replacements', () => {
    const result = replaceInContent('price: cost', options({ query: 'cost' }), '$1 $$ $&')
    expect(result).toEqual({ content: 'price: $1 $$ $&', replacedCount: 1 })
  })

  it('respects whole-word matching when replacing', () => {
    const result = replaceInContent('état états', options({ query: 'état', wholeWord: true }), 'state')
    expect(result).toEqual({ content: 'state états', replacedCount: 1 })
  })

  it('is a no-op for invalid regex', () => {
    const result = replaceInContent('text', options({ query: '(unclosed', useRegex: true }), 'x')
    expect(result).toEqual({ content: 'text', replacedCount: 0 })
  })

  it('skips zero-length matches and terminates', () => {
    const result = replaceInContent('abc', options({ query: 'a*', useRegex: true }), '-')
    expect(result).toEqual({ content: '-bc', replacedCount: 1 })
  })

  it('preserves line structure on multiline content', () => {
    const result = replaceInContent('foo\nbar foo\nbaz', options({ query: 'foo' }), 'qux')
    expect(result).toEqual({ content: 'qux\nbar qux\nbaz', replacedCount: 2 })
  })
})
