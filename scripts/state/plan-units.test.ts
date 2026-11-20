// The plan's units, shared facts and reader coverage, as pure functions.
//
// Each test is one rule of the plan "Plan Readers Enumerate, Fixes Rewrite,
// Shared Facts Live Once": where a unit ends, what makes a fact or unit id a
// violation, what the render copies, when a passage counts as restated, what
// makes a unit changed, and what a reader's return failed to cover.

import { Buffer } from 'node:buffer';
import test from 'node:test';
import assert from 'node:assert/strict';

import {
  FACTS_END,
  FACTS_START,
  RESTATED_MIN,
  changedUnits,
  checkCoverage,
  currentFactsSection,
  parseSeams,
  parseSharedFacts,
  parseTaskUnits,
  renderFactsSection,
  restatedPassages,
  withFactsSection,
  countRound,
  countRounds,
  roundTrend,
  RETURN_FILE,
  ROUND_BUDGET,
  STALL_FROM_ROUND,
  STALL_RATIO,
  STALL_WINDOW,
  TASK_FILE_BYTE_CEILING,
  oversizedViolation,
  type Baseline,
  type RoundCount,
  type RoundReturn,
} from '../../skills/maestro/tools/runtime/plan-units.mts';

const TASK = [
  '# Таск 03 — The search page',
  '',
  '| Model | `standard` |',
  '',
  '## What to build',
  '',
  '- `U1` Keep the district from the address, as F-2 says.',
  '  The page reads it on load.',
  '- `U2` Render page p.',
  '',
  '## Done means',
  '',
  '- `U3` The search test passes; see F-1 and F-2.',
  '',
].join('\n');

const SHARED = [
  '# Shared facts',
  '',
  '### F-1 — Row 1.9.18 oracle',
  '',
  'The old site keeps `?rooms=2` on reload.',
  '',
  '### F-2 — District source',
  '',
  'The district comes from the address path.',
  '',
].join('\n');

test('a unit runs to the next unit or heading, and its text is what it hashes', () => {
  const { units, violations } = parseTaskUnits(TASK);
  assert.deepEqual(violations, []);
  assert.deepEqual(units.map(unit => unit.id), ['U1', 'U2', 'U3']);
  const reflowed = parseTaskUnits(TASK.replace('  The page reads it on load.', '    The page   reads it on load.'));
  assert.equal(reflowed.units[0]!.hash, units[0]!.hash, 'whitespace alone does not change a unit');
  const rewritten = parseTaskUnits(TASK.replace('reads it on load', 'reads it on submit'));
  assert.notEqual(rewritten.units[0]!.hash, units[0]!.hash);
  assert.equal(rewritten.units[1]!.hash, units[1]!.hash, 'the next unit is not part of the first');
});

test('a unit names the facts it cites, once each, in number order', () => {
  const { units } = parseTaskUnits(TASK);
  assert.deepEqual(units.map(unit => unit.facts), [['F-2'], [], ['F-1', 'F-2']]);
});

test('the facts section holds no units, and a unit stops at its marker', () => {
  const rendered = renderFactsSection(['F-1'], parseSharedFacts(SHARED).facts).section;
  const withSection = withFactsSection(TASK, rendered).replace(FACTS_START, `- \`U9\` not a unit\n${FACTS_START}`);
  const ids = parseTaskUnits(withSection).units.map(unit => unit.id);
  assert.deepEqual(ids, ['U1', 'U2', 'U3', 'U9']);
  assert.ok(!parseTaskUnits(withSection).units.at(-1)!.facts.length, 'the rendered fact text is not part of U9');
});

test('a unit id twice and a file with no unit are violations', () => {
  assert.deepEqual(parseTaskUnits(`${TASK}- \`U2\` again\n`).violations.map(v => [v.kind, v.id]), [['duplicate-unit', 'U2']]);
  assert.deepEqual(parseTaskUnits('# Таск 04\n\nBuild it.\n').violations.map(v => v.kind), ['no-units']);
});

test('a fact defined twice is a violation, and the first definition stands', () => {
  const { facts, violations } = parseSharedFacts(`${SHARED}### F-1 — Again\n\nOther text.\n`);
  assert.deepEqual(violations.map(v => [v.kind, v.id]), [['duplicate-fact', 'F-1']]);
  assert.equal(facts.find(fact => fact.id === 'F-1')!.title, 'Row 1.9.18 oracle');
});

test('the render copies every cited fact verbatim, in number order, and names an unknown id', () => {
  const { facts } = parseSharedFacts(SHARED);
  const { section, unknown } = renderFactsSection(['F-2', 'F-1', 'F-7'], facts);
  assert.deepEqual(unknown, ['F-7']);
  assert.ok(section.startsWith(FACTS_START) && section.endsWith(FACTS_END));
  assert.ok(section.indexOf('### F-1 — Row 1.9.18 oracle') < section.indexOf('### F-2 — District source'));
  assert.ok(section.includes('The old site keeps `?rooms=2` on reload.'));
  assert.equal(renderFactsSection([], facts).section, '', 'a task citing nothing carries no section');
});

test('rendering twice changes nothing, and a hand edit inside the markers is undone', () => {
  const { facts } = parseSharedFacts(SHARED);
  const section = renderFactsSection(['F-1', 'F-2'], facts).section;
  const once = withFactsSection(TASK, section);
  assert.equal(withFactsSection(once, section), once);
  const edited = once.replace('on reload', 'on every reload');
  assert.notEqual(currentFactsSection(edited), section);
  assert.equal(withFactsSection(edited, section), once);
  assert.equal(withFactsSection(once, ''), TASK.replace(/\s+$/, '\n'), 'a section nobody cites any more is removed');
});

test('a fact holding `$$`, `$&` or `$\'` renders twice to the same task file, never as a replacement pattern', () => {
  const section = `${FACTS_START}\n### F-1 — Shell\n\nRun \`echo $$\`, \`sed 's/x/$&/'\` and keep $' as written.\n${FACTS_END}`;
  const once = withFactsSection(TASK, section);
  assert.equal(withFactsSection(once, section), once);
  assert.equal(currentFactsSection(withFactsSection(once, section)), section);
});

test('a whole-line facts section in the middle preserves surrounding instructions with LF and CRLF', () => {
  for (const newline of ['\n', '\r\n']) {
    const before = '# Task\n\n- `U1` Build the page.\n\n'.replaceAll('\n', newline);
    const after = '\n\n## Done means\n\n- `U2` The acceptance test passes.\n'.replaceAll('\n', newline);
    const section = `  ${FACTS_START}\nOld generated text.\n\t${FACTS_END}`.replaceAll('\n', newline);
    const text = before + section + after;
    const replacement = renderFactsSection(['F-1'], parseSharedFacts(SHARED).facts).section;
    assert.deepEqual(parseTaskUnits(text).units.map(unit => unit.id), ['U1', 'U2']);
    const rendered = withFactsSection(text, replacement);
    assert.equal(rendered, before + replacement + after);
    assert.deepEqual(parseTaskUnits(rendered).units.map(unit => unit.id), ['U1', 'U2']);
    assert.equal(withFactsSection(rendered, replacement), rendered);
  }
});

test(`a sentence of ${RESTATED_MIN} characters in two task files is restated; one shorter is not`, () => {
  const long = `${'x'.repeat(RESTATED_MIN - 1)}.`;
  const short = `${'y'.repeat(RESTATED_MIN - 2)}.`;
  assert.equal(long.length, RESTATED_MIN);
  const found = restatedPassages(new Map([['01', `Intro. ${long} ${short}`], ['02', `${long}\n\n${short}`], ['03', 'Other.']]));
  assert.deepEqual(found.map(passage => passage.tasks), [['01', '02']]);
});

test('text inside the facts section is never counted as restated', () => {
  const long = `${'z'.repeat(RESTATED_MIN)}.`;
  const inSection = `${FACTS_START}\n${long}\n${FACTS_END}`;
  assert.deepEqual(restatedPassages(new Map([['01', inSection], ['02', inSection]])), []);
});

test('a unit is changed by its own text, by a fact it cites, and by interfaces.md', () => {
  const parsed = parseTaskUnits(TASK);
  const { units } = parsed;
  const { facts } = parseSharedFacts(SHARED);
  const baseline: Baseline = {
    interfaces: 'i1',
    facts: Object.fromEntries(facts.map(fact => [fact.id, fact.hash])),
    tasks: { '03': Object.fromEntries(units.map(unit => [unit.id, unit.hash])) },
    frames: { '03': parsed.frame },
  };
  assert.deepEqual(changedUnits('03', parsed, facts, 'i1', baseline), []);
  assert.deepEqual(changedUnits('03', parsed, facts, 'i1', undefined), ['U1', 'U2', 'U3'], 'no baseline: everything');
  assert.deepEqual(changedUnits('03', parsed, facts, 'i2', baseline), ['U1', 'U2', 'U3'], 'interfaces changed: everything');
  const rewritten = parseTaskUnits(TASK.replace('Render page p.', 'Render page p and q.'));
  assert.deepEqual(changedUnits('03', rewritten, facts, 'i1', baseline), ['U2']);
  const movedFact = parseSharedFacts(SHARED.replace('address path', 'query string')).facts;
  assert.deepEqual(changedUnits('03', parsed, movedFact, 'i1', baseline), ['U1', 'U3'], 'every unit citing F-2');
  const added = parseTaskUnits(`${TASK}- \`U4\` New.\n`);
  assert.deepEqual(changedUnits('03', added, facts, 'i1', baseline), ['U4']);
});

test('text outside every unit is the task frame, and a changed frame changes every unit of its task', () => {
  const parsed = parseTaskUnits(TASK);
  const { facts } = parseSharedFacts(SHARED);
  const baseline: Baseline = {
    interfaces: 'i1',
    facts: Object.fromEntries(facts.map(fact => [fact.id, fact.hash])),
    tasks: { '03': Object.fromEntries(parsed.units.map(unit => [unit.id, unit.hash])) },
    frames: { '03': parsed.frame },
  };
  assert.deepEqual(changedUnits('03', parsed, facts, 'i1', baseline), []);
  const strong = parseTaskUnits(TASK.replace('`standard`', '`strong`'));
  assert.notEqual(strong.frame, parsed.frame);
  assert.deepEqual(strong.units.map(unit => unit.hash), parsed.units.map(unit => unit.hash), 'the units themselves did not move');
  assert.deepEqual(changedUnits('03', strong, facts, 'i1', baseline), ['U1', 'U2', 'U3']);
  assert.equal(parseTaskUnits(TASK.replace('| Model |', '|  Model  |')).frame, parsed.frame, 'whitespace alone is not a change');
  assert.equal(parseTaskUnits(withFactsSection(TASK, renderFactsSection(['F-1'], facts).section)).frame, parsed.frame,
    'the generated facts section is not part of the frame');
  const { frames: _dropped, ...older } = baseline;
  assert.deepEqual(changedUnits('03', parsed, facts, 'i1', older), ['U1', 'U2', 'U3'], 'a baseline recorded without frames: everything');
});

test('coverage names the units a return skipped, invented and judged twice, and counts findings', () => {
  const text = [
    '03',
    'U1: ok',
    'U2: finding — a contradiction',
    '  «Render page p.» against «Render page q.»',
    '- U2: ok',
    'U7: ok',
  ].join('\n');
  assert.deepEqual(checkCoverage(['U1', 'U2', 'U3'], text), { missing: ['U3'], unknown: ['U7'], duplicate: ['U2'], findings: 1 });
  assert.deepEqual(checkCoverage(['U1'], 'U1: ok\n'), { missing: [], unknown: [], duplicate: [], findings: 0 });
});

test('a consistency return is judged by таск and by seam, a seam matched without its backticks', () => {
  const text = 'T03: ok\nseam `GET /api/search`: finding — CD-1 the method disagrees\nT05: ok\n';
  assert.deepEqual(checkCoverage(['T03', 'T05', 'seam GET /api/search'], text), { missing: [], unknown: [], duplicate: [], findings: 1 });
});

test('the Seams table yields each seam with the таски its producer and consumer cells name', () => {
  const interfaces = [
    '## Seams',
    '',
    '| Seam | Producer task | Consumer tasks | Integration owner | Integration check |',
    '|---|---|---|---|---|',
    '| `GET /api/search` | 02 | 03, 05 | 05 | C-05 |',
    '| icons.css | 02–04, one file each | 12 | 12 | C-12 |',
    '',
    'After.',
  ].join('\n');
  assert.deepEqual(parseSeams(interfaces), [
    { seam: 'GET /api/search', tasks: ['02', '03', '05'] },
    { seam: 'icons.css', tasks: ['02', '03', '04', '12'] },
  ]);
  assert.deepEqual(parseSeams('no table'), []);
});

// --- the round trend --------------------------------------------------------

/** The counts `--plan-trend` read from the leadsfactory прогон's returns, round 1 to 24. */
const LEADSFACTORY = [147, 102, 66, 66, 57, 40, 46, 43, 38, 42, 40, 25, 22, 25, 13, 12, 12, 9, 8, 9, 10, 9, 10, 7];

/** One task reader's return with `findings` unit findings and one ok, and a consistency return with `defects` CD ids. */
function roundFiles(round: number, findings: number, defects = 0, readers = 2): RoundReturn[] {
  const files: RoundReturn[] = [];
  for (let reader = 1; reader <= readers; reader += 1) {
    const share = reader === 1 ? findings - Math.floor(findings / readers) * (readers - 1) : Math.floor(findings / readers);
    const lines = Array.from({ length: share }, (_, n) => `U${n + 1}: finding — a contradiction\n  «quoted» against «quoted»`);
    files.push({ name: `r${round}-${String(reader).padStart(2, '0')}.md`, text: [...lines, `U${share + 1}: ok`].join('\n') });
  }
  const defectLines = Array.from({ length: defects }, (_, n) => `  CD-${n + 1} — two таски write one file.`);
  files.push({ name: `r${round}-consistency.md`, text: [`T01: ${defects ? 'finding' : 'ok'}`, ...defectLines, 'T02: ok'].join('\n') });
  return files;
}

const series = (counts: readonly number[]): RoundCount[] =>
  countRounds(counts.flatMap((findings, at) => roundFiles(at + 1, findings)));

test('a round counts unit findings across every reader plus distinct CD ids of each consistency return', () => {
  const files = roundFiles(3, 5, 2);
  // A re-send goes to a fresh reader that numbers from CD-1 again, so its
  // CD-2 is its own defect; named twice within that one return, it is one.
  files.push({ name: 'r3-consistency-2.md', text: 'seam `GET /x`: finding — CD-2\n  CD-2 — again.' });
  files.push({ name: 'r3-01-2.md', text: 'U7: finding — an undefined term\nU8: ok' });
  assert.deepEqual(countRound(3, files), { round: 3, findings: 5 + 2 + 1 + 1, files: 5 });
});

test('a re-sent consistency reader numbering from CD-1 again adds its defects, as in the recorded round 16', () => {
  const first = { name: 'r16-consistency.md', text: 'T06: finding — CD-1 (producer side)\nT12: finding — CD-1 the counter\nseam dataset: finding — CD-1' };
  const resend = { name: 'r16-consistency-2.md', text: 'T13: finding — CD-1\nCD-1 Tasks 10 and 13 disagree on the toasts.' };
  assert.equal(countRound(16, [first]).findings, 1);
  assert.equal(countRound(16, [first, resend]).findings, 2, 'two returns, two defects, though both are CD-1');
});

test('a second finding under the same unit verdict, and a T or seam finding line, are not counted twice', () => {
  const text = 'U13: finding — a contradiction\n  finding — an undefined term\nT01: finding — CD-1\n  CD-1 — x';
  const count = countRound(1, [{ name: 'r1-09.md', text: 'U13: finding — a\n  finding — b\nU14: ok' }, { name: 'r1-consistency.md', text }]);
  assert.equal(count.findings, 2, 'one unit finding plus one defect');
});

test('a return with no verdict line, or task returns without a consistency return, make the round unknown', () => {
  const blank = countRound(2, [{ name: 'r2-01.md', text: 'I could not read the file.' }, { name: 'r2-consistency.md', text: 'T01: ok' }]);
  assert.equal(blank.findings, 'unknown');
  assert.match(blank.cause!, /r2-01\.md carries no verdict line/);
  const lone = countRound(2, [{ name: 'r2-01.md', text: 'U1: ok' }]);
  assert.equal(lone.findings, 'unknown');
  assert.match(lone.cause!, /without a consistency return/);
  const consistencyOnly = countRound(2, [{ name: 'r2-consistency.md', text: 'T01: ok' }]);
  assert.equal(consistencyOnly.findings, 0, 'a consistency reading alone is a counted round');
});

test('files that are not reader returns are ignored, and rounds come out in number order', () => {
  const files = [...roundFiles(10, 3), ...roundFiles(9, 4),
    { name: 'trend.json', text: '{"trendFrom":9}' }, { name: 'r1-notes.md', text: 'U1: finding' }, { name: 'bare', text: '' }];
  assert.deepEqual(countRounds(files).map(round => [round.round, round.findings]), [[9, 4], [10, 3]]);
});

test('the leadsfactory series stalls first at round 7, and not before', () => {
  const rounds = series(LEADSFACTORY);
  const verdicts = LEADSFACTORY.map((_, at) => roundTrend(rounds.slice(0, at + 1)).verdict);
  assert.deepEqual(verdicts.slice(0, 7), ['too-early', 'too-early', 'too-early', 'too-early', 'converging', 'converging', 'stalled']);
  const seventh = roundTrend(rounds.slice(0, 7));
  assert.deepEqual(seventh.compared, { round: 3, findings: 66 });
  assert.equal(seventh.findings, 46);
  assert.equal(seventh.budgetReached, false);
});

test('a series that halves every four rounds never stalls, and a round at exactly half converges', () => {
  const halving = [160, 120, 90, 70, 80, 60, 45, 35, 40, 30, 22, 17, 20];
  const rounds = series(halving);
  for (let at = 0; at < halving.length; at += 1) assert.notEqual(roundTrend(rounds.slice(0, at + 1)).verdict, 'stalled', `round ${at + 1}`);
  assert.equal(roundTrend(series([10, 9, 9, 9, 5])).verdict, 'converging', 'five is exactly half of ten');
  assert.equal(roundTrend(series([10, 9, 9, 9, 6])).verdict, 'stalled');
});

test('rounds below the fifth are too early, a clean round is clean, and no round is none', () => {
  assert.equal(roundTrend(series([5, 5, 5, 5])).verdict, 'too-early');
  assert.equal(roundTrend(series([50, 40, 30, 20, 10, 0])).verdict, 'clean');
  assert.deepEqual(roundTrend([]), { verdict: 'none', rounds: [], budgetReached: false });
});

test('an unknown last round gives no verdict, and an unknown compared round falls back to the nearest counted one', () => {
  const unknownLast = [...series([40, 30, 20, 10]), { round: 5, findings: 'unknown' as const, files: 1, cause: 'r5-01.md carries no verdict line' }];
  const last = roundTrend(unknownLast);
  assert.equal(last.verdict, 'unknown');
  assert.equal(last.cause, 'r5-01.md carries no verdict line');
  const rounds: RoundCount[] = [{ round: 1, findings: 40, files: 2 }, { round: 2, findings: 'unknown', files: 1 },
    { round: 3, findings: 30, files: 2 }, { round: 4, findings: 25, files: 2 }, { round: 5, findings: 22, files: 2 }, { round: 6, findings: 21, files: 2 }];
  assert.deepEqual(roundTrend(rounds).compared, { round: 1, findings: 40 }, 'round 2 is unknown, so round 6 is compared with round 1');
});

test('after a continue at round 7, rounds 8 to 10 are too early and round 11 is compared with round 7', () => {
  const rounds = series(LEADSFACTORY);
  for (const round of [8, 9, 10]) assert.equal(roundTrend(rounds.slice(0, round), 7).verdict, 'too-early', `round ${round}`);
  const eleventh = roundTrend(rounds.slice(0, 11), 7);
  assert.deepEqual(eleventh.compared, { round: 7, findings: 46 });
  assert.equal(eleventh.verdict, 'stalled', '40 is more than half of 46');
  assert.equal(eleventh.trendFrom, 7);
});

test('a gap in round numbers compares with the fourth earlier recorded round, not round number minus four', () => {
  const rounds = countRounds([...roundFiles(1, 100), ...roundFiles(2, 90), ...roundFiles(4, 80), ...roundFiles(5, 70), ...roundFiles(6, 60)]);
  assert.deepEqual(roundTrend(rounds).compared, { round: 1, findings: 100 });
  assert.equal(roundTrend(rounds).verdict, 'stalled');
});

test('the sixtieth round names the round budget beside the stall, and the budget recurs every sixtieth round', () => {
  const sixty = series(Array.from({ length: 60 }, () => 9));
  assert.equal(roundTrend(sixty).budgetReached, true);
  assert.equal(roundTrend(sixty.slice(0, 59)).budgetReached, false);
  assert.equal(roundTrend(series(Array.from({ length: 120 }, () => 9))).budgetReached, true);
  assert.equal(ROUND_BUDGET, 60);
  assert.deepEqual([STALL_FROM_ROUND, STALL_WINDOW, STALL_RATIO], [5, 4, 0.5]);
});

test('counting a 200 KB adversarial return stays fast', () => {
  const long = `${'U1: finding '.repeat(17_000)}\n${'x'.repeat(200_000)}\n${'CD-'.repeat(60_000)}`;
  const started = performance.now();
  countRound(1, [{ name: 'r1-01.md', text: long }, { name: 'r1-consistency.md', text: `T01: ok\n${'CD-1 '.repeat(40_000)}` }]);
  assert.ok(performance.now() - started < 200, 'the counters scan each line once');
});

test('the return-file pattern accepts every name the plan phase saves and nothing else', () => {
  for (const name of ['r1-01.md', 'r24-14.md', 'r3-01-2.md', 'r16-consistency.md', 'r16-consistency-2.md']) assert.match(name, RETURN_FILE, name);
  for (const name of ['r1-1.md', 'r-01.md', 'r1-consistency.txt', 'r1-notes.md', 'units.json', 'r1-01.md.bak']) assert.doesNotMatch(name, RETURN_FILE, name);
});

// --- the rendered task file ceiling -------------------------------------------

/** A task file padded with ASCII instruction text to exactly `bytes` bytes, no facts section. */
function taskOfBytes(bytes: number, filler = 'x'): string {
  const head = '# Таск 04 — Padded\n\n- `U1` ';
  const room = bytes - Buffer.byteLength(head, 'utf8') - 1;
  const unit = Buffer.byteLength(filler, 'utf8');
  return `${head}${filler.repeat(Math.floor(room / unit))}${'.'.repeat(room % unit)}\n`;
}

test('a task file of exactly the ceiling, or with no facts section under it, is not oversized', () => {
  const exact = taskOfBytes(TASK_FILE_BYTE_CEILING);
  assert.equal(Buffer.byteLength(exact, 'utf8'), TASK_FILE_BYTE_CEILING);
  assert.equal(oversizedViolation('04', exact, [], []), null);
  assert.equal(oversizedViolation('03', TASK, ['F-1', 'F-2'], parseSharedFacts(SHARED).facts), null);
});

test('many small cited facts under the ceiling are accepted', () => {
  const shared = Array.from({ length: 80 }, (_, n) => `### F-${n + 1} — Fact ${n + 1}\n\n${'y'.repeat(900)}\n`).join('\n');
  const { facts } = parseSharedFacts(shared);
  const cited = facts.map(fact => fact.id);
  const rendered = withFactsSection(TASK, renderFactsSection(cited, facts).section);
  assert.ok(Buffer.byteLength(rendered, 'utf8') < TASK_FILE_BYTE_CEILING);
  assert.equal(oversizedViolation('03', rendered, cited, facts), null);
});

test('a Cyrillic task file under the ceiling in characters but over it in bytes is oversized, and the message says bytes', () => {
  const text = taskOfBytes(TASK_FILE_BYTE_CEILING + 2, 'ж');
  assert.ok(text.length < TASK_FILE_BYTE_CEILING, 'fewer characters than the ceiling');
  const violation = oversizedViolation('04', text, [], []);
  assert.equal(violation?.kind, 'oversized');
  assert.equal(violation?.bytes, Buffer.byteLength(text, 'utf8'));
  assert.match(violation!.detail, /bytes, over the ceiling of 100000/);
  assert.match(violation!.detail, /cut the таск/, 'the body alone is over, so the remedy is to cut');
});

test('an oversized file of copied facts names its five largest facts and asks for narrower ones', () => {
  const sizes = [30_000, 25_000, 20_000, 15_000, 12_000, 1_000, 500];
  const shared = sizes.map((size, n) => `### F-${n + 1} — Fact ${n + 1}\n\n${'z'.repeat(size)}\n`).join('\n');
  const { facts } = parseSharedFacts(shared);
  const cited = facts.map(fact => fact.id);
  const rendered = withFactsSection(TASK, renderFactsSection(cited, facts).section);
  const violation = oversizedViolation('03', rendered, cited, facts)!;
  assert.deepEqual(violation.largestFacts!.map(fact => fact.id), ['F-1', 'F-2', 'F-3', 'F-4', 'F-5']);
  assert.ok(violation.body! < 1_000, 'the body is the task text alone');
  assert.match(violation.detail, /cite narrower facts: split the largest \(F-1, F-2, F-3, F-4, F-5\)/);
});
