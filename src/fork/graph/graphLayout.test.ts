import { describe, expect, it } from 'vitest'
import { runForceLayout } from './graphLayout'

const nodes = (ids: string[]) => ids.map((id) => ({ id, title: id, type: null, degree: 0 }))

describe('runForceLayout', () => {
  it('is deterministic for a given seed', () => {
    const input = nodes(['a', 'b', 'c'])
    const edges = [{ source: 'a', target: 'b' }]

    const first = runForceLayout(input, edges, { seed: 7 })
    const second = runForceLayout(input, edges, { seed: 7 })

    expect(first).toEqual(second)
  })

  it('places linked nodes closer than unlinked ones', () => {
    const input = nodes(['a', 'b', 'lone'])
    const edges = [{ source: 'a', target: 'b' }]
    const layout = runForceLayout(input, edges, { seed: 1 })

    const distance = (p: string, q: string) => {
      const a = layout.get(p)
      const b = layout.get(q)
      if (!a || !b) throw new Error('missing node position')
      return Math.hypot(a.x - b.x, a.y - b.y)
    }

    expect(distance('a', 'b')).toBeLessThan(distance('a', 'lone'))
    expect(distance('a', 'b')).toBeLessThan(distance('b', 'lone'))
  })

  it('keeps every node inside the unit square', () => {
    const input = nodes(Array.from({ length: 60 }, (_, i) => `n${i}`))
    const edges = input.slice(1).map((node, i) => ({ source: `n${i}`, target: node.id }))
    const layout = runForceLayout(input, edges, { seed: 3 })

    for (const { x, y } of layout.values()) {
      expect(x).toBeGreaterThanOrEqual(0)
      expect(x).toBeLessThanOrEqual(1)
      expect(y).toBeGreaterThanOrEqual(0)
      expect(y).toBeLessThanOrEqual(1)
    }
  })

  it('separates disconnected nodes instead of stacking them', () => {
    const layout = runForceLayout(nodes(['a', 'b']), [], { seed: 5 })
    const a = layout.get('a')
    const b = layout.get('b')
    if (!a || !b) throw new Error('missing node position')

    expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(0.05)
  })
})
