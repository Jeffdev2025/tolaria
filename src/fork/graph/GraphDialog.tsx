import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { getTypeColor } from '../../utils/typeColors'
import type { VaultEntry } from '../../types'
import { createForkTranslator } from '../locales'
import type { AppLocale } from '../../lib/i18n'
import { buildGraphData, type GraphNode } from './graphData'
import { runForceLayout, type GraphPosition } from './graphLayout'

/**
 * Graph view (fork feature #12): force-directed canvas of the vault's wikilink
 * graph. Click a node to open its note; scroll to zoom, drag to pan.
 */
interface GraphDialogProps {
  entries: readonly VaultEntry[]
  /** When set, the focus toggle restricts the graph to this note's neighborhood (#13). */
  activePath?: string | null
  locale?: AppLocale
  onOpenNote: (entry: VaultEntry) => void
  onClose: () => void
}

interface Viewport {
  scale: number
  offsetX: number
  offsetY: number
}

const LAYOUT_SEED = 42
const NODE_HIT_RADIUS_PX = 14

function nodeRadius(node: GraphNode): number {
  return 3 + Math.min(Math.sqrt(node.degree) * 1.6, 9)
}

function toScreen(position: GraphPosition, viewport: Viewport, width: number, height: number): GraphPosition {
  return {
    x: (position.x * width - width / 2) * viewport.scale + width / 2 + viewport.offsetX,
    y: (position.y * height - height / 2) * viewport.scale + height / 2 + viewport.offsetY,
  }
}

interface GraphScene {
  nodes: GraphNode[]
  edges: { source: string; target: string }[]
  positions: Map<string, GraphPosition>
}

/** Node ids within `depth` hops of `start` — the local-graph neighborhood (#13). */
function neighborhoodIds(edges: { source: string; target: string }[], start: string, depth: number): Set<string> {
  const reached = new Set([start])
  let frontier = new Set([start])
  for (let hop = 0; hop < depth; hop += 1) {
    const next = new Set<string>()
    for (const edge of edges) {
      if (frontier.has(edge.source) && !reached.has(edge.target)) next.add(edge.target)
      if (frontier.has(edge.target) && !reached.has(edge.source)) next.add(edge.source)
    }
    for (const id of next) reached.add(id)
    frontier = next
  }
  return reached
}

function useGraphScene(entries: readonly VaultEntry[], query: string, focusPath: string | null): GraphScene {
  return useMemo(() => {
    const { nodes, edges } = buildGraphData(entries)
    const trimmed = query.trim().toLowerCase()
    let visible = trimmed
      ? nodes.filter((node) => node.title.toLowerCase().includes(trimmed) || (node.type ?? '').toLowerCase().includes(trimmed))
      : nodes
    if (focusPath) {
      const around = neighborhoodIds(edges, focusPath, 2)
      visible = visible.filter((node) => around.has(node.id))
    }
    const visibleIds = new Set(visible.map((node) => node.id))
    const visibleEdges = edges.filter((edge) => visibleIds.has(edge.source) && visibleIds.has(edge.target))
    return { nodes: visible, edges: visibleEdges, positions: runForceLayout(visible, visibleEdges, { seed: LAYOUT_SEED }) }
  }, [entries, query, focusPath])
}

function drawScene(
  canvas: HTMLCanvasElement,
  scene: GraphScene,
  viewport: Viewport,
  hoveredId: string | null,
): void {
  const context = canvas.getContext('2d')
  if (!context) return

  const { width, height } = canvas
  context.clearRect(0, 0, width, height)

  context.strokeStyle = 'rgba(128, 128, 128, 0.25)'
  context.lineWidth = 1
  for (const edge of scene.edges) {
    const source = scene.positions.get(edge.source)
    const target = scene.positions.get(edge.target)
    if (!source || !target) continue
    const a = toScreen(source, viewport, width, height)
    const b = toScreen(target, viewport, width, height)
    context.beginPath()
    context.moveTo(a.x, a.y)
    context.lineTo(b.x, b.y)
    context.stroke()
  }

  const styles = getComputedStyle(canvas)
  for (const node of scene.nodes) {
    const position = scene.positions.get(node.id)
    if (!position) continue
    const { x, y } = toScreen(position, viewport, width, height)
    const radius = nodeRadius(node)
    const colorVariable = getTypeColor(node.type)
    const match = /var\((--[\w-]+)\)/.exec(colorVariable)
    const resolved = match ? styles.getPropertyValue(match[1]).trim() : colorVariable
    context.beginPath()
    context.arc(x, y, radius, 0, Math.PI * 2)
    context.fillStyle = resolved || 'rgba(120, 120, 120, 0.9)'
    context.fill()
    if (node.id === hoveredId) {
      context.strokeStyle = 'rgba(128, 128, 128, 0.9)'
      context.lineWidth = 2
      context.stroke()
    }

    if (viewport.scale > 1.4 || node.id === hoveredId || node.degree >= 4) {
      context.fillStyle = 'rgba(128, 128, 128, 0.95)'
      context.font = '11px sans-serif'
      context.textAlign = 'center'
      context.fillText(node.title, x, y + radius + 12)
    }
  }
}

export function GraphDialog({ entries, activePath, locale, onOpenNote, onClose }: GraphDialogProps): React.JSX.Element {
  const t = createForkTranslator(locale)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const [query, setQuery] = useState('')
  const [focused, setFocused] = useState(false)
  const [viewport, setViewport] = useState<Viewport>({ scale: 1, offsetX: 0, offsetY: 0 })
  const [hoveredId, setHoveredId] = useState<string | null>(null)
  const dragState = useRef<{ x: number; y: number } | null>(null)
  const scene = useGraphScene(entries, query, focused ? activePath ?? null : null)
  const entryByPath = useMemo(() => new Map(entries.map((entry) => [entry.path, entry])), [entries])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const redraw = (): void => {
      const parent = canvas.parentElement
      if (parent) {
        canvas.width = parent.clientWidth
        canvas.height = parent.clientHeight
      }
      drawScene(canvas, scene, viewport, hoveredId)
    }
    redraw()
    // The dialog animates open, so the parent has no size on first paint —
    // redraw whenever the container settles or the window resizes.
    if (typeof ResizeObserver === 'undefined' || !canvas.parentElement) return
    const observer = new ResizeObserver(redraw)
    observer.observe(canvas.parentElement)
    return () => observer.disconnect()
  }, [scene, viewport, hoveredId])

  const nodeAt = useCallback((clientX: number, clientY: number): GraphNode | null => {
    const canvas = canvasRef.current
    if (!canvas) return null
    const rect = canvas.getBoundingClientRect()
    const x = clientX - rect.left
    const y = clientY - rect.top
    let best: GraphNode | null = null
    let bestDistance = NODE_HIT_RADIUS_PX
    for (const node of scene.nodes) {
      const position = scene.positions.get(node.id)
      if (!position) continue
      const screen = toScreen(position, viewport, canvas.width, canvas.height)
      const distance = Math.hypot(screen.x - x, screen.y - y)
      if (distance < bestDistance) {
        best = node
        bestDistance = distance
      }
    }
    return best
  }, [scene, viewport])

  const handleClick = useCallback((event: React.MouseEvent) => {
    const node = nodeAt(event.clientX, event.clientY)
    if (!node) return
    const entry = entryByPath.get(node.id)
    if (entry) {
      onOpenNote(entry)
      onClose()
    }
  }, [nodeAt, entryByPath, onOpenNote, onClose])

  const handleMouseMove = useCallback((event: React.MouseEvent) => {
    if (dragState.current) {
      const dx = event.clientX - dragState.current.x
      const dy = event.clientY - dragState.current.y
      dragState.current = { x: event.clientX, y: event.clientY }
      setViewport((v) => ({ ...v, offsetX: v.offsetX + dx, offsetY: v.offsetY + dy }))
      return
    }
    setHoveredId(nodeAt(event.clientX, event.clientY)?.id ?? null)
  }, [nodeAt])

  const handleWheel = useCallback((event: React.WheelEvent) => {
    const factor = event.deltaY < 0 ? 1.1 : 1 / 1.1
    setViewport((v) => ({ ...v, scale: Math.min(Math.max(v.scale * factor, 0.3), 6) }))
  }, [])

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose() }}>
      <DialogContent className="max-w-[90vw] w-[90vw] h-[85vh] flex flex-col" data-testid="fork-graph-dialog">
        <DialogHeader>
          <DialogTitle>{t('fork.graph.title')}</DialogTitle>
        </DialogHeader>
        <div className="flex items-center gap-3">
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t('fork.graph.filterPlaceholder')}
            className="max-w-xs"
            data-testid="fork-graph-filter"
          />
          {activePath && (
            <label htmlFor="fork-graph-focus" className="flex items-center gap-2 text-sm">
              <Checkbox
                id="fork-graph-focus"
                data-testid="fork-graph-focus"
                checked={focused}
                onCheckedChange={(checked) => setFocused(checked === true)}
              />
              {t('fork.graph.focus')}
            </label>
          )}
        </div>
        <div className="flex-1 min-h-0 relative">
          <canvas
            ref={canvasRef}
            className="absolute inset-0 cursor-pointer"
            data-testid="fork-graph-canvas"
            onClick={handleClick}
            onMouseMove={handleMouseMove}
            onMouseDown={(event) => { dragState.current = { x: event.clientX, y: event.clientY } }}
            onMouseUp={() => { dragState.current = null }}
            onMouseLeave={() => { dragState.current = null; setHoveredId(null) }}
            onWheel={handleWheel}
          />
        </div>
        <p className="text-xs text-muted-foreground">
          {t('fork.graph.stats', { notes: String(scene.nodes.length), links: String(scene.edges.length) })}
        </p>
      </DialogContent>
    </Dialog>
  )
}
