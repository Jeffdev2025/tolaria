import { describe, expect, it } from 'vitest'
import type { VaultEntry } from '../../types'
import { buildWeeklyDigest, weeklyDigestTitle } from './digest'

// Tue 2026-07-21, noon local — window is [2026-07-15 00:00, 2026-07-22 00:00).
const TODAY = new Date(2026, 6, 21, 12, 0)
const DAY_MS = 24 * 60 * 60 * 1000
const daysAgo = (days: number): number => TODAY.getTime() - days * DAY_MS

function entry(title: string, overrides: Partial<VaultEntry> = {}): VaultEntry {
  return {
    path: `/vault/${title}.md`,
    filename: `${title}.md`,
    title,
    isA: null,
    archived: false,
    createdAt: null,
    modifiedAt: null,
    relationships: {},
    ...overrides,
  } as VaultEntry
}

function digest(entries: VaultEntry[]): string {
  return buildWeeklyDigest({ entries, today: TODAY })
}

// Keeps fixtures out of the Orphan section when a test targets another section.
const linkedOut = { relationships: { relatedTo: ['elsewhere'] } }

describe('buildWeeklyDigest — created and modified', () => {
  it('lists notes created within 7 days, newest first, and skips older or archived ones', () => {
    const output = digest([
      entry('Older inside', { createdAt: daysAgo(3), ...linkedOut }),
      entry('Newest', { createdAt: daysAgo(1), ...linkedOut }),
      entry('Outside window', { createdAt: daysAgo(8), ...linkedOut }),
      entry('Archived', { createdAt: daysAgo(1), archived: true }),
    ])

    expect(output).toContain('# Weekly Digest — 2026-07-21')
    expect(output).toContain('## Created this week\n- [[Newest]]\n- [[Older inside]]')
    expect(output).not.toContain('Outside window')
    expect(output).not.toContain('Archived')
  })

  it('lists modified notes newest first, excluding notes already in Created', () => {
    const output = digest([
      entry('Created and modified', { createdAt: daysAgo(2), modifiedAt: daysAgo(1), ...linkedOut }),
      entry('Touched recently', { createdAt: daysAgo(40), modifiedAt: daysAgo(2), ...linkedOut }),
      entry('Touched today', { createdAt: daysAgo(40), modifiedAt: daysAgo(0.5), ...linkedOut }),
      entry('Touched long ago', { createdAt: daysAgo(40), modifiedAt: daysAgo(9), ...linkedOut }),
    ])

    expect(output).toContain('## Modified this week\n- [[Touched today]]\n- [[Touched recently]]')
    expect(output).not.toContain('Touched long ago')
    const modifiedSection = output.slice(output.indexOf('## Modified'))
    expect(modifiedSection).not.toContain('Created and modified')
  })
})

describe('buildWeeklyDigest — orphan notes', () => {
  it('flags notes with no outgoing links and no incoming references', () => {
    const output = digest([
      entry('Truly orphan'),
      entry('Has outgoing', { relationships: { relatedTo: ['Somewhere'] } }),
      entry('Referenced by title'),
      entry('My-Stem-Note', { title: 'Pretty Title' }),
      entry('Hub', {
        relationships: { belongsTo: ['referenced BY title'], relatedTo: ['my-stem-note'] },
      }),
    ])

    expect(output).toContain('## Orphan notes\n- [[Truly orphan]]')
    expect(output).not.toContain('[[Has outgoing]]')
    expect(output).not.toContain('[[Referenced by title]]')
    expect(output).not.toContain('[[Pretty Title]]')
    expect(output).not.toContain('[[Hub]]')
  })

  it('does not let a self-reference rescue a note from orphanhood', () => {
    // Outgoing links disqualify anyway; the incoming check must ignore the note itself.
    const output = digest([
      entry('Loner'),
      entry('Other', { relationships: { relatedTo: ['Other'] } }),
    ])
    expect(output).toContain('- [[Loner]]')
  })

  it('sorts orphans by title and caps the list at 20', () => {
    const orphans = Array.from({ length: 25 }, (_, i) => entry(`Orphan ${String(i).padStart(2, '0')}`))
    const output = digest(orphans.reverse())

    expect(output).toContain('## Orphan notes\n- [[Orphan 00]]\n- [[Orphan 01]]')
    expect(output).toContain('[[Orphan 19]]')
    expect(output).not.toContain('[[Orphan 20]]')
  })
})

describe('buildWeeklyDigest — stale projects', () => {
  it('flags projects untouched for over 30 days, oldest first, with last-touched date', () => {
    const output = digest([
      entry('Fresh project', { isA: 'Project', modifiedAt: daysAgo(29), ...linkedOut }),
      entry('Stale project', { isA: 'Project', modifiedAt: daysAgo(31), ...linkedOut }),
      entry('Stalest project', { isA: 'Project', modifiedAt: daysAgo(60), ...linkedOut }),
      entry('Old note', { isA: 'Reference', modifiedAt: daysAgo(90), ...linkedOut }),
      entry('Archived project', { isA: 'Project', modifiedAt: daysAgo(90), archived: true }),
    ])

    expect(output).toContain(
      '## Stale projects\n- [[Stalest project]] — last touched 2026-05-22\n- [[Stale project]] — last touched 2026-06-20',
    )
    expect(output).not.toContain('Fresh project')
    expect(output).not.toContain('Old note')
    expect(output).not.toContain('Archived project')
  })
})

describe('buildWeeklyDigest — empty sections', () => {
  it('omits every empty section, keeping only the heading', () => {
    const linked = entry('Linked', { relationships: { belongsTo: ['Hub'] } })
    const hub = entry('Hub', { relationships: { relatedTo: ['Linked'] } })
    const output = digest([linked, hub])

    expect(output).toContain('# Weekly Digest — 2026-07-21')
    expect(output).not.toContain('## Created this week')
    expect(output).not.toContain('## Modified this week')
    expect(output).not.toContain('## Orphan notes')
    expect(output).not.toContain('## Stale projects')
  })
})

describe('weeklyDigestTitle', () => {
  it('uses the ISO 8601 week number', () => {
    expect(weeklyDigestTitle(new Date(2026, 0, 1))).toBe('Weekly Digest 2026-W01')
    expect(weeklyDigestTitle(new Date(2026, 6, 21))).toBe('Weekly Digest 2026-W30')
  })

  it('assigns year-boundary days to the ISO week-year of their Thursday', () => {
    // Mon 2024-12-30 belongs to 2025-W01 (its Thursday is 2025-01-02).
    expect(weeklyDigestTitle(new Date(2024, 11, 30))).toBe('Weekly Digest 2025-W01')
  })
})
