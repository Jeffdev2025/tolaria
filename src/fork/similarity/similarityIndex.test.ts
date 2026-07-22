import { describe, expect, it } from 'vitest'
import {
  buildSimilarityIndex,
  findBrokenWikilinks,
  findNearDuplicates,
  topSimilar,
  type NoteDoc,
} from './similarityIndex'

const doc = (path: string, title: string, text: string): NoteDoc => ({ path, title, text })

const vault: NoteDoc[] = [
  doc('notes/pasta.md', 'Pasta', 'Cooking pasta with tomato sauce, garlic and fresh basil. Boil water, salt generously.'),
  doc('notes/risotto.md', 'Risotto', 'Cooking risotto with tomato, garlic and parmesan. Stir the rice slowly while it cooks.'),
  doc('notes/rust.md', 'Rust', 'Programming language guide: ownership, borrowing, lifetimes. Compile fresh code with cargo build.'),
]

describe('buildSimilarityIndex + topSimilar', () => {
  it('ranks similar docs above dissimilar ones', () => {
    const index = buildSimilarityIndex(vault)
    const results = topSimilar(index, 'notes/pasta.md', 2)
    expect(results.map((r) => r.path)).toEqual(['notes/risotto.md', 'notes/rust.md'])
    const [first, second] = results
    expect(first?.score).toBeGreaterThan(second?.score ?? 0)
    for (const r of results) {
      expect(r.score).toBeGreaterThanOrEqual(0)
      expect(r.score).toBeLessThanOrEqual(1)
    }
  })

  it('excludes the note itself and respects k', () => {
    const index = buildSimilarityIndex(vault)
    const results = topSimilar(index, 'notes/pasta.md', 1)
    expect(results).toHaveLength(1)
    expect(results.map((r) => r.path)).not.toContain('notes/pasta.md')
    expect(topSimilar(index, 'missing.md', 3)).toEqual([])
  })

  it('tokenizes french accented words as whole tokens', () => {
    const index = buildSimilarityIndex([
      doc('a.md', 'Café', 'Le café était excellent, très corsé.'),
      doc('b.md', 'Bistro', 'Un café corsé chaque matin.'),
      doc('c.md', 'Vélo', 'Randonnée à vélo en montagne.'),
    ])
    const results = topSimilar(index, 'a.md', 2)
    expect(results.at(0)?.path).toBe('b.md')
    expect(results.at(0)?.score).toBeGreaterThan(0)
  })

  it('breaks score ties by title', () => {
    const index = buildSimilarityIndex([
      doc('x.md', 'Origin', 'alpha beta gamma'),
      doc('z.md', 'Zeta twin', 'alpha beta gamma'),
      doc('y.md', 'Alpha twin', 'alpha beta gamma'),
    ])
    const results = topSimilar(index, 'x.md', 2)
    expect(results.map((r) => r.title)).toEqual(['Alpha twin', 'Zeta twin'])
  })
})

describe('findNearDuplicates', () => {
  it('finds a copied doc at high threshold, not unrelated docs', () => {
    const copy = doc('notes/pasta-copy.md', 'Pasta copy', vault.at(0)?.text ?? '')
    const index = buildSimilarityIndex([...vault, copy])
    const pairs = findNearDuplicates(index, 0.9)
    expect(pairs).toHaveLength(1)
    expect(pairs.at(0)).toMatchObject({ a: 'notes/pasta-copy.md', b: 'notes/pasta.md' })
    expect(pairs.at(0)?.score).toBeGreaterThanOrEqual(0.9)
  })

  it('returns nothing when no pair reaches the threshold', () => {
    const index = buildSimilarityIndex(vault)
    expect(findNearDuplicates(index, 0.95)).toEqual([])
  })
})

describe('findBrokenWikilinks', () => {
  const docs: NoteDoc[] = [
    doc('notes/Hub.md', 'Hub', 'Links: [[Pasta]] [[risotto]] [[Ghost Note]] [[Pasta#Sauce]] [[Rust|the language]] [[Missing#Section|alias]]'),
    doc('notes/pasta.md', 'Pasta', 'plain'),
    doc('notes/risotto.md', 'Creamy Rice', 'stem-only match'),
    doc('notes/rust.md', 'Rust', 'plain'),
    doc('notes/code.md', 'Code', 'before\n```\n[[Inside Fence]]\n```\nafter [[Outside Fence]]'),
  ]

  it('resolves by title, filename stem, alias and #section forms', () => {
    const broken = findBrokenWikilinks(docs)
    const fromHub = broken.filter((b) => b.notePath === 'notes/Hub.md').map((b) => b.target)
    expect(fromHub).toEqual(['Ghost Note', 'Missing'])
  })

  it('ignores wikilinks inside fenced code blocks', () => {
    const broken = findBrokenWikilinks(docs)
    const fromCode = broken.filter((b) => b.notePath === 'notes/code.md').map((b) => b.target)
    expect(fromCode).toEqual(['Outside Fence'])
    expect(fromCode).not.toContain('Inside Fence')
  })

  it('matches titles case-insensitively', () => {
    const broken = findBrokenWikilinks([
      doc('a.md', 'My Note', 'see [[my note]] and [[MY NOTE]]'),
    ])
    expect(broken).toEqual([])
  })
})
