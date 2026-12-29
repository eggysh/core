/**
 * Copyright (c) 2026 Eggy
 * @author Muhammad Rendra <https://github.com/mnrendra>
 * @license MIT
 */
import assert from 'node:assert/strict'
import test from 'node:test'

import {
  assertDistinctProdAndPreviewUpstashUrls,
  assertNoClientExposedSecret,
  buildEggyCodeReviewZeroPingPongMarkdown,
  isPublicClientEnvKey,
  upsertVercelEnvVarPrivate,
  validateSafeVercelApiBase,
} from '../../src/blueprints/index.ts'
import { buildFourStageGitHubMarketplaceReleaseWorkflowYaml } from '../../src/distribution/github-marketplace-workflows.ts'
import { matchPolicy, parseAndValidatePolicy } from '../../src/policy.ts'
import {
  buildEggyJsonContent,
  buildTokenPolicyJsonContent,
  createDefaultUserConfiguration,
  generateAllConfigurationArtifacts,
} from '../../src/scaffolding.ts'

test('release.yml token policies authorize both push and workflow_dispatch events', () => {
  const cfg = createDefaultUserConfiguration('npm-library')
  const externalPolicy = parseAndValidatePolicy(buildTokenPolicyJsonContent(cfg))
  const inlinePolicy = parseAndValidatePolicy(
    buildEggyJsonContent({ ...cfg, inlinePoliciesInEggyJson: true })
  )

  for (const policy of [externalPolicy, inlinePolicy]) {
    const matchedDispatch = matchPolicy(
      {
        owner: 'eggysh',
        repo: 'my-awesome-repo',
        repository: 'eggysh/my-awesome-repo',
        repositoryId: '101',
        ownerId: '202',
        actor: 'mnrendra',
        runId: '404',
        jti: 'jti-dispatch-01',
        eventName: 'workflow_dispatch',
        ref: 'refs/heads/main',
        sha: 'a'.repeat(40),
        expiresAt: Math.floor(Date.now() / 1000) + 300,
        jobWorkflowRef: 'eggysh/my-awesome-repo/.github/workflows/release.yml@refs/heads/main',
        workflowRef: 'eggysh/my-awesome-repo/.github/workflows/release.yml@refs/heads/main',
      },
      policy
    )
    assert.equal(matchedDispatch.workflow, 'release.yml')
    assert.deepEqual(matchedDispatch.events, ['push', 'workflow_dispatch'])
  }
})

test('scaffolding emits eggy/CODE_REVIEW_ZERO_PING_PONG.md and escapes Marketplace summary backticks', () => {
  const cfg = createDefaultUserConfiguration('fullstack')
  const files = generateAllConfigurationArtifacts(cfg)
  const zeroPingPong = files.find((f) => f.path === 'eggy/CODE_REVIEW_ZERO_PING_PONG.md')
  assert.ok(zeroPingPong, 'expected eggy/CODE_REVIEW_ZERO_PING_PONG.md to be scaffolded')
  assert.match(zeroPingPong.content, /Hard 2-Round Circuit Breaker/)
  assert.match(
    buildEggyCodeReviewZeroPingPongMarkdown({
      repoName: 'demo-app',
      mainBranch: 'main',
      devBranch: 'dev',
    }),
    /Authority\(HEAD\) <= Authority\(merge-base\)/
  )

  const agentsMd = files.find((f) => f.path === 'AGENTS.md')?.content ?? ''
  assert.ok(agentsMd.includes('@eggy/CODE_REVIEW_ZERO_PING_PONG.md'))

  const mpYaml = buildFourStageGitHubMarketplaceReleaseWorkflowYaml({
    hasGitHubApp: false,
    hasGitHubAction: true,
    owner: 'eggysh',
    repoName: 'demo-action',
    mainBranch: 'main',
    devBranch: 'dev',
    marketplaceConfig: {
      primaryCategory: 'continuous-integration',
      secondaryCategory: 'code-quality',
      actionBrandingIcon: 'shield',
      actionBrandingColor: 'blue',
      appPermissionPreset: 'gitops-release',
      appWebhookEvents: 'push,pull_request',
      syncFloatingMajorMinorTags: true,
      slsaProvenance: true,
      cosignOidcSign: true,
      publishSignedGitHubPackage: true,
    },
  })
  assert.ok(
    mpYaml.includes('echo "## GitHub Marketplace Release (\\`${TAG_NAME}\\`'),
    'expected backticks inside double-quoted bash summary lines to be escaped'
  )
})

test('secret-env-policy blocks numbered/DB client secrets, enforces api.vercel.com origin, and rejects prod/preview Upstash collisions', async () => {
  for (const badKey of [
    'NEXT_PUBLIC_PASSWORD2',
    'NEXT_PUBLIC_DATABASE_URL',
    'NEXT_PUBLIC_DIRECT_URL',
    'NEXT_PUBLIC_REDIS_URL',
    'VITE_API_KEY2',
    'EXPO_PUBLIC_TOKEN_V2',
  ]) {
    assert.equal(isPublicClientEnvKey(badKey), false, `expected ${badKey} not to be public`)
    assert.throws(() => assertNoClientExposedSecret(badKey, 'plain-looking-value'))
  }

  for (const allowedKey of [
    'NEXT_PUBLIC_APP_URL',
    'NEXT_PUBLIC_POSTHOG_KEY',
    'NEXT_PUBLIC_SENTRY_DSN',
    'NEXT_PUBLIC_TURNSTILE_SITE_KEY',
    'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY',
  ]) {
    assert.equal(isPublicClientEnvKey(allowedKey), true, `expected ${allowedKey} to remain public`)
  }

  assert.equal(validateSafeVercelApiBase('https://api.vercel.com/'), 'https://api.vercel.com')
  assert.equal(validateSafeVercelApiBase('http://127.0.0.1:4100/'), 'http://127.0.0.1:4100')
  assert.throws(
    () => validateSafeVercelApiBase('https://attacker.example.com'),
    /Refusing untrusted Vercel API base URL/
  )
  assert.throws(
    () => validateSafeVercelApiBase('https://user:pass@api.vercel.com'),
    /embedded credentials/
  )

  assert.throws(
    () =>
      assertDistinctProdAndPreviewUpstashUrls(
        'https://prod-db.upstash.io/',
        'https://PROD-DB.upstash.io'
      ),
    /Refusing shared Upstash Redis endpoint/
  )
  assert.doesNotThrow(() =>
    assertDistinctProdAndPreviewUpstashUrls(
      'https://prod-db.upstash.io',
      'https://preview-db.upstash.io'
    )
  )

  let postCalls = 0
  let patchCalls = 0
  let deleteCalls = 0
  const conflictRes = await upsertVercelEnvVarPrivate({
    apiBase: 'http://127.0.0.1:4321',
    token: 'test-token',
    projectRef: 'prj_demo',
    key: 'WEBHOOK_SIGNING_SECRET',
    value: 'test-secret-val',
    targets: ['production'],
    fetchFn: (async (input, init) => {
      const url = String(input)
      const method = (init?.method ?? 'GET').toUpperCase()
      if (method === 'POST' && url.includes('/v10/projects/')) {
        postCalls += 1
        return new Response(
          JSON.stringify({
            created: [],
            failed: [{ error: { code: 'ENV_CONFLICT', message: 'Conflict' } }],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      }
      if (method === 'GET' && url.includes('/v9/projects/')) {
        return new Response(
          JSON.stringify({
            envs: [{ id: 'env_old', key: 'WEBHOOK_SIGNING_SECRET', type: 'plain', target: ['production'] }],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      }
      if (method === 'PATCH' && url.includes('/v9/projects/prj_demo/env/env_old')) {
        patchCalls += 1
        return new Response('{}', { status: 200 })
      }
      if (method === 'DELETE') {
        deleteCalls += 1
        return new Response('{}', { status: 200 })
      }
      return new Response('{}', { status: 500 })
    }) as typeof fetch,
  })
  assert.equal(conflictRes.ok, true)
  assert.equal(postCalls, 1)
  assert.equal(patchCalls, 1)
  assert.equal(deleteCalls, 0)

  // When in-place PATCH fails (e.g. 503), existing entry is preserved (0 DELETEs) and conflict status 409 is returned
  let failedPatchDeletes = 0
  const failedPatchRes = await upsertVercelEnvVarPrivate({
    apiBase: 'http://127.0.0.1:4321',
    token: 'test-token',
    projectRef: 'prj_demo',
    key: 'WEBHOOK_SIGNING_SECRET',
    value: 'test-secret-val',
    targets: ['production'],
    fetchFn: (async (_input, init) => {
      const method = (init?.method ?? 'GET').toUpperCase()
      if (method === 'POST') {
        return new Response(
          JSON.stringify({
            created: [],
            failed: [{ error: { code: 'ENV_CONFLICT', message: 'Conflict' } }],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      }
      if (method === 'GET') {
        return new Response(
          JSON.stringify({
            envs: [{ id: 'env_old', key: 'WEBHOOK_SIGNING_SECRET', type: 'plain', target: ['production'] }],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      }
      if (method === 'DELETE') {
        failedPatchDeletes += 1
      }
      return new Response('{}', { status: 503 })
    }) as typeof fetch,
  })
  assert.equal(failedPatchRes.ok, false)
  assert.equal(failedPatchRes.status, 409)
  assert.equal(failedPatchDeletes, 0)
})
