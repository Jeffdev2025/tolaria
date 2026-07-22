import { describe, expect, it } from 'vitest'
import type { VaultEntry } from '../../types'
import {
  KANBAN_COLUMNS,
  NO_STATUS,
  groupByStatus,
  kanbanColumns,
  patchStatusFrontmatter,
  removeStatusFrontmatter,
} from './kanban'

function entry(title: string, status: string | null, archived = false): VaultEntry {
  return { path: `/v/${title}.md`, filename: `${title}.md`, title, status, archived, modifiedAt: 1 } as VaultEntry
}

describe('kanbanColumns', () => {
  it('lists unique statuses in first-seen order with the no-status column appended', () => {
    const columns = kanbanColumns([
      entry('A', 'Doing'),
      entry('B', 'Done'),
      entry('C', 'Doing'),
      entry('D', null),
    ])
    expect(columns).toEqual(['Doing', 'Done', NO_STATUS])
  })

  it('ignores archived entries and falls back to the default columns when no status exists', () => {
    const columns = kanbanColumns([entry('A', null), entry('B', 'Hidden', true)])
    expect(columns).toEqual([...KANBAN_COLUMNS, NO_STATUS])
  })
})

describe('groupByStatus', () => {
  it('groups live entries by status, sorted by title, with null under the no-status key', () => {
    const groups = groupByStatus([
      entry('Zulu', 'Active'),
      entry('Alpha', 'Active'),
      entry('Mist', null),
      entry('Gone', 'Active', true),
    ])
    expect(groups.get('Active')?.map((row) => row.title)).toEqual(['Alpha', 'Zulu'])
    expect(groups.get(NO_STATUS)?.map((row) => row.title)).toEqual(['Mist'])
    expect([...groups.values()].flat()).toHaveLength(3)
  })
})

describe('patchStatusFrontmatter', () => {
  it('replaces an existing status line and keeps the other keys', () => {
    const patched = patchStatusFrontmatter('---\ntitle: X\nstatus: Backlog\n---\n\nBody\n', 'Done')
    expect(patched).toBe('---\ntitle: X\nstatus: Done\n---\n\nBody\n')
  })

  it('inserts the status before the closing fence when the block has none', () => {
    const patched = patchStatusFrontmatter('---\ntitle: X\n---\nBody', 'Active')
    expect(patched).toBe('---\ntitle: X\nstatus: Active\n---\nBody')
  })

  it('creates a frontmatter block when the note has none', () => {
    expect(patchStatusFrontmatter('# Hello\n', 'Backlog')).toBe('---\nstatus: Backlog\n---\n\n# Hello\n')
  })
})

describe('removeStatusFrontmatter', () => {
  it('drops the status line from the frontmatter block', () => {
    expect(removeStatusFrontmatter('---\ntitle: X\nstatus: Done\n---\n\nBody')).toBe('---\ntitle: X\n---\n\nBody')
  })

  it('leaves notes without a frontmatter block untouched', () => {
    expect(removeStatusFrontmatter('# Just a note\n')).toBe('# Just a note\n')
  })
})
