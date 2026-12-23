#!/usr/bin/env node
// Measures a finished прогон.
//
// Every figure comes from `state.js` and nothing else — the dashboard's rule,
// applied here for the dashboard's reason. A measurement that reached into
// `manifest.md` or a task file would become a second source of truth about a
// прогон, and the second one is silently wrong. The one line that looks past the
// state says how many files the прогон's checks cite have changed since
// (`evidence-drift.ts`), and no figure depends on it.
//
// What the state does not record is reported as not recorded. Nothing here is
// inferred from a neighbouring field: a stage with no `startedAt` has no
// duration, and printing a plausible one would make the whole table unusable as
// evidence.
//
// The retrospective section is for whoever maintains Maestro, not for the user:
// it groups what the прогон recorded about itself (see `signals.ts`), and it is
// read from the same state and nothing else.

import { pathToFileURL } from 'node:url';

import { createLogger } from '../shared/log.ts';
import { runDirName } from '../state/paths.ts';
import {
  GATE_IDS,
  MODEL_TIERS,
  REQUIREMENT_STATUSES,
  STAGE_IDS,
  TASK_STATUSES,
  type GateId,
  type ModelPair,
  type ModelTier,
  type RequirementStatus,
  type RunState,
  type StageId,
  type TaskStatus,
} from '../state/contract.ts';
import { readRecordedState } from '../state/read.ts';
import type { ScopeProgress } from '../state/verification.ts';
import { projectState } from '../state/projection.ts';
import { describeDrift, evidenceDrift, type EvidenceDrift } from './evidence-drift.ts';
import { retrospect, type SignalGroup } from './signals.ts';
import { shareOf, type StageShareOf } from './shares.ts';

const log = createLogger('metrics');

/** Milliseconds between two ISO 8601 stamps, or `null` when either is missing. */
export function span(from: string | undefined, to: string | undefined): number | null {
  if (from === undefined || to === undefined) return null;
  const start = Date.parse(from);
  const end = Date.parse(to);
  if (Number.isNaN(start) || Number.isNaN(end)) return null;
  return end - start;
}

/** `1h 04m 09s`, or `—` for a duration the state does not carry. */
export function formatSpan(ms: number | null): string {
  if (ms === null) return '—';
  if (ms < 0) return '—';
  const seconds = Math.round(ms / 1000);
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  const pad = (n: number): string => String(n).padStart(2, '0');
  return h > 0 ? `${h}h ${pad(m)}m ${pad(s)}s` : `${m}m ${pad(s)}s`;
}

export interface StageMeasure {
  id: StageId;
  status: string;
  ms: number | null;
}

/**
 * A count per tier, or `not recorded` for a прогон begun before contract 8 —
 * never zero, because a contract-7 прогон did build its таски, on one model.
 */
export type ByModel = Record<ModelTier, number> | 'not recorded';

export interface Measurement {
  runId: string;
  slug: string;
  /** The run directory under `.maestro/` — `dir` from contract 7, the slug before. */
  dir: string;
  mode: string;
  depth: string;
  dialChanges: number;
  /** `null` while the прогон has not finished. */
  totalMs: number | null;
  finished: boolean;
  interruptedAt: string | null;
  stages: StageMeasure[];
  /**
   * Review and acceptance as shares of development, the figures
   * `fixtures/recorded-stages.ts` is built from — printed so a finished прогон
   * can be added there from its own measurement.
   */
  shares: StageShareOf;
  taskCount: number;
  tasksByStatus: Record<TaskStatus, number>;
  /**
   * How many таски each tier built, and how often each tier's таски restarted or
   * went to repair. Whether `standard` таски fail review more often is the
   * models dial's own revisit condition, and these three are how it is read.
   */
  tasksByModel: ByModel;
  retriesByModel: ByModel;
  repairsByModel: ByModel;
  /** The model each tier ran on, or `null` below contract 8. */
  models: ModelPair | null;
  /** The most таски whose recorded windows overlapped at one moment. */
  widestWave: number;
  requirementsByStatus: Record<RequirementStatus, number>;
  gates: Array<{ id: GateId; status: string; findings: number }>;
  contractVersion: number;
  lifecycle: 'active' | 'closed' | 'historical';
  outcome: string | null;
  verificationEstablished: boolean;
  /** How far the files the прогон's checks cite have moved since; no figure here depends on it. */
  evidenceDrift: EvidenceDrift;
  scopeProgress: ScopeProgress;
  conformance: { g4: string; passed: number; failed: number; incomplete: number };
  /** The five signal classes, in their fixed order. */
  retrospective: SignalGroup[];
}

const countBy = <T extends string>(values: readonly T[], seen: readonly string[]): Record<T, number> => {
  const counts = {} as Record<T, number>;
  for (const value of values) counts[value] = 0;
  for (const item of seen) {
    if ((values as readonly string[]).includes(item)) counts[item as T] += 1;
  }
  return counts;
};

/**
 * How many таски were running at once, at the busiest moment.
 *
 * Computed from the recorded windows by sweeping their endpoints, so it is what
 * the прогон actually did rather than what the plan's wave width predicted. A
 * таск missing either stamp is skipped: it has no window, and assuming one
 * would inflate the number in exactly the runs where it matters.
 */
export function widestWave(state: RunState): number {
  const events: Array<{ at: number; delta: number }> = [];
  for (const task of state.tasks) {
    const from = task.startedAt === undefined ? NaN : Date.parse(task.startedAt);
    const to = task.finishedAt === undefined ? NaN : Date.parse(task.finishedAt);
    if (Number.isNaN(from) || Number.isNaN(to) || to < from) continue;
    events.push({ at: from, delta: 1 });
    events.push({ at: to, delta: -1 });
  }
  // Closing before opening at the same instant: two таски that touch rather
  // than overlap are not a wave of two.
  events.sort((a, b) => (a.at - b.at) || (a.delta - b.delta));

  let running = 0;
  let widest = 0;
  for (const event of events) {
    running += event.delta;
    if (running > widest) widest = running;
  }
  return widest;
}

/** Sum `pick` over each tier's таски; a contract below 8 recorded no tier. */
function byModel(state: RunState, pick: (task: RunState['tasks'][number]) => number): ByModel {
  if (state.contractVersion < 8) return 'not recorded';
  const counts = Object.fromEntries(MODEL_TIERS.map(tier => [tier, 0])) as Record<ModelTier, number>;
  for (const task of state.tasks) {
    if (task.model !== undefined && MODEL_TIERS.includes(task.model)) counts[task.model] += pick(task);
  }
  return counts;
}

export function measure(state: RunState, drift: EvidenceDrift = 'not recorded'): Measurement {
  const projection = projectState(state);
  const results = Object.values(projection.summary?.requirementResults ?? {});
  const stages: StageMeasure[] = STAGE_IDS.map(id => {
    const entry = state.stages.find(stage => stage.id === id);
    return {
      id,
      status: entry?.status ?? 'absent',
      ms: span(entry?.startedAt, entry?.finishedAt),
    };
  });

  const shares = shareOf(state.stages);
  log.debug('shares', 'review and acceptance measured against development', { runId: state.runId, ...shares });

  // A measurement reports rather than refuses: a state whose directory name
  // cannot be resolved — a newer contract, a hand-edited dir — is named by its
  // slug, and the warning says so instead of the measurement stopping.
  let dir = state.slug;
  try { dir = runDirName(state); }
  catch { log.warn('run-dir', 'run directory unresolved; naming the run by its slug', { runId: state.runId, dir: state.dir }); }
  log.debug('run-dir', 'run directory resolved for the measurement', { runId: state.runId, dir });
  const tasksByModel = byModel(state, () => 1);
  const retriesByModel = byModel(state, task => task.retries ?? 0);
  const repairsByModel = byModel(state, task => task.repairs ?? 0);
  log.debug('models', 'tiers counted', { tasksByModel, retriesByModel, repairsByModel });
  return {
    runId: state.runId,
    slug: state.slug,
    dir,
    mode: state.mode,
    depth: state.depth,
    dialChanges: state.dialChanges.length,
    totalMs: span(state.startedAt, state.finishedAt),
    finished: state.finishedAt !== undefined,
    interruptedAt: state.interruptedAt ?? null,
    stages,
    shares,
    taskCount: state.tasks.length,
    tasksByStatus: countBy(TASK_STATUSES, state.tasks.map(task => task.status)),
    tasksByModel,
    retriesByModel,
    repairsByModel,
    models: state.contractVersion >= 8 ? state.models ?? null : null,
    widestWave: widestWave(state),
    requirementsByStatus: countBy(
      REQUIREMENT_STATUSES,
      state.requirements.map(requirement => requirement.status),
    ),
    gates: GATE_IDS.map(id => {
      const entry = state.gates.find(gate => gate.id === id);
      return { id, status: id === 'G4' ? projection.g4 : entry?.status ?? 'absent',
        findings: entry?.findings.length ?? 0 };
    }),
    contractVersion: state.contractVersion,
    lifecycle: projection.lifecycle,
    outcome: projection.outcome ?? null,
    verificationEstablished: projection.verificationEstablished,
    evidenceDrift: drift,
    scopeProgress: projection.scopeProgress,
    conformance: {
      g4: projection.g4,
      passed: results.filter(result => result === 'passed').length,
      failed: results.filter(result => result === 'failed').length,
      incomplete: results.filter(result => result === 'incomplete').length,
    },
    retrospective: retrospect(state),
  };
}

/** The human form. One column of numbers, no colour, no width guessing. */
export function render(m: Measurement): string {
  const lines: string[] = [];
  const row = (label: string, value: string): void => {
    lines.push(`  ${label.padEnd(22)}${value}`);
  };

  lines.push(`прогон ${m.runId} (${m.dir})`);
  row('mode / depth', `${m.mode} / ${m.depth}`);
  if (m.dialChanges > 0) row('dial changes', String(m.dialChanges));
  row('total', m.finished ? formatSpan(m.totalMs) : 'not finished');
  if (m.interruptedAt !== null) row('interrupted at', m.interruptedAt);

  lines.push('', '  stages');
  for (const stage of m.stages) {
    row(`  ${stage.id}`, `${stage.status.padEnd(8)}${formatSpan(stage.ms)}`);
  }
  const share = (value: number | null): string => value === null ? '—' : value.toFixed(3);
  row('  review ÷ build', share(m.shares.review));
  row('  acceptance ÷ build', share(m.shares.acceptance));

  lines.push('', '  таски');
  row('  count', String(m.taskCount));
  row('  widest wave', m.widestWave === 0 ? '— (no window recorded)' : String(m.widestWave));
  for (const status of TASK_STATUSES) {
    if (m.tasksByStatus[status] > 0) row(`  ${status}`, String(m.tasksByStatus[status]));
  }
  if (m.tasksByModel === 'not recorded' || m.retriesByModel === 'not recorded' || m.repairsByModel === 'not recorded') {
    row('  by model', 'not recorded — a прогон begun before the models dial');
  } else {
    for (const tier of MODEL_TIERS) {
      const name = m.models?.[tier] ?? '—';
      row(`  on ${tier}`, `${m.tasksByModel[tier]} (${name}), ${m.retriesByModel[tier]} retries, ${m.repairsByModel[tier]} repairs`);
    }
  }

  lines.push('', '  требования');
  for (const status of REQUIREMENT_STATUSES) {
    row(`  ${status}`, String(m.requirementsByStatus[status]));
  }

  lines.push('', '  gates');
  for (const gate of m.gates) {
    const findings = gate.findings === 0 ? '' : `  ${gate.findings} finding(s)`;
    row(`  ${gate.id}`, `${gate.status}${findings}`);
  }

  lines.push('', '  conformance');
  row('  lifecycle', m.lifecycle);
  row('  outcome', m.outcome ?? '—');
  row('  verification', m.verificationEstablished ? 'established' : 'not established');
  row('  recorded evidence', describeDrift(m.evidenceDrift));
  row('  G4', m.conformance.g4);
  row('  requirements', `${m.conformance.passed} passed, ${m.conformance.failed} failed, ${m.conformance.incomplete} incomplete`);

  for (const [name, scope] of Object.entries({ original: m.scopeProgress.original, current: m.scopeProgress.current })) {
    row(`  ${name} scope`, scope.status === 'established' ? `${scope.passed}/${scope.total}` : scope.status);
  }
  row('  exclusions', `${m.scopeProgress.deferredIds.length} deferred, ${m.scopeProgress.droppedIds.length} dropped`);
  row('  changes', `${m.scopeProgress.addedIds.length} added, ${m.scopeProgress.changedIds.length} changed, ${m.scopeProgress.exceptionDecisionIds.length} exceptions`);

  // Its own label column: the longest class name does not fit the 22 above.
  lines.push('', '  retrospective');
  for (const group of m.retrospective) {
    const found = group.status === 'recorded'
      ? [String(group.count), ...group.recordIds.length > 0 ? [group.recordIds.join(', ')] : []].join('  ')
      : group.status;
    lines.push(`    ${group.class.replaceAll('-', ' ').padEnd(24)}${group.label.padEnd(12)}${found}`);
    if (group.proposal !== null) lines.push(`    ${''.padEnd(24)}→ ${group.proposal}`);
  }
  return `${lines.join('\n')}\n`;
}

export const targetFromArgv = (argv: readonly string[] = process.argv): string =>
  argv.slice(2).find(arg => !arg.startsWith('--')) ?? '.maestro';

export const wantsJson = (argv: readonly string[] = process.argv): boolean =>
  argv.slice(2).includes('--json');

/**
 * Exit codes: `0` measured, `2` the state could not be read.
 *
 * There is no `1`. The gate scripts use it for "checked, and it failed"; this
 * script checks nothing — a прогон that went badly is measured exactly as
 * successfully as one that went well, and reporting it as a failure would make
 * the measurement an opinion.
 */
export async function main(target: string, json: boolean): Promise<number> {
  log.info('run', 'measuring прогон', { target, json });

  let state: RunState;
  let drift: EvidenceDrift;
  try {
    const recorded = await readRecordedState(target);
    state = recorded.state;
    drift = evidenceDrift(recorded);
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    log.error('run', 'state could not be read', { target, reason });
    process.stdout.write(`measure: ${reason}\n`);
    return 2;
  }

  const measurement = measure(state, drift);
  process.stdout.write(json ? `${JSON.stringify(measurement, null, 2)}\n` : render(measurement));

  log.info('run', 'прогон measured', {
    stages: measurement.stages.length,
    tasks: measurement.taskCount,
    requirements: state.requirements.length,
    gates: measurement.gates.length,
    finished: measurement.finished,
    signalsRecorded: measurement.retrospective.filter(group => group.status === 'recorded').length,
    signalsFound: measurement.retrospective.reduce((total, group) => total + group.count, 0),
  });
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exit(await main(targetFromArgv(), wantsJson()));
}
