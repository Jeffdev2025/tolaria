import { describe, expect, it } from 'vitest'
import { containsTemplateVariables, expandTemplateVariables, type TemplateContext } from './templateVariables'

// 2026-07-21 is a Tuesday; 09:05 exercises zero-padding.
const context: TemplateContext = { title: 'My Note', now: new Date(2026, 6, 21, 9, 5) }

function expand(template: string, overrides: Partial<TemplateContext> = {}): string {
  return expandTemplateVariables(template, { ...context, ...overrides })
}

describe('expandTemplateVariables', () => {
  it('expands each supported placeholder', () => {
    expect(expand('{{title}}')).toBe('My Note')
    expect(expand('{{date}}')).toBe('2026-07-21')
    expect(expand('{{time}}')).toBe('09:05')
    expect(expand('{{datetime}}')).toBe('2026-07-21 09:05')
    expect(expand('{{year}}')).toBe('2026')
    expect(expand('{{month}}')).toBe('07')
    expect(expand('{{day}}')).toBe('21')
    expect(expand('{{weekday}}')).toBe('tuesday')
  })

  it('zero-pads month, day, hour, and minute', () => {
    expect(expand('{{date}} {{time}}', { now: new Date(2026, 2, 4, 8, 3) })).toBe('2026-03-04 08:03')
  })

  it('shifts {{date+Nd}} across month and year boundaries', () => {
    expect(expand('{{date+7d}}', { now: new Date(2026, 11, 28, 12, 0) })).toBe('2027-01-04')
  })

  it('shifts {{date-Nd}} backwards across a month boundary', () => {
    expect(expand('{{date-1d}}', { now: new Date(2026, 2, 1, 12, 0) })).toBe('2026-02-28')
  })

  it('matches placeholder names case-insensitively', () => {
    expect(expand('{{DATE}}')).toBe('2026-07-21')
    expect(expand('{{Title}}')).toBe('My Note')
  })

  it('allows spaces inside the braces', () => {
    expect(expand('{{ date }}')).toBe('2026-07-21')
  })

  it('leaves unknown placeholders untouched', () => {
    expect(expand('{{custom}} and {{foo}}')).toBe('{{custom}} and {{foo}}')
  })

  it('expands every occurrence, mixed with unknown ones', () => {
    expect(expand('# {{title}}\n{{date}} — {{date}} {{custom}}'))
      .toBe('# My Note\n2026-07-21 — 2026-07-21 {{custom}}')
  })
})

describe('containsTemplateVariables', () => {
  it('is true when at least one known placeholder is present', () => {
    expect(containsTemplateVariables('Created {{date}}')).toBe(true)
    expect(containsTemplateVariables('{{ TITLE }}')).toBe(true)
    expect(containsTemplateVariables('{{date+3d}}')).toBe(true)
  })

  it('is false for plain text and unknown placeholders', () => {
    expect(containsTemplateVariables('no variables here')).toBe(false)
    expect(containsTemplateVariables('{{custom}}')).toBe(false)
    expect(containsTemplateVariables('')).toBe(false)
  })
})
