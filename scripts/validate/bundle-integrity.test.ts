import test from 'node:test';
import assert from 'node:assert/strict';
import { cp, mkdtemp, mkdir, readFile, readdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { metadataVersion } from '../../skills/maestro/tools/runtime/update-check.mts';
import { closingSubject } from '../../skills/maestro/tools/runtime/history.mts';
import { FACTS_END, FACTS_START, STALL_FROM_ROUND, VERDICT_LINE } from '../../skills/maestro/tools/runtime/plan-units.mts';

import {
  BRIEFING_ANCHORS,
  CUT_ANCHORS,
  VOLUME_ANCHORS,
  WORKTREE_ANCHORS,
  DIAGNOSIS_ANCHORS,
  REFERENCE_ANCHORS,
  REPORT_ANCHORS,
  REVIEW_ANCHORS,
  SIGNAL_ANCHORS,
  CODEBASE_ANCHORS,
  RESEARCH_ANCHORS, INTERMITTENT_ANCHORS, OPENSPEC_ANCHORS,
  PROGRESS_LINE_ANCHORS,
  SIZE_ANCHORS,
  STOP_ANCHORS,
  VCS_ANCHORS,
  SCOUT_VCS_ANCHORS,
  TRACE_ANCHORS,
  LANDING_ANCHORS,
  RESUME_ANCHORS,
  ROUND_ANCHORS,
  RECOVERY_ANCHORS,
  RECOVERY_HEADING,
  RECOVERY_REREADS,
  PLAN_UNIT_ANCHORS,
  STALL_ANCHORS,
  STALL_RATIO_WORD,
  STALL_WINDOW_WORD,
  WRITER_ANCHORS,
  GATE_ROUND_BUDGET,
  GATE_ROUND_PHRASE,
  textAfterHandoff,
  bundleProfileFor,
  carriesLeafRule,
  checkBundle,
  checkProcedure,
  COMPLETION_PROCEDURES,
  LEAF_RULE,
  MAESTRO_BUNDLE,
  MANIFEST_ANCHORS,
  MEMORY_ANCHORS,
  misreadFrontmatterValues,
  MODEL_ANCHORS,
  UPDATE_ANCHORS,
  PROJECT_GLOSSARY_FILES,
  procedureSection,
  findRelativeLinks,
  TESTING_ANCHORS,
  parseFrontmatter,
  type BundleProfile,
  type Violation,
} from './bundle-integrity.ts';
import { KNOWN_MEMORY_FILES } from '../memory/markers.ts';
import { parseTables } from './spec-integrity.ts';
import { checkAnswers, parseAnswers, parseOpenSpecDisposition } from '../gates/answers.ts';
import { checkExecutionReturns, parseExecutionReturns } from '../gates/execution-return.ts';

const FRONTMATTER = `---
name: maestro
description: Turn a dictated idea into a finished project.
argument-hint: "[full|semi] <what you want built>"
---
`;

const BASELINE: Record<string, string> = {
  'SKILL.md': `${FRONTMATTER}
# Maestro

| # | Phase | Rules |
|---|---|---|
| 0 | Preflight | [phases/0-preflight.md](phases/0-preflight.md) |
| 1 | Manifest | [phases/1-manifest.md](phases/1-manifest.md) |
`,
  'phases/0-preflight.md': `# Preflight

Create the run state. See [the state contract](../references/state.md).
`,
  'phases/1-manifest.md': `# Manifest

Number the requirements.
`,
  'references/state.md': `# State

Fields.
`,
};

/** `null` removes a baseline file; a string replaces or adds one. */
type Overrides = Record<string, string | null>;

async function makeBundle(overrides: Overrides = {}): Promise<{ dir: string; bundle: string }> {
  const dir = await mkdtemp(path.join(tmpdir(), 'bundle-integrity-'));
  // The bundle lives in a directory named after the skill, because one of the
  // checks is that the frontmatter name and the directory agree.
  const bundle = path.join(dir, 'maestro');
  const files: Overrides = { ...BASELINE, ...overrides };

  for (const [name, body] of Object.entries(files)) {
    if (body === null) continue;
    const target = path.join(bundle, name);
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, body, 'utf8');
  }
  await mkdir(bundle, { recursive: true });
  return { dir, bundle };
}

/**
 * The Maestro layout without the shipped bundle's resident budget and invocation
 * policy. A fixture is a few lines long, so an exact line ceiling would refuse
 * every one of them; those two rules are tested on a copy of the real bundle.
 */
const LAYOUT_ONLY: BundleProfile = {
  name: MAESTRO_BUNDLE.name,
  steps: MAESTRO_BUNDLE.steps,
  prompts: MAESTRO_BUNDLE.prompts,
  other: MAESTRO_BUNDLE.other,
};

async function violationsFor(overrides: Overrides): Promise<Violation[]> {
  const { dir, bundle } = await makeBundle(overrides);
  try {
    return await checkBundle(bundle, LAYOUT_ONLY);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

test('parseFrontmatter reads scalars and strips quotes', () => {
  const { keys, endLine } = parseFrontmatter(FRONTMATTER);
  assert.equal(keys.get('name'), 'maestro');
  assert.equal(keys.get('argument-hint'), '[full|semi] <what you want built>');
  assert.equal(endLine, 5);
});

test('parseFrontmatter reports an unclosed block as absent', () => {
  const { keys, endLine } = parseFrontmatter('---\nname: maestro\n\n# Body\n');
  assert.equal(endLine, 0);
  assert.equal(keys.size, 0);
});

test('parseFrontmatter reports a document without frontmatter as absent', () => {
  assert.equal(parseFrontmatter('# Maestro\n\nNo frontmatter here.\n').endLine, 0);
});

test('findRelativeLinks ignores absolute urls, mail links and bare anchors', () => {
  const links = findRelativeLinks(
    '[a](phases/0-preflight.md) [b](https://example.com) [c](mailto:x@y.z) [d](#section)\n',
  );
  assert.deepEqual(links, [{ target: 'phases/0-preflight.md', line: 1 }]);
});

test('findRelativeLinks strips a trailing anchor from a file target', () => {
  assert.deepEqual(
    findRelativeLinks('[a](phases/1-manifest.md#gates)\n'),
    [{ target: 'phases/1-manifest.md', line: 1 }],
  );
});

test('a consistent bundle produces no violations', async () => {
  assert.deepEqual(await violationsFor({}), []);
});

test('a bundle with no SKILL.md is reported', async () => {
  const violations = await violationsFor({ 'SKILL.md': null });
  assert.equal(violations.length, 1);
  assert.equal(violations[0]?.check, 'entry');
});

// Each shape was put to a real YAML parser (Psych 3.1.0) on 2026-12-23: a
// refused one failed to parse or came back as another value, an accepted one
// came back whole.
const SAFE_VALUES = [
  'Turn a dictated idea into a project — a page, a service.',
  'see https://example.com/a#b for more',
  '"[full|semi] <what: you #want>"',
  "'it''s: quoted'",
  '"quoted" # with a comment',
  'C# and a:b',
  '-dash and ?mark',
  'true',
];
const MISREAD_VALUES: readonly (readonly [string, RegExp])[] = [
  ['Use when: the user asks', /nested key/],
  ['ends with a colon:', /nested key/],
  ['one #two', /comment/],
  ['[full|semi] <what>', /opens with "\["/],
  ['{a} b', /opens with "\{"/],
  ['*bold* text', /opens with "\*"/],
  ['&anchor text', /opens with "&"/],
  ['!tag text', /opens with "!"/],
  ['%directive', /opens with "%"/],
  ['@mention', /opens with "@"/],
  ['`code` first', /opens with "`"/],
  ['> folded', /opens with ">"/],
  ['| literal', /opens with "\|"/],
  ['- item', /opens with "-"/],
  ['# nothing left', /opens with "#"/],
  ['"[full|semi]" <what>', /quotes do not close/],
  ['"never closed', /quotes do not close/],
];

const frontmatterWith = (value: string): string =>
  `---\nname: maestro\ndescription: ${value}\nargument-hint: x\nmetadata:\n  version: "0.0.1"\n---\n\n# Maestro\n`;

test('a frontmatter value YAML reads whole is accepted, nested keys and URLs included', () => {
  for (const value of SAFE_VALUES) {
    assert.deepEqual(misreadFrontmatterValues(frontmatterWith(value)), { checked: 4, misread: [] }, value);
  }
});

test('a frontmatter value YAML would misread is refused on its line, with the reason', async () => {
  for (const [value, reason] of MISREAD_VALUES) {
    const { misread } = misreadFrontmatterValues(frontmatterWith(value));
    assert.deepEqual(misread.map(({ key, line }) => ({ key, line })), [{ key: 'description', line: 3 }], value);
    assert.match(misread[0]?.reason ?? '', reason, value);
  }
  const violations = await violationsFor({
    'SKILL.md': '---\nname: maestro\ndescription: Use when: asked\nargument-hint: x\n---\n\n# Maestro\n',
    'phases/0-preflight.md': null,
    'phases/1-manifest.md': null,
  });
  assert.deepEqual(violations.map(v => [v.check, v.line]), [['frontmatter', 3]]);
  assert.match(violations[0]?.message ?? '', /put the whole value in double quotes/);
});

test('a nested value is checked too, and a colon in the body is nobody\'s business', () => {
  const markdown = '---\nname: maestro\nmetadata:\n  note: a: b\n---\n\nkey: a: b\n';
  assert.deepEqual(misreadFrontmatterValues(markdown).misread.map(({ key, line }) => [key, line]), [['note', 4]]);
});

test('both shipped bundles carry frontmatter YAML reads whole', async () => {
  for (const name of ['maestro', 'scout']) {
    const body = await readFile(fileURLToPath(new URL(`../../skills/${name}/SKILL.md`, import.meta.url)), 'utf8');
    const { checked, misread } = misreadFrontmatterValues(body);
    assert.ok(checked >= 3, `${name}: ${checked} values checked`);
    assert.deepEqual(misread, [], name);
  }
});

test('a missing frontmatter key is reported', async () => {
  const violations = await violationsFor({
    'SKILL.md': `---\nname: maestro\ndescription: x\n---\n\n# Maestro\n`,
    'phases/0-preflight.md': null,
    'phases/1-manifest.md': null,
  });
  assert.equal(violations.length, 1);
  assert.equal(violations[0]?.check, 'frontmatter');
  assert.match(violations[0]?.message ?? '', /missing "argument-hint"/);
});

test('an empty frontmatter value is reported', async () => {
  const violations = await violationsFor({
    'SKILL.md': `---\nname: maestro\ndescription:\nargument-hint: x\n---\n\n# Maestro\n`,
    'phases/0-preflight.md': null,
    'phases/1-manifest.md': null,
  });
  assert.equal(violations.length, 1);
  assert.match(violations[0]?.message ?? '', /"description" is empty/);
});

test('a bundle with no frontmatter at all is reported once', async () => {
  const violations = await violationsFor({
    'SKILL.md': `# Maestro\n`,
    'phases/0-preflight.md': null,
    'phases/1-manifest.md': null,
  });
  assert.equal(violations.length, 1);
  assert.match(violations[0]?.message ?? '', /no closed --- frontmatter/);
});

test('a name that disagrees with the directory is reported', async () => {
  const violations = await violationsFor({
    'SKILL.md': `---\nname: conductor\ndescription: x\nargument-hint: y\n---\n\n# Maestro\n`,
    'phases/0-preflight.md': null,
    'phases/1-manifest.md': null,
  });
  assert.equal(violations.length, 1);
  assert.match(violations[0]?.message ?? '', /does not match directory "maestro"/);
});

test('a link that resolves to nothing is reported', async () => {
  const violations = await violationsFor({
    'phases/1-manifest.md': `# Manifest\n\nSee [the vocabulary](../references/vocabulary.md).\n`,
  });
  assert.equal(violations.length, 1);
  assert.equal(violations[0]?.check, 'links');
  assert.equal(violations[0]?.file, 'phases/1-manifest.md');
  assert.match(violations[0]?.message ?? '', /resolves to nothing/);
});

test('a link that escapes the bundle is reported', async () => {
  const violations = await violationsFor({
    'phases/1-manifest.md': `# Manifest\n\nSee [outside](../../elsewhere.md).\n`,
  });
  assert.equal(violations.length, 1);
  assert.equal(violations[0]?.check, 'links');
  assert.match(violations[0]?.message ?? '', /escapes the bundle/);
});

test('a phase file linking to another phase file is reported', async () => {
  const violations = await violationsFor({
    'phases/1-manifest.md': `# Manifest\n\nAs in [preflight](0-preflight.md).\n`,
  });
  assert.equal(violations.length, 1);
  assert.equal(violations[0]?.check, 'cross-phase');
  assert.match(violations[0]?.message ?? '', /hoist the shared rule/);
});

test('a phase file linked from SKILL.md is not itself a cross-phase link', async () => {
  // SKILL.md is allowed — and required — to reach every phase.
  assert.deepEqual(await violationsFor({}), []);
});

test('a phase file nobody links to is reported', async () => {
  const violations = await violationsFor({
    'phases/2-briefing.md': `# Briefing\n\nAsk the genuine forks.\n`,
  });
  assert.equal(violations.length, 1);
  assert.equal(violations[0]?.check, 'reachability');
  assert.equal(violations[0]?.file, 'phases/2-briefing.md');
});

test('a bundle with no phases directory is valid', async () => {
  const violations = await violationsFor({
    'SKILL.md': `${FRONTMATTER}\n# Maestro\n\nNo phases yet.\n`,
    'phases/0-preflight.md': null,
    'phases/1-manifest.md': null,
    'references/state.md': null,
  });
  assert.deepEqual(violations, []);
});

test('every violation in one bundle is reported, not just the first', async () => {
  const violations = await violationsFor({
    'phases/1-manifest.md': `# Manifest\n\n[gone](../references/gone.md) and [preflight](0-preflight.md).\n`,
    'phases/2-briefing.md': `# Briefing\n\nOrphan.\n`,
  });
  assert.deepEqual(
    violations.map(v => v.check).sort(),
    ['cross-phase', 'links', 'reachability'],
  );
});

// --- prompts: subagent briefs, reachable from the phase that hands them over --

/** A prompt body that also keeps its субагент a leaf, so a test sees only its own finding. */
const brief = (body: string): string => `${body}\n- ${LEAF_RULE}\n`;

test('a prompt linked from a phase file is valid', async () => {
  const violations = await violationsFor({
    'phases/1-manifest.md': `# Manifest\n\nHand over [the reader](../prompts/reader.md).\n`,
    'prompts/reader.md': brief(`# Reader\n\nYou have the brief and nothing else.\n`),
  });
  assert.deepEqual(violations, []);
});

test('a prompt nobody links to is reported', async () => {
  const violations = await violationsFor({
    'prompts/reader.md': brief(`# Reader\n\nOrphan.\n`),
  });
  assert.equal(violations.length, 1);
  assert.equal(violations[0]?.check, 'reachability');
  assert.equal(violations[0]?.file, 'prompts/reader.md');
  assert.match(violations[0]?.message ?? '', /not linked from anywhere/);
});

test('a prompt may be reached from SKILL.md as well as from a phase', async () => {
  const violations = await violationsFor({
    'SKILL.md': `${FRONTMATTER}\n# Maestro\n\n[reader](prompts/reader.md)\n`,
    'phases/0-preflight.md': null,
    'phases/1-manifest.md': null,
    'references/state.md': null,
    'prompts/reader.md': brief(`# Reader\n\nBrief.\n`),
  });
  assert.deepEqual(violations, []);
});

test('a dead link inside a prompt is reported — prompts are checked, not trusted', async () => {
  const violations = await violationsFor({
    'phases/1-manifest.md': `# Manifest\n\nHand over [the reader](../prompts/reader.md).\n`,
    'prompts/reader.md': brief(`# Reader\n\nSee [gone](../references/gone.md).\n`),
  });
  assert.equal(violations.length, 1);
  assert.equal(violations[0]?.check, 'links');
  assert.equal(violations[0]?.file, 'prompts/reader.md');
});

test('a prompt linking into phases/ is reported with its own reason', async () => {
  const violations = await violationsFor({
    'phases/1-manifest.md': `# Manifest\n\nHand over [the reader](../prompts/reader.md).\n`,
    'prompts/reader.md': brief(`# Reader\n\nFirst read [manifest](../phases/1-manifest.md).\n`),
  });
  assert.equal(violations.length, 1);
  assert.equal(violations[0]?.check, 'cross-phase');
  assert.equal(violations[0]?.file, 'prompts/reader.md');
  assert.match(violations[0]?.message ?? '', /stops being an independent brief/);
});

test('a prompt escaping the bundle is reported', async () => {
  const violations = await violationsFor({
    'phases/1-manifest.md': `# Manifest\n\nHand over [the reader](../prompts/reader.md).\n`,
    'prompts/reader.md': brief(`# Reader\n\nSee [outside](../../secrets.md).\n`),
  });
  assert.equal(violations.length, 1);
  assert.equal(violations[0]?.check, 'links');
  assert.match(violations[0]?.message ?? '', /escapes the bundle/);
});

test('a bundle with no prompts directory is valid', async () => {
  assert.deepEqual(await violationsFor({}), []);
});

// --- prompts: every brief keeps its субагент a leaf -------------------------

test('a brief without the leaf rule is reported, and only that brief', async () => {
  const violations = await violationsFor({
    'phases/1-manifest.md': `# Manifest\n\n[reader](../prompts/reader.md) and [other](../prompts/other.md).\n`,
    'prompts/reader.md': brief(`# Reader\n\nBrief.\n`),
    'prompts/other.md': `# Other\n\nBrief.\n`,
  });
  assert.equal(violations.length, 1);
  assert.equal(violations[0]?.check, 'leaf');
  assert.equal(violations[0]?.file, path.join('prompts', 'other.md'));
  assert.match(violations[0]?.message ?? '', /nested прогон/);
});

test('the leaf rule is still found when a paragraph wraps it across lines', () => {
  assert.equal(carriesLeafRule('- Invoke no skill and dispatch no agent;\n  do the work in this context.\n'), true);
  assert.equal(carriesLeafRule('Invoke no skill; do the work in this context.'), false);
});

test('every shipped brief keeps its субагент a leaf, and the executor losing the sentence is the one finding', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'bundle-integrity-leaf-'));
  const copy = path.join(dir, 'maestro');
  try {
    await cp(fileURLToPath(new URL('../../skills/maestro', import.meta.url)), copy, { recursive: true });
    assert.deepEqual(await checkBundle(copy), []);

    const executor = path.join(copy, 'prompts', 'executor.md');
    const words = LEAF_RULE.split(' ').map(word => word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    const sentence = new RegExp(words.join('\\s+'));
    const body = await readFile(executor, 'utf8');
    assert.match(body, sentence);
    await writeFile(executor, body.replace(sentence, ''), 'utf8');

    const violations = await checkBundle(copy);
    assert.equal(violations.length, 1);
    assert.equal(violations[0]?.check, 'leaf');
    assert.equal(violations[0]?.file, path.join('prompts', 'executor.md'));
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

// --- the second bundle, and what the widening costs -------------------------

const SCOUT_FRONTMATTER = `---
name: scout
description: Reconnaissance before a brief becomes a project.
argument-hint: "<what you want built, however incomplete>"
---
`;

const SCOUT_BASELINE: Record<string, string> = {
  'SKILL.md': `${SCOUT_FRONTMATTER}
# Scout

| # | Step | Rules |
|---|---|---|
| 1 | Ground | [steps/1-ground.md](steps/1-ground.md) |
| 2 | Search | [steps/2-search.md](steps/2-search.md) |
`,
  'steps/1-ground.md': `# Ground

Read what the user gave you. Then read the search step file.
`,
  'steps/2-search.md': `# Search

Two sweeps.
`,
};

async function scoutViolationsFor(overrides: Overrides = {}): Promise<Violation[]> {
  const dir = await mkdtemp(path.join(tmpdir(), 'bundle-integrity-scout-'));
  const bundle = path.join(dir, 'scout');
  const files: Overrides = { ...SCOUT_BASELINE, ...overrides };
  for (const [name, body] of Object.entries(files)) {
    if (body === null) continue;
    const target = path.join(bundle, name);
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, body, 'utf8');
  }
  await mkdir(bundle, { recursive: true });
  try {
    return await checkBundle(bundle, bundleProfileFor(bundle));
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

test('a bundle whose steps live in steps/ passes under its own profile', async () => {
  assert.deepEqual(await scoutViolationsFor(), []);
});

test('a step file not linked from SKILL.md is reported, and named as a step', async () => {
  const violations = await scoutViolationsFor({ 'steps/3-grill.md': '# Grill\n\nAsk.\n' });
  assert.equal(violations.length, 1);
  assert.equal(violations[0]?.check, 'reachability');
  assert.match(violations[0]?.message ?? '', /^steps file is not linked/);
});

test('a step file linking to another step file is reported', async () => {
  const violations = await scoutViolationsFor({
    'steps/1-ground.md': '# Ground\n\nThen [search](2-search.md).\n',
  });
  assert.equal(violations.length, 1);
  assert.equal(violations[0]?.check, 'cross-phase');
  assert.match(violations[0]?.message ?? '', /^steps file links to/);
});

test('markdown in a directory no profile accounts for is reported, not ignored', async () => {
  // This is the failure mode the widening exists to convert from silence into an
  // error: before profiles, a bundle whose step directory had another name was
  // checked as though it had no steps at all, and the run said OK.
  const violations = await scoutViolationsFor({ 'notes/anything.md': '# Notes\n' });
  assert.equal(violations.length, 1);
  assert.equal(violations[0]?.check, 'directories');
  assert.match(violations[0]?.message ?? '', /does not account for it/);
});

test('the maestro profile still accepts references/, which scout does not have', async () => {
  assert.deepEqual(await violationsFor({}), []);
  const violations = await scoutViolationsFor({ 'references/anything.md': '# Ref\n' });
  assert.equal(violations.length, 1);
  assert.equal(violations[0]?.check, 'directories');
});

test('bundleProfileFor picks the profile from the bundle directory name', () => {
  assert.equal(bundleProfileFor('skills/scout').steps, 'steps');
  assert.equal(bundleProfileFor('skills/maestro').steps, 'phases');
  assert.equal(bundleProfileFor('/tmp/whatever').steps, 'phases');
});

test('procedure scaffold rejects missing evidence/outcome instructions', () => {
  const body = 'Entry: inputs\n1. Run check\nReturn fields: id, result\nUnavailable stays incomplete. Next action: review.\nValid: capture passes. Invalid: fabricated pass.';
  assert.deepEqual(checkProcedure(body), []);
  assert.deepEqual(checkProcedure(body.replace('Return fields: id, result', '')), ['output fields']);
  assert.deepEqual(checkProcedure(body.replace('Unavailable stays incomplete.', '')), ['missing-capability outcome']);
});

test('the shipped readiness protocol is a declared procedure and loses it without an Invalid example', async () => {
  assert.ok(COMPLETION_PROCEDURES.some(([file, heading]) =>
    file === 'references/verification-procedures.md' && heading === 'Readiness Protocol'));
  const body = await readFile(new URL('../../skills/maestro/references/verification-procedures.md', import.meta.url), 'utf8');
  const section = procedureSection(body, 'Readiness Protocol');
  assert.match(section, /setup_failed/);
  assert.deepEqual(checkProcedure(section), []);
  assert.deepEqual(checkProcedure(section.replace('Invalid:', 'Counterexample')), ['invalid example']);
});

test('autonomous runtime imports reject external, missing, escaped and obsolete executable dependencies', async () => {
  const { checkRuntimeImports } = await import('./bundle-integrity.ts');
  const dir = await mkdtemp(path.join(tmpdir(), 'runtime-closure-'));
  const tools = path.join(dir, 'tools');
  try {
    await mkdir(path.join(tools, 'runtime'), { recursive: true });
    await writeFile(path.join(tools, 'runtime', 'module.mts'), 'export const value = 1;');
    const entry = path.join(tools, 'sync.mts');
    await writeFile(entry, "import { value } from './runtime/module.mts';");
    assert.deepEqual(await checkRuntimeImports(tools), []);
    for (const source of ["import 'third-party';", "import './runtime/missing.mts';",
      "import '../../scripts/state/read.ts';", "import '/absolute/development/file.mts';",
      "import(variable);", "import 'node:missing-builtin';", "spawn('python3', ['sync.py']);"]) {
      await writeFile(entry, source);
      assert.ok((await checkRuntimeImports(tools)).length > 0, source);
    }
    await writeFile(entry, "import './runtime/module.mts';");
    await writeFile(path.join(tools, 'sync.py'), '# obsolete helper');
    assert.ok((await checkRuntimeImports(tools)).some(item => item.message.includes('obsolete Python')));
    await rm(path.join(tools, 'sync.py'));
    await rm(entry);
    assert.ok((await checkRuntimeImports(tools)).some(item => item.message.includes('entrypoint')));
    await rm(path.join(tools, 'runtime'), { recursive: true });
    assert.ok((await checkRuntimeImports(tools)).some(item => item.message.includes('runtime tree')));
  } finally { await rm(dir, { recursive: true, force: true }); }
});

test('runtime import scanning ignores quoted data and comments and rejects imports hidden in template expressions', async () => {
  const { runtimeImports } = await import('./bundle-integrity.ts');
  assert.deepEqual(runtimeImports("const data = { from: 'value' }; // import 'external';\nimport './runtime/module.mts';").imports, ['./runtime/module.mts']);
  // Object data has a colon, so the scanner must not treat it as a from declaration.
  assert.deepEqual(runtimeImports("const data = { 'from': 'value' }; // import 'external';\nimport './runtime/module.mts';").imports, ['./runtime/module.mts']);
  assert.equal(runtimeImports('const data = `${await import("external")}`;').computed, true);
});

// --- the memory read path, end to end ---------------------------------------

/** A copy of the shipped bundle, so each test differs from the real one by one edit. */
async function withShippedCopy(body: (copy: string) => Promise<void>): Promise<void> {
  const dir = await mkdtemp(path.join(tmpdir(), 'bundle-integrity-memory-'));
  const copy = path.join(dir, 'maestro');
  try {
    await cp(fileURLToPath(new URL('../../skills/maestro', import.meta.url)), copy, { recursive: true });
    await body(copy);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

test('every memory anchor names a file the shipped bundle has, and the bundle carries them all', async () => {
  await withShippedCopy(async copy => {
    for (const anchor of MEMORY_ANCHORS) {
      const body = await readFile(path.join(copy, anchor.file), 'utf8');
      assert.ok(body.replace(/\s+/g, ' ').includes(anchor.literal), `${anchor.file}: ${anchor.literal}`);
    }
    assert.deepEqual((await checkBundle(copy)).filter(v => v.check === 'memory'), []);
  });
});

test('preflight losing its memory read is a memory finding named on preflight, and the call left behind is one the helper refuses', async () => {
  await withShippedCopy(async copy => {
    const preflight = path.join(copy, 'phases', '0-preflight.md');
    const body = await readFile(preflight, 'utf8');
    assert.ok(body.includes('sync.mts --memory-read'));
    await writeFile(preflight, body.split('sync.mts --memory-read').join('sync.mts'), 'utf8');

    const violations = await checkBundle(copy);
    const memory = violations.filter(v => v.check === 'memory');
    assert.equal(memory.length, 1, JSON.stringify(violations));
    assert.equal(memory[0]?.file, path.join('phases', '0-preflight.md'));
    assert.match(memory[0]?.message ?? '', /nothing ever reads them/);
    // What is left is `sync.mts --run-dir <dir>`, which the helper refuses as unknown.
    const calls = violations.filter(v => v.check !== 'memory');
    assert.ok(calls.length > 0 && calls.every(v => v.check === 'helper-commands' && /"sync\.mts --run-dir" names no command/.test(v.message)), JSON.stringify(calls));
  });
});

test('the plan losing the Terms table header is reported on the plan phase', async () => {
  await withShippedCopy(async copy => {
    const plan = path.join(copy, 'phases', '4-plan.md');
    const body = await readFile(plan, 'utf8');
    await writeFile(plan, body.replace("| Term | Meaning | Name in code | Words to avoid | User's wording |", '| Term | Meaning |'), 'utf8');
    const violations = (await checkBundle(copy)).filter(v => v.check === 'memory');
    assert.deepEqual(violations.map(v => v.file), [path.join('phases', '4-plan.md')]);
  });
});

test('a brief that hands its субагент prior.md is reported, while withholding it is not', async () => {
  await withShippedCopy(async copy => {
    const executor = path.join(copy, 'prompts', 'executor.md');
    const body = await readFile(executor, 'utf8');
    await writeFile(executor, body.replace('# ', '# Also read `.maestro/<dir>/prior.md` first.\n\n# '), 'utf8');
    const violations = (await checkBundle(copy)).filter(v => v.check === 'memory');
    assert.deepEqual(violations.map(v => v.file), [path.join('prompts', 'executor.md')]);
    assert.match(violations[0]?.message ?? '', /only withhold it/);
  });
});

// --- where the work stands between прогоны ------------------------------------

const PROGRESS_LITERALS = [
  '--commit-summary', 'commits since the last closure not summarised:', '### Leftovers —',
  'changed since the last closure', 'PROGRESS.md',
];
const PROGRESS_ANCHORS = MEMORY_ANCHORS.filter(anchor => PROGRESS_LITERALS.includes(anchor.literal));

test('the progress path has its five anchors in the memory path', () => {
  assert.deepEqual(PROGRESS_ANCHORS.map(anchor => anchor.literal), PROGRESS_LITERALS);
});

for (const anchor of PROGRESS_ANCHORS) {
  test(`${anchor.file} losing "${anchor.literal}" is the one memory finding, named on that file`, async () => {
    await withShippedCopy(async copy => {
      const target = path.join(copy, anchor.file);
      const flat = (await readFile(target, 'utf8')).replace(/\s+/g, ' ');
      assert.ok(flat.includes(anchor.literal), `${anchor.file} carries no "${anchor.literal}"`);
      await writeFile(target, flat.split(anchor.literal).join('removed'), 'utf8');
      const violations = (await checkBundle(copy)).filter(v => v.check === 'memory');
      assert.deepEqual(violations.map(v => v.file), [anchor.file.split('/').join(path.sep)]);
      assert.ok((violations[0]?.message ?? '').includes(anchor.literal), violations[0]?.message);
    });
  });
}

// --- version control is offered before anything else is asked ---------------

async function withScoutCopy(body: (copy: string) => Promise<void>): Promise<void> {
  const dir = await mkdtemp(path.join(tmpdir(), 'bundle-integrity-scout-'));
  const copy = path.join(dir, 'scout');
  try {
    await cp(fileURLToPath(new URL('../../skills/scout', import.meta.url)), copy, { recursive: true });
    await body(copy);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

test('the shipped bundles carry every version-control anchor, and report none missing', async () => {
  await withShippedCopy(async copy => {
    for (const anchor of VCS_ANCHORS) {
      const body = await readFile(path.join(copy, anchor.file), 'utf8');
      assert.ok(body.replace(/\s+/g, ' ').includes(anchor.literal), `${anchor.file}: ${anchor.literal}`);
    }
    assert.deepEqual((await checkBundle(copy)).filter(v => v.check === 'vcs'), []);
  });
  await withScoutCopy(async copy => {
    assert.deepEqual((await checkBundle(copy, bundleProfileFor(copy))).filter(v => v.check === 'vcs'), []);
  });
});

for (const anchor of VCS_ANCHORS) {
  test(`${anchor.file} losing "${anchor.literal}" is the one vcs finding, named on that file`, async () => {
    await withShippedCopy(async copy => {
      const target = path.join(copy, anchor.file);
      const flat = (await readFile(target, 'utf8')).replace(/\s+/g, ' ');
      assert.ok(flat.includes(anchor.literal), `${anchor.file} carries no "${anchor.literal}"`);
      await writeFile(target, flat.split(anchor.literal).join('removed'), 'utf8');
      const violations = (await checkBundle(copy)).filter(v => v.check === 'vcs');
      assert.deepEqual(violations.map(v => v.file), [anchor.file.split('/').join(path.sep)]);
      assert.ok((violations[0]?.message ?? '').includes(anchor.literal), violations[0]?.message);
    });
  });
}

// --- a mock names where its behaviour came from, a row keeps its strength ----

for (const [check, anchors] of [
  ['testing', TESTING_ANCHORS.filter(anchor => /mock|that behaviour came from/i.test(anchor.literal))],
  ['manifest', MANIFEST_ANCHORS],
  ['cut', CUT_ANCHORS.filter(anchor => /runtime resource|never a port|modes|cross-product|real project file|combination/i.test(anchor.literal))],
] as const) {
  test(`the ${check} anchors of the eighth outside reading are carried by the shipped bundle`, async () => {
    assert.ok(anchors.length >= 3, `${check}: ${anchors.length} anchors`);
    await withShippedCopy(async copy => {
      assert.deepEqual((await checkBundle(copy)).filter(v => v.check === check), []);
    });
  });
  for (const anchor of anchors) {
    test(`${anchor.file} losing "${anchor.literal}" is the one ${check} finding, named on that file`, async () => {
      await withShippedCopy(async copy => {
        const target = path.join(copy, anchor.file);
        const flat = (await readFile(target, 'utf8')).replace(/\s+/g, ' ');
        assert.ok(flat.includes(anchor.literal), `${anchor.file} carries no "${anchor.literal}"`);
        await writeFile(target, flat.split(anchor.literal).join('removed'), 'utf8');
        const violations = (await checkBundle(copy)).filter(v => v.check === check);
        assert.deepEqual(violations.map(v => v.file), [anchor.file.split('/').join(path.sep)]);
        assert.ok((violations[0]?.message ?? '').includes(anchor.literal), violations[0]?.message);
      });
    });
  }
}

// --- an isolated таск starts from the commit it was handed ------------------

test('every worktree anchor names a file the shipped bundle has, and the bundle carries them all', async () => {
  await withShippedCopy(async copy => {
    for (const anchor of WORKTREE_ANCHORS) {
      const body = await readFile(path.join(copy, anchor.file), 'utf8');
      assert.ok(body.replace(/\s+/g, ' ').includes(anchor.literal), `${anchor.file}: ${anchor.literal}`);
    }
    assert.deepEqual((await checkBundle(copy)).filter(v => v.check === 'worktree'), []);
  });
});

for (const anchor of WORKTREE_ANCHORS) {
  test(`${anchor.file} losing "${anchor.literal}" is the one worktree finding, named on that file`, async () => {
    await withShippedCopy(async copy => {
      const target = path.join(copy, anchor.file);
      const flat = (await readFile(target, 'utf8')).replace(/\s+/g, ' ');
      assert.ok(flat.includes(anchor.literal), `${anchor.file} carries no "${anchor.literal}"`);
      await writeFile(target, flat.split(anchor.literal).join('removed'), 'utf8');
      const violations = (await checkBundle(copy)).filter(v => v.check === 'worktree');
      assert.deepEqual(violations.map(v => v.file), [anchor.file.split('/').join(path.sep)]);
      assert.ok((violations[0]?.message ?? '').includes(anchor.literal), violations[0]?.message);
    });
  });
}

for (const anchor of SCOUT_VCS_ANCHORS) {
  test(`scout ${anchor.file} losing "${anchor.literal}" is the one vcs finding, named on that file`, async () => {
    await withScoutCopy(async copy => {
      const target = path.join(copy, anchor.file);
      const flat = (await readFile(target, 'utf8')).replace(/\s+/g, ' ');
      assert.ok(flat.includes(anchor.literal), `scout ${anchor.file} carries no "${anchor.literal}"`);
      await writeFile(target, flat.split(anchor.literal).join('removed'), 'utf8');
      const violations = (await checkBundle(copy, bundleProfileFor(copy))).filter(v => v.check === 'vcs');
      assert.deepEqual(violations.map(v => v.file), [anchor.file.split('/').join(path.sep)]);
    });
  });
}

test('a brief that hands its субагент PROGRESS.md is reported, while withholding it is not', async () => {
  await withShippedCopy(async copy => {
    const executor = path.join(copy, 'prompts', 'executor.md');
    const body = await readFile(executor, 'utf8');
    await writeFile(executor, body.replace('# ', '# Also read `.maestro/PROGRESS.md` first.\n\n# '), 'utf8');
    const violations = (await checkBundle(copy)).filter(v => v.check === 'memory');
    assert.deepEqual(violations.map(v => v.file), [path.join('prompts', 'executor.md')]);
    assert.match(violations[0]?.message ?? '', /PROGRESS\.md outside/);
  });
});

const COMMIT_READER_ANCHORS = MEMORY_ANCHORS.filter(anchor => anchor.file === 'prompts/commit-reader.md');

test('the commit reader is anchored to drop merges and every memory file the helper leaves out', () => {
  assert.deepEqual(COMMIT_READER_ANCHORS.map(anchor => anchor.literal),
    ['--no-merges', ...KNOWN_MEMORY_FILES.map(name => `\`${name}\``)]);
});

test('a commit reader brief that says merges are already gone, and names no memory file, is reported on that brief', async () => {
  await withShippedCopy(async copy => {
    const reader = path.join(copy, 'prompts', 'commit-reader.md');
    let body = await readFile(reader, 'utf8');
    for (const anchor of COMMIT_READER_ANCHORS) body = body.split(anchor.literal).join('removed');
    await writeFile(reader, body, 'utf8');
    const violations = (await checkBundle(copy)).filter(v => v.check === 'memory');
    assert.deepEqual(violations.map(v => v.file), COMMIT_READER_ANCHORS.map(() => path.join('prompts', 'commit-reader.md')));
  });
});

// --- the project glossary is read, never written ------------------------------

const GLOSSARY_ANCHORS = MEMORY_ANCHORS.filter(anchor => /glossary|\(not: x, y\)/.test(anchor.literal));

test('the project glossary has its five anchors in the memory path', () => {
  assert.equal(GLOSSARY_ANCHORS.length, 5);
});

for (const anchor of GLOSSARY_ANCHORS) {
  test(`${anchor.file} losing "${anchor.literal}" is the one memory finding, named on that file`, async () => {
    await withShippedCopy(async copy => {
      const target = path.join(copy, anchor.file);
      const body = await readFile(target, 'utf8');
      // The literal may wrap in the shipped text; collapse it the way the check reads it.
      const flat = body.replace(/\s+/g, ' ');
      assert.ok(flat.includes(anchor.literal), `${anchor.file} carries no "${anchor.literal}"`);
      await writeFile(target, flat.split(anchor.literal).join('removed'), 'utf8');
      const violations = (await checkBundle(copy)).filter(v => v.check === 'memory');
      assert.deepEqual(violations.map(v => v.file), [anchor.file.split('/').join(path.sep)]);
      assert.ok((violations[0]?.message ?? '').includes(anchor.literal), violations[0]?.message);
    });
  });
}

test('a brief that names a project glossary file is reported, while withholding it is not', async () => {
  await withShippedCopy(async copy => {
    const executor = path.join(copy, 'prompts', 'executor.md');
    const body = await readFile(executor, 'utf8');
    await writeFile(executor, body.replace('# ', '# Read GLOSSARY.md at the project root first.\n\n# '), 'utf8');
    const violations = (await checkBundle(copy)).filter(v => v.check === 'memory');
    assert.deepEqual(violations.map(v => v.file), [path.join('prompts', 'executor.md')]);
    assert.match(violations[0]?.message ?? '', /brief names GLOSSARY\.md .*only through prior\.md/);

    const acceptance = path.join(copy, 'prompts', 'acceptance-reader.md');
    const reader = await readFile(acceptance, 'utf8');
    assert.ok(reader.includes('## What You Are Not Given'));
    await writeFile(executor, body, 'utf8');
    await writeFile(acceptance, reader.replace('## What You Are Not Given\n',
      '## What You Are Not Given\n\nThe project glossary (`GLOSSARY-MAP.md`, `CONTEXT.md`) is withheld.\n'), 'utf8');
    assert.deepEqual((await checkBundle(copy)).filter(v => v.check === 'memory'), []);
  });
});

test('every project glossary file name the runtime reads is one the brief check watches', async () => {
  const { GLOSSARY_FILES, GLOSSARY_MAPS } = await import('../../skills/maestro/tools/runtime/memory.mts');
  assert.deepEqual([...PROJECT_GLOSSARY_FILES].sort(), [...GLOSSARY_MAPS, ...GLOSSARY_FILES].sort());
});

test('a phase file that says a bare glossary is reported on its line, and the full name, a file name and a code span are not', async () => {
  await withShippedCopy(async copy => {
    const plan = path.join(copy, 'phases', '4-plan.md');
    const body = await readFile(plan, 'utf8');
    const line = body.split('\n').length + 3;
    await writeFile(plan, `${body}\nA project\nglossary wraps; GLOSSARY-MAP.md is a name; \`glossary\` is a field.\nThe glossary is blurred.\n`, 'utf8');
    const violations = (await checkBundle(copy)).filter(v => v.check === 'naming');
    assert.deepEqual(violations.map(v => [v.file, v.line]), [[path.join('phases', '4-plan.md'), line]]);
    assert.match(violations[0]?.message ?? '', /say "project glossary"/);
  });
});

test('a bare glossary in a reference file is reported too', async () => {
  await withShippedCopy(async copy => {
    const references = (await readdir(path.join(copy, 'references'))).filter(name => name.endsWith('.md'));
    const target = path.join(copy, 'references', references[0]!);
    await writeFile(target, `${await readFile(target, 'utf8')}\nSee the glossary.\n`, 'utf8');
    const violations = (await checkBundle(copy)).filter(v => v.check === 'naming');
    assert.deepEqual(violations.map(v => v.file), [path.join('references', references[0]!)]);
  });
});

// --- briefing proposes, the user disposes -------------------------------------

const SHIPPED_BRIEFING = fileURLToPath(new URL('../../skills/maestro/phases/2-briefing.md', import.meta.url));

/** The fenced `answers.md` template step 4 of the shipped briefing phase prescribes. */
async function shippedAnswersTemplate(): Promise<string> {
  const body = await readFile(SHIPPED_BRIEFING, 'utf8');
  const match = /```markdown\n(### R\d{2,}[\s\S]*?)```/.exec(body);
  assert.ok(match, 'phases/2-briefing.md carries no fenced answers.md entry');
  return match[1]!;
}

test('every briefing anchor names a file the shipped bundle has, and the bundle carries them all', async () => {
  await withShippedCopy(async copy => {
    for (const anchor of BRIEFING_ANCHORS) {
      const body = await readFile(path.join(copy, anchor.file), 'utf8');
      assert.ok(body.replace(/\s+/g, ' ').includes(anchor.literal), `${anchor.file}: ${anchor.literal}`);
    }
    assert.deepEqual((await checkBundle(copy)).filter(v => v.check === 'briefing'), []);
  });
});

test('briefing losing the repository-fact row is the one finding, named on the briefing phase', async () => {
  await withShippedCopy(async copy => {
    const briefing = path.join(copy, 'phases', '2-briefing.md');
    const body = await readFile(briefing, 'utf8');
    const row = body.split('\n').find(line => line.startsWith('| The answer is a fact about the repository'));
    assert.ok(row);
    await writeFile(briefing, body.replace(`${row}\n`, ''), 'utf8');

    const violations = await checkBundle(copy);
    assert.equal(violations.length, 1, JSON.stringify(violations));
    assert.equal(violations[0]?.check, 'briefing');
    assert.equal(violations[0]?.file, path.join('phases', '2-briefing.md'));
    assert.match(violations[0]?.message ?? '', /never put to the user/);
  });
});

test('SKILL.md losing «Не понял» is reported on SKILL.md', async () => {
  await withShippedCopy(async copy => {
    const skill = path.join(copy, 'SKILL.md');
    const body = await readFile(skill, 'utf8');
    await writeFile(skill, body.replace('«Не понял» is not an answer', '«Не понял» is a reply'), 'utf8');
    const violations = (await checkBundle(copy)).filter(v => v.check === 'briefing');
    assert.deepEqual(violations.map(v => v.file), ['SKILL.md']);
  });
});

test('SKILL.md losing what silence means is the one finding, named on SKILL.md', async () => {
  await withShippedCopy(async copy => {
    const skill = path.join(copy, 'SKILL.md');
    const body = await readFile(skill, 'utf8');
    const without = body.replace(/an empty or cancelled reply, a\s+preselected option or elapsed time/, 'a shrug');
    assert.notEqual(without, body, 'SKILL.md does not say what silence means');
    await writeFile(skill, without, 'utf8');
    const violations = (await checkBundle(copy)).filter(v => v.check === 'briefing');
    assert.deepEqual(violations.map(v => v.file), ['SKILL.md']);
    assert.match(violations[0]?.message ?? '', /consent the user never gave/);
  });
});

test('the answers.md template the briefing phase ships passes the G1 answers check', async () => {
  const entries = parseAnswers(await shippedAnswersTemplate());
  assert.equal(entries.length, 1);
  assert.equal(entries[0]?.requirementId, 'R03');
  assert.deepEqual(entries[0]?.options?.map(option => option.recommended), [true, false]);
  assert.deepEqual(checkAnswers(entries), []);
});

/** The fenced leftovers entry step 4 of the shipped briefing phase prescribes. */
async function shippedLeftoversTemplate(): Promise<string> {
  const body = await readFile(SHIPPED_BRIEFING, 'utf8');
  const match = /```markdown\n(### Leftovers —[\s\S]*?)```/.exec(body);
  assert.ok(match, 'phases/2-briefing.md carries no fenced leftovers entry');
  return match[1]!;
}

test('the leftovers template the briefing phase ships passes the G1 answers check with no требование', async () => {
  const entries = parseAnswers(await shippedLeftoversTemplate());
  assert.equal(entries.length, 1);
  assert.equal(entries[0]?.leftovers, true);
  assert.equal(entries[0]?.requirementId, '');
  assert.deepEqual(checkAnswers(entries), []);
});

test('the shipped template without its Chosen line is exactly one G1 finding', async () => {
  const template = await shippedAnswersTemplate();
  const withoutChosen = template.split('\n').filter(line => !line.startsWith('Chosen:')).join('\n');
  const findings = checkAnswers(parseAnswers(withoutChosen));
  assert.equal(findings.length, 1);
  assert.equal(findings[0]?.requirementId, 'R03');
});

// --- executors write tests that can fail --------------------------------------

const SHIPPED_EXECUTOR = fileURLToPath(new URL('../../skills/maestro/prompts/executor.md', import.meta.url));

test('every testing anchor names a file the shipped bundle has, and the bundle carries them all', async () => {
  await withShippedCopy(async copy => {
    for (const anchor of TESTING_ANCHORS) {
      const body = await readFile(path.join(copy, anchor.file), 'utf8');
      assert.ok(body.replace(/\s+/g, ' ').includes(anchor.literal), `${anchor.file}: ${anchor.literal}`);
    }
    assert.deepEqual((await checkBundle(copy)).filter(v => v.check === 'testing'), []);
  });
});

test('the executor brief losing its skip line is the one finding, named on the executor brief', async () => {
  await withShippedCopy(async copy => {
    const executor = path.join(copy, 'prompts', 'executor.md');
    const body = await readFile(executor, 'utf8');
    await writeFile(executor, body.replace('A skipped or pending test is not a pass', 'Skipped tests are fine'), 'utf8');

    const violations = await checkBundle(copy);
    assert.equal(violations.length, 1, JSON.stringify(violations));
    assert.equal(violations[0]?.check, 'testing');
    assert.equal(violations[0]?.file, path.join('prompts', 'executor.md'));
    assert.match(violations[0]?.message ?? '', /skip itself and exit green/);
  });
});

test('the plan phase losing its Test surface row is reported on the plan phase', async () => {
  await withShippedCopy(async copy => {
    const plan = path.join(copy, 'phases', '4-plan.md');
    const body = await readFile(plan, 'utf8');
    const row = body.split('\n').find(line => line.startsWith('| Test surface |'));
    assert.ok(row);
    await writeFile(plan, body.replace(`${row}\n`, ''), 'utf8');
    const violations = (await checkBundle(copy)).filter(v => v.check === 'testing');
    assert.deepEqual(violations.map(v => v.file), [path.join('phases', '4-plan.md')]);
  });
});

test('the verification procedures losing the first-build red rule are reported, though no link pass reads them', async () => {
  await withShippedCopy(async copy => {
    const procedures = path.join(copy, 'references', 'verification-procedures.md');
    const body = (await readFile(procedures, 'utf8')).replace(/\s+/g, ' ');
    await writeFile(procedures, body.replace('executor writes is seen failing on one of its named assertions', 'executor writes passes'), 'utf8');
    const violations = (await checkBundle(copy)).filter(v => v.check === 'testing');
    assert.deepEqual(violations.map(v => v.file), [path.join('references', 'verification-procedures.md')]);
  });
});

/** What carries «a return is checked at intake, and a refused one is resent once». */
const INTAKE_LITERALS: readonly [string, string][] = [
  ['phases/5-build.md', 'node .maestro/sync.mts --returns-check <return file> --root <its worktree, or the project root> --base <the commit the таск was handed>'],
  ['phases/5-build.md', 'A resend is not a retry'],
  ['phases/8-repair.md', '--base <the parent commit>'],
  ['references/verification-procedures.md', '`sync.mts --returns-check` is the mechanical half of this refusal'],
  ['prompts/executor.md', 'checked mechanically before anything in it is read'],
  ['prompts/reviewer.md', 'the facts intake left `unchecked`'],
];

test('each file that carries the intake check reports losing its line, on that file alone', async () => {
  for (const [file, literal] of INTAKE_LITERALS) {
    await withShippedCopy(async copy => {
      const target = path.join(copy, ...file.split('/'));
      const body = (await readFile(target, 'utf8')).replace(/\s+/g, ' ');
      assert.ok(body.includes(literal), `${file} does not carry "${literal}"`);
      await writeFile(target, body.replace(literal, 'removed'), 'utf8');
      const violations = (await checkBundle(copy)).filter(v => v.check === 'testing');
      assert.deepEqual(violations.map(v => v.file), [path.join(...file.split('/'))], literal);
    });
  }
});

/** The fenced return block part 5 of the shipped executor brief prescribes. */
async function shippedReturnTemplate(): Promise<string> {
  return readFile(SHIPPED_EXECUTOR, 'utf8');
}

test('the return template the executor brief ships passes the return-block parser', async () => {
  const blocks = parseExecutionReturns(await shippedReturnTemplate());
  assert.equal(blocks.length, 1);
  assert.equal(blocks[0]?.red?.kind, 'run');
  assert.deepEqual(checkExecutionReturns(blocks, 'prompts/executor.md'), []);
});

test('the shipped return template without its red run is exactly one red-missing violation', async () => {
  const lines = (await shippedReturnTemplate()).split('\n');
  const start = lines.findIndex(line => line.trim() === 'red:');
  assert.ok(start > 0, 'prompts/executor.md carries no red: block in its template');
  let end = start + 1;
  while (/^\s{5,}\S/.test(lines[end] ?? '')) end += 1;
  lines.splice(start, end - start);
  const violations = checkExecutionReturns(parseExecutionReturns(lines.join('\n')), 'prompts/executor.md');
  assert.deepEqual(violations.map(v => v.check), ['red-missing']);
});

// --- the plan cuts for width and for something to show ------------------------

test('every cut anchor names a file the shipped bundle has, and the bundle carries them all', async () => {
  assert.ok(CUT_ANCHORS.length > 0, 'CUT_ANCHORS holds no literal');
  await withShippedCopy(async copy => {
    for (const anchor of CUT_ANCHORS) {
      const body = await readFile(path.join(copy, anchor.file), 'utf8');
      assert.ok(body.replace(/\s+/g, ' ').includes(anchor.literal), `${anchor.file}: ${anchor.literal}`);
    }
    assert.deepEqual((await checkBundle(copy)).filter(v => v.check === 'cut'), []);
  });
});

/** What carries «a check only the target can run is written to run there». */
const TARGET_LITERALS: readonly [string, string][] = [
  ['phases/4-plan.md', 'A check only the target environment can run is written to run there'],
  ['phases/3-spec.md', 'an observation only the target environment can make is named as such'],
  ['prompts/executor.md', 'A check written to run on the target'],
  ['prompts/task-reader.md', 'A target check with nothing to run'],
];

test('each file that carries the target-check rule reports losing it, on that file alone', async () => {
  for (const [file, literal] of TARGET_LITERALS) {
    await withShippedCopy(async copy => {
      const target = path.join(copy, ...file.split('/'));
      const body = (await readFile(target, 'utf8')).replace(/\s+/g, ' ');
      assert.ok(body.includes(literal), `${file} does not carry "${literal}"`);
      await writeFile(target, body.replace(literal, 'removed'), 'utf8');
      const found = (await checkBundle(copy)).filter(v => v.check === 'cut');
      assert.deepEqual(found.map(v => v.file), [path.join(...file.split('/'))], literal);
    });
  }
});

test('the plan phase losing its prefactor precondition is the one finding, named on the plan phase', async () => {
  await withShippedCopy(async copy => {
    const plan = path.join(copy, 'phases', '4-plan.md');
    const body = await readFile(plan, 'utf8');
    const dropped = body.replace(/Cut it only when an\s+existing check already covers/, 'Cut it whenever it helps; it covers');
    assert.notEqual(dropped, body);
    await writeFile(plan, dropped, 'utf8');

    const violations = await checkBundle(copy);
    assert.equal(violations.length, 1, JSON.stringify(violations));
    assert.equal(violations[0]?.check, 'cut');
    assert.equal(violations[0]?.file, path.join('phases', '4-plan.md'));
    assert.match(violations[0]?.message ?? '', /never seen failing/);
  });
});

test('the task reader losing the stub finding is reported on the task reader', async () => {
  await withShippedCopy(async copy => {
    const reader = path.join(copy, 'prompts', 'task-reader.md');
    const body = await readFile(reader, 'utf8');
    await writeFile(reader, body.replace('A *done means* only a stub can meet', 'A done-means item'), 'utf8');
    const violations = (await checkBundle(copy)).filter(v => v.check === 'cut');
    assert.deepEqual(violations.map(v => v.file), [path.join('prompts', 'task-reader.md')]);
  });
});

test('the build phase losing the hand-over of blockers\' D## rows is reported on the build phase', async () => {
  await withShippedCopy(async copy => {
    const build = path.join(copy, 'phases', '5-build.md');
    const body = await readFile(build, 'utf8');
    const dropped = body.replace(/is also handed the `D##` rows its blockers\s+recorded/, 'is handed nothing more');
    assert.notEqual(dropped, body);
    await writeFile(build, dropped, 'utf8');
    const violations = (await checkBundle(copy)).filter(v => v.check === 'cut');
    assert.deepEqual(violations.map(v => v.file), [path.join('phases', '5-build.md')]);
  });
});

// --- the cut is sized by the volume of change ---------------------------------

test('every volume anchor names a file the shipped bundle has, and the bundle carries them all', async () => {
  assert.ok(VOLUME_ANCHORS.length > 0, 'VOLUME_ANCHORS holds no literal');
  await withShippedCopy(async copy => {
    for (const anchor of VOLUME_ANCHORS) {
      const body = await readFile(path.join(copy, anchor.file), 'utf8');
      assert.ok(body.replace(/\s+/g, ' ').includes(anchor.literal), `${anchor.file}: ${anchor.literal}`);
    }
    assert.deepEqual((await checkBundle(copy)).filter(v => v.check === 'volume'), []);
  });
});

/** One literal per file that carries the volume rule, removed one at a time. */
const VOLUME_LITERALS: readonly [string, string][] = [
  ['phases/4-plan.md', 'A README or a self-check page is never a таск of its own'],
  ['prompts/plan-consistency-reader.md', 'observation: thin'],
];

test('a file that loses a volume literal is reported on that file alone', async () => {
  for (const [file, literal] of VOLUME_LITERALS) {
    await withShippedCopy(async copy => {
      const target = path.join(copy, ...file.split('/'));
      const body = (await readFile(target, 'utf8')).replace(/\s+/g, ' ');
      assert.ok(body.includes(literal), `${file} does not carry "${literal}"`);
      await writeFile(target, body.split(literal).join('removed'), 'utf8');
      const found = (await checkBundle(copy)).filter(v => v.check === 'volume');
      assert.deepEqual(found.map(v => v.file), [path.join(...file.split('/'))], literal);
    });
  }
});

/** The volume table of a Markdown file, as plain rows without their line numbers. */
function volumeTable(markdown: string): Array<Record<string, string | number>> {
  const tables = parseTables(markdown).filter(table => table.columns[0] === 'Volume (changed lines, tests included)');
  assert.equal(tables.length, 1, 'expected exactly one volume table');
  return tables[0]!.rows.map(({ __line: _line, ...cells }) => cells);
}

test('the plan phase and the specification carry the same volume table and the same ceiling', async () => {
  const plan = await readFile(fileURLToPath(new URL('../../skills/maestro/phases/4-plan.md', import.meta.url)), 'utf8');
  const spec = await readFile(fileURLToPath(new URL('../../docs/spec/phases.md', import.meta.url)), 'utf8');
  assert.deepEqual(volumeTable(plan), volumeTable(spec));
  for (const [name, body] of [['phases/4-plan.md', plan], ['docs/spec/phases.md', spec]] as const) {
    assert.ok(body.replace(/\s+/g, ' ').includes('about 3,000 changed lines'), `${name} does not state the ceiling`);
  }
  // The comparison has to be able to fail: one changed cell is a disagreement.
  const drifted = spec.replace('| up to the ceiling | 1 — the whole spec, uncut | 1 |', '| up to the ceiling | 1–2 | 1 |');
  assert.notEqual(drifted, spec);
  assert.notDeepEqual(volumeTable(plan), volumeTable(drifted));
});

// --- review sees what nobody asked for ----------------------------------------

test('every review anchor names a file the shipped bundle has, and the bundle carries them all', async () => {
  assert.ok(REVIEW_ANCHORS.length > 0, 'REVIEW_ANCHORS holds no literal');
  await withShippedCopy(async copy => {
    for (const anchor of REVIEW_ANCHORS) {
      const body = await readFile(path.join(copy, anchor.file), 'utf8');
      assert.ok(body.replace(/\s+/g, ' ').includes(anchor.literal), `${anchor.file}: ${anchor.literal}`);
    }
    assert.deepEqual((await checkBundle(copy)).filter(v => v.check === 'review'), []);
  });
});

test('the review phase losing its debug-tag condition is the one finding, named on the review phase', async () => {
  await withShippedCopy(async copy => {
    const review = path.join(copy, 'phases', '6-review.md');
    const body = await readFile(review, 'utf8');
    const dropped = body.replace(/that no later commit of the same таск\s+removes is a blocking finding of your own/,
      'is worth a mention');
    assert.notEqual(dropped, body);
    await writeFile(review, dropped, 'utf8');

    const violations = await checkBundle(copy);
    assert.equal(violations.length, 1, JSON.stringify(violations));
    assert.equal(violations[0]?.check, 'review');
    assert.equal(violations[0]?.file, path.join('phases', '6-review.md'));
    assert.match(violations[0]?.message ?? '', /debug output/);
  });
});

test('the reviewer losing its fifth part is reported on the reviewer brief', async () => {
  await withShippedCopy(async copy => {
    const reviewer = path.join(copy, 'prompts', 'reviewer.md');
    const body = await readFile(reviewer, 'utf8');
    const dropped = body.replace(/tagged `unrequested`, and never\s+blocking/, 'blocking when it matters');
    assert.notEqual(dropped, body);
    await writeFile(reviewer, dropped, 'utf8');
    const violations = (await checkBundle(copy)).filter(v => v.check === 'review');
    assert.deepEqual(violations.map(v => v.file), [path.join('prompts', 'reviewer.md')]);
  });
});

test('the reviewer losing the one exception for absence is reported on the reviewer brief', async () => {
  await withShippedCopy(async copy => {
    const reviewer = path.join(copy, 'prompts', 'reviewer.md');
    const body = await readFile(reviewer, 'utf8');
    const dropped = body.replace(/the\s+one\s+place\s+an\s+absence\s+is\s+a\s+finding/, 'a note');
    assert.notEqual(dropped, body);
    await writeFile(reviewer, dropped, 'utf8');
    const violations = (await checkBundle(copy)).filter(v => v.check === 'review');
    assert.deepEqual(violations.map(v => v.file), [path.join('prompts', 'reviewer.md')]);
    assert.match(violations[0]?.message ?? '', /missing permission check/);
  });
});

test('a review phase that drops the risk tag is reported on the review phase', async () => {
  await withShippedCopy(async copy => {
    const review = path.join(copy, 'phases', '6-review.md');
    const body = await readFile(review, 'utf8');
    const dropped = body.replace(/A `risk:` finding is written\s+with its tag/, 'A finding is written');
    assert.notEqual(dropped, body);
    await writeFile(review, dropped, 'utf8');
    const violations = (await checkBundle(copy)).filter(v => v.check === 'review');
    assert.deepEqual(violations.map(v => v.file), [path.join('phases', '6-review.md')]);
  });
});

test('the standards reader calling a smell a violation is reported on its brief', async () => {
  await withShippedCopy(async copy => {
    const reader = path.join(copy, 'prompts', 'standards-reader.md');
    const body = await readFile(reader, 'utf8');
    const dropped = body.replaceAll('never a violation', 'a violation');
    assert.notEqual(dropped, body);
    await writeFile(reader, dropped, 'utf8');
    const violations = (await checkBundle(copy)).filter(v => v.check === 'review');
    assert.deepEqual(violations.map(v => v.file), [path.join('prompts', 'standards-reader.md')]);
  });
});

test('a standards search that drops its filter sentence is reported on phase 6', async () => {
  await withShippedCopy(async copy => {
    const phase = path.join(copy, 'phases', '6-review.md');
    const body = await readFile(phase, 'utf8');
    const dropped = body.replace('is read only if it describes how code is written', 'is read');
    assert.notEqual(dropped, body);
    await writeFile(phase, dropped, 'utf8');
    const violations = (await checkBundle(copy)).filter(v => v.check === 'review');
    assert.deepEqual(violations.map(v => v.file), [path.join('phases', '6-review.md')]);
    assert.match(violations[0]!.message, /is read only if it describes how code is written/);
  });
});

// --- repair diagnoses by competing hypotheses ----------------------------------

test('every diagnosis anchor names a file the shipped bundle has, and the bundle carries them all', async () => {
  assert.ok(DIAGNOSIS_ANCHORS.length > 0, 'DIAGNOSIS_ANCHORS holds no literal');
  await withShippedCopy(async copy => {
    for (const anchor of DIAGNOSIS_ANCHORS) {
      const body = await readFile(path.join(copy, anchor.file), 'utf8');
      assert.ok(body.replace(/\s+/g, ' ').includes(anchor.literal), `${anchor.file}: ${anchor.literal}`);
    }
    assert.deepEqual((await checkBundle(copy)).filter(v => v.check === 'diagnosis'), []);
  });
});

test('the diagnostician losing its ranked hypotheses is the one finding, named on its brief', async () => {
  await withShippedCopy(async copy => {
    const brief = path.join(copy, 'prompts', 'repair-diagnostician.md');
    const body = await readFile(brief, 'utf8');
    const dropped = body.replace(/List three to five ranked hypotheses for the failure, most likely\s+first/,
      'Propose one grounded next approach');
    assert.notEqual(dropped, body);
    await writeFile(brief, dropped, 'utf8');

    const violations = await checkBundle(copy);
    assert.equal(violations.length, 1, JSON.stringify(violations));
    assert.equal(violations[0]?.check, 'diagnosis');
    assert.equal(violations[0]?.file, path.join('prompts', 'repair-diagnostician.md'));
    assert.match(violations[0]?.message ?? '', /one cause the diagnostician thought of first/);
  });
});

test('the отчёт losing the noCorrectSeam observations is reported on the acceptance phase', async () => {
  await withShippedCopy(async copy => {
    const acceptance = path.join(copy, 'phases', '7-acceptance.md');
    const body = await readFile(acceptance, 'utf8');
    const dropped = body.replace(/; then each `noCorrectSeam:` line[^|]*never the hypotheses/, '');
    assert.notEqual(dropped, body);
    await writeFile(acceptance, dropped, 'utf8');
    const violations = (await checkBundle(copy)).filter(v => v.check === 'diagnosis');
    assert.deepEqual(violations.map(v => v.file), [path.join('phases', '7-acceptance.md'), path.join('phases', '7-acceptance.md')]);
  });
});

// --- the отчёт hands over what only the user can do ----------------------------

test('every report anchor names a file the shipped bundle has, and the bundle carries them all', async () => {
  assert.ok(REPORT_ANCHORS.length > 0, 'REPORT_ANCHORS holds no literal');
  await withShippedCopy(async copy => {
    for (const anchor of REPORT_ANCHORS) {
      const body = await readFile(path.join(copy, anchor.file), 'utf8');
      assert.ok(body.replace(/\s+/g, ' ').includes(anchor.literal), `${anchor.file}: ${anchor.literal}`);
    }
    assert.deepEqual((await checkBundle(copy)).filter(v => v.check === 'report'), []);
  });
});

test('closure writing what now exists, and a reopened run dropping it, are anchored on their phases', () => {
  const literals = REPORT_ANCHORS.map(anchor => `${anchor.file}: ${anchor.literal}`);
  assert.ok(literals.includes('phases/7-acceptance.md: In the same closing candidate write `result`'), JSON.stringify(literals));
  assert.ok(literals.includes('phases/0-preflight.md: drops `outcome`, `finishedAt` and `result`'), JSON.stringify(literals));
});

test('the отчёт losing one question per idea is the one finding, named on the acceptance phase', async () => {
  await withShippedCopy(async copy => {
    const acceptance = path.join(copy, 'phases', '7-acceptance.md');
    const body = await readFile(acceptance, 'utf8');
    const dropped = body.replace('**One question per idea.**', '**Each placeholder is a question.**');
    assert.notEqual(dropped, body);
    await writeFile(acceptance, dropped, 'utf8');

    const violations = await checkBundle(copy);
    assert.equal(violations.length, 1, JSON.stringify(violations));
    assert.equal(violations[0]?.check, 'report');
    assert.equal(violations[0]?.file, path.join('phases', '7-acceptance.md'));
  });
});

test('the review phase losing its one-way scan is reported on the review phase', async () => {
  await withShippedCopy(async copy => {
    const review = path.join(copy, 'phases', '6-review.md');
    const body = await readFile(review, 'utf8');
    const dropped = body.replace(/\*\*Then record what is hard to undo\.\*\*[\s\S]*?names no path\.\n/, '');
    assert.notEqual(dropped, body);
    await writeFile(review, dropped, 'utf8');
    const files = (await checkBundle(copy)).filter(v => v.check === 'report').map(v => v.file);
    assert.ok(files.length > 0);
    assert.ok(files.every(file => file === path.join('phases', '6-review.md')), JSON.stringify(files));
  });
});

// --- the phases record signals the retrospective reads ------------------------

test('every signal anchor names a file the shipped bundle has, and the bundle carries them all', async () => {
  assert.ok(SIGNAL_ANCHORS.length > 0, 'SIGNAL_ANCHORS holds no literal');
  await withShippedCopy(async copy => {
    for (const anchor of SIGNAL_ANCHORS) {
      const body = await readFile(path.join(copy, anchor.file), 'utf8');
      assert.ok(body.replace(/\s+/g, ' ').includes(anchor.literal), `${anchor.file}: ${anchor.literal}`);
    }
    assert.deepEqual((await checkBundle(copy)).filter(v => v.check === 'signals'), []);
  });
});

test('a phase that goes back to «record that it asked» is the one finding, named on that phase', async () => {
  await withShippedCopy(async copy => {
    const build = path.join(copy, 'phases', '5-build.md');
    const body = await readFile(build, 'utf8');
    const dropped = body.replace(/Refuse, and append\s+`SIG-<n> withheld-request — spec\.md — executor <taskId>` to `signals`/,
      'Refuse, and record that it asked');
    assert.notEqual(dropped, body);
    await writeFile(build, dropped, 'utf8');

    const violations = await checkBundle(copy);
    assert.equal(violations.length, 1, JSON.stringify(violations));
    assert.equal(violations[0]?.check, 'signals');
    assert.equal(violations[0]?.file, path.join('phases', '5-build.md'));
  });
});

test('preflight no longer seeding signals is reported on the preflight phase', async () => {
  await withShippedCopy(async copy => {
    const preflight = path.join(copy, 'phases', '0-preflight.md');
    const body = await readFile(preflight, 'utf8');
    const dropped = body.replace(/^\| `signals` \|.*\n/m, '');
    assert.notEqual(dropped, body);
    await writeFile(preflight, dropped, 'utf8');
    const violations = (await checkBundle(copy)).filter(v => v.check === 'signals');
    assert.deepEqual(violations.map(v => v.file), [path.join('phases', '0-preflight.md')]);
  });
});

// --- the resident budget and who starts the skill ------------------------------

// --- the version the прогон compares against the published one -------------

const packageVersion = async (): Promise<string> =>
  (JSON.parse(await readFile(fileURLToPath(new URL('../../package.json', import.meta.url)), 'utf8')) as { version: string }).version;

/** The shipped bundle with one edit to `SKILL.md`, and the checker's version findings against `version`. */
async function versionFindingsAfter(edit: (skill: string) => string, version?: string): Promise<Violation[]> {
  let found: Violation[] = [];
  await withShippedCopy(async copy => {
    const skill = path.join(copy, 'SKILL.md');
    await writeFile(skill, edit(await readFile(skill, 'utf8')), 'utf8');
    found = (await checkBundle(copy, MAESTRO_BUNDLE, version)).filter(v => v.check === 'version');
  });
  return found;
}

test('the shipped SKILL.md carries metadata.version equal to package.json, read by the helper\'s own parser', async () => {
  const skill = await readFile(fileURLToPath(new URL('../../skills/maestro/SKILL.md', import.meta.url)), 'utf8');
  assert.equal(metadataVersion(skill), await packageVersion());
  assert.deepEqual(await versionFindingsAfter(text => text, await packageVersion()), []);
});

test('a SKILL.md version that differs from package.json is refused, and the message says to bump both together', async () => {
  const violations = await versionFindingsAfter(text => text, '9.9.9-alpha');
  assert.equal(violations.length, 1, JSON.stringify(violations));
  assert.equal(violations[0]?.file, 'SKILL.md');
  assert.match(violations[0]?.message ?? '', /package\.json says 9\.9\.9-alpha/);
  assert.match(violations[0]?.message ?? '', /bump both in the same commit/);
});

test('a SKILL.md with no metadata.version is refused even when no package version is passed', async () => {
  const strip = (text: string): string => text.replace(/\nmetadata:\n {2}version: "[^"]*"/, '');
  for (const version of [undefined, '0.0.13-alpha']) {
    const violations = await versionFindingsAfter(strip, version);
    assert.equal(violations.length, 1, JSON.stringify(violations));
    assert.match(violations[0]?.message ?? '', /has no metadata\.version/);
  }
});

test('every update anchor names a file the shipped bundle has, and the bundle carries them all', async () => {
  assert.equal(UPDATE_ANCHORS.length, 2);
  await withShippedCopy(async copy => {
    for (const anchor of UPDATE_ANCHORS) {
      const body = await readFile(path.join(copy, anchor.file), 'utf8');
      assert.ok(body.replace(/\s+/g, ' ').includes(anchor.literal), `${anchor.file}: ${anchor.literal}`);
    }
    assert.deepEqual((await checkBundle(copy)).filter(v => v.check === 'update'), []);
  });
});

for (const anchor of UPDATE_ANCHORS) {
  test(`${anchor.file} losing "${anchor.literal}" is the one update finding, named on that file`, async () => {
    await withShippedCopy(async copy => {
      const target = path.join(copy, anchor.file);
      const flat = (await readFile(target, 'utf8')).replace(/\s+/g, ' ');
      assert.ok(flat.includes(anchor.literal), `${anchor.file} carries no "${anchor.literal}"`);
      await writeFile(target, flat.split(anchor.literal).join('removed'), 'utf8');
      const violations = (await checkBundle(copy)).filter(v => v.check === 'update');
      assert.deepEqual(violations.map(v => v.file), [anchor.file.split('/').join(path.sep)]);
      assert.ok((violations[0]?.message ?? '').includes(anchor.literal), violations[0]?.message);
    });
  });
}

test('Scout carries no version and is never asked for one', async () => {
  const scout = fileURLToPath(new URL('../../skills/scout', import.meta.url));
  assert.equal(bundleProfileFor(scout).versioned, undefined);
  assert.deepEqual((await checkBundle(scout, bundleProfileFor(scout), '9.9.9')).filter(v => v.check === 'version'), []);
});

test('the shipped bundle sits exactly at its resident ceilings and declares explicit-only invocation on both hosts', async () => {
  await withShippedCopy(async copy => {
    const violations = (await checkBundle(copy)).filter(v => v.check === 'resident' || v.check === 'invocation');
    assert.deepEqual(violations, []);
  });
});

/** The shipped `SKILL.md` with one edit, and the checker's resident findings on it. */
async function residentFindingsAfter(edit: (skill: string) => string): Promise<Violation[]> {
  let found: Violation[] = [];
  await withShippedCopy(async copy => {
    const skill = path.join(copy, 'SKILL.md');
    await writeFile(skill, edit(await readFile(skill, 'utf8')), 'utf8');
    found = (await checkBundle(copy)).filter(v => v.check === 'resident');
  });
  return found;
}

function shippedDescription(skill: string): string {
  const line = skill.split('\n').find(candidate => candidate.startsWith('description: '));
  assert.ok(line, 'SKILL.md carries no description line');
  return line.slice('description: '.length);
}

test('a SKILL.md one line over its ceiling is refused, and the message says raising the ceiling is not the fix', async () => {
  const violations = await residentFindingsAfter(skill => `${skill}\n`);
  assert.equal(violations.length, 1, JSON.stringify(violations));
  assert.equal(violations[0]?.file, 'SKILL.md');
  assert.match(violations[0]?.message ?? '', /over the ceiling of \d+/);
  assert.match(violations[0]?.message ?? '', /raising the ceiling is not the fix/);
});

test('a SKILL.md shorter than its ceiling is refused until the ceiling is lowered to match', async () => {
  const ceiling = MAESTRO_BUNDLE.resident?.skillLines;
  assert.ok(ceiling);
  const violations = await residentFindingsAfter(skill => skill.replace('\n\n', '\n'));
  assert.equal(violations.length, 1, JSON.stringify(violations));
  assert.match(violations[0]?.message ?? '', new RegExp(`lower resident\\.skillLines .* to ${ceiling - 1} `));
  assert.match(violations[0]?.message ?? '', /only goes down/);
});

test('a description longer than its ceiling is refused, because it is resident on every turn', async () => {
  const violations = await residentFindingsAfter(skill => {
    const description = shippedDescription(skill);
    return skill.replace(`description: ${description}`, `description: ${description} x`);
  });
  assert.equal(violations.length, 1, JSON.stringify(violations));
  assert.equal(violations[0]?.line, 1);
  assert.match(violations[0]?.message ?? '', /trigger conditions only/);
  assert.match(violations[0]?.message ?? '', /raising the ceiling is not the fix/);
});

test('a description shorter than its ceiling is refused until the ceiling is lowered to match', async () => {
  const ceiling = MAESTRO_BUNDLE.resident?.descriptionChars;
  assert.ok(ceiling);
  const violations = await residentFindingsAfter(skill => {
    const description = shippedDescription(skill);
    return skill.replace(`description: ${description}`, `description: ${description.slice(0, -1)}`);
  });
  assert.equal(violations.length, 1, JSON.stringify(violations));
  assert.match(violations[0]?.message ?? '', new RegExp(`lower resident\\.descriptionChars .* to ${ceiling - 1} `));
});

test('the description is measured in characters, so an em dash counts once', async () => {
  const violations = await residentFindingsAfter(skill => {
    const description = shippedDescription(skill);
    return skill.replace(`description: ${description}`, `description: ${description.slice(0, -1)}—`);
  });
  assert.deepEqual(violations, []);
});

test('a fixture bundle without a resident budget is not held to the shipped ceilings', async () => {
  assert.ok(MAESTRO_BUNDLE.resident && MAESTRO_BUNDLE.invocation);
  assert.deepEqual((await violationsFor({})).filter(v => v.check === 'resident' || v.check === 'invocation'), []);
});

/** The shipped bundle with one edit, and the checker's invocation findings on it. */
async function invocationFindingsAfter(edit: (copy: string) => Promise<void>): Promise<Violation[]> {
  let found: Violation[] = [];
  await withShippedCopy(async copy => {
    await edit(copy);
    found = (await checkBundle(copy)).filter(v => v.check === 'invocation');
  });
  return found;
}

test('a SKILL.md without disable-model-invocation: true is refused on SKILL.md, naming both hosts', async () => {
  const violations = await invocationFindingsAfter(async copy => {
    const skill = path.join(copy, 'SKILL.md');
    const body = await readFile(skill, 'utf8');
    assert.ok(body.includes('disable-model-invocation: true\n'));
    await writeFile(skill, body.replace('disable-model-invocation: true\n', ''), 'utf8');
  });
  assert.deepEqual(violations.map(v => [v.file, v.line]), [['SKILL.md', 1]]);
  assert.match(violations[0]?.message ?? '', /agents\/openai\.yaml/);
});

test('a bundle without agents/openai.yaml is refused, because Codex would start the skill on its own', async () => {
  const violations = await invocationFindingsAfter(async copy => {
    await rm(path.join(copy, 'agents', 'openai.yaml'));
  });
  assert.deepEqual(violations.map(v => [v.file, v.line]), [[path.join('agents', 'openai.yaml'), 0]]);
  assert.match(violations[0]?.message ?? '', /starts the skill on its own/);
});

test('Codex without allow_implicit_invocation: false is refused even when Claude Code declares explicit-only', async () => {
  const violations = await invocationFindingsAfter(async copy => {
    const yaml = path.join(copy, 'agents', 'openai.yaml');
    const body = await readFile(yaml, 'utf8');
    await writeFile(yaml, body.replace('allow_implicit_invocation: false', 'allow_implicit_invocation: true'), 'utf8');
  });
  assert.deepEqual(violations.map(v => [v.file, v.line]), [[path.join('agents', 'openai.yaml'), 2]]);
});

test('allow_implicit_invocation: false outside a policy block is not a declaration', async () => {
  const violations = await invocationFindingsAfter(async copy => {
    await writeFile(path.join(copy, 'agents', 'openai.yaml'), 'interface:\n  allow_implicit_invocation: false\n', 'utf8');
  });
  assert.deepEqual(violations.map(v => v.file), [path.join('agents', 'openai.yaml')]);
});

// --- a small манифест is told what a прогон costs ------------------------------

test('every size anchor names a file the shipped bundle has, and the bundle carries them all', async () => {
  assert.ok(SIZE_ANCHORS.length > 0, 'SIZE_ANCHORS holds no literal');
  await withShippedCopy(async copy => {
    for (const anchor of SIZE_ANCHORS) {
      const body = await readFile(path.join(copy, anchor.file), 'utf8');
      assert.ok(body.replace(/\s+/g, ' ').includes(anchor.literal), `${anchor.file}: ${anchor.literal}`);
    }
    assert.deepEqual((await checkBundle(copy)).filter(v => v.check === 'size'), []);
  });
});

test('the manifest phase losing its small-manifest threshold is the one size finding, named on that phase', async () => {
  await withShippedCopy(async copy => {
    const phase = path.join(copy, 'phases', '1-manifest.md');
    const body = (await readFile(phase, 'utf8')).replace(/\s+/g, ' ');
    const dropped = body.replace('2 or fewer требования', 'a few требования');
    assert.notEqual(dropped, body);
    await writeFile(phase, dropped, 'utf8');
    const found = (await checkBundle(copy)).filter(v => v.check === 'size');
    assert.deepEqual(found.map(v => v.file), [path.join('phases', '1-manifest.md')]);
  });
});

// --- a стадия transition is said in the chat ------------------------------------

test('every progress-line anchor is carried by the shipped bundle', async () => {
  assert.ok(PROGRESS_LINE_ANCHORS.length > 0, 'PROGRESS_LINE_ANCHORS holds no literal');
  await withShippedCopy(async copy => {
    for (const anchor of PROGRESS_LINE_ANCHORS) {
      const body = await readFile(path.join(copy, anchor.file), 'utf8');
      assert.ok(body.replace(/\s+/g, ' ').includes(anchor.literal), `${anchor.file}: ${anchor.literal}`);
    }
    assert.deepEqual((await checkBundle(copy)).filter(v => v.check === 'progress-line'), []);
  });
});

test('SKILL.md losing the line said at each стадия transition is the one progress-line finding', async () => {
  await withShippedCopy(async copy => {
    const skill = path.join(copy, 'SKILL.md');
    const body = await readFile(skill, 'utf8');
    const dropped = body.replace(/Say one line of it in the chat\s+at every стадия transition/, 'Say it when asked');
    assert.notEqual(dropped, body);
    await writeFile(skill, dropped, 'utf8');
    const found = (await checkBundle(copy)).filter(v => v.check === 'progress-line');
    assert.deepEqual(found.map(v => v.file), ['SKILL.md']);
  });
});

// --- a stop says it stopped, and a missing capability has a path --------------

test('every stop anchor names a file the shipped bundle has, and the bundle carries them all', async () => {
  assert.ok(STOP_ANCHORS.length > 0, 'STOP_ANCHORS holds no literal');
  await withShippedCopy(async copy => {
    for (const anchor of STOP_ANCHORS) {
      const body = await readFile(path.join(copy, anchor.file), 'utf8');
      assert.ok(body.replace(/\s+/g, ' ').includes(anchor.literal), `${anchor.file}: ${anchor.literal}`);
    }
    assert.deepEqual((await checkBundle(copy)).filter(v => v.check === 'stops'), []);
  });
});

test('the executor brief losing its S4 rule is the one stop finding, named on the brief', async () => {
  await withShippedCopy(async copy => {
    const brief = path.join(copy, 'prompts', 'executor.md');
    const body = await readFile(brief, 'utf8');
    const dropped = body.replace(/Do no irreversible or outward-facing action/, 'Mind what you do');
    assert.notEqual(dropped, body);
    await writeFile(brief, dropped, 'utf8');
    const found = (await checkBundle(copy)).filter(v => v.check === 'stops');
    assert.deepEqual(found.map(v => v.file), [path.join('prompts', 'executor.md')]);
  });
});

test('a phase that lost the kind its stop writes is the one stop finding, named on that phase', async () => {
  await withShippedCopy(async copy => {
    const phase = path.join(copy, 'phases', '3-spec.md');
    const body = await readFile(phase, 'utf8');
    const dropped = body.replaceAll('`spec-gate`', 'a kind');
    assert.notEqual(dropped, body);
    await writeFile(phase, dropped, 'utf8');
    const found = (await checkBundle(copy)).filter(v => v.check === 'stops');
    assert.deepEqual(found.map(v => v.file), [path.join('phases', '3-spec.md')]);
  });
});

// --- the hand-off is the last line a phase file holds --------------------------

test('no shipped phase file holds text after its hand-off to the next phase', async () => {
  await withShippedCopy(async copy => {
    assert.deepEqual((await checkBundle(copy)).filter(v => v.check === 'handoff'), []);
  });
});

test('a section after the hand-off is a finding on its first line, naming the hand-off it hides behind', () => {
  const body = '# Phase\n\nStep one.\n\nThen read the build phase file.\n\n## Late Section\n\nA step nobody reads.\n';
  const found = textAfterHandoff('phases/4-plan.md', body);
  assert.equal(found.length, 1);
  assert.equal(found[0]!.line, 7);
  assert.match(found[0]!.message, /hand-off on line 5/);
});

test('a hand-off followed only by blank lines, or a phase with no hand-off, is not a finding', () => {
  assert.deepEqual(textAfterHandoff('phases/1-manifest.md', 'Step.\n\nThen read the briefing phase file.\n\n\n'), []);
  assert.deepEqual(textAfterHandoff('phases/9-memory.md', '# Memory\n\nNo next phase.\n'), []);
});

// --- existing code is read once, before the spec -------------------------------

test('every codebase anchor names a file the shipped bundle has, and the bundle carries them all', async () => {
  assert.equal(CODEBASE_ANCHORS.length, 27);
  await withShippedCopy(async copy => {
    for (const anchor of CODEBASE_ANCHORS) {
      const body = await readFile(path.join(copy, anchor.file), 'utf8');
      assert.ok(body.replace(/\s+/g, ' ').includes(anchor.literal), `${anchor.file}: ${anchor.literal}`);
    }
    assert.deepEqual((await checkBundle(copy)).filter(v => v.check === 'codebase'), []);
  });
});

for (const anchor of CODEBASE_ANCHORS) {
  test(`${anchor.file} losing "${anchor.literal}" is the one codebase finding, named on that file`, async () => {
    await withShippedCopy(async copy => {
      const target = path.join(copy, anchor.file);
      // The literal may wrap in the shipped text; collapse it the way the check reads it.
      const flat = (await readFile(target, 'utf8')).replace(/\s+/g, ' ');
      assert.ok(flat.includes(anchor.literal), `${anchor.file} carries no "${anchor.literal}"`);
      await writeFile(target, flat.split(anchor.literal).join('removed'), 'utf8');
      const violations = (await checkBundle(copy)).filter(v => v.check === 'codebase');
      assert.deepEqual(violations.map(v => v.file), [anchor.file.split('/').join(path.sep)]);
      assert.ok((violations[0]?.message ?? '').includes(anchor.literal), violations[0]?.message);
    });
  });
}

test('the existing-code reader losing the leaf sentence is the one leaf finding, with no rule of its own', async () => {
  await withShippedCopy(async copy => {
    const reader = path.join(copy, 'prompts', 'existing-code-reader.md');
    const words = LEAF_RULE.split(' ').map(word => word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    const body = await readFile(reader, 'utf8');
    const dropped = body.replace(new RegExp(words.join('\\s+')), '');
    assert.notEqual(dropped, body);
    await writeFile(reader, dropped, 'utf8');
    const violations = (await checkBundle(copy)).filter(v => v.check === 'leaf');
    assert.deepEqual(violations.map(v => v.file), [path.join('prompts', 'existing-code-reader.md')]);
  });
});

test('the shipped bundle carries every models anchor, and the check finds none missing', async () => {
  assert.equal(MODEL_ANCHORS.length, 12);
  await withShippedCopy(async copy => {
    assert.deepEqual((await checkBundle(copy)).filter(v => v.check === 'models'), []);
  });
});

for (const anchor of MODEL_ANCHORS) {
  test(`${anchor.file} losing "${anchor.literal}" is the one models finding, named on that file`, async () => {
    await withShippedCopy(async copy => {
      const target = path.join(copy, anchor.file);
      // The literal may wrap in the shipped text; collapse it the way the check reads it.
      const flat = (await readFile(target, 'utf8')).replace(/\s+/g, ' ');
      assert.ok(flat.includes(anchor.literal), `${anchor.file} carries no "${anchor.literal}"`);
      await writeFile(target, flat.split(anchor.literal).join('removed'), 'utf8');
      const violations = (await checkBundle(copy)).filter(v => v.check === 'models');
      assert.deepEqual(violations.map(v => v.file), [anchor.file.split('/').join(path.sep)]);
      assert.ok((violations[0]?.message ?? '').includes(anchor.literal), violations[0]?.message);
    });
  });
}

test('the shipped bundle carries every reference anchor, and the check finds none missing', async () => {
  assert.equal(REFERENCE_ANCHORS.length, 7);
  await withShippedCopy(async copy => {
    assert.deepEqual((await checkBundle(copy)).filter(v => v.check === 'references'), []);
  });
});

for (const anchor of REFERENCE_ANCHORS) {
  test(`${anchor.file} losing "${anchor.literal}" is the one references finding, named on that file`, async () => {
    await withShippedCopy(async copy => {
      const target = path.join(copy, anchor.file);
      const flat = (await readFile(target, 'utf8')).replace(/\s+/g, ' ');
      assert.ok(flat.includes(anchor.literal), `${anchor.file} carries no "${anchor.literal}"`);
      await writeFile(target, flat.split(anchor.literal).join('removed'), 'utf8');
      const violations = (await checkBundle(copy)).filter(v => v.check === 'references');
      assert.deepEqual(violations.map(v => v.file), [anchor.file.split('/').join(path.sep)]);
      assert.ok((violations[0]?.message ?? '').includes(anchor.literal), violations[0]?.message);
    });
  });
}

test('the shipped bundle names nothing contract 8 retired', async () => {
  await withShippedCopy(async copy => {
    assert.deepEqual((await checkBundle(copy)).filter(v => v.check === 'retired'), []);
  });
});

test('доводка written back into a shipped phase is the one retired finding, on that file and line', async () => {
  await withShippedCopy(async copy => {
    const file = path.join('phases', '7-acceptance.md');
    const target = path.join(copy, file);
    const lines = (await readFile(target, 'utf8')).split('\n');
    lines.splice(3, 0, 'After приёмка, доводка compares the build against the reference.');
    await writeFile(target, lines.join('\n'), 'utf8');
    const violations = (await checkBundle(copy)).filter(v => v.check === 'retired');
    assert.deepEqual(violations.map(v => [v.file, v.line]), [[file, 4]]);
    assert.match(violations[0]!.message, /^доводка was retired in contract 8 — remove this mention; a comparable now reaches the executor through the task file's References row$/);
  });
});

test('a retired name in a shipped runtime module is found too, not only in Markdown', async () => {
  await withShippedCopy(async copy => {
    const file = path.join('tools', 'runtime', 'config.mts');
    const target = path.join(copy, file);
    await writeFile(target, `${await readFile(target, 'utf8')}\n// see phases/7-polish.md\n`, 'utf8');
    const violations = (await checkBundle(copy)).filter(v => v.check === 'retired');
    assert.deepEqual(violations.map(v => v.file), [file]);
  });
});

test('the runtime confinement check accepts the config module beside the memory module', async () => {
  await withShippedCopy(async copy => {
    assert.ok((await readFile(path.join(copy, 'tools', 'runtime', 'config.mts'), 'utf8')).includes("from './memory.mts'"));
    assert.deepEqual((await checkBundle(copy)).filter(v => v.check === 'runtime'), []);
  });
});

// --- commits a later session can trace -----------------------------------------

test('every trace anchor names a file the shipped bundle has, and the bundle carries them all', async () => {
  assert.ok(TRACE_ANCHORS.length > 0, 'TRACE_ANCHORS holds no literal');
  await withShippedCopy(async copy => {
    for (const anchor of TRACE_ANCHORS) {
      const body = await readFile(path.join(copy, anchor.file), 'utf8');
      assert.ok(body.replace(/\s+/g, ' ').includes(anchor.literal), `${anchor.file}: ${anchor.literal}`);
    }
    assert.deepEqual((await checkBundle(copy)).filter(v => v.check === 'trace'), []);
  });
});

for (const anchor of TRACE_ANCHORS) {
  test(`${anchor.file} losing "${anchor.literal}" is the one trace finding, named on that file`, async () => {
    await withShippedCopy(async copy => {
      const target = path.join(copy, anchor.file);
      const flat = (await readFile(target, 'utf8')).replace(/\s+/g, ' ');
      assert.ok(flat.includes(anchor.literal), `${anchor.file} carries no "${anchor.literal}"`);
      await writeFile(target, flat.split(anchor.literal).join('removed'), 'utf8');
      const violations = (await checkBundle(copy)).filter(v => v.check === 'trace');
      assert.deepEqual(violations.map(v => v.file), [anchor.file.split('/').join(path.sep)]);
      assert.ok((violations[0]?.message ?? '').includes(anchor.literal), violations[0]?.message);
    });
  });
}

// --- a landing goes out in one message and is verified by the helper ----------

test('the landing anchors are eleven, each in a file the shipped bundle has, and the bundle carries them all', async () => {
  assert.equal(LANDING_ANCHORS.length, 11);
  await withShippedCopy(async copy => {
    for (const anchor of LANDING_ANCHORS) {
      const body = await readFile(path.join(copy, anchor.file), 'utf8');
      assert.ok(body.replace(/\s+/g, ' ').includes(anchor.literal), `${anchor.file}: ${anchor.literal}`);
    }
    assert.deepEqual((await checkBundle(copy)).filter(v => v.check === 'landing'), []);
  });
});

for (const anchor of LANDING_ANCHORS) {
  test(`${anchor.file} losing "${anchor.literal}" is the one landing finding, named on that file`, async () => {
    await withShippedCopy(async copy => {
      const target = path.join(copy, anchor.file);
      const flat = (await readFile(target, 'utf8')).replace(/\s+/g, ' ');
      assert.ok(flat.includes(anchor.literal), `${anchor.file} carries no "${anchor.literal}"`);
      await writeFile(target, flat.split(anchor.literal).join('removed'), 'utf8');
      const violations = (await checkBundle(copy)).filter(v => v.check === 'landing');
      assert.deepEqual(violations.map(v => v.file), [anchor.file.split('/').join(path.sep)]);
      assert.ok((violations[0]?.message ?? '').includes(anchor.literal), violations[0]?.message);
    });
  });
}

// --- a gate that sends its phase back runs a bounded number of rounds -----------

test('every round anchor names a file the shipped bundle has, and the bundle carries them all', async () => {
  assert.ok(ROUND_ANCHORS.length > 0, 'ROUND_ANCHORS holds no literal');
  await withShippedCopy(async copy => {
    for (const anchor of ROUND_ANCHORS) {
      const body = await readFile(path.join(copy, anchor.file), 'utf8');
      assert.ok(body.replace(/\s+/g, ' ').includes(anchor.literal), `${anchor.file}: ${anchor.literal}`);
    }
    assert.deepEqual((await checkBundle(copy)).filter(v => v.check === 'rounds'), []);
  });
});

for (const anchor of ROUND_ANCHORS) {
  test(`${anchor.file} losing "${anchor.literal}" is the one rounds finding, named on that file`, async () => {
    await withShippedCopy(async copy => {
      const target = path.join(copy, anchor.file);
      const flat = (await readFile(target, 'utf8')).replace(/\s+/g, ' ');
      assert.ok(flat.includes(anchor.literal), `${anchor.file} carries no "${anchor.literal}"`);
      await writeFile(target, flat.split(anchor.literal).join('removed'), 'utf8');
      const violations = (await checkBundle(copy)).filter(v => v.check === 'rounds');
      assert.deepEqual(violations.map(v => v.file), [anchor.file.split('/').join(path.sep)]);
      assert.ok((violations[0]?.message ?? '').includes(anchor.literal), violations[0]?.message);
    });
  });
}

test('the specification and the README state the same round budget as the bundle', async () => {
  const phrase = `${GATE_ROUND_BUDGET} rounds`;
  assert.ok(GATE_ROUND_PHRASE.endsWith(phrase));
  for (const file of ['../../docs/spec/gates.md', '../../README.md']) {
    const body = (await readFile(fileURLToPath(new URL(file, import.meta.url)), 'utf8')).replace(/\s+/g, ' ');
    assert.ok(body.includes(phrase), `${file} does not state "${phrase}"; the bundle's round budget is ${GATE_ROUND_BUDGET}`);
  }
});

// --- G3 stops when its findings stop halving -------------------------------------

test('every stall anchor is in the shipped bundle, and the stall constants have words', async () => {
  assert.ok(STALL_ANCHORS.length > 0, 'STALL_ANCHORS holds no literal');
  assert.doesNotMatch(STALL_WINDOW_WORD, /\d/, 'add the new STALL_WINDOW to NUMBER_WORDS and reword the phase');
  assert.doesNotMatch(STALL_RATIO_WORD, /\d/, 'add the new STALL_RATIO to RATIO_WORDS and reword the phase');
  await withShippedCopy(async copy => {
    for (const anchor of STALL_ANCHORS) {
      const body = await readFile(path.join(copy, anchor.file), 'utf8');
      assert.ok(body.replace(/\s+/g, ' ').includes(anchor.literal), `${anchor.file}: ${anchor.literal}`);
    }
    assert.deepEqual((await checkBundle(copy)).filter(v => v.check === 'stall'), []);
  });
});

for (const anchor of STALL_ANCHORS) {
  test(`${anchor.file} losing "${anchor.literal}" is the one stall finding, named on that file`, async () => {
    await withShippedCopy(async copy => {
      const target = path.join(copy, anchor.file);
      const flat = (await readFile(target, 'utf8')).replace(/\s+/g, ' ');
      await writeFile(target, flat.split(anchor.literal).join('removed'), 'utf8');
      const violations = (await checkBundle(copy)).filter(v => v.check === 'stall');
      assert.deepEqual(violations.map(v => v.file), [anchor.file.split('/').join(path.sep)]);
      assert.ok((violations[0]?.message ?? '').includes(anchor.literal), violations[0]?.message);
    });
  });
}

for (const anchor of WRITER_ANCHORS) {
  test(`${anchor.file} losing "${anchor.literal}" is the one writer finding, named on that file`, async () => {
    await withShippedCopy(async copy => {
      const target = path.join(copy, anchor.file);
      const flat = (await readFile(target, 'utf8')).replace(/\s+/g, ' ');
      assert.ok(flat.includes(anchor.literal), `${anchor.file} carries no "${anchor.literal}"`);
      await writeFile(target, flat.split(anchor.literal).join('removed'), 'utf8');
      const violations = (await checkBundle(copy)).filter(v => v.check === 'writer');
      assert.deepEqual(violations.map(v => v.file), [anchor.file.split('/').join(path.sep)]);
    });
  });
}

test('the README states the same stall rule as the helper', async () => {
  const body = (await readFile(fileURLToPath(new URL('../../README.md', import.meta.url)), 'utf8')).replace(/\s+/g, ' ');
  const phrase = `from round ${STALL_FROM_ROUND}, G3's open findings are more than ${STALL_RATIO_WORD} of what they were ${STALL_WINDOW_WORD} rounds earlier`;
  assert.ok(body.includes(phrase), `README.md does not state "${phrase}"`);
});

test('the specification states the same stall rule as the helper', async () => {
  const body = (await readFile(fileURLToPath(new URL('../../docs/spec/gates.md', import.meta.url)), 'utf8')).replace(/\s+/g, ' ');
  for (const phrase of [`from round ${STALL_FROM_ROUND}`, `the round ${STALL_WINDOW_WORD} recorded rounds earlier`, `More than ${STALL_RATIO_WORD} is \`stalled\``]) {
    assert.ok(body.includes(phrase), `docs/spec/gates.md does not state "${phrase}"`);
  }
});

// --- a G3 reader enumerates units rather than sampling them ---------------------

test('every plan-unit anchor names a file the shipped bundle has, and the bundle carries them all', async () => {
  assert.ok(PLAN_UNIT_ANCHORS.length > 0, 'PLAN_UNIT_ANCHORS holds no literal');
  await withShippedCopy(async copy => {
    for (const anchor of PLAN_UNIT_ANCHORS) {
      const body = await readFile(path.join(copy, anchor.file), 'utf8');
      assert.ok(body.replace(/\s+/g, ' ').includes(anchor.literal), `${anchor.file}: ${anchor.literal}`);
    }
    assert.deepEqual((await checkBundle(copy)).filter(v => v.check === 'units'), []);
  });
});

for (const anchor of PLAN_UNIT_ANCHORS) {
  test(`${anchor.file} losing "${anchor.literal}" is the one units finding, named on that file`, async () => {
    await withShippedCopy(async copy => {
      const target = path.join(copy, anchor.file);
      const flat = (await readFile(target, 'utf8')).replace(/\s+/g, ' ');
      assert.ok(flat.includes(anchor.literal), `${anchor.file} carries no "${anchor.literal}"`);
      await writeFile(target, flat.split(anchor.literal).join('removed'), 'utf8');
      const violations = (await checkBundle(copy)).filter(v => v.check === 'units');
      assert.deepEqual(violations.map(v => v.file), [anchor.file.split('/').join(path.sep)]);
      assert.ok((violations[0]?.message ?? '').includes(anchor.literal), violations[0]?.message);
    });
  });
}

/** The first text block under a heading: the verdict example a brief shows its reader. */
function exampleUnder(body: string, heading: string): string[] {
  const section = body.slice(body.indexOf(heading));
  const block = section.match(/```text\n([\s\S]*?)```/);
  assert.ok(block, `no text example under ${heading}`);
  return block![1]!.split('\n').filter(line => line.trim() !== '');
}

for (const brief of ['task-reader.md', 'plan-consistency-reader.md']) {
  test(`every verdict line ${brief} shows is one the helper parses, and every detail line is not`, async () => {
    const body = await readFile(fileURLToPath(new URL(`../../skills/maestro/prompts/${brief}`, import.meta.url)), 'utf8');
    const lines = exampleUnder(body, '## Your Output');
    const verdicts = lines.filter(line => !/^\s/.test(line));
    assert.ok(verdicts.length >= 2, `${brief} shows fewer than two verdict lines`);
    for (const line of verdicts) assert.match(line, VERDICT_LINE, `${brief}: --plan-coverage would not count «${line}»`);
    for (const line of lines.filter(line => /^\s/.test(line))) {
      assert.doesNotMatch(line, VERDICT_LINE, `${brief}: a detail line «${line}» would be counted as a verdict`);
    }
    assert.ok(verdicts.some(line => / finding\b/.test(line)) && verdicts.some(line => /: ok$/.test(line)),
      `${brief} must show both an ok and a finding`);
  });
}

test('the plan phase names the facts markers the helper owns, and sync.mts dispatches all three plan flags', async () => {
  const plan = await readFile(fileURLToPath(new URL('../../skills/maestro/phases/4-plan.md', import.meta.url)), 'utf8');
  const { HANDLERS } = await import('../../skills/maestro/tools/sync.mts');
  assert.ok(plan.includes(FACTS_START) && plan.includes(FACTS_END), '4-plan.md names markers other than the ones --plan-render writes');
  for (const flag of ['--plan-units', '--plan-render', '--plan-coverage']) {
    assert.ok(Object.hasOwn(HANDLERS, flag), `sync.mts dispatches no ${flag}; the plan phase would be refused as an unknown command`);
    assert.ok(PLAN_UNIT_ANCHORS.some(anchor => anchor.file === 'phases/4-plan.md' && anchor.literal === flag));
  }
});

test('every resume anchor names a file the shipped bundle has, and the bundle carries them all', async () => {
  assert.ok(RESUME_ANCHORS.length > 0, 'RESUME_ANCHORS holds no literal');
  await withShippedCopy(async copy => {
    for (const anchor of RESUME_ANCHORS) {
      const body = await readFile(path.join(copy, anchor.file), 'utf8');
      assert.ok(body.replace(/\s+/g, ' ').includes(anchor.literal), `${anchor.file}: ${anchor.literal}`);
    }
    assert.deepEqual((await checkBundle(copy)).filter(v => v.check === 'resume'), []);
  });
});

for (const anchor of RESUME_ANCHORS) {
  test(`${anchor.file} losing "${anchor.literal}" is the one resume finding, named on that file`, async () => {
    await withShippedCopy(async copy => {
      const target = path.join(copy, anchor.file);
      const flat = (await readFile(target, 'utf8')).replace(/\s+/g, ' ');
      assert.ok(flat.includes(anchor.literal), `${anchor.file} carries no "${anchor.literal}"`);
      await writeFile(target, flat.split(anchor.literal).join('removed'), 'utf8');
      const violations = (await checkBundle(copy)).filter(v => v.check === 'resume');
      assert.deepEqual(violations.map(v => v.file), [anchor.file.split('/').join(path.sep)]);
      assert.ok((violations[0]?.message ?? '').includes(anchor.literal), violations[0]?.message);
    });
  });
}

test('the flag SKILL.md runs on resume is the one sync.mts dispatches', async () => {
  const skill = await readFile(fileURLToPath(new URL('../../skills/maestro/SKILL.md', import.meta.url)), 'utf8');
  const { HANDLERS } = await import('../../skills/maestro/tools/sync.mts');
  assert.ok(skill.includes('node .maestro/sync.mts --commits-check'), 'SKILL.md › Recovery runs no --commits-check');
  assert.ok(Object.hasOwn(HANDLERS, '--commits-check'), 'sync.mts dispatches no --commits-check; the resume check would be refused as an unknown command');
  assert.ok(RESUME_ANCHORS.some(anchor => anchor.file === 'SKILL.md' && anchor.literal === '--commits-check'));
});

test('the closing subject the memory phase commits with is the one the helper greps for', async () => {
  const memory = await readFile(fileURLToPath(new URL('../../skills/maestro/phases/9-memory.md', import.meta.url)), 'utf8');
  assert.ok(memory.includes(`git commit -m "${closingSubject('<dir>')}"`),
    `9-memory.md commits with a subject other than ${closingSubject('<dir>')}; preflight would never find the closure`);
  assert.ok(TRACE_ANCHORS.some(anchor => anchor.file === 'phases/9-memory.md' && anchor.literal === closingSubject('<dir>')));
});

test('architectural decision discovery and reconciliation have anchors at each acting role', () => {
  const required = [
    ['prompts/existing-code-reader.md', '## Architectural decisions'],
    ['prompts/existing-code-reader.md', 'Only read documented decision locations'],
    ['prompts/existing-code-reader.md', 'Never infer acceptance from a filename'],
    ['prompts/existing-code-reader.md', 'Never create or edit architectural decision records'],
    ['phases/3-spec.md', 'architectural decisions incomplete'],
    ['phases/3-spec.md', 'do not redispatch discovery'],
    ['phases/3-spec.md', 'decision disposition:'],
    ['phases/3-spec.md', 'No relevant records means no architecture-reader dispatch'],
    ['prompts/spec-architecture-reader.md', 'A silent contradiction is a finding'],
    ['prompts/spec-architecture-reader.md', 'Never treat an obsolete record as binding'],
  ];
  for (const [file, literal] of required) {
    assert.ok(CODEBASE_ANCHORS.some(anchor => anchor.file === file && anchor.literal === literal), `${file}: ${literal}`);
  }
});

for (const anchor of RESEARCH_ANCHORS) {
  test(anchor.file + ' losing its research rule is detected', async () => {
    await withShippedCopy(async copy => {
      const file = path.join(copy, anchor.file);
      const flat = (await readFile(file, 'utf8')).replace(/\s+/g, ' ');
      assert.ok(flat.includes(anchor.literal));
      await writeFile(file, flat.split(anchor.literal).join('removed'));
      const findings = (await checkBundle(copy)).filter(v => v.check === 'research');
      assert.deepEqual(findings.map(v => v.file), [anchor.file]);
    });
  });
}

for (const anchor of OPENSPEC_ANCHORS) {
  test(anchor.file + ' losing its OpenSpec rule is detected', async () => {
    await withShippedCopy(async copy => {
      const file = path.join(copy, anchor.file);
      const flat = (await readFile(file, 'utf8')).replace(/\s+/g, ' ');
      assert.ok(flat.includes(anchor.literal), anchor.literal);
      await writeFile(file, flat.split(anchor.literal).join('removed'));
      const findings = (await checkBundle(copy)).filter(v => v.check === 'openspec');
      assert.deepEqual(findings.map(v => v.file), [anchor.file]);
    });
  });
}

test('the OpenSpec anchors hold the index command, the line shape, keep as the recommendation and the reader rows', () => {
  const required: Array<[string, string]> = [
    ['phases/2-briefing.md', 'node .maestro/sync.mts --openspec-index'],
    ['phases/2-briefing.md', 'OpenSpec: <capability> › <Requirement name> — keep | replace | remove | rename → <new name>'],
    ['phases/2-briefing.md', 'It is always the recommended option'],
    ['prompts/existing-code-reader.md', 'OpenSpec requirements are decision records too'],
    ['phases/3-spec.md', 'cites the `OpenSpec:` line of its `answers.md` entry'],
    ['phases/7-acceptance.md', 'node .maestro/sync.mts --openspec-index'],
    ['phases/9-memory.md', 'git add -- .maestro <memory file> openspec/changes/maestro-<dir>'],
    ['phases/10-openspec.md', 'run the redaction gate over every file of the draft'],
    ['phases/10-openspec.md', 'Maestro never runs it and never writes'],
    ['prompts/openspec-writer.md', 'Every scenario comes from a recorded check execution'],
    ['prompts/openspec-writer.md', 'Export only what passed'],
    ['prompts/openspec-writer.md', 'A MODIFIED block restates the whole requirement'],
  ];
  for (const [file, literal] of required) {
    assert.ok(OPENSPEC_ANCHORS.some(anchor => anchor.file === file && anchor.literal === literal), `${file}: ${literal}`);
  }
});

test('a bundle file outside the D1 homes that names OpenSpec is a finding, and the shipped bundle has none', async () => {
  await withShippedCopy(async copy => {
    assert.deepEqual((await checkBundle(copy)).filter(v => v.check === 'openspec-homes'), []);
    const file = path.join(copy, 'phases/6-review.md');
    await writeFile(file, (await readFile(file, 'utf8')) + '\nAlso update openspec/specs.\n');
    const findings = (await checkBundle(copy)).filter(v => v.check === 'openspec-homes');
    assert.deepEqual(findings.map(v => v.file), ['phases/6-review.md']);
    assert.match(findings[0]!.message, /outside the homes ROADMAP D1 allows/);
  });
});

test('sync.mts dispatches --openspec-index, so briefing and closure reach the index', async () => {
  const { HANDLERS } = await import('../../skills/maestro/tools/sync.mts');
  assert.ok(Object.hasOwn(HANDLERS, '--openspec-index'), 'sync.mts dispatches no --openspec-index; the index call would be refused as an unknown command');
});

test('the OpenSpec entry the briefing phase ships passes G1 and authorises exactly what it says', async () => {
  const body = await readFile(SHIPPED_BRIEFING, 'utf8');
  const match = /  \`\`\`markdown\n((?:  .*\n)+?)  \`\`\`/.exec(body);
  assert.ok(match, 'phases/2-briefing.md carries no indented OpenSpec entry');
  const entries = parseAnswers(match[1]!.replace(/^  /gm, ''));
  assert.equal(entries.length, 1);
  assert.deepEqual(checkAnswers(entries), []);
  assert.deepEqual(parseOpenSpecDisposition(entries[0]!.openspec ?? ''), { capability: 'checkout', requirement: 'Receipt', disposition: 'replace', renamedTo: null });
});

for (const anchor of INTERMITTENT_ANCHORS) {
  test(anchor.file + ' losing its intermittent rule is detected', async () => {
    await withShippedCopy(async copy => {
      const file = path.join(copy, anchor.file);
      const flat = (await readFile(file, 'utf8')).replace(/\s+/g, ' ');
      assert.ok(flat.includes(anchor.literal));
      await writeFile(file, flat.split(anchor.literal).join('removed'));
      const findings = (await checkBundle(copy)).filter(v => v.check === 'intermittent');
      assert.deepEqual(findings.map(v => v.file), [anchor.file]);
    });
  });
}

test('the intermittent review handoff declares the plan and complete evidence at both sender and reader', async () => {
  for (const file of ['phases/6-review.md', 'prompts/reviewer.md']) {
    for (const literal of ['`verification.intermittentRepairs` entry',
      'observed executions and conditions captures',
      'all baseline/candidate samples for both original and minimized scenarios',
      'even when their checks have different execution owners']) {
      assert.ok(INTERMITTENT_ANCHORS.some(anchor => anchor.file === file && anchor.literal === literal), `${file}: ${literal}`);
      const text = (await readFile(path.join('skills/maestro', file), 'utf8')).replace(/\s+/g, ' ');
      assert.ok(text.includes(literal), `${file}: ${literal}`);
    }
  }
});

// --- after a compaction, only the repair rules are re-read ahead ----------------

/** Insert a paragraph right under `## Recovery` and return the 1-based line it starts on. */
async function addToRecovery(copy: string, paragraph: string): Promise<number> {
  const target = path.join(copy, 'SKILL.md');
  const lines = (await readFile(target, 'utf8')).split('\n');
  const heading = lines.indexOf('## Recovery');
  assert.ok(heading >= 0, 'the shipped SKILL.md has no "## Recovery" heading');
  lines.splice(heading + 2, 0, paragraph, '');
  await writeFile(target, lines.join('\n'), 'utf8');
  return heading + 3;
}

const recoveryFindings = async (copy: string): Promise<Violation[]> =>
  (await checkBundle(copy)).filter(v => v.check === 'recovery');

test('the shipped Recovery names every allowed re-read and nothing else', async () => {
  assert.deepEqual([...RECOVERY_REREADS], ['phases/8-repair.md']);
  await withShippedCopy(async copy => {
    const recovery = procedureSection(await readFile(path.join(copy, 'SKILL.md'), 'utf8'), RECOVERY_HEADING);
    for (const file of RECOVERY_REREADS) assert.ok(recovery.includes(file), `Recovery does not name ${file}`);
    assert.deepEqual(await recoveryFindings(copy), []);
  });
});

test('phase links outside Recovery, a fragment on the exception and reference links stay legal', async () => {
  await withShippedCopy(async copy => {
    const target = path.join(copy, 'SKILL.md');
    let skill = await readFile(target, 'utf8');
    skill = skill.replace('The order is the product.',
      'The order is the product. See [`phases/5-build.md`](phases/5-build.md).');
    const shipped = procedureSection(skill, RECOVERY_HEADING);
    skill = skill.replace(shipped,
      shipped.replace('](phases/8-repair.md)', '](phases/8-repair.md#1a-split-the-finding-into-defects)'));
    await writeFile(target, `${skill}\nThen read [\`phases/7-acceptance.md\`](phases/7-acceptance.md) at its entry.\n`, 'utf8');
    const recovery = procedureSection(skill, RECOVERY_HEADING);
    assert.ok(recovery.includes('references/legacy-recovery.md') && recovery.includes('references/lost-commits.md'));
    assert.ok(recovery.includes('phases/8-repair.md#1a-split'), 'the fragment edit did not land in Recovery');
    assert.deepEqual(await recoveryFindings(copy), []);
  });
});

test('a link to another phase file inside Recovery is the one recovery finding, on its line', async () => {
  await withShippedCopy(async copy => {
    const line = await addToRecovery(copy, 'Also re-read [`phases/5-build.md`](phases/5-build.md).');
    const findings = await recoveryFindings(copy);
    assert.equal(findings.length, 1, JSON.stringify(findings));
    assert.equal(findings[0]?.file, 'SKILL.md');
    assert.equal(findings[0]?.line, line);
    assert.match(findings[0]?.message ?? '', /phases\/5-build\.md/);
    assert.match(findings[0]?.message ?? '', /phases\/8-repair\.md/);
  });
});

test('a code-span phase file inside Recovery is refused the same way', async () => {
  await withShippedCopy(async copy => {
    await addToRecovery(copy, 'Also re-read `phases/7-acceptance.md`.');
    const findings = await recoveryFindings(copy);
    assert.equal(findings.length, 1, JSON.stringify(findings));
    assert.match(findings[0]?.message ?? '', /phases\/7-acceptance\.md/);
  });
});

test('two foreign phase files inside Recovery are two findings', async () => {
  await withShippedCopy(async copy => {
    await addToRecovery(copy, 'Also re-read `phases/3-spec.md` and [`phases/4-plan.md`](phases/4-plan.md).');
    const findings = await recoveryFindings(copy);
    assert.deepEqual(findings.map(v => /phases\/[\w.-]+\.md/.exec(v.message)?.[0]).sort(),
      ['phases/3-spec.md', 'phases/4-plan.md']);
  });
});

test('Recovery losing the repair re-read is the one recovery finding', async () => {
  await withShippedCopy(async copy => {
    const target = path.join(copy, 'SKILL.md');
    const skill = await readFile(target, 'utf8');
    const recovery = procedureSection(skill, RECOVERY_HEADING);
    assert.ok(recovery.includes('phases/8-repair.md'));
    await writeFile(target, skill.replace(recovery, recovery.split('phases/8-repair.md').join('removed')), 'utf8');
    const findings = await recoveryFindings(copy);
    assert.equal(findings.length, 1, JSON.stringify(findings));
    assert.equal(findings[0]?.line, 0);
    assert.match(findings[0]?.message ?? '', /no longer names phases\/8-repair\.md/);
  });
});

test('a SKILL.md without a Recovery section fails closed', async () => {
  await withShippedCopy(async copy => {
    const target = path.join(copy, 'SKILL.md');
    await writeFile(target, (await readFile(target, 'utf8')).replace('## Recovery\n', '## Resuming\n'), 'utf8');
    const findings = await recoveryFindings(copy);
    assert.equal(findings.length, 1, JSON.stringify(findings));
    assert.match(findings[0]?.message ?? '', /no Recovery section/);
  });
});

test('every recovery anchor is in the shipped bundle', async () => {
  assert.ok(RECOVERY_ANCHORS.length > 0, 'RECOVERY_ANCHORS holds no literal');
  await withShippedCopy(async copy => {
    for (const anchor of RECOVERY_ANCHORS) {
      const body = await readFile(path.join(copy, anchor.file), 'utf8');
      assert.ok(body.replace(/\s+/g, ' ').includes(anchor.literal), `${anchor.file}: ${anchor.literal}`);
    }
    assert.deepEqual((await checkBundle(copy)).filter(v => v.check === 'recovery-anchor'), []);
  });
});

for (const anchor of RECOVERY_ANCHORS) {
  test(`${anchor.file} losing "${anchor.literal}" is the one recovery-anchor finding, named on that file`, async () => {
    await withShippedCopy(async copy => {
      const target = path.join(copy, anchor.file);
      const flat = (await readFile(target, 'utf8')).replace(/\s+/g, ' ');
      assert.ok(flat.includes(anchor.literal), `${anchor.file} carries no "${anchor.literal}"`);
      await writeFile(target, flat.split(anchor.literal).join('removed'), 'utf8');
      const violations = (await checkBundle(copy)).filter(v => v.check === 'recovery-anchor');
      assert.deepEqual(violations.map(v => v.file), [anchor.file.split('/').join(path.sep)]);
      assert.ok((violations[0]?.message ?? '').includes(anchor.literal), violations[0]?.message);
    });
  });
}

// --- the bundle's helper calls and the helper's usage ------------------------

async function shippedHelperDocuments(): Promise<Array<{ file: string; body: string }>> {
  const root = fileURLToPath(new URL('../../skills/maestro/', import.meta.url));
  const documents: Array<{ file: string; body: string }> = [];
  const walk = async (relative: string): Promise<void> => {
    for (const entry of await readdir(path.join(root, relative), { withFileTypes: true })) {
      const next = path.join(relative, entry.name);
      if (entry.isDirectory()) await walk(next);
      else if (entry.name.endsWith('.md')) documents.push({ file: next, body: await readFile(path.join(root, next), 'utf8') });
    }
  };
  await walk('');
  return documents;
}

test('every helper call the shipped bundle writes is a command the usage lists, and every listed command is called', async () => {
  const { checkHelperCommands } = await import('./bundle-integrity.ts');
  assert.deepEqual(checkHelperCommands(await shippedHelperDocuments()), []);
});

test('a helper call naming no command is refused with its file and line', async () => {
  const { checkHelperCommands } = await import('./bundle-integrity.ts');
  const found = checkHelperCommands([...await shippedHelperDocuments(),
    { file: 'phases/x.md', body: 'first line\nrun `node .maestro/sync.mts --plan-coverag 03 tasks/03.md`\n' }]);
  assert.equal(found.length, 1);
  assert.deepEqual({ ...found[0], message: '' }, { check: 'helper-commands', file: 'phases/x.md', line: 2, message: '' });
  assert.match(found[0]!.message, /"sync\.mts --plan-coverag" names no command/);
});

test('a bare call, refresh\'s own flags and a command with its arguments are all accepted', async () => {
  const { checkHelperCommands } = await import('./bundle-integrity.ts');
  const legal = [
    'run `node .maestro/sync.mts` to refresh',
    'node .maestro/sync.mts --no-open',
    'node .maestro/sync.mts --reopen',
    "node .maestro/sync.mts --publish <candidate> --land <NN> --expect '<last-updatedAt>'",
    '`sync.mts --returns-check` is the mechanical half',
  ].join('\n');
  assert.deepEqual(checkHelperCommands([...await shippedHelperDocuments(), { file: 'phases/x.md', body: legal }]), []);
});

test('a command the usage lists but no bundle file names is refused, unless it is internal', async () => {
  const { checkHelperCommands } = await import('./bundle-integrity.ts');
  const { COMMANDS, REFRESH_FLAGS } = await import('../../skills/maestro/tools/runtime/usage.mts');
  const documents = await shippedHelperDocuments();
  const extra = { flag: '--never-named', args: '', does: 'nothing' };
  const found = checkHelperCommands(documents, [...COMMANDS, extra], REFRESH_FLAGS);
  assert.equal(found.length, 1);
  assert.match(found[0]!.message, /--never-named is in the usage but no bundle file names it/);
  assert.deepEqual(checkHelperCommands(documents, [...COMMANDS, { ...extra, internal: true as const }], REFRESH_FLAGS), []);
});

test('a command named only bare, without the sync.mts prefix, still counts as named — and removing it is seen', async () => {
  const { checkHelperCommands } = await import('./bundle-integrity.ts');
  const documents = await shippedHelperDocuments();
  assert.ok(!documents.some(({ body }) => body.includes('sync.mts --import-evidence')), 'the fixture assumes --import-evidence is named bare');
  const without = documents.map(({ file, body }) => ({ file, body: body.replaceAll('--import-evidence', '--import-something') }));
  const found = checkHelperCommands(without);
  assert.equal(found.length, 1);
  assert.match(found[0]!.message, /--import-evidence is in the usage/);
});

test('a longer flag that merely starts with a command\'s name does not count as naming it', async () => {
  const { checkHelperCommands } = await import('./bundle-integrity.ts');
  const { REFRESH_FLAGS } = await import('../../skills/maestro/tools/runtime/usage.mts');
  const found = checkHelperCommands([{ file: 'SKILL.md', body: 'use --plan-units-old here' }],
    [{ flag: '--plan-units', args: '', does: '' }], REFRESH_FLAGS);
  assert.equal(found.length, 1);
});
