/**
 * Copyright (c) 2026 Eggy
 * @author Muhammad Rendra <https://github.com/mnrendra>
 * @license MIT
 */
import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import vm from 'node:vm'
import * as BlueprintsModule from '../src/blueprints/index.ts'
import * as DistributionModule from '../src/distribution/index.ts'
import {
  buildBackendVercelDeployWorkflowYaml,
  createDefaultUserConfiguration,
  generateAllConfigurationArtifacts,
} from '../src/index.ts'
import * as PresetsModule from '../src/presets/index.ts'

function legacyNormalize(raw: string): string {
  return raw
    .replace(/[^a-z0-9\-._~]+/g, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^[-._~]+/, '')
    .replace(/[-._~]+$/, '')
    .slice(0, 214)
}

test('npm repo slug normalization matches the legacy chain and stays linear on pathological input', () => {
  for (const sample of ['my repo', '.github', '--a--b--', '___', 'a.b_c~d', 'x!!y??z', '%%%', '', '-.-a-.-', 'ünï-cödé']) {
    assert.equal(PresetsModule.normalizeNpmRepoSlug(sample), legacyNormalize(sample), sample)
  }
  assert.equal(PresetsModule.normalizeNpmRepoSlug('a'.repeat(300)).length, 214)

  const pathological = [
    `a${'.'.repeat(200_000)}b!`,
    `${'-'.repeat(200_000)}!`,
    `a${'-'.repeat(200_000)}`,
    `${'!-'.repeat(100_000)}a`,
    `a${'._~-'.repeat(50_000)}!`,
  ]
  const started = performance.now()
  for (const input of pathological) {
    const out = PresetsModule.normalizeNpmRepoSlug(input)
    assert.ok(out.length <= 214)
    const name = PresetsModule.resolveEffectiveNpmPackageName({
      npm: { ...PresetsModule.createDefaultDistributionConfig().npm, packageName: '', scopeMode: 'unscoped' },
      owner: 'acme',
      repoName: input,
      projectType: 'npm-library',
    })
    assert.ok(PresetsModule.isValidNpmPackageName(name), name)
  }
  assert.ok(performance.now() - started < 2000, 'slug normalization must run in linear time')

  const explicit = PresetsModule.resolveEffectiveNpmPackageName({
    npm: { ...PresetsModule.createDefaultDistributionConfig().npm, packageName: 'explicit-pkg', scopeMode: 'auto' },
    owner: 'acme',
    repoName: pathological[0]!,
    projectType: 'npm-library',
  })
  assert.ok(explicit.endsWith('explicit-pkg'))

  // Scoped repoName with empty packageName must normalize to bare slug, never `@acme/@other/pkg` or foreign `@other/pkg`.
  const scopedOwner = PresetsModule.resolveEffectiveNpmPackageName({
    npm: { ...PresetsModule.createDefaultDistributionConfig().npm, packageName: '', scopeMode: 'owner' },
    owner: 'acme',
    repoName: '@other/pkg',
    projectType: 'npm-library',
  })
  assert.equal(scopedOwner, '@acme/other-pkg')
  assert.equal(PresetsModule.isValidNpmPackageName(scopedOwner), true)

  const scopedAuto = PresetsModule.resolveEffectiveNpmPackageName({
    npm: { ...PresetsModule.createDefaultDistributionConfig().npm, packageName: '', scopeMode: 'auto' },
    owner: 'acme',
    repoName: '@other/pkg',
    projectType: 'npm-library',
  })
  assert.equal(scopedAuto, '@acme/other-pkg')
  assert.equal(PresetsModule.isValidNpmPackageName(scopedAuto), true)

  const scopedUnscoped = PresetsModule.resolveEffectiveNpmPackageName({
    npm: { ...PresetsModule.createDefaultDistributionConfig().npm, packageName: '', scopeMode: 'unscoped' },
    owner: 'acme',
    repoName: '@other/pkg',
    projectType: 'npm-library',
  })
  assert.equal(scopedUnscoped, 'other-pkg')
  assert.equal(PresetsModule.isValidNpmPackageName(scopedUnscoped), true)
})

function extractNodeScripts(yaml: string): string[] {
  return [...yaml.matchAll(/node -e '\n([\s\S]*?)\n\s*'/g)].map((m) => m[1]!)
}

async function runScript(
  code: string,
  env: Record<string, string>,
  fetchImpl: (url: string, init: Record<string, unknown>) => Promise<unknown>
): Promise<{ exitCode: number | null; stderr: string[]; calls: Array<{ url: string; init: Record<string, unknown> }> }> {
  let exitCode: number | null = null
  const stderr: string[] = []
  const calls: Array<{ url: string; init: Record<string, unknown> }> = []
  const context = vm.createContext({
    process: {
      env,
      exit: (c: number) => {
        if (exitCode === null) exitCode = c
      },
      stdout: { write: () => {} },
    },
    console: { error: (msg: string) => stderr.push(String(msg)) },
    fetch: async (url: string, init: Record<string, unknown>) => {
      calls.push({ url, init })
      return fetchImpl(url, init)
    },
    AbortSignal,
    setTimeout: (fn: () => void) => { fn(); return 0 },
    JSON,
    Array,
    String,
    Error,
    Promise,
  })
  new vm.Script(code).runInContext(context)
  for (let i = 0; i < 80; i += 1) await new Promise((r) => setImmediate(r))
  return { exitCode, stderr, calls }
}

test('Vercel preview comment creation re-runs the marker lookup instead of blindly repeating POST', async () => {
  const scripts = extractNodeScripts(buildBackendVercelDeployWorkflowYaml('main', 'dev'))
  const update = scripts[2]!
  assert.match(update, /POST", headers: writeHeaders, body: JSON\.stringify\(\{ body \}\), redirect: "error", signal: AbortSignal\.timeout\(10_000\)/)
  const env = {
    GITHUB_API_BASE: 'https://api.github.com',
    REPO_FULL_NAME: 'acme/app',
    PR_NUMBER: '7',
    GH_TOKEN: 'tok',
    DEPLOY_URL: 'https://app-new.vercel.app',
    PR_HEAD_SHA: 'abcdef123',
    PR_IS_DRAFT: 'false',
    DEV_BRANCH: 'dev',
  }

  // The first POST reaches GitHub but its response is lost: the retry must find and PATCH it.
  const trustedBotUser = { login: 'github-actions[bot]', type: 'Bot' }
  let created = false
  const lost = await runScript(update, env, async (_url, init) => {
    if (init.method === 'POST') {
      created = true
      throw Object.assign(new Error('timed out'), { name: 'TimeoutError' })
    }
    if (init.method === 'PATCH') return { ok: true, status: 200, json: async () => ({}) }
    return {
      ok: true,
      status: 200,
      json: async () =>
        created ? [{ id: 11, user: trustedBotUser, body: '<!-- eggy-vercel-preview:pr-7 -->' }] : [],
    }
  })
  assert.equal(lost.exitCode, null)
  assert.equal(lost.calls.filter((c) => c.init.method === 'POST').length, 1)
  assert.ok(lost.calls.some((c) => c.init.method === 'PATCH' && c.url.endsWith('/issues/comments/11')))

  // A definitive client error stops after a single POST.
  const rejected = await runScript(update, env, async (_url, init) =>
    init.method === 'POST'
      ? { ok: false, status: 422, json: async () => ({}) }
      : { ok: true, status: 200, json: async () => [] }
  )
  assert.equal(rejected.exitCode, 1)
  assert.equal(rejected.calls.filter((c) => c.init.method === 'POST').length, 1)
  assert.match(rejected.stderr.join('\n'), /PR preview comment creation failed \(HTTP 422\)/)

  // A successful first POST finishes immediately.
  const ok = await runScript(update, env, async (_url, init) =>
    init.method === 'POST'
      ? { ok: true, status: 201, json: async () => ({}) }
      : { ok: true, status: 200, json: async () => [] }
  )
  assert.equal(ok.exitCode, null)
  assert.equal(ok.calls.filter((c) => c.init.method === 'POST').length, 1)

  // Paginated lookup (>100 comments): lost POST on page 2 is found and PATCHed instead of duplicating POST.
  let page2Created = false
  const fillerPage1 = Array.from({ length: 100 }, (_, i) => ({ id: i + 1, body: `comment ${i + 1}` }))
  const paginated = await runScript(update, env, async (url, init) => {
    if (init.method === 'POST') {
      page2Created = true
      throw Object.assign(new Error('timed out'), { name: 'TimeoutError' })
    }
    if (init.method === 'PATCH') return { ok: true, status: 200, json: async () => ({}) }
    if (url.endsWith('&page=1')) return { ok: true, status: 200, json: async () => fillerPage1 }
    if (url.endsWith('&page=2')) {
      return {
        ok: true,
        status: 200,
        json: async () =>
          page2Created
            ? [{ id: 101, user: trustedBotUser, body: '<!-- eggy-vercel-preview:pr-7 -->' }]
            : [],
      }
    }
    return { ok: true, status: 200, json: async () => [] }
  })
  assert.equal(paginated.exitCode, null)
  assert.equal(paginated.calls.filter((c) => c.init.method === 'POST').length, 1)
  assert.ok(paginated.calls.some((c) => c.init.method === 'PATCH' && c.url.endsWith('/issues/comments/101')))
})

function loadSecretSyncHelpers(script: string, execCalls: Array<{ args: string[]; input: string }>) {
  const start = script.indexOf('const GITHUB_ENV_SECRET_NAMES')
  const end = script.indexOf('function openBrowser')
  assert.ok(start > 0 && end > start)
  const context = vm.createContext({
    execFileSync: (_cmd: string, args: string[], opts: { input: string }) => {
      execCalls.push({ args, input: opts.input })
    },
    existsSync,
    readFileSync,
    Object,
    Set,
    String,
    Error,
  })
  new vm.Script(
    `${script.slice(start, end)}\nglobalThis.helpers = { syncSecretsToGitHubEnv, readEnvKeys, GITHUB_ENV_SECRET_NAMES }`
  ).runInContext(context)
  return (context as unknown as {
    helpers: {
      syncSecretsToGitHubEnv: (env: string | null, updates: Record<string, string>) => { synced: boolean }
      readEnvKeys: (path: string, keys: string[]) => Record<string, string>
      GITHUB_ENV_SECRET_NAMES: Record<string, string>
    }
  }).helpers
}

test('GitHub App provisioner uploads permitted GH_* secret names and rejects missing credentials', () => {
  const script = DistributionModule.buildGitHubAppProvisionScriptMjs({ defaultRepoName: 'demo' })
  const execCalls: Array<{ args: string[]; input: string }> = []
  const helpers = loadSecretSyncHelpers(script, execCalls)
  for (const name of Object.values(helpers.GITHUB_ENV_SECRET_NAMES)) {
    assert.doesNotMatch(name, /^GITHUB_/i)
  }

  const full = {
    GITHUB_APP_ID: '1',
    GITHUB_APP_SLUG: 'demo',
    GITHUB_APP_PRIVATE_KEY_BASE64: 'cGVt',
    GITHUB_WEBHOOK_SECRET: '',
    GITHUB_CLIENT_ID: 'cid',
    GITHUB_CLIENT_SECRET: 'csecret',
  }
  assert.equal(helpers.syncSecretsToGitHubEnv('dev', full).synced, true)
  assert.deepEqual(
    execCalls.map((c) => c.args[2]),
    ['GH_APP_ID', 'GH_APP_SLUG', 'GH_APP_PRIVATE_KEY_BASE64', 'GH_CLIENT_ID', 'GH_CLIENT_SECRET']
  )
  for (const call of execCalls) assert.deepEqual([...call.args.slice(3)], ['--env', 'dev'])

  execCalls.length = 0
  assert.throws(() => helpers.syncSecretsToGitHubEnv('dev', {}), /missing saved credentials: GITHUB_APP_ID/)
  assert.throws(
    () => helpers.syncSecretsToGitHubEnv('dev', { ...full, GITHUB_CLIENT_SECRET: '  ' }),
    /missing saved credentials: GITHUB_CLIENT_SECRET; nothing was synced/
  )
  assert.equal(execCalls.length, 0)
  assert.equal(helpers.syncSecretsToGitHubEnv(null, {}).synced, false)

  const dir = mkdtempSync(join(tmpdir(), 'eggy-secret-sync-'))
  try {
    const envFile = join(dir, '.env.dev')
    writeFileSync(envFile, 'GITHUB_APP_ID=42\nOTHER=x\r\nGITHUB_CLIENT_ID=abc\n')
    assert.deepEqual(
      { ...helpers.readEnvKeys(envFile, ['GITHUB_APP_ID', 'GITHUB_CLIENT_ID']) },
      { GITHUB_APP_ID: '42', GITHUB_CLIENT_ID: 'abc' }
    )
    assert.throws(() => helpers.readEnvKeys(join(dir, 'missing.env'), ['GITHUB_APP_ID']), /was not found/)
    assert.throws(() => helpers.readEnvKeys(dir, ['GITHUB_APP_ID']), /EISDIR/)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }

  const retryIdx = script.indexOf("const retryMatch = ")
  const retryBlock = script.slice(retryIdx, script.indexOf("if (req.method === 'GET' && parsed.pathname === '/')", retryIdx))
  assert.match(retryBlock, /try \{\s*saved = readEnvKeys\(/)
  assert.match(retryBlock, /record\.secretSyncError = message/)
  assert.match(retryBlock, /synced \? 'synced' : 'sync_failed'/)
  assert.doesNotMatch(script, /'gh', \['secret', 'set', key,/)
})

test('GITFLOW_STRICT uses the configured release branch pattern and a single committing step', () => {
  const base = { repoName: 'demo', mainBranch: 'main', devBranch: 'dev', hotfixBranch: 'hotfix' }
  const custom = BlueprintsModule.buildEggyGitflowStrictMarkdown({ ...base, releaseBranch: 'chore/releases/v*' })
  assert.match(custom, /branched from `dev`, `hotfix\/v\*`, or `chore\/releases\/v\*`\)/)
  assert.match(custom, /Release Staging \(`chore\/releases\/v\*` -> `stg\.<domain>`\)/)
  assert.match(custom, /merging a verified `chore\/releases\/v\*` or `hotfix\/v\*` Pull Request/)
  assert.match(custom, /`chore\/releases\/\*`, `hotfix\/\*`/)
  assert.doesNotMatch(custom, /release\/v\*/)

  const defaulted = BlueprintsModule.buildEggyGitflowStrictMarkdown(base)
  assert.match(defaulted, /merging a verified `release\/v\*` or `hotfix\/v\*` Pull Request/)
  assert.equal(BlueprintsModule.formatGitflowReleasePattern(undefined), 'release/v*')
  assert.equal(BlueprintsModule.formatGitflowReleasePattern(null), 'release/v*')
  assert.equal(BlueprintsModule.formatGitflowReleasePattern(' none '), 'release/v*')
  assert.equal(BlueprintsModule.formatGitflowReleasePattern('/v*'), 'release/v*')
  assert.equal(BlueprintsModule.formatGitflowReleasePattern('release'), 'release/v*')
  assert.equal(BlueprintsModule.formatGitflowReleasePattern('chore/releases/*'), 'chore/releases/v*')

  for (const md of [defaulted, BlueprintsModule.buildEggyAiAutopilotMarkdown({
    repoName: 'demo',
    mainBranch: 'main',
    devBranch: 'dev',
    hotfixBranch: 'hotfix',
  } as Parameters<typeof BlueprintsModule.buildEggyAiAutopilotMarkdown>[0])]) {
    assert.doesNotMatch(md, /\(`eggy commit --check`, targeted/)
    assert.doesNotMatch(md, /\(`eggy commit --check` \+ incremental/)
    assert.match(md, /non-committing/)
    assert.match(md, /\*\*exactly once\*\* with the final message/)
  }

  const artifacts = generateAllConfigurationArtifacts({
    ...createDefaultUserConfiguration('general'),
    releaseBranch: 'chore/releases/v*',
  })
  const gitflow = artifacts.find((f) => f.path === 'eggy/GITFLOW_STRICT.md')?.content ?? ''
  const eggyJson = artifacts.find((f) => f.path === '.github/eggy.json')?.content ?? ''
  assert.match(gitflow, /Release Staging \(`chore\/releases\/v\*`/)
  assert.match(eggyJson, /chore\/releases\/v\*/)
  assert.doesNotMatch(
    readFileSync(join(import.meta.dirname, '..', '..', 'src', 'blueprints', 'autopilot-and-tests.ts'), 'utf8'),
    /from '\.\.\/(gitops|scaffolding|presets)/
  )
})
