// How far a finished прогон's evidence has drifted from the files it cites.
//
// Both metrics commands read a прогон as a record (`readRecordedState`), so a
// project that moved on after its прогон can still be measured. What they may
// not do is stay silent about it: the figures describe the прогон, and nothing
// here says its checks would pass today. One finding per check and per execution
// names the same file many times over, so changed files are counted once each.

import { createLogger } from '../shared/log.ts';
import type { RecordedState } from '../state/read.ts';

const log = createLogger('metrics');

export interface DriftCounts {
  /** Distinct input files that changed, went away or cannot be read. */
  inputs: number;
  /** Findings that name no input: a capture, the manifest, a replay tool. */
  other: number;
}

/** `not recorded` when the state carries no verification record to compare. */
export type EvidenceDrift = DriftCounts | 'not recorded';

const INPUT_FIELD = /\.inputHashes\[(".*")\]$/;

export function evidenceDrift({ state, evidenceViolations }: RecordedState): EvidenceDrift {
  if (state.contractVersion < 4 || state.verification === undefined) {
    log.debug('evidence', 'no verification record to compare', { runId: state.runId, contractVersion: state.contractVersion });
    return 'not recorded';
  }
  const inputs = new Set<string>();
  let other = 0;
  for (const violation of evidenceViolations) {
    const input = INPUT_FIELD.exec(violation.field)?.[1];
    log.debug('evidence', 'evidence no longer matches', { field: violation.field, message: violation.message });
    if (input === undefined) other += 1;
    else inputs.add(input);
  }
  const drift = { inputs: inputs.size, other };
  log.info('evidence', 'recorded evidence compared with the files now', { runId: state.runId, ...drift });
  return drift;
}

export function describeDrift(drift: EvidenceDrift): string {
  if (drift === 'not recorded') return drift;
  if (drift.inputs === 0 && drift.other === 0) return 'unchanged since the прогон';
  return `${drift.inputs} input file(s) changed or gone since, ${drift.other} other finding(s); read as history, not as proof`;
}
