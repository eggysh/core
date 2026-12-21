# Zero-Cost Library QA & SSoT Sync Setup — `@eggysh/core`

1. **GitHub CLI Authentication (`$0`):**
   - Run `gh auth login` (or export `GH_TOKEN` / `GITHUB_TOKEN` in CI — never pass tokens via CLI arguments).
2. **Eggy GitHub App (`https://github.com/apps/eggysh`), CodeRabbit (`Free`), & Codecov (`Free`):**
   - Keep `.github/eggy.json`, `.coderabbit.yaml`, `codecov.yml`, and `.github/workflows/{ci,codeql,release}.yml` active.
3. **Single Source of Truth Consumer Sync (`@eggysh/cli` & `@eggysh/platform`):**
   - After modifying any file under `src/*`, run `node scripts/sync-consumers.mjs` and verify `node scripts/sync-consumers.mjs --check` reports 100% SHA-256 parity across `@eggysh/cli` and `@eggysh/platform`.
4. **Package Distribution (`npm-library` — No Web Deployment Domain):**
   - `@eggysh/core` is a pure Node 24 TypeScript ESM library whose `.github/workflows/release.yml` publishes attested packages (`actions/attest`) to GitHub Packages (`https://npm.pkg.github.com`) and uploads the attested tarball to GitHub Releases (`package.json#publishConfig` is pre-configured for `https://registry.npmjs.org` when npmjs publication is enabled).
