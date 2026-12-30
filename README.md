# Eggy Core (`@eggysh/core`)

Eggy core library powering project setup, workflow rules, code security, and automation.

*Zero-runtime-dependency Node 24 TypeScript ESM Single Source of Truth library powering [`@eggysh/cli`](https://github.com/eggysh/cli), [`@eggysh/gitops`](https://github.com/eggysh/gitops), [`@eggysh/platform`](https://eggy.sh), and [`@eggysh/docs`](https://docs.eggy.sh).*

## Architecture & Highlights

- **Zero Runtime Dependencies**: Pure Node 24 built-ins and isomorphic TypeScript (`0` third-party npm runtime dependencies).
- **3-Tier Zero-Sync-Commit GitFlow & 6 Signed GitHub Rulesets**:
  - Strict Conventional Commits (`12` canonical types, optional scope, breaking `!`, and `release: v<version>`) and SemVer 2.0 monotonic calculators (`gitops.ts`).
  - `KNOWN_EGGY_GITHUB_APPS` (`eggysh`, `eggysh-hot`, `eggysh-stg`, `eggysh-dev`, `eggysh-local`), multi-app `bypass_actors` Ruleset builders (including the 6th Ruleset `Eggy dependabot Pool Protection` for `chore/dependabot`), repository hardening builders, and **Unprotected Private GitHub Free Compatibility Mode** (`isGitHubRulesetPlanRestrictionError`, `isGitHubDraftPrPlanRestrictionError`, `formatUnprotectedRepositoryWarning`, automatic `delete_branch_on_merge: false` safety rollback, private-repo `actions/attest` guards, and persistent push/deploy upgrade warnings in `governance.ts` & workflow builders).
- **100% Cloud-Signed Annotated Tags (`@eggyshbot` Ed25519 `SSHSIG`) & Tokenless NPM OIDC**:
  - Pure Node 24 Ed25519 OpenSSH `SSHSIG` annotated tag signing and Git Smart-HTTP `git-receive-pack` push engine (`cloud-tag-signer.ts`), enabling green `Verified` badges on both `/releases` and `/tags` with zero local user GPG keys.
  - Tokenless `npmjs.com` OIDC Trusted Publishing workflows with Sigstore Build Provenance (`actions/attest`) and automatic `npm stage publish` fallback when `Allowed actions` restricts direct publishing.
- **9-Character Eggy & `shadcn/ui` Preset Codecs**:
  - Compact v5 `eggy-preset-token` (`e09m...`) and official `shadcn/ui` (`b44FiwNyC` default: `base-maia`, `@base-ui/react`, `neutral` + `pink`, `Outfit`, `lucide-react`, `pointer: true`, `rtl: false`) codecs with shell-injection sanitization and OKLCH design token builders (`shadcn-preset.ts`, `presets/`).
- **Integrations, Identity, MFA, & Cloud Catalogs**:
  - **73-provider Integrations Hub Catalog** across 12 categories (`integrations-catalog.ts`).
  - **14-provider Social OAuth/OIDC** metadata & hardened runtime blueprints with zero-rotation Apple `ES256` JWT synthesis and `nOAuth` email-verification guards (`oauth-providers.ts`).
  - **Zero-Touch 2FA & Passkeys**: RFC 6238 TOTP + `AES-256-GCM` envelope rotation + 10 keyed HMAC-SHA256 recovery codes + WebAuthn/FIDO2 Passkeys (`mfa-webauthn.ts`, `qr-svg.ts`).
  - **Multi-Cloud, Universal Multi-Reviewer, & Desktop Protocols**: Universal 3-Signal PR Review Gate & Zero-Ping-Pong config builders (`reviewer-adapter.ts`: `coderabbit`, `greptile`, `cursor`, `copilot`, `gemini`, `claude`, `none`), Vercel (`$0` Hobby) and Coolify v4 6-cloud self-hosting matrix (`cloud-providers.ts`), Tauri v2 Desktop IPC contracts (`desktop-protocol.ts`), and stage-aware `docs.eggy.sh` URL resolvers (`EGGY_DOCS_DOMAINS`).
- **4-Stage Multi-Target Distribution Generators**:
  - 40-char SHA-pinned GitHub Actions workflow generators (`distribution/`) for Vercel, Self-Host Coolify + Tailscale Zero-Trust, Multi-Arch OCI Docker + Cosign, Dual-Registry NPM OIDC Provenance, Mobile (Expo EAS / Google Play / TestFlight), Desktop (Tauri v2 Ed25519 Signed Auto-Updater), and GitHub Marketplace Actions/Apps.
- **Centralized `eggy/` Blueprints (`eggy-blueprint.ts`, `blueprints/`)**:
  - Generates `eggy/GITFLOW_STRICT.md` (including Eggy's **5 Strict Mandatory Task Rules**, `1 Prompt Completed = 1 Local Commit`, & Zero-Garbage-Branch/Worktree Hygiene), `eggy/AI_AUTOPILOT.md`, `eggy/DESIGN_SYSTEM.md`, `eggy/NEXTJS_BEST_PRACTICES.md`, `eggy/BACKEND_ARCHITECTURE.md`, `eggy/PRODUCTION_READINESS.md`, `eggy/SECRET_ENV_POLICY.md`, `eggy/THIRD_PARTY_STACK.md`, deterministic 5-rule task Issue Definition-of-Done checklist builders (`EGGY_MANDATORY_TASK_RULES`, `ensureEggyTaskIssueBodyWithMandatoryChecklist`), **turnkey VPN-only Backoffice + `$0` Serverless Tailscale Control-Plane scaffolding & provisioner blueprints** (`resolveTailscaleOAuthCredentialsFromEnv`, `verifyTailscaleControlPlaneAccess`, `buildBackofficeProvisionScriptMjs`, 2-Tier CGNAT/DNS64+NAT64 & Per-OS `4s` disconnect VPN engine), and zero-dependency provisioner & secret-env-policy / Deepsec command-builder (`secret-env-policy.ts`, `buildDeepsecInitCommandArgs`) blueprints.

## Package Subpath Exports

| Subpath | Module | Purpose |
| :--- | :--- | :--- |
| `@eggysh/core` | `dist/index.js` | Full barrel export across all core modules |
| `@eggysh/core/gitops` | `dist/gitops.js` | SemVer 2.0, Conventional Commits, PR/Issue validators, Dependabot pool & changelog |
| `@eggysh/core/policy` | `dist/policy.js` | OIDC token policy schema & branch/actor verification |
| `@eggysh/core/governance` | `dist/governance.js` | 6 GitHub Rulesets, 5-stage App registry, & repository hardening |
| `@eggysh/core/scaffolding` | `dist/scaffolding.js` | Complete repository scaffolding, workflows, & `.githooks/*` generators |
| `@eggysh/core/oidc-client` | `dist/oidc-client.js` | Hardened OIDC broker URL validation (SSRF/rebinding guards) |
| `@eggysh/core/github-client` | `dist/github-client.js` | Hardened REST/GraphQL GitHub client + Smart-HTTP cloud tag signing |
| `@eggysh/core/errors` | `dist/errors.js` | Typed deterministic Eggy error hierarchy |

## Single Source of Truth Consumer Sync

`@eggysh/core` synchronizes shared source files byte-for-byte (verified via SHA-256) into `@eggysh/platform` (`packages/core/src/*`) and `@eggysh/cli` (`src/{enums,blueprints}/*`, `src/eggy-blueprint.ts`, `src/presets/public-suffix-list.ts`).

**Prerequisites:** Run these commands from a sibling workspace layout where `../platform/packages/core/src` and `../cli/src` exist relative to the `@eggysh/core` checkout (the script skips missing sibling directories).

```sh
# Synchronize @eggysh/core -> @eggysh/platform & @eggysh/cli
node scripts/sync-consumers.mjs

# Verify 100% SHA-256 consumer parity without writing
node scripts/sync-consumers.mjs --check
```

## Documentation & Ecosystem

- **Documentation (5 Stages)**: [`docs.eggy.sh`](https://docs.eggy.sh) (PROD) · [`docs-stg.eggy.sh`](https://docs-stg.eggy.sh) (STG) · [`docs-hot.eggy.sh`](https://docs-hot.eggy.sh) (HOT) · [`docs-dev.eggy.sh`](https://docs-dev.eggy.sh) (DEV) · `http://localhost:3002` (LOCAL)
- **Eggy Studio**: [`eggy.sh`](https://eggy.sh) · **API & OIDC Broker**: [`api.eggy.sh`](https://api.eggy.sh)

## Verification

```sh
pnpm verify
```

## License & Trademarks

Copyright (c) 2026 Eggy. Author: [Muhammad Rendra](https://github.com/mnrendra). Licensed under the [MIT License](./LICENSE). See [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md).

All third-party product names and marks referenced in catalogs or blueprints (including GitHub, GitHub Copilot, Google, Gemini, Apple, Microsoft, Meta, Anthropic Claude, CodeRabbit, Greptile, Cursor, AWS, Vercel, Supabase, Neon, Cloudflare, Resend, Polar.sh, Stripe, Coolify, Docker, npm, and Tauri) are trademarks of their respective owners and are excluded from the MIT license grant. Eggy is an independent platform and is not affiliated with, sponsored by, or endorsed by any third-party provider.
