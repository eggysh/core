# GitHub Copilot Instructions — `@eggysh/core`

This repository implements **Eggy Core** (`@eggysh/core`), the zero-runtime-dependency Node 24 TypeScript ESM Single Source of Truth library for the Eggy ecosystem.

Always follow `AGENTS.md`, `eggy/GITFLOW_STRICT.md`, `eggy/PRODUCTION_READINESS.md`, and `eggy/AI_AUTOPILOT.md`. Every single time you finish executing **any** user prompt that changes files (`git status --porcelain` non-empty) and passes 100% of checks (`pnpm verify`), sync from your task's actual remote base branch (`origin/dev`, `origin/hotfix/v*`, or `origin/release/v*`) first, resolve any conflicts semantically, fast re-check uncommitted files, and auto-commit locally before ending your reply via `eggy commit --check` (or `npx --yes @eggysh/cli commit --check` — `1 completed prompt = 1 new local commit`, never push/release/publish unless explicitly requested).
