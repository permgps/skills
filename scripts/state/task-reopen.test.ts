// A failed таск flies again only on the user's word.
//
// The source of this rule reports one таск restarted five times over 8½ hours
// of a 19-hour run, each attempt ending in a written «STOP» and then the next
// attempt. Here the retry ceiling of `phases/8-repair.md` was prose: the state
// checked `retries` only as a count, a counter could go down between two
// publishes, and a `failed` таск could go back to `running` with nothing
// recorded. Each test below holds one of those exits shut, and the legal path
// open beside it.

import test from 'node:test';
import assert from 'node:assert/strict';

import { taskRetryCeiling, validateStateTransition } from './closure.ts';
import { TASK_RETRY_CEILING, type TaskEntry, type VerificationDecisionV3 } from './contract.ts';
import { activeContract10State, activeContract6State, controlledState } from './fixtures/verification.ts';
import { validateState } from './validate.ts';

type State = ReturnType<typeof activeContract10State>;

const minute = (value: number): string => `2026-09-29T11:${String(value).padStart(2, '0')}:00Z`;
const transition = (prior: unknown, next: unknown): string =>
  validateStateTransition(prior as State, next as State).map(item => `${item.field}: ${item.message}`).join('\n');
const messages = (state: unknown): string => validateState(state).map(item => `${item.field}: ${item.message}`).join('\n');

/** The contract-10 build with task 01 in the status and counters given. */
function withTask(patch: Partial<TaskEntry>): State {
  const state = activeContract10State();
  state.tasks[0] = { ...state.tasks[0]!, ...patch };
  return state;
}

/** Task 01 spent both restarts and is failed: the moment the run asks the user. */
const failedTask = (): State => withTask({ status: 'failed', retries: 2, repairs: 1 });

/** The user's words, recorded as a task-scoped `limit_increase`. */
function taskRaise(id: string, taskId: string, attempts: number, extra: Partial<VerificationDecisionV3> = {}): VerificationDecisionV3 {
  return { id, kind: 'limit_increase', authorizedBy: 'user', authorizedAt: minute(30),
    authorization: 'Давай ещё одну попытку для меню, но через CSS hover', presentedFindingIds: [], presentedObligationIds: [],
    selectedFindingIds: [], selectedObligationIds: [], taskId, attempts, ...extra };
}

/** A таск cut after the plan, by a late addition or a re-cut. */
function lateTask(id: string, requirementIds: string[]): TaskEntry {
  return { id, title: 'Late addition', requirementIds, status: 'queued', blockedBy: [], wave: 2, zone: [`src/late-${id}`],
    retries: 0, repairs: 0, handoffs: 0, files: [], commits: [], model: 'standard' };
}

test('the built-in retry ceiling is two restarts', () => {
  assert.equal(TASK_RETRY_CEILING, 2);
  assert.equal(taskRetryCeiling(failedTask(), '01'), 2);
});

test('a third retry without the user\'s word is refused at publish', () => {
  const prior = withTask({ status: 'running', retries: 2 });
  const next = withTask({ status: 'running', retries: 3 });
  assert.match(transition(prior, next), /task 01 reached 3 restarts over its ceiling of 2/);
});

test('a first and a second retry publish as before', () => {
  const zero = withTask({ status: 'running', retries: 0 });
  const one = withTask({ status: 'running', retries: 1 });
  const two = withTask({ status: 'running', retries: 2 });
  assert.equal(transition(zero, one), '');
  assert.equal(transition(one, two), '');
});

test('a таск first published already past its ceiling is refused', () => {
  const prior = activeContract10State();
  const next = structuredClone(prior);
  next.tasks.push({ ...lateTask('02', ['R01']), retries: 3 });
  assert.match(transition(prior, next), /task 02 reached 3 restarts over its ceiling of 2/);
});

test('a state the previous release published with a third retry republishes while the counter does not grow', () => {
  const historical = withTask({ status: 'running', retries: 3 });
  assert.equal(messages(historical), '');
  const republished = structuredClone(historical);
  republished.updatedAt = minute(40);
  assert.equal(transition(historical, republished), '');
});

test('a counter that goes down between two publishes is refused, whichever counter it is', () => {
  for (const counter of ['retries', 'repairs', 'handoffs'] as const) {
    const prior = withTask({ status: 'running', [counter]: 2 });
    const next = withTask({ status: 'running', [counter]: 1 });
    assert.match(transition(prior, next), new RegExp(`task 01 ${counter} went from 2 to 1; counters are never zeroed`));
  }
});

test('a handoff and a repair trip grow their counters without any decision', () => {
  const prior = withTask({ status: 'running', repairs: 1, handoffs: 0 });
  const next = withTask({ status: 'running', repairs: 2, handoffs: 3 });
  assert.equal(transition(prior, next), '');
});

test('counters never decrease below contract 6 either, where no raise exists', () => {
  const prior = controlledState();
  prior.tasks[0] = { ...prior.tasks[0]!, status: 'running', retries: 2 };
  const next = structuredClone(prior);
  next.tasks[0]!.retries = 0;
  assert.match(transition(prior, next), /task 01 retries went from 2 to 0/);
  const grows = structuredClone(prior);
  grows.tasks[0]!.retries = 3;
  assert.equal(transition(prior, grows), '');
});

test('a failed таск that stays failed publishes as before', () => {
  const prior = failedTask();
  const next = failedTask();
  next.updatedAt = minute(45);
  assert.equal(transition(prior, next), '');
});

test('a failed таск that moves back to queued or running with no decision is refused', () => {
  for (const status of ['queued', 'running'] as const) {
    const next = failedTask();
    next.tasks[0]!.status = status;
    assert.match(transition(failedTask(), next), new RegExp(`task 01 left failed for ${status} with no user decision`));
  }
});

test('a failed таск moves back to queued only in the write that records the user\'s raise', () => {
  const prior = failedTask();
  const next = failedTask();
  next.tasks[0]!.status = 'queued';
  next.verification!.decisions = [taskRaise('D-1', '01', 1)];
  assert.equal(messages(next), '');
  assert.equal(transition(prior, next), '');

  // The raise already published and spent does not reopen the таск a second time.
  const failedAgain = structuredClone(next);
  failedAgain.tasks[0] = { ...failedAgain.tasks[0]!, status: 'failed', retries: 3 };
  const reopenedAgain = structuredClone(failedAgain);
  reopenedAgain.tasks[0]!.status = 'queued';
  assert.match(transition(failedAgain, reopenedAgain), /task 01 left failed for queued with no user decision/);
});

test('a reopened таск keeps its counters and its ceiling grows by the attempts granted', () => {
  const reopened = failedTask();
  reopened.tasks[0]!.status = 'running';
  reopened.verification!.decisions = [taskRaise('D-1', '01', 1)];
  assert.equal(taskRetryCeiling(reopened, '01'), 3);
  assert.equal(reopened.tasks[0]!.retries, 2);
  assert.equal(reopened.tasks[0]!.repairs, 1);

  const third = structuredClone(reopened);
  third.tasks[0]!.retries = 3;
  assert.equal(transition(reopened, third), '');
  const fourth = structuredClone(third);
  fourth.tasks[0]!.retries = 4;
  assert.match(transition(third, fourth), /task 01 reached 4 restarts over its ceiling of 3/);

  // A second failure asks again; a second raise adds to the first.
  const failed = structuredClone(third);
  failed.tasks[0]!.status = 'failed';
  const again = structuredClone(failed);
  again.tasks[0]!.status = 'queued';
  again.verification!.decisions.push(taskRaise('D-2', '01', 2, { authorizedAt: minute(50) }));
  assert.equal(transition(failed, again), '');
  assert.equal(taskRetryCeiling(again, '01'), 5);
});

test('a task raise answers a failed таск, never one that is still running', () => {
  const prior = withTask({ status: 'running', retries: 2 });
  const next = withTask({ status: 'running', retries: 2 });
  next.verification!.decisions = [taskRaise('D-1', '01', 3)];
  assert.match(transition(prior, next), /task raise D-1 names task 01, which was running; a task raise answers a failed таск/);
});

test('a task raise without the user, the words, the attempts or with budget fields is refused', () => {
  const state = failedTask();
  state.verification!.decisions = [
    taskRaise('D-1', '01', 1, { authorizedBy: 'coordinator' }),
    taskRaise('D-2', '01', 1, { authorization: '   ' }),
    taskRaise('D-3', '01', 1),
    taskRaise('D-4', '01', 1, { previousLimits: { perFinding: 2, total: 20 }, limits: { perFinding: 2, total: 22 } }),
    taskRaise('D-5', '99', 1),
  ];
  delete state.verification!.decisions[2]!.attempts;
  const found = messages(state);
  assert.match(found, /only the user reopens a failed таск/);
  assert.match(found, /a task raise quotes the words the user said/);
  assert.match(found, /records how many more restarts the user granted/);
  assert.match(found, /a task raise carries taskId and attempts only/);
  assert.match(found, /names task 99, which the plan does not hold/);

  // A count that is no count is a shape error, read before any rule.
  const zero = failedTask();
  zero.verification!.decisions = [taskRaise('D-6', '01', 0)];
  assert.match(messages(zero), /attempts must be a whole number of restarts, 1 or more — got 0/);
});

test('a task raise needs no strategy review, previous limits or forecast; the user\'s words are its authority', () => {
  const state = activeContract6State();
  state.tasks[0] = { ...state.tasks[0]!, status: 'failed', retries: 2 };
  state.verification!.decisions = [taskRaise('D-1', '01', 1)];
  assert.equal(messages(state), '');
  assert.equal(taskRetryCeiling(state, '01'), 3);
});

test('a таск cut after the plan cannot take over a failed таск\'s requirement', () => {
  const prior = failedTask();
  const next = failedTask();
  next.tasks.push(lateTask('02', ['R01']));
  assert.match(transition(prior, next), /new task 02 takes R01 from failed task 01; reopen 01 on the user's word/);
});

test('a таск cut after the plan for a requirement no failed таск holds publishes as before', () => {
  const prior = withTask({ status: 'done' });
  const next = withTask({ status: 'done' });
  next.tasks.push(lateTask('02', ['R01']));
  assert.doesNotMatch(transition(prior, next), /takes R01 from failed task/);
});
