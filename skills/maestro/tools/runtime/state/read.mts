// Reads back what write.ts produced.
//
// The file is JavaScript, not JSON, because the dashboard loads it through a
// script tag from file://. Reading it here means unwrapping that assignment —
// by text, never by evaluation. A state file is data written by an earlier run
// and possibly edited since; running it would make a corrupted state a code
// execution path.

import { readFile } from 'node:fs/promises';
import path from 'node:path';

import { createLogger } from '../shared/log.mts';
import type { RunState } from './contract.mts';
import { validateEvidence } from './evidence.mts';
import { STATE_FILE, runDirName } from './paths.mts';
import { InvalidStateError, validateState, type StateViolation } from './validate.mts';

const log = createLogger('state');

const ASSIGNMENT = 'globalThis.MAESTRO_STATE =';

export class UnreadableStateError extends Error {
  constructor(reason: string) {
    super(`state file could not be read: ${reason}`);
    this.name = 'UnreadableStateError';
  }
}

/** Pull the object literal out of the generated file and parse it as JSON. */
export function extractStateLiteral(source: string): string {
  const start = source.indexOf(ASSIGNMENT);
  if (start === -1) throw new UnreadableStateError(`no "${ASSIGNMENT}" assignment`);

  const body = source.slice(start + ASSIGNMENT.length).trim();
  const end = body.lastIndexOf('}');
  if (end === -1) throw new UnreadableStateError('assignment has no object literal');

  return body.slice(0, end + 1);
}

export function parseStateSource(source: string): unknown {
  try {
    return JSON.parse(extractStateLiteral(source));
  } catch (error) {
    throw new UnreadableStateError(error instanceof Error ? error.message : String(error));
  }
}

/** A state read as a record, with what its evidence check found beside it. */
export interface RecordedState {
  state: RunState;
  /** Empty when the evidence still holds, or when the state records none to check. */
  evidenceViolations: StateViolation[];
}

/**
 * Read `<dir>/state.js`, or the file itself if a file is given, as the record
 * of a прогон rather than as proof about the project now. A malformed state
 * still throws. Evidence that no longer matches the files does not: a project
 * moves on after its прогон, and a measurement of what that прогон did is as
 * true afterwards. The findings are returned so the caller has to say so.
 *
 * Never for a gate: a gate reads through `readState`, which refuses them.
 */
export async function readRecordedState(target: string): Promise<RecordedState> {
  const file = target.endsWith('.js') ? target : path.join(target, STATE_FILE);
  log.debug('read', 'reading state', { file });

  const source = await readFile(file, 'utf8');
  const parsed = parseStateSource(source);

  const violations = validateState(parsed, { historical: true });
  if (violations.length > 0) throw new InvalidStateError(violations);

  const state = parsed as RunState;
  const evidenceViolations: StateViolation[] = [];
  if (state.contractVersion >= 4) {
    const containing = path.resolve(path.dirname(file));
    // Kept closed snapshots sit one level below the live state, beside their captures.
    const runRoot = path.basename(containing) === runDirName(state) ? path.dirname(containing) : containing;
    evidenceViolations.push(...await validateEvidence(state, path.dirname(runRoot), runRoot));
  }

  log.debug('read', 'state read', { file, runId: state.runId, evidenceViolations: evidenceViolations.length });
  return { state, evidenceViolations };
}

/**
 * Read and validate `<dir>/state.js`, its evidence included. An invalid state
 * throws rather than being handed on: every caller of this is a gate, and a
 * gate that ran against a malformed state proves nothing.
 */
export async function readState(target: string): Promise<RunState> {
  const { state, evidenceViolations } = await readRecordedState(target);
  if (evidenceViolations.length > 0) throw new InvalidStateError(evidenceViolations);
  return state;
}
