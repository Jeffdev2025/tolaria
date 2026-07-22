import { describe, expect, it } from 'vitest'
import type { VaultEntry } from '../../types'
import { lintVaultForAgents } from './agentLint'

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

const BODY = 'du contenu parfaitement lisible pour un agent'

function doc(noteEntry: VaultEntry, content: string = BODY): { entry: VaultEntry; content: string } {
  return { entry: noteEntry, content }
}

describe('lintVaultForAgents', () => {
  it('scores a clean vault at 100', () => {
    expect(lintVaultForAgents([doc(entry('Typed'))])).toEqual({ score: 100, issues: [], noteCount: 1 })
    expect(lintVaultForAgents([])).toEqual({ score: 100, issues: [], noteCount: 0 })
  })

  it('flags notes without a type and scores proportionally', () => {
    const report = lintVaultForAgents([doc(entry('Typed')), doc(entry('Untyped', { isA: null }))])

    expect(report.issues).toEqual([
      { notePath: '/v/Untyped.md', noteTitle: 'Untyped', rule: 'missing-type', detail: 'no type: in frontmatter' },
    ])
    expect(report.score).toBe(50)
    expect(report.noteCount).toBe(2)
  })

  it('flags wikilinks that resolve to nothing but not links to existing notes', () => {
    const report = lintVaultForAgents([
      doc(entry('Source'), 'voir [[Missing]] et [[Target]]'),
      doc(entry('Target')),
    ])

    expect(report.issues).toEqual([
      { notePath: '/v/Source.md', noteTitle: 'Source', rule: 'broken-link', detail: '[[Missing]] resolves to nothing' },
    ])
  })

  it('flags huge notes without headings but not structured ones', () => {
    const huge = 'mot '.repeat(2100)
    const report = lintVaultForAgents([
      doc(entry('Flat'), huge),
      doc(entry('Structured'), `# un\n## deux\n### trois\n${huge}`),
    ])

    expect(report.issues).toEqual([
      { notePath: '/v/Flat.md', noteTitle: 'Flat', rule: 'huge-unstructured', detail: 'long note without headings' },
    ])
  })

  it('flags empty bodies, ignoring the frontmatter block', () => {
    const report = lintVaultForAgents([doc(entry('Empty'), '---\ntype: Note\n---\n'), doc(entry('Full'))])

    expect(report.issues).toEqual([
      { notePath: '/v/Empty.md', noteTitle: 'Empty', rule: 'empty-note', detail: 'empty body' },
    ])
  })

  it('skips archived notes entirely', () => {
    const report = lintVaultForAgents([doc(entry('Old', { archived: true, isA: null }), '')])

    expect(report).toEqual({ score: 100, issues: [], noteCount: 0 })
  })

  it('sorts issues by rule then note title and floors the score at 0', () => {
    const report = lintVaultForAgents([
      doc(entry('Zulu', { isA: null })),
      doc(entry('Alpha', { isA: null })),
      doc(entry('Beta'), 'voir [[Nulle Part]]'),
    ])

    expect(report.issues.map((issue) => [issue.rule, issue.noteTitle])).toEqual([
      ['broken-link', 'Beta'],
      ['missing-type', 'Alpha'],
      ['missing-type', 'Zulu'],
    ])
    expect(report.score).toBe(0)
  })
})
