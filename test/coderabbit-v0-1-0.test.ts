/**
 * Copyright (c) 2026 Eggy
 * @author Muhammad Rendra <https://github.com/mnrendra>
 * @license MIT
 */
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { test } from 'node:test'
import vm from 'node:vm'
import * as BlueprintsModule from '../src/blueprints/index.ts'
import * as DistributionModule from '../src/distribution/index.ts'
import {
  buildBackendVercelDeployWorkflowYaml,
  buildBranchMatrix,
  createDefaultUserConfiguration,
  createGitopsGitHubClient,
  detectCountryFromTimezoneOrLocale,
  evaluateDependabotPromoteSafetyGuard,
  generateAllConfigurationArtifacts,
  isDependabotPrSafeMinorOrPatch,
  normalizeBrokerUrl,
  normalizeGitHubApiUrl,
  resolveDependabotPromoteConfig,
  validateDependabotPoolBranch,
  validatePullRequest,
} from '../src/index.ts'
import * as PresetsModule from '../src/presets/index.ts'
import * as ScaffoldingModule from '../src/scaffolding/index.ts'

const repoRoot = resolve(import.meta.dirname, '..', '..')

test('pre-commit hook no longer exempts .env.test from the sensitive-file guard', () => {
  const hook = readFileSync(join(repoRoot, '.githooks', 'pre-commit'), 'utf8')
  assert.match(hook, /\\\.\(example\|sample\|template\)\$'/)
  assert.doesNotMatch(hook, /\(example\|sample\|template\|test\)/)
})

test('agent instructions sync from origin/<baseBranch> instead of hardcoded origin/dev', () => {
  const agents = readFileSync(join(repoRoot, 'AGENTS.md'), 'utf8')
  const autopilot = readFileSync(join(repoRoot, 'eggy', 'AI_AUTOPILOT.md'), 'utf8')
  for (const doc of [agents, autopilot]) {
    assert.match(doc, /origin\/<baseBranch>/)
    assert.doesNotMatch(doc, /sync from `origin\/dev` first/)
    assert.doesNotMatch(doc, /falling back to local `dev` only/)
  }

  const artifacts = generateAllConfigurationArtifacts(createDefaultUserConfiguration('general'))
  const combined = artifacts.map((f) => f.content).join('\n')
  assert.match(combined, /origin\/<baseBranch>/)
  assert.doesNotMatch(combined, /prioritizing remote `origin\/dev` \(falling back to local `dev` only when offline\)/)
  assert.doesNotMatch(combined, /always sync from `origin\/dev` first/)
  assert.doesNotMatch(combined, /preserving both upstream `origin\/dev` changes/)
  assert.doesNotMatch(combined, /if `git merge origin\/dev` encounters conflicts/)
})

test('GITFLOW_STRICT omits hotfix routes when hotfix is disabled and keeps them when enabled', () => {
  const base = { repoName: 'demo', mainBranch: 'main', devBranch: 'dev' }
  for (const hotfixBranch of [null, 'none']) {
    const md = BlueprintsModule.buildEggyGitflowStrictMarkdown({ ...base, hotfixBranch })
    assert.doesNotMatch(md, /Hotfix Staging/)
    assert.doesNotMatch(md, /hotfix\/v\*/)
    assert.match(md, /branched from `dev` or `release\/v\*`\)/)
    assert.match(md, /merging a verified `release\/v\*` Pull Request/)
  }
  const enabled = BlueprintsModule.buildEggyGitflowStrictMarkdown({ ...base, hotfixBranch: 'hotfix' })
  assert.match(enabled, /Hotfix Staging \(`fix\/<slug> -> hotfix\/v\*`/)
  assert.match(enabled, /branched from `dev`, `hotfix\/v\*`, or `release\/v\*`\)/)
  assert.match(enabled, /merging a verified `release\/v\*` or `hotfix\/v\*` Pull Request/)
  const defaulted = BlueprintsModule.buildEggyGitflowStrictMarkdown(base)
  assert.match(defaulted, /Hotfix Staging/)
  const custom = BlueprintsModule.buildEggyGitflowStrictMarkdown({ ...base, hotfixBranch: 'chore/hot/v*' })
  assert.match(custom, /`chore\/hot\/v\*`/)

  assert.equal(BlueprintsModule.formatGitflowHotfixPattern(undefined), 'hotfix/v*')
  assert.equal(BlueprintsModule.formatGitflowHotfixPattern(null), null)
  assert.equal(BlueprintsModule.formatGitflowHotfixPattern('  NONE '), null)
  assert.equal(BlueprintsModule.formatGitflowHotfixPattern(''), null)
  assert.equal(BlueprintsModule.formatGitflowHotfixPattern('hotfix'), 'hotfix/v*')
  assert.equal(BlueprintsModule.formatGitflowHotfixPattern('hotfix/*'), 'hotfix/v*')
  assert.equal(BlueprintsModule.formatGitflowHotfixPattern('chore/hot/v*'), 'chore/hot/v*')
  assert.equal(BlueprintsModule.formatGitflowHotfixPattern('/v*'), null)
  assert.equal(BlueprintsModule.formatGitflowHotfixPattern(`hotfix${'/'.repeat(20000)}`), 'hotfix/v*')
  assert.doesNotMatch(
    readFileSync(resolve('src/blueprints/autopilot-and-tests.ts'), 'utf8'),
    /from '\.\.\/gitops\.(ts|js)'/
  )

  const disabledArtifacts = generateAllConfigurationArtifacts({
    ...createDefaultUserConfiguration('general'),
    hotfixBranch: 'none',
  })
  const gitflow = disabledArtifacts.find((f) => f.path === 'eggy/GITFLOW_STRICT.md')?.content ?? ''
  assert.ok(gitflow)
  assert.doesNotMatch(gitflow, /Hotfix Staging/)
})

function extractNodeScripts(yaml: string): string[] {
  return [...yaml.matchAll(/node -e '\n([\s\S]*?)\n\s*'/g)].map((m) => m[1]!)
}

async function runPreviewScript(
  code: string,
  env: Record<string, string>,
  fetchImpl: (url: string, init: Record<string, unknown>) => Promise<unknown>
): Promise<{ exitCode: number | null; stdout: string; stderr: string[]; calls: Array<{ url: string; init: Record<string, unknown> }> }> {
  let exitCode: number | null = null
  let stdout = ''
  const stderr: string[] = []
  const calls: Array<{ url: string; init: Record<string, unknown> }> = []
  const context = vm.createContext({
    process: {
      env,
      exit: (code: number) => {
        if (exitCode === null) exitCode = code
      },
      stdout: { write: (chunk: string) => { stdout += chunk } },
    },
    console: { error: (msg: string) => stderr.push(String(msg)) },
    fetch: async (url: string, init: Record<string, unknown>) => {
      calls.push({ url, init })
      return fetchImpl(url, init)
    },
    AbortSignal,
    URL,
    setTimeout: (fn: () => void) => { fn(); return 0 },
    JSON,
    Array,
    String,
    Error,
    Promise,
  })
  new vm.Script(code).runInContext(context)
  for (let i = 0; i < 50; i += 1) await new Promise((r) => setImmediate(r))
  return { exitCode, stdout, stderr, calls }
}

test('Vercel preview workflow retries comment API calls and fails closed instead of swallowing errors', async () => {
  const yaml = buildBackendVercelDeployWorkflowYaml('main', 'dev')
  assert.doesNotMatch(yaml, /\.catch\(\(\) => \{\}\)/)
  const scripts = extractNodeScripts(yaml)
  assert.equal(scripts.length, 3)
  for (const code of scripts) {
    assert.doesNotThrow(() => new vm.Script(code))
    assert.match(code, /redirect: "error", signal: AbortSignal\.timeout\(10_000\)/)
    assert.match(code, /process\.exit\(1\)/)
  }
  const [lookup, closed, update] = scripts as [string, string, string]
  const env = { GITHUB_API_BASE: 'https://api.github.com', REPO_FULL_NAME: 'acme/app', PR_NUMBER: '7', GH_TOKEN: 'tok' }
  const timeout = async () => { throw Object.assign(new Error('timed out'), { name: 'TimeoutError' }) }

  const lookupTimeout = await runPreviewScript(lookup, env, timeout)
  assert.equal(lookupTimeout.exitCode, 1)
  assert.equal(lookupTimeout.calls.length, 3)
  assert.equal(lookupTimeout.stdout, '')
  assert.match(lookupTimeout.stderr.join('\n'), /PR preview comment lookup failed \(TimeoutError\)/)

  const trustedBotUser = { login: 'github-actions[bot]', type: 'Bot' }
  let attempt = 0
  const flaky = async () => {
    attempt += 1
    if (attempt === 1) throw Object.assign(new Error('timed out'), { name: 'TimeoutError' })
    return {
      ok: true,
      status: 200,
      json: async () => [
        {
          id: 99,
          user: { login: 'mallory', type: 'User' },
          body: '<!-- eggy-vercel-preview:pr-7 -->\n<!-- eggy-vercel-preview-url:https://prod-victim.vercel.app -->',
        },
        {
          id: 1,
          user: trustedBotUser,
          body: '<!-- eggy-vercel-preview:pr-7 -->\n<!-- eggy-vercel-preview-url:https://app-abc.vercel.app -->',
        },
      ],
    }
  }
  const lookupRetry = await runPreviewScript(lookup, env, flaky)
  assert.equal(lookupRetry.exitCode, null)
  assert.equal(lookupRetry.stdout, 'https://app-abc.vercel.app')

  const spoofedOnly = await runPreviewScript(lookup, env, async () => ({
    ok: true,
    status: 200,
    json: async () => [
      {
        id: 2,
        user: { login: 'mallory', type: 'User' },
        body: '<!-- eggy-vercel-preview:pr-7 -->\n<!-- eggy-vercel-preview-url:https://prod-victim.vercel.app -->',
      },
    ],
  }))
  assert.equal(spoofedOnly.exitCode, null)
  assert.equal(spoofedOnly.stdout, '')

  const forbidden = await runPreviewScript(lookup, env, async () => ({ ok: false, status: 403, json: async () => [] }))
  assert.equal(forbidden.exitCode, 1)
  assert.equal(forbidden.calls.length, 1)

  const closedFail = await runPreviewScript(closed, env, async (_url, init) =>
    init.method === 'PATCH'
      ? { ok: false, status: 502, json: async () => ({}) }
      : { ok: true, status: 200, json: async () => [{ id: 9, user: trustedBotUser, body: '<!-- eggy-vercel-preview:pr-7 -->' }] }
  )
  assert.equal(closedFail.exitCode, 1)
  assert.match(closedFail.stderr.join('\n'), /teardown comment update failed \(HTTP 502\)/)

  const updateEnv = { ...env, DEPLOY_URL: 'https://app-new.vercel.app', PR_HEAD_SHA: 'abcdef123', PR_IS_DRAFT: 'false', DEV_BRANCH: 'dev' }
  const updateFail = await runPreviewScript(update, updateEnv, async (_url, init) =>
    init.method === 'POST'
      ? { ok: false, status: 500, json: async () => ({}) }
      : { ok: true, status: 200, json: async () => [] }
  )
  assert.equal(updateFail.exitCode, 1)
  assert.equal(updateFail.calls.filter((c) => c.init.method === 'POST').length, 3)
  assert.match(updateFail.stderr.join('\n'), /https:\/\/app-new\.vercel\.app is NOT recorded/)

  const updateOk = await runPreviewScript(update, updateEnv, async (_url, init) =>
    init.method === 'PATCH'
      ? { ok: true, status: 200, json: async () => ({}) }
      : { ok: true, status: 200, json: async () => [{ id: 3, user: trustedBotUser, body: '<!-- eggy-vercel-preview:pr-7 -->' }] }
  )
  assert.equal(updateOk.exitCode, null)
  assert.ok(updateOk.calls.some((c) => c.init.method === 'PATCH' && c.url.endsWith('/issues/comments/3')))
})

test('five-stage GitHub App manifests keep stage names distinct under the 34-char cap', () => {
  const stageUrls = {
    prod: 'https://app.example.com',
    hot: 'https://hot.example.com',
    stg: 'https://stg.example.com',
    dev: 'https://dev.example.com',
  }
  const exact = DistributionModule.buildFiveStageGitHubAppManifests({
    repoName: 'demo',
    stageUrls,
    exactBaseSlug: `${'a'.repeat(30)}-dev`,
  })
  const slugs = exact.map((m) => m.slug)
  assert.equal(new Set(slugs).size, slugs.length)
  assert.equal(new Set(exact.map((m) => m.name)).size, exact.length)
  for (const m of exact) assert.ok(m.slug.length <= 34 && m.name.length <= 34)
  const prodSlug = exact.find((m) => m.stage === 'prod')!.slug
  assert.equal(exact.find((m) => m.stage === 'dev')!.slug, `${prodSlug}-dev`)

  const titled = DistributionModule.buildFiveStageGitHubAppManifests({
    repoName: `${'very-long-repository-name-'.repeat(2)}dev`,
    stageUrls,
  })
  assert.equal(new Set(titled.map((m) => m.name)).size, titled.length)
  for (const m of titled) assert.ok(m.name.length >= 1 && m.name.length <= 34)
  const prodName = titled.find((m) => m.stage === 'prod')!.name
  assert.equal(titled.find((m) => m.stage === 'local')!.name, `${prodName} Local`)
})

test('GitHub App provisioner records provisioning before optional secret sync and offers a retry', () => {
  const script = DistributionModule.buildGitHubAppProvisionScriptMjs({ defaultRepoName: 'demo' })
  const setIdx = script.indexOf('provisioned.set(stageId')
  const syncIdx = script.indexOf('attemptSecretSync(stageId, stageEntry, updates)')
  assert.ok(setIdx > 0 && syncIdx > setIdx)
  assert.ok(script.indexOf('upsertEnvKeys(targetEnvPath, updates)') < setIdx)
  assert.match(script, /\/retry-secret-sync\//)
  assert.match(script, /Retry secret sync/)
  assert.match(script, /form-action 'self' https:\/\/github\.com/)
  assert.match(script, /readEnvKeys\(resolve\(process\.cwd\(\), stageEntry\.envFile\), SYNCED_SECRET_KEYS\)/)
  const dir = mkdtempSync(join(tmpdir(), 'eggy-provision-'))
  try {
    const file = join(dir, 'provision.mjs')
    writeFileSync(file, script)
    execFileSync(process.execPath, ['--check', file], { stdio: 'pipe' })
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('GitHub App starter server never substitutes the production manifest for a missing stage', async () => {
  const serverSource = DistributionModule.buildGitHubAppStarterServerMjs({ repoName: 'demo-app', owner: 'acme' })
  const dir = mkdtempSync(join(tmpdir(), 'eggy-starter-'))
  try {
    mkdirSync(join(dir, 'src'))
    mkdirSync(join(dir, 'github-apps'))
    writeFileSync(join(dir, 'src', 'github-app.mjs'), serverSource)
    const rootManifest = {
      name: 'demo-app',
      url: 'https://demo.example.com',
      public: true,
      hook_attributes: { url: 'https://demo.example.com/api/github/webhooks', active: true },
    }
    writeFileSync(join(dir, 'app-manifest.json'), JSON.stringify(rootManifest))
    writeFileSync(
      join(dir, 'github-apps', 'app-manifest.stg.json'),
      JSON.stringify({ name: 'demo-app-stg-file', public: false })
    )
    const mod = (await import(pathToFileURL(join(dir, 'src', 'github-app.mjs')).href)) as {
      createGitHubAppHandler: (opts: { env: Record<string, string> }) => Parameters<typeof createServer>[1]
    }
    const server = createServer(mod.createGitHubAppHandler({ env: {} }))
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()))
    const { port } = server.address() as AddressInfo
    const get = async (query: string) => {
      const res = await fetch(`http://127.0.0.1:${port}/api/github/manifest${query}`, {
        redirect: 'error',
        signal: AbortSignal.timeout(5_000),
      })
      assert.equal(res.status, 200)
      return (await res.json()) as Record<string, unknown>
    }
    try {
      assert.deepEqual(await get(''), rootManifest)
      assert.deepEqual(await get('?env=prod'), rootManifest)
      const local = await get('?env=local')
      assert.equal(local.public, false)
      assert.equal(local.name, 'demo-app-local')
      assert.deepEqual(local.hook_attributes, { url: rootManifest.hook_attributes.url, active: false })
      const dev = await get('?env=dev')
      assert.equal(dev.name, 'demo-app-dev')
      assert.equal(dev.public, false)
      assert.equal((await get('?env=stg')).name, 'demo-app-stg-file')
    } finally {
      await new Promise((r) => server.close(r))
    }
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('dependabot pool branch is validated against the resolved release stem', () => {
  const reserved = { mainBranch: 'main', devBranch: 'dev', hotfixBranch: 'hotfix' }
  assert.throws(
    () => validateDependabotPoolBranch('chore/releases', { ...reserved, releaseStem: 'chore/releases' }),
    /cannot conflict with protected branches/
  )
  assert.throws(
    () => validateDependabotPoolBranch('chore/releases/deps', { ...reserved, releaseStem: 'chore/releases' }),
    /cannot conflict with protected branches/
  )
  assert.throws(
    () => validateDependabotPoolBranch('chore', { ...reserved, releaseStem: 'chore/releases' }),
    /must use '<type>\/<slug>'|cannot conflict/
  )
  assert.equal(
    validateDependabotPoolBranch('chore/dependabot', { ...reserved, releaseStem: 'chore/releases' }),
    'chore/dependabot'
  )
  assert.equal(validateDependabotPoolBranch('chore/dependabot', reserved), 'chore/dependabot')
  assert.throws(
    () => buildBranchMatrix({ releaseBranch: 'chore/releases/v*', dependabotPoolBranch: 'chore/releases' }),
    /cannot conflict with protected branches/
  )
  assert.throws(
    () =>
      ScaffoldingModule.resolveEffectiveScaffoldingDependabotConfig({
        workflowMode: 'app',
        dependabotMode: 'branch-pool',
        dependabotPoolBranch: 'chore/releases',
        releaseBranch: 'chore/releases/v*',
      }),
    /cannot conflict with protected branches/
  )
  assert.deepEqual(
    ScaffoldingModule.resolveEffectiveScaffoldingDependabotConfig({
      workflowMode: 'app',
      dependabotMode: 'branch-pool',
      dependabotPoolBranch: 'chore/dependabot',
      releaseBranch: 'chore/releases/v*',
    }),
    { dependabotMode: 'branch-pool', dependabotPoolBranch: 'chore/dependabot' }
  )
})

test('scaffolding normalizes versioned hotfix patterns with the shared stem parser', () => {
  assert.throws(
    () =>
      ScaffoldingModule.resolveEffectiveScaffoldingDependabotConfig({
        workflowMode: 'app',
        dependabotMode: 'branch-pool',
        dependabotPoolBranch: 'chore/hotfix/deps',
        hotfixBranch: 'chore/hotfix/v*',
      }),
    /cannot conflict with protected branches/
  )
  assert.deepEqual(
    ScaffoldingModule.resolveEffectiveScaffoldingDependabotConfig({
      workflowMode: 'app',
      dependabotMode: 'branch-pool',
      dependabotPoolBranch: 'chore/hotfix/deps',
      hotfixBranch: 'none',
    }),
    { dependabotMode: 'branch-pool', dependabotPoolBranch: 'chore/hotfix/deps' }
  )
})

test('dependabot promote guard requires positive minor/patch evidence', () => {
  const policy = resolveDependabotPromoteConfig({})
  const base = {
    changedFiles: [{ filename: 'pnpm-lock.yaml' }],
    latestPoolCommitAt: '2026-06-01T00:00:00Z',
    latestHumanDevCommitAt: '2026-06-30T00:00:00Z',
    nowUtc: new Date('2026-07-01T00:00:00Z'),
    policy,
  }
  const zeroMinor = evaluateDependabotPromoteSafetyGuard({
    ...base,
    commitMessages: ['chore(deps): bump hono from 0.1.0 to 0.2.0'],
  })
  assert.equal(zeroMinor.safeForAutoMerge, false)
  assert.ok(zeroMinor.reasons.includes('unverified-or-non-minor-patch-version-bump'))

  const noRange = evaluateDependabotPromoteSafetyGuard({ ...base, commitMessages: ['chore(deps): bump hono'] })
  assert.equal(noRange.safeForAutoMerge, false)
  assert.ok(noRange.reasons.includes('unverified-or-non-minor-patch-version-bump'))

  const empty = evaluateDependabotPromoteSafetyGuard({ ...base, commitMessages: [] })
  assert.ok(empty.reasons.includes('unverified-or-non-minor-patch-version-bump'))

  const patch = evaluateDependabotPromoteSafetyGuard({
    ...base,
    commitMessages: ['chore(deps): bump hono from 0.1.0 to 0.1.1'],
  })
  assert.equal(patch.safeForAutoMerge, true)
  assert.deepEqual(patch.reasons, [])

  const grouped = evaluateDependabotPromoteSafetyGuard({
    ...base,
    commitMessages: ['chore(deps): bump the npm group with 2 updates\n\nUpdates `zod` from 3.23.0 to 3.23.8\nUpdates `hono` from 4.1.0 to 4.2.0'],
  })
  assert.equal(grouped.safeForAutoMerge, true)

  const major = evaluateDependabotPromoteSafetyGuard({
    ...base,
    commitMessages: ['chore(deps): bump next from 14.2.0 to 15.0.0'],
  })
  assert.ok(major.reasons.includes('major-version-bump-detected'))
})

test('locale country detection skips private-use-only BCP-47 tags', () => {
  assert.equal(detectCountryFromTimezoneOrLocale({ locale: 'x-us-custom' }), null)
  assert.equal(detectCountryFromTimezoneOrLocale({ locales: ['X_US_custom'] }), null)
  assert.equal(detectCountryFromTimezoneOrLocale({ locale: 'en-US-x-custom' })?.iso2, 'US')
  assert.equal(
    detectCountryFromTimezoneOrLocale({ locale: 'x-us-custom', locales: ['id'] })?.iso2,
    'ID'
  )
})

test('npm package name resolver validates the repository-derived fallback', () => {
  const npm = PresetsModule.createDefaultDistributionConfig().npm
  const resolveName = (overrides: Partial<typeof npm>, repoName: string, projectType: 'npm-library' | 'cli' = 'npm-library') =>
    PresetsModule.resolveEffectiveNpmPackageName({
      npm: { ...npm, packageName: '', ...overrides },
      owner: 'acme',
      repoName,
      projectType,
    })
  for (const scopeMode of ['unscoped', 'auto'] as const) {
    const name = resolveName({ scopeMode }, '.github', 'cli')
    assert.ok(PresetsModule.isValidNpmPackageName(name), `${scopeMode}: ${name}`)
    assert.equal(name, 'github')
  }
  assert.equal(resolveName({ scopeMode: 'unscoped' }, 'My Repo'), 'my-repo')
  assert.equal(resolveName({ scopeMode: 'unscoped' }, '%%%', 'cli'), 'my-cli')
  assert.equal(resolveName({ scopeMode: 'unscoped' }, '___'), 'my-pkg')
  assert.equal(resolveName({ scopeMode: 'unscoped' }, 'valid.repo_name'), 'valid.repo_name')
  assert.equal(resolveName({ scopeMode: 'owner' }, '.github'), '@acme/github')
})

test('preset token keeps npm scope settings out of inline encoding', () => {
  const defaultToken = PresetsModule.encodeEggyCreatePresetToken(PresetsModule.createDefaultEggyCreatePresetState())
  for (const npmOverride of [{ scopeMode: 'unscoped' as const }, { packageScope: 'acme' }]) {
    const state = PresetsModule.createDefaultEggyCreatePresetState()
    const dist = PresetsModule.createDefaultDistributionConfig()
    state.distribution = { ...dist, npm: { ...dist.npm, ...npmOverride } }
    const token = PresetsModule.encodeEggyCreatePresetToken(state)
    assert.notEqual(token, defaultToken)
    assert.equal(PresetsModule.isRegistryBackedEggyPresetToken(token), true)
    const payload = PresetsModule.encodeEggyCreatePresetPayload(state)
    const decoded = PresetsModule.decodeEggyCreatePresetToken(payload)
    for (const [k, v] of Object.entries(npmOverride)) {
      assert.equal((decoded.distribution?.npm as unknown as Record<string, unknown>)[k], v)
    }
    assert.equal(PresetsModule.registerEggyPresetTokenPayload(token, payload), true)
  }
})

test('custom production subdomain label survives payload round-trip and registry registration', () => {
  const state = PresetsModule.createDefaultEggyCreatePresetState()
  state.domainConfig.prodSubdomainMode = 'custom'
  state.domainConfig.prodCustomSubdomain = 'portal'
  const token = PresetsModule.encodeEggyCreatePresetToken(state)
  const payload = PresetsModule.encodeEggyCreatePresetPayload(state)
  const decoded = PresetsModule.decodeEggyCreatePresetToken(payload)
  assert.equal(decoded.domainConfig.prodSubdomainMode, 'custom')
  assert.equal(decoded.domainConfig.prodCustomSubdomain, 'portal')
  assert.equal(PresetsModule.encodeEggyCreatePresetToken(decoded), token)
  assert.equal(PresetsModule.registerEggyPresetTokenPayload(token, payload), true)
})

test('nondefault Coolify region uses registry-backed preset token and round-trips losslessly', () => {
  const defState = PresetsModule.createDefaultEggyCreatePresetState()
  const defToken = PresetsModule.encodeEggyCreatePresetToken(defState)
  const regional = PresetsModule.createDefaultEggyCreatePresetState()
  regional.deployment.coolifyRegion = 'europe-west1'
  const token = PresetsModule.encodeEggyCreatePresetToken(regional)
  assert.notEqual(token, defToken)
  assert.equal(PresetsModule.isRegistryBackedEggyPresetToken(token), true)
  assert.equal(PresetsModule.decodeEggyCreatePresetToken(token).deployment.coolifyRegion, 'europe-west1')
  const starter = DistributionModule.buildGitHubAppStarterServerMjs({ owner: 'eggy', repoName: 'my-gh-app' })
  assert.match(starter, /export const handleGitHubAppNodeRequest = createGitHubAppHandler\(\)/)
})

test('preview comment failure message instructs manual cleanup even after a successful rerun', () => {
  const yaml = buildBackendVercelDeployWorkflowYaml('main', 'dev')
  assert.match(yaml, /reconcile and remove it manually \(vercel remove " \+ url \+ " --yes\) even after a subsequent successful re-run/)
  assert.doesNotMatch(yaml, /if this PR is closed before a successful re-run/)
})

test('GitHub App provisioner preserves converted credentials on save failure and exposes token-protected retry-save', () => {
  const script = DistributionModule.buildGitHubAppProvisionScriptMjs({ defaultRepoName: 'demo' })
  assert.match(script, /const pendingSave = new Map\(\)/)
  assert.match(script, /const retrySaveTokenByStage = new Map\(/)
  assert.match(script, /\/retry-save\//)
  assert.match(script, /GitHub App already exists/)
  assert.match(script, /Recovery URL:/)
  assert.match(script, /Retry save/)
  assert.match(script, /pendingSave\.set\(stageId,/)
  assert.match(script, /pendingSave\.delete\(stageId\)/)
  // Manifest conversion catch must only wrap the GitHub API conversion, not upsertEnvKeys
  const conversionCatchIdx = script.indexOf('Manifest conversion failed:')
  const persistCallIdx = script.indexOf('persistStageCredentials(stageId, stageEntry, updates, htmlUrl)')
  assert.ok(conversionCatchIdx > 0 && persistCallIdx > conversionCatchIdx)
  // Syntax check
  const dir = mkdtempSync(join(tmpdir(), 'eggy-provision-r4-'))
  try {
    const file = join(dir, 'provision.mjs')
    writeFileSync(file, script)
    execFileSync(process.execPath, ['--check', file], { stdio: 'pipe' })
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('github-client and oidc-client reject full IPv6 link-local fe80::/10 and private ranges while preserving ::1 loopback', () => {
  const blockedHosts = [
    'https://[fe80::1]',
    'https://[fe81::1]',
    'https://[fea0::1]',
    'https://[febf::1]',
    'https://[fec0::1]',
    'https://[feff::1]',
    'https://[fc00::1]',
    'https://[fd12:3456::1]',
    'https://[ff02::1]',
    'https://[::]',
    'https://[::ffff:127.0.0.1]',
    'https://[::ffff:10.0.0.1]',
    'https://[::ffff:172.16.0.1]',
    'https://[::ffff:192.168.1.1]',
    'https://[::ffff:169.254.169.254]',
    'https://[::ffff:100.64.0.1]',
  ]
  for (const url of blockedHosts) {
    assert.throws(() => normalizeBrokerUrl(url), /disallowed private or rebinding host/, `broker: ${url}`)
    assert.throws(() => normalizeGitHubApiUrl(url), /disallowed private or rebinding host/, `ghApi: ${url}`)
    assert.throws(
      () => createGitopsGitHubClient({ token: 'ghs_valid_token_1234567890', repository: 'acme/demo', apiUrl: url }),
      /disallowed private or rebinding host/,
      `client: ${url}`
    )
  }
  // Explicit loopback ::1 and public IPv6 remain allowed
  assert.equal(normalizeBrokerUrl('http://[::1]:3000'), 'http://[::1]:3000')
  assert.equal(normalizeBrokerUrl('https://[::1]:3000'), 'https://[::1]:3000')
  assert.equal(normalizeGitHubApiUrl('http://[::1]:4000/api'), 'http://[::1]:4000/api')
  assert.equal(normalizeBrokerUrl('https://[2606:4700::1]'), 'https://[2606:4700::1]')
  const loopbackClient = createGitopsGitHubClient({
    token: 'ghs_valid_token_1234567890',
    repository: 'acme/demo',
    apiUrl: 'http://[::1]:4000',
  })
  assert.equal(loopbackClient.repository, 'acme/demo')
})

test('dependabot classifier and promote guard reject mixed minor/patch with unparsed or major-only ranges', () => {
  // Mixed valid minor/patch + major-only v4 -> v5 must be rejected
  assert.equal(
    isDependabotPrSafeMinorOrPatch({
      title: 'chore(deps): bump the deps group with 2 updates',
      body: 'Updates foo from 3.2.0 to 3.2.1\nUpdates actions/checkout from v4 to v5',
    }),
    false
  )
  assert.equal(
    isDependabotPrSafeMinorOrPatch({
      title: 'chore(deps): bump the deps group with 2 updates',
      body: 'Updates foo from 3.2.0 to 3.2.1\nUpdates bar from v4 to v4',
    }),
    false
  )
  assert.equal(
    isDependabotPrSafeMinorOrPatch({
      title: 'chore(deps): bump the deps group with 2 updates',
      body: 'Updates foo from 3.2.0 to 3.2.1\nUpdates bar from abc1234 to def5678',
    }),
    false
  )
  assert.equal(
    isDependabotPrSafeMinorOrPatch({
      title: 'chore(deps): bump the deps group with 2 updates',
      body: 'Updates foo from 3.2.0 to 3.2.1\nUpdates bar to 5.0.0',
    }),
    false
  )
  // Valid grouped minor/patch updates remain eligible
  assert.equal(
    isDependabotPrSafeMinorOrPatch({
      title: 'chore(deps): bump the deps group with 2 updates',
      body: 'Bumps the deps group with 2 updates: foo and bar.\nUpdates `foo` from 3.2.0 to 3.2.1.\nUpdates `bar` from 1.4.0 to 1.5.0.',
    }),
    true
  )

  const policy = resolveDependabotPromoteConfig({})
  const mixedGuard = evaluateDependabotPromoteSafetyGuard({
    changedFiles: [{ filename: 'pnpm-lock.yaml' }],
    commitMessages: [
      'chore(deps): bump the actions group with 2 updates\n\nUpdates actions/setup-node from 3.2.0 to 3.2.1\nUpdates actions/checkout from v4 to v5',
    ],
    latestPoolCommitAt: '2026-06-01T00:00:00Z',
    latestHumanDevCommitAt: '2026-06-30T00:00:00Z',
    nowUtc: new Date('2026-07-01T00:00:00Z'),
    policy,
  })
  assert.equal(mixedGuard.safeForAutoMerge, false)
  assert.ok(mixedGuard.reasons.includes('major-version-bump-detected'))
})

test('validatePullRequest permits same-repo promotion from configured dependabotPoolBranch into dev while keeping pool bot-only', () => {
  const matrix = buildBranchMatrix({ dependabotPoolBranch: 'ci/dependabot' })
  // Same-repo promotion PR from ci/dependabot -> dev titled "chore: dependabot" succeeds
  const promoteOk = validatePullRequest({
    prTitle: 'chore: dependabot',
    prBody: 'Closes #42',
    baseRef: 'dev',
    headRef: 'ci/dependabot',
    isSameRepo: true,
    authorLogin: 'mnrendra',
    authorType: 'User',
    linkedIssues: [{ number: 42, title: 'chore: dependabot', state: 'open', isPullRequest: false }],
    branchMatrix: matrix,
  })
  assert.equal(promoteOk.ok, true, promoteOk.errors.join('; '))

  // Direct dependabotPoolBranch option without pre-built branchMatrix also works
  const promoteDirect = validatePullRequest({
    prTitle: 'chore: dependabot',
    prBody: 'Closes #42',
    baseRef: 'dev',
    headRef: 'ci/dependabot',
    dependabotPoolBranch: 'ci/dependabot',
    isSameRepo: true,
    authorLogin: 'mnrendra',
    authorType: 'User',
    linkedIssues: [{ number: 42, title: 'chore: dependabot', state: 'open', isPullRequest: false }],
  })
  assert.equal(promoteDirect.ok, true, promoteDirect.errors.join('; '))

  // Fork PR from ci/dependabot -> dev must be rejected
  const promoteFork = validatePullRequest({
    prTitle: 'chore: dependabot',
    prBody: 'Closes #42',
    baseRef: 'dev',
    headRef: 'ci/dependabot',
    isSameRepo: false,
    authorLogin: 'attacker',
    authorType: 'User',
    linkedIssues: [{ number: 42, title: 'chore: dependabot', state: 'open', isPullRequest: false }],
    branchMatrix: matrix,
  })
  assert.equal(promoteFork.ok, false)
  assert.match(promoteFork.errors.join(' '), /same repository/)

  // Non-promotion title from ci/dependabot -> dev still fails title-to-branch prefix check
  const promoteWrongTitle = validatePullRequest({
    prTitle: 'feat: sneak feature',
    prBody: 'Closes #43',
    baseRef: 'dev',
    headRef: 'ci/dependabot',
    isSameRepo: true,
    authorLogin: 'mnrendra',
    authorType: 'User',
    linkedIssues: [{ number: 43, title: 'feat: sneak feature', state: 'open', isPullRequest: false }],
    branchMatrix: matrix,
  })
  assert.equal(promoteWrongTitle.ok, false)

  // PRs entering ci/dependabot remain strictly bot-only
  const humanToPool = validatePullRequest({
    prTitle: 'ci: manual change',
    prBody: 'Closes #44',
    baseRef: 'ci/dependabot',
    headRef: 'ci/manual-change',
    isSameRepo: true,
    authorLogin: 'mnrendra',
    authorType: 'User',
    linkedIssues: [{ number: 44, title: 'ci: manual change', state: 'open', isPullRequest: false }],
    branchMatrix: matrix,
  })
  assert.equal(humanToPool.ok, false)

  const botToPool = validatePullRequest({
    prTitle: 'chore(deps): bump lodash from 4.17.20 to 4.17.21',
    prBody: '',
    baseRef: 'ci/dependabot',
    headRef: 'dependabot/npm_and_yarn/lodash-4.17.21',
    isSameRepo: true,
    authorLogin: 'dependabot[bot]',
    authorType: 'Bot',
    branchMatrix: matrix,
  })
  assert.equal(botToPool.ok, true)
})

test('npm scope normalization strips whitespace before delimiters and bare-slug extraction rejects nested scopes', () => {
  assert.equal(PresetsModule.normalizeNpmPackageScope('@ @acme'), 'acme')
  assert.equal(PresetsModule.normalizeNpmPackageScope('@acme/'), 'acme')
  assert.equal(PresetsModule.normalizeNpmPackageScope('  @ Acme / '), 'acme')

  const npm = PresetsModule.createDefaultDistributionConfig().npm
  assert.equal(
    PresetsModule.resolveEffectiveNpmPackageName({
      npm: { ...npm, scopeMode: 'custom', packageScope: '@ @acme', packageName: 'pkg' },
      owner: 'other',
      repoName: 'demo',
      projectType: 'npm-library',
    }),
    '@acme/pkg'
  )
  assert.equal(
    PresetsModule.resolveEffectiveNpmPackageName({
      npm: { ...npm, scopeMode: 'owner', packageName: 'pkg' },
      owner: '@ @acme',
      repoName: 'demo',
      projectType: 'npm-library',
    }),
    '@acme/pkg'
  )
  // Nested scoped packageName falls back to repo-derived bare slug
  assert.equal(
    PresetsModule.resolveEffectiveNpmPackageName({
      npm: { ...npm, scopeMode: 'unscoped', packageName: '@old/@other/pkg' },
      owner: 'acme',
      repoName: 'my-app',
      projectType: 'npm-library',
    }),
    'my-app'
  )
  assert.equal(
    PresetsModule.resolveEffectiveNpmPackageName({
      npm: { ...npm, scopeMode: 'owner', packageName: '@old/@other/pkg' },
      owner: 'acme',
      repoName: 'my-app',
      projectType: 'npm-library',
    }),
    '@acme/my-app'
  )
  assert.equal(
    PresetsModule.resolveEffectiveNpmPackageName({
      npm: { ...npm, scopeMode: 'custom', packageScope: 'custom', packageName: '@old/@other/pkg' },
      owner: 'acme',
      repoName: 'my-app',
      projectType: 'npm-library',
    }),
    '@custom/my-app'
  )
  // Ordinary @old/pkg still extracts bare slug 'pkg'
  assert.equal(
    PresetsModule.resolveEffectiveNpmPackageName({
      npm: { ...npm, scopeMode: 'unscoped', packageName: '@old/pkg' },
      owner: 'acme',
      repoName: 'my-app',
      projectType: 'npm-library',
    }),
    'pkg'
  )
  assert.equal(
    PresetsModule.resolveEffectiveNpmPackageName({
      npm: { ...npm, scopeMode: 'owner', packageName: '@old/pkg' },
      owner: 'acme',
      repoName: 'my-app',
      projectType: 'npm-library',
    }),
    '@acme/pkg'
  )
})

test('preset token encoder normalizes governance text fields identically to decode for registry round-trip', () => {
  const base = PresetsModule.createDefaultEggyCreatePresetState()
  const defGov = PresetsModule.createDefaultGovernanceSelection()
  const state = {
    ...base,
    governance: {
      ...defGov,
      botAssignee: 'acme',
      commitMessage: '  feat: custom init\t\n ',
      commitDescription: '  desc\x00 body  ',
      mainBranch: '  production  ',
      devBranch: '  develop  ',
      releaseBranch: '  release/v*  ',
      hotfixBranch: '  hotfix/v*  ',
      coolifySshUser: '  deploy  ',
    },
  }
  const token = PresetsModule.encodeEggyCreatePresetToken(state)
  const payload = PresetsModule.encodeEggyCreatePresetPayload(state)
  const decoded = PresetsModule.decodeEggyCreatePresetToken(payload)
  assert.equal(decoded.governance?.botAssignee, '@acme')
  assert.equal(decoded.governance?.commitMessage, 'feat: custom init')
  assert.equal(decoded.governance?.commitDescription, 'desc body')
  assert.equal(decoded.governance?.mainBranch, 'production')
  assert.equal(decoded.governance?.devBranch, 'develop')
  assert.equal(decoded.governance?.coolifySshUser, 'deploy')
  assert.equal(PresetsModule.encodeEggyCreatePresetToken(decoded), token)
  assert.equal(PresetsModule.registerEggyPresetTokenPayload(token, payload), true)

  // Raw botAssignee without @ encodes identically to normalized @acme
  const normalizedState = {
    ...base,
    governance: { ...defGov, botAssignee: '@acme' },
  }
  const rawBotState = {
    ...base,
    governance: { ...defGov, botAssignee: 'acme' },
  }
  assert.equal(
    PresetsModule.encodeEggyCreatePresetToken(rawBotState),
    PresetsModule.encodeEggyCreatePresetToken(normalizedState)
  )
  assert.equal(
    PresetsModule.registerEggyPresetTokenPayload(
      PresetsModule.encodeEggyCreatePresetToken(rawBotState),
      PresetsModule.encodeEggyCreatePresetPayload(rawBotState)
    ),
    true
  )

  // Invalid governance text fields normalize to defaults and round-trip identically
  const invalidGovState = {
    ...base,
    governance: {
      ...defGov,
      botAssignee: 'invalid handle!',
      commitMessage: '   \t\n  ',
      coolifySshUser: 'INVALID USER!',
      coolifySshPort: 99999,
    },
  }
  assert.equal(
    PresetsModule.encodeEggyCreatePresetToken(invalidGovState),
    PresetsModule.encodeEggyCreatePresetToken(base)
  )
})

test('generated AGENTS.md and copilot-instructions.md use non-committing checks in re-check step', () => {
  const artifacts = generateAllConfigurationArtifacts(createDefaultUserConfiguration('general'))
  const agents = artifacts.find((f) => f.path === 'AGENTS.md')?.content ?? ''
  const copilot = artifacts.find((f) => f.path === '.github/copilot-instructions.md')?.content ?? ''
  assert.ok(agents.length > 0 && copilot.length > 0)

  // Re-check step must NOT prescribe `eggy commit --check`
  assert.doesNotMatch(agents, /newly affected files\*\* \(`eggy commit --check`/)
  assert.doesNotMatch(copilot, /scoped to uncommitted changes \(`eggy commit --check`\)/)
  // Final commit step still prescribes `eggy commit --check`
  assert.match(agents, /auto-commit locally once via `eggy commit --check/)
  assert.match(copilot, /auto-commit locally once before ending your reply via `eggy commit --check`/)
})

test('CI workflow excludes Dependabot pool branch only when branch-pool mode is enabled', () => {
  const customPoolCfg = {
    ...createDefaultUserConfiguration('general'),
    workflowMode: 'app' as const,
    dependabotMode: 'branch-pool' as const,
    dependabotPoolBranch: 'ci/dependabot',
  }
  const customPoolCi =
    ScaffoldingModule.buildWorkflowFiles(customPoolCfg).find((f) => f.path === '.github/workflows/ci.yml')?.content ?? ''
  assert.match(customPoolCi, /branches-ignore: \["main", "ci\/dependabot"\]/)
  assert.doesNotMatch(customPoolCi, /"chore\/dependabot"/)

  const draftPoolCfg = {
    ...createDefaultUserConfiguration('general'),
    workflowMode: 'app' as const,
    dependabotMode: 'draft-pool' as const,
    devBranch: 'chore/dependabot',
  }
  const draftPoolCi =
    ScaffoldingModule.buildWorkflowFiles(draftPoolCfg).find((f) => f.path === '.github/workflows/ci.yml')?.content ?? ''
  assert.match(draftPoolCi, /branches-ignore: \["main"\]/)
  assert.doesNotMatch(draftPoolCi, /"chore\/dependabot"/)

  const splitActionsCfg = {
    ...createDefaultUserConfiguration('general'),
    workflowMode: 'split-actions' as const,
  }
  const splitActionsCi =
    ScaffoldingModule.buildWorkflowFiles(splitActionsCfg).find((f) => f.path === '.github/workflows/ci.yml')?.content ?? ''
  assert.match(splitActionsCi, /branches-ignore: \["main"\]/)
})
