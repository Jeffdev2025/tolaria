import { useState, useSyncExternalStore } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { ScrollArea } from '@/components/ui/scroll-area'
import type { AppLocale } from '../../lib/i18n'
import type { VaultEntry } from '../../types'
import { createForkTranslator } from '../locales'
import { loadVaultContents, type FetchNoteContent } from '../vaultContent'
import {
  addToPack,
  contextPacksStore,
  deletePack,
  renderPackMarkdown,
  upsertPack,
  type ContextPack,
} from './contextPacks'

/**
 * Context packs (fork feature #66): manage named note bundles and copy any of
 * them to the clipboard as one prompt-ready markdown block.
 */
interface ContextPacksDialogProps {
  entries: readonly VaultEntry[]
  activePath: string | null
  locale?: AppLocale
  onClose: () => void
  /** Test seam; defaults to the shared vault content loader. */
  fetchContent?: FetchNoteContent
  /** Test seam; defaults to the browser clipboard. */
  copyToClipboard?: (text: string) => Promise<void>
}

const writeClipboard = (text: string): Promise<void> => navigator.clipboard.writeText(text)

function PackRow({ pack, activePath, onCopy }: {
  pack: ContextPack
  activePath: string | null
  onCopy: (pack: ContextPack) => Promise<void>
}): React.JSX.Element {
  return (
    <li className="flex items-center gap-2 py-1" data-testid={`fork-packs-row-${pack.name}`}>
      <span className="flex-1 text-sm truncate">{pack.name}</span>
      <span className="text-xs text-muted-foreground shrink-0">{pack.paths.length}</span>
      <Button
        size="sm"
        variant="outline"
        data-testid={`fork-packs-add-${pack.name}`}
        disabled={activePath === null}
        onClick={() => { if (activePath !== null) addToPack(pack.name, activePath) }}
      >
        Add
      </Button>
      <Button
        size="sm"
        variant="outline"
        data-testid={`fork-packs-copy-${pack.name}`}
        onClick={() => { void onCopy(pack) }}
      >
        Copy
      </Button>
      <Button
        size="sm"
        variant="ghost"
        data-testid={`fork-packs-delete-${pack.name}`}
        onClick={() => deletePack(pack.name)}
      >
        Delete
      </Button>
    </li>
  )
}

export function ContextPacksDialog({
  entries,
  activePath,
  locale,
  onClose,
  fetchContent,
  copyToClipboard = writeClipboard,
}: ContextPacksDialogProps): React.JSX.Element {
  const t = createForkTranslator(locale)
  const packs = useSyncExternalStore(
    contextPacksStore.subscribe,
    contextPacksStore.getSnapshot,
    contextPacksStore.getSnapshot,
  )
  const [newName, setNewName] = useState('')

  async function copyPack(pack: ContextPack): Promise<void> {
    try {
      const packEntries = entries.filter((entry) => pack.paths.includes(entry.path))
      const contents = await loadVaultContents(packEntries, fetchContent)
      const titles = new Map(entries.map((entry) => [entry.path, entry.title]))
      await copyToClipboard(renderPackMarkdown(pack, titles, contents))
    } catch (error) {
      console.error('[fork] context pack copy failed', error)
    }
  }

  function createPack(): void {
    const trimmed = newName.trim()
    if (trimmed === '') return
    upsertPack(trimmed, [])
    setNewName('')
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose() }}>
      <DialogContent className="max-w-2xl h-[70vh] flex flex-col" data-testid="fork-packs-dialog">
        <DialogHeader>
          <DialogTitle>{t('fork.packs.title')}</DialogTitle>
        </DialogHeader>
        <div className="flex gap-2">
          <Input
            data-testid="fork-packs-new-name"
            value={newName}
            onChange={(event) => setNewName(event.target.value)}
          />
          <Button data-testid="fork-packs-create" onClick={createPack}>+</Button>
        </div>
        {packs.length === 0 && (
          <p className="text-sm text-muted-foreground" data-testid="fork-packs-empty">
            {t('fork.packs.empty')}
          </p>
        )}
        {packs.length > 0 && (
          <ScrollArea className="flex-1 min-h-0 pr-3">
            <ul>
              {packs.map((pack) => (
                <PackRow key={pack.name} pack={pack} activePath={activePath} onCopy={copyPack} />
              ))}
            </ul>
          </ScrollArea>
        )}
      </DialogContent>
    </Dialog>
  )
}
