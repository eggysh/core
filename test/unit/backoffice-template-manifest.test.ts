/**
 * Copyright (c) 2026 Eggy
 * @author Muhammad Rendra <https://github.com/mnrendra>
 * @license MIT
 */
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'
import { buildRunnableBackofficeAppFiles } from '../../src/blueprints/backoffice-scaffold.ts'
import { createDefaultShadcnConfiguration } from '../../src/shadcn-preset.ts'

test('Backoffice real TS/TSX templates compile directly under tsc, pack into zero-dep JSON manifest, and render without placeholder or internal header leaks', () => {
  const repoRoot = process.cwd()
  execFileSync(process.execPath, [resolve(repoRoot, 'scripts/pack-backoffice-templates.mjs')], {
    cwd: repoRoot,
    stdio: 'pipe',
  })
  const manifestPath = resolve(repoRoot, 'dist/blueprints/backoffice-templates.json')
  assert.equal(existsSync(manifestPath), true, 'Expected dist/blueprints/backoffice-templates.json from packer')

  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8')) as Record<string, string>
  assert.equal(
    Object.keys(manifest).length,
    51,
    `Expected all 51 Backoffice files in manifest, got ${Object.keys(manifest).length}`
  )
  for (const requiredKey of [
    'apps/backoffice/next.config.ts',
    'apps/backoffice/proxy.ts',
    'apps/backoffice/lib/vpn-access.ts',
    'apps/backoffice/lib/owner-onboarding-handoff.ts',
    'apps/backoffice/lib/site-config.ts',
    'apps/backoffice/lib/backoffice-types.ts',
    'apps/backoffice/lib/backoffice-session-server.ts',
    'apps/backoffice/scripts/bootstrap-backoffice-owner.mjs',
    'apps/backoffice/scripts/provision-backoffice.mjs',
    'apps/backoffice/components/backoffice-console-shell.tsx',
    'apps/backoffice/components/backoffice-login-shell.tsx',
    'apps/backoffice/components/views/users-tab.tsx',
    'apps/backoffice/components/views/security-tab.tsx',
    'apps/backoffice/app/layout.tsx',
    'apps/backoffice/app/api/auth/[action]/route.ts',
    'apps/backoffice/app/api/backoffice/[slice]/route.ts',
    'apps/backoffice/test/backoffice.test.mjs',
  ]) {
    assert.equal(typeof manifest[requiredKey], 'string', `Manifest missing ${requiredKey}`)
    assert.equal(
      manifest[requiredKey]!.includes('@author Muhammad Rendra'),
      false,
      `Packed customer template ${requiredKey} must strip internal Eggy repo copyright header`
    )
  }

  // Verify direct tsc --noEmit on real templates/backoffice/** tree
  const tscBin = resolve(repoRoot, 'node_modules/typescript/bin/tsc')
  execFileSync(process.execPath, [tscBin, '-p', resolve(repoRoot, 'templates/backoffice/tsconfig.json'), '--noEmit'], {
    cwd: repoRoot,
    stdio: 'pipe',
  })

  // Verify placeholder substitution across custom light theme + custom icon package + custom origins
  const emitted = new Map(
    buildRunnableBackofficeAppFiles({
      brandName: 'Orbital Cloud',
      repoName: 'orbital',
      description: 'Orbital Console',
      defaultTheme: 'light',
      backofficeOrigin: 'https://bo.orbital.example',
      prodOrigin: 'https://orbital.example',
      iconPackageName: '@custom/icons',
      iconImportSource: '@custom/icons',
      vercelDedupeBuilds: true,
      shadcn: createDefaultShadcnConfiguration(),
    })
  )

  for (const [relPath, content] of emitted) {
    assert.equal(
      /__EGGY_BO_[A-Z0-9_]+__/.test(content),
      false,
      `Unresolved __EGGY_BO_*__ placeholder token leaked in ${relPath}`
    )
    assert.equal(
      content.includes('@author Muhammad Rendra'),
      false,
      `Internal repo author header leaked into customer-emitted file ${relPath}`
    )
  }

  assert.match(emitted.get('apps/backoffice/next.config.ts') ?? '', /optimizePackageImports:\s*\["@custom\/icons"\]/)
  assert.match(emitted.get('apps/backoffice/lib/site-config.ts') ?? '', /export const BRAND_NAME = "Orbital Cloud"/)
  assert.match(emitted.get('apps/backoffice/lib/site-config.ts') ?? '', /export const SITE_NAME = "Orbital Cloud Backoffice"/)
  assert.match(emitted.get('apps/backoffice/lib/site-config.ts') ?? '', /return "https:\/\/bo\.orbital\.example"/)
  assert.match(emitted.get('apps/backoffice/lib/site-config.ts') ?? '', /return "https:\/\/orbital\.example"/)
  assert.match(
    emitted.get('apps/backoffice/components/backoffice-console-shell.tsx') ?? '',
    /from '@custom\/icons'/
  )
  assert.match(
    emitted.get('apps/backoffice/app/layout.tsx') ?? '',
    /className="has-data-\[variant=inset\]:bg-sidebar"/
  )

  // Regression guard: literal '$&' and '$$' in brandName must not trigger String.replaceAll pattern expansion
  const dollarEmitted = new Map(
    buildRunnableBackofficeAppFiles({
      brandName: 'A$& $$ Co',
      repoName: 'dollar-co',
      description: 'Dollar Co',
      prodOrigin: 'https://dollar.example',
      shadcn: createDefaultShadcnConfiguration(),
    })
  )
  assert.match(
    dollarEmitted.get('apps/backoffice/lib/site-config.ts') ?? '',
    /export const BRAND_NAME = "A\$& \$\$ Co"/
  )
  assert.match(
    dollarEmitted.get('apps/backoffice/app/layout.tsx') ?? '',
    /description: "VPN-restricted operations console for A\$& \$\$ Co\."/
  )
})
