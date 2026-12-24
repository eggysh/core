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

## Mandatory Eggy Task Checklist (Strict Definition of Done)

- [ ] **1. Zero-Untested-Code Automated Tests:** Add or update unit tests (100% module coverage), plus integration, component, and E2E tests as applicable.
- [ ] **2. `README.md` Synchronized:** Update `README.md` whenever this task relates to documented behavior or affects repository users/readers.
- [ ] **3. All Test Suites Executed (100% Pass):** Run `pnpm test` (`test:unit`, `test:integration`, `test:e2e`) at the end of the task.
- [ ] **4. Code Lint Executed (`eslint` Default):** Run `pnpm lint` (`eslint --max-warnings=0`) with zero errors and zero warnings.
- [ ] **5. Zero-Risk Security Check Executed:** Run `pnpm check:security` (`scripts/verify-security.mjs` + `scripts/verify-production-readiness.mjs`) with zero security risks.
