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
   - **Tokenless `npmjs.com` OIDC Direct Publishing & Stage Fallback:** Enable **Allowed actions -> `Allow npm publish` (Direct publishing)** on `https://www.npmjs.com/package/@eggysh/core/access` (or `npm trust github @eggysh/core --repo eggysh/core --file release.yml --allow-publish --allow-stage-publish -y`) for zero-approval releases with the green Sigstore Provenance badge; if a repository keeps npm's default `npm stage publish`-only policy, `publish-npmjs` automatically falls back to `npm stage publish` instead of failing on `403 OIDC permission denied for this action`.
