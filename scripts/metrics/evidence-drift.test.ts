import test from 'node:test';
import assert from 'node:assert/strict';

import { verifiedState } from '../state/fixtures/verification.ts';
import type { RecordedState } from '../state/read.ts';
import { describeDrift, evidenceDrift } from './evidence-drift.ts';

const recorded = (evidenceViolations: RecordedState['evidenceViolations']): RecordedState => ({ state: verifiedState(), evidenceViolations });

const input = (at: string, file: string) => ({ field: `${at}.inputHashes[${JSON.stringify(file)}]`, message: 'relevant input changed; check evidence is stale' });

test('an input named by several checks and executions is one changed file', () => {
  assert.deepEqual(evidenceDrift(recorded([
    input('verification.checks[0].currentFingerprint', 'src/a.ts'),
    input('verification.executions[4].fingerprint', 'src/a.ts'),
    input('verification.checks[1].currentFingerprint', 'src/["b"].ts'),
  ])), { inputs: 2, other: 0 });
});

test('a finding that names no input is counted apart, never as a changed file', () => {
  assert.deepEqual(evidenceDrift(recorded([
    { field: 'verification.manifestDigest', message: 'manifest changed; source audit is stale' },
    { field: 'verification.evidence[0].path', message: 'capture SHA-256 does not match the stored artifact' },
  ])), { inputs: 0, other: 2 });
});

test('a record nothing has touched says so in words', () => {
  assert.equal(describeDrift(evidenceDrift(recorded([]))), 'unchanged since the прогон');
  assert.equal(describeDrift({ inputs: 3, other: 1 }), '3 input file(s) changed or gone since, 1 other finding(s); read as history, not as proof');
});

test('a прогон from before the verification record is not called unchanged: nothing was compared', () => {
  const state = verifiedState();
  delete state.verification;
  assert.equal(evidenceDrift({ state, evidenceViolations: [] }), 'not recorded');
  assert.equal(evidenceDrift({ state: { ...verifiedState(), contractVersion: 3 }, evidenceViolations: [] }), 'not recorded');
  assert.equal(describeDrift('not recorded'), 'not recorded');
});
