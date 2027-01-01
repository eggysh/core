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
import { fileURLToPath, pathToFileURL } from 'node:url'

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

const REGEX_PREV_KEYWORDS = new Set([
  'return', 'case', 'throw', 'in', 'of', 'typeof', 'void', 'delete',
  'await', 'yield', 'new', 'else', 'do', 'extends',
])
const CTRL_HEADER_KEYWORDS = new Set(['if', 'while', 'for', 'with', 'catch'])

function skipStr(src, i) {
  const q = src[i++]
  while (i < src.length) {
    if (src[i] === '\\') { i += 2; continue }
    if (src[i] === q) return i + 1
    if (src[i] === '\n' || src[i] === '\r') return i
    i += 1
  }
  return src.length
}

function skipRegex(src, i) {
  i += 1
  let inClass = false
  while (i < src.length) {
    const ch = src[i]
    if (ch === '\\') { i += 2; continue }
    if (ch === '[') inClass = true
    else if (ch === ']') inClass = false
    else if (ch === '/' && !inClass) {
      i += 1
      while (i < src.length && /[a-z]/i.test(src[i])) i += 1
      return i
    } else if (ch === '\n' || ch === '\r') return i
    i += 1
  }
  return src.length
}

function skipWs(src, i) {
  while (i < src.length) {
    const ch = src[i]
    if (ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r') { i += 1; continue }
    if (ch === '/' && src[i + 1] === '/') { i += 2; while (i < src.length && src[i] !== '\n') i += 1; continue }
    if (ch === '/' && src[i + 1] === '*') { i += 2; while (i < src.length && !(src[i] === '*' && src[i + 1] === '/')) i += 1; i = Math.min(src.length, i + 2); continue }
    break
  }
  return i
}

function readIdent(src, i) {
  let end = i
  while (end < src.length && /[A-Za-z0-9_$]/.test(src[end])) end += 1
  return { word: src.slice(i, end), end }
}

function findTopLevelModuleSpecifierSpan(src, keyword, pos) {
  let i = skipWs(src, pos)
  if (i >= src.length) return null
  if (keyword === 'import' && (src[i] === "'" || src[i] === '"')) {
    const end = skipStr(src, i)
    return { strStart: i, strEnd: end, stmtEnd: end }
  }
  if (keyword === 'import' && (src[i] === '(' || src[i] === '.')) return null
  if (keyword === 'export') {
    if (/[A-Za-z_$]/.test(src[i])) {
      const first = readIdent(src, i)
      if (first.word !== 'type') return null
      i = skipWs(src, first.end)
    }
    if (src[i] !== '{' && src[i] !== '*') return null
  }
  let inSpecBraces = false
  let closedSpecBraces = false
  while (i < src.length) {
    i = skipWs(src, i)
    if (i >= src.length) return null
    const ch = src[i]
    if (ch === ';' || ch === '(' || ch === '=') return null
    if (ch === '{') { if (inSpecBraces || closedSpecBraces) return null; inSpecBraces = true; i += 1; continue }
    if (ch === '}') { if (!inSpecBraces) return null; inSpecBraces = false; closedSpecBraces = true; i += 1; continue }
    if (ch === "'" || ch === '"') { if (!inSpecBraces) return null; i = skipStr(src, i); continue }
    if (/[A-Za-z_$]/.test(ch)) {
      const { word, end } = readIdent(src, i)
      i = end
      if (!inSpecBraces && word === 'from') {
        const s = skipWs(src, i)
        if (src[s] !== "'" && src[s] !== '"') return null
        const e = skipStr(src, s)
        return { strStart: s, strEnd: e, stmtEnd: e }
      }
      if (closedSpecBraces) return null
      continue
    }
    if (!closedSpecBraces && (ch === '*' || ch === ',')) { i += 1; continue }
    return null
  }
  return null
}

/**
 * Rewrites relative `.ts` specifiers to `.js` strictly in top-level static ESM
 * `import` / `export ... from` statements, never touching strings, template literals,
 * comments, or regex literals.
 */
export function rewriteRelativeTsToJs(source) {
  let out = ''
  let lastCopied = 0
  let i = 0
  let braceDepth = 0
  let prevToken = 'other'
  let pendingCtrlParen = false
  const ctrlParenStack = []
  const tplBraces = []

  const scanTpl = (p) => {
    while (p < source.length) {
      if (source[p] === '\\') { p += 2; continue }
      if (source[p] === '`') { prevToken = 'exprEnd'; return p + 1 }
      if (source[p] === '$' && source[p + 1] === '{') {
        tplBraces.push(braceDepth)
        braceDepth += 1
        prevToken = 'other'
        return p + 2
      }
      p += 1
    }
    return source.length
  }

  while (i < source.length) {
    const ch = source[i]
    if (ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r') { i += 1; continue }
    if (ch === '/' && source[i + 1] === '/') { i += 2; while (i < source.length && source[i] !== '\n') i += 1; continue }
    if (ch === '/' && source[i + 1] === '*') { i += 2; while (i < source.length && !(source[i] === '*' && source[i + 1] === '/')) i += 1; i = Math.min(source.length, i + 2); continue }
    if (ch === '(') { ctrlParenStack.push(pendingCtrlParen); pendingCtrlParen = false; prevToken = 'other'; i += 1; continue }
    if (ch === ')') { prevToken = ctrlParenStack.pop() ? 'other' : 'exprEnd'; pendingCtrlParen = false; i += 1; continue }
    pendingCtrlParen = false
    if (ch === "'" || ch === '"') { i = skipStr(source, i); prevToken = 'exprEnd'; continue }
    if (ch === '`') { i = scanTpl(i + 1); continue }
    if (ch === '/') { i = prevToken === 'other' ? skipRegex(source, i) : i + 1; prevToken = prevToken === 'other' ? 'exprEnd' : 'other'; continue }
    if (ch === '{') { braceDepth += 1; prevToken = 'other'; i += 1; continue }
    if (ch === '}') {
      if (braceDepth > 0) braceDepth -= 1
      if (tplBraces.length > 0 && tplBraces[tplBraces.length - 1] === braceDepth) {
        tplBraces.pop()
        i = scanTpl(i + 1)
      } else {
        prevToken = 'other'
        i += 1
      }
      continue
    }
    if (ch === '.') { prevToken = 'dot'; i += 1; continue }
    if (ch === ']') { prevToken = 'exprEnd'; i += 1; continue }
    if ((ch === '+' && source[i + 1] === '+') || (ch === '-' && source[i + 1] === '-')) { prevToken = 'exprEnd'; i += 2; continue }
    if (/[0-9]/.test(ch)) { while (i < source.length && /[0-9A-Za-z._]/.test(source[i])) i += 1; prevToken = 'exprEnd'; continue }
    if (/[A-Za-z_$]/.test(ch)) {
      const { word, end } = readIdent(source, i)
      if (braceDepth === 0 && prevToken !== 'dot' && (word === 'import' || word === 'export')) {
        const span = findTopLevelModuleSpecifierSpan(source, word, end)
        if (span) {
          const rawSpec = source.slice(span.strStart, span.strEnd)
          const q = rawSpec[0]
          const inner = rawSpec.slice(1, -1)
          if (rawSpec.endsWith(q) && (inner.startsWith('./') || inner.startsWith('../')) && inner.endsWith('.ts')) {
            out += source.slice(lastCopied, span.strStart) + `${q}${inner.slice(0, -3)}.js${q}`
            lastCopied = span.strEnd
          }
          i = span.stmtEnd
          prevToken = 'exprEnd'
          continue
        }
      }
      pendingCtrlParen = prevToken !== 'dot' && CTRL_HEADER_KEYWORDS.has(word)
      prevToken = REGEX_PREV_KEYWORDS.has(word) ? 'other' : 'exprEnd'
      i = end
      continue
    }
    prevToken = 'other'
    i += 1
  }
  return lastCopied === 0 ? source : out + source.slice(lastCopied)
}

export function runSyncConsumers(checkOnly = CHECK_ONLY) {
  const driftErrors = []
  let syncedCount = 0

  function syncOrVerifyFile(targetFullPath, expectedContent, label) {
    const currentExists = existsSync(targetFullPath)
    const currentContent = currentExists ? readFileSync(targetFullPath, 'utf8') : null
    if (currentContent !== null && sha256(currentContent) === sha256(expectedContent)) {
      syncedCount += 1
      return
    }
    if (checkOnly) {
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
const SHIM_HEADER = '/**\n * Copyright (c) 2026 Eggy\n * @author Muhammad Rendra <https://github.com/mnrendra>\n * @license MIT\n */\n'
const CLI_COMPAT_BARREL_SHIMS = [
  ['eggy-preset-token.ts', `${SHIM_HEADER}export * from './presets/index.js'\nexport * from './distribution/index.js'\n`],
  ['presets/preset-catalogs-and-state.ts', `${SHIM_HEADER}export * from './preset-catalogs.js'\nexport * from './preset-state-and-matrix.js'\n`],
  ['presets/distribution-workflows.ts', `${SHIM_HEADER}export * from '../distribution/index.js'\n`],
]

if (existsSync(CLI_SRC)) {
  for (const relFile of PLATFORM_SHARED_FILES) {
    const raw = readFileSync(join(CORE_SRC, relFile), 'utf8')
    syncOrVerifyFile(join(CLI_SRC, relFile), rewriteRelativeTsToJs(raw), `cli/src/${relFile}`)
  }
  for (const dirName of PLATFORM_SHARED_DIRS) {
    for (const relFile of listTsFilesRecursive(join(CORE_SRC, dirName), dirName)) {
      const raw = readFileSync(join(CORE_SRC, relFile), 'utf8')
      syncOrVerifyFile(join(CLI_SRC, relFile), rewriteRelativeTsToJs(raw), `cli/src/${relFile}`)
    }
  }
  for (const [relShim, shimContent] of CLI_COMPAT_BARREL_SHIMS) {
    syncOrVerifyFile(join(CLI_SRC, relShim), shimContent, `cli/src/${relShim}`)
  }
}

function listFilesByExtRecursive(dir, allowedExts, excludedNames = new Set(), prefix = '') {
  if (!existsSync(dir)) return []
  const entries = readdirSync(dir, { withFileTypes: true }).sort((a, b) =>
    a.name.localeCompare(b.name)
  )
  const out = []
  for (const entry of entries) {
    const rel = prefix ? `${prefix}/${entry.name}` : entry.name
    const full = join(dir, entry.name)
    if (entry.isDirectory()) {
      out.push(...listFilesByExtRecursive(full, allowedExts, excludedNames, rel))
    } else if (entry.isFile() && !excludedNames.has(entry.name) && !entry.name.endsWith('.d.ts')) {
      const dot = entry.name.lastIndexOf('.')
      const ext = dot >= 0 ? entry.name.slice(dot).toLowerCase() : ''
      if (allowedExts.has(ext)) out.push(rel)
    }
  }
  return out
}

const CORE_BO_TEMPLATES_DIR = join(CORE_ROOT, 'templates', 'backoffice')
const PLATFORM_BO_TEMPLATES_DIR = join(
  PLATFORM_CORE_SRC,
  'blueprints',
  'templates',
  'backoffice'
)
const CLI_BO_TEMPLATES_DIR = join(WORKSPACE_PARENT, 'cli', 'templates', 'backoffice')
const BO_TEMPLATE_EXTS = new Set(['.ts', '.tsx', '.mjs'])
const BO_TEMPLATE_EXCLUDED = new Set(['tsconfig.json', 'ambient.d.ts'])
const boTemplateFiles = listFilesByExtRecursive(
  CORE_BO_TEMPLATES_DIR,
  BO_TEMPLATE_EXTS,
  BO_TEMPLATE_EXCLUDED
)

function ensureConsumerBuildPacksBackofficeManifest(pkgFullPath, label) {
  if (!existsSync(pkgFullPath)) return
  const raw = readFileSync(pkgFullPath, 'utf8')
  const pkg = JSON.parse(raw)
  const buildCmd = String(pkg?.scripts?.build ?? '')
  if (buildCmd.includes('scripts/pack-backoffice-templates.mjs')) {
    syncedCount += 1
    return
  }
  if (checkOnly) {
    driftErrors.push(
      `${label} scripts.build must execute 'node scripts/pack-backoffice-templates.mjs' so dist/blueprints/backoffice-templates.json is packaged.`
    )
    return
  }
  const updatedCmd = buildCmd.includes('tsc -p tsconfig.build.json')
    ? buildCmd.replace(
        'tsc -p tsconfig.build.json',
        'tsc -p tsconfig.build.json && node scripts/pack-backoffice-templates.mjs'
      )
    : `${buildCmd} && node scripts/pack-backoffice-templates.mjs`
  pkg.scripts = { ...pkg.scripts, build: updatedCmd }
  writeFileSync(pkgFullPath, `${JSON.stringify(pkg, null, 2)}\n`, 'utf8')
  syncedCount += 1
}

if (existsSync(PLATFORM_CORE_SRC)) {
  for (const relTpl of boTemplateFiles) {
    const srcContent = readFileSync(join(CORE_BO_TEMPLATES_DIR, relTpl), 'utf8')
    syncOrVerifyFile(
      join(PLATFORM_BO_TEMPLATES_DIR, relTpl),
      srcContent,
      `platform/packages/core/src/blueprints/templates/backoffice/${relTpl}`
    )
  }
  const packScriptSrc = readFileSync(
    join(CORE_ROOT, 'scripts', 'pack-backoffice-templates.mjs'),
    'utf8'
  )
  syncOrVerifyFile(
    join(WORKSPACE_PARENT, 'platform', 'packages', 'core', 'scripts', 'pack-backoffice-templates.mjs'),
    packScriptSrc,
    'platform/packages/core/scripts/pack-backoffice-templates.mjs'
  )
  ensureConsumerBuildPacksBackofficeManifest(
    join(WORKSPACE_PARENT, 'platform', 'packages', 'core', 'package.json'),
    'platform/packages/core/package.json'
  )
}

if (existsSync(CLI_SRC)) {
  for (const relTpl of boTemplateFiles) {
    const srcContent = readFileSync(join(CORE_BO_TEMPLATES_DIR, relTpl), 'utf8')
    syncOrVerifyFile(
      join(CLI_BO_TEMPLATES_DIR, relTpl),
      srcContent,
      `cli/templates/backoffice/${relTpl}`
    )
  }
  const packScriptSrc = readFileSync(
    join(CORE_ROOT, 'scripts', 'pack-backoffice-templates.mjs'),
    'utf8'
  )
  syncOrVerifyFile(
    join(WORKSPACE_PARENT, 'cli', 'scripts', 'pack-backoffice-templates.mjs'),
    packScriptSrc,
    'cli/scripts/pack-backoffice-templates.mjs'
  )
  ensureConsumerBuildPacksBackofficeManifest(
    join(WORKSPACE_PARENT, 'cli', 'package.json'),
    'cli/package.json'
  )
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

function resolveGitopsReleaseRefs(gitopsRoot) {
  if (!existsSync(join(gitopsRoot, '.git'))) return { latestRef: null, previousRef: null, headIsLatestTag: false }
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
    const toRef = (entry) => {
      if (!entry) return null
      const sha = execFileSync('git', ['-C', gitopsRoot, 'rev-list', '-n', '1', entry.tag], {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'ignore'],
      }).trim()
      return /^[0-9a-f]{40}$/.test(sha) ? { sha, ref: `eggysh/gitops@${sha} # ${entry.tag}` } : null
    }
    const latest = toRef(parsed[0])
    const previous = toRef(parsed[1])
    const headSha = execFileSync('git', ['-C', gitopsRoot, 'rev-parse', 'HEAD'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim()
    return {
      latestRef: latest?.ref ?? null,
      previousRef: previous?.ref ?? null,
      headIsLatestTag: Boolean(latest && headSha === latest.sha),
    }
  } catch {
    return { latestRef: null, previousRef: null, headIsLatestTag: false }
  }
}

const {
  latestRef: latestGitopsReleaseRef,
  previousRef: previousGitopsReleaseRef,
  headIsLatestTag: gitopsHeadIsLatestTag,
} = resolveGitopsReleaseRefs(GITOPS_ROOT)
if (canonicalGitopsRef && latestGitopsReleaseRef && canonicalGitopsRef !== latestGitopsReleaseRef) {
  driftErrors.push(
    `core/src/scaffolding/action-pins-and-config.ts eggyshGitops (${canonicalGitopsRef}) does not match latest eggysh/gitops tag (${latestGitopsReleaseRef})`
  )
}

if (canonicalGitopsRef && existsSync(join(CLI_SRC, 'templates.ts'))) {
  const cliTemplatesPath = join(CLI_SRC, 'templates.ts')
  const cliTemplates = readFileSync(cliTemplatesPath, 'utf8')
  if (!cliTemplates.includes(canonicalGitopsRef)) {
    if (!checkOnly) {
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
    const allowSelfParentPin =
      repoName === 'gitops' && gitopsHeadIsLatestTag && Boolean(previousGitopsReleaseRef)
    if (!checkOnly && !allowSelfParentPin) {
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
      const validObserved =
        observed === canonicalGitopsRef ||
        (allowSelfParentPin && observed === previousGitopsReleaseRef)
      if (!validObserved) {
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
  const coreFlowEnumSrc = readFileSync(join(CORE_SRC, 'enums', 'gitflow.ts'), 'utf8')
  const coreGitopsModuleSrc = readFileSync(join(CORE_SRC, 'gitops.ts'), 'utf8')
  const actionGitopsSrc = readFileSync(join(GITOPS_ACTION_DIR, 'gitops.mjs'), 'utf8')
  const extractTypes = (src) => {
    const m = src.match(/DEFAULT_COMMIT_TYPES\s*=\s*(?:Object\.freeze\(\s*)?\[([^\]]+)\]/)
    if (!m) return []
    return m[1]
      .split(',')
      .map((s) => s.trim().replace(/^['"]|['"]$/g, ''))
      .filter(Boolean)
  }
  const coreTypes = extractTypes(coreFlowEnumSrc)
  const actionTypes = extractTypes(actionGitopsSrc)
  if (coreTypes.length === 0 || coreTypes.join(',') !== actionTypes.join(',')) {
    driftErrors.push(
      `DEFAULT_COMMIT_TYPES drift between core/src/enums/gitflow.ts (${coreTypes.join(',')}) and gitops/action/gitops.mjs (${actionTypes.join(',')})`
    )
  }
  const combinedCoreGitops = `${coreFlowEnumSrc}\n${coreGitopsModuleSrc}`
  const REQUIRED_SHARED_GITOPS_EXPORTS = [
    'DEFAULT_BRANCH_AUTHOR_ASSOCIATIONS',
    'DEFAULT_RELEASE_BRANCH_PATTERN',
    'DEFAULT_HOTFIX_BRANCH_PATTERN',
    'DEFAULT_DEPENDABOT_POOL_BRANCH',
    'DEFAULT_DEV_ALLOWED_BOTS',
    'GitOpsError',
    'validateBranchName',
    'validateDependabotPoolBranch',
    'isDependabotPrSafeMinorOrPatch',
    'isOfficialEggyFirstPartyDependabotUpdate',
    'evaluateDependabotPromoteSafetyGuard',
    'resolveRepoEggyConfig',
    'parseSemver',
    'compareSemver',
    'parseIssueOrPrTitle',
    'validatePullRequest',
    'generateChangelogMarkdown',
  ]
  for (const sym of REQUIRED_SHARED_GITOPS_EXPORTS) {
    const re = new RegExp(`export\\s+(?:const|function|class)\\s+${sym}\\b`)
    if (!re.test(combinedCoreGitops) || !re.test(actionGitopsSrc)) {
      driftErrors.push(
        `Shared GitOps export '${sym}' missing from core/src/gitops.ts or gitops/action/gitops.mjs`
      )
    }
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
    checkOnly
      ? `Single Source of Truth SHA-256 parity verified across ${syncedCount} consumer files.`
      : `Synchronized ${syncedCount} Single Source of Truth files from @eggysh/core to consumers.`
  )
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  runSyncConsumers(CHECK_ONLY)
}
