# Zero-Cost Library QA & SSoT Sync Setup — `@eggysh/core`

1. **GitHub CLI Authentication (`$0`):**
   - Run `gh auth login` (or export `GH_TOKEN` / `GITHUB_TOKEN` in CI — never pass tokens via CLI arguments).
2. **Eggy GitHub App (`https://github.com/apps/eggysh`), CodeRabbit (`Free`), & Codecov (`Free`):**
   - Keep `.github/eggy.json`, `.coderabbit.yaml`, `codecov.yml`, and `.github/workflows/{ci,codeql,release}.yml` active.
3. **Single Source of Truth Consumer Sync (`@eggysh/cli` & `@eggysh/platform`):**
   - With sibling checkouts present at `../cli/src` and `../platform/packages/core/src` (the script skips missing sibling directories rather than establishing cross-consumer parity), run `node scripts/sync-consumers.mjs` after modifying any file under `src/*` and verify `node scripts/sync-consumers.mjs --check` reports 100% SHA-256 parity across all consumer files.
4. **Package Distribution (`npm-library` — No Web Deployment Domain):**
   - `@eggysh/core` is a pure Node 24 TypeScript ESM library whose `.github/workflows/release.yml` packs via `pnpm pack --out "%s-%v.tgz"`, attests the tarball (`actions/attest`), publishes to GitHub Packages (`https://npm.pkg.github.com` via `--registry`) and `npmjs.com` (`https://registry.npmjs.org` via tokenless OIDC Trusted Publishing in `publish-npmjs`), and uploads the attested tarball to GitHub Releases.
   - **Cloud-Signed Annotated Tags (Zero Local User GPG):** Release tags (`vX.Y.Z`) and floating tags (`vX.Y`, `vX`) are signed in the cloud on `api.eggy.sh` (`@eggyshbot` Ed25519 `SSHSIG` over Git Smart-HTTP) so GitHub displays green `Verified` on both `/releases` and `/tags` without requiring local user GPG/SSH keys.
   - **Tokenless `npmjs.com` OIDC Direct Publishing (1-Time CLI Setup, Forever Automated):** Run `eggy npm trust` once on Day 0 (automatically handles `npm login`, initial `0.0.1` bootstrap if `404`, and `npm trust github @eggysh/core --repo eggysh/core --file release.yml --allow-publish --allow-stage-publish -y` — zero manual `npmjs.com/.../access` browser steps). Direct `--allow-publish` is protected by Eggy's 0-bypass signed `main` Ruleset and 40-char SHA-pinned workflows; if `--staged-only` is intentionally chosen, `publish-npmjs` automatically falls back to `npm stage publish` and can be approved via `eggy npm approve`.
