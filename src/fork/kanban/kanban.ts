import type { VaultEntry } from '../../types'

/**
 * Kanban view (fork feature #14): board columns derived from the `status:`
 * frontmatter key, with pure helpers to group notes and patch status on disk.
 */
export const KANBAN_COLUMNS: readonly string[] = ['Backlog', 'Active', 'Done']

/** Pseudo-column for notes without a `status:` frontmatter value. */
export const NO_STATUS = 'No status'

const FRONTMATTER_BLOCK = /^---\r?\n[\s\S]*?\r?\n---\r?\n?/
const STATUS_LINE = /^status:/

/**
 * Unique non-empty statuses of live notes in first-seen order, falling back to
 * {@link KANBAN_COLUMNS} when none exist; {@link NO_STATUS} is always appended.
 */
export function kanbanColumns(entries: readonly VaultEntry[]): string[] {
  const seen: string[] = []
  for (const entry of entries) {
    if (!entry.archived && entry.status && !seen.includes(entry.status)) seen.push(entry.status)
  }
  return [...(seen.length > 0 ? seen : KANBAN_COLUMNS), NO_STATUS]
}

/** Non-archived entries keyed by status (or {@link NO_STATUS}), sorted by title. */
export function groupByStatus(entries: readonly VaultEntry[]): Map<string, VaultEntry[]> {
  const groups = new Map<string, VaultEntry[]>()
  for (const entry of entries) {
    if (entry.archived) continue
    const key = entry.status ? entry.status : NO_STATUS
    const bucket = groups.get(key)
    if (bucket) bucket.push(entry)
    else groups.set(key, [entry])
  }
  for (const bucket of groups.values()) bucket.sort((a, b) => a.title.localeCompare(b.title))
  return groups
}

/** Upserts `status: <status>` into the frontmatter block, creating one if needed. */
export function patchStatusFrontmatter(content: string, status: string): string {
  const block = FRONTMATTER_BLOCK.exec(content)
  if (!block) return `---\nstatus: ${status}\n---\n\n${content}`

  const withoutStatus = block[0].split(/\r?\n/).filter((line) => !STATUS_LINE.test(line))
  // Re-insert before the closing fence (last two lines are "---" and "").
  const closingIndex = withoutStatus.lastIndexOf('---')
  const patchedBlock = [
    ...withoutStatus.slice(0, closingIndex),
    `status: ${status}`,
    ...withoutStatus.slice(closingIndex),
  ].join('\n')
  return content.replace(FRONTMATTER_BLOCK, patchedBlock)
}

/** Drops the `status:` line from the frontmatter block, if any. */
export function removeStatusFrontmatter(content: string): string {
  const block = FRONTMATTER_BLOCK.exec(content)
  if (!block) return content
  const patchedBlock = block[0].split(/\r?\n/).filter((line) => !STATUS_LINE.test(line)).join('\n')
  return content.replace(FRONTMATTER_BLOCK, patchedBlock)
}
