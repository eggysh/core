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

import { execFileSync } from 'node:child_process'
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

// 2. Sync / verify `@eggysh/cli/src` across all 53 shared SSoT modules + 3 CLI compatibility barrels
const CLI_COMPAT_BARREL_SHIMS = [
  [
    'eggy-preset-token.ts',
    [
      '/**',
      ' * Copyright (c) 2026 Eggy',
      ' * @author Muhammad Rendra <https://github.com/mnrendra>',
      ' * @license MIT',
      ' */',
      "export * from './presets/index.js'",
      "export * from './distribution/index.js'",
      '',
    ].join('\n'),
  ],
  [
    'presets/preset-catalogs-and-state.ts',
    [
      '/**',
      ' * Copyright (c) 2026 Eggy',
      ' * @author Muhammad Rendra <https://github.com/mnrendra>',
      ' * @license MIT',
      ' */',
      "export * from './preset-catalogs.js'",
      "export * from './preset-state-and-matrix.js'",
      '',
    ].join('\n'),
  ],
  [
    'presets/distribution-workflows.ts',
    [
      '/**',
      ' * Copyright (c) 2026 Eggy',
      ' * @author Muhammad Rendra <https://github.com/mnrendra>',
      ' * @license MIT',
      ' */',
      "export * from '../distribution/index.js'",
      '',
    ].join('\n'),
  ],
]

if (existsSync(CLI_SRC)) {
  for (const relFile of PLATFORM_SHARED_FILES) {
    const raw = readFileSync(join(CORE_SRC, relFile), 'utf8')
    const cliTransformed = rewriteRelativeTsToJs(raw)
    syncOrVerifyFile(
      join(CLI_SRC, relFile),
      cliTransformed,
      `cli/src/${relFile}`
    )
  }

  for (const dirName of PLATFORM_SHARED_DIRS) {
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

  for (const [relShim, shimContent] of CLI_COMPAT_BARREL_SHIMS) {
    syncOrVerifyFile(
      join(CLI_SRC, relShim),
      shimContent,
      `cli/src/${relShim}`
    )
  }
}

// 3. Cross-repo semantic parity guards (eggysh/gitops latest tag SHA pin, policy spec sync, DEFAULT_COMMIT_TYPES, Object.hasOwn)
const GITOPS_ROOT = join(WORKSPACE_PARENT, 'gitops')
const GITOPS_ACTION_DIR = join(GITOPS_ROOT, 'action')
const corePinsContent = readFileSync(
  join(CORE_SRC, 'scaffolding', 'action-pins-and-config.ts'),
  'utf8'
)
const coreGitopsRefMatch = corePinsContent.match(
  /eggyshGitops:\s*'(eggysh\/gitops@[0-9a-f]{40}\s*#\s*v[^']+)'/
)
const canonicalGitopsRef = coreGitopsRefMatch?.[1] ?? null

function resolveLatestGitopsReleaseRef(gitopsRoot) {
  if (!existsSync(join(gitopsRoot, '.git'))) return null
  try {
    const rawTags = execFileSync('git', ['-C', gitopsRoot, 'tag', '--list', 'v*.*.*'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    })
    const parsed = rawTags
      .split(/\r?\n/)
      .map((line) => line.trim())
      .map((tag) => {
        const m = /^v(\d+)\.(\d+)\.(\d+)$/.exec(tag)
        if (!m) return null
        return {
          tag,
          major: Number(m[1]),
          minor: Number(m[2]),
          patch: Number(m[3]),
        }
      })
      .filter(Boolean)
      .sort(
        (a, b) =>
          b.major - a.major || b.minor - a.minor || b.patch - a.patch
      )
    const latest = parsed[0]
    if (!latest) return null
    const sha = execFileSync('git', ['-C', gitopsRoot, 'rev-list', '-n', '1', latest.tag], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim()
    if (!/^[0-9a-f]{40}$/.test(sha)) return null
    return `eggysh/gitops@${sha} # ${latest.tag}`
  } catch {
    return null
  }
}

const latestGitopsReleaseRef = resolveLatestGitopsReleaseRef(GITOPS_ROOT)
if (canonicalGitopsRef && latestGitopsReleaseRef && canonicalGitopsRef !== latestGitopsReleaseRef) {
  driftErrors.push(
    `core/src/scaffolding/action-pins-and-config.ts eggyshGitops (${canonicalGitopsRef}) does not match latest eggysh/gitops tag (${latestGitopsReleaseRef})`
  )
}

if (canonicalGitopsRef && existsSync(join(CLI_SRC, 'templates.ts'))) {
  const cliTemplatesPath = join(CLI_SRC, 'templates.ts')
  const cliTemplates = readFileSync(cliTemplatesPath, 'utf8')
  if (!cliTemplates.includes(canonicalGitopsRef)) {
    if (!CHECK_ONLY) {
      const updated = cliTemplates.replace(
        /eggysh\/gitops@[0-9a-f]{40}\s*#\s*v[0-9]+\.[0-9]+\.[0-9]+/g,
        canonicalGitopsRef
      )
      if (updated !== cliTemplates && updated.includes(canonicalGitopsRef)) {
        writeFileSync(cliTemplatesPath, updated, 'utf8')
        syncedCount += 1
      } else {
        driftErrors.push(
          `cli/src/templates.ts GITOPS_REF does not match @eggysh/core (${canonicalGitopsRef})`
        )
      }
    } else {
      driftErrors.push(
        `cli/src/templates.ts GITOPS_REF does not match @eggysh/core (${canonicalGitopsRef})`
      )
    }
  }
}

if (canonicalGitopsRef) {
  const siblingGitopsPinTargets = [
    ['core', '.github/workflows/issue.yml'],
    ['core', '.github/workflows/pr.yml'],
    ['core', '.github/workflows/release.yml'],
    ['cli', '.github/workflows/issue.yml'],
    ['cli', '.github/workflows/pr.yml'],
    ['cli', '.github/workflows/release.yml'],
    ['platform', '.github/workflows/issue.yml'],
    ['platform', '.github/workflows/pr.yml'],
    ['platform', '.github/workflows/release.yml'],
    ['docs', '.github/workflows/issue.yml'],
    ['docs', '.github/workflows/pr.yml'],
    ['docs', '.github/workflows/release.yml'],
    ['docs', 'content/guides/gitops.md'],
    ['gitops', 'templates/workflows/issue.yml'],
    ['gitops', 'templates/workflows/pr.yml'],
    ['gitops', 'templates/workflows/release.yml'],
    ['gitops', 'README.md'],
  ]
  const usesGitopsLineRe = /uses:\s*(eggysh\/gitops@[^\r\n]+)/g
  for (const [repoName, relFile] of siblingGitopsPinTargets) {
    const fullPath = join(WORKSPACE_PARENT, repoName, relFile)
    if (!existsSync(fullPath)) continue
    let content = readFileSync(fullPath, 'utf8')
    if (!CHECK_ONLY) {
      const updated = content.replace(
        /(uses:\s*)eggysh\/gitops@[0-9a-f]{40}\s*#\s*v[0-9]+\.[0-9]+\.[0-9]+/g,
        `$1${canonicalGitopsRef}`
      )
      if (updated !== content) {
        writeFileSync(fullPath, updated, 'utf8')
        content = updated
        syncedCount += 1
      }
    }
    usesGitopsLineRe.lastIndex = 0
    let match
    let matchedCount = 0
    while ((match = usesGitopsLineRe.exec(content)) !== null) {
      matchedCount += 1
      const observed = match[1].trim()
      if (observed !== canonicalGitopsRef) {
        driftErrors.push(
          `${repoName}/${relFile} uses '${observed}' instead of latest canonical '${canonicalGitopsRef}' (see EGGYSH_LATEST_VERSION_POLICY.md)`
        )
      }
    }
    if (matchedCount === 0) {
      driftErrors.push(
        `${repoName}/${relFile} is missing an expected 'uses: ${canonicalGitopsRef}' reference`
      )
    }
  }
}

const workspaceLatestPolicyPath = join(WORKSPACE_PARENT, 'EGGYSH_LATEST_VERSION_POLICY.md')
if (existsSync(workspaceLatestPolicyPath)) {
  const policyContent = readFileSync(workspaceLatestPolicyPath, 'utf8')
  for (const repoName of ['gitops', 'core', 'cli', 'platform', 'docs']) {
    const repoDir = join(WORKSPACE_PARENT, repoName)
    if (!existsSync(repoDir)) continue
    syncOrVerifyFile(
      join(repoDir, 'eggy', 'EGGYSH_LATEST_VERSION_POLICY.md'),
      policyContent,
      `${repoName}/eggy/EGGYSH_LATEST_VERSION_POLICY.md`
    )
  }
}

function resolveLatestStableTagVersion(repoDir) {
  if (!existsSync(join(repoDir, '.git'))) return null
  try {
    const rawTags = execFileSync('git', ['-C', repoDir, 'tag', '--list', 'v*.*.*'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    })
    const parsed = rawTags
      .split(/\r?\n/)
      .map((line) => /^v(\d+)\.(\d+)\.(\d+)$/.exec(line.trim()))
      .filter(Boolean)
      .map((m) => ({
        version: `${m[1]}.${m[2]}.${m[3]}`,
        major: Number(m[1]),
        minor: Number(m[2]),
        patch: Number(m[3]),
      }))
      .sort((a, b) => b.major - a.major || b.minor - a.minor || b.patch - a.patch)
    return parsed[0]?.version ?? null
  } catch {
    return null
  }
}

const siblingLatestVersions = new Map()
for (const siblingRepo of ['gitops', 'core', 'cli', 'platform', 'docs']) {
  const latestVer = resolveLatestStableTagVersion(join(WORKSPACE_PARENT, siblingRepo))
  if (latestVer) siblingLatestVersions.set(siblingRepo, latestVer)
}

const workspacePkgManifests = [
  ['gitops', 'package.json'],
  ['core', 'package.json'],
  ['cli', 'package.json'],
  ['docs', 'package.json'],
  ['platform', 'package.json'],
]
for (const subGroup of ['apps', 'packages']) {
  const groupDir = join(WORKSPACE_PARENT, 'platform', subGroup)
  if (!existsSync(groupDir)) continue
  for (const ent of readdirSync(groupDir, { withFileTypes: true })) {
    if (ent.isDirectory() && existsSync(join(groupDir, ent.name, 'package.json'))) {
      workspacePkgManifests.push(['platform', `${subGroup}/${ent.name}/package.json`])
    }
  }
}
for (const [repoName, relPkg] of workspacePkgManifests) {
  const fullPkg = join(WORKSPACE_PARENT, repoName, relPkg)
  if (!existsSync(fullPkg)) continue
  try {
    const pkg = JSON.parse(readFileSync(fullPkg, 'utf8'))
    for (const section of ['dependencies', 'devDependencies', 'peerDependencies', 'optionalDependencies']) {
      const map = pkg?.[section]
      if (!map || typeof map !== 'object') continue
      for (const [depName, depVer] of Object.entries(map)) {
        if (!depName.startsWith('@eggysh/')) continue
        const verStr = String(depVer ?? '').trim()
        if (verStr === 'workspace:*' || verStr === 'latest') continue
        const siblingKey = depName.slice('@eggysh/'.length)
        const latestSibling = siblingLatestVersions.get(siblingKey)
        if (latestSibling && verStr !== `^${latestSibling}` && verStr !== latestSibling) {
          driftErrors.push(
            `${repoName}/${relPkg} (${section}.${depName}): '${verStr}' must track latest stable '^${latestSibling}' (see EGGYSH_LATEST_VERSION_POLICY.md)`
          )
        } else if (/^[~^>=<\s]*0\.[0-2]\./.test(verStr) || /-/.test(verStr)) {
          driftErrors.push(
            `${repoName}/${relPkg} (${section}.${depName}): '${verStr}' is stale or pre-release (see EGGYSH_LATEST_VERSION_POLICY.md)`
          )
        }
      }
    }
  } catch {
    driftErrors.push(`${repoName}/${relPkg}: invalid JSON`)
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
