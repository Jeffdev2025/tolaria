import type { VaultEntry } from '../../types'

/**
 * Append-and-review stream (fork feature #60) — pure text logic, no React, no I/O.
 *
 * One 'Stream' note is the zero-friction capture target: lines are appended as
 * timestamped bullets, then reviewed later (promoted elsewhere or deleted).
 */
export const STREAM_NOTE_TITLE = 'Stream'

/** The live Stream note, matched by note title then by filename. */
export function findStreamNote(entries: readonly VaultEntry[]): VaultEntry | undefined {
  const candidates = entries.filter((entry) => !entry.archived)
  return candidates.find((entry) => entry.title === STREAM_NOTE_TITLE)
    ?? candidates.find((entry) => entry.filename === `${STREAM_NOTE_TITLE}.md`)
}

/** A captured stream bullet and its 1-indexed line number in the note. */
export interface StreamLine {
  line: number
  text: string
}

/**
 * Appends `- ${timestamp} ${line}` plus a trailing newline to `content`,
 * inserting a line break first when `content` does not already end with one.
 * The caller formats `timestamp` (e.g. `2026-07-21 14:30`).
 */
export function appendLine(content: string, line: string, timestamp: string): string {
  const bullet = `- ${timestamp} ${line}\n`
  if (content === '') return bullet
  return content.endsWith('\n') ? `${content}${bullet}` : `${content}\n${bullet}`
}

// ponytail: fence = line starting with ``` or ~~~, closed by the same marker
// (mirrors tasks/taskIndex.ts). Ignores CommonMark fence-length rules.
const FENCE_PATTERN = /^\s*(```|~~~)/
const BULLET_PATTERN = /^- (.*)$/

/** Bullet lines (`- …`) outside fenced code blocks, in file order. */
export function parseStreamLines(content: string): StreamLine[] {
  const lines: StreamLine[] = []
  let openFence: string | null = null

  for (const [index, lineText] of content.split('\n').entries()) {
    const fence = FENCE_PATTERN.exec(lineText)
    if (fence) {
      const [, marker] = fence
      if (openFence === null) openFence = marker
      else if (openFence === marker) openFence = null
      continue
    }
    if (openFence !== null) continue

    const bullet = BULLET_PATTERN.exec(lineText)
    if (bullet) {
      const [, text] = bullet
      lines.push({ line: index + 1, text })
    }
  }

  return lines
}

/** Removes the 1-indexed `lineNumber` from `content`; out of range is a no-op. */
export function removeStreamLine(content: string, lineNumber: number): string {
  const lines = content.split('\n')
  if (!Number.isInteger(lineNumber) || lineNumber < 1 || lineNumber > lines.length) return content
  lines.splice(lineNumber - 1, 1)
  return lines.join('\n')
}
