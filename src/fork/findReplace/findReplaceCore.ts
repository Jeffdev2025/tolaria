import { compileSafeUserRegex } from '../../utils/safeRegex'

/**
 * Pure engine for vault-wide find & replace over markdown contents.
 * No I/O — callers load note contents (see `vaultContent.ts`) and persist results.
 * User patterns compile through upstream's `compileSafeUserRegex`, which caps
 * length and rejects catastrophic-backtracking patterns (ReDoS).
 */

export interface SearchOptions {
  query: string
  caseSensitive: boolean
  useRegex: boolean
  wholeWord: boolean
}

export interface SearchMatch {
  notePath: string
  noteTitle: string
  /** 1-indexed line number. */
  line: number
  /** 1-indexed column (UTF-16 code units). */
  column: number
  matchText: string
  lineText: string
}

/** Hard cap on total matches; scanning stops once reached. */
export const MAX_MATCHES = 2000

/** Unicode-aware word character (letters, digits, underscore) for whole-word boundaries. */
const WORD_CHAR = '[\\p{L}\\p{N}_]'

/** Returns true when `query` compiles as a safe regex with the flags the engine uses. */
export function isValidSearchRegex(query: string): boolean {
  return compileSafeUserRegex(query, 'gu').ok
}

function escapeLiteral(query: string): string {
  return query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/** Compiles options into a global regex, or null when the user regex is invalid or unsafe. */
function buildPattern(options: SearchOptions): RegExp | null {
  const body = options.useRegex ? options.query : escapeLiteral(options.query)
  const flags = options.caseSensitive ? 'gu' : 'giu'
  // The user-controlled body is the ReDoS vector; validate it through the
  // upstream safe-regex helper before wrapping it in our constant boundaries
  // (safe-regex2 cannot parse the lookbehind wrapper itself).
  const compiled = compileSafeUserRegex(body, flags)
  if (!compiled.ok) return null
  if (!options.wholeWord) return compiled.pattern
  try {
    return Reflect.construct(RegExp, [`(?<!${WORD_CHAR})(?:${body})(?!${WORD_CHAR})`, flags]) as RegExp
  } catch {
    return null
  }
}

/** Yields non-empty matches, advancing manually past zero-length ones to avoid infinite loops. */
function* iterateMatches(text: string, pattern: RegExp): Generator<RegExpExecArray> {
  pattern.lastIndex = 0
  let match = pattern.exec(text)
  while (match !== null) {
    if ((match.at(0) ?? '').length === 0) {
      pattern.lastIndex += 1
      if (pattern.lastIndex > text.length) return
    } else {
      yield match
    }
    match = pattern.exec(text)
  }
}

function compareMatches(a: SearchMatch, b: SearchMatch): number {
  return a.noteTitle.localeCompare(b.noteTitle) || a.line - b.line || a.column - b.column
}

/**
 * Scans note contents line by line and returns matches sorted by title, line, column.
 * Invalid regex queries return []. Capped at MAX_MATCHES.
 */
export function searchInContents(
  contents: { path: string; title: string; content: string }[],
  options: SearchOptions,
): SearchMatch[] {
  const pattern = buildPattern(options)
  if (pattern === null) return []
  const matches: SearchMatch[] = []
  for (const note of contents) {
    for (const [lineIndex, lineText] of note.content.split('\n').entries()) {
      for (const match of iterateMatches(lineText, pattern)) {
        matches.push({
          notePath: note.path,
          noteTitle: note.title,
          line: lineIndex + 1,
          column: match.index + 1,
          matchText: match.at(0) ?? '',
          lineText,
        })
        if (matches.length >= MAX_MATCHES) return matches.sort(compareMatches)
      }
    }
  }
  return matches.sort(compareMatches)
}

/** Expands $1..$9 and $$ like native String.replace; unknown group refs stay literal. */
function expandGroupRefs(match: RegExpExecArray, replacement: string): string {
  return replacement.replace(/\$([$1-9])/g, (token, ref: string) => {
    if (ref === '$') return '$'
    const groupIndex = Number(ref)
    if (groupIndex >= match.length) return token
    return match.at(groupIndex) ?? ''
  })
}

/**
 * Replaces every match in `content` with `replacement`, using the same matching
 * semantics as `searchInContents`. Regex mode supports $1..$9 group references;
 * literal mode inserts the replacement verbatim ($ included). Invalid regex is a no-op.
 */
export function replaceInContent(
  content: string,
  options: SearchOptions,
  replacement: string,
): { content: string; replacedCount: number } {
  const pattern = buildPattern(options)
  if (pattern === null) return { content, replacedCount: 0 }
  let replacedCount = 0
  const lines = content.split('\n').map((lineText) => {
    let out = ''
    let cursor = 0
    for (const match of iterateMatches(lineText, pattern)) {
      out += lineText.slice(cursor, match.index)
      out += options.useRegex ? expandGroupRefs(match, replacement) : replacement
      cursor = match.index + (match.at(0) ?? '').length
      replacedCount += 1
    }
    return out + lineText.slice(cursor)
  })
  return { content: lines.join('\n'), replacedCount }
}
