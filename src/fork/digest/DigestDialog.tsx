import { useMemo, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { ScrollArea } from '@/components/ui/scroll-area'
import type { AppLocale } from '../../lib/i18n'
import type { VaultEntry } from '../../types'
import { createForkTranslator } from '../locales'
import { buildWeeklyDigest, weeklyDigestTitle } from './digest'

/**
 * Weekly digest (fork feature #8): renders the generated markdown and copies it
 * to the clipboard — pasting into a new note keeps the vault layout the user's.
 */
interface DigestDialogProps {
  entries: readonly VaultEntry[]
  locale?: AppLocale
  onClose: () => void
  /** Test seams. */
  today?: Date
  copyToClipboard?: (text: string) => Promise<void>
}

export function DigestDialog({ entries, locale, onClose, today, copyToClipboard }: DigestDialogProps): React.JSX.Element {
  const t = createForkTranslator(locale)
  const effectiveToday = useMemo(() => today ?? new Date(), [today])
  const digest = useMemo(() => buildWeeklyDigest({ entries, today: effectiveToday }), [entries, effectiveToday])
  const [copied, setCopied] = useState(false)

  async function copy(): Promise<void> {
    try {
      const write = copyToClipboard ?? ((text: string) => navigator.clipboard.writeText(text))
      await write(digest)
      setCopied(true)
    } catch (error) {
      console.error('[fork] failed to copy digest', error)
    }
  }

  return (
    <Dialog open onOpenChange={(isOpen) => { if (!isOpen) onClose() }}>
      <DialogContent className="max-w-2xl h-[70vh] flex flex-col" data-testid="fork-digest-dialog">
        <DialogHeader>
          <DialogTitle>{weeklyDigestTitle(effectiveToday)}</DialogTitle>
        </DialogHeader>
        <ScrollArea className="flex-1 min-h-0 pr-3">
          <pre className="text-xs whitespace-pre-wrap font-mono" data-testid="fork-digest-content">{digest}</pre>
        </ScrollArea>
        <Button variant="secondary" onClick={() => { void copy() }} data-testid="fork-digest-copy">
          {copied ? t('fork.digest.copied') : t('fork.digest.copy')}
        </Button>
      </DialogContent>
    </Dialog>
  )
}
