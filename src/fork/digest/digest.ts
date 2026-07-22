import type { VaultEntry } from '../../types'
import { dailyNoteTitle } from '../dailyNotes'

/**
 * Weekly digest (fork feature #8) — pure markdown builder, no React, no I/O.
 *
 * The orchestrator wires the command and saves the result as an ordinary note;
 * this module only turns the vault snapshot into markdown.
 */
export interface DigestInput {
  entries: readonly VaultEntry[]
  today: Date
}

const DAY_MS = 24 * 60 * 60 * 1000
const STALE_PROJECT_DAYS = 30
const ORPHAN_CAP = 20

function bullet(entry: VaultEntry): string {
  return `- [[${entry.title}]]`
}

function filenameStem(filename: string): string {
  return filename.toLowerCase().replace(/\.md$/, '')
}

/** Lowercase relationship target → paths of the entries linking to it. */
function collectReferences(entries: readonly VaultEntry[]): Map<string, string[]> {
  const referencedBy = new Map<string, string[]>()
  for (const source of entries) {
    for (const targets of Object.values(source.relationships)) {
      for (const target of targets) {
        const key = target.toLowerCase()
        const sources = referencedBy.get(key) ?? []
        sources.push(source.path)
        referencedBy.set(key, sources)
      }
    }
  }
  return referencedBy
}

function isOrphan(entry: VaultEntry, referencedBy: Map<string, string[]>): boolean {
  const hasOutgoing = Object.values(entry.relationships).some((targets) => targets.length > 0)
  if (hasOutgoing) return false

  const keys = [entry.title.toLowerCase(), filenameStem(entry.filename)]
  return !keys.some((key) => (referencedBy.get(key) ?? []).some((path) => path !== entry.path))
}

/** `Weekly Digest YYYY-Www` for the ISO 8601 week containing `today` (local time). */
export function weeklyDigestTitle(today: Date): string {
  // ISO 8601: a date belongs to the week of its Thursday; Jan 4 is always in week 1.
  const thursday = new Date(today.getFullYear(), today.getMonth(), today.getDate())
  thursday.setDate(thursday.getDate() - ((thursday.getDay() + 6) % 7) + 3)
  const week1Thursday = new Date(thursday.getFullYear(), 0, 4)
  week1Thursday.setDate(week1Thursday.getDate() - ((week1Thursday.getDay() + 6) % 7) + 3)
  const week = 1 + Math.round((thursday.getTime() - week1Thursday.getTime()) / (7 * DAY_MS))
  return `Weekly Digest ${thursday.getFullYear()}-W${String(week).padStart(2, '0')}`
}

/**
 * Markdown digest of the last 7 days: notes created and modified this week,
 * orphan notes, and stale projects. Empty sections are omitted entirely.
 */
export function buildWeeklyDigest({ entries, today }: DigestInput): string {
  const live = entries.filter((entry) => !entry.archived)
  const endOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1).getTime()
  const weekStart = endOfToday - 7 * DAY_MS
  const inWeek = (at: number | null): boolean => at !== null && at >= weekStart && at < endOfToday

  const created = live
    .filter((entry) => inWeek(entry.createdAt))
    .sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0))
  const createdPaths = new Set(created.map((entry) => entry.path))
  const modified = live
    .filter((entry) => inWeek(entry.modifiedAt) && !createdPaths.has(entry.path))
    .sort((a, b) => (b.modifiedAt ?? 0) - (a.modifiedAt ?? 0))

  const referencedBy = collectReferences(entries)
  const orphans = live
    .filter((entry) => isOrphan(entry, referencedBy))
    .sort((a, b) => a.title.localeCompare(b.title))
    .slice(0, ORPHAN_CAP)

  const staleCutoff = today.getTime() - STALE_PROJECT_DAYS * DAY_MS
  const stale = live
    .filter((entry) => entry.isA === 'Project' && entry.modifiedAt !== null && entry.modifiedAt < staleCutoff)
    .sort((a, b) => (a.modifiedAt ?? 0) - (b.modifiedAt ?? 0))

  const lines = [`# Weekly Digest — ${dailyNoteTitle(today)}`]
  const section = (header: string, bullets: string[]): void => {
    if (bullets.length > 0) lines.push('', `## ${header}`, ...bullets)
  }
  section('Created this week', created.map(bullet))
  section('Modified this week', modified.map(bullet))
  section('Orphan notes', orphans.map(bullet))
  section(
    'Stale projects',
    stale.map((entry) => `${bullet(entry)} — last touched ${dailyNoteTitle(new Date(entry.modifiedAt ?? 0))}`),
  )
  return `${lines.join('\n')}\n`
}
