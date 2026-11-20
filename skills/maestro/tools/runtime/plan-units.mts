// The plan's task files as units, the facts they share, and whether a reader
// gave a verdict on every unit it was asked about.
//
// A G3 reader handed a 50–268 KB task file samples it: in one прогон, sixty-one
// rounds found something new each time, and most late findings quoted text
// that twenty earlier readers had been given and not flagged. So the plan
// phase numbers every instruction of a task file as a unit (`` - `U<n>` ``), a
// reader returns one verdict line per unit it is asked about, and this module
// says which units a reader skipped, and which units changed since the last
// covered round, so the next round reads only those.
//
// A fact more than one таск needs — a source row, an oracle, a decision about
// either — lives once in `shared.md` as `### F-<n> — <title>`. A task file cites
// it inside its units, and `--plan-render` copies every cited entry into the
// task file's marked facts section, so an executor and a reader still receive
// one file, and a fix lands in one place.
//
// `--plan-units` and `--plan-coverage` read and report; the orchestrator
// decides (decision D1). `--plan-units --record` and `--plan-render` write,
// and only inside the run directory's `tasks/`.
//
// `--plan-trend` counts each round's findings from the saved returns in
// `plan-reads/` and says whether the gate has stopped converging. A later
// прогон ran G3 for twenty-four rounds overnight: findings fell 147, 102, 66,
// 66, 57, 40, 46 … and never reached zero, each one new, so the "same finding
// a third time" stop never fired and only the sixty-round budget could. The
// stall verdict is computed here, not judged by the orchestrator, because a
// rule kept only in prose is a rule a long night forgets.
//
// Contract: docs/spec/phases.md, section "Task Granularity";
// docs/spec/state-contract.md, `--plan-units`, `--plan-render`, `--plan-coverage`.

import { Buffer } from 'node:buffer';
import { createHash } from 'node:crypto';
import { mkdir, readdir, readFile, rename, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { createLogger } from './shared/log.mts';
import { extractStateLiteral } from './state/read.mts';

const log = createLogger('plan-units');

/** A unit opens a list item with its id in backticks: `` - `U3` … ``. */
export const UNIT_ITEM = /^\s*[-*]\s+`(U\d+)`/;
/** A shared fact is a third-level heading: `### F-12 — title`. */
export const FACT_HEADING = /^###\s+(F-\d+)\s+[—-]\s+(.+?)\s*$/;
/** One verdict per line: a unit, a таск (`T03`) or a seam, then `ok` or `finding`. */
export const VERDICT_LINE = /^\s*(?:[-*]\s+)?`?(U\d+|T\d\d|seam .+?)`?:\s+(ok|finding)\b/;
export const FACTS_START = '<!-- maestro:facts:start -->';
export const FACTS_END = '<!-- maestro:facts:end -->';
export const FACTS_NOTICE = 'Generated from `shared.md` by `node .maestro/sync.mts --plan-render`. Never edit between these markers; change `shared.md` and render again.';
/** A sentence this long, outside the facts section, in two task files is a restated fact. */
export const RESTATED_MIN = 160;
export const SEAMS_HEADER = '| Seam | Producer task | Consumer tasks | Integration owner | Integration check |';
export const BASELINE_FILE = 'units.json';
/**
 * Where `--plan-bare` writes each task file without its facts section, inside
 * `plan-reads/`. The consistency reader looks between таски and is handed every
 * task file at once: with the facts copied into each, one прогон handed it 3.3
 * MB, fourteen copies of one `shared.md`. The bare files plus one `shared.md`
 * carry the same text once.
 */
export const BARE_DIR = 'bare';
/**
 * The most a rendered task file may weigh, in UTF-8 bytes. A reader and an
 * executor are each handed the whole file: one прогон's task files weighed
 * 166–265 KB, about nine tenths of it copied facts, and every one of 274 task
 * readers started at roughly 75 thousand tokens before reading a word of work.
 * Across 233 recorded task files the median was 44 KB.
 */
export const TASK_FILE_BYTE_CEILING = 100_000;
/** How many of an oversized file's largest cited facts its violation names. */
const LARGEST_FACTS = 5;
/** The trend's own state inside `plan-reads/`: the round the user last answered "continue" at. */
export const TREND_FILE = 'trend.json';
/** The first round whose findings are compared with an earlier round's. */
export const STALL_FROM_ROUND = 5;
/** How many recorded rounds back the comparison looks. */
export const STALL_WINDOW = 4;
/** A round stalls when its findings exceed this share of the compared round's. */
export const STALL_RATIO = 0.5;
/** The G1–G3 round budget, so the trend can name both stops in one question; the bundle validator's anchors read it from here. */
export const ROUND_BUDGET = 60;
/** A saved return: `r<round>-<NN>.md`, `r<round>-consistency.md`, each with an optional `-<k>` re-send suffix. */
export const RETURN_FILE = /^r(\d{1,4})-(\d\d|consistency)(?:-(\d{1,3}))?\.md$/;
const DEFECT_ID = /\bCD-(\d{1,4})\b/g;
const TASK_FILE = /^(\d\d)-.+\.md$/;
const HEADING = /^#{1,6}\s/;
const FACT_ID = /\bF-\d+\b/g;

export interface Unit { id: string; hash: string; facts: string[] }
export interface Fact { id: string; title: string; hash: string; body: string }
export interface Violation {
  kind: string; task?: string; id?: string; detail: string;
  bytes?: number; ceiling?: number; body?: number; largestFacts?: Array<{ id: string; bytes: number }>;
}

/**
 * `oversized` when the task file, as rendered, exceeds `TASK_FILE_BYTE_CEILING`
 * bytes; null otherwise. `body` is the file without its facts section, so the
 * message says whether to cite narrower facts or cut the таск.
 */
export function oversizedViolation(task: string, rendered: string, cited: readonly string[], facts: readonly Fact[]): Violation | null {
  const bytes = Buffer.byteLength(rendered, 'utf8');
  if (bytes <= TASK_FILE_BYTE_CEILING) return null;
  const body = Buffer.byteLength(withoutFacts(rendered), 'utf8');
  const known = new Map(facts.map(fact => [fact.id, fact]));
  const largestFacts = [...new Set(cited)].filter(id => known.has(id))
    .map(id => ({ id, bytes: Buffer.byteLength(known.get(id)!.body, 'utf8') }))
    .sort((a, b) => b.bytes - a.bytes || byNumber(a.id, b.id)).slice(0, LARGEST_FACTS);
  const remedy = body > TASK_FILE_BYTE_CEILING
    ? 'its own text is over the ceiling — cut the таск'
    : `cite narrower facts: split the largest (${largestFacts.map(fact => fact.id).join(', ')}) so the таск cites only what it serves, user-contract quotations only for its own требования`;
  return { kind: 'oversized', task, bytes, ceiling: TASK_FILE_BYTE_CEILING, body, largestFacts,
    detail: `the rendered task file is ${bytes} bytes, over the ceiling of ${TASK_FILE_BYTE_CEILING} (${body} without facts); ${remedy}` };
}
/** `frames` holds, per таск, the hash of its text outside every unit; a baseline recorded before it existed lacks it. */
export interface Baseline { interfaces: string; facts: Record<string, string>; tasks: Record<string, Record<string, string>>; frames?: Record<string, string> }
export interface ParsedTask { units: Unit[]; frame: string }
export interface Coverage { missing: string[]; unknown: string[]; duplicate: string[]; findings: number }

const digest = (text: string): string => createHash('sha256').update(text).digest('hex');
const normalise = (text: string): string => text.replace(/\s+/g, ' ').trim();

// Only whole lines delimit generated text; quoted inline markers are ordinary instructions.
const FACT_MARKER_LINE = /^[\t ]*<!-- maestro:facts:(start|end) -->[\t ]*\r?$/gm;
class MalformedFactsError extends Error {
  constructor() {
    super('facts markers must form exactly one start/end pair in order; repair the markers before rendering or recording coverage');
    this.name = 'MalformedFactsError';
  }
}

function factsSpan(text: string): { start: number; end: number } | null {
  const markers = [...text.matchAll(FACT_MARKER_LINE)];
  if (markers.length === 0) return null;
  if (markers.length !== 2 || markers[0]![1] !== 'start' || markers[1]![1] !== 'end') {
    throw new MalformedFactsError();
  }
  const end = markers[1]!;
  // The CR is part of the following line break, not the generated section.
  return { start: markers[0]!.index, end: end.index + end[0].replace(/\r$/, '').length };
}

/** The task file without its generated facts section, which holds no units. */
export function withoutFacts(text: string): string {
  const span = factsSpan(text);
  return span ? text.slice(0, span.start) + text.slice(span.end) : text;
}

/**
 * Every unit of one task file, in order, what is wrong with them, and the hash
 * of its frame: the text outside every unit and outside the facts section — the
 * header table, Boundaries, the headings — which a reader is handed as context.
 */
export function parseTaskUnits(text: string): ParsedTask & { violations: Violation[] } {
  let instructions: string;
  try { instructions = withoutFacts(text); }
  catch (error) {
    if (!(error instanceof MalformedFactsError)) throw error;
    return { units: [], frame: digest(text), violations: [{ kind: 'malformed-facts', detail: error.message }] };
  }
  const units: Unit[] = [];
  const frame: string[] = [];
  const violations: Violation[] = [];
  const seen = new Set<string>();
  let current: { id: string; lines: string[] } | undefined;
  const close = (): void => {
    if (!current) return;
    const body = normalise(current.lines.join('\n'));
    units.push({ id: current.id, hash: digest(body), facts: [...new Set(body.match(FACT_ID) ?? [])].sort(byNumber) });
    current = undefined;
  };
  for (const line of instructions.split('\n')) {
    const opened = line.match(UNIT_ITEM);
    if (opened) {
      close();
      const id = opened[1]!;
      if (seen.has(id)) violations.push({ kind: 'duplicate-unit', id, detail: `${id} opens more than one item` });
      seen.add(id);
      current = { id, lines: [line] };
    } else if (HEADING.test(line)) {
      close();
      frame.push(line);
    } else if (current) {
      current.lines.push(line);
    } else {
      frame.push(line);
    }
  }
  close();
  if (units.length === 0) violations.push({ kind: 'no-units', detail: 'no item opens with a `U<n>` id, so a reader cannot be held to every instruction' });
  return { units, frame: digest(normalise(frame.join('\n'))), violations };
}

/** Every fact `shared.md` defines, and any id it defines twice. */
export function parseSharedFacts(text: string): { facts: Fact[]; violations: Violation[] } {
  const facts: Fact[] = [];
  const violations: Violation[] = [];
  let current: { id: string; title: string; lines: string[] } | undefined;
  const close = (): void => {
    if (!current) return;
    const body = current.lines.join('\n').replace(/^\n+|\s+$/g, '');
    if ([...body.matchAll(FACT_MARKER_LINE)].length) {
      violations.push({ kind: 'malformed-facts', id: current.id,
        detail: `${current.id} contains a reserved facts marker line; quote the marker inline or escape it before rendering` });
    }
    if (facts.some(fact => fact.id === current!.id)) {
      violations.push({ kind: 'duplicate-fact', id: current.id, detail: `${current.id} is defined more than once in shared.md` });
    } else {
      facts.push({ id: current.id, title: current.title, body, hash: digest(normalise(`${current.title}\n${body}`)) });
    }
    current = undefined;
  };
  for (const line of text.split('\n')) {
    const heading = line.match(FACT_HEADING);
    if (heading) { close(); current = { id: heading[1]!, title: heading[2]!, lines: [] }; continue; }
    if (/^#{2,3}\s/.test(line)) { close(); continue; }
    current?.lines.push(line);
  }
  close();
  return { facts: facts.sort((a, b) => byNumber(a.id, b.id)), violations };
}

function byNumber(a: string, b: string): number {
  return Number(a.replace(/\D/g, '')) - Number(b.replace(/\D/g, ''));
}

/** The facts section a task file must carry for the facts it cites; empty when it cites none. */
export function renderFactsSection(cited: readonly string[], facts: readonly Fact[]): { section: string; unknown: string[] } {
  const known = new Map(facts.map(fact => [fact.id, fact]));
  const unknown = cited.filter(id => !known.has(id));
  const present = [...new Set(cited)].filter(id => known.has(id)).sort(byNumber);
  if (present.length === 0) return { section: '', unknown };
  const entries = present.map(id => { const fact = known.get(id)!; return `### ${fact.id} — ${fact.title}\n\n${fact.body}\n`; });
  return { section: `${FACTS_START}\n${FACTS_NOTICE}\n\n${entries.join('\n')}${FACTS_END}`, unknown };
}

/** The facts section as the file holds it, markers included; empty when absent. */
export function currentFactsSection(text: string): string {
  const span = factsSpan(text);
  return span ? text.slice(span.start, span.end) : '';
}

/** The task file with its facts section replaced by `section`, appended when absent, removed when empty. */
export function withFactsSection(text: string, section: string): string {
  factsSpan(section);
  const existing = currentFactsSection(text);
  if (existing) {
    // A function replacer: a fact may quote shell (`$$`, `$&`), and a string
    // replacement would read those as patterns and nest the old section.
    const replaced = text.replace(existing, () => section);
    return section ? replaced : replaced.replace(/\n{3,}$/, '\n\n').replace(/\s+$/, '\n');
  }
  return section ? `${text.replace(/\s+$/, '')}\n\n${section}\n` : text;
}

/** Sentences of at least `RESTATED_MIN` characters that two or more task files both carry, outside their facts sections. */
export function restatedPassages(tasks: ReadonlyMap<string, string>): Array<{ text: string; tasks: string[] }> {
  const where = new Map<string, Set<string>>();
  for (const [id, text] of tasks) {
    for (const sentence of withoutFacts(text).split(/(?<=[.!?])\s+|\n{2,}/)) {
      const flat = normalise(sentence);
      if (flat.length < RESTATED_MIN) continue;
      if (!where.has(flat)) where.set(flat, new Set());
      where.get(flat)!.add(id);
    }
  }
  return [...where].filter(([, ids]) => ids.size > 1)
    .map(([text, ids]) => ({ text: text.slice(0, 200), tasks: [...ids].sort() }));
}

/**
 * The units a reader must judge again: new, rewritten, or citing a fact that
 * changed. With no baseline, an `interfaces.md` that changed, or a frame that
 * changed, or a removed unit, every remaining unit of the task: an edit to
 * Boundaries or Prerequisites sits in no unit, and every unit is judged against it.
 */
export function changedUnits(
  task: string,
  parsed: ParsedTask,
  facts: readonly Fact[],
  interfacesHash: string,
  baseline: Baseline | undefined,
): string[] {
  const { units } = parsed;
  if (!baseline || baseline.interfaces !== interfacesHash || baseline.frames?.[task] !== parsed.frame) {
    return units.map(unit => unit.id);
  }
  const before = baseline.tasks[task] ?? {};
  const present = new Set(units.map(unit => unit.id));
  const removed = Object.keys(before).filter(id => !present.has(id));
  if (removed.length > 0) {
    log.debug('units', '[FIX] removed instructions require a fresh task reading', { task, removed });
    return units.map(unit => unit.id);
  }
  const factHash = new Map(facts.map(fact => [fact.id, fact.hash]));
  return units.filter(unit => before[unit.id] !== unit.hash
    || unit.facts.some(id => baseline.facts[id] !== factHash.get(id))).map(unit => unit.id);
}

/** Seam names from the Seams table, each with the таск ids its producer and consumer cells name. */
export function parseSeams(interfaces: string): Array<{ seam: string; tasks: string[] }> {
  const lines = interfaces.split('\n');
  const at = lines.findIndex(line => normalise(line) === SEAMS_HEADER);
  if (at === -1) return [];
  const seams: Array<{ seam: string; tasks: string[] }> = [];
  for (const line of lines.slice(at + 2)) {
    if (!line.trim().startsWith('|')) break;
    const cells = line.split('|').slice(1, -1).map(cell => cell.trim());
    if (cells.length < 3) continue;
    seams.push({ seam: seamName(cells[0]!), tasks: taskIds(`${cells[1]} ${cells[2]}`) });
  }
  return seams;
}

const seamName = (cell: string): string => normalise(cell.replace(/`/g, ''));

/** Two-digit таск ids a cell names, a forward range `02–13` expanded. */
function taskIds(cell: string): string[] {
  const ids = new Set<string>();
  for (const range of cell.matchAll(/\b(\d\d)\s*[–-]\s*(\d\d)\b/g)) {
    for (let n = Number(range[1]); n <= Number(range[2]); n += 1) ids.add(String(n).padStart(2, '0'));
  }
  for (const single of cell.matchAll(/\b(\d\d)\b/g)) ids.add(single[1]!);
  return [...ids].sort();
}

/** Which requested ids a reader's return judged, skipped, invented or judged twice. */
export function checkCoverage(requested: readonly string[], returnText: string): Coverage {
  const key = (id: string): string => id.startsWith('seam ') ? `seam ${seamName(id.slice(5))}` : id;
  const counts = new Map<string, number>();
  let findings = 0;
  const wanted = new Set(requested.map(key));
  for (const line of returnText.split('\n')) {
    const verdict = line.match(VERDICT_LINE);
    if (!verdict) continue;
    const id = key(verdict[1]!);
    counts.set(id, (counts.get(id) ?? 0) + 1);
    if (verdict[2] === 'finding' && wanted.has(id)) findings += 1;
  }
  return {
    missing: [...wanted].filter(id => !counts.has(id)),
    unknown: [...counts.keys()].filter(id => !wanted.has(id)),
    duplicate: [...counts].filter(([, n]) => n > 1).map(([id]) => id),
    findings,
  };
}

// --- the round trend ----------------------------------------------------------

export interface RoundReturn { name: string; text: string }
export interface RoundCount { round: number; findings: number | 'unknown'; files: number; cause?: string }
export type TrendVerdict = 'none' | 'too-early' | 'converging' | 'stalled' | 'clean' | 'unknown';
export interface Trend {
  verdict: TrendVerdict;
  rounds: RoundCount[];
  round?: number;
  findings?: number | 'unknown';
  compared?: { round: number; findings: number };
  trendFrom?: number;
  budgetReached: boolean;
  cause?: string;
}

/**
 * One round's open findings: unit verdicts that read `finding` in the task
 * readers' returns, plus the distinct `CD-N` ids of each consistency return.
 * Re-sends (`-2`, `-3`) are summed with the first return, as coverage reads them.
 * `CD-N` ids are distinct within one return only: a re-send goes to a fresh
 * reader, which numbers its own defects from `CD-1` again — in one recorded
 * round, `CD-1` of `-consistency.md` and `CD-1` of `-consistency-2.md` were
 * two different defects.
 *
 * Blind spot: the count cannot tell whether every requested unit was judged —
 * that is `--plan-coverage`'s question, asked before a round is recorded. It
 * reports `unknown` only for what it can see: a return with no verdict line,
 * or task returns with no consistency return beside them, since a round that
 * sends any task reader always sends the consistency reader too.
 */
export function countRound(round: number, returns: readonly RoundReturn[]): RoundCount {
  let findings = 0;
  let consistency = 0;
  let readers = 0;
  for (const { name, text } of returns) {
    const isConsistency = name.match(RETURN_FILE)?.[2] === 'consistency';
    const verdicts = text.split('\n').map(line => line.match(VERDICT_LINE)).filter(match => match !== null);
    if (verdicts.length === 0) {
      return { round, findings: 'unknown', files: returns.length, cause: `${name} carries no verdict line` };
    }
    if (isConsistency) {
      consistency += 1;
      findings += new Set([...text.matchAll(DEFECT_ID)].map(match => match[1]!)).size;
      continue;
    }
    readers += 1;
    findings += verdicts.filter(match => match[2] === 'finding' && match[1]!.startsWith('U')).length;
  }
  if (readers > 0 && consistency === 0) {
    return { round, findings: 'unknown', files: returns.length, cause: 'task returns without a consistency return' };
  }
  return { round, findings, files: returns.length };
}

/** Every recorded round's count, in round order, from the file names and texts of `plan-reads/`. */
export function countRounds(files: readonly RoundReturn[]): RoundCount[] {
  const byRound = new Map<number, RoundReturn[]>();
  for (const file of files) {
    const match = file.name.match(RETURN_FILE);
    if (!match) continue;
    const round = Number(match[1]);
    if (!byRound.has(round)) byRound.set(round, []);
    byRound.get(round)!.push(file);
  }
  return [...byRound].sort(([a], [b]) => a - b).map(([round, returns]) =>
    countRound(round, returns.sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true }))));
}

/**
 * Whether the last recorded round still converges. From round
 * `STALL_FROM_ROUND`, its findings are compared with those of the round
 * `STALL_WINDOW` recorded rounds earlier — the nearest earlier counted round
 * when that one is `unknown`. More than `STALL_RATIO` of them is a stall. A
 * compared round before `trendFrom` (the round the user said "continue" at)
 * is too early: the user has just bought four more rounds.
 */
export function roundTrend(rounds: readonly RoundCount[], trendFrom?: number): Trend {
  const base = { rounds: [...rounds], ...(trendFrom === undefined ? {} : { trendFrom }) };
  const last = rounds.at(-1);
  if (!last) return { ...base, verdict: 'none', budgetReached: false };
  const head = { ...base, round: last.round, findings: last.findings };
  if (last.findings === 'unknown') return { ...head, verdict: 'unknown', budgetReached: false, ...(last.cause ? { cause: last.cause } : {}) };
  if (last.findings === 0) return { ...head, verdict: 'clean', budgetReached: false };
  const budgetReached = last.round % ROUND_BUDGET === 0;
  let at = rounds.length - 1 - STALL_WINDOW;
  while (at >= 0 && rounds[at]!.findings === 'unknown') at -= 1;
  const earlier = at >= 0 ? rounds[at]! : undefined;
  if (last.round < STALL_FROM_ROUND || !earlier || (trendFrom !== undefined && earlier.round < trendFrom)) {
    return { ...head, verdict: 'too-early', budgetReached };
  }
  const compared = { round: earlier.round, findings: earlier.findings as number };
  const stalled = last.findings > compared.findings * STALL_RATIO;
  return { ...head, compared, verdict: stalled ? 'stalled' : 'converging', budgetReached };
}

class UnreadableReturnsError extends Error {
  readonly target: string;
  readonly reason: string;
  constructor(target: string, reason: string) {
    super(`plan-reads/ could not be read (${reason})`);
    this.name = 'UnreadableReturnsError';
    this.target = target;
    this.reason = reason;
  }
}

/**
 * The round the user last answered "continue" at, or undefined. An absent file
 * is the ordinary case and says nothing; a file that cannot be read, is not
 * JSON, or holds no positive integer is ignored with a WARN, so the stall
 * check runs from the start rather than trusting a corrupt restart point.
 */
async function readTrendFrom(file: string): Promise<number | undefined> {
  let raw: string;
  try { raw = await readFile(file, 'utf8'); }
  catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
      log.warn('trend', 'trend.json could not be read; ignored', { path: file, reason: (error as Error).message });
    }
    return undefined;
  }
  let saved: unknown;
  try { saved = JSON.parse(raw); }
  catch (error) {
    log.warn('trend', 'trend.json is not JSON; ignored', { path: file, reason: (error as Error).message });
    return undefined;
  }
  const value = typeof saved === 'object' && saved !== null ? (saved as { trendFrom?: unknown }).trendFrom : undefined;
  if (Number.isInteger(value) && (value as number) > 0) return value as number;
  log.warn('trend', 'trend.json carries no positive integer trendFrom; ignored', { path: file });
  return undefined;
}

async function collectTrend(planDir: string): Promise<Trend> {
  const readsDir = path.join(planDir, 'plan-reads');
  let names: string[];
  try { names = await readdir(readsDir); }
  catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      log.debug('trend', 'no plan-reads/ yet; no round recorded', { path: readsDir });
      names = [];
    } else {
      throw new UnreadableReturnsError(readsDir, (error as Error).message);
    }
  }
  const files: RoundReturn[] = [];
  for (const name of names) {
    if (!RETURN_FILE.test(name)) {
      if (name !== TREND_FILE) log.debug('trend', 'not a reader return; ignored', { name });
      continue;
    }
    try { files.push({ name, text: await readFile(path.join(readsDir, name), 'utf8') }); }
    catch (error) { throw new UnreadableReturnsError(path.join(readsDir, name), (error as Error).message); }
  }
  const trendFrom = await readTrendFrom(path.join(readsDir, TREND_FILE));
  const rounds = countRounds(files);
  for (const round of rounds) log.debug('trend', 'round counted', { ...round });
  return roundTrend(rounds, trendFrom);
}

/** One INFO line per call and, on a stall, the one WARN the orchestrator acts on. */
function announceTrend(trend: Trend): Trend {
  const trendFrom = trend.trendFrom;
  log.info('trend', 'round trend', { round: trend.round, findings: trend.findings, verdict: trend.verdict,
    compared: trend.compared, trendFrom, budgetReached: trend.budgetReached, cause: trend.cause });
  if (trend.verdict === 'stalled') {
    log.warn('stall', 'G3 stopped converging: stop on the question — continue, build with G3 failed, or stop',
      { gate: 'G3', round: trend.round, findings: trend.findings, compared: trend.compared, budgetReached: trend.budgetReached });
  }
  return trend;
}

// --- the command layer --------------------------------------------------------

interface Plan {
  planDir: string;
  tasks: Map<string, { file: string; text: string }>;
  facts: Fact[];
  factViolations: Violation[];
  interfaces: string;
  baseline: Baseline | undefined;
}

type Outcome = { result: Record<string, unknown>; code: number };

async function loadPlan(runDir: string): Promise<Plan | Outcome> {
  let dir: unknown;
  try {
    dir = (JSON.parse(extractStateLiteral(await readFile(path.join(runDir, 'state.js'), 'utf8'))) as Record<string, unknown>)['dir'];
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    log.error('plan', 'state could not be read; nothing listed', { runDir, reason });
    return { result: { error: `no readable state.js beside this script — publish the state first (${reason})` }, code: 2 };
  }
  if (typeof dir !== 'string' || dir === '') {
    log.error('plan', 'state names no run directory', { runDir });
    return { result: { error: 'state.js carries no dir — this command needs a contract-7 or later run' }, code: 2 };
  }
  const planDir = path.join(runDir, dir);
  const tasksDir = path.join(planDir, 'tasks');
  let names: string[];
  try { names = (await readdir(tasksDir)).filter(name => TASK_FILE.test(name)).sort(); }
  catch (error) {
    log.error('plan', 'tasks directory could not be read', { path: tasksDir, reason: (error as Error).message });
    return { result: { error: `no tasks/ in ${dir} — write the task files first` }, code: 2 };
  }
  const tasks = new Map<string, { file: string; text: string }>();
  for (const name of names) {
    const file = path.join(tasksDir, name);
    tasks.set(name.slice(0, 2), { file, text: await readFile(file, 'utf8') });
  }
  const shared = await readFile(path.join(planDir, 'shared.md'), 'utf8').catch(() => '');
  const { facts, violations: factViolations } = parseSharedFacts(shared);
  const interfaces = await readFile(path.join(planDir, 'interfaces.md'), 'utf8').catch(() => '');
  let baseline: Baseline | undefined;
  try { baseline = JSON.parse(await readFile(path.join(tasksDir, BASELINE_FILE), 'utf8')) as Baseline; }
  catch { baseline = undefined; }
  return { planDir, tasks, facts, factViolations, interfaces, baseline };
}

function listTasks(plan: Plan): { tasks: Array<Record<string, unknown>>; violations: Violation[]; changed: number } {
  const interfacesHash = digest(plan.interfaces);
  const violations: Violation[] = [...plan.factViolations];
  const tasks: Array<Record<string, unknown>> = [];
  let changed = 0;
  for (const [task, { text }] of plan.tasks) {
    const parsed = parseTaskUnits(text);
    violations.push(...parsed.violations.map(violation => ({ ...violation, task })));
    const cited = [...new Set(parsed.units.flatMap(unit => unit.facts))];
    const rendered = renderFactsSection(cited, plan.facts);
    for (const id of rendered.unknown) violations.push({ kind: 'unknown-fact', task, id, detail: `${id} is cited and shared.md does not define it` });
    if (rendered.unknown.length === 0 && currentFactsSection(text) !== rendered.section) {
      violations.push({ kind: 'stale-facts', task, detail: 'the facts section differs from shared.md — run --plan-render' });
    }
    // Measured as rendered: a stale section is about to be replaced, and the reader gets the replacement.
    const oversized = oversizedViolation(task, rendered.unknown.length === 0 ? withFactsSection(text, rendered.section) : text, cited, plan.facts);
    if (oversized) {
      violations.push(oversized);
      log.debug('units', 'largest cited facts of an oversized task file', { task, largestFacts: oversized.largestFacts });
    }
    const fresh = new Set(changedUnits(task, parsed, plan.facts, interfacesHash, plan.baseline));
    changed += fresh.size;
    tasks.push({ id: task, frame: parsed.frame, units: parsed.units.map(unit => ({ ...unit, changed: fresh.has(unit.id) })) });
    log.debug('units', 'task parsed', { task, units: parsed.units.length, facts: cited.length, changed: fresh.size });
  }
  for (const violation of violations) {
    log.warn('units', violation.detail, { task: violation.task, kind: violation.kind, id: violation.id,
      ...(violation.bytes === undefined ? {} : { bytes: violation.bytes, ceiling: violation.ceiling }) });
  }
  return { tasks, violations, changed };
}

async function replaceFile(target: string, body: string): Promise<void> {
  const temporary = path.join(path.dirname(target), `.${path.basename(target)}.${process.pid}.tmp`);
  try {
    await writeFile(temporary, body, 'utf8');
    await rename(temporary, target);
  } catch (error) {
    await unlink(temporary).catch(() => undefined);
    log.error('write', 'file could not be replaced', { path: target, reason: (error as Error).message });
    throw error;
  }
}

/**
 * `--plan-units [--record]`, `--plan-render`, `--plan-bare`, `--plan-trend [--continue]` and `--plan-coverage <NN|consistency> <return-file>... [--all]`:
 * one JSON result each. See the contract named at the top of this file for
 * every exit code.
 */
export async function planUnitsCommand(args: string[], runDir: string): Promise<Outcome> {
  const loaded = await loadPlan(runDir);
  if ('code' in loaded) return loaded;
  const plan = loaded;

  if (args[0] === '--plan-trend') return trendCommand(args, plan.planDir);

  // Validate the entire input before any command can rewrite a task or baseline,
  // or claim coverage over instructions hidden by a broken generated section.
  const malformed = plan.factViolations.filter(item => item.kind === 'malformed-facts');
  for (const [task, { text }] of plan.tasks) {
    try { factsSpan(text); }
    catch (error) {
      if (!(error instanceof MalformedFactsError)) throw error;
      malformed.push({ kind: 'malformed-facts', task, detail: error.message });
    }
  }
  if (malformed.length) {
    for (const item of malformed) log.warn('facts', '[FIX] malformed facts section refused', { task: item.task, id: item.id, detail: item.detail });
    return { result: { result: 'refused', violations: malformed }, code: 1 };
  }
  log.debug('facts', '[FIX] facts delimiters checked before plan command', { action: args[0], tasks: plan.tasks.size });

  if (args[0] === '--plan-bare') return bareCommand(plan);

  if (args[0] === '--plan-render') {
    const updates: Array<{ task: string; file: string; body: string }> = [];
    const unknown: Violation[] = [];
    for (const [task, { file, text }] of plan.tasks) {
      const cited = [...new Set(parseTaskUnits(text).units.flatMap(unit => unit.facts))];
      const rendered = renderFactsSection(cited, plan.facts);
      for (const id of rendered.unknown) unknown.push({ kind: 'unknown-fact', task, id, detail: `${id} is cited and shared.md does not define it` });
      const body = withFactsSection(text, rendered.section);
      if (body !== text) updates.push({ task, file, body });
    }
    if (unknown.length > 0 || plan.factViolations.length > 0) {
      const violations = [...plan.factViolations, ...unknown];
      for (const violation of violations) log.warn('render', violation.detail, { task: violation.task, kind: violation.kind, id: violation.id });
      log.info('render', 'nothing rendered', { violations: violations.length });
      return { result: { result: 'refused', violations }, code: 1 };
    }
    for (const update of updates) await replaceFile(update.file, update.body);
    log.info('render', 'facts sections rendered', { tasks: plan.tasks.size, changed: updates.length, facts: plan.facts.length });
    return { result: { result: 'rendered', changed: updates.map(update => update.task) }, code: 0 };
  }

  if (args[0] === '--plan-coverage') {
    const scope = args[1];
    // `--all` asks about everything, baseline or not: repair re-reads a built plan whose units did not move.
    const everything = args.includes('--all');
    // Every return of one reader slot in one round: the first, then each one sent back for the units it skipped.
    const returnFiles = args.slice(2).filter(arg => arg !== '--all');
    if (!scope || returnFiles.length === 0 || (scope !== 'consistency' && !plan.tasks.has(scope))) {
      log.error('coverage', 'bad arguments', { scope, returnFiles });
      return { result: { error: 'usage: --plan-coverage <NN|consistency> <return-file>... [--all], NN a task file of this run' }, code: 2 };
    }
    const returns: string[] = [];
    for (const returnFile of returnFiles) {
      try { returns.push(await readFile(path.resolve(returnFile), 'utf8')); }
      catch (error) {
        log.error('coverage', 'return file could not be read', { path: returnFile, reason: (error as Error).message });
        return { result: { error: `cannot read ${returnFile}` }, code: 2 };
      }
    }
    const returnText = returns.join('\n');
    const listed = listTasks(plan);
    const changedOf = (task: Record<string, unknown>): string[] =>
      (task['units'] as Array<{ id: string; changed: boolean }>).filter(unit => everything || unit.changed).map(unit => unit.id);
    let requested: string[];
    if (scope === 'consistency') {
      const touched = listed.tasks.filter(task => changedOf(task).length > 0).map(task => String(task['id']));
      const seams = parseSeams(plan.interfaces).filter(seam => everything || seam.tasks.some(id => touched.includes(id)));
      requested = [...touched.map(id => `T${id}`), ...seams.map(seam => `seam ${seam.seam}`)];
    } else {
      requested = changedOf(listed.tasks.find(task => task['id'] === scope)!);
    }
    const coverage = checkCoverage(requested, returnText);
    const covered = coverage.missing.length === 0 && coverage.unknown.length === 0 && coverage.duplicate.length === 0;
    log.info('coverage', covered ? 'return covered' : 'return incomplete', { scope, all: everything, returns: returnFiles.length, requested: requested.length, ...coverage });
    return { result: { result: covered ? 'covered' : 'incomplete', requested, ...coverage }, code: covered ? 0 : 1 };
  }

  const listed = listTasks(plan);
  const restated = restatedPassages(new Map([...plan.tasks].map(([id, { text }]) => [id, text])));
  for (const passage of restated) log.warn('units', 'a passage is restated in several task files; it belongs in shared.md', { tasks: passage.tasks });
  if (args.includes('--record')) {
    const baseline: Baseline = {
      interfaces: digest(plan.interfaces),
      facts: Object.fromEntries(plan.facts.map(fact => [fact.id, fact.hash])),
      tasks: Object.fromEntries(listed.tasks.map(task => [String(task['id']),
        Object.fromEntries((task['units'] as Unit[]).map(unit => [unit.id, unit.hash]))])),
      frames: Object.fromEntries(listed.tasks.map(task => [String(task['id']), String(task['frame'])])),
    };
    await replaceFile(path.join(plan.planDir, 'tasks', BASELINE_FILE), `${JSON.stringify(baseline, null, 1)}\n`);
    log.info('record', 'baseline recorded', { tasks: listed.tasks.length });
  }
  // The round is recorded once its returns are covered, so this is the moment
  // the orchestrator learns whether the gate still converges.
  let trend: Trend | undefined;
  if (args.includes('--record')) {
    try { trend = announceTrend(await collectTrend(plan.planDir)); }
    catch (error) {
      if (!(error instanceof UnreadableReturnsError)) throw error;
      log.error('trend', 'plan-reads/ unreadable; the baseline is recorded and the trend is not', { path: error.target, reason: error.reason });
      return { result: { error: error.message, recorded: true }, code: 2 };
    }
  }
  log.info('units', 'plan listed', { tasks: listed.tasks.length, changed: listed.changed, violations: listed.violations.length, restated: restated.length });
  const clean = listed.violations.length === 0 && restated.length === 0;
  return {
    result: { result: 'listed', tasks: listed.tasks, facts: plan.facts.map(({ id, title, hash }) => ({ id, title, hash })),
      changed: listed.changed, violations: listed.violations, restated, ...(trend ? { recorded: true, trend } : {}) },
    code: clean ? 0 : 1,
  };
}

/** `--plan-bare`: each task file without its facts section, under `plan-reads/bare/`, stale copies removed. */
async function bareCommand(plan: Plan): Promise<Outcome> {
  const bareDir = path.join(plan.planDir, 'plan-reads', BARE_DIR);
  await mkdir(bareDir, { recursive: true });
  const written: string[] = [];
  let bytesBefore = 0;
  let bytesAfter = 0;
  for (const [task, { file, text }] of plan.tasks) {
    const bare = withoutFacts(text);
    const name = path.basename(file);
    await replaceFile(path.join(bareDir, name), bare);
    bytesBefore += Buffer.byteLength(text, 'utf8');
    bytesAfter += Buffer.byteLength(bare, 'utf8');
    written.push(name);
    log.debug('bare', 'task file stripped of its facts', { task, before: Buffer.byteLength(text, 'utf8'), after: Buffer.byteLength(bare, 'utf8') });
  }
  const removed: string[] = [];
  for (const name of await readdir(bareDir)) {
    if (written.includes(name) || !TASK_FILE.test(name)) continue;
    await unlink(path.join(bareDir, name));
    removed.push(name);
  }
  log.info('bare', 'bare task files written', { tasks: written.length, removed: removed.length, bytesBefore, bytesAfter });
  return { result: { result: 'bare', dir: path.relative(plan.planDir, bareDir), written, removed, bytesBefore, bytesAfter }, code: 0 };
}

/** `--plan-trend [--continue]`: the round trend; `--continue` restarts the window at the last round. */
async function trendCommand(args: string[], planDir: string): Promise<Outcome> {
  let trend: Trend;
  try { trend = await collectTrend(planDir); }
  catch (error) {
    if (!(error instanceof UnreadableReturnsError)) throw error;
    log.error('trend', 'plan-reads/ unreadable; no trend', { path: error.target, reason: error.reason });
    return { result: { error: error.message }, code: 2 };
  }
  if (!args.includes('--continue')) return { result: { result: 'trend', ...announceTrend(trend) }, code: 0 };
  if (trend.round === undefined) {
    log.error('trend', 'nothing to continue from: no round is recorded', { planDir });
    return { result: { error: 'no round is recorded in plan-reads/ — run a G3 round before --continue' }, code: 2 };
  }
  await replaceFile(path.join(planDir, 'plan-reads', TREND_FILE), `${JSON.stringify({ trendFrom: trend.round })}\n`);
  log.info('trend', 'the user chose to continue; the stall check restarts here', { trendFrom: trend.round, next: trend.round + STALL_WINDOW });
  return { result: { result: 'continued', ...announceTrend(roundTrend(trend.rounds, trend.round)) }, code: 0 };
}
