import { createCrossWindowPersistedStore } from '../../lib/crossWindowPersistedStore'
import { buildSimilarityIndex, tokenize, type NoteDoc, type SimilarityIndex } from '../similarity/similarityIndex'

/**
 * Personal vault evals (fork feature #67, Karpathy's "look at your data"):
 * question → expected-note pairs, measured against the vault's TF-IDF retrieval.
 */
export interface VaultEval {
  question: string
  expectedPath: string
}

function sanitizeEval(item: unknown): VaultEval | null {
  if (typeof item !== 'object' || item === null) return null
  const { question, expectedPath } = item as { question?: unknown; expectedPath?: unknown }
  if (typeof question !== 'string' || question === '') return null
  if (typeof expectedPath !== 'string' || expectedPath === '') return null
  return { question, expectedPath }
}

/** Keeps well-formed evals only, first eval wins on duplicate questions. */
export function sanitizeVaultEvals(value: unknown): VaultEval[] {
  if (!Array.isArray(value)) return []
  const byQuestion = new Map<string, VaultEval>()
  for (const item of value) {
    const vaultEval = sanitizeEval(item)
    if (vaultEval && !byQuestion.has(vaultEval.question)) byQuestion.set(vaultEval.question, vaultEval)
  }
  return [...byQuestion.values()]
}

export const vaultEvalsStore = createCrossWindowPersistedStore<VaultEval[]>({
  broadcastChannelName: 'tolaria-fork-vault-evals',
  broadcastMessage: 'fork-vault-evals-changed',
  emptySnapshot: [],
  sanitizeStoredValue: sanitizeVaultEvals,
  storageKey: 'tolaria-fork-vault-evals',
})

vaultEvalsStore.ensureCrossWindowSync()

/** Adds the eval; re-adding a question replaces its expected note. */
export function addEval(question: string, expectedPath: string): void {
  vaultEvalsStore.publishSnapshot([
    ...vaultEvalsStore.getSnapshot().filter((vaultEval) => vaultEval.question !== question),
    { question, expectedPath },
  ])
}

/** Removes the eval; unknown questions are a no-op. */
export function removeEval(question: string): void {
  vaultEvalsStore.publishSnapshot(
    vaultEvalsStore.getSnapshot().filter((vaultEval) => vaultEval.question !== question),
  )
}

/** Outcome of one eval: where the expected note landed in retrieval. */
export interface EvalResult {
  question: string
  expectedPath: string
  /** 1-based rank of the expected note in the top {@link TOP_RANKS}, null if absent. */
  rank: number | null
  passed: boolean
}

const TOP_RANKS = 10
const PASS_WITHIN = 3

/**
 * Retrieval choice: one TF-IDF index over the vault docs, then each question is
 * scored as a bag of unique terms dotted against the doc vectors via the
 * exported `postings` — exported API only (tokenize + buildSimilarityIndex),
 * no per-question index rebuild. Absolute scores are unnormalized on the query
 * side, which is fine: only the ranking matters here.
 */
function rankOf(index: SimilarityIndex, question: string, expectedPath: string): number | null {
  const scores = new Map<number, number>()
  for (const term of new Set(tokenize(question))) {
    const posting = index.postings.get(term)
    if (!posting) continue
    for (const [docIndex, weight] of posting) {
      scores.set(docIndex, (scores.get(docIndex) ?? 0) + weight)
    }
  }

  const ranked: { path: string; score: number }[] = []
  for (const [docIndex, score] of scores) {
    const doc = index.docs.at(docIndex)
    if (doc) ranked.push({ path: doc.path, score })
  }
  ranked.sort((a, b) => b.score - a.score || (a.path < b.path ? -1 : a.path > b.path ? 1 : 0))

  const at = ranked.slice(0, TOP_RANKS).findIndex((row) => row.path === expectedPath)
  return at === -1 ? null : at + 1
}

/** Runs every eval against retrieval over `docs`; passed = expected note in the top {@link PASS_WITHIN}. */
export function runEvals(evals: readonly VaultEval[], docs: NoteDoc[]): EvalResult[] {
  const index = buildSimilarityIndex(docs)
  return evals.map(({ question, expectedPath }) => {
    const rank = rankOf(index, question, expectedPath)
    return { question, expectedPath, rank, passed: rank !== null && rank <= PASS_WITHIN }
  })
}

/** Pass/total counts for a results list. */
export function evalSummary(results: readonly EvalResult[]): { passed: number; total: number } {
  return { passed: results.filter((result) => result.passed).length, total: results.length }
}
