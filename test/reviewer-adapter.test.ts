/**
 * Copyright (c) 2026 Eggy
 * @author Muhammad Rendra <https://github.com/mnrendra>
 * @license MIT
 */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  classifyReviewerFindingSeverity,
  evaluateUniversalPrReviewGate,
  getReviewerTriggerCommand,
  hasReviewerConfigPathInChangedFiles,
  isVerifiedReviewerBotActor,
  parseReviewerProvidersInput,
} from '../src/index.ts'

test('3-signal UniversalReviewerAdapter evaluates COMMENTED bots, anti-spoofing, minor filtering, and human CHANGES_REQUESTED', () => {
  assert.deepEqual(parseReviewerProvidersInput('coderabbit,cursor'), ['coderabbit', 'cursor'])
  assert.equal(getReviewerTriggerCommand('gemini'), '/gemini review')
  assert.equal(isVerifiedReviewerBotActor({ login: 'coderabbitai[bot]', type: 'Bot' }), true)
  assert.equal(isVerifiedReviewerBotActor({ login: 'coderabbitai[bot]', type: 'User' }), false)
  assert.equal(isVerifiedReviewerBotActor({ login: 'github-actions[bot]', type: 'Bot' }), false)
  assert.equal(hasReviewerConfigPathInChangedFiles(['src/index.ts', 'greptile.json']), true)
  assert.equal(hasReviewerConfigPathInChangedFiles(['src/index.ts']), false)

  const cleanCursor = evaluateUniversalPrReviewGate({
    providers: ['cursor'],
    headSha: 'abc1234',
    readyAfterIso: '2026-12-31T00:00:00Z',
    checkRuns: [{ name: 'Cursor Bugbot', appSlug: 'cursor', status: 'completed', conclusion: 'success' }],
    reviews: [{ author: { login: 'cursor[bot]', type: 'Bot' }, state: 'COMMENTED', submittedAt: '2026-12-31T00:01:00Z', commitId: 'abc1234' }],
    threads: [{ id: 't_res', path: 'src/auth.ts', line: 42, isResolved: true, author: { login: 'cursor[bot]', type: 'Bot' }, body: 'Fixed check' }],
  })
  assert.equal(cleanCursor.outcome, 'passed')
  assert.equal(cleanCursor.resolvedFileMemory[0]?.path, 'src/auth.ts')

  const geminiBlocked = evaluateUniversalPrReviewGate({
    providers: ['gemini'],
    readyAfterIso: '2026-12-31T00:00:00Z',
    reviews: [{ author: { login: 'gemini-code-assist[bot]', type: 'Bot' }, state: 'COMMENTED', submittedAt: '2026-12-31T00:02:00Z' }],
    threads: [
      { id: 't_med', path: 'src/ui.tsx', line: 10, isResolved: false, author: { login: 'gemini-code-assist[bot]', type: 'Bot' }, body: '![medium](https://www.gstatic.com/m.svg) Rename variable.' },
      { id: 't_high', path: 'src/db.ts', line: 88, isResolved: false, author: { login: 'gemini-code-assist[bot]', type: 'Bot' }, body: '![high](https://www.gstatic.com/h.svg) Missing tenant WHERE clause.' },
    ],
  })
  assert.equal(geminiBlocked.outcome, 'changes_requested')
  assert.equal(geminiBlocked.ignoredMinorCount, 1)
  assert.equal(geminiBlocked.blockingFindings[0]?.threadId, 't_high')

  const humanBlocked = evaluateUniversalPrReviewGate({
    providers: ['none'],
    reviews: [{ author: { login: 'maintainer', type: 'User' }, state: 'CHANGES_REQUESTED', submittedAt: '2026-12-31T00:03:00Z' }],
  })
  assert.equal(humanBlocked.outcome, 'changes_requested')
  assert.deepEqual(humanBlocked.changesRequestedBy, ['maintainer'])

  const pendingGreptile = evaluateUniversalPrReviewGate({
    providers: ['greptile'],
    readyAfterIso: '2026-12-31T00:05:00Z',
    checkRuns: [{ name: 'Greptile Review', status: 'in_progress', conclusion: null }],
  })
  assert.equal(pendingGreptile.outcome, 'pending')
  assert.equal(classifyReviewerFindingSeverity('coderabbit', '🟡 Minor').blocking, false)
  assert.equal(classifyReviewerFindingSeverity('coderabbit', '🟠 Major').blocking, true)
})
