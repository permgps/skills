#!/usr/bin/env node
// The sole installed command entrypoint; roots come from this copied file, never cwd.
import path from 'node:path';
import { realpathSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createLogger } from './runtime/shared/log.mts';
import { evidenceImportCommand } from './runtime/evidence-import.mts';
import { repairDispatchCommand } from './runtime/repair-dispatch.mts';
import { candidateMode, candidateViolations, isRecord, validationEnvelope, writeValidation, type ValidationEnvelope } from './runtime/publication.mts';
import type { RunState } from './runtime/state/contract.mts';
import { mirror, snapshots, placeIndex, mirrorValidation } from './runtime/dashboard.mts';
import { FOLDED, spoken, legacyReports, movedMessage } from './runtime/legacy.mts';
import { configCommand } from './runtime/config.mts';
import { memoryCommand } from './runtime/memory.mts';
import { updateCommand } from './runtime/update-check.mts';
import { commitsCheckCommand } from './runtime/commits-check.mts';
import { openSpecIndexCommand } from './runtime/openspec.mts';
import { returnsCheckCommand } from './runtime/execution-return.mts';
import { planUnitsCommand } from './runtime/plan-units.mts';
import { researchRecordCommand } from './runtime/technical-research.mts';
import { openPage, openingMessage } from './runtime/opener.mts';
import { ensureViewer, serveDirectory } from './runtime/server.mts';
import { extractStateLiteral } from './runtime/state/read.mts';
import { route, usageText } from './runtime/usage.mts';

export const RUN_DIR = path.dirname(fileURLToPath(import.meta.url));
const log = createLogger('sync', process.env['MAESTRO_SYNC_DEBUG'] === '1' ? { level: 'DEBUG' } : {});
async function viewer(noOpen: boolean): Promise<string | null> {
  try { await readFile(path.join(RUN_DIR, 'dashboard.html')); }
  catch { return null; }
  await placeIndex(RUN_DIR);
  const url = (await ensureViewer(RUN_DIR)).url;
  await openPage(RUN_DIR, url, false, noOpen);
  return url;
}
/** The block body for --memory-write, the commit summary for --memory-read, the pin for --config-models; null when nothing is piped, so a terminal never hangs. */
async function stdinText(): Promise<string | null> {
  if (process.stdin.isTTY) return null;
  const chunks: Buffer[] = [];
  for await (const chunk of process.stdin) chunks.push(chunk as Buffer);
  return Buffer.concat(chunks).toString('utf8');
}
async function refresh(args: string[]): Promise<number> {
  let source: string;
  try { source = await readFile(path.join(RUN_DIR, 'state.js'), 'utf8'); }
  catch { process.stdout.write('sync: no state.js beside this script — nothing to mirror yet\n'); return 2; }
  let text: string;
  try { text = extractStateLiteral(source); }
  catch { process.stdout.write('sync: state assignment has no object literal — the прогон is now invisible\n'); return 1; }
  let state: unknown = null;
  try { state = JSON.parse(text); } catch { log.warn('legacy', 'historical literal is not JSON'); }
  if (isRecord(state) && typeof state['contractVersion'] === 'number' && state['contractVersion'] >= 4) {
    const errors = await candidateViolations(state, RUN_DIR, { historical: true });
    const envelope = validationEnvelope(errors.length ? 'invalid' : 'valid', state, errors, errors.length ? null : state);
    await writeValidation(RUN_DIR, envelope);
    await mirrorValidation(RUN_DIR, envelope);
    if (errors.length) {
      const url = await viewer(args.includes('--no-open'));
      process.stdout.write(`sync: verified-contract state rejected before mirroring; diagnostic at ${url}\n`);
      return 1;
    }
  }
  await mirror(RUN_DIR, text);
  await placeIndex(RUN_DIR);
  const address = await ensureViewer(RUN_DIR);
  const url = address.url;
  if (!address.record) process.stdout.write(`sync: no server — open ${path.join(RUN_DIR, 'dashboard.html')} directly; it shows the snapshot and will not tick\n`);
  if (address.movedFrom !== undefined) process.stdout.write(movedMessage(spoken(state), address.movedFrom, !!address.taken) + '\n');
  process.stdout.write(`${url}\n${FOLDED[spoken(state)]}\n`);
  const message = openingMessage(spoken(state), await openPage(RUN_DIR, url, args.includes('--reopen'), args.includes('--no-open')), url);
  if (message) process.stdout.write(message + '\n');
  if (state === null) {
    process.stdout.write('sync: state.js is valid JavaScript but not valid JSON.\n      The dashboard renders it; scripts/metrics/measure.ts cannot read it.\n      Quote every key and use JSON values — the writer emits JSON.stringify output.\n');
    return 1;
  }
  const reports = legacyReports(state);
  if (reports.length) process.stdout.write(reports.join('\n') + '\n');
  return reports.length ? 1 : 0;
}
type Handler = (args: string[]) => Promise<number>;
/** A command that answers with one JSON line and an exit code. */
const json = (run: (args: string[]) => Promise<{ result: unknown; code: number }>): Handler => async (args) => {
  const outcome = await run(args);
  process.stdout.write(JSON.stringify(outcome.result) + '\n');
  return outcome.code;
};
const snapshotsHere = (state: RunState | null, envelope: ValidationEnvelope): Promise<void> => snapshots(RUN_DIR, state, envelope);
const candidate = json(args => candidateMode(args, RUN_DIR, viewer, snapshotsHere));
const plan = json(args => planUnitsCommand(args, RUN_DIR));
const memory = json(args => memoryCommand(args, RUN_DIR, stdinText));
/**
 * One handler per first flag in `runtime/usage.mts` › `COMMANDS`, and no other:
 * `usage-sync.test.ts` compares the keys with the table, so the usage cannot
 * name a command this map does not dispatch, nor the other way round.
 */
export const HANDLERS: Readonly<Record<string, Handler>> = {
  '--import-evidence': json(args => evidenceImportCommand(args, RUN_DIR, viewer, snapshotsHere)),
  '--repair-dispatch': json(args => repairDispatchCommand(args, RUN_DIR, viewer, snapshotsHere)),
  '--research-record': json(args => researchRecordCommand(args, RUN_DIR)),
  '--serve': async (args) => {
    try { await serveDirectory(RUN_DIR, Number(args[args.indexOf('--port') + 1]), args[args.indexOf('--instance') + 1] ?? ''); return 0; }
    catch { log.error('serve', 'listener could not start', { dir: RUN_DIR }); return 2; }
  },
  '--validate': candidate,
  '--project': candidate,
  '--publish': candidate,
  '--memory-read': memory,
  '--memory-write': memory,
  '--config-models': json(args => configCommand(args, RUN_DIR, stdinText)),
  '--update-check': json(args => updateCommand(args, RUN_DIR)),
  '--commits-check': json(args => commitsCheckCommand(args, RUN_DIR)),
  '--openspec-index': json(args => openSpecIndexCommand(args, RUN_DIR)),
  '--returns-check': json(args => returnsCheckCommand(args, RUN_DIR)),
  '--plan-units': plan,
  '--plan-render': plan,
  '--plan-coverage': plan,
  '--plan-trend': plan,
  '--plan-bare': plan,
};
export async function main(args = process.argv.slice(2)): Promise<number> {
  // Decided before anything touches the disk: help and an unknown command read,
  // write, serve and open nothing.
  const decided = route(args);
  log.debug('dispatch', 'route decided', { route: decided.kind, command: decided.kind === 'command' ? decided.flag : null });
  if (decided.kind === 'help') {
    process.stdout.write(usageText());
    return 0;
  }
  if (decided.kind === 'unknown') {
    log.warn('dispatch', 'unknown command', { argument: decided.argument, position: decided.position });
    process.stdout.write(`sync: unknown command ${JSON.stringify(decided.argument)}\n` + usageText());
    return 2;
  }
  if (decided.kind === 'command') return HANDLERS[decided.flag]!(args);
  try { return await refresh(args); }
  catch { log.error('refresh', 'state or dashboard could not be refreshed', { dir: RUN_DIR }); return 2; }
}
if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) {
  process.exit(await main());
}
