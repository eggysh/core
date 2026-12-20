# Eggy Core (`@eggysh/core`)

Zero-runtime-dependency **Node 24** TypeScript ESM Single Source of Truth powering [`@eggysh/cli`](https://github.com/eggysh/cli), [`@eggysh/gitops`](https://github.com/eggysh/gitops), and [`@eggysh/platform`](https://eggy.sh).

## Highlights

- **Zero Runtime Dependencies**: Pure Node 24 built-ins & isomorphic TypeScript (`0` third-party runtime packages).
- **3-Tier Zero-Sync-Commit GitFlow & 5-Environment App Governance**: Strict `<type>: <summary>` & `release: v<version>` validators, `KNOWN_EGGY_GITHUB_APPS` (`eggysh`, `eggysh-hot`, `eggysh-stg`, `eggysh-dev`, `eggysh-local`), multi-app `bypass_actors` Ruleset builders (including `Eggy dependabot Pool Protection` for `chore/dependabot`), and Conventional Commits Markdown changelog generation.
- **9-Character Eggy & `shadcn/ui` Preset Codecs**: Compact v5 `eggy-preset-token` (`e09m`...) and `ui.shadcn.com/create` (`b44FiwNyC`...) codecs with shell-injection sanitization and OKLCH design token builders.
- **4-Stage Multi-Target Distribution & Hardened Workflows**: 40-char SHA-pinned GitHub Actions generators for Vercel, Self-Host Coolify + Tailscale Zero-Trust, Multi-Arch OCI Docker + Cosign, Dual-Registry NPM OIDC Provenance, Mobile (Expo EAS / Play Store / TestFlight), Desktop (Tauri v2 Ed25519 Signed Auto-Updater), and GitHub Marketplace Actions/Apps.

## Verification

```sh
pnpm verify
```
