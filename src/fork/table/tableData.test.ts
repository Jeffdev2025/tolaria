import { describe, expect, it } from 'vitest'
import type { VaultEntry } from '../../types'
import { cycleSort, formatModified, tableRows, type TableColumn, type TableSort } from './tableData'

function entry(overrides: Partial<VaultEntry> & { title: string }): VaultEntry {
  return {
    path: `/v/${overrides.title}.md`,
    filename: `${overrides.title}.md`,
    archived: false,
    isA: null,
    status: null,
    createdAt: null,
    modifiedAt: null,
    wordCount: 0,
    ...overrides,
  } as VaultEntry
}

function sortOf(column: TableColumn, direction: TableSort['direction']): TableSort {
  return { column, direction }
}

function titles(entries: readonly VaultEntry[], sort: TableSort): string[] {
  return tableRows(entries, sort).map((row) => row.title)
}

describe('tableRows', () => {
  it('excludes archived entries', () => {
    const kept = entry({ title: 'Kept' })
    const gone = entry({ title: 'Gone', archived: true })
    expect(titles([gone, kept], sortOf('title', 'asc'))).toEqual(['Kept'])
  })

  it('sorts by title in both directions', () => {
    const entries = [entry({ title: 'Beta' }), entry({ title: 'alpha' }), entry({ title: 'Gamma' })]
    expect(titles(entries, sortOf('title', 'asc'))).toEqual(['alpha', 'Beta', 'Gamma'])
    expect(titles(entries, sortOf('title', 'desc'))).toEqual(['Gamma', 'Beta', 'alpha'])
  })

  it('sorts by type with null last in both directions', () => {
    const entries = [
      entry({ title: 'Untyped' }),
      entry({ title: 'Zettel', isA: 'Zettel' }),
      entry({ title: 'Area', isA: 'Area' }),
    ]
    expect(titles(entries, sortOf('type', 'asc'))).toEqual(['Area', 'Zettel', 'Untyped'])
    expect(titles(entries, sortOf('type', 'desc'))).toEqual(['Zettel', 'Area', 'Untyped'])
  })

  it('sorts by status with null last in both directions', () => {
    const entries = [
      entry({ title: 'NoStatus' }),
      entry({ title: 'Done', status: 'done' }),
      entry({ title: 'Active', status: 'active' }),
    ]
    expect(titles(entries, sortOf('status', 'asc'))).toEqual(['Active', 'Done', 'NoStatus'])
    expect(titles(entries, sortOf('status', 'desc'))).toEqual(['Done', 'Active', 'NoStatus'])
  })

  it('sorts by modified timestamp with null last in both directions', () => {
    const entries = [
      entry({ title: 'Never' }),
      entry({ title: 'New', modifiedAt: 3000 }),
      entry({ title: 'Old', modifiedAt: 1000 }),
    ]
    expect(titles(entries, sortOf('modified', 'asc'))).toEqual(['Old', 'New', 'Never'])
    expect(titles(entries, sortOf('modified', 'desc'))).toEqual(['New', 'Old', 'Never'])
  })

  it('sorts by word count in both directions', () => {
    const entries = [
      entry({ title: 'Short', wordCount: 5 }),
      entry({ title: 'Long', wordCount: 500 }),
      entry({ title: 'Mid', wordCount: 50 }),
    ]
    expect(titles(entries, sortOf('words', 'asc'))).toEqual(['Short', 'Mid', 'Long'])
    expect(titles(entries, sortOf('words', 'desc'))).toEqual(['Long', 'Mid', 'Short'])
  })
})

describe('cycleSort', () => {
  it('starts a new column ascending', () => {
    expect(cycleSort(sortOf('modified', 'desc'), 'title')).toEqual(sortOf('title', 'asc'))
  })

  it('toggles the active column asc → desc → asc', () => {
    expect(cycleSort(sortOf('title', 'asc'), 'title')).toEqual(sortOf('title', 'desc'))
    expect(cycleSort(sortOf('title', 'desc'), 'title')).toEqual(sortOf('title', 'asc'))
  })
})

describe('formatModified', () => {
  it('returns an empty string for null', () => {
    expect(formatModified(null)).toBe('')
  })

  it('formats an epoch as local YYYY-MM-DD with zero padding', () => {
    expect(formatModified(new Date(2026, 0, 5).getTime())).toBe('2026-01-05')
    expect(formatModified(new Date(2026, 11, 31).getTime())).toBe('2026-12-31')
  })
})
