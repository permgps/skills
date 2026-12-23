#!/usr/bin/env node
// An optional Claude Code `Stop` hook that asks a session to go on when it ends
// its turn with a прогон open and no question in front of the user.
//
// `SKILL.md` says a turn that is not a question is not a stop. That is prose,
// and this is the one host with an event to hold it with. It is offered in
// docs/install.md and installed by the user, never by a прогон, for the reason
// given in `guard-git.mts`; no bundle Markdown names it, and it sits beside
// `sync.mts` rather than under `runtime/`, which preflight copies.
//
// It helps and guarantees nothing. It asks once: when Claude Code reports that
// the turn is already going on because of a stop hook, it is silent. It does not
// run on a user interrupt, and the host has its own cap on blocks in a row.
//
// **Every doubt is silence.** A wrong block costs the user a turn nobody asked
// for, so a payload, a state or a transcript that cannot be read lets the turn
// end. This is why nothing here exits 2, this repository's "could not read the
// input": to Claude Code an exit 2 from a Stop hook is a block.
//
// A session is taken for the прогон's driver only when its own transcript shows
// a `sync.mts` call under the state's holder token that succeeded: one the user
// refused publishes nothing. Another session opened in the same project is left
// alone. A token passed through a shell variable is not
// seen, and that session is left alone too.
//
// No log line and no answer carries the token or a word of the transcript.
//
// Nothing at `npm run check` proves Claude Code calls this file. The unit tests
// hold what it decides; the dated record in docs/install.md holds the rest.
import { createReadStream, realpathSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import path from 'node:path';
import { createInterface } from 'node:readline';
import { pathToFileURL } from 'node:url';
import { createLogger } from './runtime/shared/log.mts';
import { parseStateSource } from './runtime/state/read.mts';

const log = createLogger('guard-stop', process.env['MAESTRO_GUARD_DEBUG'] === '1' ? { level: 'DEBUG' } : {});

/**
 * Before contract 9 `awaiting` could not name every stop on a question, so an
 * older прогон that asked properly can look exactly like one that fell silent.
 */
const FIRST_CONTRACT_WITH_EVERY_STOP = 9;

export type SilentReason =
  | 'payload-unreadable' | 'other-event' | 'stop-hook-active'
  | 'tasks-unknown' | 'background-task' | 'scheduled-wakeup'
  | 'no-run' | 'state-unreadable' | 'old-contract'
  | 'finished' | 'interrupted' | 'awaiting' | 'unheld'
  | 'transcript-unreadable' | 'not-driving';

export type StopDecision =
  | { blocked: false; reason: SilentReason }
  | { blocked: true; reason: 'silent-stop' };

/** What the agent is told: the rule, and both honest ways to end the turn. */
export const STOP_REASON = 'Maestro stop guard: the run is open and this turn ends without a question to the user. '
  + 'Go on with the phase the run is in. If you need the user, publish the state with `awaiting` and ask. '
  + 'If the run cannot go on, publish it with `interruptedAt` and say why.';

const silent = (reason: SilentReason): StopDecision => ({ blocked: false, reason });

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** The host writes a transcript path with a leading `~` on some versions. */
export function expandHome(file: string): string {
  return file.startsWith('~/') ? path.join(homedir(), file.slice(2)) : file;
}

/** `state.js` of the nearest `.maestro/` at or above `start`; null when there is none. */
async function nearestState(start: string): Promise<string | null> {
  let dir = path.resolve(start);
  for (;;) {
    try {
      return await readFile(path.join(dir, '.maestro', 'state.js'), 'utf8');
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      if (code !== 'ENOENT' && code !== 'ENOTDIR') throw error;
    }
    const parent = path.dirname(dir);
    if (parent === dir) return null;
    dir = parent;
  }
}

/** Why this прогон is not one a silent turn would strand, or the token of its holder. */
function holderOf(state: Record<string, unknown>): { token: string } | { silent: SilentReason } {
  const version = state['contractVersion'];
  if (typeof version !== 'number' || version < FIRST_CONTRACT_WITH_EVERY_STOP) return { silent: 'old-contract' };
  if (state['finishedAt'] !== undefined) return { silent: 'finished' };
  if (state['interruptedAt'] !== undefined) return { silent: 'interrupted' };
  if (state['awaiting'] !== undefined) return { silent: 'awaiting' };
  const holder = state['heldBy'];
  const token = isRecord(holder) ? holder['token'] : undefined;
  return typeof token === 'string' && token !== '' ? { token } : { silent: 'unheld' };
}

/** Whether a shell command calls `sync.mts` with exactly this holder token. */
function publishesUnder(command: string, token: string): boolean {
  if (!command.includes('sync.mts')) return false;
  for (const match of command.matchAll(/--holder(?:=|[ \t]{1,8})(?:'([^'\s]{1,200})'|"([^"\s]{1,200})"|([^\s'";&|]{1,200}))(?=[\s;&|)]|$)/g)) {
    if ((match[1] ?? match[2] ?? match[3]) === token) return true;
  }
  return false;
}

/** The content blocks one transcript line holds for this session's own agent, субагенты left out. */
function blocksOf(line: string, type: 'assistant' | 'user'): Record<string, unknown>[] {
  let entry: unknown;
  try { entry = JSON.parse(line); } catch { return []; }
  if (!isRecord(entry) || entry['type'] !== type || entry['isSidechain'] === true) return [];
  const content = isRecord(entry['message']) ? entry['message']['content'] : undefined;
  return Array.isArray(content) ? content.filter(isRecord) : [];
}

/** The ids of the Bash calls in this line that publish under the token. */
function publishingCalls(line: string, token: string): string[] {
  return blocksOf(line, 'assistant').flatMap((block) => {
    if (block['type'] !== 'tool_use' || block['name'] !== 'Bash' || typeof block['id'] !== 'string') return [];
    const command = isRecord(block['input']) ? block['input']['command'] : undefined;
    return typeof command === 'string' && publishesUnder(command, token) ? [block['id']] : [];
  });
}

/** Whether this line answers one of the calls, and not with an error. */
function succeeds(line: string, calls: ReadonlySet<string>): boolean {
  return blocksOf(line, 'user').some(block => block['type'] === 'tool_result'
    && typeof block['tool_use_id'] === 'string' && calls.has(block['tool_use_id']) && block['is_error'] !== true);
}

/** Read line by line and stop at the first success: a long session's transcript is large. */
async function drives(transcript: string, token: string): Promise<boolean> {
  const stream = createReadStream(transcript, 'utf8');
  try {
    let lines = 0;
    const calls = new Set<string>();
    // A line that cannot hold a call or its answer is never parsed.
    for await (const line of createInterface({ input: stream, crlfDelay: Infinity })) {
      lines += 1;
      if (calls.size > 0 && line.includes('tool_result') && succeeds(line, calls)) {
        log.debug('transcript', 'publishing call found', { lines });
        return true;
      }
      if (line.includes('--holder') && line.includes(token)) {
        for (const id of publishingCalls(line, token)) calls.add(id);
      }
    }
    log.debug('transcript', 'no publishing call succeeded', { lines, calls: calls.size });
    return false;
  } finally { stream.destroy(); }
}

/** Decide one `Stop` payload. Never throws: what cannot be read is a silent reason. */
export async function decide(payload: unknown): Promise<StopDecision> {
  if (!isRecord(payload)) return silent('payload-unreadable');
  if (payload['hook_event_name'] !== 'Stop') return silent('other-event');
  if (payload['stop_hook_active'] === true) return silent('stop-hook-active');
  const tasks = payload['background_tasks'];
  if (!Array.isArray(tasks)) return silent('tasks-unknown');
  if (tasks.length > 0) return silent('background-task');
  const wakeups = payload['session_crons'];
  if (Array.isArray(wakeups) && wakeups.length > 0) return silent('scheduled-wakeup');

  let state: unknown;
  try {
    const source = await nearestState(typeof payload['cwd'] === 'string' ? payload['cwd'] : process.cwd());
    if (source === null) return silent('no-run');
    state = parseStateSource(source);
  } catch (error) {
    log.warn('state', 'unreadable', { error: error instanceof Error ? error.name : 'unknown' });
    return silent('state-unreadable');
  }
  if (!isRecord(state)) return silent('state-unreadable');
  const holder = holderOf(state);
  if ('silent' in holder) return silent(holder.silent);

  const transcript = payload['transcript_path'];
  if (typeof transcript !== 'string' || transcript === '') return silent('transcript-unreadable');
  try {
    return await drives(expandHome(transcript), holder.token) ? { blocked: true, reason: 'silent-stop' } : silent('not-driving');
  } catch (error) {
    log.warn('transcript', 'unreadable', { error: error instanceof Error ? error.name : 'unknown' });
    return silent('transcript-unreadable');
  }
}

/** The hook payload from stdin; empty when nothing is piped, so a terminal never hangs. */
async function stdinText(): Promise<string> {
  if (process.stdin.isTTY) return '';
  const chunks: Buffer[] = [];
  for await (const chunk of process.stdin) chunks.push(chunk as Buffer);
  return Buffer.concat(chunks).toString('utf8');
}

/** Answer one `Stop` event: a block line, or silence. Always exits 0. */
export async function main(input: () => Promise<string> = stdinText): Promise<number> {
  let payload: unknown = null;
  try { payload = JSON.parse(await input()); } catch { /* decided below as payload-unreadable */ }
  const decision = await decide(payload);
  log.info('decision', decision.blocked ? 'blocked' : 'silent', { blocked: decision.blocked, reason: decision.reason });
  if (decision.blocked) process.stdout.write(`${JSON.stringify({ decision: 'block', reason: STOP_REASON })}\n`);
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) {
  process.exit(await main());
}
