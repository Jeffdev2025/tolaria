import { beforeEach, describe, expect, it } from 'vitest'
import {
  addToPack,
  contextPacksStore,
  deletePack,
  renderPackMarkdown,
  sanitizeContextPacks,
  upsertPack,
} from './contextPacks'

describe('sanitizeContextPacks', () => {
  it('drops malformed entries, filters non-string paths and dedupes by name', () => {
    expect(sanitizeContextPacks([
      { name: 'a', paths: ['/x.md', 7, null, '/y.md'] },
      { name: 'a', paths: ['/late.md'] },
      { name: '', paths: [] },
      { name: 'b' },
      { paths: [] },
      'nope',
      null,
      { name: 'c', paths: [] },
    ])).toEqual([
      { name: 'a', paths: ['/x.md', '/y.md'] },
      { name: 'c', paths: [] },
    ])
  })

  it('survives non-array garbage', () => {
    expect(sanitizeContextPacks('garbage')).toEqual([])
    expect(sanitizeContextPacks(null)).toEqual([])
    expect(sanitizeContextPacks({ name: 'a', paths: [] })).toEqual([])
  })
})

describe('pack store operations', () => {
  beforeEach(() => {
    localStorage.clear()
    contextPacksStore.replaceSnapshot([])
  })

  it('upserts, adds paths without duplicates and deletes', () => {
    upsertPack('research', [])
    addToPack('research', '/v/a.md')
    addToPack('research', '/v/a.md')
    addToPack('research', '/v/b.md')
    expect(contextPacksStore.getSnapshot()).toEqual([
      { name: 'research', paths: ['/v/a.md', '/v/b.md'] },
    ])

    upsertPack('research', ['/v/c.md'])
    expect(contextPacksStore.getSnapshot()).toEqual([{ name: 'research', paths: ['/v/c.md'] }])

    deletePack('research')
    expect(contextPacksStore.getSnapshot()).toEqual([])
  })

  it('creates the pack when adding to a missing name and persists to storage', () => {
    addToPack('fresh', '/v/a.md')
    expect(contextPacksStore.getSnapshot()).toEqual([{ name: 'fresh', paths: ['/v/a.md'] }])
    expect(localStorage.getItem('tolaria-fork-context-packs'))
      .toBe('[{"name":"fresh","paths":["/v/a.md"]}]')
  })
})

describe('renderPackMarkdown', () => {
  it('renders the header with counts and one section per loaded note', () => {
    const pack = { name: 'research', paths: ['/v/a.md', '/v/missing.md', '/v/b.md'] }
    const titles = new Map([['/v/a.md', 'Alpha']])
    const contents = new Map([
      ['/v/a.md', 'aaaa'],
      ['/v/b.md', 'bbbbb'],
    ])

    const markdown = renderPackMarkdown(pack, titles, contents)

    // 9 chars of content -> ceil(9 / 4) = 3 tokens; the missing note is skipped.
    expect(markdown.startsWith('# Context pack: research (2 notes, ~3 tokens)')).toBe(true)
    expect(markdown).toContain('\n\n---\n\n# Alpha\n\naaaa')
    expect(markdown).toContain('\n\n---\n\n# /v/b.md\n\nbbbbb')
    expect(markdown).not.toContain('missing')
  })

  it('renders only the header for an empty pack', () => {
    expect(renderPackMarkdown({ name: 'void', paths: [] }, new Map(), new Map()))
      .toBe('# Context pack: void (0 notes, ~0 tokens)')
  })
})
