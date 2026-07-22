import type { VaultEntry } from '../../types'
import { findBrokenWikilinks, type NoteDoc } from '../similarity/similarityIndex'

/**
 * Agent legibility linter (fork feature #62): scores how easy the vault is for
 * AI agents to read — typed notes, resolvable links, structured long notes,
 * non-empty bodies.
 */
export interface AgentLintIssue {
  notePath: string
  noteTitle: string
  rule: 'missing-type' | 'broken-link' | 'huge-unstructured' | 'empty-note'
  detail: string
}

/** Result of {@link lintVaultForAgents}: 0-100 score plus the issues behind it. */
export interface AgentLintReport {
  /** 100 = perfectly agent-legible, 0 = every note has at least one issue. */
  score: number
  issues: AgentLintIssue[]
  /** Non-archived notes that were linted. */
  noteCount: number
}

const HUGE_NOTE_CHARS = 8000
const MIN_HEADINGS_FOR_HUGE = 3
const MIN_BODY_CHARS = 3
const FRONTMATTER = /^---[\s\S]*?---/

function issueFor(entry: VaultEntry, rule: AgentLintIssue['rule'], detail: string): AgentLintIssue {
  return { notePath: entry.path, noteTitle: entry.title, rule, detail }
}

function headingCount(content: string): number {
  return content.split('\n').filter((line) => line.startsWith('#')).length
}

function perNoteIssues(entry: VaultEntry, content: string): AgentLintIssue[] {
  const issues: AgentLintIssue[] = []
  if (entry.isA === null) {
    issues.push(issueFor(entry, 'missing-type', 'no type: in frontmatter'))
  }
  if (content.length > HUGE_NOTE_CHARS && headingCount(content) < MIN_HEADINGS_FOR_HUGE) {
    issues.push(issueFor(entry, 'huge-unstructured', 'long note without headings'))
  }
  if (content.replace(FRONTMATTER, '').trim().length < MIN_BODY_CHARS) {
    issues.push(issueFor(entry, 'empty-note', 'empty body'))
  }
  return issues
}

/**
 * Lint all non-archived notes for agent legibility.
 *
 * Score is 100 with no issues, otherwise `100 - 100 * issues / noteCount`
 * (rounded, floored at 0). Issues are sorted by rule then note title.
 */
export function lintVaultForAgents(docs: { entry: VaultEntry; content: string }[]): AgentLintReport {
  const live = docs.filter(({ entry }) => !entry.archived)
  const issues = live.flatMap(({ entry, content }) => perNoteIssues(entry, content))

  const titleByPath = new Map(live.map(({ entry }) => [entry.path, entry.title]))
  const noteDocs = live.map(({ entry, content }): NoteDoc => ({ path: entry.path, title: entry.title, text: content }))
  for (const { notePath, target } of findBrokenWikilinks(noteDocs)) {
    issues.push({
      notePath,
      noteTitle: titleByPath.get(notePath) ?? notePath,
      rule: 'broken-link',
      detail: `[[${target}]] resolves to nothing`,
    })
  }

  issues.sort((a, b) => a.rule.localeCompare(b.rule) || a.noteTitle.localeCompare(b.noteTitle))
  const noteCount = live.length
  const score =
    issues.length === 0 ? 100 : Math.max(0, Math.round(100 - (100 * issues.length) / Math.max(noteCount, 1)))
  return { score, issues, noteCount }
}
