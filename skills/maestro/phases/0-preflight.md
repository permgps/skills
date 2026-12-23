# Phase 0b — Preflight

Publish grounded obligations/checks in Spec and ownership/prerequisites in Plan before a passed G3. Resume, reopening and coverage repair correct missing graph entries before affected work; do not invent historical executions. The installed publisher shares the G3 graph checks. Authorized failed-G3 continuation retains its failed verdict.

Before any product/test repair dispatch, read and follow **Durable repair dispatch** in [verification procedures](../references/verification-procedures.md). Publish the reservation and dispatch receipt before invocation; pending work consumes budget. Settle the actual RA/check/evidence return before task advancement. On resume/reopen, reconcile pending entries and missing legacy accounting; never reset them.

Before discarding a workspace, follow **Durable import before workspace cleanup** and **Preserve reusable tools** in [verification procedures](../references/verification-procedures.md). Require the successful import/publication receipt. On resume verify declared replay bytes with `--project`; missing replay is unavailable. `_orchestrator/` is coordinator-only; blind readers receive none of it.

Read after the dials are resolved. Prepare the place the прогон will write to,
create its state, and show the announcement. No requirement is read here and no
question about the бриф is asked.

## Steps

### 1. Check the repository

- If the working tree is dirty, say so and ask whether to continue. Maestro
  writes into `.maestro/` and, later, executors write project code; starting on
  top of uncommitted work makes it impossible to tell afterwards what the прогон
  did.
- In `full` mode do not ask: state that the tree was dirty at the start and
  continue. It is a question about consequence only if something is about to be
  overwritten, and nothing here overwrites.
- Version control was settled by the dials phase's first step, which offered
  to initialise a repository before anything else was asked. Carry its answer.
  When the прогон goes on without one, step 6 says so.

### 1b. Resolve the host

<!-- maestro:codex:preflight -->
On Codex CLI or app, identify actual exposed native delegation tools, open
[the Codex recipe](../references/codex.md), and perform its real fresh child/return
probe before independent work. Inspect the current schema; an enabled tool
alone is not observed capability. Record identities and limits in existing
records. Missing fresh context/return leaves the affected gates pending.

<!-- maestro:dsh:preflight -->
On DeepSeek Harness (dsh), open [the dsh recipe](../references/dsh.md) and run
its probe: the `subagent` wording, a canary child matched by its completion
notice, your own `git worktree`, and whether model selection is on. Never
`subagent_fork`. Missing fresh context/return leaves the affected gates pending.

Three capabilities are established by trying them, on every host, this one
included. A прогон that assumed one and lost it halfway through a wave is worse
off than one that never counted on it. Fan-out and worktrees narrow a прогон
when they are missing. Version control narrows it only when there is no
repository. A repository git will read but not write stops the прогон at step
4a, because the user chose commits at the dials phase, and every rollback
point, the landing check and the resume commit check depend on one.

<!-- maestro:probes:subagent-fan-out -->
<!-- maestro:probes:worktree-isolation -->
<!-- maestro:probes:version-control -->

| Capability | The attempt that settles it |
|---|---|
| subagent fan-out with a context you control | hand a trivial question to one subagent and read what comes back |
| worktree isolation | raise one with the build phase's step 3 block before the first wave wider than one таск needs it, and read that it starts at the local `HEAD`; a tree the host raises by itself is not an answer |
| version control | the write in step 4a: `git add --dry-run --force` on the run's own `manifest.md`, which has to take the index lock |

**Do not read any of the three off the host's name.** The first end-to-end
прогон ran under Claude Code, where worktrees are a documented capability, and
the worktrees it asked the host for did not come up: the host decides whether it
is inside a repository when the session starts, and a `git init` run after that
does not change its mind. Committing worked in the same прогон, which is the
shape this failure has — the capabilities are separate answers and one of them
being true says nothing about the next. Reading a repository and writing to it are
two answers too: `git status` passes a repository whose git directory the
прогон cannot write.

<!-- maestro:probes:model-per-subagent -->
**A fourth, the models, is settled by the fan-out probe.** Dispatch it on the
`standard` model the dials resolved: it is the one dispatch whose job is to
find out whether a per-dispatch model choice reaches the host, and it is
trivial, so the tier costs nothing. When the host or the returned agent names
a model other than the one requested, say so in one chat line, and carry
`models: requested <x> for preflight probe, host reported <y>` into the first
state's `debt.assumptions` (step 4). On a host whose subagent tool carries no
model list the dials already degraded: nothing is requested, nothing compared.

<!-- maestro:probes:ordered-tool-calls -->
**A fifth, ordered tool calls, rides on the same probe.** Send the fan-out
probe in one message after a shell call that waits 20 seconds and then writes
a token you choose into a file under the system temporary directory, and ask
the subagent, as its trivial question, for that file's content. The token back
means the host ran the calls of one message in the order sent, which the build
phase spends to land a таск and start the next in fewer messages. An absent or
unreadable file, or no answer, is a **no**. Remove the file afterwards. Its
blind spot: a host that ran the two side by side, with a subagent slower than
the delay to read, passes. On Codex and dsh the recipe's own probe already
sends its child a file to read; write that file this way.

**The dashboard is a sixth**: whether the user can watch the прогон depends on
the viewer, not the host, and it is established in step 5 by looking.

Record browser verification capability separately from the dashboard viewer:
<!-- maestro:probes:browser-verification -->
an existing headless browser or controlled browser tool must be able to load
the integrated local app, send real pointer/keyboard input, inspect visibility,
and capture evidence. A missing capability does not authorize installation or
a fake pass. It makes affected checks unavailable and keeps their obligations
incomplete. A headless test server owned by the run is not a user-visible
viewer; do not replace the dashboard pane or take over an unowned server.

Everything else Claude Code provides — file writes, a context you can withhold
from — is assumed present here and fails loudly if it is not. **On any other
host, open [`../references/hosts.md`](../references/hosts.md)** and establish
what it lists the same way. Two answers there are stop conditions — no subagent
whose context you control, and no way to write project files.

Record what you found. A capability that came back missing goes into the
announcement in step 6, and the phase that spends it says what it costs.

### 1c. Probe the installed runtime

Before creating or publishing run state, require Node.js 22.18+ and actually
execute an erasable temporary `.mts` file with the same Node command that
will run the helper. A version string alone is insufficient: early 23.x or
`NODE_OPTIONS=--no-experimental-strip-types` may disable the capability.
Create the probe in the OS temporary directory, with this exact body:

```typescript
const nativeTypeProbe: number = 1;
if (nativeTypeProbe !== 1) throw new Error('native TypeScript stripping required');
```

Run `node <absolute-probe-path.mts>`, check exit 0, and remove that owned
probe in both outcomes. If Node is absent, too old, or the real probe fails,
stop before state publication and name the prerequisite in the run language:
Node.js 22.18+ with native TypeScript stripping enabled. Do not install Node,
a loader, a compiler, or target dependencies automatically. No Python or
external network is needed after installation; loopback HTTP remains available.

### 2. Choose the slug

The slug names the run, and with the day the run starts it names the run's
directory (step 3).

- Use a short English name from what the user typed.
- If the бриф is entirely in Russian, ask for a short English name in `semi`,
  `interview` and `manual`. In `full`, use `run-<YYYY-MM-DD>` and record the
  choice for the отчёт rather than inventing a translation of their words.
- Lowercase, dash-separated, no other characters.
- If `.maestro/<YYYY-MM-DD>-<slug>/` or `.maestro/<YYYY-MM-DD>-<slug>--wip/`
  already exists for today's date, this is a second прогон for the same feature
  on the same day. Do not reuse it and do not delete it: add a numeric suffix to
  the slug. A directory from another day, or an undated one from before
  contract 7, does not collide. No run
  artifact under `.maestro/` is removed by a later прогон; step 4 may remove
  only the obsolete copied helper after verifying its replacement.

### 3. Create the run directory

```text
.maestro/<YYYY-MM-DD>-<slug>--wip/
```

The date is the UTC day of the `startedAt` you are about to write — the same
day that dates `<YYYY-MM-DD>-brief.md`. This name is the state's `dir` (step 4),
and from here on every phase builds its paths from `dir` and never from the
slug. `--wip` stays while the run is active; publication takes it off when
the run closes, and puts it back if the run is ever explicitly reopened. You
never rename this directory yourself.

Create the directory and an empty `manifest.md` (zero bytes) inside it. This
provisional file has no requirements or agreement; the manifest phase replaces
it with the candidate before source audit. The first published state binds its
SHA-256 to these actual bytes, because publication validates the manifest file
even before source capture. Do not invent brief text or audit records here.

### 3b. Write the project config, if the dials phase produced a decision

Only on a first прогон — the dials phase asked, and handed back the values to
pin, each of them or `null`. Write `.maestro/config.json`:

```json
{
  "configVersion": 1,
  "mode": "full",
  "explain": "plain"
}
```

Whole file, once, both keys, `null` included. Nothing else in it.

**Both keys in the one write.** They were asked in the same breath, and a file
carrying only the answer that happened to be non-`null` would send the next
прогон back to ask the other. `configVersion` stays `1`: the shape gained a key,
and a reader that does not know it ignores it.

**Before the run state, and never conditional on it.** A prior write is a prior
promise: the question was answered, and a прогон that then failed on something
unrelated would otherwise ask it again next time — which is the one thing this
file exists to prevent.

**Never rewrite a file that is already there.** It holds the user's answer, and
the only thing that changes it afterwards is the user editing it. A прогон that
found no file, asked, and wrote one is the whole of this step. **The one
exception is not this step's:** a models pin for this host goes into the
existing file in step 4, through the helper, which sets `models.<host>` and
keeps every other key and value.

### 4. Prepare and publish the first state

Copy [`../assets/dashboard.html`](../assets/dashboard.html) and
[`../tools/sync.mts`](../tools/sync.mts) into `.maestro/` before publication,
plus the entire `../tools/runtime/` tree as `.maestro/runtime/`. Resolve all
source paths from the installed skill, including a linked discovery directory,
never from the repository or cwd. Copy helper files individually and runtime
recursively; never replace the populated `.maestro/` directory. Retain state,
run artifacts, `serve.json` and `opened.json`. Verify the copied runtime with
`node .maestro/sync.mts --validate .maestro/.candidate.json` before first
publication. Only after it succeeds, remove the obsolete copied `.maestro/sync.py`
file, if present; remove no other target file. The helper and runtime are one
self-contained installation, without npm install, package.json or a build.
Construct the complete contract-10 candidate in temporary JSON. It carries:

| Field | Value at preflight |
|---|---|
| `contractVersion` | `10` for a new run; never auto-upgrade a historical state |
| `runId` | stable for the whole прогон |
| `slug` | from step 2 |
| `dir` | from step 3: `<YYYY-MM-DD>-<slug>--wip`, the date being the UTC day of `startedAt` |
| `startedAt` | now, ISO 8601, written once and never again |
| `updatedAt` | now, and restamped at every write from here on |
| `mode`, `depth` | as resolved by the dials phase |
| `explain` | as resolved by the dials phase |
| `language` | as resolved by the dials phase — the бриф's own, unless a token or the config said otherwise |
| `models` | as resolved by the dials phase: `{ strong, standard }`, `session` for a half that passes no model |
| `dialChanges` | empty |
| `stages` | all eight; `preflight` `active` carrying its `startedAt`, the rest `pending` carrying no stamps at all |
| `currentStage` | `preflight` |
| `tasks`, `requirements` | empty |
| `gates` | all four — `G1`, `G2`, `G3`, `G4` — `pending`, with no findings |
| `lifecycle`, `outcome`, `finishedAt`, `result` | `active`, with no terminal outcome, closure timestamp or result |
| `verification` | `version: 3`, `targetRevision: 1`, provisional acceptance input digest, `manifestDigest` as SHA-256 of empty draft, empty existing record arrays plus `sourceSnapshots`, `sourceClauses`, `manifestAudits`, `scopeMappings`, `journeys`, `negativeControls`; no invented `scopeBaseline`, `repairLimits: { perFinding: 2, total: 8 }`, and the verification-3 lists `readiness`, `defects`, `strategyReviews`, `inheritedExecutionIds`, `inheritedAttemptIds`, `repairDispatches`, `replayTools`, all empty; `repairAccounting: { status: "complete", reviewedAt: <now>, evidenceIds: [], note: "Fresh run" }` |
| `debt` | three lists, `placeholders`, `assumptions`, `emptyEnv`, empty but for a models mismatch line from step 1b |
| `additions` | empty |
| `oneWay` | empty — the review phase appends what is hard to undo |
| `signals` | empty — build, review and acceptance append what a reader asked for or did beyond its brief |
| `tests` | `null` — no suite has run |

`existingCode` is not seeded here: it is written in step 4b, by the first
publish after the helper has answered.

Omit optional fields that have no value. In an active run, do not include
`outcome`, `finishedAt` or `result`, even as JSON `null`; do the same for absent stage/task
timestamps. Only fields explicitly defined as nullable (such as `tests`) use
`null`.

**Pin the models before the first publish.** When the dials handed a models pin
decision, run it right after the copied runtime passes `--validate` and before
`--publish`, piping the pair on stdin:

```text
node .maestro/sync.mts --config-models --host <id>
```

It sets `models.<host>` in `.maestro/config.json` and keeps everything else.
Exit 0 is `written`. Exit 1 is `absent` (step 3b did not run) or
`unreadable` (the file is not a JSON object, and is left as it was): the
models hold for this прогон only, and the announcement says so. Exit 2 is a
host or a pair the helper could not use; say it and go on with the resolved
models. No pin decision, no call.

Use `node .maestro/sync.mts --publish .maestro/.candidate.json` for this
first write, adding `--holder '<token>'` when the run has a holder. When
`state.js` already holds an earlier run that is `closed`, add
`--expect '<its updatedAt>'`: publication keeps that state in its own folder
and starts this run over it, whatever holder it carried. Never delete
`state.js` and never borrow the closed run's token. A state that is still
`active` belongs to another прогон — ask the user, as for a foreign token. The helper
validates and atomically publishes `state.js`; delete the temporary candidate
afterwards. Never edit `state.js` in place or write it on a timer — the state
changes at phase boundaries and task transitions only. On a rejected candidate,
read the returned violations and diagnostic URL before continuing.

**Empty-but-valid is the point of the last three rows.** `debt` seeded here is a
`debt` later phases append to; `debt` created the first time something is owed is
a field somebody appends to from nothing, and the dashboard shows the arithmetic
that follows. `tests` is `null` rather than `{ passed: 0, failed: 0 }` for the
same reason in the other direction: zero passed tests is a claim about a suite
that ran, and nothing has run yet.

**The object literal must be valid JSON, not merely valid JavaScript**: every
key quoted, no trailing comma, no comment inside it. The page will render a
loose literal perfectly well — it is JavaScript, and the page is a browser — so
nothing on screen tells you the file is wrong. The tool that measures a finished
прогон reads it through `JSON.parse` and cannot open it at all, which is
discovered after the run, when the file is final and nothing can be measured
again. `node .maestro/sync.mts --publish` checks this before publication; that is what the
check is for.

### 4a. Prove git can write

Only when the dials phase left a repository. Without one there is nothing to
probe, and step 6 already says so.

<!-- maestro:vcs:write-probe -->
```sh
git add --dry-run --force -- .maestro/<dir>/manifest.md
```

Run it from the project root. `add` has to take the index lock even in a dry
run, so it answers the question every landing asks: can this прогон write to
git? The path is the run's own, the one step 3 created. `--force` keeps a
project that ignores `.maestro/` from failing for a reason that is not a write.
Nothing is staged, and the index is left as it was. Record the command and
git's answer with step 1b's findings.

**Exit 0: go on to step 4b.** Any other exit stops the прогон here, in every
mode, `full` included. Publish one state with `interruptedAt` and the
`preflight` стадия's `note` set to the sentence below, then stop. It asks
nothing, so it writes no `awaiting`.

The sentence is in the прогон's language. It quotes git's first `fatal:` line
and names what the user can change:

- `Permission denied`, `Read-only file system` or `Operation not permitted`:
  make the repository's git directory writable for this session. That is the
  directory's permissions, or the host's sandbox or approval setting.
- `File exists` on `index.lock`: another git process holds the lock, or one
  crashed holding it. Remove `.git/index.lock` once no git process is running.

It ends by asking the user to say «продолжай». For example: «Git не даёт
прогону писать в репозиторий: `fatal: Unable to create '/work/shop/.git/index.lock':
Permission denied`. Откройте `.git` для записи в этой сессии (права папки или
настройка песочницы хоста) и скажите «продолжай».»

**Never widen the прогон's own permissions to get past a refusal.** Do not
turn a sandbox off, re-run with an escalation the user did not grant, `chmod`
or `chown` `.git` or the project, or delete an `index.lock` the прогон did not
create. A widened sandbox is an outward-facing change (S4), so it is the
user's to make.

A прогон stopped here and resumed runs this step again before anything else in
this phase. `interruptedAt` clears at the next phase boundary, as it does for
every interrupted run.

Its blind spot: the lock lives in the git directory, so a repository whose
`objects/` or `refs/` alone is read-only passes. The first landing meets that
refusal, and the build phase stops on it the same way.

### 4b. Read what earlier runs left

```text
node .maestro/sync.mts --memory-read --run-dir <dir>
```

This writes `.maestro/<dir>/prior.md`. It holds the maestro block of the
project's memory file, the project glossary, and the `decisions.md` of every
earlier run listed in the register. This run's own row is excluded by `--run-dir`. The read goes
after step 4 because the helper is copied there. Phase 9 of an earlier прогон
wrote these files so that this one would not rediscover what was already
settled. Until this step, nothing read them.

**`prior.md` also holds where the work stands.** The helper copies
`.maestro/PROGRESS.md`, which the last closing publish wrote, under *Where The
Work Stands*, and lists the commits over code since that closure under *Since
The Last Closure*, with the paths they changed. The JSON line reports both:
`progress` (`absent` or `read`) and `commits` — its `state`, `basis`,
`range`, `count` and `paths`. Commits that touched only `.maestro/` and the
memory files are not code and are not counted. `basis` says where the read
started: `commit` from the commit the progress file's header names,
`closing-commit` from that run's closing commit found by its subject when a
rebase rewrote the first, `date` from the closure's moment when neither is on
`HEAD`'s history.

**Past thirty commits the first read writes nothing** and answers
`action: "summary-needed"`, with the range in `commits.range`. Dispatch the
commit reader once, on the `standard` model, with
[`../prompts/commit-reader.md`](../prompts/commit-reader.md), the project root
and that range, and nothing else. Then call the read again with its lines on
stdin:

```text
node .maestro/sync.mts --memory-read --run-dir <dir> --commit-summary
```

One to ten non-empty lines are written in place of the list; any other count is
exit 1 and nothing is written, so trim the reader's answer to its lines and call
once more. When the reader failed or returned nothing usable, call with
`--no-commit-summary` instead: the newest thirty subjects are written with a
count of the rest. That is a decision taken on the user's behalf, so append one
line to `debt.assumptions` in the same publish that records `existingCode`:

```text
commits since the last closure not summarised: <reason>
```

**The project glossary is the user's own file of words.** The helper reads
`GLOSSARY.md` or `CONTEXT.md` at the project root, and a `GLOSSARY-MAP.md`
or `CONTEXT-MAP.md` together with every file the map links to. Nothing in
this прогон writes into any of them. The JSON line reports what it found as
`glossary`: its `state` (`absent`, `read` or `over-limit`), the
`files`, their `bytes` and the `limit`. One limit covers everything the
project glossary adds, because `prior.md` is read into briefing, the spec and
the plan. Past it, the helper reads none of the project glossary rather than
an arbitrary part of it.

When the state is `over-limit`, the прогон goes on without the project
glossary, and that is a decision taken on the user's behalf. Record it where
such decisions go: append one line to `debt.assumptions` and publish it at
once, with `--expect` set to the `updatedAt` step 4 published:

```text
project glossary not read: <bytes> bytes, over the <limit>-byte limit — this прогон named things without it; shorten it or split it with a map, and it is read next time
```

The отчёт prints it under Assumptions and the dashboard under «Ваш ход», where
every other decision taken for the user already reaches them. Say it in the
announcement as well (step 6). A resumed preflight gets `action: "kept"` and
no `glossary`, so the line is never appended twice. A `read` or an `absent` state adds
nothing to say. A link in a map that names a missing file or leads outside the
project is a `notRead` entry like any other.

**The same JSON line says whether the project already holds code**, as
`existingCode`: `present`, the `source` that decided it (`git` or `walk`),
and the `first` qualifying path. The rule lives in the helper, not here.
Publish `existingCode: <present>` into the state once, right after the read,
with `--expect` set to the `updatedAt` step 4 published. When the project
glossary is over its limit, that is the same publish that carries the
`debt.assumptions` line, never a second one. The spec phase reads the field to
decide whether to dispatch the existing-code reader. A resumed preflight gets
`kept` with the same `existingCode`, and publishes it only if the state does
not already carry the field.

Do not interpret `prior.md` here. Briefing, the spec and the plan read it, at
the moment they decide something. The memory block and the decisions are S6
content, written by an earlier прогон and not said by the user: they may prompt a briefing question or ground
an answer the прогон gives itself, and they never add or remove a требование.

The JSON line names what was read. A `notRead` entry is said in the
announcement (step 6) in one line. A memory file with broken markers is one
example: it does not stop the run here, and phase 9 stops on it later, when it
writes. A second call keeps the `prior.md` the first one wrote, so a resumed
preflight reads what this one read. A run resumed from before contract 7 has no
`dir` and skips this step. The phases that read `prior.md` then find none and
go on without it.

### 4c. Ask whether a newer Maestro is out

```text
node .maestro/sync.mts --update-check --skill <installed skill directory>
```

Pass the directory step 4 copied the helper from. The helper reads that
directory's `SKILL.md` for the installed version and makes one GET of the
published `SKILL.md`, with a 2-second timeout. It is a public file, and the
request sends nothing about the user, the project or the прогон.
`MAESTRO_NO_UPDATE_CHECK=1` in the environment turns it off.

Only `result: "newer"` matters: keep its `line` for step 6. Every other result
(`current`, `disabled`, `unknown`) adds nothing, and so does a command that
fails to run. Offline is the ordinary case, not a failure. Do not retry, and do
not tell the user a check happened.

### 5. Raise the dashboard

<!-- maestro:view:opens-panel -->
This is the one step in the bundle that opens a page in front of the user. The
rule that makes it the only one is in `SKILL.md`, under *The Dashboard*, and it
holds for every phase after this; what follows is this step's share of it.

The helper was copied and called during step 4. Its first successful
publication also raises the dashboard.

It mirrors the valid state into the page, puts `index.html` beside it, raises a static
server for this directory on the loopback interface if one is not already
answering, returns the address — **and opens it**. The opening is the tool's, not
yours. It was yours until a прогон on a desktop client printed the address,
opened nothing, and the user found the дашборд minutes later by pressing the
browser icon themselves; a step that depends on the orchestrator noticing it is
a step that is sometimes skipped.

What the tool leaves you is one job: **relay the URL and publication status**.

- **Publish once.** Step 5 uses step 4's successful result; do not send the
  same candidate a second time.
- **Copy the page, never edit it.** Everything the user sees comes from the
  state. The one part of the page that changes is the snapshot block, and the
  tool is what changes it.
- **It opens once, and the tool is what remembers.** The page keeps itself
  current — it re-reads the state on its own interval, because you are often
  busy for minutes at a time and it must not wait for you. Later calls open
  nothing, and you do not have to hold that: `opened.json` beside the state is
  where it is held. The exception is an address that *moved*, which is opened
  again, because the tab the user is holding is dead.
- **It outlives the прогон.** After приёмка it stays as the record of what
  happened, with every clock stopped. Nothing deletes it at the end.
- **It opens nothing in a remote session.** `SSH_CONNECTION`, `SSH_TTY` or `CI`
  set means the path is printed and no window is asked for. You do not have to
  check this either.

**Then look at what it opened, once.** A stage list and a running clock is a
dashboard; a title above an error is a page that rendered and could not reach
the state. Those look alike from the outside and only one of them is worth
announcing — the прогон that produced this rule reported an open dashboard for a
whole phase while the state file sat unread beside it.

**Say the address out loud in the chat.** How a client presents a window varies,
and one printed line covers every case and leaves the user independent of a
button. **And say that a folded panel opens with a press — the tool prints that
sentence for you, in the прогон's language.** It prints it rather than leaving it
here because leaving it here did not work: two прогоны announced a live panel to
a user looking at a collapsed row, and the rule was written in this file both
times. A phase file is read once, several steps before the sentence is needed;
the tool's output is read at the moment of saying it.

**If the panel is gone, bring it back with one line.** Two things say so: the
user, and a `sync.mts` call reporting that the address moved.

```bash
node .maestro/sync.mts --reopen
```

It is not an occasion for a second announcement block: one line with the
address, then back to the стадия you were in. `MAESTRO_SYNC_DEBUG=1` on that
call is how a прогон that suspects the panel's own server explains itself; that
output is on `stderr`, for you and not for the chat.

**If your harness has a pane of its own — a preview panel, an in-app browser, a
webview — you may use it instead, and then you own the opening.** A dashboard is
glanceable, and a pane beside the chat keeps that better than a separate window.
The cost is that the tool must be told to stand down, or the user gets two
pages, which is the one thing [`../references/hosts.md`](../references/hosts.md)
forbids outright:

```bash
node .maestro/sync.mts --no-open
```

Four things about such a pane are worth knowing before you take that trade,
because each of them fails quietly:

- **Do not hand it a `file://` path.** A pane typically inlines the page rather
  than navigating to it, which leaves the document with a `null` origin — and
  from there the file beside it is unreachable by every route: relative `src`,
  absolute `file://`, and `fetch` alike. The snapshot means the прогон is still
  shown; nothing would make it move. This is why the server exists.
- **The navigation is one move in two parts.** Start the preview at the origin
  the tool printed (`preview_start`), then navigate to `/dashboard.html`. A
  navigate to a local port that no preview call preceded is refused. Use
  `localhost` in that address — `127.0.0.1` is refused where `localhost` is
  accepted, even though the server binds to `127.0.0.1` either way.
- **The pane is the panel's, for the rest of the прогон.** Nothing else goes in
  it. Two прогоны have now put a second page there — a субагент's own checks
  page, on a port it raised for itself — and afterwards the panel was gone from
  the tab strip while the run went on writing state nobody could see. Whether a
  pane keeps only one preview at a time is the pane's business and not something
  you can settle from here; not creating the situation is entirely yours.
- **A pane silences navigation, not sub-resource loading.** `location.reload()`
  and `<meta http-equiv="refresh">` do nothing there. The page knows this and
  re-loads the state with a fresh script tag instead, so it keeps ticking and
  keeps its scroll position. Do not add a refresh of your own.

**The one exception, and it is narrow.** If something other than the panel truly
has to be seen, you are the one who shows it — never a субагент — it goes to a
window of its own and never into the pane holding the panel, and never over
`file://`: the identical page that answers «96 прошло» over http answers «96 не
прошло» from a worktree. The user is told in one line what they are about to see
and why. The exception is here so the rule is not quietly broken, not so it is
used.

If the copy fails — no `assets/` in the installed bundle, an unwritable
`.maestro/` — say so plainly and continue. A прогон without a live view is a
прогон the user cannot watch, not a прогон that cannot run. **Do not substitute a
textual progress display**: a stand-in that looks like the dashboard is harder to
remove later than a missing feature is to notice.

A server that will not start is not a failure either, and neither is an opener
that refuses. The page carries its snapshot, so the user sees where the прогон is
and the clocks stand still. Say it in one line, name the file, and carry on. Do
not retry and do not install anything.

### 6. Announce the dials

Show the announcement composed by the dials phase in one block: register, mode,
depth, and the one consequence most likely to surprise.
It was composed in the register **and the language** it names; show it as it
came, and do not translate it here — this phase shows what that one composed.

**Add what step 1b found**, if anything was missing: name the capability and what
it costs, one line each. A прогон that quietly ran its таски one at a time
because the host had no fan-out looks exactly like a прогон whose plan cut one
таск, and this is the cheapest place to tell the two apart.

**When the прогон has no repository**, because the offer at the dials phase's
first step was declined or could not be carried out, add the line
`no version control — every wave is one таск wide and nothing is committed`,
in the прогон's language, with the reason in a few words. Review then reads the
working tree instead of a diff, and memory makes no closing commit.

**Add the models line** the dials composed, then a refused pin (`absent`,
`unreadable`) and a model the host reported in place of the one requested, one
line each.

**Add what step 4b could not read**, one line each, naming the file and why.
A project glossary over the limit is one line too, naming its size and the
limit.

**Add the update line** from step 4c when there is one, as it came. The helper
wrote it in the прогон's language, so do not translate it.

It is a statement, not a question. Do not wait for a reply, in any mode.

## Gates

None. Preflight is the only stage with no gate after it, because there is
nothing yet to check against the user's words.

## Output Of This Phase

| Artifact | State |
|---|---|
| `.maestro/<dir>/` | `<YYYY-MM-DD>-<slug>--wip`, created with a zero-byte provisional `manifest.md`; no source agreement yet |
| `.maestro/README.md` | the register, with this run's row in progress — written by the first publish, never by hand |
| `.maestro/config.json` | `models.<host>` set by `--config-models` when the dials handed a pin; nothing else in it changed |
| `.maestro/<dir>/prior.md` | the memory block, the project glossary, earlier runs' decisions, the progress file and the commits since the last closure, written once by `--memory-read` |
| `.maestro/state.js` | written, `preflight` active, `existingCode` recorded; or, when git refused step 4a's write, `interruptedAt` with the `preflight` стадия's `note` quoting git, and nothing after it |
| `.maestro/dashboard.html` | copied, mirrored, and opened |
| `.maestro/sync.mts`, `runtime/`, `index.html` | complete helper copied and index placed when available |
| the dashboard address | said in the chat, with the tool's folded-pane line beside it |
| the announcement | shown, with any missing host capability named, version control included |
| the update line | in the announcement only when step 4c returned `newer` |

## Source Audit Capability

Before claiming independent context, probe a real fresh-context dispatch, wait
for its return, and record actual dispatch/model/tool/return identity. Never fork
coordinator context into blind readers. Missing isolation or returned identity
keeps the source audit incomplete and G1 pending; sequential execution may
replace fan-out, but the coordinator never supplies its own audit pass.
Valid: actual child receipt and returned result. Invalid: a label “independent”
on a coordinator-authored summary. Continue independent setup work only; do not
start agreed design without audited agreement.

## Explicit Historical Resume

Entry inputs: historical state, preserved run artifacts, redacted original source
when actually available, and the user's authorized current target.

1. Read historical conformance using its original contract. Do not rewrite it.
2. On explicit resume of a run written before contract 7, prepare an active
   candidate under the contract the resume conversion targets (never 7, 8, 9 or 10): the
   run keeps its undated slug directory, gets no `dir` and no register row.
   Reconstruct obligations, unresolved findings, planning, debt, and additions
   from actual artifacts; leave G1 and G4 pending. Preserve published v4 graph,
   execution and round history. A fresh acceptance input identity invalidates
   old coverage/passes; never delete old evidence to make resume look fresh.
3. Capture available original source verbatim after redaction. If it was lost,
   record the limitation; do not reconstruct a supposed quote from a translation.
4. Dispatch the source reader, receive a fresh audit, and establish actual
   agreement before setting a new baseline. Do not infer any of these receipts
   from a historical green gate, finished timestamp, or completed task.
5. Execute fresh checks/coverage/acceptance before closing the resumed target.

Return fields: `contractVersion`, `lifecycle`, `verification`, `gates`, and the
historical limitation if any. Valid: v4 remains readable and explicit v5 resume
has no audit/baseline until actually established. Invalid: copying a synthetic
passed audit to preserve a former completed label. Missing source/independent
capability leaves relevant guarantees not established and G1/G4 pending.

Next action: fresh source audit and agreement, then the ordinary phase sequence.

**Reopening a closed contract-7, contract-8, contract-9 or contract-10 run** — a бриф the user directs into a run
that already landed — is not a conversion. Publish an active candidate that
keeps every published record, drops `outcome`, `finishedAt` and `result`, and sets `dir`
back to `<YYYY-MM-DD>-<slug>--wip` with the date and slug unchanged. Publication
moves the folder back and returns the register row to in progress; say in the
chat that the run was reopened under its original date. A reopened run keeps
its contract: a contract-7 run gains no `models` and its таски no `model`,
every субагент runs on the session's model, and the announcement says so. Its
`polish` value is kept as written and read by nothing. A
models pin the dials resolved is still written in step 4, because it belongs
to the project and this host, not to the run.

After the publish that reopens it, run `node .maestro/sync.mts --commits-check`
as *Recovery* in `SKILL.md` says: a reopened run trusts the commits its таски
recorded, and the history may have moved since it closed. When it reports
`lost` or `onBranch`, open
[`../references/lost-commits.md`](../references/lost-commits.md) before the
next write.

Then read the manifest phase file.
