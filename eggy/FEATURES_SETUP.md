# Zero-Cost Library QA & SSoT Sync Setup — `@eggysh/core`

1. **GitHub CLI Authentication (`$0`):**
   - Run `gh auth login` (or export `GH_TOKEN` / `GITHUB_TOKEN` in CI — never pass tokens via CLI arguments).
2. **Eggy GitHub App (`https://github.com/apps/eggysh`), CodeRabbit (`Free`), & Codecov (`Free`):**
   - Keep `.github/eggy.json`, `.coderabbit.yaml`, `codecov.yml`, and `.github/workflows/{ci,codeql,release}.yml` active.
3. **Single Source of Truth Consumer Sync (`@eggysh/cli` & `@eggysh/platform`):**
   - With sibling checkouts present at `../cli/src` and `../platform/packages/core/src` (the script skips missing sibling directories rather than establishing cross-consumer parity), run `node scripts/sync-consumers.mjs` after modifying any file under `src/*` and verify `node scripts/sync-consumers.mjs --check` reports 100% SHA-256 parity across all consumer files.
4. **Package Distribution (`npm-library` — No Web Deployment Domain):**
   - `@eggysh/core` is a pure Node 24 TypeScript ESM library whose `.github/workflows/release.yml` packs via `pnpm pack --out "%s-%v.tgz"`, attests the tarball (`actions/attest`), publishes to GitHub Packages (`https://npm.pkg.github.com` via `--registry`) and `npmjs.com` (`https://registry.npmjs.org` via OIDC Trusted Publishing / `NPM_TOKEN` in `publish-npmjs`), and uploads the attested tarball to GitHub Releases.
