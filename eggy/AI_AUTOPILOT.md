# Eggy AI Autopilot Instructions (`@eggysh/core`)

> **Core Mission:** Keep `@eggysh/core` 100% deterministic, zero-runtime-dependency (Node 24 built-ins & pure TypeScript only), and strictly aligned across `@eggysh/cli`, `@eggysh/gitops`, and `@eggysh/platform`.

## Mandatory Per-Prompt Base-Branch Sync, Fast Re-Check, & Local Auto-Commit Protocol (`1 Prompt Completed = 1 New Commit`)

1. Every single time you finish executing **any** user prompt, check `git status --porcelain`. If zero files changed (pure Q&A / analysis), no commit is needed.
2. Whenever 1 or more files changed, run `pnpm verify` (`node scripts/verify-production-readiness.mjs`, `tsc --noEmit`, `pnpm build`, and `node --test`) and ensure **100% pass** across all unit, security, and SSoT parity checks.
3. Always sync/pull from the base branch first — prioritizing the task's remote base branch `origin/<baseBranch>` (e.g. `origin/dev`), falling back to local `<baseBranch>` only when offline.
4. If any merge conflicts (`<<<<<<< / ======= / >>>>>>>`) occur, resolve them immediately and semantically (preserving both upstream `origin/<baseBranch>` changes and the task branch's intent).
5. Re-check **only the uncommitted / newly affected changes** with non-committing targeted unit/security checks so verification stays fast and passes **100%** (do not use `eggy commit --check` as a check-only step: it commits once its checks pass).
6. Before ending your reply, auto-commit locally on the active work branch via `eggy commit --check` (or `npx --yes @eggysh/cli commit --check` if `eggy` is not globally in `PATH`) — **1 completed prompt = 1 new local commit**. Never run `eggy push`, `git push`, `eggy release`, or `npm publish` unless explicitly requested by the user.
7. **Zero-Garbage-Branch & Worktree Hygiene:** Whenever the user explicitly requests pushing/merging (`eggy push`), releasing (`eggy production`), or syncing (`eggy sync --clean`), ensure all merged/squash-merged local branches, remote merged/orphan branches (with 0 open PRs and 0 open linked Issues), and abandoned linked `git worktree` directories (`git worktree prune`) are cleaned up so an idle local workspace stays on `dev` with **only `main` and `dev`** locally.
