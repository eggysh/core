---
name: Issue
about: Create a task, bug fix, chore, or release issue
title: "feat: "
labels: ""
assignees: ""
---

<!--
MANDATORY ISSUE RULES:
1. Title format (REQUIRED):
   - Regular issue: `<type>: <short-summary>` using Conventional Commits
     (`feat`, `fix`, `security`, `perf`, `refactor`, `docs`, `build`, `ci`, `chore`, `test`, `style`, `revert`)
     Examples: `chore: update md files`, `feat: add repo ruleset preset`, `fix: handle 422 error`
   - Release issue: `release: v<major>.<minor>.<patch>` (must be strictly higher than existing latest release)
     Examples: `release: v0.1.0`, `release: v1.0.0`
2. Creating a regular issue automatically creates a dedicated branch checked out from `dev` (every `release/*` and `hotfix/v*` branch strictly accepts ONLY non-breaking `fix: <summary>` -> `fix/*` tasks via `eggy task fix "<bug>" --release` or `eggy hotfix "<bug>"`; all non-`fix` and breaking `!` tasks always branch from `dev`).
3. Security vulnerabilities: DO NOT open a public issue — report privately via SECURITY.md.
   Never paste GitHub personal access tokens or installation tokens.
-->

## Summary

<!-- Describe what needs to be done or released and why. -->

## Acceptance Criteria

- [ ]

## Mandatory Eggy Task Checklist (5 Smart Engineering & Security Rules)

- [ ] **1. Real Behavioral Tests:** Add or update behavioral unit, integration, component, or E2E tests executing runtime logic (zero fake import-scanner tests).
- [ ] **2. Public-Contract `README.md` Update:** Update `README.md` only when public commands, flags, env vars, or external API contracts change.
- [ ] **3. Two-Speed Verification (100% Pass):** Run `pnpm verify:fast` during local iterations and full `pnpm verify` (`pnpm test`) before push/release.
- [ ] **4. Code Lint & Strict Unused-Vars (`eslint` Default):** Pass `pnpm lint` (`eslint --max-warnings=0`) and TypeScript unused-locals/parameters checks.
- [ ] **5. Zero-Risk Security Check:** Pass `pnpm check:security` (`scripts/verify-security.mjs` + `scripts/verify-production-readiness.mjs`) with zero risks.
