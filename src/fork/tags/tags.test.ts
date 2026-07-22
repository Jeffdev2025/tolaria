import { describe, expect, it } from 'vitest'
import { extractTags, renameTag, tagCounts, tagTree } from './tags'

describe('extractTags', () => {
  it('finds inline tags, lowercased, duplicates kept', () => {
    expect(extractTags('#Work note #home then #work again')).toEqual(['work', 'home', 'work'])
  })

  it('supports nested and dashed/underscored tags', () => {
    expect(extractTags('#work/projects-2026 and #a_b/c')).toEqual(['work/projects-2026', 'a_b/c'])
  })

  it('skips heading markers but keeps tags later on the heading line', () => {
    expect(extractTags('# Heading\n## Another #tag here')).toEqual(['tag'])
  })

  it('treats a #word at line start without a space as a tag, not a heading', () => {
    expect(extractTags('#inbox')).toEqual(['inbox'])
  })

  it('ignores tags inside fenced code blocks', () => {
    const content = '#before\n```\n#inside\n```\n#after'
    expect(extractTags(content)).toEqual(['before', 'after'])
  })
})

describe('tagCounts', () => {
  it('aggregates across notes, sorted by count desc then tag asc', () => {
    const contents = new Map([
      ['/v/A.md', '#y #x #x'],
      ['/v/B.md', '#z #y'],
    ])
    expect(tagCounts(contents)).toEqual([
      { tag: 'x', count: 2 },
      { tag: 'y', count: 2 },
      { tag: 'z', count: 1 },
    ])
  })

  it('returns an empty list for tagless contents', () => {
    expect(tagCounts(new Map([['/v/A.md', 'no tags here']]))).toEqual([])
  })
})

describe('tagTree', () => {
  it('synthesizes missing parents with count 0 and sets depth per segment', () => {
    const rows = tagTree([
      { tag: 'work/projects', count: 3 },
      { tag: 'home', count: 1 },
    ])
    expect(rows).toEqual([
      { tag: 'home', count: 1, depth: 0 },
      { tag: 'work', count: 0, depth: 0 },
      { tag: 'work/projects', count: 3, depth: 1 },
    ])
  })

  it('keeps the real count of a parent that also exists as a tag', () => {
    const rows = tagTree([
      { tag: 'work', count: 2 },
      { tag: 'work/b', count: 1 },
      { tag: 'work/a/deep', count: 1 },
    ])
    expect(rows).toEqual([
      { tag: 'work', count: 2, depth: 0 },
      { tag: 'work/a', count: 0, depth: 1 },
      { tag: 'work/a/deep', count: 1, depth: 2 },
      { tag: 'work/b', count: 1, depth: 1 },
    ])
  })
})

describe('renameTag', () => {
  it('replaces whole-tag matches only, leaving longer and nested tags alone', () => {
    const result = renameTag('#todo then #todo-later then #todo/sub then #todo', 'todo', 'done')
    expect(result.content).toBe('#done then #todo-later then #todo/sub then #done')
    expect(result.replacedCount).toBe(2)
  })

  it('is case-insensitive on the source tag', () => {
    const result = renameTag('#TODO and #Todo', 'todo', 'done')
    expect(result.content).toBe('#done and #done')
    expect(result.replacedCount).toBe(2)
  })

  it('leaves fenced code blocks untouched', () => {
    const result = renameTag('```\n#todo\n```\n#todo', 'todo', 'done')
    expect(result.content).toBe('```\n#todo\n```\n#done')
    expect(result.replacedCount).toBe(1)
  })

  it('escapes regex metacharacters in the source tag', () => {
    // Extraction never produces such a tag, but rename must stay literal-safe.
    const result = renameTag('#a.c and #abc', 'a.c', 'x')
    expect(result.content).toBe('#x and #abc')
    expect(result.replacedCount).toBe(1)
  })

  it('reports zero replacements when the tag is absent', () => {
    expect(renameTag('nothing here', 'todo', 'done')).toEqual({
      content: 'nothing here',
      replacedCount: 0,
    })
  })
})
