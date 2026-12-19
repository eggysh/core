import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as BlueprintsModule from '../src/blueprints/index.ts'
import * as DistributionModule from '../src/distribution/index.ts'
import * as EnumsModule from '../src/enums/index.ts'
import {
  CREATE_PAYMENT_GATEWAYS,
  DEFAULT_COMMIT_TYPES,
  EGGY_PRIMARY_PROJECT_TYPES,
  PUBLISHED_ACTION_REFS,
  RUNTIME_STAGE_IDS,
  SHADCN_STYLES,
  SOCIAL_IDENTITY_PROVIDERS,
  buildRulesetPayloads,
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

  assert.match(PUBLISHED_ACTION_REFS.eggyAppPlaceholder, /^eggysh\/gitops@0{40}/)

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
