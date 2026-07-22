import { useEffect, useMemo, useState } from 'react'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { ScrollArea } from '@/components/ui/scroll-area'
import type { AppLocale } from '../../lib/i18n'
import type { VaultEntry } from '../../types'
import { createForkTranslator, type ForkTranslationKey } from '../locales'
import { loadVaultContents, type FetchNoteContent } from '../vaultContent'
import { lintVaultForAgents, type AgentLintIssue, type AgentLintReport } from './agentLint'

/**
 * Agent legibility linter dialog (fork feature #62): vault-wide 0-100 score
 * with the offending notes grouped by rule, click-through to each note.
 */
interface AgentLintDialogProps {
  entries: readonly VaultEntry[]
  locale?: AppLocale
  onOpenNote: (entry: VaultEntry) => void
  onClose: () => void
  /** Test seam; defaults to the shared vault content loader. */
  fetchContent?: FetchNoteContent
}

// Pending fork locale keys (#62): add 'fork.lint.title' / 'fork.lint.clean' to src/fork/locales.ts.
const TITLE_KEY: ForkTranslationKey = 'fork.lint.title'
const CLEAN_KEY: ForkTranslationKey = 'fork.lint.clean'

function useAgentLintReport(
  entries: readonly VaultEntry[],
  fetchContent: FetchNoteContent | undefined,
): AgentLintReport | null {
  const [report, setReport] = useState<AgentLintReport | null>(null)

  useEffect(() => {
    let cancelled = false
    async function scan(): Promise<void> {
      try {
        const live = entries.filter((entry) => !entry.archived)
        const contents = await loadVaultContents(live, fetchContent)
        const docs = live.flatMap((entry) => {
          const content = contents.get(entry.path)
          return content === undefined ? [] : [{ entry, content }]
        })
        if (!cancelled) setReport(lintVaultForAgents(docs))
      } catch (error) {
        console.error('[fork] agent lint scan failed', error)
        if (!cancelled) setReport({ score: 100, issues: [], noteCount: 0 })
      }
    }
    void scan()
    return () => { cancelled = true }
  }, [entries, fetchContent])

  return report
}

function groupIssuesByRule(issues: readonly AgentLintIssue[]): Map<AgentLintIssue['rule'], AgentLintIssue[]> {
  const groups = new Map<AgentLintIssue['rule'], AgentLintIssue[]>()
  for (const issue of issues) {
    const group = groups.get(issue.rule)
    if (group) {
      group.push(issue)
    } else {
      groups.set(issue.rule, [issue])
    }
  }
  return groups
}

export function AgentLintDialog({ entries, locale, onOpenNote, onClose, fetchContent }: AgentLintDialogProps): React.JSX.Element {
  const t = createForkTranslator(locale)
  const report = useAgentLintReport(entries, fetchContent)
  const entryByPath = useMemo(() => new Map(entries.map((entry) => [entry.path, entry])), [entries])

  function open(path: string): void {
    const entry = entryByPath.get(path)
    if (entry) {
      onOpenNote(entry)
      onClose()
    }
  }

  const isClean = report !== null && report.issues.length === 0

  return (
    <Dialog open onOpenChange={(isOpen) => { if (!isOpen) onClose() }}>
      <DialogContent className="max-w-2xl h-[70vh] flex flex-col" data-testid="fork-lint-dialog">
        <DialogHeader>
          <DialogTitle>{t(TITLE_KEY)}</DialogTitle>
        </DialogHeader>
        {report === null && <p className="text-sm text-muted-foreground">{t('fork.tasks.loading')}</p>}
        {report !== null && (
          <p className="text-2xl font-semibold" data-testid="fork-lint-score">{report.score}/100</p>
        )}
        {isClean && <p className="text-sm text-muted-foreground" data-testid="fork-lint-clean">{t(CLEAN_KEY)}</p>}
        {report !== null && !isClean && (
          <ScrollArea className="flex-1 min-h-0 pr-3">
            {[...groupIssuesByRule(report.issues)].map(([rule, ruleIssues]) => (
              <section key={rule} className="mb-4" data-testid={`fork-lint-rule-${rule}`}>
                <h3 className="text-xs font-semibold uppercase text-muted-foreground mb-1">{rule}</h3>
                <ul>
                  {ruleIssues.map((issue) => (
                    <li key={`${issue.notePath}:${issue.detail}`}>
                      <button
                        type="button"
                        onClick={() => open(issue.notePath)}
                        className="w-full text-left text-sm py-1 px-2 rounded hover:bg-accent flex items-baseline gap-2"
                      >
                        <span>{issue.noteTitle}</span>
                        <span className="text-xs text-muted-foreground ml-auto shrink-0">{issue.detail}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </ScrollArea>
        )}
      </DialogContent>
    </Dialog>
  )
}
