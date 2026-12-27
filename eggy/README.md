# Eggy Governance & Architecture Directory (`@eggysh/core`)

This `eggy/` directory centralizes the AI instructions, architecture specifications, zero-cost 3rd-party stack blueprints, and production readiness rules for `@eggysh/core`, keeping the core library 100% deterministic and zero-runtime-dependency.

- [`LEGAL_COMPLIANCE.md`](./LEGAL_COMPLIANCE.md) — **International Legal, IP, Privacy & Regulatory Compliance Policy** (mandatory Pre-Execution AI Confirmation Gate — STOP and confirm with the user first whenever a prompt could violate any legal rule).
- [`COPYRIGHT_AND_AUTHOR.md`](./COPYRIGHT_AND_AUTHOR.md) — **Internal Eggy Copyright (`Eggy`), Author (`Muhammad Rendra`), & Zero-Exposed-Email Policy** (mandatory for every AI agent creating or editing Eggy repository files).
- [`EGGYSH_LATEST_VERSION_POLICY.md`](./EGGYSH_LATEST_VERSION_POLICY.md) — **Mandatory Immediate Latest-Version Policy for All `https://github.com/eggysh` Sources** (`eggysh/*` & `@eggysh/*` latest-version bump + Dependabot `cooldown.exclude`).
- [`GITFLOW_STRICT.md`](./GITFLOW_STRICT.md) & [`AI_AUTOPILOT.md`](./AI_AUTOPILOT.md) — **Strict Eggy GitFlow & 5 Mandatory Task Rules** (zero-untested-code unit + integration + E2E tests, `README.md` sync, ESLint `--max-warnings=0`, zero-risk security check via `pnpm check:security`, and per-prompt `eggy commit --check`).
- [`SECRET_ENV_POLICY.md`](./SECRET_ENV_POLICY.md) — **Universal Private Secret & Sensitive Environment Policy** (always store secrets as `sensitive` / encrypted Secrets / runtime-only across Vercel & all 3rd-party providers).
