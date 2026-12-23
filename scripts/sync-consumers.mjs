#!/usr/bin/env node
/**
 * Copyright (c) 2026 Eggy
 * @author Muhammad Rendra <https://github.com/mnrendra>
 * @license MIT
 */
/**
 * Zero-dependency Single Source of Truth synchronizer & SHA-256 byte-parity verifier.
 *
 * Keeps `@eggysh/core` as the canonical Single Source of Truth while preserving:
 *  1. Standalone Git repo builds & Next.js 16 `turbopack.root` boundaries in `@eggysh/platform`
 *     (zero out-of-root symlinks).
 *  2. Zero npm runtime dependencies in `@eggysh/cli` (`src/enums/*` compiled directly into `dist/`).
 *
 * Usage:
 *   node scripts/sync-consumers.mjs          # syncs @eggysh/core -> @eggysh/platform & @eggysh/cli
 *   node scripts/sync-consumers.mjs --check  # verifies 100% SHA-256 parity without writing
 */

import { createHash } from 'node:crypto'
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const CORE_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const CORE_SRC = join(CORE_ROOT, 'src')
const WORKSPACE_PARENT = resolve(CORE_ROOT, '..')
const PLATFORM_CORE_SRC = join(WORKSPACE_PARENT, 'platform', 'packages', 'core', 'src')
const CLI_SRC = join(WORKSPACE_PARENT, 'cli', 'src')

const CHECK_ONLY = process.argv.includes('--check')

const PLATFORM_SHARED_FILES = [
  'auth-types.ts',
  'backend-preset.ts',
  'cloud-gitops-types.ts',
  'cloud-providers.ts',
  'cloud-tag-signer.ts',
  'desktop-protocol.ts',
  'eggy-blueprint.ts',
  'errors.ts',
  'features-preset.ts',
  'github-client.ts',
  'gitops.ts',
  'governance.ts',
  'integrations-catalog.ts',
  'messaging-types.ts',
  'mfa-webauthn.ts',
  'monitoring-types.ts',
  'notification-types.ts',
  'oauth-providers.ts',
  'oidc-client.ts',
  'org-team-types.ts',
  'policy.ts',
  'qr-svg.ts',
  'saas-types.ts',
  'scaffolding.ts',
  'shadcn-preset.ts',
]

const PLATFORM_SHARED_DIRS = [
  'enums',
  'presets',
  'distribution',
  'blueprints',
  'scaffolding',
]

function sha256(content) {
  return createHash('sha256').update(content, 'utf8').digest('hex')
}

function listTsFilesRecursive(dir, prefix = '') {
  const entries = readdirSync(dir, { withFileTypes: true }).sort((a, b) =>
    a.name.localeCompare(b.name)
  )
  const out = []
  for (const entry of entries) {
    const rel = prefix ? `${prefix}/${entry.name}` : entry.name
    const full = join(dir, entry.name)
    if (entry.isDirectory()) {
      out.push(...listTsFilesRecursive(full, rel))
    } else if (entry.isFile() && entry.name.endsWith('.ts')) {
      out.push(rel)
    }
  }
  return out
}

function rewriteRelativeTsToJs(source) {
  return source.replace(
    /(from\s+['"])(\.\.?\/[^'"]+)\.ts(['"])/g,
    '$1$2.js$3'
  )
}

const driftErrors = []
let syncedCount = 0

function syncOrVerifyFile(targetFullPath, expectedContent, label) {
  const currentExists = existsSync(targetFullPath)
  const currentContent = currentExists ? readFileSync(targetFullPath, 'utf8') : null
  if (currentContent !== null && sha256(currentContent) === sha256(expectedContent)) {
    syncedCount += 1
    return
  }
  if (CHECK_ONLY) {
    driftErrors.push(
      currentExists
        ? `SHA-256 drift detected in ${label}`
        : `Missing synchronized consumer file ${label}`
    )
    return
  }
  mkdirSync(dirname(targetFullPath), { recursive: true })
  writeFileSync(targetFullPath, expectedContent, 'utf8')
  syncedCount += 1
}

// 1. Sync / verify `@eggysh/platform/packages/core/src`
if (existsSync(PLATFORM_CORE_SRC)) {
  for (const relFile of PLATFORM_SHARED_FILES) {
    const srcContent = readFileSync(join(CORE_SRC, relFile), 'utf8')
    syncOrVerifyFile(
      join(PLATFORM_CORE_SRC, relFile),
      srcContent,
      `platform/packages/core/src/${relFile}`
    )
  }

  for (const dirName of PLATFORM_SHARED_DIRS) {
    const subFiles = listTsFilesRecursive(join(CORE_SRC, dirName), dirName)
    for (const relSub of subFiles) {
      const srcContent = readFileSync(join(CORE_SRC, relSub), 'utf8')
      syncOrVerifyFile(
        join(PLATFORM_CORE_SRC, relSub),
        srcContent,
        `platform/packages/core/src/${relSub}`
      )
    }
  }
}

// 2. Sync / verify `@eggysh/cli/src/{enums,blueprints}/*` + `eggy-blueprint.ts`
if (existsSync(CLI_SRC)) {
  for (const dirName of ['enums', 'blueprints']) {
    const dirFiles = listTsFilesRecursive(join(CORE_SRC, dirName), dirName)
    for (const relFile of dirFiles) {
      const raw = readFileSync(join(CORE_SRC, relFile), 'utf8')
      const cliTransformed = rewriteRelativeTsToJs(raw)
      syncOrVerifyFile(
        join(CLI_SRC, relFile),
        cliTransformed,
        `cli/src/${relFile}`
      )
    }
  }
  const bpBarrel = rewriteRelativeTsToJs(
    readFileSync(join(CORE_SRC, 'eggy-blueprint.ts'), 'utf8')
  )
  syncOrVerifyFile(
    join(CLI_SRC, 'eggy-blueprint.ts'),
    bpBarrel,
    'cli/src/eggy-blueprint.ts'
  )
  const pslModule = rewriteRelativeTsToJs(
    readFileSync(join(CORE_SRC, 'presets', 'public-suffix-list.ts'), 'utf8')
  )
  syncOrVerifyFile(
    join(CLI_SRC, 'presets', 'public-suffix-list.ts'),
    pslModule,
    'cli/src/presets/public-suffix-list.ts'
  )
}

// 3. Cross-repo semantic parity guards (eggysh/gitops SHA pin, DEFAULT_COMMIT_TYPES, Object.hasOwn)
const GITOPS_ACTION_DIR = join(WORKSPACE_PARENT, 'gitops', 'action')
const corePinsContent = readFileSync(
  join(CORE_SRC, 'scaffolding', 'action-pins-and-config.ts'),
  'utf8'
)
const coreGitopsRefMatch = corePinsContent.match(
  /eggyshGitops:\s*'(eggysh\/gitops@[0-9a-f]{40}\s*#\s*v[^']+)'/
)
const canonicalGitopsRef = coreGitopsRefMatch?.[1] ?? null

if (canonicalGitopsRef && existsSync(join(CLI_SRC, 'templates.ts'))) {
  const cliTemplates = readFileSync(join(CLI_SRC, 'templates.ts'), 'utf8')
  if (!cliTemplates.includes(canonicalGitopsRef)) {
    driftErrors.push(
      `cli/src/templates.ts GITOPS_REF does not match @eggysh/core (${canonicalGitopsRef})`
    )
  }
}

if (existsSync(join(CLI_SRC, 'github.ts'))) {
  const cliGithub = readFileSync(join(CLI_SRC, 'github.ts'), 'utf8')
  if (!cliGithub.includes('Object.hasOwn(KNOWN_EGGY_GITHUB_APPS,')) {
    driftErrors.push(
      'cli/src/github.ts resolveKnownEggyAppId must use Object.hasOwn(KNOWN_EGGY_GITHUB_APPS, ...) to prevent prototype-key lookup.'
    )
  }
}

if (existsSync(join(GITOPS_ACTION_DIR, 'gitops.mjs'))) {
  const coreGitopsSrc = readFileSync(join(CORE_SRC, 'enums', 'gitflow.ts'), 'utf8')
  const actionGitopsSrc = readFileSync(join(GITOPS_ACTION_DIR, 'gitops.mjs'), 'utf8')
  const extractTypes = (src) => {
    const m = src.match(/DEFAULT_COMMIT_TYPES\s*=\s*(?:Object\.freeze\(\s*)?\[([^\]]+)\]/)
    if (!m) return []
    return m[1]
      .split(',')
      .map((s) => s.trim().replace(/^['"]|['"]$/g, ''))
      .filter(Boolean)
  }
  const coreTypes = extractTypes(coreGitopsSrc)
  const actionTypes = extractTypes(actionGitopsSrc)
  if (coreTypes.length === 0 || coreTypes.join(',') !== actionTypes.join(',')) {
    driftErrors.push(
      `DEFAULT_COMMIT_TYPES drift between core/src/enums/gitflow.ts (${coreTypes.join(',')}) and gitops/action/gitops.mjs (${actionTypes.join(',')})`
    )
  }
}

if (driftErrors.length > 0) {
  console.error('Single Source of Truth consumer parity check failed:')
  for (const err of driftErrors) {
    console.error(`  - ${err}`)
  }
  console.error('Run `node scripts/sync-consumers.mjs` in `@eggysh/core` to synchronize.')
  process.exit(1)
}

console.log(
  CHECK_ONLY
    ? `Single Source of Truth SHA-256 parity verified across ${syncedCount} consumer files.`
    : `Synchronized ${syncedCount} Single Source of Truth files from @eggysh/core to consumers.`
)
