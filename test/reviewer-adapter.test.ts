/**
 * Copyright (c) 2026 Eggy
 * @author Muhammad Rendra <https://github.com/mnrendra>
 * @license MIT
 */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { classifyReviewerFindingSeverity, evaluateUniversalPrReviewGate, getReviewerTriggerCommand, hasReviewerConfigPathInChangedFiles, isVerifiedReviewerBotActor, parseReviewerProvidersInput } from '../src/index.ts'

test('3-signal UniversalReviewerAdapter evaluates COMMENTED bots, anti-spoofing, minor filtering, and human CHANGES_REQUESTED', () => {
  assert.deepEqual(parseReviewerProvidersInput('coderabbit,cursor'), ['coderabbit', 'cursor'])
  assert.equal(getReviewerTriggerCommand('gemini'), '/gemini review')
  assert.equal(isVerifiedReviewerBotActor({ login: 'coderabbitai[bot]', type: 'Bot' }), true)
  assert.equal(isVerifiedReviewerBotActor({ login: 'coderabbitai[bot]', type: 'User' }), false)
  assert.equal(isVerifiedReviewerBotActor({ login: 'github-actions[bot]', type: 'Bot' }), false)
  assert.equal(hasReviewerConfigPathInChangedFiles(['src/index.ts', 'greptile.json']), true)
  assert.equal(hasReviewerConfigPathInChangedFiles(['src/index.ts']), false)

  const cleanCursor = evaluateUniversalPrReviewGate({
    providers: ['cursor'], headSha: 'abc1234', readyAfterIso: '2026-12-31T00:00:00Z',
    checkRuns: [{ name: 'Cursor Bugbot', appSlug: 'cursor', status: 'completed', conclusion: 'success' }],
    reviews: [{ author: { login: 'cursor[bot]', type: 'Bot' }, state: 'COMMENTED', submittedAt: '2026-12-31T00:01:00Z', commitId: 'abc1234' }],
    threads: [{ id: 't_res', path: 'src/auth.ts', line: 42, isResolved: true, author: { login: 'cursor[bot]', type: 'Bot' }, body: 'Fixed check' }],
  })
  assert.equal(cleanCursor.outcome, 'passed')
  assert.equal(cleanCursor.resolvedFileMemory[0]?.path, 'src/auth.ts')

  const geminiBlocked = evaluateUniversalPrReviewGate({
    providers: ['gemini'], readyAfterIso: '2026-12-31T00:00:00Z',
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
    providers: ['none'], reviews: [{ author: { login: 'maintainer', type: 'User' }, state: 'CHANGES_REQUESTED', submittedAt: '2026-12-31T00:03:00Z' }],
  })
  assert.equal(humanBlocked.outcome, 'changes_requested')
  assert.deepEqual(humanBlocked.changesRequestedBy, ['maintainer'])

  const pendingGreptile = evaluateUniversalPrReviewGate({
    providers: ['greptile'], readyAfterIso: '2026-12-31T00:05:00Z',
    checkRuns: [{ name: 'Greptile Review', status: 'in_progress', conclusion: null }],
  })
  assert.equal(pendingGreptile.outcome, 'pending')

  const claudeCommentDone = evaluateUniversalPrReviewGate({
    providers: ['claude'],
    readyAfterIso: '2026-12-31T00:00:00Z',
    comments: [{ author: { login: 'claude', typename: 'Bot' }, createdAt: '2026-12-31T00:04:00Z', body: 'Review summary: No issues found.' }],
    threads: [
      { id: 't_out', path: 'src/a.ts', isResolved: false, isOutdated: true, author: { login: 'claude[bot]', type: 'Bot' }, body: '[P0] outdated' },
      { id: 't_bot_skip', path: 'src/a.ts', isResolved: false, author: { login: 'codecov[bot]', type: 'Bot' }, body: 'coverage' },
      { id: 't_other_prov', path: 'src/a.ts', isResolved: false, author: { login: 'cursor[bot]', type: 'Bot' }, body: 'bug' },
      { id: 't_nit', path: 'src/a.ts', isResolved: false, author: { login: 'claude[bot]', type: 'Bot' }, body: '<!-- meta --> 🧹 Nitpick: style' },
    ],
  })
  assert.equal(claudeCommentDone.outcome, 'passed')
  assert.equal(claudeCommentDone.ignoredMinorCount, 1)

  // Reject different appSlug, stale headSha/attempt check runs, PENDING reviews (submittedAt: null), and "Review in progress" comments
  const rerunAndGuards = evaluateUniversalPrReviewGate({
    providers: ['coderabbit'],
    headSha: 'head2',
    checkRuns: [
      { name: 'CodeRabbit', appSlug: 'github-actions', headSha: 'head2', status: 'completed', conclusion: 'success' },
      { name: 'CodeRabbit', appSlug: 'coderabbitai', headSha: 'head1', status: 'completed', conclusion: 'failure' },
    ],
    reviews: [{ author: { login: 'coderabbitai[bot]', type: 'Bot' }, state: 'PENDING', commitId: 'head2', submittedAt: null }],
    comments: [{ author: { login: 'coderabbitai[bot]', type: 'Bot' }, createdAt: '2026-12-31T00:05:00Z', body: 'Review in progress. Please wait.' }],
  })
  assert.equal(rerunAndGuards.outcome, 'pending')

  const rerunPassed = evaluateUniversalPrReviewGate({
    providers: ['coderabbit'],
    headSha: 'head2',
    checkRuns: [
      { id: 20, name: 'CodeRabbit', appSlug: 'coderabbitai', headSha: 'head2', startedAt: '2026-12-31T00:02:00Z', status: 'completed', conclusion: 'success' },
      { id: 10, name: 'CodeRabbit', appSlug: 'coderabbitai', headSha: 'head2', startedAt: '2026-12-31T00:01:00Z', status: 'completed', conclusion: 'failure' },
    ],
  })
  assert.equal(rerunPassed.outcome, 'passed')
  assert.equal(evaluateUniversalPrReviewGate({ providers: ['coderabbit'], checkRuns: [{ id: '2', name: 'CodeRabbit', appSlug: 'coderabbitai', status: 'completed', conclusion: 'success' }, { id: '1', name: 'CodeRabbit', appSlug: 'coderabbitai', status: 'completed', conclusion: 'failure' }] }).outcome, 'passed')
  assert.equal(evaluateUniversalPrReviewGate({ providers: ['coderabbit'], checkRuns: [{ name: 'CodeRabbit', appSlug: 'coderabbitai', status: 'in_progress', conclusion: null }, { name: 'CodeRabbit', appSlug: 'coderabbitai', status: 'completed', conclusion: 'success' }] }).outcome, 'pending')
  assert.equal(evaluateUniversalPrReviewGate({ providers: ['coderabbit'], checkRuns: [{ name: 'CodeRabbit', appSlug: 'coderabbitai', status: 'completed', conclusion: 'failure' }, { name: 'CodeRabbit', appSlug: 'coderabbitai', status: 'completed', conclusion: 'success' }] }).outcome, 'changes_requested')

  // Actionable Critical/Major findings inside COMMENTED review body or completed current-head bot comment block the gate
  const bodyMajorBlocked = evaluateUniversalPrReviewGate({
    providers: ['coderabbit'], headSha: 'head2',
    reviews: [{ author: { login: 'coderabbitai[bot]', type: 'Bot' }, state: 'COMMENTED', commitId: 'head2', submittedAt: '2026-12-31T00:06:00Z', body: '🔴 Critical: SQLi outside diff' }],
    comments: [
      { author: { login: 'maintainer', type: 'User' }, authorAssociation: 'OWNER', createdAt: '2026-12-31T00:05:30Z', body: '@coderabbitai review\n<!-- eggy-push-review:head2 -->' },
      { author: { login: 'coderabbitai[bot]', type: 'Bot' }, createdAt: '2026-12-31T00:06:00Z', body: 'Review summary: 🟠 Major issue outside diff' },
    ],
  })
  assert.equal(bodyMajorBlocked.outcome, 'changes_requested')
  assert.equal(bodyMajorBlocked.blockingFindings[0]?.severity, 'critical')
  assert.equal(bodyMajorBlocked.blockingFindings[1]?.threadId, 'comment-body:coderabbit:1')

  // HTML <img alt="Major|Critical|Minor|Trivial"> severity markers are preserved (never downgraded to minor)
  assert.equal(classifyReviewerFindingSeverity('coderabbit', '<img alt="Major" src="https://example.com/major.svg"> Incorrect return value').blocking, true)
  assert.equal(classifyReviewerFindingSeverity('coderabbit', '<img alt="Critical" src="https://example.com/crit.svg"> RCE vector').severity, 'critical')
  assert.equal(classifyReviewerFindingSeverity('coderabbit', '<img alt="Minor" src="https://example.com/minor.svg"> Rename local').blocking, false)
  assert.equal(classifyReviewerFindingSeverity('coderabbit', '<img alt="Nitpick" src="https://example.com/nit.svg"> Formatting').severity, 'trivial')

  // Draft-phase skipped or pre-readyAfterIso check runs never satisfy post-Ready completion
  const staleDraftSkip = evaluateUniversalPrReviewGate({
    providers: ['coderabbit'],
    headSha: 'abc1234567890abcdef1234567890abcdef12345',
    readyAfterIso: '2026-12-31T00:10:00Z',
    checkRuns: [
      { id: 1, name: 'CodeRabbit', appSlug: 'coderabbitai', headSha: 'abc1234567890abcdef1234567890abcdef12345', completedAt: '2026-12-31T00:05:00Z', status: 'completed', conclusion: 'skipped' },
      { id: 2, name: 'CodeRabbit', appSlug: 'coderabbitai', headSha: 'abc1234567890abcdef1234567890abcdef12345', completedAt: '2026-12-31T00:08:00Z', status: 'completed', conclusion: 'success' },
      { id: 3, name: 'CodeRabbit', appSlug: 'coderabbitai', headSha: 'abc1234567890abcdef1234567890abcdef12345', completedAt: '2026-12-31T00:11:00Z', status: 'completed', conclusion: 'skipped' },
    ],
  })
  assert.equal(staleDraftSkip.outcome, 'pending')

  // Stale PR-wide bot comment from head A does NOT complete head B; post-trigger or SHA-referenced comment DOES complete head B
  const headB = 'b222222222222222222222222222222222222222'
  const staleHeadAComment = evaluateUniversalPrReviewGate({
    providers: ['gemini'],
    headSha: headB,
    comments: [
      { author: { login: 'maintainer', type: 'User' }, authorAssociation: 'OWNER', createdAt: '2026-12-31T00:01:00Z', body: '/gemini review\n<!-- eggy-push-review:a111111111111111111111111111111111111111 -->' },
      { author: { login: 'gemini-code-assist[bot]', type: 'Bot' }, createdAt: '2026-12-31T00:02:00Z', body: 'Review complete: no issues found.' },
      { author: { login: 'stranger', type: 'User' }, authorAssociation: 'NONE', isTrustedTrigger: false, createdAt: '2026-12-31T00:03:00Z', body: `/gemini review\n<!-- eggy-push-review:${headB} -->` },
    ],
  })
  assert.equal(staleHeadAComment.outcome, 'pending')

  const headBTriggeredDone = evaluateUniversalPrReviewGate({
    providers: ['gemini'],
    headSha: headB,
    comments: [
      { author: { login: 'maintainer', type: 'User' }, isTrustedTrigger: true, createdAt: '2026-12-31T00:04:00Z', body: `/gemini review\n<!-- eggy-watch-review:${headB} -->` },
      { author: { login: 'gemini-code-assist[bot]', type: 'Bot' }, createdAt: '2026-12-31T00:05:00Z', body: 'Review complete: no issues found.' },
    ],
  })
  assert.equal(headBTriggeredDone.outcome, 'passed')

  const headBShaReferencedDone = evaluateUniversalPrReviewGate({
    providers: ['claude'],
    headSha: headB,
    comments: [
      { author: { login: 'claude[bot]', type: 'Bot' }, createdAt: '2026-12-31T00:06:00Z', body: 'Review complete for b222222: no issues found.' },
    ],
  })
  assert.equal(headBShaReferencedDone.outcome, 'passed')

  // Fail-closed trigger trust: third-party NONE bots or missing authorAssociation without isTrustedTrigger===true never count as triggers
  const noneBotTriggerIgnored = evaluateUniversalPrReviewGate({
    providers: ['gemini'],
    headSha: headB,
    comments: [
      { author: { login: 'random-bot[bot]', type: 'Bot' }, authorAssociation: 'NONE', createdAt: '2026-12-31T00:07:00Z', body: `/gemini review\n<!-- eggy-push-review:${headB} -->` },
      { author: { login: 'gemini-code-assist[bot]', type: 'Bot' }, createdAt: '2026-12-31T00:08:00Z', body: 'Review complete: no issues found.' },
    ],
  })
  assert.equal(noneBotTriggerIgnored.outcome, 'pending')

  const unattributedTriggerIgnored = evaluateUniversalPrReviewGate({
    providers: ['gemini'],
    headSha: headB,
    comments: [
      { author: { login: 'unknown-actor', type: 'User' }, createdAt: '2026-12-31T00:07:00Z', body: `/gemini review\n<!-- eggy-push-review:${headB} -->` },
      { author: { login: 'gemini-code-assist[bot]', type: 'Bot' }, createdAt: '2026-12-31T00:08:00Z', body: 'Review complete: no issues found.' },
    ],
  })
  assert.equal(unattributedTriggerIgnored.outcome, 'pending')

  const ownerTriggerPreservesMajorDespiteLaterNoneBot = evaluateUniversalPrReviewGate({
    providers: ['gemini'],
    headSha: headB,
    checkRuns: [{ name: 'Gemini Code Assist', appSlug: 'gemini-code-assist', headSha: headB, status: 'completed', conclusion: 'success' }],
    comments: [
      { author: { login: 'maintainer', type: 'User' }, authorAssociation: 'OWNER', createdAt: '2026-12-31T00:01:00Z', body: `/gemini review\n<!-- eggy-push-review:${headB} -->` },
      { author: { login: 'gemini-code-assist[bot]', type: 'Bot' }, createdAt: '2026-12-31T00:02:00Z', body: 'Review summary: 🟠 Major issue found' },
      { author: { login: 'spoof-bot[bot]', type: 'Bot' }, authorAssociation: 'NONE', createdAt: '2026-12-31T00:03:00Z', body: `<!-- eggy-push-review:${headB} -->` },
    ],
  })
  assert.equal(ownerTriggerPreservesMajorDespiteLaterNoneBot.outcome, 'changes_requested')

  const failedCheckAndCrit = evaluateUniversalPrReviewGate({
    providers: ['coderabbit'],
    checkRuns: [{ name: 'CodeRabbit', status: 'completed', conclusion: 'failure' }],
    reviews: [
      { author: { login: 'reviewer1', type: 'User' }, state: 'CHANGES_REQUESTED' },
      { author: { login: 'reviewer1', type: 'User' }, state: 'COMMENTED' },
    ],
    threads: [
      { id: 't_crit', path: 'src/x.ts', isResolved: false, author: { login: 'coderabbitai[bot]', type: 'Bot' }, body: `🔴 Critical <!-- c --> ${'x'.repeat(240)} <!-- unclosed` },
      { id: 't_human', path: 'src/y.ts', isResolved: false, author: { login: 'alice', type: 'User' }, body: 'Please guard null' },
    ],
  })
  assert.equal(failedCheckAndCrit.outcome, 'changes_requested')
  assert.equal(failedCheckAndCrit.blockingFindings.length, 2)

  assert.deepEqual(parseReviewerProvidersInput(null), ['coderabbit'])
  assert.deepEqual(parseReviewerProvidersInput(''), ['coderabbit'])
  assert.throws(() => parseReviewerProvidersInput(['coderabbit', 'none']), /cannot be combined/)
  assert.equal(getReviewerTriggerCommand('none'), '')
  assert.equal(isVerifiedReviewerBotActor(null), false)
  assert.equal(classifyReviewerFindingSeverity('coderabbit', '🟡 Minor').blocking, false)
  assert.equal(classifyReviewerFindingSeverity('coderabbit', '🟠 Major').blocking, true)
  assert.equal(classifyReviewerFindingSeverity('claude', 'Potential SQL injection here').blocking, true)
  assert.equal(classifyReviewerFindingSeverity('claude', 'Looks clean overall').blocking, false)
})
