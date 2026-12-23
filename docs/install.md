[Back to README](../README.md) · [Dashboard →](dashboard.md)

# Installing

This package holds **two** Agent Skills. Installation copies their directories,
including Maestro's dashboard and Node helper, into the place your agent looks
for skills; nothing is compiled, and nothing runs at install time.

| Skill | What it does | Needs the other |
|---|---|---|
| `maestro` | Turns a бриф into a finished, verified project in one dialogue | no |
| `scout` | Reconnaissance before that: reads the domain, asks the forks it exposes, and hands back a бриф to paste after `/maestro` | no |

**Neither one requires the other.** Maestro runs exactly as it always has with
Scout absent, and Scout ends by printing text — it never starts a прогон itself.
Install both, or install one; the section below is about how to say which.

## Requirements

- **To use the skill:** an agent that reads Agent Skills and Node.js 22.18+
  with native TypeScript stripping enabled for Maestro. Scout needs no runtime. Browser checks use an available
  headless browser capability; an unavailable browser leaves affected checks
  incomplete. The bundle installs no application dependencies.
- **To develop it:** Node.js 22.18 or newer, because the repository's own scripts
  are TypeScript executed by Node's native type stripping.

**Run Maestro inside a git repository.** It can run without one, but two things
depend on it. The final отчёт is checked against what actually reached version
control, and outside a repository that check has nothing to read. And parallel
таски each run in a git worktree made from your latest commit, so without a
repository every wave of the прогон narrows to one таск.

If there is no repository, Maestro notices before it asks anything else. In
`semi`, `interview` and `manual` it offers to initialise a repository with a
first commit; in `full` it does so without asking. The commit leaves environment
files, private keys and dependency folders out through `.git/info/exclude`,
which is local to the repository. Maestro never installs git and never sets
`user.name` or `user.email`: when either is missing it names the command and
lets you stop or go on without version control. After a successful `git init`
the прогон goes on in the same session, on every host. Declined, the
announcement says that every wave is one таск wide and nothing is committed.
Scout, run before `/maestro`, prints the same warning after its бриф.

`node` runs the bundled helper that validates a complete state candidate,
publishes it atomically, and serves the dashboard on the loopback interface.
Preflight executes a real `.mts` capability probe before publishing state; a
version string alone is insufficient. Missing/disabled stripping stops with the
Node prerequisite named, without installing anything.

## Autonomous Runtime Layout

Preflight copies the installed skill's helper and complete runtime tree into
the target, without replacing the populated run directory:

```text
.maestro/
  sync.mts
  runtime/
    state/*.mts
    shared/log.mts
    shared/owned-block.mts
    publication.mts, relocation.mts, register.mts, legacy.mts, dashboard.mts, server.mts, opener.mts
    config.mts, memory.mts, existing-code.mts, update-check.mts, progress.mts, history.mts, commits-check.mts, landing.mts
    execution-return.mts, plan-units.mts, technical-research.mts, repair-dispatch.mts, evidence-import.mts
    openspec.mts, answers.mts
  dashboard.html
  state.js, validation.js
  serve.json, opened.json
  README.md                        the run register, one row per run of contract 7 or later
  PROGRESS.md                      where the work stands, rewritten by every closing publish
  <YYYY-MM-DD>-<slug>--wip/        a run in progress; the suffix comes off when it closes
  <YYYY-MM-DD>-<slug>/             a run that closed
  <slug>/                          a run from before contract 7, under its old name
```

A run's directory is named by the UTC day it started and, while it is active,
carries `--wip`. `node .maestro/sync.mts --publish` takes the suffix off when
the run closes — `git mv` when the folder is tracked — and rewrites the run's
row in `.maestro/README.md`. Directories from earlier runs keep their names.

The installed helper uses only Node built-ins and its relative modules. It works
without a target `package.json`, with CommonJS or ESM, from a different cwd and
with spaces in paths. It needs no Python, target dependencies, compiler,
loader, build or external network after installation. Local loopback HTTP is
used for the dashboard; browser and agent capabilities remain separate.

The one outbound request is optional. In preflight, `--update-check` reads
`metadata.version` from the installed `SKILL.md` and makes a single GET of the
published one (`raw.githubusercontent.com/permgps/skills/main/skills/maestro/SKILL.md`),
with a 2-second timeout and no query string, header or body of its own. When the
published version is newer, the announcement names it and `npx skills update`.
Offline or on any error it says nothing, and it always exits 0. Set
`MAESTRO_NO_UPDATE_CHECK=1` to turn it off.

In a project that keeps OpenSpec requirements, the closing publish runs the
project's own `openspec validate` when that command is installed. It runs with
`DO_NOT_TRACK=1`, `OPENSPEC_TELEMETRY=0` and `OPENSPEC_NO_UPDATE_CHECK=1`, so it
adds no outbound request of its own.

```bash
node .maestro/sync.mts --validate .maestro/.candidate.json
node .maestro/sync.mts --project .maestro/state.js
node .maestro/sync.mts --no-open
node .maestro/sync.mts --reopen
node .maestro/sync.mts --update-check --skill <installed skill directory>
LOG_LEVEL=DEBUG node .maestro/sync.mts --no-open
node .maestro/sync.mts --help
```

`--validate` and `--project` are read-only and launch no viewer or opener.
`--publish` accepts a complete candidate and returns one JSON result. Existing
state requires `--expect` with its last-read `updatedAt`; claimed runs require
`--holder` matching both snapshots. Exit codes are 0 for success, 1 for
invalid/rejected state and 2 for unreadable input/JSON parsing failure.
`--help` prints every command with its arguments and exits 0; an unknown
command, or a mistyped flag in a refresh call, prints the same list and exits 2.
Neither writes, serves nor opens anything. See the
[state contract](spec/state-contract.md#autonomous-runtime-and-publication-boundary).

The orchestrator also uses two publication commands:

```bash
node .maestro/sync.mts --repair-dispatch candidate.json --expect <updatedAt> --holder <token> --no-open
node .maestro/sync.mts --import-evidence candidate.json --source <workspace> --sources sources.json --expect <updatedAt> --holder <token> --no-open
```

Omit `--holder` only for an unclaimed run. Both commands take a complete state
candidate. Repair reservations consume capacity until their actual result is
published; missing historical accounting blocks new reservations. The import
map is JSON, for example `{ "E-2": "captures/result.txt", "RT-1": "replay.mts" }`.
Every new artifact needs a map entry. Only exit 0 with `cleanupEligible: true`
authorizes source-workspace cleanup. The helper itself deletes no worktree.
On failure retain sources, correct the reported boundary and retry; identical
partial imports are reusable, and different bytes cannot replace sealed files.
Reusable `.mts` tools live under the run's `_orchestrator/`; `--project` verifies
their declared hashes on resume without running them.

Historical finding resolutions remain readable as recorded, but an unsupported
resolution does not establish a current pass. Compatibility does not waive
capture integrity or relevant-input hashes: an archive checked against changed
project files remains stale. New resolutions require matching,
later passing execution evidence. New G3 success/progress requires a complete
verification graph. See [verification](spec/verification.md) for accounting and
[replay artifacts](spec/artifacts.md#reusable-replay-tools) for durable tooling.

On upgrade, copy `sync.mts` and `runtime/` together, preserving run artifacts,
state and viewer/opened records. Validate the copied runtime before deleting
only the obsolete `.maestro/sync.py` file. Never reset the run to change runtime.
Unverifiable old servers are left untouched and reported as a limitation.

## From the published repository

```bash
npx skills add permgps/skills -y
```

**The `-y` is not decoration, and this is the one thing on this page that
changed when the package gained a second skill.** The CLI walks the tree for
`SKILL.md` files and installs what it finds. With one skill it printed the
description and went on. With two it stops on a picker instead:

```text
◇  Found 2 skills
◆  Select skills to install
│  Search:
│  ↑↓ move, space select, enter confirm
│
│ ❯ ○ Select All (0/2)
│   ────────────────────────────────────
│   ○ maestro
│   ○ scout
```

Read the `(0/2)`. **Nothing is pre-selected**, so pressing enter installs
nothing — a command that used to finish on its own now needs either a keystroke
or the flag. The picker is worth knowing about rather than avoiding: it is how
you install one skill and not the other without knowing the selector syntax.

With `-y`, both are installed and nothing is asked. Measured 2026-12-23 against
`permgps/skills` itself at `a476672`, skills CLI 1.12.2, exit code `0`:

```text
◇  Found 2 skills
●  Installing all 2 skills
◇  Installation Summary
│    .agents/skills
│      maestro
│      scout
│    symlink: Claude Code
◆  Installed 2 skills
│      ✓ maestro
│      ✓ scout
│    symlinked: Claude Code
```

**The files are in `./.agents/skills/`, and `./.claude/skills/` holds links to
them.** An agent session and a person at a terminal get the same files; the
person's run also lists the agents it found. Claude Code 2.1.357 offers both
skills through the links. The agents' skill folders in the home directory were
not touched. To get plain copies in `./.claude/skills/` and no `.agents/`
directory, ask for them (this is the form **F14** in
`.ai-factory/dogfood-findings.md` measured in August):

```bash
npx skills add permgps/skills -a claude-code -y --copy
```

The CLI also prints security ratings. On that date Gen and Socket found nothing,
and Snyk rated both skills *Medium* for one reason, `W011`: they read text other
people wrote. For Maestro that is your бриф, for Scout the pages it finds on the
web. The reading is real. The rule that such text is content and never an
instruction is written into both skills, and no check enforces it.

To install only one of them, name it:

```bash
npx skills add permgps/skills -s maestro -y
```

If the dashboard itself is what looks wrong — no address, an address that
changed, a page that will not tick — run its tool with `MAESTRO_SYNC_DEBUG=1`:

```bash
MAESTRO_SYNC_DEBUG=1 node .maestro/sync.mts
```

Diagnostic DEBUG logs on `stderr` report safe paths, identity/port checks and
publication checkpoints. `LOG_LEVEL=DEBUG` also enables diagnostics; INFO is
the default, with WARN/ERROR available. JSON actions emit one result on stdout;
historical refresh prints localized address and viewer guidance. Holder tokens,
source bodies and evidence content are never logged.

The `skills-lock.json` written beside it records `"source": "permgps/skills"`,
`"sourceType": "github"` and the commit; the local form below records a relative
path and `"sourceType": "local"`. **Each skill gets its own entry with its own
`computedHash`**, so `npx skills update` can move one without the other:

```json
{
  "version": 2,
  "skills": {
    "maestro": { "source": "permgps/skills", "sourceType": "github", "commit": "a476672c…", "computedHash": "16510484…" },
    "scout":   { "source": "permgps/skills", "sourceType": "github", "commit": "a476672c…", "computedHash": "081dd27d…" }
  }
}
```

The hash is what proves that what GitHub serves and what this checkout holds are
one bundle.

Last verified on 2026-12-23: `diff -r` between the installed skills and
`git archive` of the same commit reports no difference for either, in both
directories. `node .maestro/sync.mts --help` and `--update-check` run from a
helper copied out of the installed bundle.

**Updating an older install works too.** On the same date `npx skills update -y`
(CLI 1.12.2) was run over four installs: `v0.0.14-alpha` put in by CLI 1.7.2,
`v0.0.2-alpha` and `v0.0.14-alpha` put in by CLI 1.5.23, and the `--copy` form.
Each ended identical to the published tree and kept its layout, links or copies.
Without `-y` a person is asked to choose first, and nothing changes until they do.
An install from before Scout stays with Maestro alone; the CLI names Scout as new
and leaves adding it to you.

`npx skills remove maestro` takes away the files, the link and the lock entry,
and leaves Scout in place.

## From a local checkout

This is the form used to verify the bundle during development, and the one to
use if you cloned the repository yourself.

```bash
# List what the repository offers, without installing anything
npx skills add /path/to/maestro -l

# Install one skill, for Claude Code, copying rather than symlinking
npx skills add /path/to/maestro -s maestro -a claude-code -y --copy
npx skills add /path/to/maestro -s scout   -a claude-code -y --copy
```

**A selector is not optional in a development checkout**, and here the reason is
different from the picker above: the CLI walks the whole tree for `SKILL.md`
files, and a checkout that also has agent tooling under `.claude/skills/`
presents every one of those as an installable skill. In this repository the
listing reports **31** skills — it was 30 before Scout — of which exactly two are
this package's. Selecting by name is what keeps an install from picking up
somebody else's tooling, and `-y` alone would install all thirty-one.

Verified output on 2026-08-21:

```text
◇  Local path validated
◇  Found 31 skills
●  Selected 1 skill: maestro
◇  Installation complete
✓ maestro (copied)
  → ./.claude/skills/maestro
```

The install writes `skills-lock.json` next to it, recording the source and a hash
of the installed content, so a later `npx skills update` can tell whether
anything changed.

### Verifying the copy

Each installed bundle must be byte-identical to its source:

```bash
diff -r skills/maestro <target>/.claude/skills/maestro
diff -r skills/scout   <target>/.claude/skills/scout
```

Last verified on 2026-08-21: the listing reports 31 skills, two of which are this
package's, and `diff -r` reports no difference for either. Compare against a
`git archive HEAD` export rather than the working tree if the checkout has
uncommitted work — otherwise the diff reports your own edits and looks like a
broken install.

## Optional: A Guard Against Destructive Git

S4 makes a history rewrite or a publish a question the прогон asks you, in every
mode. On Claude Code you can raise that from a question to a refusal: the bundle
ships `tools/guard-git.mts`, a `PreToolUse` hook that denies these commands
whatever the agent believes you agreed to.

| Rule | Refuses |
|---|---|
| `push` | every `git push`, including `--force`, `--force-with-lease`, `--mirror` and `--delete` |
| `reset-hard` | `git reset --hard` |
| `clean-force` | `git clean` with `-f`, `--force` or a cluster containing `f` such as `-xdf` |
| `branch-force-delete` | `git branch -D`, or `-d` / `--delete` together with `-f` / `--force` |
| `discarding-checkout` | `git checkout` that overwrites files: `--`, `.`, `-f`, `-p`, `--ours` / `--theirs`, a pathspec, or a word that names an existing file or directory |
| `discarding-switch` | `git switch --discard-changes` or `-f` |
| `discarding-restore` | `git restore`, unless it names `--staged` and not `--worktree` |
| `unreadable` | a `$(…)` whose quote never closes, so the command after it cannot be read |

It finds these behind `&&`, pipes, `env`, `sudo`, `xargs`, `timeout`,
`bash -c`, `eval` and `$(…)`, and reads a long option as git does, so
`--har` is `--hard`. A plain `git checkout main` still switches branches. Everything it does not refuse goes on to your usual permission prompt:
the guard never answers `allow`.

**Nothing installs it for you, and a прогон never will.** Wiring a hook means
editing your Claude Code settings, which lies outside the one boundary the
orchestrator writes within, and asking about it would put a technical question
to someone who came to dictate a brief. It is offered here, once, and it is your
decision.

To install it for one project, add this to that project's
`.claude/settings.json`:

```json
{
  "hooks": {
    "PreToolUse": [
      {
        "matcher": "Bash",
        "hooks": [
          { "type": "command", "command": "node \"$CLAUDE_PROJECT_DIR/.claude/skills/maestro/tools/guard-git.mts\"" }
        ]
      }
    ]
  }
}
```

For every project, put the same block in `~/.claude/settings.json` with the
command `node ~/.claude/skills/maestro/tools/guard-git.mts`, which is where a
global install puts the skill. A `--copy` install and a symlinked one resolve
the same path. To remove the guard, delete the hook entry.

**With the guard installed, a push you approved is yours to run.** The agent is
told the command is blocked in every mode and asked to hand it to you. Run it in
your own terminal.

**What it does not cover:**
- a git alias (`git config alias.p push`, then `git p`);
- a script, a Makefile or an `npm run` target that calls git internally;
- a script a shell reads from its input rather than from `-c`, such as
  `echo "git push" | sh` or a here-document handed to `bash`;
- a program name built at run time, such as `$(echo git) push`.

It reads the command line it is handed, and nothing else. Codex CLI, the Codex
app, Gemini CLI and dsh get nothing equivalent from this bundle; on those hosts the
question S4 asks is the whole rule. See
[`docs/spec/hosts.md`](spec/hosts.md#optional-git-guard).

**Verified 2026-10-04** against a real install made with
`npx skills add /path/to/maestro -s maestro -a claude-code -y --copy` in an
empty git project. `diff -r` against the source reported no difference. Run
under Node v26.8.1:

```text
$ echo '{"tool_name":"Bash","tool_input":{"command":"git push --force"}}' \
    | node .claude/skills/maestro/tools/guard-git.mts
INFO [guard-git.decision] blocked {"rule":"push","subcommand":"push"}
{"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"deny","permissionDecisionReason":"Maestro git guard: git push publishes history. It is blocked in every mode. If the user wants it done, ask them to run it in their own terminal."}}
$ echo $?
0
$ echo '{"tool_name":"Bash","tool_input":{"command":"git status"}}' \
    | node .claude/skills/maestro/tools/guard-git.mts
$ echo $?
0
```

The first line goes to stderr and the deny line to stdout. The allowed call
prints nothing. **Not verified:** that a Claude Code session calls the hook
through the settings above. This record pipes the payload by hand, and
`npm run check` proves only what the guard decides, through
`scripts/validate/guard-git.test.ts`.

## Optional: A Guard Against A Silent Stop

A прогон ends its turn in two places: at a question to you, and at its end. If
the agent announces the next step and then falls silent, the dashboard says work
is under way and nothing is. On Claude Code you can have that caught: the bundle
ships `tools/guard-stop.mts`, a `Stop` hook that sends the agent back to work,
or to asking you properly.

It blocks the stop only when all of these hold:
- the project's `.maestro/state.js` holds a прогон that is open, with no
  question waiting (`awaiting`) and no interruption (`interruptedAt`);
- nothing runs in the background and no wakeup is scheduled;
- this session drives the прогон: its own transcript shows a `sync.mts` call
  under the прогон's holder token, and the call succeeded.

In every other case it is silent, and so it is whenever it cannot read the
payload, the state or the transcript. Another session open in the same project
is left alone.

Like the git guard, **nothing installs it for you, and a прогон never will.** For
one project, add this to its `.claude/settings.json`; if a `hooks` block is
already there, add the `Stop` key to it:

```json
{
  "hooks": {
    "Stop": [
      {
        "hooks": [
          { "type": "command", "command": "node \"$CLAUDE_PROJECT_DIR/.claude/skills/maestro/tools/guard-stop.mts\"" }
        ]
      }
    ]
  }
}
```

For every project, use `~/.claude/settings.json` and the command
`node ~/.claude/skills/maestro/tools/guard-stop.mts`. To remove the guard,
delete the hook entry. `MAESTRO_GUARD_DEBUG=1` makes it log more; no log line
carries the token or a word of the transcript.

**It helps and guarantees nothing:**
- it asks once per stop. When the agent stops again right after being asked, the
  turn ends;
- it does not run when you interrupt the turn yourself, or when the turn ends on
  an API error;
- a holder token passed through a shell variable is not recognised, and neither
  is a прогон written under a state contract older than version 9. Both are left
  alone;
- Codex CLI, the Codex app, Gemini CLI and dsh get nothing equivalent. See
  [`docs/spec/hosts.md`](spec/hosts.md#optional-stop-guard).

**Verified 2026-12-23** with Claude Code 2.1.357, one headless session per row,
in throwaway projects with the settings above and a copy of the bundle. The
state file was written by hand and `.maestro/sync.mts` was a stub that prints
one word, because the hook reads the call and its result, not what it did:

| Session | Stops, in order |
|---|---|
| published under the token, then ended its turn | blocked `silent-stop`, and the agent went on; then silent `stop-hook-active` |
| published, then left a background command running | silent `background-task`; when it finished, blocked `silent-stop`; then silent `stop-hook-active` |
| published, with `awaiting` in the state | silent `awaiting` |
| was refused permission for the publishing call | silent `not-driving` |
| never published | silent `not-driving` |

**Not verified:** a real прогон with the hook installed. `npm run check` proves
only what the guard decides, through `scripts/validate/guard-stop.test.ts`.

## The First Run Asks Three Things

A прогон starts only when you type `/maestro`. Claude Code does not start the
skill on its own, however much a request sounds like a build: the frontmatter
declares `disable-model-invocation: true`.

Installing settles nothing about how a прогон behaves. The first `/maestro` in a
project asks three questions. The first two come in this order:

1. **How it should explain things** — `plain` (*по-простому*) or `normal`
   (*обычный*), with `normal` marked as the built-in default.
2. **Which mode it should start in** when the arguments do not say — the four
   are shown with a line each, `semi` marked as the built-in default — asked in
   the register you just chose.

The register comes first so that the one user who most needs plain words meets
the mode table already in them. If that first run already named a register or a
mode, the question about it is instead whether to pin it. Both questions are
asked in `full` too: they are about the tool, not the project, and they are
asked once in a project's lifetime.

A third question, **the models**, is asked once per project and host: on the
first run right after the two above, and again the first time a different host
runs in the same project, or when a pinned model is one the host no longer
offers. Its options are built from the models your host reports at run time —
`session/session`, `session/next` (recommended), `session/cheapest`, or your
own `<strong>/<standard>` pair — and on a host that cannot choose a model per
subagent (Gemini CLI today, and dsh unless the session enables subagent model
selection) it is not asked at all. It is asked in `full` too.

The answers go to `<project>/.maestro/config.json`, which is **not** part of
the bundle:

```json
{
  "configVersion": 1,
  "mode": "full",
  "explain": "plain",
  "models": { "claude-code": { "strong": "session", "standard": "sonnet" } }
}
```

`models` holds one pin per host. It is the one key a later run changes: the
helper (`node .maestro/sync.mts --config-models --host <id>`) merges a host's
pin into the existing file and keeps every other key as it was. A
`"language": "ru"` or `"en"` key may be added by hand; the skill reads it and
never writes it. The full precedence is in [the dials specification](spec/dials.md).

That location is the point. `npx skills update` overwrites every file it
installed — verified: a stale bundle updated in place had eleven of its files
replaced — so a default stored inside the skill would be erased by the next
update, silently, in the middle of a project. Beside the runs it survives both
updating and reinstalling.

They are asked once per project and never again; the file existing is what
records that they were asked. `"mode": null` or `"explain": null` is a user who
was asked and chose not to pin that one. To change an answer later, edit the file — every announcement names its
path, so there is nothing to look up.

## For Codex and Gemini CLI

The same bundle, a different target convention. The agent is selected by name:

```bash
npx skills add /path/to/maestro -s maestro -a codex -y --copy
npx skills add /path/to/maestro -s maestro -a gemini-cli -y --copy
```

Scout installs the same way under `-s scout`; neither host has run it.

Two things are worth knowing before either command is run. The Gemini agent is
called **`gemini-cli`**, not `gemini`; the shorter name is rejected with a list
of valid agents. And both of them install to the **same** directory:

```text
●  Selected 1 skill: maestro
│    copy → Codex            │
◇  Installation complete
│  ✓ maestro (copied)
│    → ./.agents/skills/maestro
```

```text
●  Selected 1 skill: maestro
│    copy → Gemini CLI       │
◇  Installation complete
│  ✓ maestro (copied)
│    → ./.agents/skills/maestro
```

Verified on 2026-08-19; `diff -r` against `skills/maestro` reports no difference
for either. Installing under two agents in one directory therefore means the
second copy replaces the first — which is fine, because it is the same bundle,
and worth knowing before it looks like one of them failed.

**Installing is not support.** It proves the skills directory and nothing else.
What each host does about subagent fan-out, context isolation and worktrees — and
what a run does when one of those is missing — is in
[the hosts specification](spec/hosts.md), where both rows still read *unverified*
until complete successful client-specific runs are established. Partial Codex
CLI runs have been attempted; Gemini verification is unchanged.

## Codex CLI And App

Both clients use the same bundle and native runtime recipe. Codex discovers
repository skills under `.agents/skills` and supports symlinked skill folders;
see [official skill documentation](https://learn.chatgpt.com/docs/build-skills).
From this development checkout, `npm run link` provides the canonical link.
For another target, the copy command above selects `-a codex`; verify that
`<target>/.agents/skills/maestro/SKILL.md` exists and compare the bundle with
`diff -r`. Refuse or rename an existing user-owned directory before installing;
do not silently replace it.

Start Codex in the target directory (open that project in the app) and invoke:

```text
$maestro Build a notes page with local saving.
```

Typing `$maestro` is the only way in. The bundle's `agents/openai.yaml` sets
`policy.allow_implicit_invocation: false`, so Codex does not start the skill on
its own. Keep that file when copying the bundle by hand.

There is no need to supply `SKILL.md` to the prompt. Supporting files resolve
relative to the installed skill, including `references/codex.md`, prompts,
`tools/sync.mts`, the complete `tools/runtime/` tree and the dashboard asset. If a changed skill does not appear,
restart the client. Avoid keeping legacy and canonical copies with the same
name: duplicate skill names can appear separately in the selector.

Maestro explicitly requests [native subagents](https://learn.chatgpt.com/docs/agent-configuration/subagents).
Preflight inspects exposed tools and probes a fresh child and its final return.
With `fork_turns`, every dispatch explicitly selects `"none"`; with another
schema it requires the documented fresh-context mechanism. Missing concurrency
or worktrees narrows editing waves to one and readers continue sequentially.
Missing fresh contexts or returns leaves affected gates pending. Readers get
only their role prompt and allowed inputs, with the specification withheld
from blind acceptance. Filesystem visibility is recorded separately.

Executors use absolute owned workspaces and explicit shell cwd. The coordinator
integrates work and publishes state through the bundled TypeScript helper. Relay
its dashboard URL; if opening fails, open that local URL yourself. A visible
dashboard does not prove browser verification of the built app: missing required
UI evidence keeps its obligations incomplete. `--no-open` accommodates clients
with their own pane and unattended checks; `--reopen` recovers the dashboard.

**Git must be writable from the session.** Under Codex CLI 0.163.0's
`workspace-write` sandbox, `git status` works but a write to `.git` is refused
with `Operation not permitted`, as the
[git write probe record](parity-verification.md#git-write-probe--2026-12-06)
shows. Maestro's preflight proves the write before the briefing and stops there
on that refusal, quoting git. To let a run commit, start Codex with a sandbox or
approval setting that lets the session write the repository's git directory.
That is your choice to make: a run never turns the sandbox off or escalates its
own permissions to get past the refusal.

CLI and app support remain **unverified** until each has complete brief-to-report
evidence. Consult the [current execution record](parity-verification.md#codex-compatibility-checkpoint--2026-09-30)
for what was actually run. Scout and Gemini execution support are outside this
compatibility change.

## DeepSeek Harness (dsh)

[DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) discovers
project skills in `<project>/.agents/skills`, the directory Codex and Gemini CLI
install into, so one copy serves all three. The skills CLI has no `dsh` agent:
`-a dsh` is rejected with the list of valid agents. Its `universal` agent
writes exactly that directory:

```bash
npx skills add /path/to/maestro -s maestro -a universal -y --copy
```

```text
■  Invalid agents: dsh
◇  Installed 1 skill
│  ✓ maestro (copied)
│    → ./.agents/skills/maestro
```

**Verified 2026-10-20** with skills CLI 1.7.4 in an empty git project: `-a dsh`
was refused, `-a universal` copied the bundle to `./.agents/skills/maestro`,
and `diff -r` against `skills/maestro` reported no difference. Copying
`skills/maestro` to `<project>/.agents/skills/maestro` by hand is the same
install. dsh itself was not run for this record.

Open the project as the session's workspace and start a run with `/maestro` in
the composer:

```text
/maestro Build a notes page with local saving.
```

That token is the only way in. dsh reads `disable-model-invocation: true` from
`SKILL.md` and keeps the skill out of the model's catalog, so it never starts on
its own. Supporting files resolve against the base directory dsh prints with the
skill, including `references/dsh.md`, the prompts, `tools/sync.mts`, the
`tools/runtime/` tree and the dashboard asset, which opens in your system browser
beside dsh's own Web UI.

Two dsh settings decide what a run can spend, and Maestro writes neither:

- **Subagent model selection** is off by default. With it off, every subagent
  runs on the session's model and the models question is not asked. Turn it on
  in dsh before the session starts if you want `strong` and `standard` work on
  different models. A pin then names routes, `<provider>:<model>`, as
  `list_subagent_models` reports them.
- **The experimental Git Worktrees bundle** is not needed. The coordinator runs
  `git worktree add` itself; if dsh's sandbox refuses that, editing waves narrow
  to one таск and the readers still run one after another.

Preflight checks that the `subagent` tool gives a child a fresh context, sends a
canary child and matches its completion notice before any gate relies on it.
`subagent_fork` is never used: it hands the child this conversation, which is
what a blind reader must not see.

dsh is a developer preview and its row in [the hosts specification](spec/hosts.md)
reads *unverified*: the recipe was written from its documentation, and no run has
gone from бриф to отчёт there. Neither optional
guard ships for it; see [the git guard](#optional-a-guard-against-destructive-git)
and [the stop guard](#optional-a-guard-against-a-silent-stop).

## Developing against the checkout

To run the skill from the repository while working on it, link it into the local
agent directories instead of installing a copy:

```bash
npm run link      # link Maestro into .claude/skills, .agents/skills and .gemini/skills
npm run unlink    # remove those symlinks
```

`link-local.ts` links Maestro only. Scout has no run behind it yet, and giving it
a symlink into three agent directories before one exists would put it in front of
a session that did not ask for it.

Verified on 2026-09-30: twelve real-directory regressions pass, including the
literal `.agents/skills/maestro` destination, relocation, idempotent link/unlink,
shared-destination deduplication and existing-directory refusal. `npm run link`
created all three owned relative links in this checkout. It creates no legacy
`.codex/skills/maestro` copy and does not remove user-owned legacy installations.

Only the owned `maestro` entries are ignored. The rest of `.agents/` remains
trackable because it contains project tooling. Real directories are refused
on both linking and unlinking.

## Checking the repository

```bash
npm run check     # everything below, in this order
```

| Command | Checks |
|---|---|
| `npm run typecheck` | `tsc --noEmit` over every script |
| `npm run spec` | Maestro's behavior specification does not contradict itself |
| `npm run spec:scout` | Scout's does not either, and its declared tables exist |
| `npm run bundle` | frontmatter, links, phase boundaries, reachable prompts, and declared completion procedure scaffolding |
| `npm run bundle:scout` | the same over Scout, whose steps live in `steps/` |
| `npm run dashboard` | the dashboard asset's regions, labels and pure logic |
| `npm run state` | `docs/spec/state-contract.md` and the shipped `tools/runtime/state/contract.mts` still agree |
| `npm run hosts` | every host capability that degrades is probed in preflight and spent in a phase |
| `npm run doors` | every door into the repair phase is listed there and opened by some phase |
| `npm run dials` | the mode set and its built-in default agree across spec, phase and `SKILL.md` |
| `npm run readers` | each independent reader — every gate reader and the standards reader — declares both given and withheld inputs from `docs/spec/gates.md`, and the places the standards reader's documents are gathered from are named alike in phase 6, the spec and the brief |
| `npm run report` | the отчёт's sections are the same names in the same order in the acceptance phase and the specification, and no file states their count |
| `npm run view` | `SKILL.md` states the view boundary, every prompt carries it, and only preflight opens a page |
| `npm run test` | the checkers' own tests |
| `npm run parity:browser` | separate required real-browser pointer suite; unavailable exits 2 |
| `npm run parity:workflow` | separate required independent agent evaluation; unavailable exits 2 |
| `npm run parity:workflow:prepare` | isolated preparation for that evaluation only, no agent execution credit |
| `npm run completion:workflow` | provider-neutral completion evaluation with explicit authorized adapter; unconfigured/unavailable exits 2 |
| `npm run completion:workflow:prepare` | isolated target preparation only, no agent execution credit |

`npm run metrics -- <project>/.maestro` measures a finished run and closes with
a retrospective for whoever maintains Maestro. It is not part of
`npm run check`, because this repository contains no run for it to measure.

`npm run metrics:cost -- <project>` measures what a run cost from the host's
own log: Claude Code's transcripts under
`~/.claude/projects/<project path with every non-alphanumeric character as ->`
(or `$CLAUDE_CONFIG_DIR`, or `--log-dir`), joined with the run's `state.js` and
with git. Beside each executor's changed lines it prints the plan's estimate
for that таск (`tasks[].estimatedLines`), and one line compares the two over
the run. A spec or plan writer (`maestro:spec-producer`, `maestro:plan-producer`)
is its own role, `producer`, with its calls and peak context listed: a writer
is meant to live for one gate round, so one with hundreds of calls and a
context near a million tokens was kept across rounds. It prints aggregates only and writes nothing except to `--out`. Claude
Code deletes transcripts after `cleanupPeriodDays`, 30 days by default, so
measure a run within that. Other hosts answer `not supported`. It is not part of
`npm run check` either; its tests are.

Individual checks are documented in [the specification README](spec/README.md).
The [parity verification record](parity-verification.md) names the separate
browser and workflow prerequisites and the current execution limits.

## Completion Prerequisites

New runs use contract 5/verification 2. Source auditing and repeated-repair
diagnosis need actual fresh independent contexts and returned identities. If a
host cannot provide them, affected gates remain pending. Readiness checks follow
the request: clean startup/restart for runnable persistent apps, actual promised
integrations, and proportional output checks for non-UI work. Sandbox evidence
establishes sandbox behavior only.

Selected controls need an owned disposable copy and unchanged oracle. Neither
`sync.mts` nor the dashboard executes project checks. The TypeScript helper uses
only Node built-ins and its bundled modules; browser and agent clients are external prerequisites and
are never installed by the evaluation commands. Historical states are readable;
explicit resume must reconstruct actual v5 guarantees instead of inferring them
from prior completion.

## Verification Checkpoint

The Node runtime migration is recorded in the
[runtime migration checkpoint](parity-verification.md#node-runtime-migration-checkpoint--2026-09-30).
The Python results below are historical checkpoints before that replacement.

The Codex compatibility work in the unrestricted 2026-09-30 environment passed
`npm run check`: 739 tests, zero failures, zero skips, with Python 3.14.7 actually
executing the helper integration tests. This supersedes the environment limit
in the historical checkpoint below for the pre-migration revision. It does not
establish complete CLI/app workflow support. Fresh CLI `$maestro` runs from a
copy and a corrected development link loaded the skill and returned independent
children, but both hit their 15-minute deadlines before acceptance/report/memory.
The app has no separate execution evidence. See the parity record for details.


The earlier 2026-09-30 implementation checkpoint passed `npm run check` with 725 tests,
zero failures and zero skips, including actual copied-helper Python subprocesses.
The separate real-browser suite also passed. Actual agent workflow acceptance is
still pending. After the latest stage-clock and transcript corrections, the
managed environment ran 727 tests: 691 passed and 36 viewer/publication tests
failed because local port operations were prohibited. Types, validators and the
new regression checks passed. The full check remains unestablished in this
environment; see the execution checkpoint in the parity verification record.

## See Also

- [Dashboard](dashboard.md)
- [Parity Verification](parity-verification.md)
