import { describe, expect, it } from 'vitest'

import {
  INITIAL_EASE,
  initialReviewState,
  parseReviewState,
  review,
  serializeReviewState,
  type ReviewState,
} from './sm2'

describe('initialReviewState', () => {
  it('starts at ease 2.5, no interval, due today', () => {
    expect(initialReviewState('2026-07-21')).toEqual({
      ease: INITIAL_EASE,
      intervalDays: 0,
      repetitions: 0,
      due: '2026-07-21',
    })
  })
})

describe('review', () => {
  it('follows the canonical SM-2 progression for repeated grade 4', () => {
    const r1 = review(initialReviewState('2026-01-01'), 4, '2026-01-01')
    expect(r1).toEqual({ ease: 2.5, intervalDays: 1, repetitions: 1, due: '2026-01-02' })

    const r2 = review(r1, 4, '2026-01-02')
    expect(r2).toEqual({ ease: 2.5, intervalDays: 6, repetitions: 2, due: '2026-01-08' })

    const r3 = review(r2, 4, '2026-01-08')
    expect(r3).toEqual({ ease: 2.5, intervalDays: 15, repetitions: 3, due: '2026-01-23' })

    const r4 = review(r3, 4, '2026-01-23')
    expect(r4.intervalDays).toBe(38) // round(15 * 2.5)
    expect(r4.repetitions).toBe(4)
    expect(r4.due).toBe('2026-03-02')
  })

  it('resets repetitions and interval on failure, lowering ease', () => {
    const mature: ReviewState = { ease: 2.5, intervalDays: 15, repetitions: 3, due: '2026-01-23' }
    const failed = review(mature, 2, '2026-01-23')
    expect(failed.repetitions).toBe(0)
    expect(failed.intervalDays).toBe(1)
    expect(failed.due).toBe('2026-01-24')
    expect(failed.ease).toBeCloseTo(2.18, 10) // 2.5 + (0.1 - 3 * (0.08 + 3 * 0.02))
  })

  it('never drops ease below 1.3', () => {
    let state = initialReviewState('2026-01-01')
    for (let i = 0; i < 10; i += 1) state = review(state, 0, '2026-01-01')
    expect(state.ease).toBe(1.3)
  })

  it('increases ease on a perfect grade', () => {
    expect(review(initialReviewState('2026-01-01'), 5, '2026-01-01').ease).toBeCloseTo(2.6, 10)
  })

  it('computes due dates across month and year boundaries', () => {
    expect(review(initialReviewState('2026-12-31'), 3, '2026-12-31').due).toBe('2027-01-01')

    const yearSpan: ReviewState = { ease: 2.5, intervalDays: 6, repetitions: 2, due: '2026-12-20' }
    expect(review(yearSpan, 4, '2026-12-20').due).toBe('2027-01-04') // +15 days

    expect(review(initialReviewState('2026-01-31'), 3, '2026-01-31').due).toBe('2026-02-01')
  })
})

describe('serializeReviewState / parseReviewState', () => {
  it('round-trips state through frontmatter keys', () => {
    const state: ReviewState = { ease: 2.5, intervalDays: 15, repetitions: 3, due: '2026-01-23' }
    expect(parseReviewState(serializeReviewState(state))).toEqual(state)

    const floored: ReviewState = { ease: 1.3, intervalDays: 1, repetitions: 0, due: '2027-02-28' }
    expect(parseReviewState(serializeReviewState(floored))).toEqual(floored)
  })

  it('serializes ease rounded to 2 decimals as plain numbers and strings', () => {
    const serialized = serializeReviewState({
      ease: 2.1799999999999997,
      intervalDays: 1,
      repetitions: 0,
      due: '2026-01-24',
    })
    expect(serialized).toEqual({
      _review_ease: 2.18,
      _review_interval: 1,
      _review_reps: 0,
      _review_due: '2026-01-24',
    })
  })

  it('parses valid frontmatter and ignores extra keys', () => {
    const parsed = parseReviewState({
      _review_ease: 2.36,
      _review_interval: 6,
      _review_reps: 2,
      _review_due: '2026-02-14',
      title: 'unrelated',
    })
    expect(parsed).toEqual({ ease: 2.36, intervalDays: 6, repetitions: 2, due: '2026-02-14' })
  })

  it.each([
    ['missing ease', { _review_interval: 1, _review_reps: 0, _review_due: '2026-01-01' }],
    ['missing due', { _review_ease: 2.5, _review_interval: 1, _review_reps: 0 }],
    [
      'ease as string',
      { _review_ease: '2.5', _review_interval: 1, _review_reps: 0, _review_due: '2026-01-01' },
    ],
    [
      'non-finite interval',
      { _review_ease: 2.5, _review_interval: NaN, _review_reps: 0, _review_due: '2026-01-01' },
    ],
    [
      'impossible date',
      { _review_ease: 2.5, _review_interval: 1, _review_reps: 0, _review_due: '2026-02-30' },
    ],
    [
      'unpadded date',
      { _review_ease: 2.5, _review_interval: 1, _review_reps: 0, _review_due: '2026-1-5' },
    ],
    [
      'non-date string',
      { _review_ease: 2.5, _review_interval: 1, _review_reps: 0, _review_due: 'tomorrow' },
    ],
  ])('rejects %s', (_label, frontmatter) => {
    expect(parseReviewState(frontmatter)).toBeNull()
  })
})
