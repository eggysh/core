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
  detectCountryFromTimezoneOrLocale,
  evaluateDependabotPromoteSafetyGuard,
  generateAllConfigurationArtifacts,
  resolveDependabotPromoteConfig,
  validateDependabotPoolBranch,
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

  let attempt = 0
  const flaky = async () => {
    attempt += 1
    if (attempt === 1) throw Object.assign(new Error('timed out'), { name: 'TimeoutError' })
    return {
      ok: true,
      status: 200,
      json: async () => [{ id: 1, body: '<!-- eggy-vercel-preview:pr-7 -->\n<!-- eggy-vercel-preview-url:https://app-abc.vercel.app -->' }],
    }
  }
  const lookupRetry = await runPreviewScript(lookup, env, flaky)
  assert.equal(lookupRetry.exitCode, null)
  assert.equal(lookupRetry.stdout, 'https://app-abc.vercel.app')

  const forbidden = await runPreviewScript(lookup, env, async () => ({ ok: false, status: 403, json: async () => [] }))
  assert.equal(forbidden.exitCode, 1)
  assert.equal(forbidden.calls.length, 1)

  const closedFail = await runPreviewScript(closed, env, async (_url, init) =>
    init.method === 'PATCH'
      ? { ok: false, status: 502, json: async () => ({}) }
      : { ok: true, status: 200, json: async () => [{ id: 9, body: '<!-- eggy-vercel-preview:pr-7 -->' }] }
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
      : { ok: true, status: 200, json: async () => [{ id: 3, body: '<!-- eggy-vercel-preview:pr-7 -->' }] }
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
