// The worktree block build step 3 runs, executed exactly as
// `phases/5-build.md` carries it.
//
// An outside reading (2026-12-23) found that step 3 named no commit. Claude
// Code raises its own worktrees from the remote's default branch, a run commits
// locally and never pushes, so a later wave started without the earlier ones.
// The coordinator now makes each tree itself, and this test runs the block
// under `<!-- maestro:worktree:raise -->` against the three shapes a project
// can have. What it cannot show is a host raising a tree on its own; that is a
// manual record in `docs/parity-verification.md`.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { worktree } from '../state/paths.ts';

const PHASE = fileURLToPath(new URL('../../skills/maestro/phases/5-build.md', import.meta.url));
const SLUG = 'landing-page';

/** The fenced block after a marker, with the run's slug and the таск's number filled in. */
async function block(marker: string, number: string): Promise<string> {
  const text = await readFile(PHASE, 'utf8');
  const at = text.indexOf(marker);
  assert.ok(at >= 0, `5-build.md carries no ${marker}`);
  const fence = /```sh\n([\s\S]*?)```/.exec(text.slice(at));
  assert.ok(fence, `no fenced sh block follows ${marker} in 5-build.md`);
  const body = fence[1] ?? '';
  assert.ok(body.includes('<slug>') && body.includes('<NN>'), 'the block names the run and the таск, not a fixed path');
  return body.split('<slug>').join(SLUG).split('<NN>').join(number);
}

const raise = (number: string): Promise<string> => block('<!-- maestro:worktree:raise -->', number);
const drop = (number: string): Promise<string> => block('<!-- maestro:worktree:drop -->', number);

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

/** A repository whose first commit is pushed when it has a remote, and `local` further commits that are not. */
async function repo(shape: { remote: boolean; local: number }): Promise<Repo> {
  const root = await realpath(await mkdtemp(path.join(tmpdir(), 'worktree-base-')));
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
  await writeFile(path.join(project, 'a.txt'), 'base\n', 'utf8');
  must(project, env, 'git add -- a.txt && git commit -q -m base');
  if (shape.remote) {
    must(root, env, 'git init -q --bare remote.git');
    must(project, env, 'git remote add origin ../remote.git && git push -q -u origin main && git remote set-head origin main');
  }
  for (let i = 1; i <= shape.local; i += 1) {
    await writeFile(path.join(project, 'a.txt'), `wave ${i}\n`, 'utf8');
    must(project, env, `git commit -q -a -m 'wave ${i}'`);
  }
  return { root, project, env };
}

async function withRepo(shape: { remote: boolean; local: number }, body: (r: Repo) => Promise<void>): Promise<void> {
  const r = await repo(shape);
  try { await body(r); } finally { await rm(r.root, { recursive: true, force: true }); }
}

const SHAPES = [
  ['a remote and commits it has not been sent', { remote: true, local: 2 }],
  ['a remote that already has every commit', { remote: true, local: 0 }],
  ['no remote', { remote: false, local: 2 }],
] as const;

for (const [name, shape] of SHAPES) {
  test(`with ${name}, the block raises a worktree at the local HEAD and leaves the project clean`, async () => {
    await withRepo(shape, async r => {
      const head = must(r.project, r.env, 'git rev-parse HEAD');
      const run = sh(r.project, r.env, await raise('03'));
      assert.equal(run.code, 0, run.err);
      assert.equal(run.out, `base ${head} head ${head}`, 'the block prints both commits the log line needs');
      const tree = path.join(r.project, worktree(SLUG, 3));
      assert.equal(must(tree, r.env, 'git rev-parse HEAD'), head);
      assert.equal(await readFile(path.join(tree, 'a.txt'), 'utf8'), await readFile(path.join(r.project, 'a.txt'), 'utf8'));
      if (shape.remote && shape.local > 0) {
        assert.notEqual(must(r.project, r.env, 'git rev-parse origin/main'), head, 'the fixture must have unpushed work');
      }
      assert.equal(must(r.project, r.env, 'git status --porcelain'), '', 'the tree must not show up as the project\'s own files');
    });
  });
}

test('a second tree of the wave adds no second exclude line, and a project below the repository root stays clean', async () => {
  await withRepo({ remote: false, local: 1 }, async r => {
    const below = path.join(r.project, 'packages', 'shop');
    await mkdir(below, { recursive: true });
    for (const number of ['01', '02']) assert.equal(sh(below, r.env, await raise(number)).code, 0);
    const exclude = await readFile(path.join(r.project, '.git', 'info', 'exclude'), 'utf8');
    assert.equal(exclude.split('\n').filter(line => line === '**/.claude/worktrees/').length, 1);
    assert.equal(must(r.project, r.env, 'git status --porcelain'), '');
  });
});

test('a tree left by an interrupted wave is refused, never reused or overwritten', async () => {
  await withRepo({ remote: false, local: 1 }, async r => {
    assert.equal(sh(r.project, r.env, await raise('03')).code, 0);
    const left = path.join(r.project, worktree(SLUG, 3), 'left.txt');
    await writeFile(left, 'unsaved\n', 'utf8');
    assert.notEqual(sh(r.project, r.env, await raise('03')).code, 0);
    assert.equal(await readFile(left, 'utf8'), 'unsaved\n');
  });
});

test('dropping a landed tree removes it with its branch, so the same таск can be raised again', async () => {
  await withRepo({ remote: true, local: 1 }, async r => {
    assert.equal(sh(r.project, r.env, await raise('03')).code, 0);
    const tree = path.join(r.project, worktree(SLUG, 3));
    // An executor never commits, so a landed tree still holds its own changes.
    await writeFile(path.join(tree, 'built.txt'), 'built\n', 'utf8');
    const dropped = sh(r.project, r.env, await drop('03'));
    assert.equal(dropped.code, 0, dropped.err);
    assert.equal(must(r.project, r.env, 'git worktree list --porcelain').split('\n').filter(l => l.startsWith('worktree ')).length, 1);
    assert.equal(must(r.project, r.env, 'git branch --list "maestro-*"'), '');
    assert.equal(sh(r.project, r.env, await raise('03')).code, 0);
  });
});
