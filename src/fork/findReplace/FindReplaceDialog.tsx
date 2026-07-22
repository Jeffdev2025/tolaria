import { useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { ScrollArea } from '@/components/ui/scroll-area'
import type { AppLocale } from '../../lib/i18n'
import type { VaultEntry } from '../../types'
import { createForkTranslator, type ForkTranslationKey } from '../locales'
import { loadVaultContents, saveNoteContent, type FetchNoteContent, type SaveNoteContent } from '../vaultContent'
import {
  isValidSearchRegex,
  replaceInContent,
  searchInContents,
  type SearchMatch,
  type SearchOptions,
} from './findReplaceCore'

/**
 * Vault-wide find & replace (fork feature): debounced scan over every
 * non-archived note, results grouped by note, sequential Replace All.
 */
interface FindReplaceDialogProps {
  entries: readonly VaultEntry[]
  locale?: AppLocale
  onClose: () => void
  /** Test seam; defaults to the shared vault content loader. */
  fetchContent?: FetchNoteContent
  /** Test seam; defaults to the shared vault content writer. */
  saveContent?: SaveNoteContent
  /** Test seam; search debounce in milliseconds. */
  debounceMs?: number
}

interface LoadedNote {
  path: string
  title: string
  content: string
}

interface ResultGroup {
  path: string
  title: string
  matches: SearchMatch[]
}

/** Rows rendered in the results list; the match count still reports the total. */
const MAX_DISPLAY_ROWS = 200

async function scanVault(
  entries: readonly VaultEntry[],
  fetchContent: FetchNoteContent | undefined,
  options: SearchOptions,
): Promise<{ notes: LoadedNote[]; matches: SearchMatch[] }> {
  const live = entries.filter((entry) => !entry.archived)
  const contents = await loadVaultContents(live, fetchContent)
  const notes = live.flatMap((entry) => {
    const content = contents.get(entry.path)
    return content === undefined ? [] : [{ path: entry.path, title: entry.title, content }]
  })
  return { notes, matches: searchInContents(notes, options) }
}

/**
 * Rewrites every loaded note that has matches, awaiting each save in turn.
 * Notes whose content was never loaded are absent from `notes`, so they can
 * never be written. A failed save keeps the old content and moves on.
 */
async function replaceAllInNotes(
  notes: readonly LoadedNote[],
  matchedPaths: ReadonlySet<string>,
  options: SearchOptions,
  replacement: string,
  save: SaveNoteContent,
): Promise<{ notes: LoadedNote[]; replacedCount: number }> {
  let replacedCount = 0
  const updated: LoadedNote[] = []
  for (const note of notes) {
    const result = matchedPaths.has(note.path)
      ? replaceInContent(note.content, options, replacement)
      : { content: note.content, replacedCount: 0 }
    if (result.replacedCount === 0) {
      updated.push(note)
      continue
    }
    try {
      await save(note.path, result.content)
      replacedCount += result.replacedCount
      updated.push({ ...note, content: result.content })
    } catch (error) {
      console.error('[fork] find/replace failed to save note', note.path, error)
      updated.push(note)
    }
  }
  return { notes: updated, replacedCount }
}

function groupMatches(matches: SearchMatch[]): ResultGroup[] {
  const groups: ResultGroup[] = []
  for (const match of matches) {
    const last = groups.at(-1)
    if (last && last.path === match.notePath) last.matches.push(match)
    else groups.push({ path: match.notePath, title: match.noteTitle, matches: [match] })
  }
  return groups
}

interface VaultSearch {
  results: SearchMatch[] | null
  invalid: boolean
  loadedNotes: () => readonly LoadedNote[]
  commitReplacement: (notes: LoadedNote[], matches: SearchMatch[]) => void
}

function useDebouncedSearch(
  entries: readonly VaultEntry[],
  fetchContent: FetchNoteContent | undefined,
  options: SearchOptions,
  debounceMs: number,
): VaultSearch {
  const [results, setResults] = useState<SearchMatch[] | null>(null)
  const [invalid, setInvalid] = useState(false)
  const notesRef = useRef<LoadedNote[]>([])
  const { query, caseSensitive, useRegex, wholeWord } = options

  useEffect(() => {
    let cancelled = false
    const timer = setTimeout(() => {
      if (query === '') {
        setInvalid(false)
        setResults(null)
        notesRef.current = []
        return
      }
      if (useRegex && !isValidSearchRegex(query)) {
        setInvalid(true)
        setResults(null)
        return
      }
      setInvalid(false)
      scanVault(entries, fetchContent, { query, caseSensitive, useRegex, wholeWord })
        .then((scan) => {
          if (cancelled) return
          notesRef.current = scan.notes
          setResults(scan.matches)
        })
        .catch((error: unknown) => {
          console.error('[fork] find/replace scan failed', error)
          if (!cancelled) setResults([])
        })
    }, debounceMs)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [entries, fetchContent, query, caseSensitive, useRegex, wholeWord, debounceMs])

  return {
    results,
    invalid,
    loadedNotes: () => notesRef.current,
    commitReplacement: (notes, matches) => {
      notesRef.current = notes
      setResults(matches)
    },
  }
}

export function FindReplaceDialog({
  entries,
  locale,
  onClose,
  fetchContent,
  saveContent,
  debounceMs = 300,
}: FindReplaceDialogProps): React.JSX.Element {
  const t = createForkTranslator(locale)
  const [query, setQuery] = useState('')
  const [replacement, setReplacement] = useState('')
  const [caseSensitive, setCaseSensitive] = useState(false)
  const [useRegex, setUseRegex] = useState(false)
  const [wholeWord, setWholeWord] = useState(false)
  const [replaced, setReplaced] = useState<number | null>(null)
  const options: SearchOptions = { query, caseSensitive, useRegex, wholeWord }
  const search = useDebouncedSearch(entries, fetchContent, options, debounceMs)

  /** Changing the query or a toggle invalidates the "replaced N" confirmation. */
  function retire<T>(set: (value: T) => void): (value: T) => void {
    return (value) => {
      set(value)
      setReplaced(null)
    }
  }

  const toggles: { testId: string; labelKey: ForkTranslationKey; checked: boolean; set: (value: boolean) => void }[] = [
    { testId: 'fork-fr-case', labelKey: 'fork.findReplace.caseSensitive', checked: caseSensitive, set: retire(setCaseSensitive) },
    { testId: 'fork-fr-regex', labelKey: 'fork.findReplace.useRegex', checked: useRegex, set: retire(setUseRegex) },
    { testId: 'fork-fr-word', labelKey: 'fork.findReplace.wholeWord', checked: wholeWord, set: retire(setWholeWord) },
  ]

  async function replaceAll(): Promise<void> {
    if (search.results === null || search.results.length === 0) return
    const matchedPaths = new Set(search.results.map((match) => match.notePath))
    const outcome = await replaceAllInNotes(
      search.loadedNotes(),
      matchedPaths,
      options,
      replacement,
      saveContent ?? saveNoteContent,
    )
    search.commitReplacement(outcome.notes, searchInContents(outcome.notes, options))
    setReplaced(outcome.replacedCount)
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose() }}>
      <DialogContent className="max-w-2xl h-[70vh] flex flex-col" data-testid="fork-fr-dialog">
        <DialogHeader>
          <DialogTitle>{t('fork.findReplace.title')}</DialogTitle>
        </DialogHeader>
        <div className="flex flex-col gap-2">
          <Input
            data-testid="fork-fr-search"
            value={query}
            placeholder={t('fork.findReplace.searchPlaceholder')}
            onChange={(event) => retire(setQuery)(event.target.value)}
          />
          <Input
            data-testid="fork-fr-replace"
            value={replacement}
            placeholder={t('fork.findReplace.replacePlaceholder')}
            onChange={(event) => setReplacement(event.target.value)}
          />
          <div className="flex items-center gap-4">
            {toggles.map((toggle) => (
              <label key={toggle.testId} htmlFor={toggle.testId} className="flex items-center gap-2 text-sm">
                <Checkbox
                  id={toggle.testId}
                  data-testid={toggle.testId}
                  checked={toggle.checked}
                  onCheckedChange={(checked) => toggle.set(checked === true)}
                />
                {t(toggle.labelKey)}
              </label>
            ))}
            <Button
              data-testid="fork-fr-replace-all"
              className="ml-auto"
              disabled={search.results === null || search.results.length === 0}
              onClick={() => {
                replaceAll().catch((error: unknown) => console.error('[fork] replace all failed', error))
              }}
            >
              {t('fork.findReplace.replaceAll')}
            </Button>
          </div>
        </div>
        {search.invalid && (
          <p className="text-sm text-destructive" data-testid="fork-fr-invalid">
            {t('fork.findReplace.invalidRegex')}
          </p>
        )}
        {replaced !== null && (
          <p className="text-sm text-muted-foreground" data-testid="fork-fr-replaced">
            {t('fork.findReplace.replaced', { count: String(replaced) })}
          </p>
        )}
        {search.results !== null && (
          <>
            <p className="text-sm text-muted-foreground">
              {search.results.length === 0
                ? t('fork.findReplace.noMatches')
                : t('fork.findReplace.matchCount', { count: String(search.results.length) })}
            </p>
            <ScrollArea className="flex-1 min-h-0 pr-3" data-testid="fork-fr-results">
              {groupMatches(search.results.slice(0, MAX_DISPLAY_ROWS)).map((group) => (
                <section key={group.path} className="mb-4">
                  <h3 className="text-xs font-semibold uppercase text-muted-foreground mb-1">{group.title}</h3>
                  <ul>
                    {group.matches.map((match) => (
                      <li
                        key={`${match.notePath}:${match.line}:${match.column}`}
                        className="text-sm py-0.5 px-2 flex items-baseline gap-2"
                      >
                        <span className="text-xs text-muted-foreground shrink-0 w-8 text-right">{match.line}</span>
                        <span className="flex-1 truncate">{match.lineText.trim()}</span>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </ScrollArea>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
