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

test('PR-Q1 H-24 & H-26: @eggysh/core ESLint enforces TypeScript AST rules across .ts/.tsx and eggy/SECRET_ENV_POLICY.md canonical link resolves', async () => {
  const eslint = new ESLint({ cwd: CORE_ROOT })

  const badResults = await eslint.lintText(
    [
      'const unusedSecretCounter = 99',
      'enum DuplicateCode { Auto, First = "a", Second = `a`, NegA = -1, NegB = -1 }',
      'const maybeObj: { nested?: { id?: string } } = {}',
      'const nonNullVal: string | null = "ok"',
      'export const badExtra = nonNullVal!!',
      'export const badChain = maybeObj?.nested?.id!',
      'export const badAsConstStr = "fixed" as "fixed"',
      'export const badAsConstNum = 42 as 42',
      'export const firstCode = DuplicateCode.First',
    ].join('\n'),
    { filePath: join(CORE_ROOT, 'src/__eslint_probe__.ts') }
  )
  const messages = badResults[0]?.messages ?? []
  const ruleIds = new Set(messages.map((m) => m.ruleId))
  assert.ok(ruleIds.has('no-unused-vars'), `Expected no-unused-vars in ${[...ruleIds].join(', ')}`)
  assert.ok(ruleIds.has('@typescript-eslint/no-duplicate-enum-values'))
  assert.equal(
    messages.filter((m) => m.ruleId === '@typescript-eslint/no-duplicate-enum-values').length,
    2
  )
  assert.ok(ruleIds.has('@typescript-eslint/no-extra-non-null-assertion'))
  assert.ok(ruleIds.has('@typescript-eslint/no-non-null-asserted-optional-chain'))
  assert.ok(ruleIds.has('@typescript-eslint/prefer-as-const'))

  const cleanTs = await eslint.lintText(
    [
      'import type { EggyProjectType } from "./enums/index.ts"',
      'const runtimeSeed = { mode: "strict" }',
      'namespace QualifiedNs { export interface InnerContract { ok: boolean } }',
      'interface BaseContract { id: string }',
      'interface ExtendedContract extends BaseContract { kind: EggyProjectType }',
      'const makeDynamicBase = () => class {}',
      'class BaseModel {}',
      'class DerivedModel extends BaseModel implements QualifiedNs.InnerContract {',
      '  ok = true',
      '  constructor(public readonly code: number, public readonly status = 400) { super() }',
      '}',
      'class DynamicDerived extends makeDynamicBase() {}',
      'type SeedShape = typeof runtimeSeed',
      'function localHelper(_ignored: ExtendedContract, _seed: SeedShape): DerivedModel {',
      '  void DynamicDerived',
      '  return new DerivedModel(1)',
      '}',
      'export { localHelper }',
    ].join('\n'),
    { filePath: join(CORE_ROOT, 'src/__eslint_clean_probe__.ts') }
  )
  assert.deepEqual(cleanTs[0]?.messages ?? [], [])

  const cleanTsx = await eslint.lintText(
    [
      'function StandaloneBadge() { return null }',
      'const UiSuite = { Item: () => null }',
      'export function RenderProbe() {',
      '  return <div><StandaloneBadge /><UiSuite.Item /></div>',
      '}',
    ].join('\n'),
    { filePath: join(CORE_ROOT, 'templates/backoffice/__eslint_tsx_probe__.tsx') }
  )
  assert.deepEqual(cleanTsx[0]?.messages ?? [], [])

  const policy = readFileSync(join(CORE_ROOT, 'eggy/SECRET_ENV_POLICY.md'), 'utf8')
  assert.ok(policy.includes('../src/blueprints/secret-env-policy.ts'))
  assert.equal(existsSync(resolve(CORE_ROOT, 'eggy', '../src/blueprints/secret-env-policy.ts')), true)
})
