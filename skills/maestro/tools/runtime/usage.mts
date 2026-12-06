// The helper's command table: what `sync.mts --help` prints, what it refuses as
// unknown, and what `npm run bundle` holds the bundle's calls against.
//
// It exists because the entrypoint used to send every first argument it did
// not recognise to refresh, so `--help` or a mistyped `--plan-coverag` mirrored
// the state, started the viewer and opened a page, and looked like it had
// worked. A mistyped flag that looks like it succeeded is how a check gets
// skipped without anyone noticing.
//
// One home for the command set: `sync.mts` dispatches through a handler map
// keyed by these flags (a repository test compares the two), and the bundle
// validator reads `COMMANDS` to check every `sync.mts --<flag>` the bundle
// writes. The module imports nothing and logs nothing, so a validator can read
// it without side effects; the entrypoint logs the route it takes.

/** One first flag the entrypoint dispatches, with the arguments the bundle passes it. */
export interface HelperCommand {
  readonly flag: string;
  /** The arguments as the bundle writes them: `<placeholder>`, `[optional]`, `a | b`. */
  readonly args: string;
  readonly does: string;
  /** Spawned by the helper itself, never called by a run: exempt from the bundle cross-check. */
  readonly internal?: true;
}

export const COMMANDS: readonly HelperCommand[] = [
  { flag: '--validate', args: '<candidate.json>', does: 'check a candidate state; read-only, prints JSON' },
  { flag: '--project', args: '<state.js>', does: 'project a published state for reading; read-only, prints JSON' },
  { flag: '--publish', args: '<candidate.json> [--land <NN>] [--expect <updatedAt>] [--holder <token>] [--no-open]',
    does: 'validate and atomically publish a candidate state' },
  { flag: '--repair-dispatch', args: '<candidate.json> --expect <updatedAt> --holder <token> [--no-open]',
    does: 'publish a repair reservation through the locked publisher' },
  { flag: '--import-evidence', args: '<candidate.json> --source <workspace> --sources <map.json> --expect <updatedAt> --holder <token> [--no-open]',
    does: 'import immutable evidence captures and publish the candidate' },
  { flag: '--research-record', args: '<candidate.json> --run-dir <dir>', does: 'publish a bounded technical research record' },
  { flag: '--memory-read', args: '--run-dir <dir> [--commit-summary | --no-commit-summary]', does: 'write the run\'s prior.md from the project memory file' },
  { flag: '--memory-write', args: '--host <id>  (block body on stdin)', does: 'splice the owned block into the project memory file' },
  { flag: '--config-models', args: '--host <id>  (pin on stdin)', does: 'read or write the per-host model pin' },
  { flag: '--update-check', args: '--skill <installed skill directory>', does: 'say whether a newer Maestro is out; always exits 0' },
  { flag: '--commits-check', args: '', does: 'on resume, which recorded commits HEAD lost; reads, never writes' },
  { flag: '--openspec-index', args: '', does: 'index the project\'s OpenSpec requirements; reads, never writes' },
  { flag: '--returns-check', args: '<return file> --root <dir> --base <commit> [--owns-no-check]', does: 'check an executor return against git and its captures' },
  { flag: '--plan-units', args: '[--record]', does: 'split the plan into units and shared facts' },
  { flag: '--plan-render', args: '', does: 'copy each cited shared fact into its task file' },
  { flag: '--plan-coverage', args: '<NN> <task file> | consistency <return file> [--all]', does: 'reader coverage of the plan\'s units' },
  { flag: '--plan-trend', args: '[--continue]', does: 'the G3 round trend and whether the budget is reached' },
  { flag: '--plan-bare', args: '', does: 'task files that carry no unit' },
  { flag: '--serve', args: '--port <n> --instance <id>', does: 'the viewer\'s listener', internal: true },
];

/** Refresh's own flags: the only arguments a bare call may carry. */
export const REFRESH_FLAGS: readonly string[] = ['--no-open', '--reopen'];

/** A request for the usage, honoured only as the first argument. */
export const HELP_WORDS: readonly string[] = ['--help', '-h', 'help'];

export type Route =
  | { readonly kind: 'help' }
  | { readonly kind: 'command'; readonly flag: string }
  | { readonly kind: 'refresh' }
  | { readonly kind: 'unknown'; readonly argument: string; readonly position: number };

const FLAGS = new Set(COMMANDS.map(command => command.flag));

/**
 * Decide what a call means before anything touches the disk.
 *
 * A command's own arguments belong to its handler and are not read here. A
 * refresh takes nothing but its two flags, so any other argument in a refresh
 * call — a later typo, a positional, a help word in second place — is unknown:
 * the same mistyped flag in second place skips the same check.
 */
export function route(args: readonly string[]): Route {
  const first = args[0];
  if (first !== undefined && HELP_WORDS.includes(first)) return { kind: 'help' };
  if (first !== undefined && FLAGS.has(first)) return { kind: 'command', flag: first };
  const position = args.findIndex(argument => !REFRESH_FLAGS.includes(argument));
  if (position === -1) return { kind: 'refresh' };
  return { kind: 'unknown', argument: args[position]!, position };
}

/** The usage, one line per command with its arguments; ends with a newline. */
export function usageText(): string {
  const lines = [
    'usage: node .maestro/sync.mts [command] [arguments]',
    '',
    '  (no command) [--no-open] [--reopen]',
    '      refresh: mirror state.js to the page, start or reuse the viewer, open it once',
    '      --no-open  do not open a browser;  --reopen  open it again',
    '  --help | -h | help',
    '      print this and exit',
    '',
  ];
  for (const command of COMMANDS) {
    lines.push(`  ${command.flag}${command.args ? ' ' + command.args : ''}`);
    lines.push(`      ${command.does}${command.internal ? ' (internal: the viewer spawns it, a run never calls it)' : ''}`);
  }
  return lines.join('\n') + '\n';
}
