import { useEffect, useMemo, useState } from 'react'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { ScrollArea } from '@/components/ui/scroll-area'
import type { AppLocale } from '../../lib/i18n'
import type { VaultEntry } from '../../types'
import { createForkTranslator } from '../locales'
import { loadVaultContents, type FetchNoteContent } from '../vaultContent'
import { buildSimilarityIndex, topSimilar, type NoteDoc } from './similarityIndex'

/**
 * Similar notes (fork feature #5): TF-IDF neighbours of the active note,
 * ranked by cosine similarity — candidate wikilinks at a glance.
 */
interface SimilarDialogProps {
  entries: readonly VaultEntry[]
  activePath: string | null
  locale?: AppLocale
  onOpenNote: (entry: VaultEntry) => void
  onClose: () => void
  /** Test seam; defaults to the shared vault content loader. */
  fetchContent?: FetchNoteContent
}

interface SimilarRow {
  path: string
  title: string
  score: number
}

function useSimilarNotes(
  entries: readonly VaultEntry[],
  activePath: string | null,
  fetchContent: FetchNoteContent | undefined,
): SimilarRow[] | null {
  const [rows, setRows] = useState<SimilarRow[] | null>(null)

  useEffect(() => {
    let cancelled = false
    async function scan(): Promise<void> {
      try {
        if (!activePath) {
          setRows([])
          return
        }
        const live = entries.filter((entry) => !entry.archived)
        const contents = await loadVaultContents(live, fetchContent)
        const docs = live.flatMap((entry): NoteDoc[] => {
          const text = contents.get(entry.path)
          return text === undefined ? [] : [{ path: entry.path, title: entry.title, text }]
        })
        const index = buildSimilarityIndex(docs)
        if (!cancelled) setRows(topSimilar(index, activePath, 12))
      } catch (error) {
        console.error('[fork] similarity scan failed', error)
        if (!cancelled) setRows([])
      }
    }
    void scan()
    return () => { cancelled = true }
  }, [entries, activePath, fetchContent])

  return rows
}

export function SimilarDialog({ entries, activePath, locale, onOpenNote, onClose, fetchContent }: SimilarDialogProps): React.JSX.Element {
  const t = createForkTranslator(locale)
  const rows = useSimilarNotes(entries, activePath, fetchContent)
  const entryByPath = useMemo(() => new Map(entries.map((entry) => [entry.path, entry])), [entries])

  function open(row: SimilarRow): void {
    const entry = entryByPath.get(row.path)
    if (entry) {
      onOpenNote(entry)
      onClose()
    }
  }

  return (
    <Dialog open onOpenChange={(isOpen) => { if (!isOpen) onClose() }}>
      <DialogContent className="max-w-lg h-[60vh] flex flex-col" data-testid="fork-similar-dialog">
        <DialogHeader>
          <DialogTitle>{t('fork.similar.title')}</DialogTitle>
        </DialogHeader>
        {rows === null && <p className="text-sm text-muted-foreground">{t('fork.tasks.loading')}</p>}
        {rows !== null && rows.length === 0 && (
          <p className="text-sm text-muted-foreground" data-testid="fork-similar-empty">{t('fork.similar.empty')}</p>
        )}
        {rows !== null && rows.length > 0 && (
          <ScrollArea className="flex-1 min-h-0 pr-3">
            <ul>
              {rows.map((row) => (
                <li key={row.path}>
                  <button
                    type="button"
                    onClick={() => open(row)}
                    className="w-full text-left text-sm py-1.5 px-2 rounded hover:bg-accent flex items-baseline gap-2"
                  >
                    <span className="flex-1">{row.title}</span>
                    <span className="text-xs text-muted-foreground shrink-0">{Math.round(row.score * 100)}%</span>
                  </button>
                </li>
              ))}
            </ul>
          </ScrollArea>
        )}
      </DialogContent>
    </Dialog>
  )
}
