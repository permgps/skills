// Holds the optional stop guard: when it asks a Claude Code session to go on,
// and every case in which it says nothing. Like the git guard it ships in the
// bundle and is installed only by the user, so these tests are the whole of
// what `npm run check` knows about it; whether Claude Code calls it is held by
// the dated record in docs/install.md and nothing here.
//
// Silence is the safe answer: a guard that blocks a legitimate stop costs the
// user a turn they did not ask for, so each unreadable input is a case below.

import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { homedir, tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { decide, expandHome, STOP_REASON, type StopDecision } from '../../skills/maestro/tools/guard-stop.mts';

const HOOK = fileURLToPath(new URL('../../skills/maestro/tools/guard-stop.mts', import.meta.url));
const TOKEN = 'k7m2x9';
const ACTIVE = { contractVersion: 10, dir: '2026-12-23-shop--wip', heldBy: { token: TOKEN, since: '2026-12-23T10:00:00Z' } };

const publish = (holder: string): string =>
  `node .maestro/sync.mts --publish .maestro/.candidate.json --expect '2026-12-23T10:00:00Z' ${holder}`;

/** One transcript line, as Claude Code writes an assistant's Bash call. */
const called = (command: string, extra: Record<string, unknown> = {}): string => JSON.stringify({
  type: 'assistant', isSidechain: false,
  message: { role: 'assistant', content: [{ type: 'tool_use', id: 't1', name: 'Bash', input: { command } }] },
  ...extra,
});

/** The line that answers it. A call the user refused and one that exited 1 both carry `is_error`. */
const answered = (isError: boolean): string => JSON.stringify({
  type: 'user', isSidechain: false,
  message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: 't1', content: 'x', is_error: isError }] },
});

const bash = (command: string, extra: Record<string, unknown> = {}): string => `${called(command, extra)}\n${answered(false)}`;

interface Case { state?: unknown; stateSource?: string; transcript?: readonly string[] | null; payload?: Record<string, unknown> }
interface Box { project: string; payload: Record<string, unknown> }

async function withCase(shape: Case, body: (box: Box) => Promise<void>): Promise<void> {
  const root = await mkdtemp(path.join(tmpdir(), 'guard-stop-'));
  try {
    const project = path.join(root, 'project');
    await mkdir(path.join(project, '.maestro'), { recursive: true });
    const source = shape.stateSource ?? (shape.state === null ? null
      : `globalThis.MAESTRO_STATE = ${JSON.stringify(shape.state ?? ACTIVE, null, 2)};\n`);
    if (source !== null) await writeFile(path.join(project, '.maestro', 'state.js'), source, 'utf8');
    const transcript = path.join(root, 'session.jsonl');
    if (shape.transcript !== null) {
      await writeFile(transcript, `${(shape.transcript ?? [bash(publish(`--holder '${TOKEN}'`))]).join('\n')}\n`, 'utf8');
    }
    await body({ project, payload: {
      session_id: 's1', hook_event_name: 'Stop', cwd: project, transcript_path: transcript,
      stop_hook_active: false, background_tasks: [], session_crons: [], ...shape.payload,
    } });
  } finally { await rm(root, { recursive: true, force: true }); }
}

async function decisionFor(shape: Case): Promise<StopDecision> {
  let decision: StopDecision | undefined;
  await withCase(shape, async ({ payload }) => { decision = await decide(payload); });
  assert.ok(decision);
  return decision;
}

test('a driving session that ends its turn with the прогон open and nothing asked is told to go on', async () => {
  assert.deepEqual(await decisionFor({}), { blocked: true, reason: 'silent-stop' });
});

test('the holder token is read however the shell call quotes it', async () => {
  for (const holder of [`--holder '${TOKEN}'`, `--holder "${TOKEN}"`, `--holder ${TOKEN}`, `--holder=${TOKEN}`, `--holder '${TOKEN}' --no-open`]) {
    assert.equal((await decisionFor({ transcript: [bash(publish(holder))] })).blocked, true, holder);
  }
});

const RUNNING = { id: 'b1', type: 'subagent', status: 'running', description: 'T03' };
const SILENT: readonly (readonly [string, string, Case])[] = [
  ['Claude Code is already going on because of a stop hook', 'stop-hook-active', { payload: { stop_hook_active: true } }],
  ['a background task is running', 'background-task', { payload: { background_tasks: [RUNNING] } }],
  ['a wakeup is scheduled', 'scheduled-wakeup', { payload: { session_crons: [{ id: 'c1', schedule: '* * * * *', recurring: false }] } }],
  ['the host did not say what runs in the background', 'tasks-unknown', { payload: { background_tasks: undefined } }],
  ['the event is a субагент stopping, not the session', 'other-event', { payload: { hook_event_name: 'SubagentStop' } }],
  ['the project has no прогон', 'no-run', { state: null }],
  ['the state cannot be parsed', 'state-unreadable', { stateSource: 'globalThis.MAESTRO_STATE = { "contractVersion": 10,' }],
  ['the state is not an object', 'state-unreadable', { stateSource: 'globalThis.MAESTRO_STATE = [{}];' }],
  ['the прогон is closed', 'finished', { state: { ...ACTIVE, finishedAt: '2026-12-23T12:00:00Z' } }],
  ['the прогон waits for the user', 'awaiting', { state: { ...ACTIVE, awaiting: { kind: 'answer', since: '2026-12-23T11:00:00Z' } } }],
  ['the прогон says it was interrupted', 'interrupted', { state: { ...ACTIVE, interruptedAt: '2026-12-23T11:00:00Z' } }],
  ['nobody claimed the прогон', 'unheld', { state: { ...ACTIVE, heldBy: undefined } }],
  ['the claim carries an empty token', 'unheld', { state: { ...ACTIVE, heldBy: { token: '', since: 'x' } } }],
  ['the прогон is older than the stops `awaiting` can name', 'old-contract', { state: { ...ACTIVE, contractVersion: 8 } }],
  ['the transcript is not there', 'transcript-unreadable', { transcript: null }],
  ['the payload names no transcript', 'transcript-unreadable', { payload: { transcript_path: undefined } }],
  ['the session never published', 'not-driving', { transcript: [bash('npm test')] }],
  ['the session published another прогон', 'not-driving', { transcript: [bash(publish("--holder 'other1'"))] }],
  ['the token is only the start of the one published', 'not-driving', { transcript: [bash(publish(`--holder '${TOKEN}99'`))] }],
  ['the token was only talked about', 'not-driving', { transcript: [
    JSON.stringify({ type: 'user', message: { role: 'user', content: publish(`--holder '${TOKEN}'`) } }),
    JSON.stringify({ type: 'assistant', message: { content: [{ type: 'text', text: publish(`--holder '${TOKEN}'`) }] } }),
  ] }],
  ['another command carried the token', 'not-driving', { transcript: [bash(`echo --holder '${TOKEN}'`)] }],
  ['the publishing call was refused or failed', 'not-driving', { transcript: [called(publish(`--holder '${TOKEN}'`)), answered(true)] }],
  ['the publishing call has no answer', 'not-driving', { transcript: [called(publish(`--holder '${TOKEN}'`))] }],
  ['a субагент made the call', 'not-driving', { transcript: [bash(publish(`--holder '${TOKEN}'`), { isSidechain: true })] }],
];

for (const [name, reason, shape] of SILENT) {
  test(`the guard is silent when ${name}`, async () => {
    assert.deepEqual(await decisionFor(shape), { blocked: false, reason });
  });
}

test('a payload that is not an object is silence, not a block', async () => {
  for (const payload of [null, 'x', 7, []]) assert.deepEqual(await decide(payload), { blocked: false, reason: 'payload-unreadable' });
});

test('a broken transcript line is stepped over, and the call after it is still found', async () => {
  const torn = `${called(publish(`--holder '${TOKEN}'`)).slice(0, -9)}\n${answered(false)}`;
  assert.equal((await decisionFor({ transcript: [torn] })).reason, 'not-driving');
  assert.equal((await decisionFor({ transcript: [torn, bash(publish(`--holder '${TOKEN}'`))] })).blocked, true);
});

test('the прогон is found from a folder below the project, a worktree included', async () => {
  await withCase({}, async ({ project, payload }) => {
    const below = path.join(project, '.claude', 'worktrees', 'maestro-shop-03', 'src');
    await mkdir(below, { recursive: true });
    assert.equal((await decide({ ...payload, cwd: below })).blocked, true);
  });
});

test('a session that published once is still the driver after a later call fails', async () => {
  const call = publish(`--holder '${TOKEN}'`);
  assert.equal((await decisionFor({ transcript: [bash(call), called(call), answered(true)] })).blocked, true);
  assert.equal((await decisionFor({ transcript: [called(call), answered(true), bash(call)] })).blocked, true);
});

test('a home-relative transcript path is read as the host writes it', () => {
  assert.equal(expandHome('~/x/s.jsonl'), path.join(homedir(), 'x', 's.jsonl'));
  assert.equal(expandHome('/x/~/s.jsonl'), '/x/~/s.jsonl');
});

test('a 200 KB transcript line is read in linear time, whether or not it holds the call', async () => {
  const filler = 'a'.repeat(200_000);
  const lines = [
    bash(`echo ${filler}`),
    bash(`node .maestro/sync.mts ${'--holder '.repeat(25_000)}${TOKEN}x`),
    bash(`node .maestro/sync.mts ${"--holder '".repeat(20_000)}`),
    bash(`node .maestro/sync.mts --publish c.json ${filler} ${TOKEN}`),
  ];
  const started = performance.now();
  assert.equal((await decisionFor({ transcript: lines })).reason, 'not-driving');
  assert.equal((await decisionFor({ transcript: [...lines, bash(`${publish(`--holder '${TOKEN}'`)} # ${filler}`)] })).blocked, true);
  const elapsed = performance.now() - started;
  assert.ok(elapsed < 2_000, `two readings took ${Math.round(elapsed)} ms`);
});

function run(input: string): { code: number | null; out: string; err: string } {
  const child = spawnSync(process.execPath, [HOOK], { input, encoding: 'utf8', env: { ...process.env, MAESTRO_GUARD_DEBUG: '1' } });
  return { code: child.status, out: child.stdout, err: child.stderr };
}

test('the hook answers a silent stop with one block line and exit 0, and prints neither the token nor the transcript', async () => {
  await withCase({ transcript: [bash('echo SECRET-WORDS'), bash(publish(`--holder '${TOKEN}'`))] }, async ({ payload }) => {
    const { code, out, err } = run(JSON.stringify({ ...payload, last_assistant_message: 'SECRET-ANSWER' }));
    assert.equal(code, 0, err);
    assert.deepEqual(JSON.parse(out), { decision: 'block', reason: STOP_REASON });
    assert.match(err, /INFO \[guard-stop\.decision\] .*\{"blocked":true,"reason":"silent-stop"\}/);
    for (const word of [TOKEN, 'SECRET-WORDS', 'SECRET-ANSWER']) assert.ok(!`${out}${err}`.includes(word), word);
  });
});

test('the hook is silent and exits 0 when it cannot read its input, because exit 2 would block the stop', () => {
  for (const input of ['', 'not json', '[]']) {
    const { code, out, err } = run(input);
    assert.equal(code, 0, input);
    assert.equal(out, '');
    assert.match(err, /"blocked":false,"reason":"payload-unreadable"/);
  }
});

test('what the agent is told names both ways out, so the guard never traps a turn that needs the user', () => {
  for (const word of ['awaiting', 'interruptedAt']) assert.ok(STOP_REASON.includes(word), word);
});
