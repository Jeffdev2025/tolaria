import { useState, useSyncExternalStore } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { ScrollArea } from '@/components/ui/scroll-area'
import type { AppLocale } from '../../lib/i18n'
import type { VaultEntry } from '../../types'
import { createForkTranslator } from '../locales'
import type { NoteDoc } from '../similarity/similarityIndex'
import { loadVaultContents, type FetchNoteContent } from '../vaultContent'
import {
  addEval,
  evalSummary,
  removeEval,
  runEvals,
  vaultEvalsStore,
  type EvalResult,
  type VaultEval,
} from './evals'

/**
 * Vault evals (fork feature #67): question → expected-note pairs run against
 * the vault's TF-IDF retrieval, Karpathy-style "look at your data" scoring.
 */
interface EvalsDialogProps {
  entries: readonly VaultEntry[]
  activePath: string | null
  locale?: AppLocale
  onClose: () => void
  /** Test seam; defaults to the shared vault content loader. */
  fetchContent?: FetchNoteContent
}

function EvalRow({ vaultEval, index, result }: {
  vaultEval: VaultEval
  index: number
  result: EvalResult | undefined
}): React.JSX.Element {
  return (
    <li className="flex items-center gap-2 py-1" data-testid={`fork-evals-row-${index}`}>
      <span className="flex-1 text-sm truncate">{vaultEval.question}</span>
      <span className="text-xs text-muted-foreground truncate max-w-40">{vaultEval.expectedPath}</span>
      {result && (
        <span className="text-xs shrink-0">
          {result.passed ? '✓' : '✗'}
          {result.rank !== null && ` #${result.rank}`}
        </span>
      )}
      <Button
        size="sm"
        variant="ghost"
        data-testid={`fork-evals-delete-${index}`}
        onClick={() => removeEval(vaultEval.question)}
      >
        Delete
      </Button>
    </li>
  )
}

export function EvalsDialog({ entries, activePath, locale, onClose, fetchContent }: EvalsDialogProps): React.JSX.Element {
  const t = createForkTranslator(locale)
  const evals = useSyncExternalStore(
    vaultEvalsStore.subscribe,
    vaultEvalsStore.getSnapshot,
    vaultEvalsStore.getSnapshot,
  )
  const [question, setQuestion] = useState('')
  const [results, setResults] = useState<EvalResult[] | null>(null)
  const resultByQuestion = new Map((results ?? []).map((result) => [result.question, result]))

  function addForActiveNote(): void {
    const trimmed = question.trim()
    if (trimmed === '' || activePath === null) return
    addEval(trimmed, activePath)
    setQuestion('')
  }

  async function run(): Promise<void> {
    try {
      const live = entries.filter((entry) => !entry.archived)
      const contents = await loadVaultContents(live, fetchContent)
      const docs = live.flatMap((entry): NoteDoc[] => {
        const text = contents.get(entry.path)
        return text === undefined ? [] : [{ path: entry.path, title: entry.title, text }]
      })
      setResults(runEvals(vaultEvalsStore.getSnapshot(), docs))
    } catch (error) {
      console.error('[fork] evals run failed', error)
    }
  }

  const summary = results === null ? null : evalSummary(results)

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose() }}>
      <DialogContent className="max-w-2xl h-[70vh] flex flex-col" data-testid="fork-evals-dialog">
        <DialogHeader>
          <DialogTitle>{t('fork.evals.title')}</DialogTitle>
        </DialogHeader>
        <div className="flex gap-2">
          <Input
            data-testid="fork-evals-question"
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
          />
          <Button
            data-testid="fork-evals-add"
            disabled={activePath === null || question.trim() === ''}
            onClick={addForActiveNote}
          >
            Add for current note
          </Button>
          <Button
            variant="outline"
            data-testid="fork-evals-run"
            onClick={() => { void run() }}
          >
            Run
          </Button>
        </div>
        {summary && (
          <p className="text-sm" data-testid="fork-evals-summary">
            {summary.passed}/{summary.total}
          </p>
        )}
        {evals.length === 0 && (
          <p className="text-sm text-muted-foreground" data-testid="fork-evals-empty">
            {t('fork.evals.empty')}
          </p>
        )}
        {evals.length > 0 && (
          <ScrollArea className="flex-1 min-h-0 pr-3">
            <ul>
              {evals.map((vaultEval, index) => (
                <EvalRow
                  key={vaultEval.question}
                  vaultEval={vaultEval}
                  index={index}
                  result={resultByQuestion.get(vaultEval.question)}
                />
              ))}
            </ul>
          </ScrollArea>
        )}
      </DialogContent>
    </Dialog>
  )
}
