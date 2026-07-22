import { useSyncExternalStore } from 'react'
import type { CommandAction } from '../hooks/commands/types'
import { forkFlagsStore } from './flags'
import { forkPinsStore } from './pins'
import { buildForkCommands, type ForkCommandContext } from './registry'

/** Fork-owned inputs the anchor in `useCommandRegistry` hands over. */
export type ForkCommandInput = Omit<ForkCommandContext, 'now'>

const now = (): Date => new Date()

/**
 * Fork commands, rebuilt whenever a feature flag changes in any window.
 * Returns an empty list when the host has not wired the fork anchor yet.
 *
 * ponytail: no memo — the list is a handful of objects; add one if the fork
 * ever builds commands that are expensive to derive.
 */
export function useForkCommands(input: ForkCommandInput | undefined): CommandAction[] {
  useSyncExternalStore(forkFlagsStore.subscribe, forkFlagsStore.getSnapshot, forkFlagsStore.getSnapshot)
  useSyncExternalStore(forkPinsStore.subscribe, forkPinsStore.getSnapshot, forkPinsStore.getSnapshot)

  return input ? buildForkCommands({ ...input, now }) : []
}
