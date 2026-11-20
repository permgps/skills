// `sync.mts --plan-units`, `--plan-render` and `--plan-coverage`, driven through
// the copied helper inside a temporary project the way an orchestrator calls
// it. The commands need only the run directory `state.js` names, so the state
// is written directly rather than published: nothing here starts a viewer.

import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFile, cp, mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { FACTS_START, FACTS_END } from '../../skills/maestro/tools/runtime/plan-units.mts';

const SYNC = 'skills/maestro/tools/sync.mts';
const DIR = '2026-10-13-plan-units--wip';

type Outcome = Record<string, unknown> & { code: number; stderr: string };

const TASK_02 = [
  '# Таск 02 — The search page',
  '',
  '## What to build',
  '',
  '- `U1` Keep the district from the address, as F-1 says.',
  '- `U2` Render page p.',
  '',
].join('\n');

const TASK_03 = [
  '# Таск 03 — Verify the search page',
  '',
  '## Done means',
  '',
  '- `U1` Row 1.9.18 is checked against F-1.',
  '',
].join('\n');

const SHARED = '# Shared facts\n\n### F-1 — District source\n\nThe district comes from the address path.\n';

const INTERFACES = [
  '# Interfaces',
  '',
  '| Seam | Producer task | Consumer tasks | Integration owner | Integration check |',
  '|---|---|---|---|---|',
  '| `GET /api/search` | 02 | 03 | 03 | C-03 |',
  '',
].join('\n');

interface Project {
  plan: string;
  run(...args: string[]): Outcome;
  write(relative: string, body: string): Promise<void>;
  read(relative: string): Promise<string>;
  dispose(): Promise<void>;
}

async function project(options: { state?: boolean } = {}): Promise<Project> {
  const root = await mkdtemp(path.join(tmpdir(), 'maestro-plan-units-'));
  const maestro = path.join(root, '.maestro');
  const plan = path.join(maestro, DIR);
  await mkdir(path.join(plan, 'tasks'), { recursive: true });
  await copyFile(SYNC, path.join(maestro, 'sync.mts'));
  await cp('skills/maestro/tools/runtime', path.join(maestro, 'runtime'), { recursive: true });
  if (options.state !== false) {
    await writeFile(path.join(maestro, 'state.js'), `globalThis.MAESTRO_STATE = ${JSON.stringify({ contractVersion: 10, dir: DIR })};\n`);
  }
  const files: Record<string, string> = {
    'tasks/02-search-page.md': TASK_02, 'tasks/03-verify-search.md': TASK_03,
    'shared.md': SHARED, 'interfaces.md': INTERFACES,
  };
  for (const [relative, body] of Object.entries(files)) await writeFile(path.join(plan, relative), body);
  return {
    plan,
    run(...args) {
      const done = spawnSync(process.execPath, [path.join(maestro, 'sync.mts'), ...args], { encoding: 'utf8', cwd: root });
      return { ...JSON.parse(done.stdout.split('\n')[0] || '{}') as Record<string, unknown>, code: done.status ?? -1, stderr: done.stderr };
    },
    write: (relative, body) => writeFile(path.join(plan, relative), body),
    read: relative => readFile(path.join(plan, relative), 'utf8'),
    dispose: () => rm(root, { recursive: true, force: true }),
  };
}

const unitsOf = (outcome: Outcome, task: string): Array<{ id: string; changed: boolean }> =>
  ((outcome['tasks'] as Array<{ id: string; units: Array<{ id: string; changed: boolean }> }>).find(entry => entry.id === task))!.units;

test('--plan-units before the render reports a stale facts section; after it, a clean plan', async () => {
  const target = await project();
  try {
    const stale = target.run('--plan-units');
    assert.equal(stale.code, 1, stale.stderr);
    assert.deepEqual((stale['violations'] as Array<{ kind: string; task: string }>).map(v => [v.kind, v.task]),
      [['stale-facts', '02'], ['stale-facts', '03']]);
    const rendered = target.run('--plan-render');
    assert.equal(rendered.code, 0, rendered.stderr);
    assert.deepEqual(rendered['changed'], ['02', '03']);
    const clean = target.run('--plan-units');
    assert.equal(clean.code, 0, JSON.stringify(clean));
    assert.equal(clean['changed'], 3, 'no baseline yet: every unit is to be read');
    assert.match(clean.stderr, /INFO \[plan-units\.units\] plan listed/);
  } finally { await target.dispose(); }
});

test('--plan-render writes only the facts sections, and the copy is the fact verbatim', async () => {
  const target = await project();
  try {
    target.run('--plan-render');
    const task = await target.read('tasks/02-search-page.md');
    assert.ok(task.startsWith(TASK_02.replace(/\s+$/, '')), 'the task text before the section is untouched');
    assert.ok(task.includes(FACTS_START));
    assert.ok(task.includes('### F-1 — District source\n\nThe district comes from the address path.'));
    assert.deepEqual((await readdir(path.join(target.plan, 'tasks'))).sort(), ['02-search-page.md', '03-verify-search.md'],
      'no temporary file is left behind');
    assert.equal(await target.read('shared.md'), SHARED);
  } finally { await target.dispose(); }
});

test('--plan-render refuses an unknown fact id and touches no file', async () => {
  const target = await project();
  try {
    await target.write('tasks/03-verify-search.md', TASK_03.replace('F-1', 'F-9'));
    const refused = target.run('--plan-render');
    assert.equal(refused.code, 1);
    assert.equal(refused['result'], 'refused');
    assert.deepEqual((refused['violations'] as Array<{ id: string }>).map(v => v.id), ['F-9']);
    assert.equal(await target.read('tasks/02-search-page.md'), TASK_02, 'a refusal writes nothing, even where it could');
  } finally { await target.dispose(); }
});

for (const [name, markers] of [
  ['missing end', FACTS_START],
  ['missing start', FACTS_END],
  ['reversed', `${FACTS_END}\n${FACTS_START}`],
  ['nested', `${FACTS_START}\n${FACTS_START}\n${FACTS_END}`],
  ['two sections', `${FACTS_START}\n${FACTS_END}\n${FACTS_START}\n${FACTS_END}`],
]) {
  test(`a ${name} facts section refuses every plan command without modifying tasks or baseline`, async () => {
    const target = await project();
    try {
      assert.equal(target.run('--plan-render').code, 0);
      assert.equal(target.run('--plan-units', '--record').code, 0);
      const baseline = await target.read('tasks/units.json');
      await target.write('tasks/02-search-page.md', TASK_02);
      const broken = `${TASK_03}\n${markers}\n## Acceptance\n\n- \`U2\` Preserve user data.\n`;
      await target.write('tasks/03-verify-search.md', broken);
      await target.write('return.txt', 'U1: ok\nU2: ok\n');
      for (const args of [
        ['--plan-render'], ['--plan-units'], ['--plan-units', '--record'],
        ['--plan-coverage', '03', path.join(target.plan, 'return.txt')],
      ]) {
        const refused = target.run(...args);
        assert.equal(refused.code, 1, JSON.stringify(refused));
        assert.match(JSON.stringify(refused['violations']), /malformed-facts/);
        assert.equal(await target.read('tasks/02-search-page.md'), TASK_02);
        assert.equal(await target.read('tasks/03-verify-search.md'), broken);
        assert.equal(await target.read('tasks/units.json'), baseline);
      }
    } finally { await target.dispose(); }
  });
}

test('inline facts markers are task text and remain intact when facts are rendered', async () => {
  const target = await project();
  try {
    const task = `${TASK_02}\n- \`U3\` Display \`${FACTS_START}\` and \`${FACTS_END}\` literally.\n`;
    await target.write('tasks/02-search-page.md', task);
    assert.equal(target.run('--plan-render').code, 0);
    assert.ok((await target.read('tasks/02-search-page.md')).startsWith(task.trimEnd()));
    assert.equal(target.run('--plan-units').code, 0);
  } finally { await target.dispose(); }
});

test('a delimiter inside a shared fact refuses rendering before any task is written', async () => {
  const target = await project();
  try {
    await target.write('shared.md', `${SHARED}\n${FACTS_END}\n`);
    const refused = target.run('--plan-render');
    assert.equal(refused.code, 1, JSON.stringify(refused));
    assert.match(JSON.stringify(refused['violations']), /malformed-facts/);
    assert.equal(await target.read('tasks/02-search-page.md'), TASK_02);
    assert.equal(await target.read('tasks/03-verify-search.md'), TASK_03);
  } finally { await target.dispose(); }
});

test('removing a unit requires a fresh task and consistency reading of what remains', async () => {
  const target = await project();
  try {
    assert.equal(target.run('--plan-render').code, 0);
    assert.equal(target.run('--plan-units', '--record').code, 0);
    await target.write('tasks/02-search-page.md', (await target.read('tasks/02-search-page.md')).replace('- `U2` Render page p.\n', ''));
    const listed = target.run('--plan-units');
    assert.equal(listed.code, 0, JSON.stringify(listed));
    assert.deepEqual(unitsOf(listed, '02').filter(u => u.changed).map(u => u.id), ['U1']);
    assert.deepEqual(unitsOf(listed, '03').filter(u => u.changed), []);
    await target.write('return.txt', '');
    const file = path.join(target.plan, 'return.txt');
    assert.equal(target.run('--plan-coverage', '02', file).code, 1);
    await target.write('return.txt', 'U1: ok\n');
    assert.equal(target.run('--plan-coverage', '02', file).code, 0);
    await target.write('return.txt', 'T02: ok\nseam GET /api/search: ok\n');
    const consistency = target.run('--plan-coverage', 'consistency', file);
    assert.equal(consistency.code, 0, JSON.stringify(consistency));
    assert.deepEqual(consistency['requested'], ['T02', 'seam GET /api/search']);
  } finally { await target.dispose(); }
});

test('after --record only rewritten units, and units citing a changed fact, are changed', async () => {
  const target = await project();
  try {
    target.run('--plan-render');
    const recorded = target.run('--plan-units', '--record');
    assert.equal(recorded.code, 0, recorded.stderr);
    assert.equal(recorded['recorded'], true);
    assert.equal(target.run('--plan-units')['changed'], 0);

    await target.write('tasks/02-search-page.md', (await target.read('tasks/02-search-page.md')).replace('Render page p.', 'Render page p and q.'));
    const one = target.run('--plan-units');
    assert.deepEqual(unitsOf(one, '02').filter(unit => unit.changed).map(unit => unit.id), ['U2']);
    assert.deepEqual(unitsOf(one, '03').filter(unit => unit.changed), []);

    await target.write('shared.md', SHARED.replace('address path', 'query string'));
    target.run('--plan-render');
    const fact = target.run('--plan-units');
    assert.deepEqual(unitsOf(fact, '02').filter(unit => unit.changed).map(unit => unit.id), ['U1', 'U2']);
    assert.deepEqual(unitsOf(fact, '03').filter(unit => unit.changed).map(unit => unit.id), ['U1']);
  } finally { await target.dispose(); }
});

test('--plan-coverage: covered exits 0, a skipped unit exits 1, bad arguments exit 2', async () => {
  const target = await project();
  try {
    target.run('--plan-render');
    await target.write('r02.txt', '02\nU1: ok\nU2: finding — undefined term\n  «Render page p.»\n');
    const covered = target.run('--plan-coverage', '02', path.join(target.plan, 'r02.txt'));
    assert.equal(covered.code, 0, JSON.stringify(covered));
    assert.equal(covered['findings'], 1);

    await target.write('r02b.txt', '02\nU1: ok\n');
    const incomplete = target.run('--plan-coverage', '02', path.join(target.plan, 'r02b.txt'));
    assert.equal(incomplete.code, 1);
    assert.deepEqual(incomplete['missing'], ['U2']);

    await target.write('rc.txt', 'T02: ok\nT03: ok\nseam GET /api/search: ok\n');
    const consistency = target.run('--plan-coverage', 'consistency', path.join(target.plan, 'rc.txt'));
    assert.equal(consistency.code, 0, JSON.stringify(consistency));
    assert.deepEqual(consistency['requested'], ['T02', 'T03', 'seam GET /api/search']);

    assert.equal(target.run('--plan-coverage', '07', path.join(target.plan, 'r02.txt')).code, 2);
    assert.equal(target.run('--plan-coverage', '02').code, 2);
  } finally { await target.dispose(); }
});

// These two pin what the parser already does, so the observation format the
// plan-consistency brief prescribes cannot drift away from it unnoticed: a thin
// таск is an observation on an `ok` line, never a finding, and a line that
// carries an observation without a verdict covers nothing.
test('a thin-таск observation on an ok line is covered and counts no finding', async () => {
  const target = await project();
  try {
    target.run('--plan-render');
    await target.write('rc.txt',
      'T02: ok — observation: thin — natural neighbour T03, both edit the README\nT03: ok\nseam GET /api/search: ok\n');
    const covered = target.run('--plan-coverage', 'consistency', path.join(target.plan, 'rc.txt'));
    assert.equal(covered.code, 0, JSON.stringify(covered));
    assert.equal(covered['findings'], 0);
    assert.deepEqual(covered['missing'], []);
  } finally { await target.dispose(); }
});

test('an observation with no verdict leaves its таск unread', async () => {
  const target = await project();
  try {
    target.run('--plan-render');
    await target.write('rc.txt', 'T02: observation: thin — natural neighbour T03\nT03: ok\nseam GET /api/search: ok\n');
    const incomplete = target.run('--plan-coverage', 'consistency', path.join(target.plan, 'rc.txt'));
    assert.equal(incomplete.code, 1, JSON.stringify(incomplete));
    assert.deepEqual(incomplete['missing'], ['T02']);
  } finally { await target.dispose(); }
});

test('a later round asks a reader only about the units that changed', async () => {
  const target = await project();
  try {
    target.run('--plan-render');
    target.run('--plan-units', '--record');
    await target.write('tasks/02-search-page.md', (await target.read('tasks/02-search-page.md')).replace('Render page p.', 'Render page p and q.'));
    await target.write('r.txt', 'U2: ok\n');
    const narrowed = target.run('--plan-coverage', '02', path.join(target.plan, 'r.txt'));
    assert.equal(narrowed.code, 0, JSON.stringify(narrowed));
    assert.deepEqual(narrowed['requested'], ['U2']);
    await target.write('rc.txt', 'T02: ok\nseam GET /api/search: ok\n');
    assert.deepEqual(target.run('--plan-coverage', 'consistency', path.join(target.plan, 'rc.txt'))['requested'],
      ['T02', 'seam GET /api/search'], 'таск 03 did not change, and the seam is asked about because 02 produces it');
  } finally { await target.dispose(); }
});

test('a return sent back for its missing units is checked together with the first one', async () => {
  const target = await project();
  try {
    target.run('--plan-render');
    await target.write('r1-02.md', '02\nU1: ok\n');
    await target.write('r1-02-2.md', '02\nU2: ok\n');
    const first = path.join(target.plan, 'r1-02.md');
    const resent = path.join(target.plan, 'r1-02-2.md');
    assert.deepEqual(target.run('--plan-coverage', '02', first)['missing'], ['U2']);
    const together = target.run('--plan-coverage', '02', first, resent);
    assert.equal(together.code, 0, JSON.stringify(together));
    assert.deepEqual(together['requested'], ['U1', 'U2']);
    await target.write('r1-02-3.md', '02\nU1: ok\n');
    const twice = target.run('--plan-coverage', '02', first, path.join(target.plan, 'r1-02-3.md'));
    assert.equal(twice.code, 1, 'a unit judged in two returns is still judged twice');
    assert.deepEqual(twice['duplicate'], ['U1']);
    assert.equal(target.run('--plan-coverage', '02', first, path.join(target.plan, 'absent.md')).code, 2);
  } finally { await target.dispose(); }
});

test('an edit outside every unit makes every unit of that таск changed, and no other таск', async () => {
  const target = await project();
  try {
    await target.write('tasks/03-verify-search.md', TASK_03.replace('## Done means', '| Boundaries | owns tests/search.spec.ts |\n\n## Done means'));
    target.run('--plan-render');
    target.run('--plan-units', '--record');
    assert.equal(target.run('--plan-units')['changed'], 0);
    await target.write('tasks/03-verify-search.md', (await target.read('tasks/03-verify-search.md')).replace('tests/search.spec.ts', 'tests/other.spec.ts'));
    const edited = target.run('--plan-units');
    assert.deepEqual(unitsOf(edited, '03').filter(unit => unit.changed).map(unit => unit.id), ['U1']);
    assert.deepEqual(unitsOf(edited, '02').filter(unit => unit.changed), []);
    target.run('--plan-units', '--record');
    await target.write('shared.md', SHARED.replace('address path', 'query string'));
    target.run('--plan-render');
    assert.deepEqual(unitsOf(target.run('--plan-units'), '02').filter(unit => unit.changed).map(unit => unit.id), ['U1'],
      'a re-rendered facts section is not an edit outside the units: only the unit citing the fact is changed');
  } finally { await target.dispose(); }
});

test('--all asks about every таск and seam even when nothing changed, the way repair re-reads a built plan', async () => {
  const target = await project();
  try {
    target.run('--plan-render');
    target.run('--plan-units', '--record');
    await target.write('rc.txt', 'T02: ok\nT03: ok\nseam GET /api/search: ok\n');
    const narrowed = target.run('--plan-coverage', 'consistency', path.join(target.plan, 'rc.txt'));
    assert.deepEqual(narrowed['requested'], [], 'nothing changed, so a round asks about nothing');
    assert.equal(narrowed.code, 1, 'and a full return is then all unknown ids');
    const all = target.run('--plan-coverage', 'consistency', path.join(target.plan, 'rc.txt'), '--all');
    assert.equal(all.code, 0, JSON.stringify(all));
    assert.deepEqual(all['requested'], ['T02', 'T03', 'seam GET /api/search']);
  } finally { await target.dispose(); }
});

test('no readable state.js exits 2 and names the fix', async () => {
  const target = await project({ state: false });
  try {
    const outcome = target.run('--plan-units');
    assert.equal(outcome.code, 2);
    assert.match(String(outcome['error']), /publish the state first/);
  } finally { await target.dispose(); }
});

/** Saves one round's returns as the plan phase does: one task reader with `findings` unit findings, and the consistency reader. */
async function saveRound(target: Project, round: number, findings: number): Promise<void> {
  await mkdir(path.join(target.plan, 'plan-reads'), { recursive: true });
  const lines = Array.from({ length: findings }, (_, n) => `U${n + 1}: finding — a contradiction`);
  await target.write(`plan-reads/r${round}-02.md`, [...lines, `U${findings + 1}: ok`].join('\n'));
  await target.write(`plan-reads/r${round}-consistency.md`, 'T02: ok\nT03: ok\n');
}

test('--plan-trend before any round reports none and writes nothing', async () => {
  const target = await project();
  try {
    const trend = target.run('--plan-trend');
    assert.equal(trend.code, 0);
    assert.equal(trend['result'], 'trend');
    assert.equal(trend['verdict'], 'none');
    assert.match(trend.stderr, /INFO \[plan-units\.trend\] round trend/);
    assert.deepEqual(await readdir(target.plan).then(names => names.includes('plan-reads')), false);
    assert.equal(target.run('--plan-trend', '--continue').code, 2, 'nothing to continue from');
  } finally { await target.dispose(); }
});

test('a stall, the user\'s continue, and a stall again four rounds later, walked through the helper', async () => {
  const target = await project();
  try {
    for (const [at, findings] of [147, 102, 66, 66, 57, 40, 46].entries()) await saveRound(target, at + 1, findings);
    const stalled = target.run('--plan-trend');
    assert.equal(stalled.code, 0, 'a stall is a verdict, not a failure of the command');
    assert.equal(stalled['verdict'], 'stalled');
    assert.deepEqual(stalled['compared'], { round: 3, findings: 66 });
    assert.match(stalled.stderr, /WARN \[plan-units\.stall\] G3 stopped converging/);

    const continued = target.run('--plan-trend', '--continue');
    assert.equal(continued.code, 0);
    assert.equal(continued['result'], 'continued');
    assert.equal(continued['verdict'], 'too-early');
    assert.deepEqual(JSON.parse(await target.read('plan-reads/trend.json')), { trendFrom: 7 });
    assert.doesNotMatch(continued.stderr, /WARN \[plan-units\.stall\]/);

    for (const [at, findings] of [43, 38, 42].entries()) {
      await saveRound(target, 8 + at, findings);
      assert.equal(target.run('--plan-trend')['verdict'], 'too-early', `round ${8 + at}`);
    }
    await saveRound(target, 11, 40);
    const again = target.run('--plan-trend');
    assert.equal(again['verdict'], 'stalled');
    assert.deepEqual(again['compared'], { round: 7, findings: 46 });
    assert.equal(again['trendFrom'], 7);
  } finally { await target.dispose(); }
});

test('--plan-units --record carries the trend of the round it records, and --plan-units alone does not', async () => {
  const target = await project();
  try {
    target.run('--plan-render');
    for (const [at, findings] of [20, 10, 8, 5, 4].entries()) await saveRound(target, at + 1, findings);
    const recorded = target.run('--plan-units', '--record');
    assert.equal(recorded.code, 0);
    assert.equal(recorded['recorded'], true);
    assert.equal((recorded['trend'] as { verdict: string }).verdict, 'converging');
    assert.equal('trend' in target.run('--plan-units'), false);
  } finally { await target.dispose(); }
});

test('a round with a return that carries no verdict is unknown, and a trend.json that is not a round is ignored', async () => {
  const target = await project();
  try {
    for (const [at, findings] of [20, 18, 17, 16].entries()) await saveRound(target, at + 1, findings);
    await mkdir(path.join(target.plan, 'plan-reads'), { recursive: true });
    await target.write('plan-reads/r5-02.md', 'The file was too long to read.\n');
    await target.write('plan-reads/r5-consistency.md', 'T02: ok\n');
    await target.write('plan-reads/trend.json', '{"trendFrom":"seven"}');
    const unknown = target.run('--plan-trend');
    assert.equal(unknown['verdict'], 'unknown');
    assert.match(String(unknown['cause']), /r5-02\.md carries no verdict line/);
    assert.equal('trendFrom' in unknown, false);
    assert.match(unknown.stderr, /WARN \[plan-units\.trend\] trend\.json carries no positive integer trendFrom/);
  } finally { await target.dispose(); }
});

test('a trend.json that is not JSON, or is JSON null, is ignored with a WARN rather than silently', async () => {
  const target = await project();
  try {
    for (const [at, findings] of [20, 18, 17, 16, 15].entries()) await saveRound(target, at + 1, findings);
    await target.write('plan-reads/trend.json', '{"trendFrom":');
    const broken = target.run('--plan-trend');
    assert.equal(broken.code, 0, broken.stderr);
    assert.equal('trendFrom' in broken, false);
    assert.equal(broken['verdict'], 'stalled', 'a corrupt restart point restarts nothing');
    assert.match(broken.stderr, /WARN \[plan-units\.trend\] trend\.json is not JSON; ignored/);
    await target.write('plan-reads/trend.json', 'null');
    const empty = target.run('--plan-trend');
    assert.equal('trendFrom' in empty, false);
    assert.match(empty.stderr, /WARN \[plan-units\.trend\] trend\.json carries no positive integer trendFrom/);
  } finally { await target.dispose(); }
});

test('with no trend.json there is no warning about it', async () => {
  const target = await project();
  try {
    for (const [at, findings] of [20, 18].entries()) await saveRound(target, at + 1, findings);
    const plain = target.run('--plan-trend');
    assert.doesNotMatch(plain.stderr, /trend\.json/);
  } finally { await target.dispose(); }
});

test('an oversized rendered task file is a violation, and the same run passes once its facts are split', async () => {
  const target = await project();
  try {
    await target.write('shared.md', `# Shared facts\n\n### F-1 — The whole user contract\n\n${'Quoted request text. '.repeat(5_000)}\n`);
    assert.equal(target.run('--plan-render').code, 0);
    const oversized = target.run('--plan-units');
    assert.equal(oversized.code, 1);
    const violations = oversized['violations'] as Array<{ kind: string; task: string; bytes: number; largestFacts: Array<{ id: string }> }>;
    assert.deepEqual(violations.map(violation => [violation.kind, violation.task]), [['oversized', '02'], ['oversized', '03']]);
    assert.ok(violations[0]!.bytes > 100_000);
    assert.deepEqual(violations[0]!.largestFacts.map(fact => fact.id), ['F-1']);
    assert.match(oversized.stderr, /WARN \[plan-units\.units\] the rendered task file is \d+ bytes, over the ceiling of 100000.*"bytes":\d+,"ceiling":100000/);

    await target.write('shared.md', SHARED);
    assert.equal(target.run('--plan-render').code, 0);
    const second = target.run('--plan-units');
    assert.equal(second.code, 0, 'a second listing in the same run is clean once the fact is narrow');
  } finally { await target.dispose(); }
});

test('a units.json from the previous release still lists an oversized file as a violation, never a parse error', async () => {
  const target = await project();
  try {
    await target.write('tasks/04-padded.md', `# Таск 04 — Padded\n\n- \`U1\` ${'x'.repeat(120_000)}\n`);
    target.run('--plan-render');
    // Recorded before frames existed: the previous shape of the baseline.
    await target.write('tasks/units.json', JSON.stringify({ interfaces: 'old', facts: {}, tasks: { '02': { U1: 'old' } } }));
    const listed = target.run('--plan-units');
    assert.equal(listed.code, 1);
    assert.equal(listed['result'], 'listed');
    assert.deepEqual((listed['violations'] as Array<{ kind: string; task: string }>).map(violation => [violation.kind, violation.task]), [['oversized', '04']]);
  } finally { await target.dispose(); }
});

test('--plan-bare writes each task file without its facts section, and a file with no section as it is', async () => {
  const target = await project();
  try {
    assert.equal(target.run('--plan-render').code, 0);
    const rendered = await target.read('tasks/02-search-page.md');
    assert.ok(rendered.includes(FACTS_START));
    const bare = target.run('--plan-bare');
    assert.equal(bare.code, 0);
    assert.equal(bare['result'], 'bare');
    assert.deepEqual(bare['written'], ['02-search-page.md', '03-verify-search.md']);
    assert.ok((bare['bytesAfter'] as number) < (bare['bytesBefore'] as number));
    assert.match(bare.stderr, /INFO \[plan-units\.bare\] bare task files written/);
    const stripped = await target.read('plan-reads/bare/02-search-page.md');
    assert.ok(!stripped.includes(FACTS_START) && !stripped.includes(FACTS_END));
    assert.ok(stripped.includes('- `U1` Keep the district from the address, as F-1 says.'), 'the units stay, citing the fact by id');

    await target.write('tasks/04-plain.md', '# Таск 04 — Plain\n\n- `U1` Cite nothing.\n');
    target.run('--plan-bare');
    assert.equal(await target.read('plan-reads/bare/04-plain.md'), '# Таск 04 — Plain\n\n- `U1` Cite nothing.\n');
  } finally { await target.dispose(); }
});

test('--plan-bare removes the copy of a таск that no longer exists, and a second run overwrites the rest', async () => {
  const target = await project();
  try {
    target.run('--plan-render');
    await target.write('tasks/04-gone.md', '# Таск 04 — Gone\n\n- `U1` Soon merged.\n');
    target.run('--plan-bare');
    await rm(path.join(target.plan, 'tasks/04-gone.md'));
    await target.write('tasks/03-verify-search.md', '# Таск 03 — Verify the search page\n\n## Done means\n\n- `U1` Rewritten.\n');
    const again = target.run('--plan-bare');
    assert.deepEqual(again['removed'], ['04-gone.md']);
    assert.deepEqual((await readdir(path.join(target.plan, 'plan-reads/bare'))).sort(), ['02-search-page.md', '03-verify-search.md']);
    assert.match(await target.read('plan-reads/bare/03-verify-search.md'), /Rewritten/);
  } finally { await target.dispose(); }
});

test('--plan-bare refuses malformed facts markers and writes nothing', async () => {
  const target = await project();
  try {
    await target.write('tasks/02-search-page.md', `${TASK_02}\n${FACTS_START}\nhalf a section\n`);
    const refused = target.run('--plan-bare');
    assert.equal(refused.code, 1);
    assert.equal(refused['result'], 'refused');
    assert.equal(await readdir(target.plan).then(names => names.includes('plan-reads')), false);
  } finally { await target.dispose(); }
});
