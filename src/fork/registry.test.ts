import { beforeEach, describe, expect, it, vi } from 'vitest'
import { trackEvent } from '../lib/telemetry'
import type { VaultEntry } from '../types'
import { DAILY_NOTE_TYPE } from './dailyNotes'

vi.mock('../lib/telemetry', () => ({ trackEvent: vi.fn() }))
import { forkFlagsStore, isForkFeatureEnabled } from './flags'
import { forkPinsStore } from './pins'
import { buildForkCommands, type ForkCommandContext } from './registry'

function entry(title: string): VaultEntry {
  return { path: `/vault/${title}.md`, filename: `${title}.md`, title, archived: false } as VaultEntry
}

function context(overrides: Partial<ForkCommandContext> = {}): ForkCommandContext {
  return {
    entries: [],
    activeNoteTitle: null,
    activePath: null,
    now: () => new Date(2026, 6, 21),
    locale: 'en',
    onCreateNoteWithTitle: vi.fn(),
    onOpenNote: vi.fn(),
    ...overrides,
  }
}

function run(commands: ReturnType<typeof buildForkCommands>, id: string): void {
  const command = commands.find((candidate) => candidate.id === id)
  expect(command, `command ${id} is missing`).toBeDefined()
  command?.execute()
}

describe('buildForkCommands — daily notes', () => {
  beforeEach(() => {
    localStorage.clear()
    forkFlagsStore.replaceSnapshot({})
  })

  it('creates today\'s note when it does not exist yet', () => {
    const config = context()
    run(buildForkCommands(config), 'fork-daily-today')

    expect(config.onCreateNoteWithTitle).toHaveBeenCalledWith('2026-07-21', DAILY_NOTE_TYPE)
    expect(config.onOpenNote).not.toHaveBeenCalled()
  })

  it('opens today\'s note instead of creating a duplicate', () => {
    const today = entry('2026-07-21')
    const config = context({ entries: [today] })
    run(buildForkCommands(config), 'fork-daily-today')

    expect(config.onOpenNote).toHaveBeenCalledWith(today)
    expect(config.onCreateNoteWithTitle).not.toHaveBeenCalled()
  })

  it('steps from the active daily note, not from today', () => {
    const config = context({ activeNoteTitle: '2026-01-01' })
    run(buildForkCommands(config), 'fork-daily-previous')

    expect(config.onCreateNoteWithTitle).toHaveBeenCalledWith('2025-12-31', DAILY_NOTE_TYPE)
  })

  it('steps from today when the active note is not a daily note', () => {
    const config = context({ activeNoteTitle: 'Some meeting' })
    run(buildForkCommands(config), 'fork-daily-next')

    expect(config.onCreateNoteWithTitle).toHaveBeenCalledWith('2026-07-22', DAILY_NOTE_TYPE)
  })

  it('hides daily note commands when the feature flag is off', () => {
    forkFlagsStore.replaceSnapshot({ dailyNotes: false })
    const ids = buildForkCommands(context()).map((command) => command.id)

    expect(ids).not.toContain('fork-daily-today')
  })

  it('emits one safe analytics event per daily note command', () => {
    vi.mocked(trackEvent).mockClear()
    run(buildForkCommands(context()), 'fork-daily-today')
    expect(trackEvent).toHaveBeenCalledExactlyOnceWith('fork_daily_note', { action: 'created', origin: 'today' })

    vi.mocked(trackEvent).mockClear()
    run(buildForkCommands(context({ entries: [entry('2026-07-20')] })), 'fork-daily-previous')
    expect(trackEvent).toHaveBeenCalledExactlyOnceWith('fork_daily_note', { action: 'opened', origin: 'previous' })
  })

  it('localizes labels', () => {
    const labels = buildForkCommands(context({ locale: 'fr-FR' })).map((command) => command.label)
    expect(labels).toContain('Note du jour')
  })
})

describe('buildForkCommands — surfaces', () => {
  beforeEach(() => {
    localStorage.clear()
    forkFlagsStore.replaceSnapshot({})
  })

  it('exposes graph, tasks and audit commands regardless of the active note', () => {
    const ids = buildForkCommands(context()).map((command) => command.id)
    expect(ids).toEqual(expect.arrayContaining(['fork-graph-open', 'fork-tasks-open', 'fork-audit-open']))
  })

  it('disables similar-notes without an active note and enables it with one', () => {
    const without = buildForkCommands(context()).find((command) => command.id === 'fork-similar-open')
    expect(without?.enabled).toBe(false)

    const withNote = buildForkCommands(context({ activeNoteTitle: 'Alpha' })).find((command) => command.id === 'fork-similar-open')
    expect(withNote?.enabled).toBe(true)
  })

  it('hides a surface command when its flag is off', () => {
    forkFlagsStore.replaceSnapshot({ graphView: false })
    const ids = buildForkCommands(context()).map((command) => command.id)
    expect(ids).not.toContain('fork-graph-open')
  })
})

describe('buildForkCommands — pinned notes', () => {
  beforeEach(() => {
    localStorage.clear()
    forkFlagsStore.replaceSnapshot({})
    forkPinsStore.replaceSnapshot([])
  })

  it('pins the active note and lists an open command for it', () => {
    const alpha = entry('Alpha')
    const config = context({ entries: [alpha], activePath: alpha.path, activeNoteTitle: 'Alpha' })

    run(buildForkCommands(config), 'fork-pin-toggle')
    expect(forkPinsStore.getSnapshot()).toEqual([alpha.path])

    const commands = buildForkCommands(config)
    expect(commands.find((command) => command.id === 'fork-pin-toggle')?.label).toBe('Unpin Note')

    run(commands, `fork-pin-open-${alpha.path}`)
    expect(config.onOpenNote).toHaveBeenCalledWith(alpha)
  })

  it('skips pinned paths that no longer exist in the vault', () => {
    forkPinsStore.replaceSnapshot(['/v/ghost.md'])
    const ids = buildForkCommands(context()).map((command) => command.id)
    expect(ids).not.toContain('fork-pin-open-/v/ghost.md')
  })
})

describe('buildForkCommands — feature flags', () => {
  beforeEach(() => {
    localStorage.clear()
    forkFlagsStore.replaceSnapshot({})
  })

  it('always exposes a toggle per fork feature, even when disabled', () => {
    forkFlagsStore.replaceSnapshot({ dailyNotes: false })
    const commands = buildForkCommands(context())
    const toggle = commands.find((command) => command.id === 'fork-flag-dailyNotes')

    expect(toggle?.label).toBe('Enable Daily Notes (Fork)')
    toggle?.execute()
    expect(isForkFeatureEnabled('dailyNotes')).toBe(true)
  })
})
