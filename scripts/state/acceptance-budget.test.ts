// Acceptance has a round budget.
//
// G4 was the one gate with no bound on its rounds. Приёмка reran after every
// repair and stopped only when one disagreement survived two repairs, so a
// second round that found something different opened a cycle of its own — and
// each round is a whole blind reading over a running build, the most expensive
// reading in a run. A target revision now spends two rounds: the first, and one
// after the repair of what it found. A third needs the user's words; what the
// last round within budget finds goes to the отчёт and a question, not to
// repair. Each test below holds one of those exits shut, and the legal path
// open beside it.

import test from 'node:test';
import assert from 'node:assert/strict';

import { acceptanceRoundCeiling, validateStateTransition } from './closure.ts';
import {
  ACCEPTANCE_ROUND_BUDGET, type AcceptanceRound, type RepairDispatch, type VerificationDecisionV3,
} from './contract.ts';
import { asContract10, contract10State, controlledState, repairContract6State, v3Attempt } from './fixtures/verification.ts';
import { validateState } from './validate.ts';

type State = ReturnType<typeof contract10State>;

const minute = (value: number): string => `2026-09-29T09:${String(value).padStart(2, '0')}:00Z`;
const transition = (prior: unknown, next: unknown): string =>
  validateStateTransition(prior as State, next as State).map(item => `${item.field}: ${item.message}`).join('\n');
const messages = (state: unknown): string => validateState(state).map(item => `${item.field}: ${item.message}`).join('\n');

/** The closed delivery reopened in приёмка: target revision 1 with its passing round AR-1. */
function accepting(): State {
  const state = contract10State();
  state.lifecycle = 'active';
  delete state.outcome; delete state.finishedAt; delete state.result;
  state.dir = `${state.dir}--wip`;
  return state;
}

/** One more reading of revision `revision`, the same passing verdict as AR-1. */
function round(id: string, at: number, revision = 1): AcceptanceRound {
  const first = contract10State().verification!.acceptanceRounds[0]!;
  return { ...first, id, targetRevision: revision, performedAt: minute(at) };
}

/** `accepting()` with rounds AR-2 … AR-n appended: `count` rounds of revision 1 in all. */
function withRounds(count: number): State {
  const state = accepting();
  for (let index = 2; index <= count; index += 1) state.verification!.acceptanceRounds.push(round(`AR-${index}`, 19 + index));
  return state;
}

/** The user's words, recorded as a round-scoped `limit_increase`. */
function roundGrant(id: string, targetRevision: number, rounds: number, extra: Partial<VerificationDecisionV3> = {}): VerificationDecisionV3 {
  return { id, kind: 'limit_increase', authorizedBy: 'user', authorizedAt: minute(40),
    authorization: 'Давай ещё один круг приёмки, после того как поправишь меню', presentedFindingIds: [], presentedObligationIds: [],
    selectedFindingIds: [], selectedObligationIds: [], targetRevision, rounds, ...extra };
}

/** Append one decision to a state's verification record. */
function decide(state: State, decision: VerificationDecisionV3): State {
  state.verification!.decisions.push(decision);
  return state;
}

/** The repair-phase run, contract 10, whose current revision already spent `count` failing rounds. */
function repairingAfter(count: number): State {
  const state = asContract10(repairContract6State());
  state.gates[3]!.status = 'failed';
  const first = contract10State().verification!.acceptanceRounds[0]!;
  state.verification!.acceptanceRounds = Array.from({ length: count }, (_, index) => ({
    ...first, id: `AR-${index + 1}`, g4: 'failed' as const, findingIds: ['F-1'],
    requirementResults: { R01: 'failed' as const }, performedAt: minute(19 + index),
  }));
  return state;
}

/** Reserve a repair of F-1 for the durable dispatch ledger. */
function reservation(id = 'RDSP-1', attemptId = 'RA-1'): RepairDispatch {
  const { at, outcome: _outcome, ...proposal } = v3Attempt(attemptId, 'F-1', 'DF-1', minute(30));
  return { id, at, base: 'abcdef0', status: 'reserved', proposal };
}

function withLedger(state: State): State {
  state.verification!.repairDispatches = [];
  state.verification!.repairAccounting = { status: 'complete', reviewedAt: state.updatedAt!, evidenceIds: [], note: 'Fresh run' };
  return state;
}

test('the built-in acceptance budget is two rounds per target revision', () => {
  assert.equal(ACCEPTANCE_ROUND_BUDGET, 2);
  assert.equal(acceptanceRoundCeiling(accepting(), 1), 2);
});

test('a first and a second acceptance round publish as before', () => {
  const zero = accepting();
  zero.verification!.acceptanceRounds = [];
  zero.gates[3]!.status = 'pending';
  assert.equal(transition(zero, accepting()), '');
  assert.equal(transition(accepting(), withRounds(2)), '');
});

test('a third acceptance round for one target revision is refused without the user\'s grant', () => {
  assert.match(transition(withRounds(2), withRounds(3)), /target revision 1 holds 3 acceptance rounds over its budget of 2/);
});

test('the refusal says where the run goes instead of a third round', () => {
  assert.match(transition(withRounds(2), withRounds(3)),
    /stop on a question \(awaiting\.kind answer\) offering closed_with_exceptions .*stopped_incomplete, or one more round recorded as a limit_increase with targetRevision and rounds/);
});

test('two rounds appended in one write are counted as they first appear', () => {
  assert.match(transition(accepting(), withRounds(3)), /holds 3 acceptance rounds over its budget of 2/);
});

test('a superseding round is still a reading and counts toward the budget', () => {
  const next = withRounds(2);
  next.verification!.acceptanceRounds.push({ ...round('AR-3', 23), supersedes: 'AR-2' });
  assert.match(transition(withRounds(2), next), /holds 3 acceptance rounds over its budget of 2/);
});

test('a third round passes once the user\'s words grant one more', () => {
  const prior = decide(withRounds(2), roundGrant('D-1', 1, 1));
  const next = decide(withRounds(3), roundGrant('D-1', 1, 1));
  assert.equal(transition(prior, next), '');
});

test('the grant may be published in the same write as the round it allows', () => {
  const next = decide(withRounds(3), roundGrant('D-1', 1, 1));
  assert.equal(transition(withRounds(2), next), '');
});

test('after one grant a fourth round is refused until a second grant', () => {
  const prior = decide(withRounds(3), roundGrant('D-1', 1, 1));
  const fourth = decide(withRounds(4), roundGrant('D-1', 1, 1));
  assert.match(transition(prior, fourth), /holds 4 acceptance rounds over its budget of 3/);
  decide(fourth, roundGrant('D-2', 1, 1));
  assert.equal(transition(prior, fourth), '');
});

test('two grants for one revision add up', () => {
  const state = decide(decide(withRounds(2), roundGrant('D-1', 1, 1)), roundGrant('D-2', 1, 2));
  assert.equal(acceptanceRoundCeiling(state, 1), 5);
});

test('a scope amendment gives the new target revision its own two rounds', () => {
  const prior = withRounds(2);
  const next = withRounds(2);
  next.verification!.targetRevision = 2;
  next.verification!.decisions.push({ id: 'D-1', kind: 'scope_amendment', authorizedBy: 'user', authorizedAt: minute(41),
    authorization: 'Меню пусть открывается по клику, не по наведению', presentedFindingIds: [], presentedObligationIds: [],
    selectedFindingIds: [], selectedObligationIds: [], previousTargetRevision: 1, targetRevision: 2 });
  next.verification!.acceptanceRounds.push(round('AR-3', 42, 2));
  assert.doesNotMatch(transition(prior, next), /acceptance rounds over its budget/);
  assert.equal(acceptanceRoundCeiling(next, 2), 2);
});

test('a state the previous release published with a third round republishes while no round is appended', () => {
  const historical = withRounds(3);
  assert.equal(messages(historical), '');
  const republished = structuredClone(historical);
  republished.updatedAt = minute(45);
  assert.equal(transition(historical, republished), '');
});

test('a round grant before the budget is spent is refused', () => {
  const next = decide(accepting(), roundGrant('D-1', 1, 1));
  assert.match(transition(accepting(), next), /round grant D-1 raises revision 1 after 1 of its 2 rounds; a grant answers a spent budget/);
});

test('a round grant for a revision other than the one being accepted is refused', () => {
  const prior = withRounds(2);
  prior.verification!.targetRevision = 2;
  prior.verification!.decisions.push({ id: 'D-1', kind: 'scope_amendment', authorizedBy: 'user', authorizedAt: minute(41),
    authorization: 'Меню по клику', presentedFindingIds: [], presentedObligationIds: [],
    selectedFindingIds: [], selectedObligationIds: [], previousTargetRevision: 1, targetRevision: 2 });
  const next = decide(structuredClone(prior), roundGrant('D-2', 1, 1));
  assert.match(transition(prior, next), /round grant D-2 names target revision 1, but acceptance now reads revision 2/);
});

test('a round grant without the user\'s words or authority is refused', () => {
  const unsaid = decide(withRounds(2), roundGrant('D-1', 1, 1, { authorization: ' ' }));
  assert.match(messages(unsaid), /a round grant quotes the words the user said/);
  const orchestrator = decide(withRounds(2), roundGrant('D-1', 1, 1, { authorizedBy: 'orchestrator' }));
  assert.match(messages(orchestrator), /only the user grants acceptance another round/);
});

test('a round grant carries only targetRevision and rounds', () => {
  const mixed = decide(withRounds(2), roundGrant('D-1', 1, 1, { taskId: '01', attempts: 1 }));
  assert.match(messages(mixed), /a decision grants either a таск more restarts \(taskId, attempts\) or acceptance more rounds/);
  const budget = decide(withRounds(2), roundGrant('D-1', 1, 1, { previousLimits: { perFinding: 2, total: 8 }, limits: { perFinding: 2, total: 9 } }));
  assert.match(messages(budget), /a round grant carries targetRevision and rounds only/);
  const amendment = decide(withRounds(2), roundGrant('D-1', 1, 1, { previousTargetRevision: 1 }));
  assert.match(messages(amendment), /a round grant carries targetRevision and rounds only/);
});

test('a round grant names a revision that exists and a whole number of rounds', () => {
  for (const revision of [0, 2]) {
    assert.match(messages(decide(withRounds(2), roundGrant('D-1', revision, 1))), /a round grant names the target revision whose acceptance budget it raises, 1 to 1/);
  }
  for (const rounds of [0, 1.5, -1]) {
    assert.match(messages(decide(withRounds(2), roundGrant('D-1', 1, rounds))), /rounds must be a whole number of acceptance rounds, 1 or more/);
  }
});

test('a well-formed round grant validates as a state', () => {
  assert.equal(messages(decide(withRounds(2), roundGrant('D-1', 1, 1))), '');
});

test('what the second round finds is not sent to repair', () => {
  const prior = repairingAfter(2);
  const next = repairingAfter(2);
  next.verification!.repairAttempts.push(v3Attempt('RA-1', 'F-1', 'DF-1', minute(30)));
  assert.match(transition(prior, next), /RA-1 sends F-1 to repair after target revision 1 spent 2 of its 2 acceptance rounds/);
});

test('a repair reserved after the second round is refused at reservation', () => {
  const prior = withLedger(repairingAfter(2));
  const next = withLedger(repairingAfter(2));
  next.verification!.repairDispatches = [reservation()];
  assert.match(transition(prior, next), /RDSP-1 sends F-1 to repair after target revision 1 spent 2 of its 2 acceptance rounds/);
});

test('a disagreement found in round two leaves the run publishable on a question', () => {
  const prior = repairingAfter(2);
  const next = repairingAfter(2);
  next.awaiting = { kind: 'answer', since: minute(31), note: 'G4: второй круг приёмки нашёл 1 расхождение — как закрываем?' };
  assert.equal(transition(prior, next), '');
  assert.equal(messages(next), '');
});

test('what the first round finds goes to repair as before', () => {
  const prior = repairingAfter(1);
  const next = repairingAfter(1);
  next.verification!.repairAttempts.push(v3Attempt('RA-1', 'F-1', 'DF-1', minute(30)));
  assert.equal(transition(prior, next), '');
});

test('a repair before any acceptance round is untouched by the budget', () => {
  const prior = repairingAfter(0);
  prior.gates[3]!.status = 'pending';
  const next = structuredClone(prior);
  next.verification!.repairAttempts.push(v3Attempt('RA-1', 'F-1', 'DF-1', minute(30)));
  assert.equal(transition(prior, next), '');
});

test('the user\'s grant reopens repair after the second round', () => {
  const prior = decide(repairingAfter(2), roundGrant('D-1', 1, 1));
  const next = decide(repairingAfter(2), roundGrant('D-1', 1, 1));
  next.verification!.repairAttempts.push(v3Attempt('RA-1', 'F-1', 'DF-1', minute(30)));
  assert.equal(transition(prior, next), '');
});

test('an attempt settling a repair reserved before the budget was spent is not refused again', () => {
  const prior = withLedger(repairingAfter(2));
  prior.verification!.repairDispatches = [{ ...reservation(), status: 'dispatched' }];
  const next = structuredClone(prior);
  next.verification!.repairAttempts.push(v3Attempt('RA-1', 'F-1', 'DF-1', minute(30)));
  assert.doesNotMatch(transition(prior, next), /acceptance rounds/);
});

test('a total-budget raise and a task raise are not read as round grants', () => {
  const base = { kind: 'limit_increase' as const, authorizedBy: 'user', authorizedAt: minute(40), presentedFindingIds: [],
    presentedObligationIds: [], selectedFindingIds: [], selectedObligationIds: [] };
  const task = decide(withRounds(2), { ...base, id: 'D-1', authorization: 'Добавь попытку меню', taskId: '01', attempts: 1 });
  const budget = decide(withRounds(2), { ...base, id: 'D-1', authorization: 'Подними общий лимит до девяти',
    previousLimits: { perFinding: 2, total: 8 }, limits: { perFinding: 2, total: 9 }, forecast: 'Закроется меню' });
  for (const state of [task, budget]) {
    assert.equal(acceptanceRoundCeiling(state, 1), 2);
    assert.doesNotMatch(messages(state), /round grant|rounds must/);
  }
  // Read by the total-budget branch, which asks for its strategy review: proof the
  // raise reached that branch and not the round-grant one.
  assert.match(messages(budget), /a limit raise answers a request_limit strategy review/);
});

test('below contract 6 a third round publishes, where no grant exists', () => {
  const prior = controlledState();
  const first = prior.verification!.acceptanceRounds[0];
  if (!first) return;
  prior.verification!.acceptanceRounds.push({ ...first, id: 'AR-2', performedAt: minute(21) });
  const next = structuredClone(prior);
  next.verification!.acceptanceRounds.push({ ...first, id: 'AR-3', performedAt: minute(22) });
  assert.doesNotMatch(transition(prior, next), /acceptance rounds over its budget/);
});
