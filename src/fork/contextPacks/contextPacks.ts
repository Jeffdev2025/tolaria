import { createCrossWindowPersistedStore } from '../../lib/crossWindowPersistedStore'

/**
 * Context packs (fork feature #66): named bundles of note paths, exportable to
 * the clipboard as one prompt-ready markdown block.
 */
export interface ContextPack {
  name: string
  paths: string[]
}

function sanitizePack(item: unknown): ContextPack | null {
  if (typeof item !== 'object' || item === null) return null
  const { name, paths } = item as { name?: unknown; paths?: unknown }
  if (typeof name !== 'string' || name === '' || !Array.isArray(paths)) return null
  return { name, paths: paths.filter((path): path is string => typeof path === 'string') }
}

/** Keeps well-formed packs only, first pack wins on duplicate names. */
export function sanitizeContextPacks(value: unknown): ContextPack[] {
  if (!Array.isArray(value)) return []
  const byName = new Map<string, ContextPack>()
  for (const item of value) {
    const pack = sanitizePack(item)
    if (pack && !byName.has(pack.name)) byName.set(pack.name, pack)
  }
  return [...byName.values()]
}

export const contextPacksStore = createCrossWindowPersistedStore<ContextPack[]>({
  broadcastChannelName: 'tolaria-fork-context-packs',
  broadcastMessage: 'fork-context-packs-changed',
  emptySnapshot: [],
  sanitizeStoredValue: sanitizeContextPacks,
  storageKey: 'tolaria-fork-context-packs',
})

contextPacksStore.ensureCrossWindowSync()

/** Creates the pack or replaces its paths wholesale. */
export function upsertPack(name: string, paths: string[]): void {
  const current = contextPacksStore.getSnapshot()
  const next = current.some((pack) => pack.name === name)
    ? current.map((pack) => (pack.name === name ? { name, paths } : pack))
    : [...current, { name, paths }]
  contextPacksStore.publishSnapshot(next)
}

/** Removes the pack; unknown names are a no-op. */
export function deletePack(name: string): void {
  contextPacksStore.publishSnapshot(
    contextPacksStore.getSnapshot().filter((pack) => pack.name !== name),
  )
}

/** Appends a path to the pack, creating the pack if missing, no duplicates. */
export function addToPack(name: string, path: string): void {
  const pack = contextPacksStore.getSnapshot().find((candidate) => candidate.name === name)
  upsertPack(name, pack ? [...new Set([...pack.paths, path])] : [path])
}

/**
 * One prompt-ready markdown block: a header with note and ~token counts, then
 * one `---`-separated section per path whose content is loaded. Paths without
 * loaded content are skipped.
 */
export function renderPackMarkdown(
  pack: ContextPack,
  titles: Map<string, string>,
  contents: Map<string, string>,
): string {
  const sections: string[] = []
  let totalChars = 0
  for (const path of pack.paths) {
    const content = contents.get(path)
    if (content === undefined) continue
    totalChars += content.length
    sections.push(`\n\n---\n\n# ${titles.get(path) ?? path}\n\n${content}`)
  }
  const tokens = Math.ceil(totalChars / 4)
  return `# Context pack: ${pack.name} (${sections.length} notes, ~${tokens} tokens)${sections.join('')}`
}
