import test from 'node:test';
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { cleanCell, parseTables } from '../validate/spec-integrity.ts';
import {
  DISPATCH_PREFIX, LABEL_ALIASES, PROBE_KEY, ROLE_OF_KEY, WRITER_KEYS, parseDispatchLabel, roleOf, taskOf, type DispatchLabel, type TaskIndex,
} from './roles.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const PROMPTS = path.join(ROOT, 'skills/maestro/prompts');
const DIALS = path.join(ROOT, 'docs/spec/dials.md');
const SKILL = path.join(ROOT, 'skills/maestro/SKILL.md');

const shippedKeys = async (): Promise<string[]> =>
  (await readdir(PROMPTS)).filter(name => name.endsWith('.md')).map(name => name.slice(0, -'.md'.length));

/** The keys a role map must hold: every shipped brief, the probe, and the writers. */
const missingKeys = (map: Readonly<Record<string, unknown>>, keys: readonly string[]): string[] =>
  [...keys, PROBE_KEY, ...WRITER_KEYS].filter(key => !Object.hasOwn(map, key));

test('every brief the bundle ships, and the probe, has a role', async () => {
  assert.deepEqual(missingKeys(ROLE_OF_KEY, await shippedKeys()), []);
});

test('a role map missing one shipped brief is caught', async () => {
  const keys = await shippedKeys();
  const { executor: _dropped, ...withoutExecutor } = ROLE_OF_KEY;
  assert.deepEqual(missingKeys(withoutExecutor, keys), ['executor']);
});

test('the role map names no brief the bundle does not ship', async () => {
  const keys = new Set([...await shippedKeys(), PROBE_KEY, ...WRITER_KEYS]);
  assert.deepEqual(Object.keys(ROLE_OF_KEY).filter(key => !keys.has(key)), []);
});

test('every brief in the dials tier table has a role', async () => {
  const table = parseTables(await readFile(DIALS, 'utf8'))
    .find(candidate => ['Role', 'Brief', 'Tier'].every(column => candidate.columns.includes(column)));
  assert.ok(table, 'docs/spec/dials.md has no Role | Brief | Tier table');
  const briefs = table.rows
    .map(row => cleanCell(row['Brief']))
    .filter(brief => brief.endsWith('.md'))
    .map(brief => brief.slice(0, -'.md'.length));
  assert.ok(briefs.length > 0);
  assert.deepEqual(briefs.filter(brief => !Object.hasOwn(ROLE_OF_KEY, brief)), []);
});

test('SKILL.md and the dials specification state the label the measurement reads', async () => {
  for (const file of [SKILL, DIALS]) {
    const body = await readFile(file, 'utf8');
    assert.ok(body.includes(`\`${DISPATCH_PREFIX}<brief>\``), `${file} does not name the label shape`);
    assert.ok(body.includes(`\`${DISPATCH_PREFIX}${PROBE_KEY}\``), `${file} does not name the probe label`);
    for (const key of WRITER_KEYS) assert.ok(body.includes(`\`${DISPATCH_PREFIX}${key}\``), `${file} does not name the ${key} label`);
  }
});

/** A state with three таски, one of them repaired under two defects. */
const INDEX: TaskIndex = {
  tasks: new Set(['02', '03', '05', 'AR-1']),
  defects: new Map([['DF-1', '03'], ['DF-12', '05'], ['DF-13', '05'], ['DF-99', '77']]),
};
const served = (description: string): string | null => {
  const label = parseDispatchLabel(description);
  assert.ok(!('unattributed' in label), description);
  return taskOf(label, INDEX);
};
const parsed = (description: string): Exclude<DispatchLabel, { unattributed: unknown }> => {
  const label = parseDispatchLabel(description);
  assert.ok(!('unattributed' in label), description);
  return label;
};

test('a label with a таск id gives the brief and the id', () => {
  assert.equal(parsed('maestro:executor 03 build the engine').roleKey, 'executor');
  assert.equal(served('maestro:executor 03 build the engine'), '03');
});

test('the labels recorded прогоны wrote around the id name the same таск', () => {
  for (const label of ['maestro:executor task 05', 'maestro:reviewer re-review task 05', 'maestro:executor repair 05', 'maestro:reviewer re-review 05',
    'maestro:executor retry task 05: finish the menu']) {
    assert.equal(served(label), '05', label);
  }
});

test('a defect id names the таск the state records it against', () => {
  assert.equal(served('maestro:executor repair DF-12'), '05');
  assert.equal(served('maestro:executor evidence DF-1'), '03');
  assert.equal(served('maestro:executor repair DF-12, DF-13'), '05', 'two defects of one таск');
});

test('an id the state does not hold, or a defect of an unknown таск, matches nothing', () => {
  for (const label of ['maestro:executor task 04', 'maestro:executor 5', 'maestro:executor repair DF-2', 'maestro:executor repair DF-99', 'maestro:executor replay C-012',
    'maestro:executor 03-05']) {
    assert.equal(served(label), null, label);
  }
});

test('a label naming several таски belongs to none of them', () => {
  for (const label of ['maestro:executor task 03, 05', 'maestro:executor 03 and 05', 'maestro:reviewer 03/05', 'maestro:executor repair DF-1 + DF-12']) {
    assert.equal(served(label), null, label);
  }
  assert.equal(served('maestro:executor 03, 2 files left'), '03', 'a count after the id is not a second таск');
  assert.equal(served('maestro:executor 03: build the engine after 02'), '03', 'a таск the title mentions is not a second one');
});

test('a number that counts something else is never read as a таск', () => {
  for (const label of ['maestro:reviewer wave 02', 'maestro:executor retry 02', 'maestro:reviewer round 03', 'maestro:task-reader task files 02']) {
    assert.equal(served(label), null, label);
  }
});

test('the role keys recorded прогоны invented are read through a listed alias, and the label says which', () => {
  const read = (description: string): [string, string | undefined, boolean, string | null] => {
    const label = parsed(description);
    return [label.roleKey, label.alias, label.repair, taskOf(label, INDEX)];
  };
  assert.deepEqual(read('maestro:review task 05'), ['reviewer', 'review', false, '05']);
  assert.deepEqual(read('maestro:re-review task 05 (second)'), ['reviewer', 're-review', false, '05']);
  assert.deepEqual(read('maestro:repair executor DF-12'), ['executor', 'repair executor', true, '05']);
  assert.deepEqual(read('maestro:repair diagnostician DF-12'), ['repair-diagnostician', 'repair diagnostician', true, '05']);
  assert.deepEqual(read('maestro:strategy review SR-1'), ['strategy-reviewer', 'strategy review', false, null]);
  assert.equal(parsed('maestro:reviewer task 05').alias, undefined);
  assert.deepEqual(parseDispatchLabel('maestro:repair 05'), { unattributed: 'unknown role key', roleKey: 'repair' });
  assert.deepEqual(parseDispatchLabel('maestro:strategy 05'), { unattributed: 'unknown role key', roleKey: 'strategy' });
});

test('a bare id after a two-word alias is a таск, because the second word belongs to the role and counts nothing', () => {
  for (const label of ['maestro:repair executor 05', 'maestro:repair diagnostician 05', 'maestro:strategy review 05', 'maestro:repair executor task 05']) {
    assert.equal(served(label), '05', label);
  }
  for (const label of ['maestro:repair executor wave 02', 'maestro:repair executor retry 02', 'maestro:strategy review round 03']) {
    assert.equal(served(label), null, label);
  }
});

test('every alias leads to a role, and none shadows a shipped brief', () => {
  for (const [alias, key] of Object.entries(LABEL_ALIASES)) {
    assert.ok(Object.hasOwn(ROLE_OF_KEY, key), alias);
    assert.equal(Object.hasOwn(ROLE_OF_KEY, alias.split(' ')[0]!), false, alias);
  }
});

test('punctuation after the таск id is not part of the id', () => {
  for (const label of ['maestro:executor 03: build the engine', 'maestro:executor 03, retry', 'maestro:executor 03.', 'maestro:executor 03;']) {
    assert.equal(served(label), '03', label);
  }
  assert.equal(served('maestro:reviewer AR-1'), 'AR-1');
  assert.equal(served('maestro:reviewer — wave 2'), null);
});

test('a label without a таск id gives the brief and no id', () => {
  for (const key of ['standards-reader', 'probe']) {
    assert.equal(parsed(`maestro:${key}`).roleKey, key);
    assert.equal(served(`maestro:${key}`), null);
  }
});

test('free text without the prefix is unattributed, never matched by resemblance', () => {
  assert.deepEqual(parseDispatchLabel('Review task 03 against its file'), { unattributed: 'no prefix' });
  assert.deepEqual(parseDispatchLabel(' maestro:executor 03'), { unattributed: 'no prefix' });
  assert.deepEqual(parseDispatchLabel('reviewer maestro:reviewer 03'), { unattributed: 'no prefix' });
});

test('a prefix naming no shipped brief is unattributed with the key it named', () => {
  assert.deepEqual(parseDispatchLabel('maestro:unknown-brief 02'), { unattributed: 'unknown role key', roleKey: 'unknown-brief' });
  assert.deepEqual(parseDispatchLabel('maestro:Executor 02'), { unattributed: 'no prefix' });
  assert.deepEqual(parseDispatchLabel('maestro:constructor'), { unattributed: 'unknown role key', roleKey: 'constructor' });
});

test('a context with no description is unattributed for that reason', () => {
  assert.deepEqual(parseDispatchLabel(undefined), { unattributed: 'no description' });
});

test('the first executor of a таск is an executor and a later one is repair', () => {
  assert.equal(roleOf('executor', 0), 'executor');
  assert.equal(roleOf('executor', 1), 'repair');
  assert.equal(roleOf('executor', 3), 'repair');
  assert.equal(roleOf('executor', 0, true), 'repair', 'a label that says repair needs no earlier executor');
});

test('the roles of the other briefs do not depend on how many executors came before', () => {
  assert.equal(roleOf('reviewer', 2), 'reviewer');
  assert.equal(roleOf('task-reader', 0), 'gate readers');
  assert.equal(roleOf('repair-diagnostician', 0), 'repair');
  assert.equal(roleOf('acceptance-reader', 0), 'acceptance');
  assert.equal(roleOf('standards-reader', 0), 'standards reader');
  assert.equal(roleOf(PROBE_KEY, 0), 'other');
});

test('a 200 KB adversarial description is read in linear time', () => {
  const inputs = [
    `maestro:${'a'.repeat(200_000)}`,
    `maestro:executor${' '.repeat(200_000)}`,
    `${'maestro:'.repeat(25_000)}`,
    `maestro:${'-'.repeat(200_000)}!`,
    `maestro:executor ${'a '.repeat(100_000)}`,
    `maestro:executor task ${'05, '.repeat(50_000)}`,
    `maestro:executor ${'a-'.repeat(100_000)}5`,
  ];
  for (const input of inputs) {
    const started = performance.now();
    const label = parseDispatchLabel(input);
    if (!('unattributed' in label)) taskOf(label, INDEX);
    assert.ok(performance.now() - started < 200, `took too long on a ${input.length}-character input`);
  }
});

test('a writer label is a producer, has no brief file, and is not mistaken for a shipped brief', async () => {
  const briefs = await shippedKeys();
  for (const key of WRITER_KEYS) {
    assert.equal(briefs.includes(key), false, `${key} has no brief file`);
    assert.equal(parsed(`maestro:${key}`).roleKey, key);
    assert.equal(roleOf(key, 0), 'producer');
  }
});
