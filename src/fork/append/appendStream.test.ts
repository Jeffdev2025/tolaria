import { describe, expect, it } from 'vitest'
import type { VaultEntry } from '../../types'
import { appendLine, findStreamNote, parseStreamLines, removeStreamLine, STREAM_NOTE_TITLE } from './appendStream'

function entry(title: string, overrides: Partial<VaultEntry> = {}): VaultEntry {
  return { path: `/v/${title}.md`, filename: `${title}.md`, title, archived: false, modifiedAt: 1, ...overrides } as VaultEntry
}

describe('findStreamNote', () => {
  it('prefers the live note titled Stream, falls back to Stream.md, skips archived', () => {
    const byTitle = entry(STREAM_NOTE_TITLE)
    const byFile = entry('Capture stream', { filename: 'Stream.md', path: '/v/other/Stream.md' })

    expect(findStreamNote([entry('Plan'), byFile, byTitle])).toBe(byTitle)
    expect(findStreamNote([entry('Plan'), byFile])).toBe(byFile)
    expect(findStreamNote([entry(STREAM_NOTE_TITLE, { archived: true })])).toBeUndefined()
    expect(findStreamNote([entry('Plan')])).toBeUndefined()
  })
})

describe('appendLine', () => {
  it('starts an empty note with a single timestamped bullet', () => {
    expect(appendLine('', 'call mom', '2026-07-21 14:30')).toBe('- 2026-07-21 14:30 call mom\n')
  })

  it('appends directly after content ending with a newline', () => {
    expect(appendLine('- 2026-07-20 09:00 old\n', 'new idea', '2026-07-21 14:30'))
      .toBe('- 2026-07-20 09:00 old\n- 2026-07-21 14:30 new idea\n')
  })

  it('adds the missing line break when content has no trailing newline', () => {
    expect(appendLine('# Stream', 'new idea', '2026-07-21 14:30'))
      .toBe('# Stream\n- 2026-07-21 14:30 new idea\n')
  })
})

describe('parseStreamLines', () => {
  it('returns bullet lines with 1-indexed positions, skipping fences and non-bullets', () => {
    const content = '# Stream\n- one\n```\n- inside fence\n```\nplain text\n- two\n  - indented\n'
    expect(parseStreamLines(content)).toEqual([
      { line: 2, text: 'one' },
      { line: 7, text: 'two' },
    ])
  })

  it('returns no lines for content without bullets', () => {
    expect(parseStreamLines('just prose\n')).toEqual([])
  })
})

describe('removeStreamLine', () => {
  it('removes exactly the addressed middle line', () => {
    expect(removeStreamLine('- a\n- b\n- c\n', 2)).toBe('- a\n- c\n')
  })

  it('is a no-op when the line number is out of range', () => {
    const content = '- a\n- b\n'
    expect(removeStreamLine(content, 0)).toBe(content)
    expect(removeStreamLine(content, 99)).toBe(content)
  })
})
