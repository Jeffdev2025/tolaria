import { useState } from 'react'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import type { AppLocale } from '../../lib/i18n'
import type { VaultEntry } from '../../types'
import { createForkTranslator, type ForkTranslationKey } from '../locales'
import { cycleSort, formatModified, tableRows, type TableColumn, type TableSort } from './tableData'

/**
 * Table view (fork #15), read-only first pass: every non-archived note as a
 * sortable, filterable table; clicking a row opens the note.
 */
interface TableDialogProps {
  entries: readonly VaultEntry[]
  locale?: AppLocale
  onOpenNote: (entry: VaultEntry) => void
  onClose: () => void
}

const ROW_CAP = 500

const TITLE_KEY: ForkTranslationKey = 'fork.table.title'

// ponytail: header labels + filter placeholder hardcoded in English — move to
// src/fork/locales.ts alongside 'fork.table.title' in the key-wiring pass.
const COLUMNS: ReadonlyArray<{ column: TableColumn; label: string }> = [
  { column: 'title', label: 'Title' },
  { column: 'type', label: 'Type' },
  { column: 'status', label: 'Status' },
  { column: 'modified', label: 'Modified' },
  { column: 'words', label: 'Words' },
]

function matchesFilter(entry: VaultEntry, filter: string): boolean {
  if (filter === '') return true
  const needle = filter.toLowerCase()
  return [entry.title, entry.isA ?? '', entry.status ?? '']
    .some((value) => value.toLowerCase().includes(needle))
}

export function TableDialog({ entries, locale, onOpenNote, onClose }: TableDialogProps): React.JSX.Element {
  const t = createForkTranslator(locale)
  const [sort, setSort] = useState<TableSort>({ column: 'modified', direction: 'desc' })
  const [filter, setFilter] = useState('')

  const rows = tableRows(entries.filter((entry) => matchesFilter(entry, filter)), sort)
  const shown = rows.slice(0, ROW_CAP)

  function open(entry: VaultEntry): void {
    onOpenNote(entry)
    onClose()
  }

  function indicator(column: TableColumn): string {
    if (sort.column !== column) return ''
    return sort.direction === 'asc' ? ' ▲' : ' ▼'
  }

  return (
    <Dialog open onOpenChange={(isOpen) => { if (!isOpen) onClose() }}>
      <DialogContent className="max-w-[90vw] w-[90vw] h-[80vh] flex flex-col" data-testid="fork-table-dialog">
        <DialogHeader>
          <DialogTitle>{t(TITLE_KEY)}</DialogTitle>
        </DialogHeader>
        <Input
          value={filter}
          onChange={(event: React.ChangeEvent<HTMLInputElement>) => setFilter(event.target.value)}
          placeholder="Filter…"
          aria-label="Filter"
          data-testid="fork-table-filter"
        />
        <p className="text-xs text-muted-foreground" data-testid="fork-table-count">{`${shown.length}/${rows.length}`}</p>
        <div className="flex-1 min-h-0 overflow-auto">
          <table className="w-full text-sm">
            <thead>
              <tr>
                {COLUMNS.map(({ column, label }) => (
                  <th key={column} className="text-left">
                    <button
                      type="button"
                      data-testid={`fork-table-sort-${column}`}
                      onClick={() => setSort((current) => cycleSort(current, column))}
                      className="w-full text-left py-1 px-2 font-semibold rounded hover:bg-accent"
                    >
                      {label}{indicator(column)}
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {shown.map((entry) => (
                <tr
                  key={entry.path}
                  data-testid={`fork-table-row-${entry.title}`}
                  onClick={() => open(entry)}
                  className="cursor-pointer hover:bg-accent"
                >
                  <td className="py-1 px-2">{entry.title}</td>
                  <td className="py-1 px-2">{entry.isA ?? ''}</td>
                  <td className="py-1 px-2">{entry.status ?? ''}</td>
                  <td className="py-1 px-2">{formatModified(entry.modifiedAt)}</td>
                  <td className="py-1 px-2">{entry.wordCount}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </DialogContent>
    </Dialog>
  )
}
