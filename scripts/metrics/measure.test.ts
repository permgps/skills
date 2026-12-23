import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { CONTRACT_VERSION, type RunState } from '../state/contract.ts';
import { asContract8, contract7State, verifiedState } from '../state/fixtures/verification.ts';
import { serializeState } from '../state/write.ts';
import { STATE_FILE } from '../state/paths.ts';
import { formatSpan, main, measure, render, span, targetFromArgv, wantsJson, widestWave } from './measure.ts';

function baseline(): RunState {
  return {
    contractVersion: 3,
    runId: 'run-2026-08-19-01',
    slug: 'landing-page',
    startedAt: '2026-08-19T09:00:00Z',
    mode: 'semi',
    depth: 'normal',
    polish: false,
    dialChanges: [],
    stages: [
      { id: 'preflight', status: 'done', startedAt: '2026-08-19T09:00:00Z', finishedAt: '2026-08-19T09:02:00Z' },
      { id: 'build', status: 'done', startedAt: '2026-08-19T09:10:00Z', finishedAt: '2026-08-19T10:10:00Z' },
    ],
    currentStage: 'acceptance',
    tasks: [
      {
        id: '01', title: 'a', requirementIds: ['R01'], status: 'done', blockedBy: [],
        startedAt: '2026-08-19T09:10:00Z', finishedAt: '2026-08-19T09:40:00Z',
        wave: 1, zone: ['src/a/'], retries: 0, repairs: 0, handoffs: 0, files: ['src/a/index.ts'],
        commits: ['a1b2c3d'],
      },
      {
        id: '02', title: 'b', requirementIds: ['R02'], status: 'done', blockedBy: [],
        startedAt: '2026-08-19T09:20:00Z', finishedAt: '2026-08-19T09:50:00Z',
        wave: 1, zone: ['src/b/'], retries: 0, repairs: 0, handoffs: 0, files: ['src/b/index.ts'],
        commits: ['e4f5a6b'],
      },
      {
        id: '03', title: 'c', requirementIds: ['R03'], status: 'repair', blockedBy: [],
        wave: 1, zone: ['src/c/'], retries: 0, repairs: 1, handoffs: 0, files: [],
        commits: [],
      },
    ],
    requirements: [
      { id: 'R01', status: 'in-spec' },
      { id: 'R02', status: 'in-spec' },
      { id: 'R03', status: 'deferred', reason: 'no data' },
    ],
    gates: [
      { id: 'G1', status: 'passed', findings: [] },
      { id: 'G4', status: 'failed', findings: ['R03 is not built'] },
    ],
    updatedAt: '2026-08-19T09:12:00Z',
    debt: { placeholders: [], assumptions: [], emptyEnv: [] },
    additions: [],
    finishedAt: '2026-08-19T10:30:00Z',
  };
}

async function withState(state: RunState, body: (dir: string) => Promise<void>): Promise<void> {
  const dir = await mkdtemp(path.join(tmpdir(), 'metrics-'));
  try {
    await writeFile(path.join(dir, STATE_FILE), serializeState(state), 'utf8');
    await body(dir);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

test('span is null when either end is missing or unparseable', () => {
  assert.equal(span('2026-08-19T09:00:00Z', undefined), null);
  assert.equal(span(undefined, '2026-08-19T09:00:00Z'), null);
  assert.equal(span('yesterday', '2026-08-19T09:00:00Z'), null);
  assert.equal(span('2026-08-19T09:00:00Z', '2026-08-19T09:01:30Z'), 90_000);
});

test('V14/V23: activity finish and verified conformance remain distinct', () => {
  const historical = measure({ ...baseline(), contractVersion: 3 });
  assert.equal(historical.finished, true);
  assert.equal(historical.verificationEstablished, false);
  assert.equal(historical.lifecycle, 'historical');
  assert.equal(historical.conformance.g4, 'failed');
  const current = measure(verifiedState());
  assert.equal(current.verificationEstablished, true);
  assert.equal(current.conformance.passed, 1);
  const exception = verifiedState();
  exception.outcome = 'closed_with_exceptions';
  exception.verification!.executions[0]!.result = 'failed';
  assert.equal(measure(exception).finished, true);
  assert.equal(measure(exception).verificationEstablished, false);
  assert.equal(measure(exception).conformance.g4, 'failed');
});

test('a duration the state does not carry renders as a dash, never as zero', () => {
  assert.equal(formatSpan(null), '—');
  assert.equal(formatSpan(90_000), '1m 30s');
  assert.equal(formatSpan(3_849_000), '1h 04m 09s');
});

test('measure reports what the state records and nothing else', () => {
  const m = measure(baseline());
  assert.equal(m.runId, 'run-2026-08-19-01');
  assert.equal(m.finished, true);
  assert.equal(m.totalMs, 90 * 60 * 1000);
  assert.equal(m.taskCount, 3);
  assert.equal(m.tasksByStatus.done, 2);
  assert.equal(m.tasksByStatus.repair, 1);
  assert.equal(m.requirementsByStatus['in-spec'], 2);
  assert.equal(m.requirementsByStatus.deferred, 1);
  assert.equal(m.interruptedAt, null);
});

test('every stage of the contract appears, absent ones included', () => {
  const m = measure(baseline());
  assert.equal(m.stages.length, 8);
  const manifest = m.stages.find(stage => stage.id === 'manifest');
  assert.equal(manifest?.status, 'absent');
  assert.equal(manifest?.ms, null);
});

test('a run reports review and acceptance as shares of development, so it can join the recorded runs', () => {
  const state = baseline();
  state.stages.push(
    { id: 'review', status: 'done', startedAt: '2026-08-19T10:10:00Z', finishedAt: '2026-08-19T10:25:00Z' },
    { id: 'acceptance', status: 'done', startedAt: '2026-08-19T10:25:00Z', finishedAt: '2026-08-19T10:30:00Z' },
  );
  const m = measure(state);
  assert.deepEqual(m.shares, { review: 0.25, acceptance: 5 / 60 });
  assert.match(render(m), /review ÷ build\s+0\.250\n/);
  assert.match(render(m), /acceptance ÷ build\s+0\.083\n/);
});

test('a share the state cannot give is a dash, never a zero', () => {
  const m = measure(baseline());
  assert.deepEqual(m.shares, { review: null, acceptance: null });
  assert.match(render(m), /review ÷ build\s+—\n/);
  assert.match(render(m), /acceptance ÷ build\s+—\n/);
});

test('every gate of the contract appears, absent ones included', () => {
  const m = measure(baseline());
  assert.equal(m.gates.length, 4);
  assert.deepEqual(m.gates.find(gate => gate.id === 'G2'), { id: 'G2', status: 'absent', findings: 0 });
  assert.equal(m.gates.find(gate => gate.id === 'G4')?.findings, 1);
});

test('the widest wave is what the windows overlapped, not what was planned', () => {
  assert.equal(widestWave(baseline()), 2);
});

test('таски that only touch are not a wave of two', () => {
  const state = baseline();
  state.tasks = [
    { id: '01', title: 'a', requirementIds: ['R01'], status: 'done', blockedBy: [], startedAt: '2026-08-19T09:00:00Z', finishedAt: '2026-08-19T09:10:00Z' },
    { id: '02', title: 'b', requirementIds: ['R02'], status: 'done', blockedBy: [], startedAt: '2026-08-19T09:10:00Z', finishedAt: '2026-08-19T09:20:00Z' },
  ];
  assert.equal(widestWave(state), 1);
});

test('a таск with no recorded window is skipped rather than assumed', () => {
  const state = baseline();
  state.tasks = [
    { id: '01', title: 'a', requirementIds: ['R01'], status: 'running', blockedBy: [], startedAt: '2026-08-19T09:00:00Z' },
    { id: '02', title: 'b', requirementIds: ['R02'], status: 'queued', blockedBy: [] },
  ];
  assert.equal(widestWave(state), 0);
});

test('an unfinished прогон is measured, and says it is unfinished', () => {
  const state = baseline();
  delete state.finishedAt;
  const m = measure(state);
  assert.equal(m.finished, false);
  assert.equal(m.totalMs, null);
  assert.match(render(m), /total {17}not finished/);
});

test('an interrupted прогон says when', () => {
  const state = baseline();
  state.interruptedAt = '2026-08-19T10:00:00Z';
  assert.match(render(measure(state)), /interrupted at/);
});

test('a newer contract version is reported rather than refused', () => {
  const state = baseline();
  state.contractVersion = CONTRACT_VERSION + 1;
  assert.equal(measure(state).contractVersion, CONTRACT_VERSION + 1);
});

test('argv parsing takes the first non-flag as the target', () => {
  assert.equal(targetFromArgv(['node', 'measure.ts']), '.maestro');
  assert.equal(targetFromArgv(['node', 'measure.ts', '--json', 'runs/one']), 'runs/one');
  assert.equal(wantsJson(['node', 'measure.ts', '--json']), true);
  assert.equal(wantsJson(['node', 'measure.ts']), false);
});

test('main exits 0 on a readable state and 2 on an unreadable one', async () => {
  await withState(baseline(), async dir => {
    assert.equal(await main(dir, true), 0);
  });
  const missing = await mkdtemp(path.join(tmpdir(), 'metrics-missing-'));
  try {
    assert.equal(await main(missing, false), 2);
  } finally {
    await rm(missing, { recursive: true, force: true });
  }
});

test('a measurement names the run by its directory when the state carries one', () => {
  const state = { ...baseline(), contractVersion: 7, dir: '2026-08-19-landing-page--wip' };
  const m = measure(state);
  assert.equal(m.dir, '2026-08-19-landing-page--wip');
  assert.match(render(m), /^прогон \S+ \(2026-08-19-landing-page--wip\)/);
  assert.equal(measure(baseline()).dir, baseline().slug);
});

// --- the retrospective -------------------------------------------------------

/** What `main` printed, with stdout put back however the body ends. */
async function printed(body: () => Promise<number>): Promise<{ code: number; out: string }> {
  const write = process.stdout.write.bind(process.stdout);
  let out = '';
  process.stdout.write = ((chunk: string | Uint8Array): boolean => { out += String(chunk); return true; }) as typeof process.stdout.write;
  try {
    return { code: await body(), out };
  } finally {
    process.stdout.write = write;
  }
}

const withSignals = (): RunState => ({
  ...baseline(),
  signals: [
    'SIG-1 withheld-request — spec.md — executor 03',
    'SIG-2 brief-exceeded — patch instead of finding — reviewer 03',
    'SIG-3 withheld-request — brief.md — acceptance-reader G4',
  ],
});

test('a прогон from before the signals list renders every retrospective class as not recorded', () => {
  const text = render(measure(baseline()));
  const section = text.slice(text.indexOf('  retrospective'));
  assert.equal(section.match(/not recorded/g)?.length, 5, section);
  assert.doesNotMatch(section, /→/);
});

test('a class with recorded signals renders its ids and one proposal line, and an empty class renders none', () => {
  const text = render(measure(withSignals()));
  const section = text.slice(text.indexOf('  retrospective'));
  assert.match(section, /withheld requests\s+judgement\s+2 {2}SIG-1, SIG-3\n/);
  assert.match(section, /briefs exceeded\s+judgement\s+1 {2}SIG-2\n/);
  assert.match(section, /writes outside files\s+mechanical\s+0\n/);
  assert.equal(section.match(/→ /g)?.length, 2, section);
});

test('the JSON measurement carries the five classes in their fixed order', async () => {
  await withState(withSignals(), async dir => {
    const { code, out } = await printed(() => main(dir, true));
    assert.equal(code, 0);
    const m = JSON.parse(out) as { retrospective: Array<{ class: string; count: number }> };
    assert.deepEqual(m.retrospective.map(group => group.class), [
      'withheld-requests', 'briefs-exceeded', 'writes-outside-files', 'superseded-readiness', 'repeated-defect-causes',
    ]);
    assert.deepEqual(m.retrospective.map(group => group.count), [2, 1, 0, 0, 0]);
  });
});

test('a прогон full of signals is measured, not judged: main still exits 0', async () => {
  await withState(withSignals(), async dir => {
    const { code } = await printed(() => main(dir, false));
    assert.equal(code, 0);
  });
});

/** A contract-8 прогон of three таски: one strong that went to repair, two standard, one of them restarted. */
function tiered(): RunState {
  const state = asContract8(contract7State());
  state.models = { strong: 'session', standard: 'sonnet' };
  const first = state.tasks[0]!;
  state.tasks = [
    { ...first, id: '01', model: 'strong', retries: 0, repairs: 1 },
    { ...first, id: '02', model: 'standard', retries: 2, repairs: 0 },
    { ...first, id: '03', model: 'standard', retries: 0, repairs: 1 },
  ];
  return state;
}

test('a contract-8 прогон counts its таски, retries and repairs per tier exactly', () => {
  const m = measure(tiered());
  assert.deepEqual(m.tasksByModel, { strong: 1, standard: 2 });
  assert.deepEqual(m.retriesByModel, { strong: 0, standard: 2 });
  assert.deepEqual(m.repairsByModel, { strong: 1, standard: 1 });
  assert.deepEqual(m.models, { strong: 'session', standard: 'sonnet' });
  const text = render(m);
  assert.match(text, /on strong\s+1 \(session\), 0 retries, 1 repairs\n/);
  assert.match(text, /on standard\s+2 \(sonnet\), 2 retries, 1 repairs\n/);
});

test('a прогон begun before the models dial reports its tiers as not recorded, never as zero', () => {
  for (const state of [baseline(), contract7State()]) {
    const m = measure(state);
    assert.equal(m.tasksByModel, 'not recorded');
    assert.equal(m.retriesByModel, 'not recorded');
    assert.equal(m.repairsByModel, 'not recorded');
    assert.equal(m.models, null);
    assert.match(render(m), /by model\s+not recorded — a прогон begun before the models dial\n/);
  }
});

test('a прогон whose captures are gone is still measured, and the output says so', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'maestro-measure-drift-'));
  const write = process.stdout.write.bind(process.stdout);
  let out = '';
  try {
    await writeFile(path.join(dir, STATE_FILE), serializeState(verifiedState()));
    process.stdout.write = ((chunk: string | Uint8Array): boolean => { out += String(chunk); return true; }) as typeof process.stdout.write;
    assert.equal(await main(dir, false), 0);
  } finally {
    process.stdout.write = write;
    await rm(dir, { recursive: true, force: true });
  }
  assert.match(out, /recorded evidence\s+0 input file\(s\) changed or gone since, 1 other finding\(s\)/);
});
