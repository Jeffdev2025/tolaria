# FORK.md — anchors into upstream

This repository is an **additive fork** of [refactoringhq/tolaria](https://github.com/refactoringhq/tolaria).

Rule: all fork code lives in directories upstream does not have. Upstream files are
touched only by the anchors listed below, each one or two lines, each wrapped in
`FORK-ANCHOR` markers. After a merge, `git grep FORK-ANCHOR` tells you what survived;
this file tells you what should be there.

```bash
git grep -n 'FORK-ANCHOR:' -- src src-tauri | grep -v '/FORK-ANCHOR'
```

## Fork-owned directories

| Path | Contents |
|---|---|
| `src/fork/` | All frontend fork code — registry, feature flags, features, fork-owned copy |
| `docker/`, `Dockerfile`, `docker-compose.yml` | Browser-mode dev container |
| `.github/workflows/fork-sync-upstream.yml` | Daily upstream sync PR |
| `FORK.md` | This file |

## Anchors (6)

| Marker | File | What it does |
|---|---|---|
| `FORK-ANCHOR:app-fork-import` | `src/App.tsx` | Imports `useForkNoteBridge` + `ForkSurfaces` |
| `FORK-ANCHOR:app-fork-bridge` | `src/App.tsx` | Builds the fork's note-action bridge |
| `FORK-ANCHOR:app-fork-forward` | `src/App.tsx` | Passes `fork` into `useAppCommands` |
| `FORK-ANCHOR:app-fork-surfaces` | `src/App.tsx` | Mounts `<ForkSurfaces>` (fork dialogs) |
| `FORK-ANCHOR:app-commands-config` | `src/hooks/useAppCommands.ts` | Optional `fork` field on `AppCommandsConfig` |
| `FORK-ANCHOR:app-commands-forward` | `src/hooks/useAppCommands.ts` | Forwards `fork` to `useCommandRegistry` |
| `FORK-ANCHOR:commands-import` | `src/hooks/useCommandRegistry.ts` | Imports `useForkCommands` |
| `FORK-ANCHOR:commands-config` | `src/hooks/useCommandRegistry.ts` | Optional `fork` field on `CommandRegistryConfig` |
| `FORK-ANCHOR:commands-build` | `src/hooks/useCommandRegistry.ts` | Calls `useForkCommands` |
| `FORK-ANCHOR:template-variables-import` | `src/hooks/useNoteCreation.ts` | Imports `forkApplyTemplateVariables` |
| `FORK-ANCHOR:template-variables-named` | `src/hooks/useNoteCreation.ts` | Variable pass on named-note templates |
| `FORK-ANCHOR:template-variables-immediate` | `src/hooks/useNoteCreation.ts` | Variable pass on immediate-create templates |

If a merge wipes an anchor, the fork degrades gracefully — `fork` is optional
everywhere and `useForkCommands(undefined)` returns `[]`. Nothing crashes; the fork
commands simply stop appearing. Re-add the anchor from the table above.

## Fork features

| # | Feature | Flag | Status |
|---|---|---|---|
| 1 | Extension layer (`src/fork/registry.ts`) | — | done |
| 2 | Local feature flags | — | done |
| 19 | Daily notes | `dailyNotes` | done — palette commands, no calendar heatmap yet |
| 12 | Graph view (`src/fork/graph/`) | `graphView` | done — force canvas, filter, click-to-open |
| 21 | Global tasks (`src/fork/tasks/`) | `globalTasks` | done — vault-wide checkboxes grouped by due date |
| 5 | Similar notes (`src/fork/similarity/`) | `similarNotes` | done — TF-IDF neighbours of the active note |
| 11 | Vault audit (`src/fork/similarity/`) | `vaultAudit` | done — near-duplicates + broken wikilinks |
| 42 | Find & replace (`src/fork/findReplace/`) | `findReplace` | done — literal/regex/whole-word, replace-all |
| 57 | Resurfacing (`src/fork/resurface/`) | `resurfacing` | done — on-this-day, dusty notes, random note |
| 23 | Flashcards (`src/fork/flashcards/`) | `flashcards` | done — SM-2 review, state in `_review_*` frontmatter |
| 18 | Pinned notes (`src/fork/pins.ts`) | `pinnedNotes` | done — palette commands, cross-window store |
| 20 | Template variables (`src/fork/templates/`) | `templateVariables` | done — `{{title}}/{{date}}/{{time}}…` on type templates |

| 16 | Calendar view (`src/fork/calendar/`) | `calendarView` | done — month grid, prev/next, click-to-open |
| 62 | Agent readability linter (`src/fork/agentLint/`) | `agentLint` | done — score /100, missing-type/broken-link/huge/empty rules |
| 8 | Weekly digest (`src/fork/digest/`) | `weeklyDigest` | done — created/modified/orphans/stale-projects, copy as markdown |
| 24 | Habit tracking (`src/fork/habits/`) | `habitTracking` | done — `habit:: value` lines in daily notes, 14-day matrix |
| 66 | Context packs (`src/fork/contextPacks/`) | `contextPacks` | done — named bundles, clipboard export with token estimate |
| 60 | Append-and-review (`src/fork/append/`) | `appendStream` | done — timestamped capture into `Stream.md` + review/delete |

All vault-wide surfaces open from the command palette and live in `ForkSurfaces`.
The `4` semantic-search upgrade path stays TF-IDF for now (`similarityIndex.ts`
carries the ceiling note); swap in local embeddings without changing call sites.

Flags are toggled from the command palette (`Enable/Disable <feature> (Fork)`), stored
in `localStorage` under `tolaria-fork-feature-flags`, and synced across windows. They are
local to the machine and never written into the vault.

### Daily notes

`Today's Note` opens `YYYY-MM-DD` (local calendar day) or creates it with type `Daily`.
`Previous/Next Daily Note` step from the open daily note, else from today. The note is an
ordinary markdown file, so a vanilla Tolaria reads the vault unchanged. If the vault has a
`Daily` type with a `template:`, upstream's `createNamedNote` applies it for free.

## Fork-owned copy

Upstream copy lives in `src/lib/locales/*.json` and is machine-translated by
`pnpm l10n:translate` (needs `LARA_ACCESS_KEY_ID` / `LARA_ACCESS_KEY_SECRET`).
The fork keeps its strings in `src/fork/locales.ts` instead, so upstream locale files never
conflict on merge. **Currently English + French only**; other locales fall back to English.
Wire `src/fork/locales.ts` into `lara.yaml` when the fork needs the remaining 17.

## Running in Docker

Tolaria is a Tauri desktop app — the Rust shell cannot run usefully headless. The image
runs the mode the repo already supports for browser QA: the Vite dev server, whose
vault-API middleware reads and writes a real vault on disk while `src/mock-tauri` stands
in for the native layer. Full UI, real markdown files.

```bash
docker compose up --build          # http://127.0.0.1:5173
VAULT_DIR=~/Laputa docker compose up   # against your own vault
```

`src/` is bind-mounted, so fork edits hot-reload without a rebuild.

**Dev server, not a deployment.** It exposes unauthenticated read/write filesystem
endpoints for the mounted vault; compose binds it to `127.0.0.1` on purpose. Do not
publish it on a network interface.

Native-only paths (git sync, AI agent CLIs, PDF export, deep links, the MCP server) go
through the mocked Tauri bridge and do nothing in the container. Use `pnpm tauri dev`
for those.

The image pins **pnpm 10**, matching CI. pnpm 11 stopped reading `package.json#pnpm`,
which silently drops this repo's dependency overrides *and* its BlockNote/tiptap patches,
and rewrites `pnpm-lock.yaml`. If your local `pnpm -v` is 11.x, install with
`npx pnpm@10 install --frozen-lockfile` and never commit a lockfile it rewrote.

## Syncing with upstream

```bash
git tag fork-pre-sync-$(date +%Y%m%d)      # safety net
git fetch upstream
git merge upstream/main                     # conflicts land on the anchors above
pnpm install && pnpm lint && pnpm test
git push origin main
```

`.github/workflows/fork-sync-upstream.yml` does this daily and opens a PR. Merge it when
CI is green; when it conflicts, the PR shows exactly which anchor moved.

Never rebase `main` — it is published. Always merge.

## Rules

- Never modify `patches/`, `.codescene-thresholds`, upstream ADRs in `docs/adr/`, or the
  upstream release workflows. Fork ADRs go in `fork-docs/`.
- The editor (`Editor.tsx`, `editorSchema.tsx`, `richEditor*`, BlockNote/tiptap extensions)
  is the red zone — upstream iterates there constantly. Extend it only by *adding*
  ProseMirror/BlockNote extensions through an anchor.
- Every fork feature ships behind a flag, so a bad merge is a toggle, not a rollback.
- New data is derived files or frontmatter, never a new on-disk format. Vaults must stay
  readable by a vanilla Tolaria.

## Legal (AGPL-3.0)

The fork stays AGPL-3.0 and its sources must be published if it is distributed, network
use included. Before distributing publicly: rename the app and its bundle identifier
(`com.tolaria.app` → your own), replace the icon, point the Tauri updater at *your*
releases (otherwise the app auto-overwrites itself with upstream binaries), and credit
"based on Tolaria by Luca Rossi / refactoringhq". See `trademarks.md`. Keep the original
copyright notice in `LICENSE`.

**Not done yet** — this fork is still identified as upstream Tolaria. Do that renaming
before any public distribution.
