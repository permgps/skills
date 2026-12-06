// The tests for what `sync.mts` does with a call it was not built for.
//
// The entrypoint used to send every first argument it did not recognise to
// refresh, so `--help` and a mistyped flag mirrored the state, started the
// viewer and opened a page. Two halves are held here. The pure half reads the
// route `runtime/usage.mts` decides for each shape of call, including every
// call the bundle legally makes. The process half drives the copied helper the
// way a run does and proves that help and an unknown command leave the run
// directory byte-identical, start no server and open nothing.

import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { copyFile, cp, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { COMMANDS, HELP_WORDS, REFRESH_FLAGS, route, usageText } from '../../skills/maestro/tools/runtime/usage.mts';

test('a bare call, --no-open, --reopen and both together still mean refresh', () => {
  for (const args of [[], ['--no-open'], ['--reopen'], ['--no-open', '--reopen'], ['--reopen', '--no-open']]) {
    assert.deepEqual(route(args), { kind: 'refresh' }, args.join(' '));
  }
});

test('every command the helper dispatches routes to itself, whatever arguments follow it', () => {
  for (const command of COMMANDS) {
    assert.deepEqual(route([command.flag]), { kind: 'command', flag: command.flag });
    assert.deepEqual(route([command.flag, 'candidate.json', '--expect', 'x', '--no-open']), { kind: 'command', flag: command.flag });
  }
  assert.deepEqual(route(['--serve', '--port', '4000', '--instance', 'abc']), { kind: 'command', flag: '--serve' });
});

test('--help, -h and help in first place are a request for the usage', () => {
  for (const word of HELP_WORDS) {
    assert.deepEqual(route([word]), { kind: 'help' });
    assert.deepEqual(route([word, '--publish']), { kind: 'help' });
  }
});

test('a mistyped first flag is unknown, named with its position', () => {
  assert.deepEqual(route(['--plan-coverag']), { kind: 'unknown', argument: '--plan-coverag', position: 0 });
  assert.deepEqual(route(['-x']), { kind: 'unknown', argument: '-x', position: 0 });
});

test('anything but refresh\'s own flags in a refresh call is unknown, so a typo in second place is caught too', () => {
  assert.deepEqual(route(['--no-open', '--reopne']), { kind: 'unknown', argument: '--reopne', position: 1 });
  assert.deepEqual(route(['--reopen', 'publish']), { kind: 'unknown', argument: 'publish', position: 1 });
  assert.deepEqual(route(['--no-open', '--help']), { kind: 'unknown', argument: '--help', position: 1 });
  assert.deepEqual(route(['publish']), { kind: 'unknown', argument: 'publish', position: 0 });
});

test('the usage names every command once, at the start of its own line, with its arguments', () => {
  const lines = usageText().split('\n');
  for (const command of COMMANDS) {
    const starting = lines.filter(line => line.trimStart().split(' ')[0] === command.flag);
    assert.equal(starting.length, 1, command.flag);
    assert.ok(starting[0]!.includes(command.args), command.flag);
  }
  for (const flag of [...REFRESH_FLAGS, ...HELP_WORDS]) assert.ok(usageText().includes(flag), flag);
  assert.ok(usageText().endsWith('\n'));
});

test('the usage says the viewer\'s listener is internal, so nobody calls it by hand', () => {
  const lines = usageText().split('\n');
  const at = lines.findIndex(line => line.trimStart().startsWith('--serve'));
  assert.match(lines[at + 1] ?? '', /internal/);
});

// --- the process half -------------------------------------------------------

const SYNC = 'skills/maestro/tools/sync.mts';
const PAGE = 'skills/maestro/assets/dashboard.html';

/** A state a refresh would publish, so «nothing was written» is not vacuous. */
const STATE = {
  contractVersion: 2,
  runId: 'r1',
  slug: 'landing-page',
  startedAt: '2026-08-19T10:00:00.000Z',
  updatedAt: '2026-08-19T12:00:00.000Z',
  mode: 'semi',
  depth: 'normal',
  polish: false,
  dialChanges: [],
  currentStage: 'build',
  stages: [{ id: 'build', status: 'active' }],
  tasks: [{ id: '01', status: 'review' }, { id: '02', status: 'queued' }],
  requirements: [{ id: 'R01', status: 'in-spec' }],
  gates: [{ id: 'G1', status: 'passed' }],
  debt: { placeholders: [], assumptions: [], emptyEnv: [] },
  additions: [],
  tests: { passed: 3, failed: 0 },
};

interface Outcome { status: number; out: string; err: string }

interface Run {
  root: string;
  call(args: string[], extra?: Record<string, string>): Outcome;
  dispose(): Promise<void>;
}

/** A copied helper beside a valid state, with an opener that records instead of opening. */
async function copiedRun(): Promise<Run> {
  const root = await mkdtemp(path.join(tmpdir(), 'usage-sync-'));
  await copyFile(SYNC, path.join(root, 'sync.mts'));
  await cp('skills/maestro/tools/runtime', path.join(root, 'runtime'), { recursive: true });
  await copyFile(PAGE, path.join(root, 'dashboard.html'));
  await writeFile(path.join(root, 'state.js'), `globalThis.MAESTRO_STATE = ${JSON.stringify(STATE)};\n`, 'utf8');
  const openerScript = path.join(root, 'opener fixture.mjs');
  await writeFile(openerScript, "import { appendFileSync } from 'node:fs'; appendFileSync(" + JSON.stringify(path.join(root, 'opened.log')) + ", process.argv[2] + '\\n');\n");
  const opener = { MAESTRO_SYNC_OPENER: JSON.stringify(process.execPath) + ' ' + JSON.stringify(openerScript), MAESTRO_SYNC_NO_OPEN: '', CI: '', SSH_CONNECTION: '', SSH_TTY: '' };
  return {
    root,
    call(args, extra = {}) {
      const done = spawnSync(process.execPath, [path.join(root, 'sync.mts'), ...args], {
        encoding: 'utf8',
        env: { ...process.env, ...opener, ...extra },
      });
      return { status: done.status ?? -1, out: done.stdout ?? '', err: done.stderr ?? '' };
    },
    async dispose() {
      try {
        const record = JSON.parse(await readFile(path.join(root, 'serve.json'), 'utf8')) as { pid?: number };
        if (typeof record.pid === 'number') process.kill(record.pid, 'SIGTERM');
      } catch {
        // No server was raised, or it is already gone.
      }
      await rm(root, { recursive: true, force: true });
    },
  };
}

/** Every file under the directory, by relative path, with its bytes. */
async function tree(root: string): Promise<Map<string, string>> {
  const files = new Map<string, string>();
  const walk = async (relative: string): Promise<void> => {
    for (const entry of await readdir(path.join(root, relative), { withFileTypes: true })) {
      const next = path.join(relative, entry.name);
      if (entry.isDirectory()) await walk(next);
      else files.set(next, (await readFile(path.join(root, next))).toString('base64'));
    }
  };
  await walk('');
  return files;
}

/** Long enough that an opener which was going to run would have run. */
const settle = (): Promise<void> => new Promise((done) => setTimeout(done, 400));

const REFUSED: { args: string[]; status: number; starts: RegExp }[] = [
  { args: ['--help'], status: 0, starts: /^usage: node \.maestro\/sync\.mts/ },
  { args: ['-h'], status: 0, starts: /^usage: node \.maestro\/sync\.mts/ },
  { args: ['help'], status: 0, starts: /^usage: node \.maestro\/sync\.mts/ },
  { args: ['--plan-coverag'], status: 2, starts: /^sync: unknown command "--plan-coverag"\nusage: / },
  { args: ['--no-open', '--reopne'], status: 2, starts: /^sync: unknown command "--reopne"\nusage: / },
  { args: ['publish'], status: 2, starts: /^sync: unknown command "publish"\nusage: / },
];

for (const { args, status, starts } of REFUSED) {
  test(`\`sync.mts ${args.join(' ')}\` exits ${status}, prints the usage, and writes, serves and opens nothing`, async () => {
    const run = await copiedRun();
    try {
      const before = await tree(run.root);
      const done = run.call(args);
      assert.equal(done.status, status, done.out + done.err);
      assert.match(done.out, starts);
      assert.doesNotMatch(done.out, /http:\/\/localhost/);
      await settle();
      assert.equal(existsSync(path.join(run.root, 'serve.json')), false, 'a server was raised');
      assert.equal(existsSync(path.join(run.root, 'opened.log')), false, 'a page was opened');
      assert.deepEqual(await tree(run.root), before);
    } finally {
      await run.dispose();
    }
  });
}

test('the unknown argument is logged as a warning on stderr, and the route as a debug line', async () => {
  const run = await copiedRun();
  try {
    const done = run.call(['--no-open', '--reopne'], { LOG_LEVEL: 'DEBUG' });
    assert.equal(done.status, 2);
    assert.match(done.err, /WARN \[sync\.dispatch\] unknown command .*"argument":"--reopne".*"position":1/);
    assert.match(done.err, /DEBUG \[sync\.dispatch\] .*"route":"unknown"/);
    assert.doesNotMatch(done.out, /WARN|DEBUG/);
  } finally {
    await run.dispose();
  }
});

test('--no-open --reopen together still refresh: the address is printed and exit is 0', async () => {
  const run = await copiedRun();
  try {
    const done = run.call(['--no-open', '--reopen']);
    assert.equal(done.status, 0, done.out + done.err);
    assert.match(done.out, /http:\/\/localhost/);
  } finally {
    await run.dispose();
  }
});

test('a known command still reaches its handler: --validate on a missing file answers in JSON, not with the usage', async () => {
  const run = await copiedRun();
  try {
    const done = run.call(['--validate', path.join(run.root, 'missing.json')]);
    assert.doesNotMatch(done.out, /^usage:/);
    assert.equal(typeof JSON.parse(done.out.split('\n')[0] ?? ''), 'object');
  } finally {
    await run.dispose();
  }
});

test('the helper dispatches exactly the commands its usage names, so neither can drift from the other', async () => {
  const { HANDLERS } = await import('../../skills/maestro/tools/sync.mts');
  assert.deepEqual(Object.keys(HANDLERS).sort(), COMMANDS.map(command => command.flag).sort());
});
