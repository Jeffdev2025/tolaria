/**
 * Which fork dialog is open, if any. One surface at a time — palette commands
 * open them, the host in `ForkSurfaces.tsx` renders them.
 */
export type ForkSurfaceId =
  | 'graph' | 'tasks' | 'findReplace' | 'similar' | 'audit' | 'onThisDay' | 'flashcards'
  | 'calendar' | 'agentLint' | 'digest' | 'habits' | 'contextPacks' | 'append'
  | 'kanban' | 'table' | 'tags' | 'evals' | 'home'

type Listener = () => void

let openSurface: ForkSurfaceId | null = null
const listeners = new Set<Listener>()

function notify(): void {
  for (const listener of listeners) listener()
}

export const forkSurfaceStore = {
  getSnapshot: (): ForkSurfaceId | null => openSurface,
  subscribe(listener: Listener): () => void {
    listeners.add(listener)
    return () => listeners.delete(listener)
  },
}

export function openForkSurface(id: ForkSurfaceId): void {
  openSurface = id
  notify()
}

export function closeForkSurface(): void {
  openSurface = null
  notify()
}
