/**
 * Pure engine for hierarchical inline #tags (fork feature #51).
 * No I/O — callers load note contents (see `vaultContent.ts`) and persist results.
 * Tags support `#parent/child` nesting; extraction skips fenced code blocks and
 * the leading hashes of markdown headings.
 */

/** One tag with its number of occurrences across the vault. */
export interface TagCount {
  tag: string
  count: number
}

/** Row of the flattened tag tree; depth 0 is a top-level tag. */
export interface TagTreeRow {
  tag: string
  count: number
  depth: number
}

const TAG_PATTERN = /#([\p{L}\p{N}_][\p{L}\p{N}_/-]*)/gu
const HEADING_PREFIX = /^#{1,6} /
// ponytail: ``` fences only; add ~~~ support if anyone actually uses tilde fences.
const FENCE_LINE = /^\s*```/

interface FencedLine {
  line: string
  fenced: boolean
}

/** Splits content into lines, marking those inside ``` fences (delimiters included). */
function splitWithFences(content: string): FencedLine[] {
  let inFence = false
  return content.split('\n').map((line) => {
    if (FENCE_LINE.test(line)) {
      inFence = !inFence
      return { line, fenced: true }
    }
    return { line, fenced: inFence }
  })
}

/**
 * Extracts every inline #tag occurrence (lowercased, duplicates kept).
 * Fenced code blocks are skipped; a heading's leading `#` marks are not tags,
 * but tags later on the heading line still count.
 */
export function extractTags(content: string): string[] {
  const tags: string[] = []
  for (const { line, fenced } of splitWithFences(content)) {
    if (fenced) continue
    const text = line.replace(HEADING_PREFIX, '')
    for (const match of text.matchAll(TAG_PATTERN)) {
      tags.push((match.at(1) ?? '').toLowerCase())
    }
  }
  return tags
}

/** Aggregates tag occurrences across contents, sorted by count desc then tag asc. */
export function tagCounts(contents: ReadonlyMap<string, string>): TagCount[] {
  const counts = new Map<string, number>()
  for (const content of contents.values()) {
    for (const tag of extractTags(content)) {
      counts.set(tag, (counts.get(tag) ?? 0) + 1)
    }
  }
  return [...counts.entries()]
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag))
}

/**
 * Flattens counts into a DFS-ordered tree: `a/b` sits under `a`, missing
 * parents are synthesized with count 0, siblings sort alphabetically.
 */
export function tagTree(counts: TagCount[]): TagTreeRow[] {
  const realCounts = new Map(counts.map(({ tag, count }) => [tag, count]))
  const children = new Map<string, Set<string>>()
  for (const { tag } of counts) {
    let path = ''
    for (const segment of tag.split('/')) {
      const child = path === '' ? segment : `${path}/${segment}`
      const siblings = children.get(path) ?? new Set<string>()
      siblings.add(child)
      children.set(path, siblings)
      path = child
    }
  }
  const rows: TagTreeRow[] = []
  const visit = (path: string, depth: number): void => {
    const sorted = [...(children.get(path) ?? [])].sort((a, b) => a.localeCompare(b))
    for (const child of sorted) {
      rows.push({ tag: child, count: realCounts.get(child) ?? 0, depth })
      visit(child, depth + 1)
    }
  }
  visit('', 0)
  return rows
}

function escapeLiteral(literal: string): string {
  return literal.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/**
 * Replaces whole-tag occurrences of `#from` with `#to`, case-insensitive,
 * outside code fences. `#from-later` or `#from/sub` are different tags and
 * stay untouched (boundary: next char must not be a tag character).
 */
export function renameTag(
  content: string,
  from: string,
  to: string,
): { content: string; replacedCount: number } {
  // Escaped literal only — never a raw user pattern — so this cannot ReDoS.
  const pattern = Reflect.construct(RegExp, [
    `#${escapeLiteral(from)}(?![\\p{L}\\p{N}_/-])`,
    'giu',
  ]) as RegExp
  let replacedCount = 0
  const lines = splitWithFences(content).map(({ line, fenced }) => {
    if (fenced) return line
    return line.replace(pattern, () => {
      replacedCount += 1
      return `#${to}`
    })
  })
  return { content: lines.join('\n'), replacedCount }
}
