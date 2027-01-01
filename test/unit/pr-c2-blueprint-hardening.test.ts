/**
 * Copyright (c) 2026 Eggy
 * @author Muhammad Rendra <https://github.com/mnrendra>
 * @license MIT
 */
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import test from 'node:test'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { buildFullstackAppBlueprintMarkdown } from '../../src/blueprints/autopilot-and-tests.ts'
import {
  buildBackofficeBlueprintMarkdown,
  isBackofficeSensitiveEnvKey,
} from '../../src/blueprints/backoffice-scaffold.ts'
import { buildFullstackUiBlocksTsx } from '../../src/blueprints/fullstack-ui-blocks.ts'
import { buildIntegrationsBlueprintTs } from '../../src/blueprints/integrations-runtime.ts'
import { buildGitHubAppProvisionScriptMjs } from '../../src/distribution/github-marketplace-workflows.ts'
import { maskIntegrationFieldValue } from '../../src/integrations-catalog.ts'
import { createDefaultUserConfiguration } from '../../src/scaffolding.ts'
import { buildDesignSystemMarkdown, createDefaultShadcnConfiguration } from '../../src/shadcn-preset.ts'

function resolveCoreRoot(): string {
  let cur = dirname(fileURLToPath(import.meta.url))
  for (let i = 0; i < 6; i += 1) {
    try {
      const pkg = JSON.parse(readFileSync(join(cur, 'package.json'), 'utf8')) as { name?: string }
      if (pkg.name === '@eggysh/core') return cur
    } catch {
      // keep walking up
    }
    cur = resolve(cur, '..')
  }
  return process.cwd()
}

const CORE_ROOT = resolveCoreRoot()

type IntegrationsBlueprintModule = {
  isPrivateOrLoopbackWebhookHost: (hostname: string) => boolean
  validateSafeOutboundHttpsUrl: (rawUrl: string, options?: { allowCredentials?: boolean }) => URL | null
  captureSentryException: (
    err: unknown,
    context?: { route?: string; traceparent?: string | null; env?: NodeJS.ProcessEnv }
  ) => Promise<boolean>
  trackPostHogZeroPiiEvent: (
    distinctId: string,
    event: string,
    properties?: Record<string, string | number | boolean>,
    env?: NodeJS.ProcessEnv
  ) => Promise<boolean>
  checkUpstashSlidingWindowRateLimit: (params: {
    key: string
    limit: number
    windowSeconds: number
    env?: NodeJS.ProcessEnv
  }) => Promise<{ allowed: boolean; remaining: number }>
  reportNestJsObserveDiagnosticSpan: (params: {
    route: string
    method: string
    statusCode: number
    durationMs: number
    env?: NodeJS.ProcessEnv
  }) => Promise<boolean>
  sendSlackNotification: (text: string, env?: NodeJS.ProcessEnv) => Promise<boolean>
  sendDiscordNotification: (content: string, env?: NodeJS.ProcessEnv) => Promise<boolean>
  autoProvisionSocialOAuthProviderLive: (params: {
    provider: 'github' | 'google' | 'microsoft'
    clientId: string
    clientSecret?: string
    microsoftTenantId?: string
    fetchImpl?: typeof fetch
  }) => Promise<{ ok: boolean; message: string }>
  buildDefaultOAuthAuthorizeUrl: (params: {
    provider: 'google' | 'apple' | 'microsoft' | 'github'
    clientId: string
    redirectUri: string
    state: string
    codeChallenge: string
    microsoftTenantId?: string
  }) => string
}

test('PR-C2: emitted integrations blueprint blocks canonical IPv6/IPv4 SSRF bypasses and enforces safe outbound HTTPS across all telemetry/webhook fetchers', async () => {
  const tmpDir = mkdtempSync(join(tmpdir(), 'eggy-pr-c2-int-'))
  const origFetch = globalThis.fetch
  try {
    const bpPath = join(tmpDir, 'integrations-runtime.mts')
    writeFileSync(bpPath, buildIntegrationsBlueprintTs(), 'utf8')
    const mod = (await import(pathToFileURL(bpPath).href)) as IntegrationsBlueprintModule

    // 1. Canonical IPv6 & IPv4 SSRF bypass vectors
    const blockedHosts = [
      '',
      'fe80::1%eth0',
      'bad host',
      '0:0:0:0:0:0:0:1',
      '0:0:0:0:0:0:0:0',
      '0:0:0:0:0:ffff:7f00:1',
      '0:0:0:0:0:ffff:127.0.0.1',
      '::ffff:127.0.0.1',
      '::ffff:10.0.0.1',
      '::ffff:0:127.0.0.1',
      '::127.0.0.1',
      'fe80::1',
      'fe90::1',
      'febf::1',
      'fc00::1',
      'fd12:3456::1',
      'fec0::1',
      'ff02::1',
      '64:ff9b::127.0.0.1',
      '64:ff9b:1::1',
      '100::1',
      '2002:7f00:1::1',
      '2001::1',
      '2001:db8::1',
      '192.88.99.1',
      '198.51.100.10',
      '203.0.113.5',
      '0177.0.0.1',
      '2130706433',
      '127.1',
      'metadata.google.internal',
    ]
    for (const host of blockedHosts) {
      assert.equal(
        mod.isPrivateOrLoopbackWebhookHost(host),
        true,
        `Expected private/reserved host to be blocked: ${host}`
      )
    }

    const publicHosts = [
      'api.slack.com',
      '93.184.216.34',
      '2606:2800:220:1:248:1893:25c8:1946',
      '::ffff:93.184.216.34',
    ]
    for (const host of publicHosts) {
      assert.equal(
        mod.isPrivateOrLoopbackWebhookHost(host),
        false,
        `Expected public host to be allowed: ${host}`
      )
    }

    // 2. validateSafeOutboundHttpsUrl rules
    assert.equal(mod.validateSafeOutboundHttpsUrl(''), null)
    assert.equal(mod.validateSafeOutboundHttpsUrl('not-a-url'), null)
    assert.equal(mod.validateSafeOutboundHttpsUrl('http://api.example.com/v1'), null)
    assert.equal(mod.validateSafeOutboundHttpsUrl('https://user:pass@api.example.com/v1'), null)
    assert.equal(mod.validateSafeOutboundHttpsUrl('https://[0:0:0:0:0:ffff:7f00:1]/hook'), null)
    assert.ok(mod.validateSafeOutboundHttpsUrl('https://user@o1.ingest.sentry.io/123', { allowCredentials: true }))
    assert.ok(mod.validateSafeOutboundHttpsUrl('https://hooks.slack.com/services/T/B/X'))

    // 3. Enforce SSRF block across all 6 outbound env-configured fetchers (0 network calls on unsafe URLs)
    let fetchCalls = 0
    globalThis.fetch = (async () => {
      fetchCalls += 1
      return new Response(JSON.stringify([{ result: 1 }]), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })
    }) as typeof fetch

    assert.equal(
      await mod.captureSentryException(new Error('boom'), {
        env: { SENTRY_DSN: 'https://pub@[0:0:0:0:0:ffff:7f00:1]/42' },
      }),
      false
    )
    assert.equal(
      await mod.captureSentryException(new Error('boom'), {
        env: { SENTRY_DSN: 'https://pub@o1.ingest.sentry.io/bad%20id' },
      }),
      false
    )
    assert.equal(
      await mod.captureSentryException(new Error('boom'), {
        env: { SENTRY_DSN: 'https://pub,sentry_client=evil@o1.ingest.sentry.io/42' },
      }),
      false
    )
    assert.equal(
      await mod.trackPostHogZeroPiiEvent('u1', 'signup', {}, {
        POSTHOG_PROJECT_API_KEY: 'phc_test',
        POSTHOG_HOST: 'https://[fe90::1]',
      }),
      false
    )
    const upstashFallback = await mod.checkUpstashSlidingWindowRateLimit({
      key: 'k1',
      limit: 5,
      windowSeconds: 60,
      env: {
        UPSTASH_REDIS_REST_URL: 'https://[2002:7f00:1::1]',
        UPSTASH_REDIS_REST_TOKEN: 'up_tok',
      },
    })
    assert.equal(upstashFallback.allowed, true)
    assert.equal(
      await mod.reportNestJsObserveDiagnosticSpan({
        route: '/health',
        method: 'GET',
        statusCode: 200,
        durationMs: 12,
        env: {
          NESTJS_OBSERVE_ENABLED: 'true',
          OTEL_EXPORTER_OTLP_ENDPOINT: 'http://127.0.0.1:4318/v1/traces',
        },
      }),
      false
    )
    assert.equal(
      await mod.sendSlackNotification('hi', { SLACK_WEBHOOK_URL: 'https://169.254.169.254/latest/meta-data/' }),
      false
    )
    assert.equal(
      await mod.sendDiscordNotification('hi', { DISCORD_WEBHOOK_URL: 'https://[::ffff:10.0.0.1]/webhook' }),
      false
    )
    assert.equal(fetchCalls, 0, 'Unsafe outbound URLs must never invoke fetch()')

    // Positive checks on public HTTPS endpoints
    assert.equal(
      await mod.captureSentryException(new Error('ok'), {
        env: { SENTRY_DSN: 'https://pub@o1.ingest.sentry.io/42' },
      }),
      true
    )
    assert.equal(
      await mod.trackPostHogZeroPiiEvent('u1', 'signup', {}, {
        POSTHOG_PROJECT_API_KEY: 'phc_test',
        POSTHOG_HOST: 'https://us.i.posthog.com',
      }),
      true
    )
    const upstashLive = await mod.checkUpstashSlidingWindowRateLimit({
      key: 'k2',
      limit: 5,
      windowSeconds: 60,
      env: {
        UPSTASH_REDIS_REST_URL: 'https://safe.upstash.io',
        UPSTASH_REDIS_REST_TOKEN: 'up_tok',
      },
    })
    assert.equal(upstashLive.allowed, true)
    assert.equal(
      await mod.reportNestJsObserveDiagnosticSpan({
        route: '/health',
        method: 'GET',
        statusCode: 200,
        durationMs: 12,
        env: {
          NESTJS_OBSERVE_ENABLED: 'true',
          OTEL_EXPORTER_OTLP_ENDPOINT: 'https://otel.example.com/v1/traces',
        },
      }),
      true
    )
    assert.equal(
      await mod.sendSlackNotification('ok', { SLACK_WEBHOOK_URL: 'https://hooks.slack.com/services/T/B/X' }),
      true
    )
    assert.equal(
      await mod.sendDiscordNotification('ok', { DISCORD_WEBHOOK_URL: 'https://discord.com/api/webhooks/1/tok' }),
      true
    )
    assert.equal(fetchCalls, 6)

    // 4. autoProvisionSocialOAuthProviderLive fails closed on network error, 5xx/403/404/429, and bad microsoftTenantId
    const netFail = await mod.autoProvisionSocialOAuthProviderLive({
      provider: 'github',
      clientId: 'cid',
      clientSecret: 'csec',
      fetchImpl: async () => {
        throw new Error('ECONNREFUSED')
      },
    })
    assert.equal(netFail.ok, false)

    for (const status of [500, 503, 403, 404, 429]) {
      const statusFail = await mod.autoProvisionSocialOAuthProviderLive({
        provider: 'google',
        clientId: 'cid',
        clientSecret: 'csec',
        fetchImpl: async () => new Response('{}', { status }),
      })
      assert.equal(statusFail.ok, false, `Expected HTTP ${status} to fail closed`)
    }

    for (const badTenant of ['../evil', 'tenant?x=1', '..', '.']) {
      const tenantFail = await mod.autoProvisionSocialOAuthProviderLive({
        provider: 'microsoft',
        clientId: 'cid',
        clientSecret: 'csec',
        microsoftTenantId: badTenant,
        fetchImpl: async () => {
          throw new Error('must not fetch for invalid tenant')
        },
      })
      assert.equal(tenantFail.ok, false, `Expected bad tenant ${badTenant} to fail closed`)
      assert.throws(() =>
        mod.buildDefaultOAuthAuthorizeUrl({
          provider: 'microsoft',
          clientId: 'cid',
          redirectUri: 'https://app.example.com/callback',
          state: 'st',
          codeChallenge: 'cc',
          microsoftTenantId: badTenant,
        })
      )
    }

    const okProbe = await mod.autoProvisionSocialOAuthProviderLive({
      provider: 'microsoft',
      clientId: 'cid',
      clientSecret: 'csec',
      microsoftTenantId: 'organizations',
      fetchImpl: async () =>
        new Response(JSON.stringify({ error: 'invalid_grant' }), {
          status: 400,
          headers: { 'content-type': 'application/json' },
        }),
    })
    assert.equal(okProbe.ok, true)
    assert.match(
      mod.buildDefaultOAuthAuthorizeUrl({
        provider: 'microsoft',
        clientId: 'cid',
        redirectUri: 'https://app.example.com/callback',
        state: 'st',
        codeChallenge: 'cc',
        microsoftTenantId: 'organizations',
      }),
      /^https:\/\/login\.microsoftonline\.com\/organizations\/oauth2\/v2\.0\/authorize\?/
    )
  } finally {
    globalThis.fetch = origFetch
    rmSync(tmpDir, { recursive: true, force: true })
  }
})

test('PR-C2: fail-closed Backoffice env classifier, short-secret masking thresholds, safe openBrowser, and neutral customer blueprints', () => {
  // 1. Fail-closed isBackofficeSensitiveEnvKey
  assert.equal(isBackofficeSensitiveEnvKey(''), false)
  assert.equal(isBackofficeSensitiveEnvKey('NEXT_PUBLIC_API_SECRET'), true)
  assert.equal(isBackofficeSensitiveEnvKey('NEXT_PUBLIC_CLIENT_SECRET'), true)
  assert.equal(isBackofficeSensitiveEnvKey('CUSTOM_SERVER_SIGNING_SALT'), true)
  assert.equal(isBackofficeSensitiveEnvKey('BACKOFFICE_TAILSCALE_API_KEY'), true)
  assert.equal(isBackofficeSensitiveEnvKey('BACKOFFICE_TAILSCALE_TAILNET'), false)
  assert.equal(isBackofficeSensitiveEnvKey('NEXT_PUBLIC_BACKOFFICE_URL'), false)
  assert.equal(isBackofficeSensitiveEnvKey('NEXT_PUBLIC_APP_NAME'), false)

  // 2. Short-secret masking never leaks 89% of 9-char secrets
  assert.equal(maskIntegrationFieldValue('abcd', true), '••••••••')
  assert.equal(maskIntegrationFieldValue('123456789', true), '12••••••')
  assert.equal(maskIntegrationFieldValue('123456789012', true), '12••••••')
  assert.equal(maskIntegrationFieldValue('12345678901234', true), '123••••••••34')
  assert.equal(maskIntegrationFieldValue('abcdefghijklmnop', true), 'abcd••••••••mnop')

  // 3. openBrowser uses rundll32 on win32 (never cmd /c start) and rejects non-HTTP(S)/CRLF URLs
  const provisioner = buildGitHubAppProvisionScriptMjs({
    defaultOrg: 'acme',
    defaultRepoName: 'acme-app',
  })
  assert.doesNotMatch(provisioner, /spawn\('cmd',\s*\['\/c',\s*'start'/)
  assert.match(provisioner, /spawn\('rundll32',\s*\['url\.dll,FileProtocolHandler'/)
  const fnStart = provisioner.indexOf('function openBrowser(url)')
  const fnEnd = provisioner.indexOf('async function main()', fnStart)
  assert.ok(fnStart > 0 && fnEnd > fnStart)
  const spawned: Array<{ cmd: string; args: string[] }> = []
  const runOpenBrowser = new Function(
    'spawn',
    `${provisioner.slice(fnStart, fnEnd)}; return openBrowser;`
  )((cmd: string, args: string[]) => {
    spawned.push({ cmd, args })
    return { on: () => {}, unref: () => {} }
  }) as (url: string) => void
  runOpenBrowser('javascript:alert(1)')
  runOpenBrowser('file:///etc/passwd')
  runOpenBrowser('https://example.com\r\ncalc')
  assert.equal(spawned.length, 0)
  runOpenBrowser('https://github.com/settings/apps/new')
  assert.equal(spawned.length, 1)

  // 4. Customer-neutral blueprints omit hardcoded "AI Chat — Soon" placeholder cards
  const defaultCfg = createDefaultUserConfiguration('fullstack')
  const uiBlocks = buildFullstackUiBlocksTsx({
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
  assert.doesNotMatch(uiBlocks, /Badge variant="secondary">Soon<\/Badge>/)
  assert.doesNotMatch(uiBlocks, /Notifications & AI Chat/)
  assert.match(uiBlocks, /chatboxSlot/)

  const designMd = buildDesignSystemMarkdown(createDefaultShadcnConfiguration())
  assert.doesNotMatch(designMd, /mandatory even before the chatbox backend is ready/)

  const fullstackMd = buildFullstackAppBlueprintMarkdown({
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
  assert.doesNotMatch(fullstackMd, /AI Chatbox even when `Soon`/)

  const boMd = buildBackofficeBlueprintMarkdown({
    brandName: 'Acme',
    repoName: 'acme-web',
    defaultTheme: 'dark',
    presetCode: 'b44FiwNyC',
    backofficeOrigin: 'https://backoffice.acme.example',
  })
  assert.doesNotMatch(boMd, /\*\*AI Chat\*\* \(`Soon`\)/)
})

test('PR-C2: Backoffice templates enforce noImplicitAny, VPN + stream-bounded feedback/slice routes, Cache-Control: no-store, and Telegram token validation', async () => {
  const tsconfig = JSON.parse(
    readFileSync(join(CORE_ROOT, 'templates/backoffice/tsconfig.json'), 'utf8')
  ) as { compilerOptions?: { noImplicitAny?: boolean } }
  assert.equal(tsconfig.compilerOptions?.noImplicitAny, true)

  const feedbackRoute = readFileSync(
    join(CORE_ROOT, 'templates/backoffice/app/api/feedback/route.ts'),
    'utf8'
  )
  assert.match(feedbackRoute, /evaluateBackofficeVpnAccessAsync/)
  assert.match(feedbackRoute, /extractTrustedBackofficeClientIp/)
  assert.match(feedbackRoute, /readBoundedRequestText\(request,\s*MAX_FEEDBACK_BYTES\)/)
  assert.match(feedbackRoute, /typeof parsed !== 'object' \|\| Array\.isArray\(parsed\)/)
  assert.doesNotMatch(feedbackRoute, /x-forwarded-for'\)\?\.split/)

  const sliceRoute = readFileSync(
    join(CORE_ROOT, 'templates/backoffice/app/api/backoffice/[slice]/route.ts'),
    'utf8'
  )
  assert.match(sliceRoute, /'Cache-Control':\s*'no-store'/)
  assert.match(sliceRoute, /readBoundedRequestText\(request,\s*MAX_MUTATION_BYTES\)/)
  assert.match(sliceRoute, /typeof parsed !== 'object' \|\| Array\.isArray\(parsed\)/)
  assert.doesNotMatch(sliceRoute, /request\.json\(\)/)

  const sessionServer = readFileSync(
    join(CORE_ROOT, 'templates/backoffice/lib/backoffice-session-server.ts'),
    'utf8'
  )
  assert.match(sessionServer, /\/\^\\d\{5,16\}:\[A-Za-z0-9_-\]\{20,128\}\$\/\.test\(tgBotToken\)/)

  // Execute readBoundedRequestText behaviorally with streaming Request objects
  const fnIdx = sessionServer.indexOf('export async function readBoundedRequestText(')
  assert.ok(fnIdx > 0)
  const fnSrc = sessionServer.slice(fnIdx, sessionServer.indexOf('\nexport ', fnIdx + 1))
  const tmpDir = mkdtempSync(join(tmpdir(), 'eggy-pr-c2-bounded-'))
  try {
    const modPath = join(tmpDir, 'bounded.mts')
    writeFileSync(modPath, `${fnSrc}\n`, 'utf8')
    const { readBoundedRequestText } = (await import(pathToFileURL(modPath).href)) as {
      readBoundedRequestText: (request: Request, maxBytes: number) => Promise<string | null>
    }
    const okReq = new Request('https://backoffice.acme.example/api/feedback', {
      method: 'POST',
      body: JSON.stringify({ message: 'hello world' }),
    })
    assert.equal(await readBoundedRequestText(okReq, 1024), '{"message":"hello world"}')

    // Reject oversized stream without buffering full payload
    let chunksPulled = 0
    const hugeStream = new ReadableStream<Uint8Array>({
      pull(controller) {
        chunksPulled += 1
        controller.enqueue(new Uint8Array(8192).fill(65))
        if (chunksPulled >= 10) controller.close()
      },
    })
    const oversizedReq = new Request('https://backoffice.acme.example/api/feedback', {
      method: 'POST',
      body: hugeStream,
      duplex: 'half',
    } as RequestInit)
    assert.equal(await readBoundedRequestText(oversizedReq, 16_384), null)
    assert.ok(chunksPulled <= 4, `Stream should abort early once over limit (pulled ${chunksPulled})`)

    // Reject oversized, negative, or malformed Content-Length header immediately
    for (const badCl of ['999999', '-1', 'NaN']) {
      const fakeClReq = new Request('https://backoffice.acme.example/api/feedback', {
        method: 'POST',
        headers: { 'content-length': badCl },
        body: 'small',
      })
      assert.equal(await readBoundedRequestText(fakeClReq, 1024), null)
    }
  } finally {
    rmSync(tmpDir, { recursive: true, force: true })
  }
})
