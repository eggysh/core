# AGENTS.md

Instructions for AI coding agents working in **@eggysh/core** (the zero-runtime-dependency Node 24 TypeScript Single Source of Truth library for the Eggy ecosystem).

Mandatory specifications referenced by this repository:
- `eggy/PRODUCTION_READINESS.md`
- `eggy/AI_AUTOPILOT.md`

## Repository Layout

- `package.json` — Package metadata (`@eggysh/core`), subpath exports (`.`, `./gitops`, `./policy`, `./governance`, `./scaffolding`, `./oidc-client`, `./github-client`, `./errors`), zero runtime `dependencies`, Node 24 engine constraint, and scripts (`build`, `typecheck`, `test`, `verify`).
- `src/` — Pure, deterministic, zero-dependency TypeScript modules (`gitops.ts`, `governance.ts`, `policy.ts`, `shadcn-preset.ts`, `backend-preset.ts`, `features-preset.ts`, `eggy-blueprint.ts`, `cloud-providers.ts`, `cloud-gitops-types.ts`, `scaffolding.ts`, `oidc-client.ts`, `github-client.ts`, `integrations-catalog.ts`, `oauth-providers.ts`, `mfa-webauthn.ts`, `qr-svg.ts`, `desktop-protocol.ts`).
- `test/core.test.ts` — Unit & security regression tests (`node:test`).

## Non-Negotiable Rules

1. **Zero npm runtime dependencies.** Never add `"dependencies"` to `package.json`; keep all modules strictly on Node 24 built-ins and pure TypeScript.
2. **Fail closed & prevent shell/workflow injection.** Sanitize workflow messages, pin every generated GitHub Action to a 40-char commit SHA, and enforce `redirect: "error"` + `AbortSignal.timeout(...)` on HTTP helpers.
3. **Run `pnpm verify` before finishing.** Do not commit, tag, or push unless explicitly requested by the user.
