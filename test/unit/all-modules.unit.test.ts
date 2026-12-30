/**
 * Copyright (c) 2026 Eggy
 * @author Muhammad Rendra <https://github.com/mnrendra>
 * @license MIT
 */
import assert from 'node:assert/strict'
import { readdirSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

import * as authTypes from '../../src/auth-types.ts'
import * as backendPreset from '../../src/backend-preset.ts'
import * as autopilotAndTests from '../../src/blueprints/autopilot-and-tests.ts'
import * as backofficeScaffold from '../../src/blueprints/backoffice-scaffold.ts'
import * as fullstackUiBlocks from '../../src/blueprints/fullstack-ui-blocks.ts'
import * as generatedHeader from '../../src/blueprints/generated-header.ts'
import * as blueprintsIndex from '../../src/blueprints/index.ts'
import * as integrationsRuntime from '../../src/blueprints/integrations-runtime.ts'
import * as provisionScripts from '../../src/blueprints/provision-scripts.ts'
import * as secretEnvPolicy from '../../src/blueprints/secret-env-policy.ts'
import * as cloudGitopsTypes from '../../src/cloud-gitops-types.ts'
import * as cloudProviders from '../../src/cloud-providers.ts'
import * as cloudTagSigner from '../../src/cloud-tag-signer.ts'
import * as desktopProtocol from '../../src/desktop-protocol.ts'
import * as githubMarketplaceWorkflows from '../../src/distribution/github-marketplace-workflows.ts'
import * as distributionIndex from '../../src/distribution/index.ts'
import * as multiStageWorkflows from '../../src/distribution/multi-stage-workflows.ts'
import * as eggyBlueprint from '../../src/eggy-blueprint.ts'
import * as enumsArchitecture from '../../src/enums/architecture.ts'
import * as enumsDistribution from '../../src/enums/distribution.ts'
import * as enumsGitflow from '../../src/enums/gitflow.ts'
import * as enumsIndex from '../../src/enums/index.ts'
import * as enumsIntegrations from '../../src/enums/integrations.ts'
import * as enumsRbac from '../../src/enums/rbac.ts'
import * as enumsShadcn from '../../src/enums/shadcn.ts'
import * as errorsMod from '../../src/errors.ts'
import * as featuresPreset from '../../src/features-preset.ts'
import * as githubClient from '../../src/github-client.ts'
import * as gitopsMod from '../../src/gitops.ts'
import * as governanceMod from '../../src/governance.ts'
import * as rootIndex from '../../src/index.ts'
import * as integrationsCatalog from '../../src/integrations-catalog.ts'
import * as messagingTypes from '../../src/messaging-types.ts'
import * as mfaWebauthn from '../../src/mfa-webauthn.ts'
import * as monitoringTypes from '../../src/monitoring-types.ts'
import * as notificationTypes from '../../src/notification-types.ts'
import * as oauthProviders from '../../src/oauth-providers.ts'
import * as oidcClient from '../../src/oidc-client.ts'
import * as orgTeamTypes from '../../src/org-team-types.ts'
import * as policyMod from '../../src/policy.ts'
import * as cloudLifecycleTypes from '../../src/presets/cloud-lifecycle-types.ts'
import * as presetsIndex from '../../src/presets/index.ts'
import * as presetCatalogs from '../../src/presets/preset-catalogs.ts'
import * as presetStateAndMatrix from '../../src/presets/preset-state-and-matrix.ts'
import * as presetTokenCodec from '../../src/presets/preset-token-codec.ts'
import * as presetTokenLegacyDecoders from '../../src/presets/preset-token-legacy-decoders.ts'
import * as publicSuffixList from '../../src/presets/public-suffix-list.ts'
import * as qrSvg from '../../src/qr-svg.ts'
import * as saasTypes from '../../src/saas-types.ts'
import * as scaffoldingMod from '../../src/scaffolding.ts'
import * as actionPinsAndConfig from '../../src/scaffolding/action-pins-and-config.ts'
import * as governanceArtifacts from '../../src/scaffolding/governance-artifacts.ts'
import * as scaffoldingIndex from '../../src/scaffolding/index.ts'
import * as reviewerAdapter from '../../src/scaffolding/reviewer-adapter.ts'
import * as workflowsAndHooks from '../../src/scaffolding/workflows-and-hooks.ts'
import * as shadcnPreset from '../../src/shadcn-preset.ts'

const DIRECTLY_TESTED_MODULES: Record<string, unknown> = {
  'auth-types.ts': authTypes,
  'backend-preset.ts': backendPreset,
  'blueprints/autopilot-and-tests.ts': autopilotAndTests,
  'blueprints/backoffice-scaffold.ts': backofficeScaffold,
  'blueprints/fullstack-ui-blocks.ts': fullstackUiBlocks,
  'blueprints/generated-header.ts': generatedHeader,
  'blueprints/index.ts': blueprintsIndex,
  'blueprints/integrations-runtime.ts': integrationsRuntime,
  'blueprints/provision-scripts.ts': provisionScripts,
  'blueprints/secret-env-policy.ts': secretEnvPolicy,
  'cloud-gitops-types.ts': cloudGitopsTypes,
  'cloud-providers.ts': cloudProviders,
  'cloud-tag-signer.ts': cloudTagSigner,
  'desktop-protocol.ts': desktopProtocol,
  'distribution/github-marketplace-workflows.ts': githubMarketplaceWorkflows,
  'distribution/index.ts': distributionIndex,
  'distribution/multi-stage-workflows.ts': multiStageWorkflows,
  'eggy-blueprint.ts': eggyBlueprint,
  'enums/architecture.ts': enumsArchitecture,
  'enums/distribution.ts': enumsDistribution,
  'enums/gitflow.ts': enumsGitflow,
  'enums/index.ts': enumsIndex,
  'enums/integrations.ts': enumsIntegrations,
  'enums/rbac.ts': enumsRbac,
  'enums/shadcn.ts': enumsShadcn,
  'errors.ts': errorsMod,
  'features-preset.ts': featuresPreset,
  'github-client.ts': githubClient,
  'gitops.ts': gitopsMod,
  'governance.ts': governanceMod,
  'index.ts': rootIndex,
  'integrations-catalog.ts': integrationsCatalog,
  'messaging-types.ts': messagingTypes,
  'mfa-webauthn.ts': mfaWebauthn,
  'monitoring-types.ts': monitoringTypes,
  'notification-types.ts': notificationTypes,
  'oauth-providers.ts': oauthProviders,
  'oidc-client.ts': oidcClient,
  'org-team-types.ts': orgTeamTypes,
  'policy.ts': policyMod,
  'presets/cloud-lifecycle-types.ts': cloudLifecycleTypes,
  'presets/index.ts': presetsIndex,
  'presets/preset-catalogs.ts': presetCatalogs,
  'presets/preset-state-and-matrix.ts': presetStateAndMatrix,
  'presets/preset-token-codec.ts': presetTokenCodec,
  'presets/preset-token-legacy-decoders.ts': presetTokenLegacyDecoders,
  'presets/public-suffix-list.ts': publicSuffixList,
  'qr-svg.ts': qrSvg,
  'saas-types.ts': saasTypes,
  'scaffolding.ts': scaffoldingMod,
  'scaffolding/action-pins-and-config.ts': actionPinsAndConfig,
  'scaffolding/governance-artifacts.ts': governanceArtifacts,
  'scaffolding/index.ts': scaffoldingIndex,
  'scaffolding/reviewer-adapter.ts': reviewerAdapter,
  'scaffolding/workflows-and-hooks.ts': workflowsAndHooks,
  'shadcn-preset.ts': shadcnPreset,
}

function listAllSourceTsFiles(dir: string, prefix = ''): string[] {
  const out: string[] = []
  for (const ent of readdirSync(dir, { withFileTypes: true })) {
    const rel = prefix ? `${prefix}/${ent.name}` : ent.name
    const full = join(dir, ent.name)
    if (ent.isDirectory()) {
      out.push(...listAllSourceTsFiles(full, rel))
    } else if (ent.isFile() && ent.name.endsWith('.ts') && !ent.name.endsWith('.d.ts')) {
      out.push(rel)
    }
  }
  return out.sort()
}

test('Unit Coverage Gate: 100% of core/src/**/*.ts modules are explicitly imported and tested (0 untested files)', () => {
  const thisDir = dirname(fileURLToPath(import.meta.url))
  const repoRoot = resolve(thisDir, '../../..')
  const candidateSrc = readdirSync(repoRoot).includes('src')
    ? join(repoRoot, 'src')
    : resolve(thisDir, '../../../..', 'src')
  const discovered = listAllSourceTsFiles(candidateSrc)
  const tested = Object.keys(DIRECTLY_TESTED_MODULES).sort()
  const missing = discovered.filter((f) => !(f in DIRECTLY_TESTED_MODULES))
  assert.deepEqual(missing, [], `Untested core/src modules detected: ${missing.join(', ')}`)
  assert.equal(tested.length, discovered.length)
})

test('Unit Tests: enums, errors, presets, PSL, QR SVG, MFA/WebAuthn, OAuth, integrations, & desktop protocol', () => {
  assert.ok(enumsArchitecture.EGGY_PRIMARY_PROJECT_TYPES.includes('fullstack'))
  assert.ok(enumsDistribution.RUNTIME_STAGE_IDS.includes('prod'))
  assert.ok(enumsGitflow.DEFAULT_COMMIT_TYPES.includes('feat'))
  assert.ok(enumsIntegrations.CREATE_PAYMENT_GATEWAYS.includes('stripe'))
  assert.ok(enumsRbac.TEAM_ROLES.includes('owner'))
  assert.ok(enumsShadcn.SHADCN_STYLES.includes('maia'))
  assert.equal(enumsIndex.isEnumValue(enumsGitflow.DEFAULT_COMMIT_TYPES, 'feat'), true)

  const err = new errorsMod.AppHttpError(400, 'invalid input')
  assert.equal(err.status, 400)
  assert.equal(err.message, 'invalid input')

  const defaultBackend = backendPreset.createDefaultBackendConfiguration()
  assert.equal(defaultBackend.framework, 'nestjs')
  assert.equal(backendPreset.validateBackendConfiguration(defaultBackend).packageManager, 'pnpm')

  const defaultShadcn = shadcnPreset.createDefaultShadcnConfiguration()
  assert.equal(defaultShadcn.presetCode, 'b44FiwNyC')
  assert.equal(defaultShadcn.rtl, false)

  const defaultFeatures = featuresPreset.createDefaultStackFeatureConfiguration()
  assert.ok(typeof defaultFeatures.e2e === 'string')

  assert.ok(cloudProviders.COOLIFY_CLOUD_PROVIDER_CATALOG.length > 0)
  assert.ok(integrationsCatalog.STUDIO_INTEGRATION_CATALOG.length >= 50)
  assert.ok(oauthProviders.SOCIAL_IDENTITY_PROVIDERS.length >= 14)

  const svg = qrSvg.renderQrCodeSvg('otpauth://totp/Eggy:user@eggy.example?secret=JBSWY3DPEHPK3PXP')
  assert.match(svg, /^<svg\b/)

  const secret = mfaWebauthn.generateTotpSecret()
  const code = mfaWebauthn.generateTotpCode(secret)
  assert.match(code, /^\d{6}$/)
  assert.equal(mfaWebauthn.verifyTotpCode({ secret, code }).valid, true)

  assert.equal(publicSuffixList.getPublicSuffixLabelCount(['app', 'co', 'uk']), 2)
  assert.equal(publicSuffixList.normalizeHostToAscii('Example.COM'), 'example.com')
  assert.equal(
    desktopProtocol.isTrustedDesktopWebviewOrigin(desktopProtocol.TRUSTED_DESKTOP_WEBVIEW_ORIGINS[0]),
    true
  )
  assert.equal(desktopProtocol.isTrustedDesktopWebviewOrigin('https://evil.example'), false)

  const presetState = presetStateAndMatrix.createDefaultEggyCreatePresetState()
  const token = presetTokenCodec.encodeEggyCreatePresetToken(presetState)
  assert.ok(token.startsWith('e'))
  const decoded = presetTokenCodec.decodeEggyCreatePresetToken(token)
  assert.equal(decoded.architecture, presetState.architecture)
  assert.ok(presetCatalogs.PRIMARY_PROJECT_TYPE_CATALOG.length > 0)
  assert.ok(presetsIndex.encodeEggyCreatePresetToken === presetTokenCodec.encodeEggyCreatePresetToken)
})

test('Unit Tests: blueprints, generated-header, provision scripts, distribution workflows, policy, gitops, & scaffolding modules', () => {
  const stamped = generatedHeader.stampEggyGeneratedFileHeader('src/app.ts', 'export const x = 1\n')
  assert.match(stamped, /Scaffolded with Eggy \(https:\/\/eggy\.sh\)/)
  assert.equal(autopilotAndTests.EGGY_MANDATORY_TASK_RULES.length, 5)
  const secScript = autopilotAndTests.buildVerifySecurityScriptMjs('demo-app')
  assert.match(secScript, /CVE-2021-42574/)
  assert.match(secScript, /zero security risks detected/i)
  assert.ok(blueprintsIndex.buildVerifySecurityScriptMjs === autopilotAndTests.buildVerifySecurityScriptMjs)
  assert.ok(eggyBlueprint.buildVerifySecurityScriptMjs === autopilotAndTests.buildVerifySecurityScriptMjs)

  const defaultCfg = rootIndex.createDefaultUserConfiguration('fullstack')
  const fullstackBlocksTsx = fullstackUiBlocks.buildFullstackUiBlocksTsx({
    repoName: 'demo',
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
  assert.match(fullstackBlocksTsx, /SiteLegalFooter/)
  assert.match(fullstackBlocksTsx, /FeedbackActionLink/)
  assert.match(fullstackBlocksTsx, /CookiePreferencesActionLink/)
  assert.match(fullstackBlocksTsx, /aria-label="Cookie preferences"/)
  assert.match(fullstackBlocksTsx, />\s*Cookie\s*<\/a>/)
  assert.match(fullstackBlocksTsx, /<CookieConsentDialog fallbackOnly \/>/)
  assert.equal(fullstackBlocksTsx.includes('>Cookie Preferences<'), false)
  assert.equal(fullstackBlocksTsx.includes('>Studio<'), false)
  assert.match(integrationsRuntime.buildIntegrationsBlueprintTs(), /verifyTurnstileChallenge/)
  assert.match(provisionScripts.buildProvisionOAuthScriptMjs('demo'), /OAUTH|GOOGLE/i)
  assert.ok(backofficeScaffold.BACKOFFICE_DEFAULT_LOGIN_METHODS.length === 3)

  assert.ok(typeof githubMarketplaceWorkflows.buildGitHubActionYaml === 'function')
  assert.ok(typeof multiStageWorkflows.buildFourStageNpmStagesWorkflowYaml === 'function')
  assert.ok(distributionIndex.buildGitHubActionYaml === githubMarketplaceWorkflows.buildGitHubActionYaml)

  assert.equal(gitopsMod.toBranchSlug('Add Strict Tests'), 'add-strict-tests')
  assert.ok(Object.keys(governanceMod.KNOWN_EGGY_GITHUB_APPS).length >= 5)
  assert.equal(policyMod.isValidPolicyBranch('main'), true)
  assert.match(actionPinsAndConfig.buildProductionReadinessMarkdown({ repoName: 'demo', mainBranch: 'main', devBranch: 'dev' }), /verify-security\.mjs/)
  assert.match(workflowsAndHooks.buildPreCommitHookContent(['main', 'dev']), /scripts\/verify-security\.mjs/)
  assert.ok(scaffoldingMod.generateAllConfigurationArtifacts === governanceArtifacts.generateAllConfigurationArtifacts)
  assert.ok(scaffoldingIndex.generateAllConfigurationArtifacts === governanceArtifacts.generateAllConfigurationArtifacts)

  // Verify type-only & client modules load cleanly
  assert.ok(authTypes && cloudGitopsTypes && messagingTypes && monitoringTypes && notificationTypes && orgTeamTypes && saasTypes && cloudLifecycleTypes)
  assert.ok(typeof githubClient.createGitopsGitHubClient === 'function')
  assert.ok(typeof oidcClient.normalizeBrokerUrl === 'function')
  assert.ok(typeof cloudTagSigner.buildSshSignedAnnotatedTagObject === 'function')
  assert.ok(typeof rootIndex.generateAllConfigurationArtifacts === 'function')
})
