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

interface Body {
  id: string
  x: number
  y: number
  dx: number
  dy: number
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

function applyRepulsion(bodies: Body[], k: number, random: () => number): void {
  for (const [i, first] of bodies.entries()) {
    for (const [j, second] of bodies.entries()) {
      if (j <= i) continue
      let dx = first.x - second.x
      let dy = first.y - second.y
      let distance = Math.hypot(dx, dy)
      if (distance < 1e-6) {
        // Coincident nodes: nudge apart deterministically.
        dx = (random() - 0.5) * 1e-3
        dy = (random() - 0.5) * 1e-3
        distance = Math.hypot(dx, dy)
      }
      const repulsion = (k * k) / distance
      first.dx += (dx / distance) * repulsion
      first.dy += (dy / distance) * repulsion
      second.dx -= (dx / distance) * repulsion
      second.dy -= (dy / distance) * repulsion
    }
  }
}

function applyAttraction(springs: readonly [Body, Body][], k: number): void {
  for (const [a, b] of springs) {
    const dx = a.x - b.x
    const dy = a.y - b.y
    const distance = Math.max(Math.hypot(dx, dy), 1e-6)
    const attraction = (distance * distance) / k
    a.dx -= (dx / distance) * attraction
    a.dy -= (dy / distance) * attraction
    b.dx += (dx / distance) * attraction
    b.dy += (dy / distance) * attraction
  }
}

function applyDisplacement(bodies: Body[], temperature: number): void {
  for (const body of bodies) {
    const magnitude = Math.max(Math.hypot(body.dx, body.dy), 1e-6)
    const step = Math.min(magnitude, temperature)
    body.x += (body.dx / magnitude) * step
    body.y += (body.dy / magnitude) * step
    body.dx = 0
    body.dy = 0
  }
}

/** Normalizes into the unit square with a small margin so labels stay visible. */
function normalizedPositions(bodies: Body[]): Map<string, GraphPosition> {
  let minX = Infinity
  let maxX = -Infinity
  let minY = Infinity
  let maxY = -Infinity
  for (const body of bodies) {
    minX = Math.min(minX, body.x)
    maxX = Math.max(maxX, body.x)
    minY = Math.min(minY, body.y)
    maxY = Math.max(maxY, body.y)
  }
  const spanX = Math.max(maxX - minX, 1e-6)
  const spanY = Math.max(maxY - minY, 1e-6)
  const margin = 0.04
  const scale = 1 - margin * 2
  return new Map(bodies.map((body) => [body.id, {
    x: margin + ((body.x - minX) / spanX) * scale,
    y: margin + ((body.y - minY) / spanY) * scale,
  }]))
}

export function runForceLayout(
  nodes: readonly GraphNode[],
  edges: readonly GraphEdge[],
  { seed, iterations = 120 }: LayoutOptions,
): Map<string, GraphPosition> {
  if (nodes.length === 0) return new Map()

  const random = createRandom(seed)
  const bodies = nodes.map((node): Body => ({ id: node.id, x: random(), y: random(), dx: 0, dy: 0 }))
  const bodyById = new Map(bodies.map((body) => [body.id, body]))
  const springs = edges
    .map((edge) => [bodyById.get(edge.source), bodyById.get(edge.target)])
    .filter((pair): pair is [Body, Body] => pair.every((body) => body !== undefined))

  const k = Math.sqrt(1 / bodies.length)
  for (let iteration = 0; iteration < iterations; iteration += 1) {
    applyRepulsion(bodies, k, random)
    applyAttraction(springs, k)
    // Linear cooling caps how far a node may travel this iteration.
    applyDisplacement(bodies, 0.1 * (1 - iteration / iterations))
  }

  return normalizedPositions(bodies)
}
