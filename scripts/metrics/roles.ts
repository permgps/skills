// Which role a subagent context played in a прогон, read from the label its
// dispatch carried.
//
// `SKILL.md` asks every dispatch whose host call takes a `description` to open
// it with `maestro:<brief>` — the brief's file name without `.md`, `probe` for
// the preflight probe — and then the таск's id when the dispatch serves one.
// This module turns that label into a role and the таск it served, and nothing
// more. A label it cannot read is reported as unattributed with the reason,
// never matched by resemblance: a cost measurement that guesses which context
// was a reviewer would put the guess in the very figure the next sizing
// decision rests on.
//
// The first recorded прогоны wrote the label their own way: `executor task 05`,
// `executor repair DF-12`, `review task 05`. Those forms are read too, because
// each is exact: an id counts only when the state holds that таск or that
// defect, and a role key outside the shipped briefs only through
// `LABEL_ALIASES`, whose uses the measurement counts and prints.
//
// The role map is enumerated against what ships: `roles.test.ts` holds its keys
// to `skills/maestro/prompts/*.md` and to the brief column of
// `docs/spec/dials.md` › *Who Runs On Which Tier*, so a new brief without a
// role fails `npm run check` instead of landing in `unattributed` unnoticed.

import { createLogger } from '../shared/log.ts';

const log = createLogger('metrics');

/** What every Maestro dispatch description opens with. */
export const DISPATCH_PREFIX = 'maestro:';

/** The one dispatch with no brief: preflight's model probe. */
export const PROBE_KEY = 'probe';

/**
 * Labels with no brief file: a subagent the orchestrator hands the writing of
 * the spec or the plan to, one per gate round. Before they had a role, one plan
 * writer kept through twenty-four rounds — 729 calls, a 964 thousand token
 * context, a fifth of the run — was reported as unattributed.
 */
export const WRITER_KEYS = ['spec-producer', 'plan-producer'] as const;

/** The roles a measurement reports, in the order it prints them. */
export const ROLES = [
  'orchestrator', 'producer', 'executor', 'reviewer', 'standards reader', 'gate readers', 'repair', 'acceptance', 'other',
] as const;
export type Role = typeof ROLES[number];

/** A role a dispatch can carry; the orchestrator is the main session and is never dispatched. */
export type DispatchedRole = Exclude<Role, 'orchestrator'>;

/** Brief stem → role. `executor` is refined by `roleOf`; every other key is final. */
export const ROLE_OF_KEY: Readonly<Record<string, DispatchedRole>> = {
  'executor': 'executor',
  'reviewer': 'reviewer',
  'standards-reader': 'standards reader',
  'manifest-reader': 'gate readers',
  'independent-reader': 'gate readers',
  'reference-reader': 'gate readers',
  'spec-architecture-reader': 'gate readers',
  'task-reader': 'gate readers',
  'plan-consistency-reader': 'gate readers',
  'repair-diagnostician': 'repair',
  'strategy-reviewer': 'repair',
  'acceptance-reader': 'acceptance',
  'existing-code-reader': 'other',
  'commit-reader': 'other',
  'technical-researcher': 'other',
  'openspec-writer': 'other',
  [PROBE_KEY]: 'other',
  'spec-producer': 'producer',
  'plan-producer': 'producer',
};

/**
 * Role keys recorded прогоны wrote in place of a brief's name, each as the
 * exact opening words it was seen in. A list and not a rule: `repair` alone
 * says neither who repaired nor who diagnosed, so it stays unknown.
 */
export const LABEL_ALIASES: Readonly<Record<string, string>> = {
  'review': 'reviewer',
  're-review': 'reviewer',
  'repair executor': 'executor',
  'repair diagnostician': 'repair-diagnostician',
  'strategy review': 'strategy-reviewer',
};

export type UnattributedReason = 'no prefix' | 'unknown role key' | 'no description' | 'inline sidechain';

export interface AttributedLabel {
  roleKey: string;
  /** The `LABEL_ALIASES` entry the key was read through; absent for a brief's own name. */
  alias?: string;
  /** The label says in words that this dispatch repairs. */
  repair: boolean;
  /** The plain words between the role's name and the first id; an alias of two words is all name. */
  words: string[];
  /** The first id and those listed right after it; candidates, for `taskOf` to check. */
  ids: string[];
}

export type DispatchLabel =
  | AttributedLabel
  | { unattributed: UnattributedReason; roleKey?: string };

/** What a state offers to check an id against. */
export interface TaskIndex {
  tasks: ReadonlySet<string>;
  /** Defect id → the таск it was recorded against. */
  defects: ReadonlyMap<string, string>;
}

// Every pattern is anchored and has no nested quantifier, and what follows the
// key is read from a bounded slice, so a long description costs one linear
// scan; `roles.test.ts` times it on 200 KB. An id stops at the first character
// an id never holds, so `maestro:executor 03: build` names `03`, not `03:`.
const KEY_PATTERN = /^maestro:([a-z0-9-]+)/;
const WORD_PATTERN = /^\s+([a-z][a-z-]*)(?=\s|$)/;
const ID_PATTERN = /^\s+([A-Za-z0-9][A-Za-z0-9_-]*)/;
const LISTED_ID_PATTERN = /^(?:\s*[,/+&]\s*|\s+and\s+)([A-Za-z0-9][A-Za-z0-9_-]*)/;
const SUBJECT_LENGTH = 200;
const MAX_WORDS = 3;

/**
 * The words after which a bare number is a таск's. After any other it may count
 * something else — `wave 02`, `retry 02` — and a таск 02 usually exists.
 */
const TASK_WORDS: ReadonlySet<string> = new Set(['task', 'repair', 're-review']);

const hasDigit = (value: string): boolean => /\d/.test(value);

function subjectOf(rest: string): { words: string[]; ids: string[] } {
  let left = rest.slice(0, SUBJECT_LENGTH);
  const words: string[] = [];
  for (let word = WORD_PATTERN.exec(left); word !== null && words.length < MAX_WORDS; word = WORD_PATTERN.exec(left)) {
    words.push(word[1]!);
    left = left.slice(word[0].length);
  }
  const ids: string[] = [];
  for (let id = ID_PATTERN.exec(left); id !== null && hasDigit(id[1]!); id = LISTED_ID_PATTERN.exec(left)) {
    ids.push(id[1]!);
    left = left.slice(id[0].length);
  }
  return { words, ids };
}

/**
 * The role key a description carries and the ids it names, or why it carries
 * none. Whether an id is a таск is the state's to say: `taskOf` asks it.
 */
export function parseDispatchLabel(description: string | undefined): DispatchLabel {
  if (description === undefined) {
    log.debug('roles', 'dispatch label absent', { reason: 'no description' });
    return { unattributed: 'no description' };
  }
  const match = KEY_PATTERN.exec(description);
  if (match === null) {
    log.debug('roles', 'dispatch label unreadable', { reason: 'no prefix' });
    return { unattributed: 'no prefix' };
  }
  const written = match[1] ?? '';
  const { words, ids } = subjectOf(description.slice(match[0].length));
  if (Object.hasOwn(ROLE_OF_KEY, written)) {
    const label = { roleKey: written, repair: words.includes('repair'), words, ids };
    log.debug('roles', 'dispatch label parsed', { ...label });
    return label;
  }
  const alias = [`${written} ${words[0] ?? ''}`, written].find(form => Object.hasOwn(LABEL_ALIASES, form));
  if (alias === undefined) {
    log.debug('roles', 'dispatch label names no known brief', { roleKey: written, reason: 'unknown role key' });
    return { unattributed: 'unknown role key', roleKey: written };
  }
  // The second word of `repair executor` names the role. Left among the words, it
  // would stand before a bare id as `wave` does in `wave 02`, and the таск be lost.
  const after = alias === written ? words : words.slice(1);
  const label = { roleKey: LABEL_ALIASES[alias]!, alias, repair: written === 'repair' || words.includes('repair'), words: after, ids };
  log.debug('roles', '[FIX] dispatch label read through an alias', { written, ...label });
  return label;
}

/**
 * The таск a label served, or `null` when it names none the state holds, or
 * more than one. An id listed after the first counts only when the state knows
 * it, so `03, 2 files left` is таск 03 and `03, 05` is nobody's.
 */
export function taskOf(label: AttributedLabel, index: TaskIndex): string | null {
  const { words, ids } = label;
  const unmatched = (reason: string): null => {
    log.debug('roles', 'dispatch label matched to no таск', { roleKey: label.roleKey, words, ids, reason });
    return null;
  };
  const resolve = (id: string): string | undefined => {
    if (index.tasks.has(id)) return id;
    const parent = index.defects.get(id);
    return parent !== undefined && index.tasks.has(parent) ? parent : undefined;
  };

  // A таск id need not hold a digit, so the word right after the key may be one.
  if (words[0] !== undefined && index.tasks.has(words[0])) return words[0];
  const first = ids[0];
  if (first === undefined) return unmatched('names no id');
  const task = resolve(first);
  if (task === undefined) return unmatched('the state holds no таск or defect of that id');
  const lead = words.at(-1);
  if (index.tasks.has(first) && lead !== undefined && !TASK_WORDS.has(lead)) return unmatched('the number may count something else');
  if (ids.slice(1).some(id => (resolve(id) ?? task) !== task)) return unmatched('names several таски');
  log.debug('roles', 'dispatch label matched to a таск', { roleKey: label.roleKey, id: first, taskId: task });
  return task;
}

/**
 * The role of a context whose label parsed.
 *
 * The state records no repair stage to time a dispatch against — repair runs
 * inside review and acceptance — so an executor context that is not the first
 * for its таск counts as repair, and so does one whose label says `repair`.
 * `dials.md` already calls a retry after a failed
 * build attempt a repair, so the two agree. The blind spot: a context handoff
 * continues the same build in a new context, and is counted as repair too.
 */
export function roleOf(roleKey: string, earlierExecutorsOfTask: number, saysRepair = false): DispatchedRole {
  const role = ROLE_OF_KEY[roleKey] ?? 'other';
  if (role === 'executor' && (saysRepair || earlierExecutorsOfTask > 0)) return 'repair';
  return role;
}
