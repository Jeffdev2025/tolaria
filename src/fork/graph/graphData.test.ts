import { describe, expect, it } from 'vitest'
import type { VaultEntry } from '../../types'
import { buildGraphData } from './graphData'

function entry(overrides: Partial<VaultEntry>): VaultEntry {
  return {
    path: `/v/${overrides.title ?? 'x'}.md`,
    filename: `${overrides.title ?? 'x'}.md`,
    title: 'x',
    isA: null,
    archived: false,
    relationships: {},
    ...overrides,
  } as VaultEntry
}

describe('buildGraphData', () => {
  it('creates one node per live entry and resolves wikilink edges by title', () => {
    const a = entry({ title: 'Alpha', relationships: { related_to: ['Beta'] } })
    const b = entry({ title: 'Beta' })
    const { nodes, edges } = buildGraphData([a, b])

    expect(nodes.map((n) => n.id)).toEqual([a.path, b.path])
    expect(edges).toEqual([{ source: a.path, target: b.path }])
  })

  it('resolves targets by filename stem and case-insensitively', () => {
    const a = entry({ title: 'Projet Fusée', relationships: { belongs_to: ['beta-note'] } })
    const b = entry({ title: 'Autre titre', filename: 'Beta-Note.md', path: '/v/Beta-Note.md' })
    const { edges } = buildGraphData([a, b])

    expect(edges).toEqual([{ source: a.path, target: b.path }])
  })

  it('drops unresolvable targets, self-links and duplicate edges', () => {
    const a = entry({
      title: 'Alpha',
      relationships: { related_to: ['Ghost', 'Alpha', 'Beta'], has: ['Beta'] },
    })
    const b = entry({ title: 'Beta', relationships: {} })
    const { edges } = buildGraphData([a, b])

    expect(edges).toEqual([{ source: a.path, target: b.path }])
  })

  it('excludes archived entries and their edges', () => {
    const a = entry({ title: 'Alpha', relationships: { related_to: ['Beta'] } })
    const b = entry({ title: 'Beta', archived: true })
    const { nodes, edges } = buildGraphData([a, b])

    expect(nodes).toHaveLength(1)
    expect(edges).toEqual([])
  })

  it('labels nodes with their type and counts links', () => {
    const a = entry({ title: 'Alpha', isA: 'Project', relationships: { related_to: ['Beta'] } })
    const b = entry({ title: 'Beta' })
    const { nodes } = buildGraphData([a, b])

    expect(nodes[0]).toMatchObject({ title: 'Alpha', type: 'Project', degree: 1 })
    expect(nodes[1]).toMatchObject({ type: null, degree: 1 })
  })
})
