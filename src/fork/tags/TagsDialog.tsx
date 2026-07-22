import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { ScrollArea } from '@/components/ui/scroll-area'
import type { AppLocale } from '../../lib/i18n'
import type { VaultEntry } from '../../types'
import { createForkTranslator } from '../locales'
import { loadVaultContents, saveNoteContent, type FetchNoteContent, type SaveNoteContent } from '../vaultContent'
import { renameTag, tagCounts, tagTree, type TagTreeRow } from './tags'

/**
 * Hierarchical tag manager (fork feature #51): scans every non-archived note
 * for inline #tags, shows the nested tag tree with counts, and renames a tag
 * across the whole vault.
 */
interface TagsDialogProps {
  entries: readonly VaultEntry[]
  locale?: AppLocale
  onClose: () => void
  /** Test seam; defaults to the shared vault content loader. */
  fetchContent?: FetchNoteContent
  /** Test seam; defaults to the shared vault content writer. */
  saveContent?: SaveNoteContent
}

interface RenameDraft {
  tag: string
  value: string
}

interface VaultTagContents {
  contents: Map<string, string> | null
  /** Drops the current scan (back to loading) and re-runs it. */
  rescan: () => void
}

function useVaultTagContents(
  entries: readonly VaultEntry[],
  fetchContent: FetchNoteContent | undefined,
): VaultTagContents {
  const [contents, setContents] = useState<Map<string, string> | null>(null)
  const [scanVersion, setScanVersion] = useState(0)

  useEffect(() => {
    let cancelled = false
    async function scan(): Promise<void> {
      try {
        const live = entries.filter((entry) => !entry.archived)
        const loaded = await loadVaultContents(live, fetchContent)
        if (!cancelled) setContents(loaded)
      } catch (error) {
        console.error('[fork] tag scan failed', error)
        if (!cancelled) setContents(new Map())
      }
    }
    void scan()
    return () => { cancelled = true }
  }, [entries, fetchContent, scanVersion])

  return {
    contents,
    rescan: () => {
      setContents(null)
      setScanVersion((version) => version + 1)
    },
  }
}

/** Rewrites every note containing the tag, one awaited save at a time. */
async function renameAcrossNotes(
  contents: ReadonlyMap<string, string>,
  from: string,
  to: string,
  save: SaveNoteContent,
): Promise<void> {
  for (const [path, content] of contents) {
    const result = renameTag(content, from, to)
    if (result.replacedCount === 0) continue
    try {
      await save(path, result.content)
    } catch (error) {
      console.error('[fork] tag rename failed to save note', path, error)
    }
  }
}

export function TagsDialog({ entries, locale, onClose, fetchContent, saveContent }: TagsDialogProps): React.JSX.Element {
  const t = createForkTranslator(locale)
  const [draft, setDraft] = useState<RenameDraft | null>(null)
  const { contents, rescan } = useVaultTagContents(entries, fetchContent)
  const rows = contents === null ? null : tagTree(tagCounts(contents))

  async function confirmRename(): Promise<void> {
    if (draft === null || contents === null) return
    const to = draft.value.trim()
    if (to !== '' && to !== draft.tag) {
      await renameAcrossNotes(contents, draft.tag, to, saveContent ?? saveNoteContent)
    }
    setDraft(null)
    rescan()
  }

  function renderRenameControls(row: TagTreeRow): React.JSX.Element {
    if (draft?.tag !== row.tag) {
      return (
        <Button
          data-testid={`fork-tags-rename-${row.tag}`}
          variant="ghost"
          size="xs"
          className="ml-auto"
          aria-label={`Rename ${row.tag}`}
          onClick={() => setDraft({ tag: row.tag, value: row.tag })}
        >
          ✎
        </Button>
      )
    }
    return (
      <span className="ml-auto flex items-center gap-1">
        <Input
          data-testid="fork-tags-rename-input"
          className="h-6 w-44 text-xs"
          value={draft.value}
          onChange={(event) => setDraft({ tag: row.tag, value: event.target.value })}
        />
        <Button
          data-testid="fork-tags-rename-confirm"
          size="xs"
          aria-label={`Confirm rename of ${row.tag}`}
          onClick={() => {
            confirmRename().catch((error: unknown) => console.error('[fork] tag rename failed', error))
          }}
        >
          ✓
        </Button>
      </span>
    )
  }

  return (
    <Dialog open onOpenChange={(isOpen) => { if (!isOpen) onClose() }}>
      <DialogContent className="max-w-lg h-[70vh] flex flex-col" data-testid="fork-tags-dialog">
        <DialogHeader>
          <DialogTitle>{t('fork.tags.title')}</DialogTitle>
        </DialogHeader>
        {rows === null && <p className="text-sm text-muted-foreground">{t('fork.tasks.loading')}</p>}
        {rows !== null && rows.length === 0 && (
          <p className="text-sm text-muted-foreground" data-testid="fork-tags-empty">{t('fork.tags.empty')}</p>
        )}
        {rows !== null && rows.length > 0 && (
          <ScrollArea className="flex-1 min-h-0 pr-3">
            <ul>
              {rows.map((row) => (
                <li
                  key={row.tag}
                  data-testid={`fork-tags-row-${row.tag}`}
                  className="text-sm py-1 pr-2 flex items-center gap-2"
                  style={{ paddingLeft: row.depth * 16 }}
                >
                  <span className="truncate">{`#${row.tag}`}</span>
                  <span className="text-xs text-muted-foreground shrink-0">{row.count}</span>
                  {renderRenameControls(row)}
                </li>
              ))}
            </ul>
          </ScrollArea>
        )}
      </DialogContent>
    </Dialog>
  )
}
