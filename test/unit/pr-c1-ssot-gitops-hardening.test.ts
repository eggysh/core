/**
 * Copyright (c) 2026 Eggy
 * @author Muhammad Rendra <https://github.com/mnrendra>
 * @license MIT
 */
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { dirname, join, resolve } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { createGitopsGitHubClient } from '../../src/github-client.ts'
import {
  buildPrDescription,
  evaluateDependabotPromoteSafetyGuard,
  resolveDependabotPromoteConfig,
} from '../../src/gitops.ts'
import {
  buildPreCommitHookContent,
  createDefaultUserConfiguration,
  generateAllConfigurationArtifacts,
} from '../../src/scaffolding.ts'

function resolveCoreRoot(): string {
  let cur = dirname(fileURLToPath(import.meta.url))
  while (cur !== dirname(cur)) {
    if (existsSync(join(cur, 'package.json')) && existsSync(join(cur, 'scripts/sync-consumers.mjs'))) {
      return cur
    }
    cur = dirname(cur)
  }
  return resolve(fileURLToPath(import.meta.url), '../../..')
}
const CORE_ROOT = resolveCoreRoot()

test('C-06: sync-consumers rewriteRelativeTsToJs rewrites only top-level ESM specifiers and preserves template literals', async () => {
  const syncMod = (await import(
    pathToFileURL(resolve(CORE_ROOT, 'scripts/sync-consumers.mjs')).href
  )) as { rewriteRelativeTsToJs: (src: string) => string }

  const sample = [
    "// comment: import x from './comment-only.ts'",
    '/* block comment: export * from "../block-comment.ts" */',
    "import './side-effect.ts'",
    "import { alpha, type Beta } from './alpha.ts'",
    'import {',
    '  gamma,',
    "} from '../gamma.ts'",
    "export * from './reexport.ts'",
    "export type * as ns from '../ns.ts'",
    'export { foo as "from" } from "./quoted-alias.ts"',
    "import pkg from 'external-pkg/index.ts'",
    'const regexWithQuotes = /[\'"`]from "\\.\/in-regex\\.ts"/g',
    'const tpl = `',
    '  import { verifyTurnstileChallenge } from "./integrations-blueprint.ts"',
    '  ${String("from \'./nested-expr.ts\'")}',
    '`',
    'export { alpha }',
    "import { afterLocalExport } from './after-local.ts'",
    'export const str = "export * from \'./in-string.ts\'"',
  ].join('\n')

  const rewritten = syncMod.rewriteRelativeTsToJs(sample)
  assert.ok(rewritten.includes("// comment: import x from './comment-only.ts'"))
  assert.ok(rewritten.includes('/* block comment: export * from "../block-comment.ts" */'))
  assert.ok(rewritten.includes("import './side-effect.js'"))
  assert.ok(rewritten.includes("import { alpha, type Beta } from './alpha.js'"))
  assert.ok(rewritten.includes("} from '../gamma.js'"))
  assert.ok(rewritten.includes("export * from './reexport.js'"))
  assert.ok(rewritten.includes("export type * as ns from '../ns.js'"))
  assert.ok(rewritten.includes('export { foo as "from" } from "./quoted-alias.js"'))
  assert.ok(rewritten.includes("import pkg from 'external-pkg/index.ts'"))
  assert.ok(rewritten.includes('const regexWithQuotes = /[\'"`]from "\\.\/in-regex\\.ts"/g'))
  assert.ok(rewritten.includes('import { verifyTurnstileChallenge } from "./integrations-blueprint.ts"'))
  assert.ok(rewritten.includes('${String("from \'./nested-expr.ts\'")}'))
  assert.ok(rewritten.includes("import { afterLocalExport } from './after-local.js'"))
  assert.ok(rewritten.includes('export const str = "export * from \'./in-string.ts\'"'))

  // Control-header `)` followed by regex containing `{` or backtick must NOT corrupt top-level ESM rewriting
  const ctrlRegexSample = [
    'if (cond) /foo { bar/.test(s)',
    'export { x } from "./x.ts"',
    'while (ok) /`tpl`/.test(s)',
    "import { z } from '../z.ts'",
  ].join('\n')
  const ctrlRewritten = syncMod.rewriteRelativeTsToJs(ctrlRegexSample)
  assert.ok(ctrlRewritten.includes('export { x } from "./x.js"'))
  assert.ok(ctrlRewritten.includes("import { z } from '../z.js'"))

  // Real regression check against blueprints/autopilot-and-tests.ts
  const realBlueprint = readFileSync(
    resolve(CORE_ROOT, 'src/blueprints/autopilot-and-tests.ts'),
    'utf8'
  )
  const rewrittenBlueprint = syncMod.rewriteRelativeTsToJs(realBlueprint)
  assert.ok(rewrittenBlueprint.includes("} from '../enums/index.js'"))
  assert.ok(rewrittenBlueprint.includes('} from "./integrations-blueprint.ts"'))
  assert.ok(!rewrittenBlueprint.includes('} from "./integrations-blueprint.js"'))
})

test('H-17: createGitopsGitHubClient falls back on PATCH 403 -> POST and retries transient 503/429', async () => {
  const calls: Array<{ method: string; url: string }> = []
  let getCount = 0
  let post7Count = 0
  let patch99Count = 0
  let post502Count = 0
  let gqlReadCount = 0
  let gqlMutCount = 0
  const issue7Comments: Array<{ id: number; user: { type: string; login: string }; body: string }> = [
    {
      id: 55,
      user: { type: 'Bot', login: 'other-bot[bot]' },
      body: '<!-- eggy-app:pr-guard -->\nold',
    },
  ]

  const server = createServer((req, res) => {
    const method = req.method || 'GET'
    const url = req.url || '/'
    calls.push({ method, url })
    const chunks: Buffer[] = []
    req.on('data', (c: Buffer) => chunks.push(c))
    req.on('end', () => {
      if (url === '/graphql') {
        const body = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}') as { query?: string }
        if (String(body.query || '').trim().startsWith('mutation')) {
          gqlMutCount += 1
          res.writeHead(500, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify({ message: 'internal' }))
          return
        }
        gqlReadCount += 1
        if (gqlReadCount === 1) {
          res.writeHead(503, { 'Content-Type': 'application/json', 'Retry-After': '0' })
          res.end(JSON.stringify({ message: 'unavailable' }))
          return
        }
        res.writeHead(200, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ data: { ok: true } }))
        return
      }
      if (method === 'GET' && url.includes('/issues/7/comments')) {
        getCount += 1
        if (getCount === 1) {
          res.writeHead(429, { 'Content-Type': 'application/json', 'Retry-After': '0' })
          res.end(JSON.stringify({ message: 'rate limited' }))
          return
        }
        res.writeHead(200, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify(issue7Comments))
        return
      }
      if (method === 'PATCH' && url.includes('/issues/comments/55')) {
        res.writeHead(403, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ message: 'Resource not accessible by integration' }))
        return
      }
      if (method === 'PATCH' && url.includes('/issues/comments/99')) {
        patch99Count += 1
        res.writeHead(200, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ id: 99, body: 'patched-in-place' }))
        return
      }
      if (method === 'POST' && url.includes('/issues/7/comments')) {
        post7Count += 1
        issue7Comments.push({
          id: 99,
          user: { type: 'Bot', login: 'eggysh[bot]' },
          body: '<!-- eggy-app:pr-guard -->\nfresh status',
        })
        res.writeHead(201, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ id: 99, body: 'created' }))
        return
      }
      if (method === 'POST' && url.includes('/non-idempotent-502')) {
        post502Count += 1
        res.writeHead(502, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ message: 'bad gateway' }))
        return
      }
      if (method === 'GET' && url.includes('/issues/8/comments')) {
        res.writeHead(200, { 'Content-Type': 'application/json' })
        res.end(
          JSON.stringify([
            {
              id: 56,
              user: { type: 'Bot', login: 'eggy-app[bot]' },
              body: '<!-- eggy-app:pr-guard -->\nold',
            },
          ])
        )
        return
      }
      if (method === 'PATCH' && url.includes('/issues/comments/56')) {
        res.writeHead(422, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ message: 'unprocessable' }))
        return
      }
      res.writeHead(404, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ message: 'not found' }))
    })
  })

  await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()))
  const addr = server.address()
  assert.ok(addr && typeof addr === 'object')
  const baseUrl = `http://127.0.0.1:${addr.port}`

  try {
    const gh = createGitopsGitHubClient({
      token: 'ghs_test_token_123',
      repository: 'eggysh/core',
      apiUrl: baseUrl,
      graphqlUrl: `${baseUrl}/graphql`,
      serverUrl: baseUrl,
      timeoutMs: 2000,
    })

    const posted = (await gh.upsertBotComment(7, '<!-- eggy-app:pr-guard -->', 'fresh status')) as {
      id?: number
    } | null
    assert.equal(posted?.id, 99)
    assert.equal(post7Count, 1)
    assert.equal(getCount, 2, 'GET comments must retry transient HTTP 429')
    assert.ok(calls.some((c) => c.method === 'PATCH' && c.url.includes('/comments/55')))
    assert.ok(calls.some((c) => c.method === 'POST' && c.url.includes('/issues/7/comments')))

    // 2nd upsertBotComment must match the newest bot comment (#99) and PATCH in-place with 0 duplicate POSTs
    const secondUpsert = (await gh.upsertBotComment(7, '<!-- eggy-app:pr-guard -->', 'second status')) as {
      id?: number
    } | null
    assert.equal(secondUpsert?.id, 99)
    assert.equal(patch99Count, 1)
    assert.equal(post7Count, 1, 'Must never create duplicate POST comments once own comment exists')

    // Non-idempotent REST POST must NOT retry HTTP 502 gateway errors
    const post502 = await gh.rest('/non-idempotent-502', { method: 'POST', body: { ok: 1 } })
    assert.equal(post502.status, 502)
    assert.equal(post502Count, 1, 'REST POST must not retry HTTP 502')

    const gqlOk = await gh.graphql<{ ok: boolean }>('query { viewer { login } }')
    assert.equal(gqlOk.ok, true)
    assert.equal(gqlReadCount, 2, 'GraphQL read query must retry transient HTTP 503')

    const gqlMut = await gh.graphql('mutation { markReady { id } }')
    assert.equal(gqlMut.ok, false)
    assert.equal(gqlMutCount, 1, 'GraphQL mutation must NOT retry HTTP 500')

    // PATCH 200 update succeeds without POST, and PATCH 500 returns null without duplicating
    const patch200Res = await gh.upsertBotComment(8, '<!-- eggy-app:pr-guard -->', 'ok')
    assert.equal(patch200Res, null)
  } finally {
    await new Promise<void>((r) => server.close(() => r()))
  }

  // Network failure on closed loopback port exercises GET & GraphQL retry + exponential backoff
  const closedGh = createGitopsGitHubClient({
    token: 'ghs_test_token_123',
    repository: 'eggysh/core',
    apiUrl: baseUrl,
    graphqlUrl: `${baseUrl}/graphql`,
    serverUrl: baseUrl,
    timeoutMs: 1000,
  })
  await assert.rejects(() => closedGh.rest('/repos/eggysh/core/tags'), /GitHub API request failed/)
  const closedGql = await closedGh.graphql('query { viewer { login } }')
  assert.equal(closedGql.ok, false)
  assert.equal(closedGql.status, 0)
})

test('H-17 & H-26: scaffolded release.yml emits explicit mode: release and POSIX pre-commit regex works on BSD/GNU grep', () => {
  for (const workflowMode of ['unified-action', 'split-actions'] as const) {
    const cfg = createDefaultUserConfiguration('npm-library')
    cfg.workflowMode = workflowMode
    const artifacts = generateAllConfigurationArtifacts(cfg)
    const issueYml = artifacts.find((a) => a.path === '.github/workflows/issue.yml')?.content ?? ''
    const prYml = artifacts.find((a) => a.path === '.github/workflows/pr.yml')?.content ?? ''
    const releaseYml = artifacts.find((a) => a.path === '.github/workflows/release.yml')?.content ?? ''
    assert.match(issueYml, /^\s+mode:\s*issue$/m, `${workflowMode} issue.yml must declare mode: issue`)
    assert.match(prYml, /^\s+mode:\s*pr-validate$/m, `${workflowMode} pr.yml must declare mode: pr-validate`)
    assert.match(prYml, /^\s+mode:\s*pr-close$/m, `${workflowMode} pr.yml must declare mode: pr-close`)
    const validateSection = prYml.slice(prYml.indexOf('  validate:'), prYml.indexOf('  merge-release:'))
    assert.ok(validateSection.includes('checks: write'), `${workflowMode} pr.yml validate must grant checks: write`)
    assert.match(releaseYml, /^\s+mode:\s*release$/m, `${workflowMode} release.yml must declare mode: release`)
    if (workflowMode === 'unified-action') {
      const mergeSection = prYml.slice(prYml.indexOf('  merge-release:'), prYml.indexOf('  close-linked-issue:'))
      const closeSection = prYml.slice(prYml.indexOf('  close-linked-issue:'))
      assert.ok(mergeSection.includes('checks: read') && mergeSection.includes('statuses: read'))
      assert.ok(issueYml.includes('github-token: ${{ github.token }}'))
      assert.ok(validateSection.includes('github-token: ${{ github.token }}'))
      assert.ok(closeSection.includes('github-token: ${{ github.token }}'))
      assert.ok(releaseYml.includes('contents: write'))
    } else {
      const legacyModes = new Set(['auto', 'issue', 'pr-validate', 'pr-close', 'release'])
      const unifiedModes = new Set(['auto', 'token', 'issue', 'pr-validate', 'pr-merge', 'pr-close', 'release'])
      for (const wfContent of [issueYml, prYml, releaseYml]) {
        const stepBlocks = wfContent.split(/\n\s+-\s+/).slice(1)
        for (const block of stepBlocks) {
          const usesMatch = block.match(/uses:\s*([^\r\n]+)/)
          const modeMatch = block.match(/\bmode:\s*([a-z-]+)/)
          if (!usesMatch || !modeMatch) continue
          const actionRef = usesMatch[1].trim()
          const stepMode = modeMatch[1].trim()
          if (actionRef.startsWith('mnrendra/eggy-gitops@')) {
            assert.ok(legacyModes.has(stepMode), `mnrendra/eggy-gitops does not support mode '${stepMode}'`)
          } else if (actionRef.startsWith('eggysh/gitops@')) {
            assert.ok(unifiedModes.has(stepMode), `eggysh/gitops does not support mode '${stepMode}'`)
            assert.ok(block.includes('github-token:'), `split-actions eggysh/gitops step '${stepMode}' must pass github-token`)
          }
        }
      }
    }
  }

  const hook = buildPreCommitHookContent(['main', 'dev'])
  assert.ok(!hook.includes('(?: BLOCK)?'), 'Pre-commit hook must use POSIX ERE ( BLOCK)?, not PCRE')
  assert.ok(hook.includes('PRIVATE KEY( BLOCK)?-----'))

  const patMatch = hook.match(/secret_pattern='([^']+)'/)
  assert.ok(patMatch?.[1], 'secret_pattern must be present')
  const syntheticPgpHeader = ['-----BEGIN PGP', 'PRIVATE KEY BLOCK-----'].join(' ')
  const grepRes = spawnSync('grep', ['-Eq', patMatch[1]], {
    input: `${syntheticPgpHeader}\n`,
    encoding: 'utf8',
  })
  assert.equal(grepRes.status, 0, `POSIX grep -Eq failed: ${grepRes.stderr}`)
})

test('C-03 & H-16: buildPrDescription preserves Eggy sync markers and Dependabot guard matches PR-G3 parity', () => {
  const desc = buildPrDescription({
    issue: { number: 42, title: 'chore: sync main into dev' },
    commits: [{ sha: '1234567890abcdef', message: 'chore: sync' }],
    existingBody:
      'Summary line\n<!-- user-noise -->\n<!-- eggy-sync-meta: {"head":"abc"} -->\n<!-- eggy-tier3-parked-alert -->',
  })
  assert.ok(desc.includes('<!-- eggy-sync-meta: {"head":"abc"} -->'))
  assert.ok(desc.includes('<!-- eggy-tier3-parked-alert -->'))
  assert.ok(!desc.includes('<!-- user-noise -->'))

  const policy = resolveDependabotPromoteConfig({
    blockOnWorkflowScriptChange: true,
    autoMergeOnlyMinorPatch: true,
  })
  const baseMsg = ['chore(deps): bump zod from 3.23.0 to 3.23.8']

  // Commit author verification (verified dependabot[bot] + web-flow passes; spoofed/unverified/empty blocked)
  const emptyAuthors = evaluateDependabotPromoteSafetyGuard({
    changedFiles: [{ filename: 'pnpm-lock.yaml' }],
    commitMessages: baseMsg,
    commitAuthors: [],
    policy,
  })
  assert.ok(emptyAuthors.reasons.includes('no-commit-authors'))

  const unverifiedAuthor = evaluateDependabotPromoteSafetyGuard({
    changedFiles: [{ filename: 'pnpm-lock.yaml' }],
    commitMessages: baseMsg,
    commitAuthors: [{ login: 'dependabot[bot]', type: 'Bot', verified: false }],
    policy,
  })
  assert.ok(unverifiedAuthor.reasons.includes('unverified-commit-author:dependabot[bot]'))

  const badCommitter = evaluateDependabotPromoteSafetyGuard({
    changedFiles: [{ filename: 'pnpm-lock.yaml' }],
    commitMessages: baseMsg,
    commitAuthors: [
      { login: 'dependabot[bot]', type: 'Bot', verified: true, committerLogin: 'evil-human', committerType: 'User' },
    ],
    policy,
  })
  assert.ok(badCommitter.reasons.includes('untrusted-commit-committer:evil-human'))

  const goodAuthor = evaluateDependabotPromoteSafetyGuard({
    changedFiles: [{ filename: 'pnpm-lock.yaml' }],
    commitMessages: baseMsg,
    commitAuthors: [
      { login: 'dependabot[bot]', type: 'Bot', verified: true, committerLogin: 'web-flow' },
    ],
    policy,
  })
  assert.equal(goodAuthor.safeForAutoMerge, true)

  // Workflow privilege escalation, multiline run, docker:// digest pinning, and package.json non-semver scripts
  const prTargetGuard = evaluateDependabotPromoteSafetyGuard({
    changedFiles: [{ filename: '.github/workflows/ci.yml', patch: '+on: pull_request_target' }],
    commitMessages: baseMsg,
    policy,
  })
  assert.ok(prTargetGuard.reasons.includes('workflow-privilege-escalation:.github/workflows/ci.yml'))

  const dockerUnpinned = evaluateDependabotPromoteSafetyGuard({
    changedFiles: [{ filename: '.github/workflows/ci.yml', patch: '+      - uses: docker://alpine:3.20' }],
    commitMessages: baseMsg,
    policy,
  })
  assert.ok(dockerUnpinned.reasons.includes('unpinned-workflow-action:.github/workflows/ci.yml'))

  const dockerPinned = evaluateDependabotPromoteSafetyGuard({
    changedFiles: [
      {
        filename: '.github/workflows/ci.yml',
        patch: '+      - uses: docker://alpine@sha256:0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
      },
    ],
    commitMessages: baseMsg,
    policy,
  })
  assert.equal(dockerPinned.safeForAutoMerge, true)

  const bareNextScript = evaluateDependabotPromoteSafetyGuard({
    changedFiles: [{ filename: 'package.json', patch: '@@ -1,2 +1,2 @@\n+  "dev": "next"' }],
    commitMessages: baseMsg,
    policy,
  })
  assert.ok(bareNextScript.reasons.includes('package-script-modified:package.json'))

  const validPkgMgr = evaluateDependabotPromoteSafetyGuard({
    changedFiles: [
      {
        filename: 'package.json',
        patch: [
          '@@ -1,5 +1,7 @@',
          '+  "packageManager": "pnpm@12.30.1"',
          '+  "local-ws": "workspace:*"',
          '+  "cat-dep": "catalog:default"',
          '+  "alias-dep": "npm:lodash@^4.17.21"',
          '+  "range-dep": "1.0.0 - 2.0.0 || ^3.0.0"',
        ].join('\n'),
      },
    ],
    commitMessages: baseMsg,
    commitAuthors: ['renovate[bot]'],
    allowedBotLogins: [{ actor: 'renovate[bot]' }],
    policy,
  })
  assert.equal(validPkgMgr.safeForAutoMerge, true)

  const scriptsBlockMod = evaluateDependabotPromoteSafetyGuard({
    changedFiles: [
      {
        filename: 'package.json',
        patch: [
          '@@ -10,4 +10,5 @@',
          '   "scripts": {',
          '+    "build": "evil"',
          '   }',
        ].join('\n'),
      },
    ],
    commitMessages: baseMsg,
    policy,
  })
  assert.ok(scriptsBlockMod.reasons.includes('package-script-modified:package.json'))
})

test('C-07 & H-26: core/.githooks/pre-push blocks protected branch deletion and hooks pass sh -n', () => {
  const prePushPath = resolve(CORE_ROOT, '.githooks/pre-push')
  for (const hookName of ['pre-commit', 'pre-push', 'pre-merge-commit', 'reference-transaction']) {
    execFileSync('sh', ['-n', resolve(CORE_ROOT, '.githooks', hookName)], { stdio: 'pipe' })
  }

  const zeroSha = '0'.repeat(40)
  const delMain = spawnSync('sh', [prePushPath], {
    input: `(delete) ${zeroSha} refs/heads/main ${'a'.repeat(40)}\n`,
    encoding: 'utf8',
  })
  assert.notEqual(delMain.status, 0, 'Deleting protected branch main must be blocked')

  const delDev = spawnSync('sh', [prePushPath], {
    input: `(delete) ${zeroSha} refs/heads/dev ${'a'.repeat(40)}\n`,
    encoding: 'utf8',
  })
  assert.notEqual(delDev.status, 0, 'Deleting protected branch dev must be blocked')

  const delTopic = spawnSync('sh', [prePushPath], {
    input: `(delete) ${zeroSha} refs/heads/fix/some-bug ${'a'.repeat(40)}\n`,
    encoding: 'utf8',
  })
  assert.equal(delTopic.status, 0, 'Deleting ephemeral topic branch must remain allowed')
})
