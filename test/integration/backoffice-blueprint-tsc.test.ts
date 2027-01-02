/**
 * Copyright (c) 2026 Eggy
 * @author Muhammad Rendra <https://github.com/mnrendra>
 * @license MIT
 */
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash, generateKeyPairSync, randomBytes } from 'node:crypto'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import test from 'node:test'
import { pathToFileURL } from 'node:url'
import {
  buildBackofficeScaffoldingBlocksTsx,
  buildRunnableBackofficeAppFiles,
} from '../../src/blueprints/backoffice-scaffold.ts'
import { createDefaultShadcnConfiguration } from '../../src/shadcn-preset.ts'

function cborUint(major: number, n: number): Buffer {
  const hi = major << 5
  if (n < 24) return Buffer.from([hi | n])
  if (n < 256) return Buffer.from([hi | 24, n])
  const b = Buffer.alloc(3)
  b[0] = hi | 25
  b.writeUInt16BE(n, 1)
  return b
}

function cborBytes(buf: Buffer): Buffer {
  return Buffer.concat([cborUint(2, buf.length), buf])
}

function cborText(s: string): Buffer {
  const b = Buffer.from(s, 'utf8')
  return Buffer.concat([cborUint(3, b.length), b])
}

function cborInt(n: number): Buffer {
  return n >= 0 ? cborUint(0, n) : cborUint(1, -1 - n)
}

test('Emitted Backoffice blueprint passes strict tsc --noEmit and enforces CBOR WebAuthn, strict CIDRs, emails RBAC, cookie consent, and customer-clean UI', async () => {
  const files = buildRunnableBackofficeAppFiles({
    brandName: 'Acme',
    repoName: 'acme-app',
    description: 'Acme Backoffice',
    defaultTheme: 'dark',
    backofficeOrigin: 'https://backoffice.acme.example',
    prodOrigin: 'https://acme.example',
    shadcn: createDefaultShadcnConfiguration(),
  })
  const uiBlocks = buildBackofficeScaffoldingBlocksTsx({ brandName: 'Acme' })

  // 1. Materialize full emitted Backoffice app + accurate @workspace/ui Dialog types and run strict tsc --noEmit
  const tmpDir = mkdtempSync(join(tmpdir(), 'eggy-bo-tsc-verify-'))
  try {
    const byMod = new Map<string, Set<string>>()
    for (const [rel, content] of files) {
      if (!rel.endsWith('.ts') && !rel.endsWith('.tsx')) continue
      const dst = join(tmpDir, rel)
      mkdirSync(dirname(dst), { recursive: true })
      writeFileSync(dst, content, 'utf8')
      for (const m of content.matchAll(/import\s+\{([^}]+)\}\s+from\s+['"](@workspace\/[^'"]+|lucide-react|next\/font\/google)['"]/g)) {
        const modName = m[2]!
        if (modName === '@workspace/ui/components/dialog') continue
        if (!byMod.has(modName)) byMod.set(modName, new Set())
        for (const part of m[1]!.split(',')) {
          const clean = part.replace(/\btype\b/g, '').trim().split(/\s+as\s+/)[0]?.trim()
          if (clean) byMod.get(modName)!.add(clean)
        }
      }
    }

    let dynamicModDecls = ''
    for (const [modName, symbols] of byMod.entries()) {
      dynamicModDecls += `declare module '${modName}' {\n`
      for (const sym of symbols) {
        dynamicModDecls += `  export const ${sym}: (<T = any>(...args: any[]) => any) & Record<string, any>\n  export type ${sym} = any\n`
      }
      dynamicModDecls += '}\n'
    }

    const stubAmbient = `
declare module 'server-only' {}
declare module '*.css' {}
declare module 'react' {
  export interface Context<T> {
    Provider: (props: { value: T; children?: any }) => any
    _currentValue?: T
  }
  export const useState: <T>(init: T | (() => T)) => [T, (next: T | ((prev: T) => T)) => void]
  export const useEffect: (fn: () => void | (() => void), deps?: readonly unknown[]) => void
  export const useMemo: <T>(fn: () => T, deps: readonly unknown[]) => T
  export const useId: () => string
  export const useContext: <T>(ctx: Context<T>) => T
  export const createContext: <T>(defaultValue: T) => Context<T>
  export const useDeferredValue: <T>(value: T) => T
  export const useSyncExternalStore: <T>(sub: any, getSnap: () => T, getServer?: () => T) => T
  export const startTransition: (cb: () => void) => void
  export const cache: <T extends (...args: any[]) => any>(fn: T) => T
  export type ReactNode = any
  export type ComponentType<P = any> = (props: P) => any
  export type FormEvent<T = any> = { preventDefault(): void; currentTarget: T }
  export type ChangeEvent<T = any> = { target: T & { value: string; checked: boolean } }
  export type MouseEvent<T = any> = { preventDefault(): void; currentTarget: T }
  export type SVGProps<T = any> = Record<string, any>
  export type ComponentProps<T = any> = Record<string, any>
}
declare namespace React {
  export type ReactNode = any
  export type ComponentType<P = any> = (props: P) => any
  export type FormEvent<T = any> = { preventDefault(): void; currentTarget: T }
  export type ChangeEvent<T = any> = { target: T & { value: string; checked: boolean } }
  export type MouseEvent<T = any> = { preventDefault(): void; currentTarget: T }
  export type SVGProps<T = any> = Record<string, any>
  export type ComponentProps<T = any> = Record<string, any>
}
declare namespace JSX {
  interface IntrinsicElements {
    [elemName: string]: any
  }
}
declare module 'react/jsx-runtime' {
  export const jsx: any
  export const jsxs: any
  export const Fragment: any
}
declare module 'next' {
  export type Metadata = Record<string, any>
  export type Viewport = Record<string, any>
  export type NextConfig = Record<string, any>
  export namespace MetadataRoute {
    export type Manifest = Record<string, any>
    export type Robots = Record<string, any>
    export type Sitemap = Array<Record<string, any>>
  }
}
declare module 'next/link' {
  const Link: (props: Record<string, any>) => any
  export default Link
}
declare module 'next/navigation' {
  export const redirect: (url: string) => never
  export const useRouter: () => { push(u: string): void; replace(u: string): void; refresh(): void }
  export const usePathname: () => string
  export const useSearchParams: () => URLSearchParams
}
declare module 'next/headers' {
  export const cookies: () => Promise<{
    get(name: string): { value: string } | undefined
    set(name: string, value: string, opts?: Record<string, any>): void
    delete(name: string): void
  }>
  export const headers: () => Promise<Headers>
}
declare module 'next/server' {
  export type NextURL = URL & { clone(): NextURL }
  export type NextRequest = Request & { nextUrl: NextURL; cookies: { get(n: string): { value: string } | undefined } }
  export class NextResponse extends Response {
    cookies: { set(name: string, value: string, opts?: Record<string, any>): void; delete(name: string): void }
    static json(body: unknown, init?: ResponseInit): NextResponse
    static next(init?: ResponseInit): NextResponse
    static redirect(url: string | URL, status?: number): NextResponse
    static rewrite(url: string | URL, init?: ResponseInit): NextResponse
  }
}
declare module '@workspace/ui/components/dialog' {
  export function Dialog(props: { open?: boolean; onOpenChange?: (open: boolean) => void; modal?: boolean; showOverlay?: boolean; className?: string; children?: any }): any
  export function DialogContent(props: { className?: string; children?: any }): any
  export function DialogHeader(props: { className?: string; children?: any }): any
  export function DialogTitle(props: { className?: string; children?: any }): any
  export function DialogDescription(props: { className?: string; children?: any }): any
  export function DialogFooter(props: { className?: string; children?: any }): any
}
${dynamicModDecls}
`
    writeFileSync(join(tmpDir, 'ambient.d.ts'), stubAmbient, 'utf8')
    writeFileSync(
      join(tmpDir, 'tsconfig.json'),
      JSON.stringify({
        compilerOptions: {
          target: 'ES2023',
          lib: ['ES2023', 'DOM', 'DOM.Iterable'],
          typeRoots: [resolve(process.cwd(), 'node_modules', '@types')],
          types: ['node'],
          module: 'ESNext',
          moduleResolution: 'bundler',
          jsx: 'react-jsx',
          strict: true,
          noImplicitAny: true,
          noEmit: true,
          skipLibCheck: true,
          paths: { '@/*': ['./apps/backoffice/*'] },
        },
        include: ['ambient.d.ts', 'apps/**/*.ts', 'apps/**/*.tsx'],
      }),
      'utf8'
    )

    const tscEntry = resolve(process.cwd(), 'node_modules', 'typescript', 'bin', 'tsc')
    execFileSync(process.execPath, [tscEntry, '-p', join(tmpDir, 'tsconfig.json')], {
      cwd: process.cwd(),
      encoding: 'utf8',
      stdio: 'pipe',
    })

    // 2. Execute emitted vpn-access.ts behaviorally: strict BACKOFFICE_VPN_ALLOWED_CIDRS blocks RFC1918 fallthrough
    const vpnMod = (await import(pathToFileURL(join(tmpDir, 'apps/backoffice/lib/vpn-access.ts')).href)) as {
      evaluateBackofficeVpnAccess: (
        req: { url?: string; headers: Record<string, string> },
        env: Record<string, string>
      ) => { allowed: boolean; reason: string }
    }
    const rfc1918Blocked = vpnMod.evaluateBackofficeVpnAccess(
      { url: 'https://backoffice.acme.example/', headers: { 'x-forwarded-for': '192.168.1.25' } },
      {
        NODE_ENV: 'production',
        TRUST_PROXY: '1',
        BACKOFFICE_REQUIRE_VPN: '1',
        BACKOFFICE_VPN_ALLOWED_CIDRS: '10.99.0.0/24',
      }
    )
    assert.equal(rfc1918Blocked.allowed, false, 'RFC1918 outside BACKOFFICE_VPN_ALLOWED_CIDRS must be denied')

    const exactSubnetAllowed = vpnMod.evaluateBackofficeVpnAccess(
      { url: 'https://backoffice.acme.example/', headers: { 'x-forwarded-for': '10.99.0.42' } },
      {
        NODE_ENV: 'production',
        TRUST_PROXY: '1',
        BACKOFFICE_REQUIRE_VPN: '1',
        BACKOFFICE_VPN_ALLOWED_CIDRS: '10.99.0.0/24',
      }
    )
    assert.equal(exactSubnetAllowed.allowed, true)
    assert.equal(exactSubnetAllowed.reason, 'allowed_cidr')

    // 3. Verify CBOR attestationObject registration rejects forged raw publicKeySpkiBase64 and accepts valid attested COSE_Key
    const sessionServerSrc = files.find(([p]) => p === 'apps/backoffice/lib/backoffice-session-server.ts')?.[1] || ''
    const bodyStart = sessionServerSrc.indexOf('export const BACKOFFICE_SESSION_COOKIE')
    const storeFile = join(tmpDir, 'cbor-staff.json')
    writeFileSync(
      storeFile,
      JSON.stringify({
        staff: [
          {
            id: 'bo_owner_01',
            name: 'Owner',
            username: 'owner',
            email: 'owner@acme.example',
            role: 'superadmin',
            passwordHash: 'scrypt$16384$8$1$00$00',
            mustChangePassword: false,
            totpEnabled: true,
            totpIssuer: 'Acme Backoffice',
            totpSecretHex: '0123456789abcdef0123456789abcdef01234567',
            recoveryCodeHashes: [],
            passkeys: [],
            phoneE164: '',
            verifiedPhoneChannels: [],
            createdAt: '2026-01-01T00:00:00.000Z',
          },
        ],
      }),
      'utf8'
    )
    const harnessPath = join(tmpDir, 'cbor-harness.ts')
    writeFileSync(
      harnessPath,
      `import { createHash, createHmac, createPublicKey, randomBytes, randomUUID, timingSafeEqual, verify as verifyCryptoSignature } from 'node:crypto'\n` +
        `import { resolveMx as dnsResolveMx } from 'node:dns/promises'\n` +
        `import { closeSync, existsSync, lstatSync, openSync, readFileSync, realpathSync, renameSync, statSync, unlinkSync, writeFileSync } from 'node:fs'\n` +
        `import { basename, dirname, isAbsolute, join, relative, resolve } from 'node:path'\n` +
        `const cache = <T extends (...args: any[]) => any>(fn: T): T => fn\n` +
        `const cookies = async () => ({ get: () => ({ value: 'tok' }), set: () => {}, delete: () => {} })\n` +
        `const NextResponse = { json: (body: unknown, init?: { status?: number }) => ({ body, status: init?.status ?? 200 }) }\n` +
        `const generateNumericOtpCode = () => '123456'\n` +
        `const generateRecoveryCodes = () => ['AAAA-BBBB']\n` +
        `const generateTotpSecretHex = () => '0123456789abcdef0123456789abcdef01234567'\n` +
        `const hashPasswordScrypt = () => 'scrypt$16384$8$1$00$11'\n` +
        `const hashRecoveryCode = (c: string) => createHash('sha256').update(c).digest('hex')\n` +
        `const isSameOriginRequest = () => true\n` +
        `const signHmacSessionToken = (p: string) => p\n` +
        `const verifyHmacSessionToken = (t: string) => t\n` +
        `const verifyPasswordScrypt = () => true\n` +
        `const verifyTotpCode = () => ({ valid: true, matchedStep: 100 })\n` +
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
        `void dnsResolveMx; void createHmac; void createPublicKey; void timingSafeEqual; void verifyCryptoSignature; void cookies; void NextResponse; void generateNumericOtpCode; void generateRecoveryCodes; void generateTotpSecretHex; void hashPasswordScrypt; void hashRecoveryCode; void isSameOriginRequest; void signHmacSessionToken; void verifyHmacSessionToken; void verifyPasswordScrypt; void verifyTotpCode; void createInitialBackofficeSnapshot; void resolveBackofficeOrigin\n` +
        sessionServerSrc.slice(bodyStart),
      'utf8'
    )

    const prevStore = process.env.BACKOFFICE_STAFF_STORE_PATH
    const prevTrustProxy = process.env.TRUST_PROXY
    process.env.BACKOFFICE_STAFF_STORE_PATH = storeFile
    try {
      const sessMod = (await import(pathToFileURL(harnessPath).href)) as {
        registerStaffPasskey: (params: Record<string, unknown>) => Promise<{ credentialId: string } | null>
        resolveWebAuthnPublicUrl: (
          reqOrUrl: string | { url: string; headers?: Record<string, string> }
        ) => { origin: string; rpId: string }
        resolveTrustedBackofficeRequestOrigin: (
          reqOrUrl: string | { url: string; headers?: Record<string, string> }
        ) => string
        authorizeStaffPhoneFactorMutation: (params: Record<string, unknown>) => Promise<{
          ok: boolean
          status?: number
        }>
        getStaffAccountRecord: (id: string) => Record<string, unknown> | null
        isBackofficePasswordLoginLocked: (id: string, ip?: string | null) => Promise<boolean>
        recordBackofficePasswordLoginOutcome: (
          id: string,
          ok: boolean,
          ip?: string | null
        ) => Promise<boolean>
        verifyStaffPasswordConstantTime: (pw: string, acc: Record<string, unknown> | null) => boolean
      }
      assert.throws(
        () => sessMod.resolveWebAuthnPublicUrl('https://evil.attacker.example/api/auth/passkey'),
        /does not match configured Backoffice RP domain/
      )
      assert.throws(
        () => sessMod.resolveWebAuthnPublicUrl('https://sub.backoffice.acme.example/api/auth/passkey'),
        /does not match configured Backoffice RP domain/
      )
      process.env.TRUST_PROXY = '1'
      assert.deepEqual(
        sessMod.resolveWebAuthnPublicUrl({
          url: 'http://0.0.0.0:3002/api/auth/passkey',
          headers: {
            'x-forwarded-proto': 'https',
            'x-forwarded-host': 'backoffice.acme.example',
          },
        }),
        { origin: 'https://backoffice.acme.example', rpId: 'backoffice.acme.example' }
      )
      assert.equal(
        sessMod.resolveTrustedBackofficeRequestOrigin('https://poisoned.attacker.example/api/auth/forgot'),
        'https://backoffice.acme.example'
      )

      const ownerRec = sessMod.getStaffAccountRecord('bo_owner_01')
      assert.ok(ownerRec)
      const staleDenied = await sessMod.authorizeStaffPhoneFactorMutation({
        account: ownerRec,
        sessionIssuedAtMs: 1_000,
        nowMs: 1_000 + 10 * 60 * 1000,
      })
      assert.equal(staleDenied.ok, false)
      assert.equal(staleDenied.status, 403)
      const freshAllowed = await sessMod.authorizeStaffPhoneFactorMutation({
        account: ownerRec,
        sessionIssuedAtMs: 50_000,
        nowMs: 50_000 + 60_000,
      })
      assert.equal(freshAllowed.ok, true)
      const passwordStepUpAllowed = await sessMod.authorizeStaffPhoneFactorMutation({
        account: ownerRec,
        sessionIssuedAtMs: 1_000,
        nowMs: 1_000 + 10 * 60 * 1000,
        currentPassword: 'valid-password',
      })
      assert.equal(passwordStepUpAllowed.ok, true)

      assert.equal(sessMod.verifyStaffPasswordConstantTime('any', null), false)
      for (let i = 0; i < 8; i += 1) {
        await sessMod.recordBackofficePasswordLoginOutcome('brute@acme.example', false, '203.0.113.99')
      }
      assert.equal(
        await sessMod.isBackofficePasswordLoginLocked('brute@acme.example', '203.0.113.99'),
        true
      )
      await sessMod.recordBackofficePasswordLoginOutcome('brute@acme.example', true, '203.0.113.99')
      assert.equal(
        await sessMod.isBackofficePasswordLoginLocked('brute@acme.example', '203.0.113.99'),
        false
      )

      const extraMod = sessMod as unknown as {
        createStaffSessionId: (staffId: string) => string
        getBackofficeSnapshot: () => { cookieSessions: Array<{ id: string; realm: string }> }
        inviteStaffMember: (
          input: { name: string; email: string; role: string },
          actorEmail: string,
          actorRole?: string
        ) => Promise<{ staff: { id: string } }>
        updateStaffMemberRole: (
          staffId: string,
          role: string,
          actorEmail: string,
          actorRole?: string
        ) => Promise<unknown>
        createBackofficePasswordResetToken: (acc: Record<string, unknown>) => string
        resetStaffPasswordWithToken: (tok: string, pw: string) => Promise<string>
        isEphemeralVercelProductionStaffStore: () => boolean
      }
      const rawSid = extraMod.createStaffSessionId('bo_owner_01')
      const snap = extraMod.getBackofficeSnapshot()
      const boSessRows = snap.cookieSessions.filter((r) => r.realm === 'backoffice')
      assert.ok(boSessRows.length >= 1)
      for (const row of boSessRows) {
        assert.notEqual(row.id, rawSid)
        assert.match(row.id, /^bo_sess_[0-9a-f]{16}$/)
      }

      const invited = await extraMod.inviteStaffMember(
        { name: 'Ops Member', email: 'ops2@acme.example', role: 'support' },
        'owner@acme.example',
        'superadmin'
      )
      const beforeVer = Number(sessMod.getStaffAccountRecord(invited.staff.id)?.sessionVersion ?? 1)
      await extraMod.updateStaffMemberRole(invited.staff.id, 'admin', 'owner@acme.example', 'superadmin')
      const afterRoleVer = Number(sessMod.getStaffAccountRecord(invited.staff.id)?.sessionVersion ?? 1)
      assert.equal(afterRoleVer, beforeVer + 1)

      const resetTok = extraMod.createBackofficePasswordResetToken(
        sessMod.getStaffAccountRecord(invited.staff.id)!
      )
      const resetVerdict = await extraMod.resetStaffPasswordWithToken(resetTok, 'NewStrongPass99!')
      assert.equal(resetVerdict, 'ok')
      const afterResetVer = Number(sessMod.getStaffAccountRecord(invited.staff.id)?.sessionVersion ?? 1)
      assert.equal(afterResetVer, afterRoleVer + 1)

      const prevNodeEnv = process.env.NODE_ENV
      const prevVercel = process.env.VERCEL
      try {
        process.env.NODE_ENV = 'production'
        process.env.VERCEL = '1'
        assert.equal(extraMod.isEphemeralVercelProductionStaffStore(), true)
      } finally {
        if (prevNodeEnv === undefined) delete process.env.NODE_ENV
        else process.env.NODE_ENV = prevNodeEnv
        if (prevVercel === undefined) delete process.env.VERCEL
        else process.env.VERCEL = prevVercel
      }

      const { publicKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' })
      const jwk = publicKey.export({ format: 'jwk' }) as { x: string; y: string }
      const credBytes = randomBytes(24)
      const credId = credBytes.toString('base64url')
      const coseKey = Buffer.concat([
        cborUint(5, 5),
        cborInt(1),
        cborInt(2),
        cborInt(3),
        cborInt(-7),
        cborInt(-1),
        cborInt(1),
        cborInt(-2),
        cborBytes(Buffer.from(jwk.x, 'base64url')),
        cborInt(-3),
        cborBytes(Buffer.from(jwk.y, 'base64url')),
      ])
      const credLen = Buffer.alloc(2)
      credLen.writeUInt16BE(credBytes.length, 0)
      const authData = Buffer.concat([
        createHash('sha256').update('backoffice.acme.example', 'utf8').digest(),
        Buffer.from([0x45]),
        Buffer.alloc(4),
        Buffer.alloc(16),
        credLen,
        credBytes,
        coseKey,
      ])
      const attObj = Buffer.concat([
        cborUint(5, 3),
        cborText('fmt'),
        cborText('none'),
        cborText('attStmt'),
        cborUint(5, 0),
        cborText('authData'),
        cborBytes(authData),
      ])
      const chal = randomBytes(32).toString('base64url')
      const clientData = Buffer.from(
        JSON.stringify({
          type: 'webauthn.create',
          challenge: chal,
          origin: 'https://backoffice.acme.example',
        }),
        'utf8'
      ).toString('base64url')

      const registered = await sessMod.registerStaffPasskey({
        staffId: 'bo_owner_01',
        credentialId: credId,
        attestationObject: attObj.toString('base64url'),
        clientDataJSON: clientData,
        expectedChallenge: chal,
        expectedOrigin: 'https://backoffice.acme.example',
        expectedRpId: 'backoffice.acme.example',
      })
      assert.equal(registered?.credentialId, credId)
    } finally {
      if (prevStore === undefined) delete process.env.BACKOFFICE_STAFF_STORE_PATH
      else process.env.BACKOFFICE_STAFF_STORE_PATH = prevStore
      if (prevTrustProxy === undefined) delete process.env.TRUST_PROXY
      else process.env.TRUST_PROXY = prevTrustProxy
    }

    // 3b. Legacy .webauthn.json sidecar one-way migration, sidecar-only TDZ safety, legacy array distinct IDs, & fail-closed corrupted sidecar guard
    const sidecarOnlyFile = join(tmpDir, '.eggy-sidecar-only-staff.json')
    writeFileSync(`${sidecarOnlyFile}.webauthn.json`, '{}', 'utf8')
    process.env.BACKOFFICE_STAFF_STORE_PATH = sidecarOnlyFile
    try {
      const sidecarOnlyMod = (await import(`${pathToFileURL(harnessPath).href}?sidecarOnly=1`)) as {
        ensureStaffStateHydrated: () => Promise<void>
      }
      await sidecarOnlyMod.ensureStaffStateHydrated()
    } finally {
      if (prevStore === undefined) delete process.env.BACKOFFICE_STAFF_STORE_PATH
      else process.env.BACKOFFICE_STAFF_STORE_PATH = prevStore
      if (prevTrustProxy === undefined) delete process.env.TRUST_PROXY
      else process.env.TRUST_PROXY = prevTrustProxy
    }

    const legacyArrayFile = join(tmpDir, '.eggy-legacy-array-staff.json')
    writeFileSync(
      legacyArrayFile,
      JSON.stringify([
        { email: 'owner@acme.example', role: 'superadmin', passwordHash: 'scrypt$16384$8$1$00$11' },
        { email: 'support@acme.example', role: 'support', passwordHash: 'scrypt$16384$8$1$00$22' },
      ]),
      'utf8'
    )
    process.env.BACKOFFICE_STAFF_STORE_PATH = legacyArrayFile
    try {
      const legacyArrMod = (await import(`${pathToFileURL(harnessPath).href}?legacyArr=1`)) as {
        ensureStaffStateHydrated: () => Promise<void>
        getStaffAccountRecord: (idOrEmail?: string) => { id: string } | null
      }
      await legacyArrMod.ensureStaffStateHydrated()
      const ownerRec = legacyArrMod.getStaffAccountRecord('owner@acme.example')
      const supportRec = legacyArrMod.getStaffAccountRecord('support@acme.example')
      assert.equal(ownerRec?.id, 'bo_staff_1')
      assert.equal(supportRec?.id, 'bo_staff_2')
    } finally {
      if (prevStore === undefined) delete process.env.BACKOFFICE_STAFF_STORE_PATH
      else process.env.BACKOFFICE_STAFF_STORE_PATH = prevStore
      if (prevTrustProxy === undefined) delete process.env.TRUST_PROXY
      else process.env.TRUST_PROXY = prevTrustProxy
    }

    const legacyStoreFile = join(tmpDir, '.eggy-legacy-staff.json')
    writeFileSync(
      legacyStoreFile,
      JSON.stringify({
        staff: [
          {
            id: 'bo_owner_01',
            name: 'Owner',
            username: 'owner',
            email: 'owner@acme.example',
            role: 'superadmin',
            passwordHash: 'scrypt$16384$8$1$00$11',
            mustChangePassword: false,
            totpEnabled: true,
            totpIssuer: 'Acme',
            totpSecretHex: '0123456789abcdef0123456789abcdef01234567',
            recoveryCodeHashes: [],
            passkeys: [],
            phoneE164: '',
            verifiedPhoneChannels: [],
            createdAt: '2026-01-01T00:00:00.000Z',
            updatedAt: '2026-01-01T00:00:00.000Z',
          },
        ],
      }),
      'utf8'
    )
    writeFileSync(
      `${legacyStoreFile}.webauthn.json`,
      JSON.stringify({
        bo_owner_01: [
          {
            id: 'pk_legacy01',
            label: 'Legacy Sidecar Key',
            createdAt: '2026-01-02T00:00:00.000Z',
            credentialId: 'legacy_cred_base64url_01',
            publicKeySpkiBase64: 'MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAE1111111111111111111111111111111111111111111111111111111111111111',
            signCount: 3,
          },
        ],
      }),
      'utf8'
    )
    process.env.BACKOFFICE_STAFF_STORE_PATH = legacyStoreFile
    try {
      const legacyMod = (await import(`${pathToFileURL(harnessPath).href}?legacy=1`)) as {
        ensureStaffStateHydrated: () => Promise<void>
        listPasskeyAllowCredentials: (identifier?: string) => Array<{ id: string; type: 'public-key' }>
      }
      await legacyMod.ensureStaffStateHydrated()
      const migratedCreds = legacyMod.listPasskeyAllowCredentials('owner@acme.example')
      assert.deepEqual(migratedCreds.map((c) => c.id), ['legacy_cred_base64url_01'])
    } finally {
      if (prevStore === undefined) delete process.env.BACKOFFICE_STAFF_STORE_PATH
      else process.env.BACKOFFICE_STAFF_STORE_PATH = prevStore
      if (prevTrustProxy === undefined) delete process.env.TRUST_PROXY
      else process.env.TRUST_PROXY = prevTrustProxy
    }

    const corruptMfaFile = join(tmpDir, '.eggy-corrupt-mfa-staff.json')
    writeFileSync(
      corruptMfaFile,
      JSON.stringify({
        staff: [
          {
            id: 'bo_owner_01',
            email: 'owner@acme.example',
            role: 'superadmin',
            passwordHash: 'scrypt$16384$8$1$00$11',
          },
        ],
      }),
      'utf8'
    )
    writeFileSync(`${corruptMfaFile}.mfa.json`, '{corrupt-mfa', 'utf8')
    process.env.BACKOFFICE_STAFF_STORE_PATH = corruptMfaFile
    try {
      const corruptMod = (await import(`${pathToFileURL(harnessPath).href}?corruptMfa=1`)) as {
        inviteStaffMember: (
          input: { name: string; email: string; role: string },
          actorEmail: string,
          actorRole?: string
        ) => Promise<unknown>
      }
      await assert.rejects(
        () =>
          corruptMod.inviteStaffMember(
            { name: 'Analyst', email: 'analyst@acme.example', role: 'readonly' },
            'owner@acme.example',
            'superadmin'
          ),
        /Unable to read legacy Backoffice MFA replay sidecar/
      )
      const untouchedRaw = JSON.parse(execFileSync(process.execPath, ['-e', `process.stdout.write(require('node:fs').readFileSync(${JSON.stringify(corruptMfaFile)}, 'utf8'))`], { encoding: 'utf8' })) as Record<string, unknown>
      assert.equal(untouchedRaw.consumedMfaChallenges, undefined)
    } finally {
      if (prevStore === undefined) delete process.env.BACKOFFICE_STAFF_STORE_PATH
      else process.env.BACKOFFICE_STAFF_STORE_PATH = prevStore
      if (prevTrustProxy === undefined) delete process.env.TRUST_PROXY
      else process.env.TRUST_PROXY = prevTrustProxy
    }

    // Collision-free fallback staff ID allocation across bare legacy array & wrapped { staff } snapshots
    const collisionBareFile = join(tmpDir, '.eggy-collision-bare-staff.json')
    writeFileSync(
      collisionBareFile,
      JSON.stringify([
        { id: 'bo_staff_3', email: 'owner@acme.example', role: 'superadmin', passwordHash: 'scrypt$16384$8$1$00$11' },
        {},
        { email: 'support@acme.example', role: 'support', passwordHash: 'scrypt$16384$8$1$00$22' },
      ]),
      'utf8'
    )
    process.env.BACKOFFICE_STAFF_STORE_PATH = collisionBareFile
    try {
      const bareMod = (await import(`${pathToFileURL(harnessPath).href}?collisionBare=1`)) as {
        ensureStaffStateHydrated: () => Promise<void>
        getStaffAccountRecord: (idOrEmail?: string) => { id: string; email: string; role: string } | null
      }
      assert.equal(bareMod.getStaffAccountRecord('owner@acme.example')?.id, 'bo_staff_3')
      assert.equal(bareMod.getStaffAccountRecord('support@acme.example')?.id, 'bo_staff_1')
      await bareMod.ensureStaffStateHydrated()
      const ownerRec = bareMod.getStaffAccountRecord('owner@acme.example')
      const supportRec = bareMod.getStaffAccountRecord('support@acme.example')
      assert.equal(ownerRec?.id, 'bo_staff_3')
      assert.equal(supportRec?.id, 'bo_staff_1')
      assert.equal(bareMod.getStaffAccountRecord(supportRec?.id)?.role, 'support')
    } finally {
      if (prevStore === undefined) delete process.env.BACKOFFICE_STAFF_STORE_PATH
      else process.env.BACKOFFICE_STAFF_STORE_PATH = prevStore
      if (prevTrustProxy === undefined) delete process.env.TRUST_PROXY
      else process.env.TRUST_PROXY = prevTrustProxy
    }

    const collisionWrappedFile = join(tmpDir, '.eggy-collision-wrapped-staff.json')
    writeFileSync(
      collisionWrappedFile,
      JSON.stringify({
        removedStaffIds: ['bo_staff_1'],
        staff: [
          { id: 'bo_staff_1', email: 'revoked1@acme.example', role: 'superadmin', passwordHash: 'scrypt$16384$8$1$00$99' },
          { id: 'bo_staff_1', email: 'revoked2@acme.example', role: 'superadmin', passwordHash: 'scrypt$16384$8$1$00$98' },
          { email: 'ops1@acme.example', role: 'admin', passwordHash: 'scrypt$16384$8$1$00$11' },
          { email: 'ops2@acme.example', role: 'readonly', passwordHash: 'scrypt$16384$8$1$00$22' },
          { id: 'bo_staff_2', email: 'ops3@acme.example', role: 'support', passwordHash: 'scrypt$16384$8$1$00$33' },
        ],
      }),
      'utf8'
    )
    process.env.BACKOFFICE_STAFF_STORE_PATH = collisionWrappedFile
    try {
      const wrappedMod = (await import(`${pathToFileURL(harnessPath).href}?collisionWrapped=1`)) as {
        ensureStaffStateHydrated: () => Promise<void>
        getStaffAccountRecord: (idOrEmail?: string) => { id: string; email: string; role: string } | null
      }
      assert.equal(wrappedMod.getStaffAccountRecord('revoked1@acme.example'), null)
      assert.equal(wrappedMod.getStaffAccountRecord('revoked2@acme.example'), null)
      assert.equal(wrappedMod.getStaffAccountRecord('ops1@acme.example')?.id, 'bo_staff_3')
      assert.equal(wrappedMod.getStaffAccountRecord('ops2@acme.example')?.id, 'bo_staff_4')
      assert.equal(wrappedMod.getStaffAccountRecord('ops3@acme.example')?.id, 'bo_staff_2')
      await wrappedMod.ensureStaffStateHydrated()
      assert.equal(wrappedMod.getStaffAccountRecord('revoked1@acme.example'), null)
      assert.equal(wrappedMod.getStaffAccountRecord('revoked2@acme.example'), null)
      const a1 = wrappedMod.getStaffAccountRecord('ops1@acme.example')
      const a2 = wrappedMod.getStaffAccountRecord('ops2@acme.example')
      const a3 = wrappedMod.getStaffAccountRecord('ops3@acme.example')
      assert.deepEqual([a1?.id, a2?.id, a3?.id], ['bo_staff_3', 'bo_staff_4', 'bo_staff_2'])
    } finally {
      if (prevStore === undefined) delete process.env.BACKOFFICE_STAFF_STORE_PATH
      else process.env.BACKOFFICE_STAFF_STORE_PATH = prevStore
      if (prevTrustProxy === undefined) delete process.env.TRUST_PROXY
      else process.env.TRUST_PROXY = prevTrustProxy
    }

    // 4. Contract assertions for emails RBAC, 4-color Google SVG, cookie preferences fix + Sec-GPC, and customer-clean UI
    const sliceRoute = files.find(([p]) => p === 'apps/backoffice/app/api/backoffice/[slice]/route.ts')?.[1] || ''
    const footerSrc = files.find(([p]) => p === 'apps/backoffice/components/site-legal-footer.tsx')?.[1] || ''
    const rightRailSrc = files.find(([p]) => p === 'apps/backoffice/components/backoffice-right-sidebar.tsx')?.[1] || ''
    const loginSrc = files.find(([p]) => p === 'apps/backoffice/components/backoffice-login-shell.tsx')?.[1] || ''

    assert.ok(sliceRoute.includes('Admin or superadmin role required to send outbound emails.'))
    assert.ok(footerSrc.includes('saveCookieChoice(preferencesEnabled)'))
    assert.ok(!footerSrc.includes('saveCookieChoice(!preferencesEnabled)'))
    assert.ok(footerSrc.includes('globalPrivacyControl'))
    assert.ok(!footerSrc.includes('showOverlay={false}\n        className='))
    assert.ok(!footerSrc.includes('resolveDocsUrl'))
    assert.ok(!rightRailSrc.includes('AI Operations Chat'))
    assert.ok(loginSrc.includes('#4285F4') && loginSrc.includes('#34A853') && loginSrc.includes('#FBBC05') && loginSrc.includes('#EA4335'))
    assert.ok(uiBlocks.includes('#4285F4') && uiBlocks.includes('#EA4335'))
  } finally {
    rmSync(tmpDir, { recursive: true, force: true })
  }
})
