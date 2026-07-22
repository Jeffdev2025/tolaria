import { describe, expect, it } from 'vitest'
import { buildHabitMatrix, extractHabitLogs, type HabitLog } from './habits'

const DAY = '2026-07-21'

describe('extractHabitLogs', () => {
  it('parses habit lines, lowercasing names and trimming values', () => {
    const logs = extractHabitLogs(DAY, 'Sport::  30 min \nplain prose\nMeditation :: YES')
    expect(logs).toEqual([
      { habit: 'sport', date: DAY, value: '30 min', done: true },
      { habit: 'meditation', date: DAY, value: 'YES', done: true },
    ])
  })

  it('ignores habit lines inside fenced code blocks', () => {
    const content = '```js\nfake:: yes\n```\nreal:: yes'
    expect(extractHabitLogs(DAY, content).map((log) => log.habit)).toEqual(['real'])
  })

  it('marks done for done-words and positive leading numbers only', () => {
    const doneOf = (value: string): boolean => extractHabitLogs(DAY, `habit:: ${value}`)[0].done
    expect(doneOf('x')).toBe(true)
    expect(doneOf('✅')).toBe(true)
    expect(doneOf('oui')).toBe(true)
    expect(doneOf('TRUE')).toBe(true)
    expect(doneOf('2.5 km')).toBe(true)
    expect(doneOf('0')).toBe(false)
    expect(doneOf('no')).toBe(false)
    expect(doneOf('skipped')).toBe(false)
  })

  it('returns [] when the daily note title is not a real calendar date', () => {
    expect(extractHabitLogs('2026-02-30', 'sport:: yes')).toEqual([])
    expect(extractHabitLogs('Cooking', 'sport:: yes')).toEqual([])
  })
})

describe('buildHabitMatrix', () => {
  const log = (habit: string, date: string): HabitLog => ({ habit, date, value: 'yes', done: true })

  it('builds ascending days ending today, across month boundaries', () => {
    const matrix = buildHabitMatrix([], '2026-03-02', 4)
    expect(matrix.days).toEqual(['2026-02-27', '2026-02-28', '2026-03-01', '2026-03-02'])
    expect(matrix.habits).toEqual([])
  })

  it('sorts unique habits and keys cells by habit|date', () => {
    const logs = [log('sport', '2026-07-20'), log('lecture', DAY), log('sport', DAY)]
    const matrix = buildHabitMatrix(logs, DAY, 3)
    expect(matrix.habits).toEqual(['lecture', 'sport'])
    expect(matrix.cells.get('sport|2026-07-20')).toEqual(log('sport', '2026-07-20'))
    expect(matrix.cells.get('lecture|2026-07-20')).toBeUndefined()
  })
})
