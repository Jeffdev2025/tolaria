import type { VaultEntry } from '../../types'

/** Sortable columns of the fork table view. */
export type TableColumn = 'title' | 'type' | 'status' | 'modified' | 'words'

/** Active sort state of the table view. */
export interface TableSort {
  column: TableColumn
  direction: 'asc' | 'desc'
}

type CellValue = string | number | null

function cellValue(entry: VaultEntry, column: TableColumn): CellValue {
  switch (column) {
    case 'title': return entry.title
    case 'type': return entry.isA ?? null
    case 'status': return entry.status ?? null
    case 'modified': return entry.modifiedAt ?? null
    case 'words': return entry.wordCount
  }
}

function compareCells(a: CellValue, b: CellValue, direction: 'asc' | 'desc'): number {
  if (a === null && b === null) return 0
  if (a === null) return 1
  if (b === null) return -1
  const base = typeof a === 'string' && typeof b === 'string'
    ? a.localeCompare(b)
    : Number(a) - Number(b)
  return direction === 'asc' ? base : -base
}

/**
 * Non-archived entries sorted for the table view. Strings compare via
 * localeCompare, numbers numerically; null/undefined cells sort last in both
 * directions.
 */
export function tableRows(entries: readonly VaultEntry[], sort: TableSort): VaultEntry[] {
  return entries
    .filter((entry) => !entry.archived)
    .sort((a, b) => compareCells(cellValue(a, sort.column), cellValue(b, sort.column), sort.direction))
}

/**
 * Next sort state after a header click: new column starts ascending, clicking
 * the active column toggles direction.
 */
export function cycleSort(current: TableSort, clicked: TableColumn): TableSort {
  if (current.column !== clicked) return { column: clicked, direction: 'asc' }
  return { column: clicked, direction: current.direction === 'asc' ? 'desc' : 'asc' }
}

/** Local-time YYYY-MM-DD for an epoch-ms timestamp, or '' when null. */
export function formatModified(modifiedAt: number | null): string {
  if (modifiedAt === null) return ''
  const date = new Date(modifiedAt)
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}
