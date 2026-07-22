import type { GraphEdge, GraphNode } from './graphData'

/**
 * Seeded force-directed layout (fork feature #12). Fruchterman–Reingold style:
 * pairwise repulsion, spring attraction along edges, cooling, then a normalize
 * pass into the unit square. Deterministic for a given seed so tests and
 * reopened graphs are stable.
 *
 * ponytail: O(n²) repulsion per iteration — fine to a few thousand notes.
 * Switch to a Barnes-Hut quadtree if vaults above that feel sluggish.
 */
export interface GraphPosition {
  x: number
  y: number
}

interface LayoutOptions {
  seed: number
  iterations?: number
}

/** mulberry32 — tiny deterministic PRNG, plenty for scatter placement. */
function createRandom(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function runForceLayout(
  nodes: readonly GraphNode[],
  edges: readonly GraphEdge[],
  { seed, iterations = 120 }: LayoutOptions,
): Map<string, GraphPosition> {
  const count = nodes.length
  const positions = new Map<string, GraphPosition>()
  if (count === 0) return positions

  const random = createRandom(seed)
  const xs = new Float64Array(count)
  const ys = new Float64Array(count)
  const indexOf = new Map<string, number>()
  nodes.forEach((node, i) => {
    indexOf.set(node.id, i)
    xs[i] = random()
    ys[i] = random()
  })

  const springs = edges
    .map((edge) => [indexOf.get(edge.source), indexOf.get(edge.target)] as const)
    .filter((pair): pair is readonly [number, number] => pair[0] !== undefined && pair[1] !== undefined)

  const area = 1
  const k = Math.sqrt(area / count)
  const dxs = new Float64Array(count)
  const dys = new Float64Array(count)

  for (let iteration = 0; iteration < iterations; iteration += 1) {
    dxs.fill(0)
    dys.fill(0)

    for (let i = 0; i < count; i += 1) {
      for (let j = i + 1; j < count; j += 1) {
        let dx = xs[i] - xs[j]
        let dy = ys[i] - ys[j]
        let distance = Math.hypot(dx, dy)
        if (distance < 1e-6) {
          // Coincident nodes: nudge apart deterministically.
          dx = (random() - 0.5) * 1e-3
          dy = (random() - 0.5) * 1e-3
          distance = Math.hypot(dx, dy)
        }
        const repulsion = (k * k) / distance
        dxs[i] += (dx / distance) * repulsion
        dys[i] += (dy / distance) * repulsion
        dxs[j] -= (dx / distance) * repulsion
        dys[j] -= (dy / distance) * repulsion
      }
    }

    for (const [a, b] of springs) {
      const dx = xs[a] - xs[b]
      const dy = ys[a] - ys[b]
      const distance = Math.max(Math.hypot(dx, dy), 1e-6)
      const attraction = (distance * distance) / k
      dxs[a] -= (dx / distance) * attraction
      dys[a] -= (dy / distance) * attraction
      dxs[b] += (dx / distance) * attraction
      dys[b] += (dy / distance) * attraction
    }

    // Linear cooling caps how far a node may travel this iteration.
    const temperature = 0.1 * (1 - iteration / iterations)
    for (let i = 0; i < count; i += 1) {
      const magnitude = Math.max(Math.hypot(dxs[i], dys[i]), 1e-6)
      const step = Math.min(magnitude, temperature)
      xs[i] += (dxs[i] / magnitude) * step
      ys[i] += (dys[i] / magnitude) * step
    }
  }

  // Normalize into the unit square with a small margin so labels stay visible.
  let minX = Infinity
  let maxX = -Infinity
  let minY = Infinity
  let maxY = -Infinity
  for (let i = 0; i < count; i += 1) {
    minX = Math.min(minX, xs[i])
    maxX = Math.max(maxX, xs[i])
    minY = Math.min(minY, ys[i])
    maxY = Math.max(maxY, ys[i])
  }
  const spanX = Math.max(maxX - minX, 1e-6)
  const spanY = Math.max(maxY - minY, 1e-6)
  const margin = 0.04
  const scale = 1 - margin * 2
  nodes.forEach((node, i) => {
    positions.set(node.id, {
      x: margin + ((xs[i] - minX) / spanX) * scale,
      y: margin + ((ys[i] - minY) / spanY) * scale,
    })
  })
  return positions
}
