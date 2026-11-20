// The first-commit block a new прогон runs when its project has no repository,
// executed exactly as `phases/0-dials.md` carries it.
//
// The block is prose a model copies into a shell, and the helper that could own
// it is not on disk yet at that step (preflight copies it later). So the test
// reads the fenced block under `<!-- maestro:vcs:init -->` and runs it line by
// line, stopping at the first non-zero exit as the phase says. A wording edit
// that breaks a command fails here, not in a user's project.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const PHASE = fileURLToPath(new URL('../../skills/maestro/phases/0-dials.md', import.meta.url));
const MARKER = '<!-- maestro:vcs:init -->';

/** The command lines of the fenced block that follows the marker. */
async function initBlock(): Promise<string[]> {
  const text = await readFile(PHASE, 'utf8');
  const at = text.indexOf(MARKER);
  assert.ok(at >= 0, `0-dials.md carries no ${MARKER}`);
  const fence = /```sh\n([\s\S]*?)```/.exec(text.slice(at));
  assert.ok(fence, `no fenced sh block follows ${MARKER} in 0-dials.md`);
  const lines = (fence[1] ?? '').split('\n').map(line => line.trim()).filter(Boolean);
  assert.equal(lines[0], 'git init', 'the block starts with git init, so the commit-only path is "from its second line"');
  return lines;
}

interface Sandbox { root: string; project: string; env: NodeJS.ProcessEnv }

async function sandbox(identity: boolean): Promise<Sandbox> {
  const root = await mkdtemp(path.join(tmpdir(), 'vcs-init-'));
  const home = path.join(root, 'home');
  const project = path.join(root, 'project');
  await mkdir(home);
  await mkdir(project);
  const env: NodeJS.ProcessEnv = {
    PATH: process.env.PATH, HOME: home, XDG_CONFIG_HOME: home,
    GIT_CONFIG_NOSYSTEM: '1', GIT_CEILING_DIRECTORIES: root,
    // Without an identity git may guess one from the host name; refuse that,
    // so "no identity" means what the phase checks for.
    GIT_CONFIG_COUNT: '2',
    GIT_CONFIG_KEY_0: 'user.useConfigOnly', GIT_CONFIG_VALUE_0: 'true',
    GIT_CONFIG_KEY_1: 'init.defaultBranch', GIT_CONFIG_VALUE_1: 'main',
  };
  if (identity) {
    Object.assign(env, {
      GIT_AUTHOR_NAME: 'Test', GIT_AUTHOR_EMAIL: 'test@example.invalid',
      GIT_COMMITTER_NAME: 'Test', GIT_COMMITTER_EMAIL: 'test@example.invalid',
    });
  }
  return { root, project, env };
}

function sh(box: Sandbox, command: string): { code: number; out: string; err: string } {
  const run = spawnSync('sh', ['-c', command], { cwd: box.project, env: box.env, encoding: 'utf8' });
  return { code: run.status ?? -1, out: run.stdout.trim(), err: run.stderr.trim() };
}

/** Runs the lines in order and stops at the first failure, as the phase does. */
function runLines(box: Sandbox, lines: string[]): { failed?: string; err?: string } {
  for (const line of lines) {
    const result = sh(box, line);
    if (result.code !== 0) return { failed: line, err: result.err };
  }
  return {};
}

async function withSandbox(identity: boolean, body: (box: Sandbox) => Promise<void>): Promise<void> {
  const box = await sandbox(identity);
  try { await body(box); } finally { await rm(box.root, { recursive: true, force: true }); }
}

test('an empty project gets a HEAD commit a worktree can be made from', async () => {
  const lines = await initBlock();
  await withSandbox(true, async box => {
    assert.notEqual(sh(box, 'git rev-parse --is-inside-work-tree').code, 0, 'the sandbox must start outside any repository');
    const run = runLines(box, lines);
    assert.equal(run.failed, undefined, `${run.failed}: ${run.err}`);
    assert.equal(sh(box, 'git rev-parse --verify --quiet HEAD').code, 0);
    const worktree = sh(box, `git worktree add ${JSON.stringify(path.join(box.root, 'wt'))}`);
    assert.equal(worktree.code, 0, worktree.err);
  });
});

test('the first commit keeps environment files, keys and dependency trees out, and leaves the tree clean', async () => {
  const lines = await initBlock();
  await withSandbox(true, async box => {
    const files: Record<string, string> = {
      'src/a.ts': 'export const a = 1;\n', '.env': 'TOKEN=x\n', '.env.example': 'TOKEN=\n',
      '.env.local': 'TOKEN=y\n', 'key.pem': 'k\n', 'node_modules/x/index.js': 'x\n',
      '__pycache__/m.pyc': 'p', '.venv/bin/python': 'p',
    };
    for (const [name, body] of Object.entries(files)) {
      await mkdir(path.dirname(path.join(box.project, name)), { recursive: true });
      await writeFile(path.join(box.project, name), body, 'utf8');
    }
    const run = runLines(box, lines);
    assert.equal(run.failed, undefined, `${run.failed}: ${run.err}`);
    assert.deepEqual(sh(box, 'git ls-files').out.split('\n').sort(), ['.env.example', 'src/a.ts']);
    assert.equal(sh(box, 'git status --porcelain').out, '', 'a clean tree keeps the dirty-tree question from firing next time');
  });
});

test('without an identity the commit fails, the sequence stops, and the branch stays without a commit', async () => {
  const lines = await initBlock();
  await withSandbox(false, async box => {
    await writeFile(path.join(box.project, 'a.txt'), 'a\n', 'utf8');
    const run = runLines(box, lines);
    assert.match(run.failed ?? '', /^git commit --allow-empty/, `expected the commit to be the failing line, got ${run.failed}`);
    assert.equal(sh(box, 'git rev-parse --is-inside-work-tree').out, 'true');
    assert.notEqual(sh(box, 'git rev-parse --verify --quiet HEAD').code, 0, 'the next прогон sees the no-commit row');
  });
});

test('a repository without a commit is finished by the block from its second line', async () => {
  const lines = await initBlock();
  await withSandbox(true, async box => {
    assert.equal(sh(box, 'git init').code, 0);
    await writeFile(path.join(box.project, 'a.txt'), 'a\n', 'utf8');
    const run = runLines(box, lines.slice(1));
    assert.equal(run.failed, undefined, `${run.failed}: ${run.err}`);
    assert.equal(sh(box, 'git rev-parse --verify --quiet HEAD').code, 0);
    assert.equal(sh(box, 'git ls-files').out, 'a.txt');
  });
});

test('a second прогон in the same project finds a work tree with a commit, so nothing is offered', async () => {
  const lines = await initBlock();
  await withSandbox(true, async box => {
    assert.equal(runLines(box, lines).failed, undefined);
    assert.equal(sh(box, 'git rev-parse --is-inside-work-tree').out, 'true');
    assert.equal(sh(box, 'git rev-parse --verify --quiet HEAD').code, 0);
  });
});
