import { useEffect, useMemo, useState } from 'react'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { ScrollArea } from '@/components/ui/scroll-area'
import type { AppLocale } from '../../lib/i18n'
import type { VaultEntry } from '../../types'
import { createForkTranslator } from '../locales'
import { loadVaultContents, type FetchNoteContent } from '../vaultContent'
import { buildSimilarityIndex, findBrokenWikilinks, findNearDuplicates, type NoteDoc } from './similarityIndex'

/**
 * Vault audit (fork feature #11): near-duplicate notes and broken wikilinks,
 * with click-through to the offending note.
 */
interface AuditDialogProps {
  entries: readonly VaultEntry[]
  locale?: AppLocale
  onOpenNote: (entry: VaultEntry) => void
  onClose: () => void
  /** Test seam; defaults to the shared vault content loader. */
  fetchContent?: FetchNoteContent
}

const DUPLICATE_THRESHOLD = 0.85

interface AuditReport {
  duplicates: { a: string; b: string; score: number }[]
  broken: { notePath: string; target: string }[]
}

function useAuditReport(
  entries: readonly VaultEntry[],
  fetchContent: FetchNoteContent | undefined,
): AuditReport | null {
  const [report, setReport] = useState<AuditReport | null>(null)

  useEffect(() => {
    let cancelled = false
    async function scan(): Promise<void> {
      try {
        const live = entries.filter((entry) => !entry.archived)
        const contents = await loadVaultContents(live, fetchContent)
        const docs = live.flatMap((entry): NoteDoc[] => {
          const text = contents.get(entry.path)
          return text === undefined ? [] : [{ path: entry.path, title: entry.title, text }]
        })
        const index = buildSimilarityIndex(docs)
        if (!cancelled) {
          setReport({
            duplicates: findNearDuplicates(index, DUPLICATE_THRESHOLD),
            broken: findBrokenWikilinks(docs),
          })
        }
      } catch (error) {
        console.error('[fork] vault audit failed', error)
        if (!cancelled) setReport({ duplicates: [], broken: [] })
      }
    }
    void scan()
    return () => { cancelled = true }
  }, [entries, fetchContent])

  return report
}

export function AuditDialog({ entries, locale, onOpenNote, onClose, fetchContent }: AuditDialogProps): React.JSX.Element {
  const t = createForkTranslator(locale)
  const report = useAuditReport(entries, fetchContent)
  const entryByPath = useMemo(() => new Map(entries.map((entry) => [entry.path, entry])), [entries])
  const titleOf = (path: string): string => entryByPath.get(path)?.title ?? path

  function open(path: string): void {
    const entry = entryByPath.get(path)
    if (entry) {
      onOpenNote(entry)
      onClose()
    }
  }

  const isClean = report !== null && report.duplicates.length === 0 && report.broken.length === 0

  return (
    <Dialog open onOpenChange={(isOpen) => { if (!isOpen) onClose() }}>
      <DialogContent className="max-w-2xl h-[70vh] flex flex-col" data-testid="fork-audit-dialog">
        <DialogHeader>
          <DialogTitle>{t('fork.audit.title')}</DialogTitle>
        </DialogHeader>
        {report === null && <p className="text-sm text-muted-foreground">{t('fork.tasks.loading')}</p>}
        {isClean && <p className="text-sm text-muted-foreground" data-testid="fork-audit-clean">{t('fork.audit.clean')}</p>}
        {report !== null && !isClean && (
          <ScrollArea className="flex-1 min-h-0 pr-3">
            {report.duplicates.length > 0 && (
              <section className="mb-4">
                <h3 className="text-xs font-semibold uppercase text-muted-foreground mb-1">{t('fork.audit.duplicates')}</h3>
                <ul>
                  {report.duplicates.map((pair) => (
                    <li key={`${pair.a}|${pair.b}`} className="text-sm py-1 px-2 flex items-baseline gap-2">
                      <button type="button" className="underline-offset-2 hover:underline" onClick={() => open(pair.a)}>
                        {titleOf(pair.a)}
                      </button>
                      <span className="text-muted-foreground">↔</span>
                      <button type="button" className="underline-offset-2 hover:underline" onClick={() => open(pair.b)}>
                        {titleOf(pair.b)}
                      </button>
                      <span className="text-xs text-muted-foreground ml-auto shrink-0">{Math.round(pair.score * 100)}%</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {report.broken.length > 0 && (
              <section className="mb-4">
                <h3 className="text-xs font-semibold uppercase text-muted-foreground mb-1">{t('fork.audit.broken')}</h3>
                <ul>
                  {report.broken.map((link) => (
                    <li key={`${link.notePath}:${link.target}`}>
                      <button
                        type="button"
                        onClick={() => open(link.notePath)}
                        className="w-full text-left text-sm py-1 px-2 rounded hover:bg-accent flex items-baseline gap-2"
                      >
                        <span className="font-mono text-xs">[[{link.target}]]</span>
                        <span className="text-xs text-muted-foreground ml-auto shrink-0">{titleOf(link.notePath)}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </ScrollArea>
        )}
      </DialogContent>
    </Dialog>
  )
}
