/**
 * Copyright (c) 2026 Eggy
 * @author Muhammad Rendra <https://github.com/mnrendra>
 * @license MIT
 */
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'

import {
  buildBackofficeProvisionScriptMjs,
  buildRunnableBackofficeAppFiles,
} from '../../src/blueprints/backoffice-scaffold.ts'
import { createGitopsGitHubClient } from '../../src/github-client.ts'
import { createDefaultShadcnConfiguration } from '../../src/shadcn-preset.ts'

test('Backoffice blueprint wires $0 Telegram Bot API OTP, bounded Gmail MX LRU cache with timeout, and CGNAT test without x-vercel-ip-country', async () => {
  const files = new Map(
    buildRunnableBackofficeAppFiles({
      brandName: 'Acme Studio',
      repoName: 'acme-studio',
      description: 'Acme Studio Backoffice',
      prodOrigin: 'https://acme.example',
      shadcn: createDefaultShadcnConfiguration(),
      defaultTheme: 'dark',
      backofficeOrigin: 'https://backoffice.acme.example',
    })
  )

  const storeContent = files.get('apps/backoffice/lib/backoffice-session-server.ts') ?? ''
  assert.ok(storeContent, 'expected apps/backoffice/lib/backoffice-session-server.ts')
  assert.match(storeContent, /https:\/\/api\.telegram\.org\/bot\$\{tgBotToken\}\/sendMessage/)
  assert.match(storeContent, /export async function domainUsesGmailWithTimeout\(/)
  assert.match(storeContent, /GMAIL_MX_LRU_MAX = 256/)

  const securityTabContent = files.get('apps/backoffice/components/views/security-tab.tsx') ?? ''
  assert.match(securityTabContent, /id="staff-telegram-chat-id"/)
  assert.match(securityTabContent, /telegramChatId: telegramChatId\.trim\(\)/)

  const vpnTestContent = files.get('apps/backoffice/test/backoffice.test.mjs') ?? ''
  assert.ok(vpnTestContent, 'expected apps/backoffice/test/backoffice.test.mjs')
  assert.equal(vpnTestContent.includes('x-vercel-ip-country'), false)

  // Execute domainUsesGmailWithTimeout behavioral LRU + timeout semantics in isolated runtime
  const startIdx = storeContent.indexOf('const GMAIL_MX_LRU_MAX = 256')
  const endIdx = storeContent.indexOf('async function addressUsesGmail(')
  assert.ok(startIdx > 0 && endIdx > startIdx)
  const extractedTs = storeContent
    .slice(startIdx, endIdx)
    .replace(
      'export async function domainUsesGmailWithTimeout',
      'async function domainUsesGmailWithTimeout'
    )

  const tmpDir = mkdtempSync(join(tmpdir(), 'eggy-gmail-lru-'))
  try {
    const harnessPath = join(tmpDir, 'gmail-lru-check.mts')
    writeFileSync(
      harnessPath,
      `import assert from 'node:assert/strict'
const dnsResolveMx = async (_h: string) => [{ exchange: 'aspmx.l.google.com', priority: 1 }]
${extractedTs}
let calls = 0
const first = await domainUsesGmailWithTimeout('acme.example', async () => {
  calls += 1
  return [{ exchange: 'aspmx.l.google.com', priority: 1 }]
}, 200)
const second = await domainUsesGmailWithTimeout('ACME.EXAMPLE', async () => {
  calls += 1
  return []
}, 200)
assert.equal(first, true)
assert.equal(second, true)
assert.equal(calls, 1)

const timedOut = await domainUsesGmailWithTimeout('hang.example', () => new Promise(() => {}), 40)
assert.equal(timedOut, false)
console.log('GMAIL_LRU_OK')
`,
      'utf8'
    )
    const out = execFileSync(process.execPath, [harnessPath], { encoding: 'utf8' })
    assert.match(out, /GMAIL_LRU_OK/)
  } finally {
    rmSync(tmpDir, { recursive: true, force: true })
  }
})

test('provision-backoffice.mjs rejects shared prod/preview Upstash URLs before mutation and clears Upstash env in local-only mode', () => {
  const scriptContent = buildBackofficeProvisionScriptMjs({
    brandName: 'Acme Studio',
    repoName: 'acme-studio',
    backofficeOrigin: 'http://localhost:3005',
  })

  const tmpDir = mkdtempSync(join(tmpdir(), 'eggy-prov-guard-'))
  try {
    const scriptPath = join(tmpDir, 'provision-backoffice.mjs')
    writeFileSync(scriptPath, scriptContent, 'utf8')
    writeFileSync(
      join(tmpDir, '.env'),
      [
        'UPSTASH_REDIS_REST_URL=https://shared-prod.upstash.io/',
        'UPSTASH_REDIS_REST_TOKEN=tok_prod_example',
        'PREVIEW_UPSTASH_REDIS_REST_URL=https://SHARED-PROD.upstash.io',
      ].join('\n') + '\n',
      'utf8'
    )

    assert.throws(
      () =>
        execFileSync(process.execPath, [scriptPath, '--dry-run'], {
          cwd: tmpDir,
          encoding: 'utf8',
          stdio: ['ignore', 'pipe', 'pipe'],
        }),
      /Refusing shared Upstash Redis endpoint across Production and Preview/
    )

    // Distinct preview URL succeeds cleanly in --no-vercel mode even when UPSTASH_REDIS_REST_URL is in .env
    writeFileSync(
      join(tmpDir, '.env'),
      [
        'UPSTASH_REDIS_REST_URL=https://only-prod.upstash.io',
        'UPSTASH_REDIS_REST_TOKEN=tok_prod_example',
        'PREVIEW_UPSTASH_REDIS_REST_URL=https://isolated-preview.upstash.io',
      ].join('\n') + '\n',
      'utf8'
    )
    // Refuses local file-backed owner bootstrap when UPSTASH_REDIS_REST_URL/TOKEN remain configured in .env without --production
    assert.throws(
      () =>
        execFileSync(process.execPath, [scriptPath, '--no-vercel', '--json'], {
          cwd: tmpDir,
          encoding: 'utf8',
          stdio: ['ignore', 'pipe', 'pipe'],
        }),
      /pass --production \(or --vercel\) to bootstrap Upstash Redis/
    )

    // Distinct preview URL succeeds cleanly in --no-vercel --no-bootstrap-owner mode
    const okOut = execFileSync(
      process.execPath,
      [scriptPath, '--no-vercel', '--no-bootstrap-owner', '--json'],
      {
        cwd: tmpDir,
        encoding: 'utf8',
      }
    )
    const parsed = JSON.parse(okOut) as { ok: boolean }
    assert.equal(parsed.ok, true)

    // In --production mode, forwards resolved dotenv Upstash credentials even when process.env exports empty strings
    const scriptsDir = join(tmpDir, 'scripts')
    execFileSync('mkdir', ['-p', scriptsDir])
    const stubProvisionPath = join(scriptsDir, 'provision-backoffice.mjs')
    writeFileSync(stubProvisionPath, scriptContent, 'utf8')
    writeFileSync(
      join(scriptsDir, 'bootstrap-backoffice-owner.mjs'),
      `import assert from 'node:assert/strict'
assert.equal(process.env.UPSTASH_REDIS_REST_URL, 'https://only-prod.upstash.io')
assert.equal(process.env.UPSTASH_REDIS_REST_TOKEN, 'tok_prod_example')
console.log(JSON.stringify({ emailDelivered: false, passwordHashDigest: '' }))
`,
      'utf8'
    )
    const prodOut = execFileSync(
      process.execPath,
      [stubProvisionPath, '--production', '--no-vercel', '--json'],
      {
        cwd: tmpDir,
        env: {
          ...process.env,
          UPSTASH_REDIS_REST_URL: '',
          UPSTASH_REDIS_REST_TOKEN: '',
        },
        encoding: 'utf8',
      }
    )
    const prodParsed = JSON.parse(prodOut) as { ok: boolean; ownerBootstrapped: boolean }
    assert.equal(prodParsed.ok, true)
    assert.equal(prodParsed.ownerBootstrapped, true)
  } finally {
    rmSync(tmpDir, { recursive: true, force: true })
  }
})

test('createGitopsGitHubClient.syncFloatingTag preserves already-verified annotated floating tags without PATCH clobbering', async () => {
  const COMMIT_SHA = 'a'.repeat(40)
  const TAG_OBJ_SHA = 'b'.repeat(40)
  let patchCount = 0
  const server = createServer((req, res) => {
    res.setHeader('Content-Type', 'application/json')
    if (req.url === '/repos/eggysh/core/git/ref/tags/v0.7' && req.method === 'GET') {
      res.writeHead(200)
      res.end(JSON.stringify({ object: { type: 'tag', sha: TAG_OBJ_SHA } }))
      return
    }
    if (req.url === `/repos/eggysh/core/git/tags/${TAG_OBJ_SHA}` && req.method === 'GET') {
      res.writeHead(200)
      res.end(
        JSON.stringify({
          object: { type: 'commit', sha: COMMIT_SHA },
          verification: { verified: true },
        })
      )
      return
    }
    if (req.url?.startsWith('/repos/eggysh/core/git/refs/tags/') && req.method === 'PATCH') {
      patchCount += 1
      res.writeHead(200)
      res.end(JSON.stringify({}))
      return
    }
    res.writeHead(404)
    res.end(JSON.stringify({}))
  })
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()))
  const addr = server.address()
  const port = typeof addr === 'object' && addr ? addr.port : 0
  try {
    const gh = createGitopsGitHubClient({
      token: 'ghs_unitTestTokenValue0123456789abcdef',
      repository: 'eggysh/core',
      apiUrl: `http://127.0.0.1:${port}`,
      graphqlUrl: `http://127.0.0.1:${port}/graphql`,
      serverUrl: `http://127.0.0.1:${port}`,
    })
    const outcome = await gh.syncFloatingTag('v0.7', COMMIT_SHA, 'v0.7.0')
    assert.equal(outcome, 'updated')
    assert.equal(patchCount, 0)
  } finally {
    await new Promise<void>((r) => server.close(() => r()))
  }
})
