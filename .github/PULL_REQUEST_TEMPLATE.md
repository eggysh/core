<!--
MANDATORY PULL REQUEST RULES (enforced & auto-filled by eggysh/gitops):
1. Allowed Branch Topology:
   - Target `main`: ONLY accepts PRs from `release/v*` or `hotfix/v*` (Create a Merge Commit).
   - Target `hotfix/v*`: ONLY accepts PRs from `fix/*` branches (`fix: <summary>` — Squash & Merge).
   - Target `release/v*`: ONLY accepts PRs from `fix/*` branches (`fix: <summary>` — Squash & Merge).
   - Target `dev` / `development`: ONLY accepts PRs from `<type>/*` branches (`feat/*`, `fix/*`, `chore/*`, `docs/*`, etc. — Squash & Merge), plus trusted GitHub App bots.
2. 1 Issue = 1 Branch = 1 Pull Request:
   - Set the PR title to match the linked open Issue title character-for-character (individual commits inside the work branch may have distinct Conventional Commit messages).
   - `issues:` and `commits:` will be populated automatically by eggysh/gitops (and merging closes the linked Issue and deletes the branch).
3. Mandatory 5 Smart Engineering & Security Rules (Definition of Done):
   - Real behavioral unit, integration, and E2E tests added/updated for runtime logic (zero fake import-scanner tests).
   - `README.md` updated only when public commands, flags, env vars, or external API contracts change.
   - `pnpm verify` (`pnpm test`, `pnpm lint` with `eslint --max-warnings=0`, strict unused-vars, and `pnpm check:security`) passed with 0 errors, 0 warnings, and 0 security risks.
4. Release PRs targeting `main` (`release: v<version>`):
   - Version MUST be strictly higher than the latest existing release.
   - Write a concise release note below (`issues:` and `commits:` will be placed below your release note automatically).
   - If `v<version>` increments the MAJOR version number, include `BREAKING CHANGE: <reason>` in both this PR description and the merge commit description.
   - Once checks pass, promote via `eggy production` (or comment `/production` / `/release`) so Eggy merges it as a Verified merge commit, mints cloud-signed annotated tags (`@eggyshbot`), and publishes the GitHub Release & packages.
-->
