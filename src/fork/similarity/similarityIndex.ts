/** A markdown note fed into the similarity index. */
export interface NoteDoc {
  path: string
  title: string
  text: string
}

interface IndexedDoc {
  path: string
  title: string
  /** L2-normalized TF-IDF weights, term -> weight. */
  vector: Map<string, number>
}

/** Opaque TF-IDF index built by {@link buildSimilarityIndex}. */
export interface SimilarityIndex {
  readonly docs: readonly IndexedDoc[]
  readonly pathToIndex: ReadonlyMap<string, number>
  /** Inverted index: term -> list of [docIndex, weight]. */
  readonly postings: ReadonlyMap<string, readonly (readonly [number, number])[]>
}

const STOPWORDS = new Set([
  // english
  'the', 'and', 'or', 'but', 'if', 'of', 'in', 'on', 'at', 'to', 'for', 'with',
  'by', 'from', 'as', 'is', 'are', 'was', 'were', 'be', 'been', 'it', 'its',
  'this', 'that', 'these', 'those', 'not', 'no', 'do', 'does', 'did', 'have',
  'has', 'had', 'you', 'your', 'we', 'they', 'an',
  // french
  'le', 'la', 'les', 'un', 'une', 'des', 'du', 'de', 'et', 'ou', 'mais', 'si',
  'dans', 'sur', 'pour', 'par', 'avec', 'sans', 'est', 'sont', 'être', 'avoir',
  'ce', 'cette', 'ces', 'que', 'qui', 'ne', 'pas', 'plus', 'au', 'aux', 'se',
  'sa', 'son', 'ses', 'nous', 'vous', 'ils', 'elles', 'en',
])

/** Splits on anything that is not a unicode letter or digit; markdown noise ([[, ]], #, *, `) falls out with the split. */
const TOKEN_SPLIT = /[^\p{L}\p{N}]+/u

/** Lowercase + tokenize markdown text, dropping short tokens and stopwords. */
export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .split(TOKEN_SPLIT)
    .filter((token) => token.length >= 2 && !STOPWORDS.has(token))
}

function termCounts(tokens: string[]): Map<string, number> {
  const counts = new Map<string, number>()
  for (const token of tokens) {
    counts.set(token, (counts.get(token) ?? 0) + 1)
  }
  return counts
}

/** Build a TF-IDF index (L2-normalized vectors + inverted index) over the given notes. O(total tokens). */
export function buildSimilarityIndex(docs: NoteDoc[]): SimilarityIndex {
  const perDocCounts = docs.map((doc) => termCounts(tokenize(`${doc.title} ${doc.text}`)))

  const documentFrequency = new Map<string, number>()
  for (const counts of perDocCounts) {
    for (const term of counts.keys()) {
      documentFrequency.set(term, (documentFrequency.get(term) ?? 0) + 1)
    }
  }

  const totalDocs = docs.length
  const indexed: IndexedDoc[] = []
  const pathToIndex = new Map<string, number>()
  const postings = new Map<string, [number, number][]>()

  perDocCounts.forEach((counts, docIndex) => {
    const vector = new Map<string, number>()
    let squaredNorm = 0
    for (const [term, tf] of counts) {
      // smoothed idf keeps weights strictly positive so scores stay in [0, 1]
      const idf = Math.log((1 + totalDocs) / (1 + (documentFrequency.get(term) ?? 0))) + 1
      const weight = tf * idf
      vector.set(term, weight)
      squaredNorm += weight * weight
    }
    const norm = Math.sqrt(squaredNorm)
    for (const [term, weight] of vector) {
      const normalized = norm > 0 ? weight / norm : 0
      vector.set(term, normalized)
      const posting = postings.get(term)
      if (posting) {
        posting.push([docIndex, normalized])
      } else {
        postings.set(term, [[docIndex, normalized]])
      }
    }
    const doc = docs.at(docIndex)
    if (doc) {
      indexed.push({ path: doc.path, title: doc.title, vector })
      pathToIndex.set(doc.path, docIndex)
    }
  })

  return { docs: indexed, pathToIndex, postings }
}

/** Top-k most similar notes to `path` (cosine similarity, self excluded, ties broken by title). */
export function topSimilar(
  index: SimilarityIndex,
  path: string,
  k: number,
): { path: string; title: string; score: number }[] {
  const selfIndex = index.pathToIndex.get(path)
  if (selfIndex === undefined || k <= 0) return []
  const self = index.docs.at(selfIndex)
  if (!self) return []

  const scores = new Map<number, number>()
  for (const [term, weight] of self.vector) {
    const posting = index.postings.get(term)
    if (!posting) continue
    for (const [docIndex, otherWeight] of posting) {
      if (docIndex === selfIndex) continue
      scores.set(docIndex, (scores.get(docIndex) ?? 0) + weight * otherWeight)
    }
  }

  const results: { path: string; title: string; score: number }[] = []
  for (const [docIndex, score] of scores) {
    const doc = index.docs.at(docIndex)
    if (doc) results.push({ path: doc.path, title: doc.title, score: Math.min(1, score) })
  }
  results.sort((a, b) => b.score - a.score || (a.title < b.title ? -1 : a.title > b.title ? 1 : 0))
  return results.slice(0, k)
}

/** Unique near-duplicate pairs (a < b by path) with cosine similarity >= threshold, sorted by score desc. */
export function findNearDuplicates(
  index: SimilarityIndex,
  threshold: number,
): { a: string; b: string; score: number }[] {
  // ponytail: accumulate dot products via the inverted index; only doc pairs
  // sharing a term are ever touched. Worst case (a term in every doc) is
  // O(n^2) for that term — fine at vault scale, cap posting length if not.
  const pairScores = new Map<number, Map<number, number>>()
  for (const posting of index.postings.values()) {
    for (let i = 0; i < posting.length; i += 1) {
      const first = posting.at(i)
      if (!first) continue
      let row = pairScores.get(first[0])
      for (let j = i + 1; j < posting.length; j += 1) {
        const second = posting.at(j)
        if (!second) continue
        if (!row) {
          row = new Map<number, number>()
          pairScores.set(first[0], row)
        }
        row.set(second[0], (row.get(second[0]) ?? 0) + first[1] * second[1])
      }
    }
  }

  const results: { a: string; b: string; score: number }[] = []
  for (const [firstIndex, row] of pairScores) {
    const firstDoc = index.docs.at(firstIndex)
    if (!firstDoc) continue
    for (const [secondIndex, rawScore] of row) {
      const secondDoc = index.docs.at(secondIndex)
      const score = Math.min(1, rawScore)
      if (!secondDoc || score < threshold) continue
      const [a, b] =
        firstDoc.path < secondDoc.path
          ? [firstDoc.path, secondDoc.path]
          : [secondDoc.path, firstDoc.path]
      results.push({ a, b, score })
    }
  }
  results.sort((x, y) => y.score - x.score || (x.a < y.a ? -1 : x.a > y.a ? 1 : 0))
  return results
}

const WIKILINK = /\[\[([^\]]+)\]\]/g

function cutBefore(value: string, separator: string): string {
  const at = value.indexOf(separator)
  return at === -1 ? value : value.slice(0, at)
}

function pathStem(path: string): string {
  const basename = path.slice(path.lastIndexOf('/') + 1)
  return basename.toLowerCase().replace(/\.md$/, '')
}

/** Wikilinks whose target matches no note title and no filename stem (case-insensitive). Fenced code blocks are ignored. */
export function findBrokenWikilinks(docs: NoteDoc[]): { notePath: string; target: string }[] {
  const known = new Set<string>()
  for (const doc of docs) {
    known.add(doc.title.trim().toLowerCase())
    known.add(pathStem(doc.path))
  }

  const broken: { notePath: string; target: string }[] = []
  for (const doc of docs) {
    const seen = new Set<string>()
    // splitting on ``` leaves prose at even indices; fenced content (even unclosed) lands on odd ones
    const outsideFences = doc.text.split('```').filter((_, i) => i % 2 === 0).join(' ')
    for (const match of outsideFences.matchAll(WIKILINK)) {
      const target = cutBefore(cutBefore(match[1] ?? '', '|'), '#').trim()
      if (!target || seen.has(target.toLowerCase()) || known.has(target.toLowerCase())) continue
      seen.add(target.toLowerCase())
      broken.push({ notePath: doc.path, target })
    }
  }
  return broken
}
