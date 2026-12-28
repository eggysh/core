/**
 * Copyright (c) 2026 Eggy
 * @author Muhammad Rendra <https://github.com/mnrendra>
 * @license MIT
 */
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { createDefaultUserConfiguration, generateAllConfigurationArtifacts } from '../../src/index.ts'

test('E2E: Compiled dist/ exports resolve cleanly across all declared package.json subpath exports', async () => {
  const thisDir = dirname(fileURLToPath(import.meta.url))
  const maybeRoot = resolve(thisDir, '../../..')
  const repoRoot = existsSync(join(maybeRoot, 'package.json'))
    ? maybeRoot
    : resolve(thisDir, '../../../..')

  const pkg = JSON.parse(readFileSync(join(repoRoot, 'package.json'), 'utf8')) as {
    exports: Record<string, { default: string }>
  }
  const exportEntries = Object.entries(pkg.exports)
  assert.ok(exportEntries.length >= 10, 'Expected at least 10 compiled package exports')

  for (const [subpath, target] of exportEntries) {
    const absFile = resolve(repoRoot, target.default)
    assert.equal(existsSync(absFile), true, `Missing compiled export '${subpath}' -> ${absFile}`)
    const mod = await import(pathToFileURL(absFile).href)
    assert.ok(mod && typeof mod === 'object', `Export '${subpath}' must resolve to a module object`)
  }
})

test('E2E: Scaffolded repository executes generated scripts/verify-security.mjs and .githooks/pre-commit in real Git', () => {
  const sandbox = mkdtempSync(join(tmpdir(), 'eggy-core-e2e-'))
  try {
    const cfg = {
      ...createDefaultUserConfiguration('cli'),
      owner: 'acme',
      repoName: 'e2e-cli-demo',
    }
    const artifacts = generateAllConfigurationArtifacts(cfg)
    for (const file of artifacts) {
      const full = join(sandbox, file.path)
      mkdirSync(dirname(full), { recursive: true })
      writeFileSync(full, file.content, 'utf8')
      if (file.path.startsWith('.githooks/')) {
        chmodSync(full, 0o755)
      }
    }

    const gitEnv = {
      ...process.env,
      GIT_CONFIG_NOSYSTEM: '1',
      GIT_CONFIG_GLOBAL: join(sandbox, 'empty.gitconfig'),
      GIT_AUTHOR_NAME: 'E2E Bot',
      GIT_AUTHOR_EMAIL: 'e2e@eggy.example',
      GIT_COMMITTER_NAME: 'E2E Bot',
      GIT_COMMITTER_EMAIL: 'e2e@eggy.example',
    }

    execFileSync('git', ['init', '-b', 'dev'], { cwd: sandbox, env: gitEnv, stdio: 'ignore' })
    execFileSync('git', ['config', 'core.hooksPath', '.githooks'], { cwd: sandbox, env: gitEnv })

    // Generated scripts/verify-security.mjs must pass cleanly on clean scaffold
    const secOut = execFileSync(process.execPath, ['scripts/verify-security.mjs'], {
      cwd: sandbox,
      env: gitEnv,
      encoding: 'utf8',
    })
    assert.match(secOut, /Security check verified cleanly/)

    // Pre-commit hook must block direct commits on protected `dev` branch
    writeFileSync(join(sandbox, 'hello.txt'), 'hi\n', 'utf8')
    execFileSync('git', ['add', 'hello.txt'], { cwd: sandbox, env: gitEnv })
    assert.throws(() => {
      execFileSync('git', ['commit', '-m', 'feat: direct commit on dev'], {
        cwd: sandbox,
        env: gitEnv,
        stdio: 'pipe',
      })
    })

    // Pre-push hook must exist and block direct pushes to `main` and SemVer tags `v*.*.*`
    const prePushHookPath = join(sandbox, '.githooks', 'pre-push')
    assert.equal(existsSync(prePushHookPath), true)
    assert.throws(() => {
      execFileSync('/bin/sh', [prePushHookPath], {
        cwd: sandbox,
        env: gitEnv,
        input: `refs/heads/main ${'a'.repeat(40)} refs/heads/main ${'0'.repeat(40)}\n`,
        stdio: ['pipe', 'pipe', 'pipe'],
      })
    })
    assert.throws(() => {
      execFileSync('/bin/sh', [prePushHookPath], {
        cwd: sandbox,
        env: gitEnv,
        input: `refs/tags/v1.0.0 ${'a'.repeat(40)} refs/tags/v1.0.0 ${'0'.repeat(40)}\n`,
        stdio: ['pipe', 'pipe', 'pipe'],
      })
    })
  } finally {
    rmSync(sandbox, { recursive: true, force: true })
  }
})

test('E2E: Compiled dist/blueprints/index.js emits runnable scripts/provision-backoffice.mjs passing --dry-run --json', async () => {
  const thisDir = dirname(fileURLToPath(import.meta.url))
  const maybeRoot = resolve(thisDir, '../../..')
  const repoRoot = existsSync(join(maybeRoot, 'package.json'))
    ? maybeRoot
    : resolve(thisDir, '../../../..')

  const blueprintsMod = (await import(
    pathToFileURL(resolve(repoRoot, 'dist/blueprints/index.js')).href
  )) as {
    buildBackofficeProvisionScriptMjs: (params: {
      brandName: string
      repoName: string
      backofficeOrigin?: string
    }) => string
  }

  const sandbox = mkdtempSync(join(tmpdir(), 'eggy-core-bo-provision-e2e-'))
  try {
    const scriptPath = join(sandbox, 'scripts', 'provision-backoffice.mjs')
    mkdirSync(dirname(scriptPath), { recursive: true })
    writeFileSync(
      scriptPath,
      blueprintsMod.buildBackofficeProvisionScriptMjs({
        brandName: 'Acme Cloud',
        repoName: 'acme-cloud',
        backofficeOrigin: 'https://backoffice.acme.example',
      }),
      'utf8'
    )
    const stdout = execFileSync(
      process.execPath,
      [scriptPath, '--email', 'owner@acme.example', '--dry-run', '--json'],
      { cwd: sandbox, encoding: 'utf8' }
    )
    const parsed = JSON.parse(stdout) as { ok: boolean; dryRun: boolean; ownerEmail: string }
    assert.equal(parsed.ok, true)
    assert.equal(parsed.dryRun, true)
    assert.equal(parsed.ownerEmail, 'owner@acme.example')
  } finally {
    rmSync(sandbox, { recursive: true, force: true })
  }
})
