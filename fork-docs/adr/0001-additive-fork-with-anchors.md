---
type: ADR
id: "F0001"
title: "Additive fork: all fork code in new directories, upstream touched only by named anchors"
status: active
date: 2026-07-21
---

## Context

This repository is a fork of `refactoringhq/tolaria`. Upstream pushes dozens of commits a
day directly to `main`, with near-daily calendar releases. Git conflicts scale with the
number of *upstream lines modified*, not with the volume of code added. A fork that edits
upstream files to add features diverges into permanent merge pain within weeks.

Upstream already exposes surfaces designed to be extended: the command registry, the saved
views engine, the slash menu, MCP tools, and the AI event bus.

## Decision

**All fork code lives in directories upstream does not have.** Upstream files are modified
only by a small, exhaustively documented set of one-or-two-line *anchors*, each wrapped in
`// FORK-ANCHOR:<name>` … `// /FORK-ANCHOR` markers and listed in `FORK.md`.

- Frontend fork code: `src/fork/` — `registry.ts` declares every command the fork adds.
- Fork ADRs and docs: `fork-docs/` (never `docs/adr/`, which is upstream's).
- Every anchor point is *optional* on the upstream side. `fork` is an optional field and
  `useForkCommands(undefined)` returns `[]`, so a merge that wipes an anchor degrades the
  fork to silence rather than crashing the app.
- Every fork feature ships behind a local feature flag, so a bad merge is a toggle rather
  than a rollback.
- Fork UI copy lives in `src/fork/locales.ts`, not `src/lib/locales/*.json`, so upstream
  locale files never conflict.

## Alternatives considered

- **Edit upstream files directly.** Simplest today, unmaintainable within weeks at
  upstream's commit rate. Rejected.
- **Real plugin system with a stable public API.** Correct in the abstract, but it is
  upstream's design to make, not ours, and it would be a large speculative abstraction for
  a fork with one consumer. Rejected as YAGNI — the anchors are the thin version of it.
- **Rebase onto upstream instead of merging.** Rewrites published history and makes git
  re-resolve the same conflicts on every sync. Rejected; `main` is merge-only.
- **Vendor upstream as a dependency.** Not packaged for it; the app is not a library.
  Rejected.

## Consequences

- Merge conflicts are bounded by the anchor count (currently 8 markers in 3 files) and are
  always in known locations. `git grep FORK-ANCHOR` plus `FORK.md` restores them.
- Fork features must be expressible through existing extension surfaces. Anything that
  genuinely requires editing upstream internals — notably editor features, which live in
  upstream's highest-churn files — is deliberately expensive, and that cost is the signal
  to reconsider or to contribute the change upstream instead.
- Anything generic should be sent upstream as a PR: each accepted PR is diff we no longer
  carry.
- Triggers re-evaluation if: upstream ships a real extension API, or the anchor count grows
  past roughly a dozen — at that point the fork has become intrusive and needs rethinking.
