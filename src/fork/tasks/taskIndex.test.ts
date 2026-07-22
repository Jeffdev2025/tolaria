import { describe, expect, it } from 'vitest'
import { buildTaskIndex, extractTasks, type VaultTask } from './taskIndex'

function task(overrides: Partial<VaultTask>): VaultTask {
  return {
    notePath: '/vault/Note.md',
    noteTitle: 'Note',
    line: 1,
    text: 'a task',
    done: false,
    due: null,
    ...overrides,
  }
}

describe('extractTasks', () => {
  it('matches -, * and + markers, x/X states, and indentation', () => {
    const markdown = [
      '- [ ] plain',
      '* [x] starred done',
      '+ [X] plus done',
      '    - [ ] indented',
      '- not a checkbox',
      '-[ ] missing space',
    ].join('\n')

    const tasks = extractTasks('/vault/Note.md', 'Note', markdown)

    expect(tasks).toEqual([
      task({ line: 1, text: 'plain' }),
      task({ line: 2, text: 'starred done', done: true }),
      task({ line: 3, text: 'plus done', done: true }),
      task({ line: 4, text: 'indented' }),
    ])
  })

  it('ignores checkboxes inside fenced code blocks, including tagged fences', () => {
    const markdown = [
      '- [ ] before',
      '```markdown',
      '- [ ] inside backtick fence',
      '```',
      '~~~',
      '- [ ] inside tilde fence',
      '~~~',
      '- [ ] after',
    ].join('\n')

    const tasks = extractTasks('/vault/Note.md', 'Note', markdown)

    expect(tasks.map((entry) => entry.text)).toEqual(['before', 'after'])
    expect(tasks.map((entry) => entry.line)).toEqual([1, 8])
  })

  it('parses and strips due tokens in all three shapes', () => {
    const markdown = [
      '- [ ] pay rent due:2026-07-30',
      '- [ ] call due: 2026-08-01 the plumber',
      '- [ ] ship 📅 2026-07-25 the fix',
    ].join('\n')

    const tasks = extractTasks('/vault/Note.md', 'Note', markdown)

    expect(tasks).toEqual([
      task({ line: 1, text: 'pay rent', due: '2026-07-30' }),
      task({ line: 2, text: 'call the plumber', due: '2026-08-01' }),
      task({ line: 3, text: 'ship the fix', due: '2026-07-25' }),
    ])
  })

  it('keeps due null and the text intact for invalid calendar dates', () => {
    const markdown = ['- [ ] impossible due:2026-02-30', '- [ ] bad month due:2026-13-01'].join('\n')

    const tasks = extractTasks('/vault/Note.md', 'Note', markdown)

    expect(tasks).toEqual([
      task({ line: 1, text: 'impossible due:2026-02-30' }),
      task({ line: 2, text: 'bad month due:2026-13-01' }),
    ])
  })

  it('accepts leap-day dues and returns an empty list for task-free markdown', () => {
    expect(extractTasks('/vault/Note.md', 'Note', '- [ ] leap due:2028-02-29')).toEqual([
      task({ text: 'leap', due: '2028-02-29' }),
    ])
    expect(extractTasks('/vault/Note.md', 'Note', '# Just a heading\n\nProse only.')).toEqual([])
  })
})

describe('buildTaskIndex', () => {
  const today = '2026-07-21'

  it('buckets open tasks by due date relative to today and drops done ones', () => {
    const done = task({ text: 'done', done: true, due: '2026-07-01' })
    const overdue = task({ text: 'overdue', due: '2026-07-10' })
    const dueToday = task({ text: 'today', due: today })
    const upcoming = task({ text: 'upcoming', due: '2026-08-01' })
    const undated = task({ text: 'undated' })

    const index = buildTaskIndex([done, upcoming, undated, dueToday, overdue], today)

    expect(index.open).toEqual([overdue, dueToday, upcoming, undated])
    expect(index.overdue).toEqual([overdue])
    expect(index.today).toEqual([dueToday])
    expect(index.upcoming).toEqual([upcoming])
    expect(index.noDue).toEqual([undated])
  })

  it('sorts buckets by due, then note title, then line; noDue by title then line', () => {
    const tasks = [
      task({ noteTitle: 'Zeta', line: 4, due: '2026-08-02' }),
      task({ noteTitle: 'Alpha', line: 9, due: '2026-08-01' }),
      task({ noteTitle: 'Beta', line: 2, due: '2026-08-01' }),
      task({ noteTitle: 'Alpha', line: 3, due: '2026-08-01' }),
      task({ noteTitle: 'Beta', line: 5 }),
      task({ noteTitle: 'Alpha', line: 7 }),
    ]

    const index = buildTaskIndex(tasks, today)

    expect(index.upcoming.map((entry) => [entry.due, entry.noteTitle, entry.line])).toEqual([
      ['2026-08-01', 'Alpha', 3],
      ['2026-08-01', 'Alpha', 9],
      ['2026-08-01', 'Beta', 2],
      ['2026-08-02', 'Zeta', 4],
    ])
    expect(index.noDue.map((entry) => [entry.noteTitle, entry.line])).toEqual([
      ['Alpha', 7],
      ['Beta', 5],
    ])
    expect(index.open.map((entry) => entry.noteTitle)).toEqual(['Alpha', 'Alpha', 'Beta', 'Zeta', 'Alpha', 'Beta'])
  })

  it('does not mutate the input array', () => {
    const first = task({ due: '2026-08-01' })
    const second = task({ due: '2026-07-01' })
    const input = [first, second]

    buildTaskIndex(input, today)

    expect(input).toEqual([first, second])
  })
})
