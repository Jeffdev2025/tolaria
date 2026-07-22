import { describe, expect, it, vi } from 'vitest'
import { closeForkSurface, forkSurfaceStore, openForkSurface } from './surfaces'

describe('fork surface store', () => {
  it('opens a surface and notifies subscribers', () => {
    const listener = vi.fn()
    const unsubscribe = forkSurfaceStore.subscribe(listener)

    openForkSurface('graph')

    expect(forkSurfaceStore.getSnapshot()).toBe('graph')
    expect(listener).toHaveBeenCalled()
    unsubscribe()
    closeForkSurface()
  })

  it('close returns to null and replaces any open surface', () => {
    openForkSurface('tasks')
    openForkSurface('graph')
    expect(forkSurfaceStore.getSnapshot()).toBe('graph')

    closeForkSurface()
    expect(forkSurfaceStore.getSnapshot()).toBeNull()
  })
})
