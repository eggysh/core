# GitHub & Production Readiness Specification (Non-Negotiable)

This document defines the **immutable, zero-exception GitHub Supply-Chain, Repository Governance, Security, and Production Readiness specification** for **@eggysh/core** (the zero-runtime-dependency Node 24 TypeScript Single Source of Truth library powering `@eggysh/cli`, `@eggysh/gitops`, and `@eggysh/platform`). Every AI coding agent and human contributor **MUST** obey every rule in this specification, keep **100% unit/integration/E2E test coverage (zero untested code)**, pass **ESLint** (`pnpm lint`, `--max-warnings=0`), and pass `pnpm check:security` (`node scripts/verify-security.mjs` + `node scripts/verify-production-readiness.mjs`) with zero security risks.

---

## 1. GitHub Repository & Actions Best Practices

1. **40-Char Commit SHA Pinning (`uses: owner/repo@<40-hex-sha> # vX.Y.Z`):**
   - Every external GitHub Action in `.github/workflows/*.yml` **MUST** be pinned to an immutable 40-character hexadecimal commit SHA (never mutable `@v4`, `@latest`, or `@main` refs).
2. **Least-Privilege `GITHUB_TOKEN`, Timeouts, & Zero Persisted Credentials:**
   - Declare minimal explicit `permissions:` (`contents: read` by default), explicit `timeout-minutes:` on every job, `concurrency:` groups, and `persist-credentials: false` on every `actions/checkout` step.
3. **Zero Workflow Script Injection:**
   - Never interpolate untrusted GitHub event expressions (`github.event.issue.title`, `github.event.issue.body`, `github.event.pull_request.title`, `github.event.pull_request.body`, `github.event.comment.body`, `github.head_ref`) directly inside `run:` shell scripts. Pass values exclusively through `env:` variables or verified Node 24 actions.
4. **Automated SAST (`CodeQL`), Dependency Review, & Dependabot:**
   - Keep `.github/workflows/codeql.yml` (CodeQL static analysis), PR `dependency-review` in `.github/workflows/ci.yml`, and weekly `.github/dependabot.yml` updates active.
5. **Repository Governance & Signed GitOps Discipline:**
   - Protect critical paths (`/eggy/`, `/.github/`, `/.githooks/`, `/scripts/verify-production-readiness.mjs`) via `.github/CODEOWNERS`, maintain private vulnerability reporting instructions in `SECURITY.md`, enforce signed commits + branch/tag rulesets across `dev` and `main`, and run `.githooks/pre-commit` locally (`git config core.hooksPath .githooks`).

---

## 2. Production Library Security, Determinism, & SSoT Invariants (`@eggysh/core`)

1. **Zero Runtime Dependencies & Pure Deterministic Exports:**
   - Keep `src/**/*.ts` strictly on Node 24 built-ins with zero `"dependencies"` in `package.json`, forbid `package-lock.json` and `yarn.lock`, and keep all preset codecs, branch matrix validators, and scaffolding builders 100% deterministic.
2. **Hardened Outbound HTTP & Bounded Response Reads:**
   - Enforce HTTPS on `GITHUB_API_URL` and broker URLs (HTTP allowed only for loopback in local tests), set `redirect: "error"`, apply `AbortSignal.timeout(...)` on every `fetch`, enforce bounded response reads before JSON parsing, and never commit `.env*` secrets or private keys.
3. **SSoT Consumer Parity, Cloud-Signed Tags, & Attested Package Releases:**
   - With sibling checkouts at `../cli/src` and `../platform/packages/core/src` present (missing sibling directories are skipped rather than proving parity), keep `node scripts/sync-consumers.mjs --check` at 100% SHA-256 parity across `@eggysh/cli` and `@eggysh/platform`, verify tarball integrity via `pnpm pack --dry-run`, and ship exclusively through governed SemVer releases (`.github/workflows/release.yml` requests cloud-signed annotated tags via `api.eggy.sh` `@eggyshbot` Ed25519 `SSHSIG`, packs via `pnpm pack --out "%s-%v.tgz"`, attests via `actions/attest` when public or `vars.ENABLE_ATTESTATIONS == 'true'`, publishes to GitHub Packages `https://npm.pkg.github.com` via `--registry` and `npmjs.com` `https://registry.npmjs.org` via `publish-npmjs` tokenless OIDC Trusted Publishing configured once via `eggy npm trust` with automatic `npm stage publish` fallback if `--staged-only` is active, and uploads the attested tarball to GitHub Releases; no web domain).
4. **Unprotected Repository & Private GitHub Free Plan Compatibility (Audit Note):**
   - `applyRepositoryGovernance` (`src/governance.ts`) intentionally degrades gracefully on GitHub Free private-repo HTTP `403` (`isGitHubRulesetPlanRestrictionError`) by rolling back `delete_branch_on_merge: false`, returning `rulesetsApplied: false, rulesetsSkippedDueToPlan: true`, and surfacing `formatUnprotectedRepositoryWarning(...)` rather than throwing. All scaffolded release/package/deploy workflows guard `actions/attest*` on `github.event.repository.private == false || vars.ENABLE_ATTESTATIONS == 'true'` and emit `::warning::` + `$GITHUB_STEP_SUMMARY` alerts whenever deploying an unprotected repository (see `eggy/GITFLOW_STRICT.md` Section 3).
