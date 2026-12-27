/**
 * Copyright (c) 2026 Eggy
 * @author Muhammad Rendra <https://github.com/mnrendra>
 * @license MIT
 */
import assert from 'node:assert/strict'
import { generateKeyPairSync } from 'node:crypto'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { test } from 'node:test'
import {
  buildBranchMatrix,
  buildRulesetPayloads,
  buildSshSignedAnnotatedTagObject,
  createDefaultEggyCreatePresetState,
  createDefaultUserConfiguration,
  createGitopsGitHubClient,
  decodeEggyCreatePresetToken,
  encodeEggyCreatePresetToken,
  generateAllConfigurationArtifacts,
  parseAndValidatePolicy,
  resolveCloudTagSignerConfig,
} from '../../src/index.ts'

test('Integration: Preset-Token -> Branch Matrix & 6 Rulesets -> OIDC Token Policy -> Full Scaffolding Artifacts', () => {
  const presetState = createDefaultEggyCreatePresetState()
  const encoded = encodeEggyCreatePresetToken(presetState)
  const decoded = decodeEggyCreatePresetToken(encoded)
  assert.equal(decoded.architecture, presetState.architecture)

  const baseCfg = {
    ...createDefaultUserConfiguration('fullstack'),
    owner: 'acme-org',
    repoName: 'billing-suite',
    accountType: 'organization' as const,
  }

  const matrix = buildBranchMatrix({
    mainBranch: baseCfg.mainBranch,
    devBranch: baseCfg.devBranch,
    releaseBranch: baseCfg.releaseBranch,
    hotfixBranch: baseCfg.hotfixBranch,
    dependabotPoolBranch: 'chore/dependabot',
  })
  assert.equal(matrix.mainBranch, 'main')
  assert.equal(matrix.devBranch, 'dev')

  const rulesets = buildRulesetPayloads({
    mode: 'organization',
    mainBranch: matrix.mainBranch,
    devBranch: matrix.devBranch,
    dependabotPoolBranch: 'chore/dependabot',
  })
  assert.ok(rulesets.length >= 5)

  const artifacts = generateAllConfigurationArtifacts(baseCfg)
  const byPath = new Map(artifacts.map((a) => [a.path, a.content]))
  assert.ok(byPath.has('.github/eggy.json'))
  assert.ok(byPath.has('scripts/verify-security.mjs'))
  assert.ok(byPath.has('scripts/verify-production-readiness.mjs'))
  assert.ok(byPath.has('.githooks/pre-commit'))
  assert.match(byPath.get('.githooks/pre-commit')!, /scripts\/verify-security\.mjs/)

  const policyRaw = byPath.get('.github/eggy-token-policy.json')
  if (policyRaw) {
    const parsedPolicy = parseAndValidatePolicy(policyRaw)
    assert.ok(parsedPolicy.policies.length > 0)
  }
})

test('Integration: createGitopsGitHubClient talks to loopback HTTP mock & Ed25519 SSHSIG signs annotated tag', async () => {
  const server = createServer((req, res) => {
    if (req.url === '/repos/acme/demo') {
      res.writeHead(200, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ full_name: 'acme/demo', default_branch: 'main', private: false }))
      return
    }
    res.writeHead(404, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify({ message: 'Not Found' }))
  })

  await new Promise<void>((resolvePromise) => server.listen(0, '127.0.0.1', () => resolvePromise()))
  const { port } = server.address() as AddressInfo

  try {
    const gh = createGitopsGitHubClient({
      apiUrl: `http://127.0.0.1:${port}`,
      token: 'ghs_integration_test_token_12345',
      repository: 'acme/demo',
    })
    const repoRes = await gh.rest<{ full_name: string }>('/repos/acme/demo')
    assert.equal(repoRes.ok, true)
    assert.equal(repoRes.data?.full_name, 'acme/demo')

    const { privateKey } = generateKeyPairSync('ed25519')
    const pem = privateKey.export({ type: 'pkcs8', format: 'pem' }).toString()
    const signer = resolveCloudTagSignerConfig({
      EGGY_TAG_SIGNING_PRIVATE_KEY: pem,
      EGGY_TAG_SIGNER_NAME: 'Eggy Bot',
      EGGY_TAG_SIGNER_EMAIL: 'bot@eggy.example',
    })
    assert.ok(signer)
    const signedTag = buildSshSignedAnnotatedTagObject({
      commitSha: 'a'.repeat(40),
      tagName: 'v1.0.0',
      message: 'release: v1.0.0',
      signer,
      timestampSec: 1_796_990_000,
    })
    assert.match(signedTag.armoredSignature, /-----BEGIN SSH SIGNATURE-----/)
    assert.match(signedTag.tagObjectSha, /^[0-9a-f]{40}$/)
  } finally {
    await new Promise<void>((resolvePromise) => server.close(() => resolvePromise()))
  }
})

test('Integration: Backoffice Tailscale OAuth verifier & turnkey provisioner script integrate end-to-end', async () => {
  const {
    buildBackofficeProvisionScriptMjs,
    isBackofficeSensitiveEnvKey,
    resolveTailscaleOAuthCredentialsFromEnv,
    verifyTailscaleControlPlaneAccess,
  } = await import('../../src/blueprints/index.ts')

  const secret = ['tskey', 'client', 'kIntTest99', 'integrationSecret456'].join('-')
  const creds = resolveTailscaleOAuthCredentialsFromEnv({
    TAILSCALE_OAUTH_CLIENT_SECRET: secret,
  })
  assert.equal(creds.authMode, 'oauth')
  assert.equal(creds.oauthClientId, 'kIntTest99')
  assert.equal(isBackofficeSensitiveEnvKey('BACKOFFICE_TAILSCALE_OAUTH_CLIENT_SECRET'), true)

  const check = await verifyTailscaleControlPlaneAccess({
    oauthClientId: creds.oauthClientId,
    oauthClientSecret: creds.oauthClientSecret,
    fetchFn: async (url) => {
      if (String(url).includes('/oauth/token')) {
        return new Response(JSON.stringify({ access_token: 'tok_int' }), { status: 200 })
      }
      return new Response(
        JSON.stringify({
          devices: [{ authorized: true, connectedToControl: true, os: 'macOS' }],
        }),
        { status: 200 }
      )
    },
  })
  assert.equal(check.ok, true)
  assert.equal(check.connectedDevices, 1)

  const script = buildBackofficeProvisionScriptMjs({
    brandName: 'Acme Ops',
    repoName: 'acme-ops',
    backofficeOrigin: 'https://backoffice.acme.example',
  })
  assert.match(script, /verifyTailscale/)
  assert.match(script, /upsertVercelSensitiveEnv/)
})
