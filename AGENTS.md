# AGENTS.md

Instructions for AI coding agents working in **@eggysh/core** (the zero-runtime-dependency Node 24 TypeScript Single Source of Truth library for the Eggy ecosystem).

On-demand specifications (read only the spec relevant to the domain you are editing):
- [eggy/LEGAL_COMPLIANCE.md](./eggy/LEGAL_COMPLIANCE.md) — Mandatory Pre-Execution Legal Confirmation Gate (STOP and ask the user before any change risking legal, IP, privacy, billing, or compliance exposure)
- [eggy/COPYRIGHT_AND_AUTHOR.md](./eggy/COPYRIGHT_AND_AUTHOR.md) — Copyright Eggy & Author Muhammad Rendra header rules
- [eggy/EGGYSH_LATEST_VERSION_POLICY.md](./eggy/EGGYSH_LATEST_VERSION_POLICY.md) — Immediate latest-version policy for `eggysh/*` & `@eggysh/*`
- [eggy/GITFLOW_STRICT.md](./eggy/GITFLOW_STRICT.md) — Strict Eggy GitFlow & standing-branch hygiene
- [eggy/PRODUCTION_READINESS.md](./eggy/PRODUCTION_READINESS.md) — Supply-chain, 40-char Action SHA pinning, & security invariants
- [eggy/SECRET_ENV_POLICY.md](./eggy/SECRET_ENV_POLICY.md) — Fail-closed private/sensitive secret storage matrix
- [eggy/AI_AUTOPILOT.md](./eggy/AI_AUTOPILOT.md) & [eggy/THIRD_PARTY_STACK.md](./eggy/THIRD_PARTY_STACK.md)

## Repository Layout

- `package.json` — Package metadata (`@eggysh/core`), subpath exports (`.`, `./gitops`, `./policy`, `./governance`, `./scaffolding`, `./oidc-client`, `./github-client`, `./errors`), zero runtime `dependencies`, Node 24 engine constraint, and scripts (`build`, `typecheck`, `test`, `verify:fast`, `verify`).
- `src/` — Pure, deterministic, zero-dependency TypeScript modules (`gitops.ts`, `governance.ts`, `policy.ts`, `shadcn-preset.ts`, `backend-preset.ts`, `features-preset.ts`, `eggy-blueprint.ts`, `cloud-providers.ts`, `cloud-gitops-types.ts`, `scaffolding.ts`, `oidc-client.ts`, `github-client.ts`, `integrations-catalog.ts`, `oauth-providers.ts`, `mfa-webauthn.ts`, `qr-svg.ts`, `desktop-protocol.ts`).
- `test/` — Behavioral unit, integration, & E2E regression tests (`node:test`).

## Non-Negotiable Rules

1. **Zero npm runtime dependencies.** Never add `"dependencies"` to `package.json`; keep all modules strictly on Node 24 built-ins and pure TypeScript.
2. **Fail closed & prevent shell/workflow injection.** Sanitize workflow messages, pin every generated GitHub Action to a 40-char commit SHA, and enforce `redirect: "error"` + `AbortSignal.timeout(...)` on HTTP helpers.
3. **Strict Eggy GitFlow, 5 Smart Engineering & Security Rules, `release/*` & `hotfix/v*` `fix/*`-ONLY Routing, & Per-Prompt Local Auto-Commit (`eggy/GITFLOW_STRICT.md`).**
   - **Branch Discipline:** Never commit on `main`, `dev`, `release/*`, or `hotfix/*`, never run `git checkout -b` / `git switch -c`, and never push, tag, release, or publish unless explicitly requested. `release/*` and `hotfix/v*` accept **ONLY** non-breaking `fix/*` tasks (`eggy task fix "<bug>" --release` / `eggy hotfix "<bug>"`); route any non-`fix` or breaking `!` task to `origin/dev` via `eggy task <type> "<summary>"` (or `--offline` when air-gapped). Newer `dev` commits stay frozen out of active `release/v*` / `hotfix/v*` by default.
   - **5 Smart Rules:** (1) Author real behavioral tests for runtime logic (zero fake import-scanner tests); (2) update `README.md` only when public contracts/APIs/flags change; (3) use Two-Speed Verification (`pnpm verify:fast` locally, full `pnpm verify` before push/release); (4) pass `eslint --max-warnings=0` & strict TypeScript unused-vars; and (5) pass `pnpm check:security` (`scripts/verify-security.mjs` + `scripts/verify-production-readiness.mjs`).
   - **Per-Prompt Local Commit (`1 prompt = 1 commit`):** Whenever files changed (`git status --porcelain` non-empty), sync from `origin/<baseBranch>` (using Smart 5-Min Fetch TTL or falling back to local `<baseBranch>` when offline), resolve conflicts semantically, run fast non-committing targeted checks, and auto-commit locally via `eggy commit --check` without pushing. After `eggy push`, `eggy production`, or `eggy sync --clean`, prune merged branches/worktrees so an idle clone retains **only `main` and `dev`**.
4. **Unprotected Private Repository Compatibility (`eggy/GITFLOW_STRICT.md` Section 3):** Never re-introduce hard-blocks on GitHub Free private repos returning HTTP `403` for Rulesets or Draft PRs; preserve `delete_branch_on_merge: false`, software CI/review merge guards, private-repo `actions/attest*` guards, and persistent upgrade warnings.
