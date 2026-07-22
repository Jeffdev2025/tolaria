import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { VaultEntry } from '../types'
import { loadVaultContents, resetVaultContentCache } from './vaultContent'

const fetchContent = vi.fn()

function entry(path: string, modifiedAt = 1): VaultEntry {
  return { path, filename: path.split('/').pop() ?? path, title: path, modifiedAt } as VaultEntry
}

describe('loadVaultContents', () => {
  beforeEach(() => {
    resetVaultContentCache()
    fetchContent.mockReset()
    fetchContent.mockImplementation((path: string) => Promise.resolve(`content of ${path}`))
  })

  it('loads every entry and reports its content', async () => {
    const result = await loadVaultContents([entry('/v/a.md'), entry('/v/b.md')], fetchContent)

    expect(result.get('/v/a.md')).toBe('content of /v/a.md')
    expect(result.get('/v/b.md')).toBe('content of /v/b.md')
  })

  it('serves unchanged notes from cache and refetches modified ones', async () => {
    await loadVaultContents([entry('/v/a.md', 1)], fetchContent)
    expect(fetchContent).toHaveBeenCalledTimes(1)

    await loadVaultContents([entry('/v/a.md', 1)], fetchContent)
    expect(fetchContent).toHaveBeenCalledTimes(1)

    await loadVaultContents([entry('/v/a.md', 2)], fetchContent)
    expect(fetchContent).toHaveBeenCalledTimes(2)
  })

  it('skips notes that fail to load instead of rejecting the whole scan', async () => {
    fetchContent.mockImplementation((path: string) =>
      path.includes('bad') ? Promise.reject(new Error('io')) : Promise.resolve('ok'))

    const result = await loadVaultContents([entry('/v/bad.md'), entry('/v/good.md')], fetchContent)

    expect(result.has('/v/bad.md')).toBe(false)
    expect(result.get('/v/good.md')).toBe('ok')
  })

  it('bounds fetch concurrency', async () => {
    let inFlight = 0
    let peak = 0
    fetchContent.mockImplementation(async () => {
      inFlight += 1
      peak = Math.max(peak, inFlight)
      await new Promise((resolve) => setTimeout(resolve, 1))
      inFlight -= 1
      return 'x'
    })

    await loadVaultContents(Array.from({ length: 40 }, (_, i) => entry(`/v/${i}.md`)), fetchContent)

    expect(peak).toBeLessThanOrEqual(8)
  })
})
