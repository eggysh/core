/**
 * Copyright (c) 2026 Eggy
 * @author Muhammad Rendra <https://github.com/mnrendra>
 * @license MIT
 */
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { ESLint } from 'eslint'

function resolveCoreRoot(): string {
  let cur = dirname(fileURLToPath(import.meta.url))
  for (let i = 0; i < 6; i += 1) {
    if (existsSync(join(cur, 'package.json'))) return cur
    cur = resolve(cur, '..')
  }
  return process.cwd()
}

const CORE_ROOT = resolveCoreRoot()

test('PR-Q1 H-24 & H-26: @eggysh/core ESLint enforces TypeScript AST rules and eggy/SECRET_ENV_POLICY.md canonical link resolves', async () => {
  const eslint = new ESLint({ cwd: CORE_ROOT })

  const badResults = await eslint.lintText(
    [
      'const unusedSecretCounter = 99',
      'enum DuplicateCode { First = "a", Second = "a" }',
      'const maybeObj: { nested?: { id?: string } } = {}',
      'export const badChain = maybeObj?.nested?.id!',
      'export const firstCode = DuplicateCode.First',
    ].join('\n'),
    { filePath: join(CORE_ROOT, 'src/__eslint_probe__.ts') }
  )
  const ruleIds = new Set((badResults[0]?.messages ?? []).map((m) => m.ruleId))
  assert.ok(ruleIds.has('no-unused-vars'), `Expected no-unused-vars in ${[...ruleIds].join(', ')}`)
  assert.ok(
    ruleIds.has('@typescript-eslint/no-duplicate-enum-values'),
    `Expected @typescript-eslint/no-duplicate-enum-values in ${[...ruleIds].join(', ')}`
  )
  assert.ok(
    ruleIds.has('@typescript-eslint/no-non-null-asserted-optional-chain'),
    `Expected @typescript-eslint/no-non-null-asserted-optional-chain in ${[...ruleIds].join(', ')}`
  )

  const cleanTypeOnly = await eslint.lintText(
    [
      'import type { EggyProjectType } from "./enums/index.ts"',
      'export class SampleErr extends Error { constructor(public readonly status = 400) { super("e") } }',
      'export function accept(_ignored: string): EggyProjectType { return "fullstack" }',
    ].join('\n'),
    { filePath: join(CORE_ROOT, 'src/__eslint_clean_probe__.ts') }
  )
  assert.deepEqual(cleanTypeOnly[0]?.messages ?? [], [])

  const policy = readFileSync(join(CORE_ROOT, 'eggy/SECRET_ENV_POLICY.md'), 'utf8')
  assert.ok(policy.includes('../src/blueprints/secret-env-policy.ts'))
  assert.equal(existsSync(resolve(CORE_ROOT, 'eggy', '../src/blueprints/secret-env-policy.ts')), true)
})
