@eggy/COPYRIGHT_AND_AUTHOR.md
@eggy/LEGAL_COMPLIANCE.md
@eggy/EGGYSH_LATEST_VERSION_POLICY.md
@eggy/GITFLOW_STRICT.md
@eggy/AI_AUTOPILOT.md
@eggy/PRODUCTION_READINESS.md
@eggy/SECRET_ENV_POLICY.md
@eggy/THIRD_PARTY_STACK.md

# AGENTS.md

Instructions for AI coding agents working in **@eggysh/core** (the zero-runtime-dependency Node 24 TypeScript Single Source of Truth library for the Eggy ecosystem).

Mandatory specifications referenced by this repository:
- `eggy/LEGAL_COMPLIANCE.md` (Mandatory Pre-Execution Legal Confirmation Gate — STOP and ask the user for confirmation before executing any prompt that could violate international legal, IP, privacy, billing, or compliance rules)
- `eggy/EGGYSH_LATEST_VERSION_POLICY.md` (Mandatory Immediate Latest-Version Policy for all `https://github.com/eggysh` `eggysh/*` and `@eggysh/*` sources & zero-cooldown Dependabot `exclude`)
- `eggy/GITFLOW_STRICT.md`
- `eggy/PRODUCTION_READINESS.md`
- `eggy/AI_AUTOPILOT.md`

## Repository Layout

- `package.json` — Package metadata (`@eggysh/core`), subpath exports (`.`, `./gitops`, `./policy`, `./governance`, `./scaffolding`, `./oidc-client`, `./github-client`, `./errors`), zero runtime `dependencies`, Node 24 engine constraint, and scripts (`build`, `typecheck`, `test`, `verify`).
- `src/` — Pure, deterministic, zero-dependency TypeScript modules (`gitops.ts`, `governance.ts`, `policy.ts`, `shadcn-preset.ts`, `backend-preset.ts`, `features-preset.ts`, `eggy-blueprint.ts`, `cloud-providers.ts`, `cloud-gitops-types.ts`, `scaffolding.ts`, `oidc-client.ts`, `github-client.ts`, `integrations-catalog.ts`, `oauth-providers.ts`, `mfa-webauthn.ts`, `qr-svg.ts`, `desktop-protocol.ts`).
- `test/core.test.ts` — Unit & security regression tests (`node:test`).

## Non-Negotiable Rules

1. **Zero npm runtime dependencies.** Never add `"dependencies"` to `package.json`; keep all modules strictly on Node 24 built-ins and pure TypeScript.
2. **Fail closed & prevent shell/workflow injection.** Sanitize workflow messages, pin every generated GitHub Action to a 40-char commit SHA, and enforce `redirect: "error"` + `AbortSignal.timeout(...)` on HTTP helpers.
3. **Strict Eggy GitFlow, 5 Strict Mandatory Task Rules, \`release/*\` & \`hotfix/v*\` \`fix/*\`-ONLY Rule, Default Release Freeze, Mandatory Auto-\`dev\` Task Creation, Per-Prompt Local Auto-Commit (\`1 prompt completed = 1 new commit\` via \`eggy commit\`), & Zero-Garbage-Branch Hygiene (\`eggy/GITFLOW_STRICT.md\`).** For every task started via \`eggy task\` or Eggy Studio, ALWAYS: (1) add/update unit tests (+ integration, component, & E2E tests when applicable); (2) update \`README.md\` when changes relate to documented behavior or affect users/readers; (3) run unit, integration, component, and E2E test suites at task completion (100% pass); (4) run code lint checks (\`eslint\` default); and (5) run security checks (\`pnpm verify\` / \`scripts/verify-production-readiness.mjs\`). Run \`pnpm verify\` before finishing. Never commit directly on protected branches (\`main\`, \`dev\`, \`release/*\`, \`hotfix/*\`), never use manual \`git checkout -b\` / \`git switch -c\`, and never push, tag, release, or publish unless explicitly requested by the user. **\`release/*\` and \`hotfix/v*\` branches strictly accept ONLY non-breaking \`fix/*\` (\`fix: <summary>\`) changes** — whenever a user requests ANY non-\`fix\` task (\`feat\`, \`docs\`, \`refactor\`, \`perf\`, \`test\`, \`chore\`, \`ci\`, \`build\`, \`style\`, \`revert\`, or breaking \`!\`), even while checked out on \`release/*\`, \`hotfix/v*\`, \`main\`, \`dev\`, or an active \`fix/*\` staging/hotfix branch, immediately run \`eggy task <non-fix-type> "<summary>"\` (with \`--carry\` if uncommitted edits exist) to create the 1:1 GitHub Issue and create-or-checkout \`<type>/<slug>\` from \`origin/dev\`. By default, newer \`dev\` commits are strictly frozen out of active \`release/v*\` / \`hotfix/v*\`: \`eggy release\` blocks while any \`release/v*\` or \`hotfix/v*\` is in flight or \`dev\` is behind \`main\`; \`eggy production\` promotes only the frozen release/hotfix (active \`hotfix/v*\` takes strict priority) and syncs \`main -> dev\`; \`--sync-dev\` (forbidden on \`hotfix/v*\`) and \`--cherry-pick <fix-sha>\` are \`[NOT RECOMMENDED]\` non-breaking \`fix\`-only escape hatches. Every single time you finish executing **any** user prompt that modifies, adds, or deletes any file (\`git status --porcelain\` non-empty; pure read-only Q&A with 0 changed files skips committing) and passes 100% of unit tests, security checks, SSoT parity checks, typechecks, and verifiers, always sync from the task's actual base branch first (\`origin/<baseBranch>\`, e.g. \`origin/dev\`, falling back to local \`<baseBranch>\` only when offline), resolve any conflicts semantically (preserving both upstream \`origin/<baseBranch>\` changes and the task branch's intent), fast re-check uncommitted files with non-committing targeted checks until 100% pass, and **before ending your reply**, auto-commit locally via \`eggy commit --check\` (or \`npx --yes @eggysh/cli commit --check\` if \`eggy\` is not globally in \`PATH\`, without pushing). After any explicit \`eggy push\`, \`eggy production\`, or \`eggy sync --clean\`, ensure all merged/orphan garbage branches and abandoned linked \`git worktree\` directories are pruned so an idle local clone keeps **only \`main\` and \`dev\`**.
4. **Unprotected Private Repository Compatibility & Persistent Warnings (Audit Note — `eggy/GITFLOW_STRICT.md` Section 3):** Never re-introduce hard-blocks on GitHub Free private repos returning HTTP `403` for Branch/Tag Rulesets or Draft PRs. Always preserve `delete_branch_on_merge: false` safety rollback, software CI/review merge guards, private-repo `actions/attest*` guards, and persistent upgrade warnings on every push and deploy.
