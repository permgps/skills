// The write probe preflight step 4a runs, executed exactly as
// `phases/0-preflight.md` carries it.
//
// The probe used to be `git status`, a read: a repository the run could read
// but not write passed it, and the run met the refusal at its first landing.
// The block under `<!-- maestro:vcs:write-probe -->` is prose a model copies
// into a shell, so this test reads it from the shipped phase file and runs it
// against real repositories: every legal shape passes and leaves no trace, and
// a git directory the run cannot write fails with git's own words about the
// index lock. A wording edit that breaks the command fails here.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmod, mkdir, mkdtemp, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const PHASE = fileURLToPath(new URL('../../skills/maestro/phases/0-preflight.md', import.meta.url));
const MARKER = '<!-- maestro:vcs:write-probe -->';
const RUN_DIR = '2026-12-06-probe--wip';
const ROOT_IGNORES_MODES = process.getuid?.() === 0;

/** The one command line of the fenced block that follows the marker, with `<dir>` filled in. */
async function probeLine(): Promise<string> {
  const text = await readFile(PHASE, 'utf8');
  const at = text.indexOf(MARKER);
  assert.ok(at >= 0, `0-preflight.md carries no ${MARKER}`);
  const fence = /```sh\n([\s\S]*?)```/.exec(text.slice(at));
  assert.ok(fence, `no fenced sh block follows ${MARKER} in 0-preflight.md`);
  const lines = (fence[1] ?? '').split('\n').map(line => line.trim()).filter(Boolean);
  assert.equal(lines.length, 1, 'the probe is one command, so its exit code is the answer');
  const line = lines[0] ?? '';
  assert.ok(line.includes('<dir>'), 'the probe names the run\'s own directory, not a fixed path');
  return line.split('<dir>').join(RUN_DIR);
}

interface Repo { root: string; project: string; env: NodeJS.ProcessEnv }

function sh(cwd: string, env: NodeJS.ProcessEnv, command: string): { code: number; out: string; err: string } {
  const run = spawnSync('sh', ['-c', command], { cwd, env, encoding: 'utf8' });
  return { code: run.status ?? -1, out: run.stdout.trim(), err: run.stderr.trim() };
}

function must(cwd: string, env: NodeJS.ProcessEnv, command: string): string {
  const run = sh(cwd, env, command);
  assert.equal(run.code, 0, `${command}: ${run.err}`);
  return run.out;
}

/** A repository with a `HEAD` commit and the run's zero-byte `manifest.md`, as preflight step 3 leaves it. */
async function repo(): Promise<Repo> {
  const root = await mkdtemp(path.join(tmpdir(), 'vcs-write-probe-'));
  const home = path.join(root, 'home');
  const project = path.join(root, 'project');
  await mkdir(home);
  await mkdir(project);
  const env: NodeJS.ProcessEnv = {
    PATH: process.env.PATH, HOME: home, XDG_CONFIG_HOME: home,
    GIT_CONFIG_NOSYSTEM: '1', GIT_CEILING_DIRECTORIES: root,
    GIT_CONFIG_COUNT: '1', GIT_CONFIG_KEY_0: 'init.defaultBranch', GIT_CONFIG_VALUE_0: 'main',
    GIT_AUTHOR_NAME: 'Test', GIT_AUTHOR_EMAIL: 'test@example.invalid',
    GIT_COMMITTER_NAME: 'Test', GIT_COMMITTER_EMAIL: 'test@example.invalid',
  };
  must(project, env, 'git init -q');
  await writeFile(path.join(project, 'a.txt'), 'a\n', 'utf8');
  must(project, env, 'git add -- a.txt && git commit -q -m first');
  await placeManifest(project);
  return { root, project, env };
}

async function placeManifest(project: string): Promise<void> {
  await mkdir(path.join(project, '.maestro', RUN_DIR), { recursive: true });
  await writeFile(path.join(project, '.maestro', RUN_DIR, 'manifest.md'), '');
}

async function withRepo(body: (r: Repo) => Promise<void>): Promise<void> {
  const r = await repo();
  try { await body(r); } finally {
    await setWritable(path.join(r.project, '.git'), true).catch(() => undefined);
    await rm(r.root, { recursive: true, force: true });
  }
}

/** Everything the probe could have changed: the index's bytes, the status, the stash, `HEAD`, a leftover lock. Read without optional locks, so the reading itself never rewrites the index. */
async function trace(cwd: string, env: NodeJS.ProcessEnv): Promise<Record<string, unknown>> {
  const gitDir = must(cwd, env, 'git rev-parse --absolute-git-dir');
  return {
    index: (await readFile(path.join(gitDir, 'index'))).toString('base64'),
    status: must(cwd, env, 'git --no-optional-locks status --porcelain --untracked-files=all'),
    staged: must(cwd, env, 'git diff --cached --name-only'),
    stash: must(cwd, env, 'git stash list'),
    head: must(cwd, env, 'git rev-parse HEAD'),
    lock: await stat(path.join(gitDir, 'index.lock')).then(() => true, () => false),
  };
}

async function assertPassesWithoutTrace(cwd: string, env: NodeJS.ProcessEnv): Promise<void> {
  const line = await probeLine();
  const before = await trace(cwd, env);
  const run = sh(cwd, env, line);
  assert.equal(run.code, 0, `${line}: ${run.err}`);
  assert.deepEqual(await trace(cwd, env), before, 'the probe must leave no trace');
}

/** `chmod -R a-w` and back, without shelling out, so the restore runs in `finally`. */
async function setWritable(dir: string, writable: boolean): Promise<void> {
  const entries = await readdir(dir, { withFileTypes: true });
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) await setWritable(full, writable);
    else if (entry.isFile()) await chmod(full, writable ? 0o644 : 0o444);
  }
  await chmod(dir, writable ? 0o755 : 0o555);
}

// --- legal inputs: each must pass and leave nothing behind -------------------

test('a clean repository passes the probe, and nothing is staged', async () => {
  await withRepo(async r => assertPassesWithoutTrace(r.project, r.env));
});

test('a dirty tree with a staged change passes, and the staged set is unchanged', async () => {
  await withRepo(async r => {
    await writeFile(path.join(r.project, 'a.txt'), 'a\nb\n', 'utf8');
    must(r.project, r.env, 'git add -- a.txt');
    await writeFile(path.join(r.project, 'a.txt'), 'a\nb\nc\n', 'utf8');
    await assertPassesWithoutTrace(r.project, r.env);
    assert.equal(must(r.project, r.env, 'git diff --cached --name-only'), 'a.txt');
  });
});

test('a project that ignores .maestro/ passes: --force keeps the probe about writing alone', async () => {
  await withRepo(async r => {
    await writeFile(path.join(r.project, '.gitignore'), '.maestro/\n', 'utf8');
    must(r.project, r.env, 'git add -- .gitignore && git commit -q -m ignore');
    await assertPassesWithoutTrace(r.project, r.env);
    const unforced = sh(r.project, r.env, (await probeLine()).replace(' --force', ''));
    assert.notEqual(unforced.code, 0, 'without --force an ignored path fails for a reason that is not a write refusal');
  });
});

test('a linked worktree passes, its lock living in its own git directory', async () => {
  await withRepo(async r => {
    const wt = path.join(r.root, 'wt');
    must(r.project, r.env, `git worktree add -q ${JSON.stringify(wt)}`);
    await placeManifest(wt);
    await assertPassesWithoutTrace(wt, r.env);
  });
});

// --- refusals: git's own words name the index lock ---------------------------

test('a read-only git directory fails the probe with git\'s Permission denied', { skip: ROOT_IGNORES_MODES && 'root ignores file modes' }, async () => {
  await withRepo(async r => {
    const line = await probeLine();
    await setWritable(path.join(r.project, '.git'), false);
    const run = sh(r.project, r.env, line);
    assert.notEqual(run.code, 0, 'a git directory the run cannot write must fail the probe');
    assert.match(run.err, /index\.lock/);
    assert.match(run.err, /Permission denied/);
  });
});

test('a held index.lock fails the probe with File exists, and the probe leaves the lock alone', async () => {
  await withRepo(async r => {
    const line = await probeLine();
    const lock = path.join(r.project, '.git', 'index.lock');
    await writeFile(lock, '');
    const run = sh(r.project, r.env, line);
    assert.notEqual(run.code, 0);
    assert.match(run.err, /index\.lock/);
    assert.match(run.err, /File exists/);
    await stat(lock); // still there: removing it is the user's, once no git process runs
  });
});
