# Hosts

A прогон runs inside an agent host. This document says what it needs from one,
what it does when the host does not provide it, and how a host's row here is
allowed to be filled in.

The rule underneath all of it: **a missing capability degrades the wave, never a
gate.** Every check in [`gates.md`](gates.md) is a question about the user's own
words, and no host is a reason not to ask one. What a weaker host costs is
parallelism, isolation and convenience — not correctness, and never silently.

## The Capabilities

| Capability | What a прогон uses it for | Degrades | Without it |
|---|---|---|---|
| subagent fan-out | one executor per таск, the source audit before G1, the independent reader at G2, the reviewer, the blind reader at G4 | yes | waves narrow to one таск; the readers still run, one after another, in fresh contexts |
| context isolation | keeping `spec.md` away from an executor and the манифест away from a reviewer | no | **this one does not degrade.** A host that cannot give a reader a context without the specification cannot run G2 or G4 honestly, and the прогон says so and stops |
| worktree isolation | two таски of one wave editing the project at once | yes | waves narrow to one таск, which is what a wave of one already does |
| a skills directory | installing the bundle at all | no | the host is not supported |
| file writes | `.maestro/`, the project code, the memory file | no | the host is not supported |
| version control | one commit per finished таск with its `Maestro-Run:` and `Requirements:` trailers, the history the review phase reads, and the closing commit preflight finds the last closure by | yes | offered at the first step of a new прогон ([`dials.md`](dials.md), *Version Control, Before Any Question*); declined or impossible, the прогон runs and says in the announcement that it cannot commit and that every wave is one таск wide; the review phase reads the working tree instead of a diff, and says that it did; the memory run makes no closing commit and says so once; a resume's commit check has no history to read, reports `unavailable`, and resets nothing; a repository git will read but not write is not a degradation: preflight stops before the briefing (see **Version control is established by a write**, below) |
| model per subagent | the models dial | yes | the models question is not asked, every субагент runs on the session's model, and the announcement says so |
| browser verification | real pointer/keyboard and rendered-state checks on the integrated local app | yes | affected required UI checks are unavailable and their requirements incomplete; unrelated checks continue, but completion cannot be claimed |
| ordered tool calls | landing a таск and starting the next in two messages, the steps of each sent together in order ([`phases.md`](phases.md), *What Shares A Message*) | yes | every step is its own message: the commit, then `--publish --land`, then the `running` publish, then the launches. More messages per landing; `--land` still verifies `HEAD`, and nothing is skipped |

Two of those rows are absolute and the rest are adjustments. A host that cannot
withhold a document from a reader is a host that cannot run the two gates the
whole design is built around, and a host that cannot write files has nowhere to
put a прогон.

**A degrading capability is established by trying it, on every host, including
the one v1 was written against.** The three of them are separate answers: the
first end-to-end прогон committed happily and could not raise a worktree, on a
host whose documentation lists both. A capability read off the host's name is a
capability discovered missing halfway through a wave, which is the one point at
which it costs something.

**Version control is established by a write.** Reading a repository and
writing to it are two answers, and `git status` gives only the first: a
read-only git directory, an `index.lock` the прогон cannot create, or a
sandbox that refuses writes outside the working tree all pass it. So once the
run directory and the first state exist, preflight runs
`git add --dry-run --force -- .maestro/<dir>/manifest.md`. `add` takes the
index lock even in a dry run; the path is the run's own; `--force` keeps a
project that ignores `.maestro/` from failing for a reason that is not a
write; nothing is staged and the index keeps its bytes. `git update-index
--refresh` was rejected: it locks only when the index changed, so it can pass
a git directory nobody can write. Its blind spot: the lock lives in the git
directory, so a repository whose `objects/` or `refs/` alone is read-only
passes, and the first landing meets the refusal instead.

Unlike the other degrading capabilities, a refusal here **stops** the прогон,
in every mode, with `interruptedAt`, git's first `fatal:` line quoted and
what the user can change. The user chose commits at the dials phase, and every
rollback point, the landing check and the resume commit check depend on one; a
прогон that silently fell back to no commits would trade that choice away
without asking. With no repository at all the probe does not run, and the row
above degrades as before. A commit git refuses later in the прогон is an
`environment` defect, not the таск's (*Commits* in [`phases.md`](phases.md)).

**Ordered tool calls are established the same way, on the fan-out probe.** In one
message, a shell call writes a marker file under the system temporary directory
after a 20-second delay, and the fan-out probe's subagent, sent after it, is
asked for that file's content. The content the shell wrote means the calls ran
in order; an absent or unreadable file, or no answer, is a **no**. Its blind
spot: a host that ran the two side by side, with a subagent that took longer
than the delay to read, passes.

A degradation therefore has two homes and they are checked against each other:
preflight establishes the capability, and the phase that spends it says what
its absence costs. `npm run hosts` fails when a row here degrades and no phase
file carries the matching rule, which is how the rule stopped living only in a
reference the прогон does not open.

For reference-preserving work, preflight probes the actual browser automation
available in this run. Headless execution and user-visible viewing are separate
capabilities. An authorized headless browser may exercise pointer, focus, and
layout without taking over the user's screen; it does not authorize taking over
an unrelated server or running destructive reference flows. A host name,
localhost address, or successful static fetch does not establish interaction
capability. Record the tool and browser identity used, or the concrete missing
capability. A missing mandatory browser leaves affected checks unavailable and
their requirements incomplete; it cannot satisfy G4 or a completion claim.

## Degradation Is Announced

Preflight resolves the host and states what it found, in the same block that
states the dials. A capability the host does not provide is named there, with
what it costs, **before the first stage begins**.

A прогон that quietly ran its таски one at a time because the host had no fan-out
looks exactly like a прогон whose plan cut one таск. The difference matters when
somebody later asks why it took an afternoon, and the announcement is the only
place it can be recorded cheaply.

## Filling In A Host

| Host | Status |
|---|---|
| Claude Code | supported. The capability set above is what v1 was written against, with two measured exceptions, both of the host's **own** worktrees and neither of `git worktree add`, which is what a прогон uses. They start from the remote's default branch rather than the local `HEAD`, and they are unavailable when the session began outside a git repository, because the host settles that question at session start and a later `git init` does not reopen it (both probed 2026-12-23, Claude Code 2.1.357). Committing is unaffected. A прогон that initialises the repository at its first step therefore goes on in the same session: three such sessions each built and landed a parallel wave and a second one on top of it (2026-12-23, [`parity-verification.md`](../parity-verification.md), *A Wave After `git init`*). Ordered tool calls are expected: the harness runs a call that changes state alone, in the order sent, before the calls after it — and the preflight probe still settles it per прогон |
| Codex CLI | **unverified** — partial runs have been attempted; no complete successful brief-to-report run is established |
| Codex app | **unverified** — requires separate discovery and complete-run evidence; CLI evidence does not establish app support |
| Gemini CLI | **unverified** — the bundle installs, and no прогон has been run on it. It has no model per subagent: a subagent's model is fixed in its definition file or `settings.json`, so the models dial degrades there |
| DeepSeek Harness (dsh) | **unverified** — mapped from its repository documentation (`deepseek-ai/deepseek-harness`, read 2026-10-20, a developer preview that announces breaking changes); the bundle has not been installed there and no прогон has been run on it. Two degradations are expected by default: the models dial, because subagent model selection is off unless the session enables it, and worktree isolation whenever its sandbox refuses the coordinator's own `git worktree` |

On every host but Claude Code, ordered tool calls are not established until the
preflight probe answers; nothing in a host's documentation settles them.

A row moves from *unverified* to *supported* when a прогон has been run on that
host from бриф to отчёт, and its degradations have been written into the table
above. Not when the documentation of the host says a capability exists, and not
when the bundle installs — installing proves the skills directory and nothing
else.

This is the same rule the install page applies to its own commands: a command
whose output has been recorded is verified, and one that has only been read about
is marked as unrun. A host list that grows by reading release notes is a
compatibility claim, and this project makes one host at a time instead.

## Where Each Host Lists Its Models

The models dial offers only names the host reports at run time, so this table
records where each host reports them, never which names. The dials phase reads
the list from there; a token is a dial only when both halves are on it. The
same rows are mirrored in `phases/0-dials.md`, and `npm run hosts` holds both
tables to the host ids of the memory module.

| Host id | Model list | Effort | Never pass |
|---|---|---|---|
| `claude-code` | the `model` parameter's values in the subagent tool's schema | the `effort` parameter, when the schema carries one | — (the `model` parameter takes precedence over an agent definition's model) |
| `codex` | the `<model_catalog>` in `spawn_agent`'s description (source tag `rust-v0.161.0`, read 2026-10-09) | `reasoning_effort` | `agent_type` — a role file's model overrides any value passed on the spawn |
| `gemini-cli` | none per dispatch: a subagent's model is fixed in its definition file or `settings.json` (documentation read 2026-10-11) | — | — |
| `dsh` | `list_subagent_models` and the `provider`/`model` fields of the `subagent` tool, present only when the session enables subagent model selection, which is off by default (documentation read 2026-10-20). A route is the pair, so each dial half is written `<provider>:<model>` and split at the first `:` | `reasoning_effort` | `agent_preset` — a preset brings its own persona and tools, which the role prompt must not compete with |

**Effort is passed equal to the session's** wherever the host takes it and the
session's effort is known. When it is not, none is passed, and the announcement
says that `standard` таски run at that model's default effort: a model named
without an effort falls back to its own default and would quietly lower a
`high` session, and saying so is the honest half when it cannot be prevented.

**Preflight's probe confirms it.** The fan-out probe is dispatched on the
`standard` model. When the host or the returned agent names a model other than
the one requested, that is one chat line and one `debt.assumptions` entry,
`models: requested <x> for <role>, host reported <y>`. Writing a host agent file
to work around a host — `.gemini/agents/*.md`, a Codex role file — would edit
the user's project or settings outside S5, which is why Gemini CLI degrades
instead.

## Instruction File At Session Start

The memory phase writes its block into a file the next session will actually
load, and which file that is depends on the host. Each host's own documentation
was read for this table. That makes it a documented fact, and it does not move
any host's status above: a row here says what the host promises to load, not
that a прогон has run on it.

| Host id | Host | Loads at session start | Creates | Evidence |
|---|---|---|---|---|
| `claude-code` | Claude Code | `CLAUDE.md`, `.claude/CLAUDE.md`, `CLAUDE.local.md`; else `AGENTS.md` | `CLAUDE.md` | host documentation, https://code.claude.com/docs/en/memory, read 2026-10-04 |
| `codex` | Codex CLI and Codex app | `AGENTS.override.md`; else `AGENTS.md` | `AGENTS.md` | host documentation, https://learn.chatgpt.com/docs/agent-configuration/agents-md, read 2026-10-04 |
| `gemini-cli` | Gemini CLI | `GEMINI.md` | `GEMINI.md` | host documentation, https://geminicli.com/docs/cli/gemini-md/, read 2026-10-04 |
| `dsh` | DeepSeek Harness | `AGENTS.md`, `CLAUDE.md`, `AGENTS.local.md`, `CLAUDE.local.md` | `AGENTS.md` | host documentation, https://github.com/deepseek-ai/deepseek-harness/blob/master/packages/context/agent-instructions/README.md, read 2026-10-20 |

How to read the third column: each `;`-separated group outranks the ones after
it, and the host loads the first group that has any file in the project root.
So Claude Code reads `AGENTS.md` only when none of the three `CLAUDE` files
exists. Since Claude Code v2.1.277 it does this without an import. Codex reads
`AGENTS.md` only when there is no `AGENTS.override.md` beside it. dsh has one
group and loads every file of it that exists, rendering identical texts once,
so its `CLAUDE.md` is read beside `AGENTS.md`, never instead of it.

Files the hosts load that are never written into:

- `CLAUDE.local.md` and dsh's `AGENTS.local.md` are personal overlays and
  kept out of version control.
- `AGENTS.override.md` exists to outrank the team's file.
- Gemini CLI's file name, Codex's fallback names and dsh's candidate names can
  be changed in the user's settings.

The table records each host's default. A project that changed it is not
detected, and the write reports `loadedByHost` from the default alone.

**Which file the memory phase writes**:

1. the file that already carries the прогон's block;
2. otherwise, the first file the host loads that exists and may be written;
3. otherwise, any other existing file from the table, in the order `AGENTS.md`,
   `CLAUDE.md`, `.claude/CLAUDE.md`, `GEMINI.md`;
4. only when none exists, the file in the `Creates` column.

A project never gains a second memory file because the host changed. When step 3
picks a file the host does not load, the прогон says so to the user. The same
block in two files is a stop, never a choice. `npm run hosts` holds this table
and `MEMORY_FILES_BY_HOST` in `tools/runtime/memory.mts` to each other.

## Who Starts The Skill

Only the user. A прогон opens a dashboard and asks questions at once, so a model
that starts one because a request looked like a build costs the user a прогон
they did not ask for. Each host is told in its own file, and `bundle-integrity`
refuses a bundle that tells one host and not the other.

| Host id | Declaration | File | Evidence |
|---|---|---|---|
| `claude-code` | `disable-model-invocation: true` | `SKILL.md` frontmatter | host documentation, https://code.claude.com/docs/en/skills, read 2026-10-04: `/maestro` still works, and the skill is no longer loaded into the model's context |
| `codex` | `policy.allow_implicit_invocation: false` | `agents/openai.yaml` | host documentation, https://developers.openai.com/codex/skills, read 2026-10-04: explicit `$maestro` still works |
| `gemini-cli` | none documented | — | the skill may start implicitly there; nothing is declared, because nothing documented exists to declare |
| `dsh` | `disable-model-invocation: true` | `SKILL.md` frontmatter | host documentation, https://github.com/deepseek-ai/deepseek-harness/blob/master/packages/skill/tool-skill/README.md, read 2026-10-20: a `/maestro` token in the user's message "is the sole entry point for `disable-model-invocation` skills, which the catalog and the `skill` tool never expose" |

The `description` still matters with implicit start switched off. It is what a
host shows in its skill list and what the user reads when choosing, and on any
host that still loads it, it is resident on every turn. It carries trigger
conditions only.

## Independent Returns And Evaluation

Probe a real fresh-context dispatch and wait for its return before using source
audit or repeat-repair diagnosis. Missing dispatch/return capability leaves the
audit/diagnosis incomplete; the coordinator cannot impersonate the reader.
A host must report actual model/tool identity and bounded child inputs.
Less capable-model evaluation requires an explicitly available authorized model
configuration; a stronger model's result is not evidence for that configuration.
Evaluation adapters invoke caller-supplied argv without shell interpolation and
probe filesystem, fresh context, identity and needed browser capability.
Unconfigured/unsupported adapters report unavailable without installing clients,
inventing credentials or changing the default model. Three fresh runs of one
representative scenario are a recorded sample, never a reliability guarantee.

<!-- maestro:codex:contract -->
## Shared Codex Execution Contract

Codex CLI and the app use the same self-contained bundle, discovered from
`.agents/skills/maestro` (copy or relative symlink) and invoked as `$maestro`.
Resolve assets, prompts, references and the TypeScript helper relative to the
installed skill, never relative to this repository. The runtime recipe is
`skills/maestro/references/codex.md`, opened on demand by preflight and dispatch
sites. It is coordinator guidance and never part of a blind reader's handoff.

This skill explicitly requests native delegation for its independent roles.
Use only the tools and argument schema exposed in the actual session. Where
`fork_turns` exists, set it to `"none"`; its inherited default is forbidden.
Otherwise require the host's documented fresh-context mechanism and observe a
real child return before relying on it. Missing fresh context or return support
stops the affected independent operation with its gate pending. No coordinator
summary, subprocess agent, credential fallback or invented receipt replaces it.

Hand over the full role prompt and exactly its allowed inputs, using absolute
artifact paths. Do not include the resident router, phase files, coordinator
history or previous findings. G4 additionally withholds specification, plan,
tasks, review notes and original brief text. Extract only the dated additions
from the brief before handing them over. Prompt withholding does not establish
filesystem isolation: report observable read access separately and require
readers to avoid every withheld artifact even when it is visible on disk.

Record native dispatch, child and returned identities from actual tool results.
Match each final result to its child before using it. Wait or message through
the session's native operations, with at most two retries of a failed dispatch
or return operation; exhaustion leaves the operation incomplete. A retry never
changes the role's input boundary. Opaque envelopes or missing read observations
remain evidence limitations; do not claim exact input visibility from a child's
self-report or synthesize a receipt/model identity.

Pass `model` from the run state's `models` for the dispatch's tier, none for
`session`, and `reasoning_effort` equal to the session's. Never pass
`agent_type`: a role file's model overrides the value passed on the spawn, and
the tier would be lost without a word. `references/codex.md` declares the three
as `model`, `reasoning_effort` and `agent_type` rules.

Executors alone write project code. Each handoff names an absolute workspace,
owned files and explicit cwd for every shell call. Concurrent editing requires
observed native concurrency and actual separate git worktrees, created by the
coordinator from the current `HEAD` and integrated by it. Before integration check ownership, result and
commit; preserve other edits and report conflicts. Without either capability,
use one editing task per wave and dispatch fresh readers sequentially.
Only the coordinator publishes state via the bundled `sync.mts` and owns the
visible dashboard. Browser checks use an owned separate headless surface;
missing required UI capability keeps obligations incomplete. Opener failure
alone preserves the run and yields the dashboard address/file and a visibility
limitation. Read-only targets or failed discovery prevent build.

Log INFO capability probes, dispatch/return identities and integration results;
WARN missing tools, opaque inputs or visibility; ERROR isolation/return failure.
Use existing capability, verification and outcome records without changing the
state contract, adding a writer, or persisting source text or secrets in logs.
An enabled tool is only a candidate capability; a successful probe is observed
capability; only a complete client-specific run establishes verified support.

<!-- maestro:dsh:contract -->
## Shared dsh Execution Contract

DeepSeek Harness discovers the same self-contained bundle in
`.agents/skills/maestro`, the directory Codex and Gemini CLI install into, and
starts it only from a `/maestro` token in the user's own message. Resolve
assets, prompts, references and the TypeScript helper against the base directory
the host prints with the skill. The runtime recipe is
`skills/maestro/references/dsh.md`, opened on demand by preflight and dispatch
sites. It is coordinator guidance and never part of a blind reader's handoff.
It was written from the host's documentation, read 2026-10-20 from a developer
preview, so every rule in it is checked by a probe before it is spent.

Dispatch every independent role through the `subagent` tool whose description
says the child does not share this conversation's context, and never through
`subagent_fork`, which inherits it. A tool name proves nothing: a composition
may rename the tool or bind it to a forking provider, so preflight reads the
wording **and** sends a canary child before relying on it. Never pass
`agent_preset`. Never reuse a child for another role or a retry through
`send_message`; a retry is a new `subagent` call with the same inputs, at most
two of them. Missing fresh context or return support stops the affected
independent operation with its gate pending.

Hand over the full role prompt and exactly its allowed inputs, with absolute
artifact paths, as on every host. `subagent` returns a child id at once and the
final answer arrives in the runtime's completion notice for that id. Match each
notice to its child before using it, and end the turn while waiting is all that
is left rather than sleeping or polling. A child's self-report does not
establish what it could read.

Pass `provider` and `model` from the run state's `models` for the dispatch's
tier, split at the first `:` of the half, none for `session`, and
`reasoning_effort` equal to the session's. Both fields exist only when the
session enabled subagent model selection; without them the models dial degrades
as the capability table says, and the prompt never asks the user to change a
host setting mid-прогон.

Executors alone write project code. Concurrent editing requires observed
concurrency and real git worktrees, which the coordinator creates itself with
`git worktree add` from the current `HEAD` and hands to the child as `cwd`, an
absolute path. Never
call `create_worktree`: it moves the calling session into the new checkout, and
the coordinator's directory is the run's. A sandbox that refuses the worktree
narrows editing waves to one таск. Only the coordinator publishes state via the
bundled `sync.mts`. The dashboard opens in the system browser, beside the
host's own Web UI and never in place of it.

Log INFO capability probes, dispatch/return identities and integration results;
WARN missing tools, a disabled model selection or a refused worktree; ERROR
isolation/return failure. An enabled tool is only a candidate capability; a
successful probe is observed capability; only a complete run establishes
verified support.

## Installed Runtime Prerequisite

Maestro requires Node.js 22.18+ with native TypeScript stripping actually
enabled. Preflight executes an erasable `.mts` capability probe; a version
string alone is insufficient. Missing or disabled capability stops before
state publication, names the prerequisite and never installs it automatically.
Copy `tools/sync.mts` and the complete `tools/runtime/` tree into `.maestro/`
alongside the dashboard, retaining run state and viewer/opened records. Verify
the replacement before removing the obsolete copied helper. No target build,
npm install, TS compiler, loader, Python or external network is needed after
installation. Local loopback HTTP remains available. The one outbound request
is optional: preflight's update check makes a single GET of the published
`SKILL.md` with a 2-second timeout, sends nothing about the user, the project
or the прогон, is silent when it fails, and is off under
`MAESTRO_NO_UPDATE_CHECK=1`. Scout gains no runtime.

## Optional Git Guard

`tools/guard-git.mts` is a `PreToolUse` hook shipped for Claude Code only. It
refuses the destructive git commands listed in [`safety.md`](safety.md) under
S4's raise. Nothing equivalent is shipped for Codex CLI, the Codex app, dsh or
Gemini CLI, and on those hosts the prose rule is the floor. This states what
the bundle ships, not what those hosts could support.

The guard is not a capability a прогон spends, so it has no row in the table
above and no probe or degrade marker. Preflight neither probes for it nor
copies it into `.maestro/`; it runs from the installed skill directory, and
only when the user has wired it. Installing it is described in
[`docs/install.md`](../install.md#optional-a-guard-against-destructive-git).

## Optional Stop Guard

`tools/guard-stop.mts` is a `Stop` hook, also shipped for Claude Code only and
on the same terms: no probe, no marker, no row in the table above, never copied
into `.maestro/`, named by no bundle file, wired by the user alone. It raises
one rule of `SKILL.md` › *Asking A Question*, that a turn which is not a
question is not a stop.

It blocks a stop only when the прогон is open, carries neither `awaiting` nor
`interruptedAt`, nothing runs in the background, and the session's transcript
shows a `sync.mts` call under the прогон's holder token that succeeded.
**Every doubt is silence**: an unreadable payload, state or transcript lets the
turn end, and so does a contract below 9, whose `awaiting` could not name every
stop. It never exits 2, which this repository uses for unreadable input and
which Claude Code reads from a `Stop` hook as a block.

It is a help and not a safeguard. It asks once per stop, does not run on a user
interrupt, and the host ends the turn after eight blocks in a row whatever the
hook says. On every other host, and without the hook, the prose rule is the
whole of it. Installing it, and what was verified, is in
[`docs/install.md`](../install.md#optional-a-guard-against-a-silent-stop).
