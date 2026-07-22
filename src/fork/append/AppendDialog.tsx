import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { ScrollArea } from '@/components/ui/scroll-area'
import type { AppLocale } from '../../lib/i18n'
import type { VaultEntry } from '../../types'
import { dailyNoteTitle } from '../dailyNotes'
import { createForkTranslator } from '../locales'
import { fetchNoteContent, saveNoteContent, type FetchNoteContent, type SaveNoteContent } from '../vaultContent'
import { appendLine, findStreamNote, parseStreamLines, removeStreamLine, STREAM_NOTE_TITLE } from './appendStream'

/**
 * Append-and-review stream (fork feature #60): capture a line into the single
 * 'Stream' note with one keystroke, review captured bullets below and delete
 * the ones already promoted or no longer needed.
 */
interface AppendDialogProps {
  entries: readonly VaultEntry[]
  locale?: AppLocale
  onClose: () => void
  /** Creates the missing Stream note; the dialog closes and appends next time. */
  onCreateNoteWithTitle: (title: string, type: string) => void
  /** Test seam; defaults to the shared vault content loader. */
  fetchContent?: FetchNoteContent
  /** Test seam; defaults to the shared vault content writer. */
  saveContent?: SaveNoteContent
  /** Test seam; defaults to the wall clock. */
  now?: () => Date
}

/** Local `YYYY-MM-DD HH:MM` for `date`, never UTC-shifted. */
function streamTimestamp(date: Date): string {
  const pad = (value: number): string => String(value).padStart(2, '0')
  return `${dailyNoteTitle(date)} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

export function AppendDialog({
  entries,
  locale,
  onClose,
  onCreateNoteWithTitle,
  fetchContent,
  saveContent,
  now,
}: AppendDialogProps): React.JSX.Element {
  const t = createForkTranslator(locale)
  const [draft, setDraft] = useState('')
  const [content, setContent] = useState<string | null>(null)
  const readContent = fetchContent ?? fetchNoteContent
  const writeContent = saveContent ?? saveNoteContent

  useEffect(() => {
    let cancelled = false
    async function load(): Promise<void> {
      try {
        const stream = findStreamNote(entries)
        const loaded = stream ? await readContent(stream.path) : ''
        if (!cancelled) setContent(loaded)
      } catch (error) {
        console.error('[fork] stream load failed', error)
        if (!cancelled) setContent('')
      }
    }
    void load()
    return () => { cancelled = true }
  }, [entries, readContent])

  async function submit(): Promise<void> {
    const line = draft.trim()
    if (line === '') return
    try {
      const stream = findStreamNote(entries)
      if (!stream) {
        onCreateNoteWithTitle(STREAM_NOTE_TITLE, 'Note')
        onClose()
        return
      }
      const current = await readContent(stream.path)
      const next = appendLine(current, line, streamTimestamp(now?.() ?? new Date()))
      await writeContent(stream.path, next)
      setDraft('')
      setContent(next)
    } catch (error) {
      console.error('[fork] stream append failed', error)
    }
  }

  async function removeLine(lineNumber: number): Promise<void> {
    try {
      const stream = findStreamNote(entries)
      if (!stream || content === null) return
      const next = removeStreamLine(content, lineNumber)
      await writeContent(stream.path, next)
      setContent(next)
    } catch (error) {
      console.error('[fork] stream delete failed', error)
    }
  }

  const rows = content === null ? [] : parseStreamLines(content)

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose() }}>
      <DialogContent className="max-w-2xl h-[70vh] flex flex-col" data-testid="fork-append-dialog">
        <DialogHeader>
          <DialogTitle>{t('fork.append.title')}</DialogTitle>
        </DialogHeader>
        <div className="flex gap-2">
          <Input
            data-testid="fork-append-input"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => { if (event.key === 'Enter') void submit() }}
          />
          <Button data-testid="fork-append-submit" onClick={() => { void submit() }}>
            Append
          </Button>
        </div>
        {content !== null && rows.length === 0 && (
          <p className="text-sm text-muted-foreground" data-testid="fork-append-empty">
            {t('fork.append.empty')}
          </p>
        )}
        {rows.length > 0 && (
          <ScrollArea className="flex-1 min-h-0 pr-3">
            <ul>
              {rows.map((row) => (
                <li
                  key={row.line}
                  data-testid={`fork-append-row-${row.line}`}
                  className="text-sm py-1 px-2 rounded hover:bg-accent flex items-baseline gap-2"
                >
                  <span className="flex-1">{row.text}</span>
                  <Button
                    variant="ghost"
                    size="sm"
                    data-testid={`fork-append-delete-${row.line}`}
                    onClick={() => { void removeLine(row.line) }}
                  >
                    ✕
                  </Button>
                </li>
              ))}
            </ul>
          </ScrollArea>
        )}
      </DialogContent>
    </Dialog>
  )
}
