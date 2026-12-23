# Run Artifacts

Everything a прогон writes into the target project. The record lives with the
project that was built, not with Maestro.

```text
<target-project>/.maestro/
├── <YYYY-MM-DD>-<feature-slug>--wip/   (the suffix comes off when the run closes)
│   ├── <YYYY-MM-DD>-brief.md
│   ├── manifest.md
│   ├── prior.md
│   ├── codebase.md
│   ├── research/Qnn.json
│   ├── answers.md
│   ├── reference.md
│   ├── spec.md
│   ├── interfaces.md
│   ├── discovered-interfaces.md
│   ├── shared.md
│   ├── tasks/NN-<slug>.md
│   ├── tasks/units.json
│   ├── plan-reads/r<round>-<NN>.md
│   ├── plan-reads/trend.json
│   ├── plan-reads/bare/NN-<slug>.md
│   ├── tasks/NN-<slug>-handoff.md
│   ├── reviews/NN-<slug>.md
│   ├── reviews/standards.md
│   ├── evidence/<execution-id>/...
│   ├── report.md
│   ├── decisions.md
│   ├── amendments.md
│   ├── openspec/                (the OpenSpec draft, only in a project with OpenSpec)
│   └── state.js                 (the run's last state, kept when the next run starts)
├── README.md                    (the register: one row per run of contract 7 or later)
├── PROGRESS.md                  (where the work stands, rewritten by every closing publish)
├── config.json
├── state.js
└── dashboard.html

<target-project>/openspec/changes/maestro-<YYYY-MM-DD>-<feature-slug>/
                                 (one OpenSpec change per closed run, only in a project with OpenSpec)
```

**`config.json` is the one setting that outlives the run that created it.** It
holds the mode this project starts in when the arguments do not say — its shape,
its precedence and the question that fills it belong to
[`dials.md`](dials.md). It sits beside the run directories rather than inside
one because a setting that lived in a run directory would be a setting the
next прогон could not find. Preflight writes it on the first run in a project
and never again; after that the user edits it. **The one change a прогон makes
to it afterwards is `models.<host>`**, the models pinned for a host that had
none, set by the helper's `--config-models` in preflight; it keeps every other
key and value, and refuses a file that is missing or not a JSON object rather
than create or repair one.

**The run directory is named by its state, not by its slug.** Its name is the
state's `dir` ([`state-contract.md`](state-contract.md), *Version 7 Extension*):
`<YYYY-MM-DD>-<slug>`, the UTC day the run started, followed by `--wip` exactly
while the run is active. The name answers «этот ещё делается или уже сдан» in a
collapsed file tree without opening anything. Every path below is relative to
that directory, and every phase builds it from `dir`.

**`README.md` is the register.** One row per run of contract 7 or later — when it started,
its directory, whether it is in progress, completed, closed with exceptions or
stopped incomplete, and when it finished — between the owned markers
`<!-- maestro:runs:begin -->` and `<!-- maestro:runs:end -->`. The first publish
of a run in preflight creates the file and the row; every later publish
rewrites that row from the published state, so the row closes when the run
does. Text outside the markers belongs to the user and is never touched. Runs
from before contract 7 have no row, and the file's header says so.

**`PROGRESS.md` is where the work stands between прогоны.** Every closing
publish rewrites it whole, from the closed state, the file it replaces and the
closing run's `prior.md` — whether acceptance closed the run or repair stopped
it. Its header names the closed run, its outcome and the commit `HEAD` was at,
or `none` without git. That commit precedes the closing commit, which the
memory run makes afterwards and which commits this file; when a rebase rewrites
the header's commit, preflight finds the closure by the closing commit's
subject instead. Under it, *Settled By The User* holds what the
user decided in their own words: dropped требования with their reason, and
carried items they dismissed. *Not Done* holds deferred, placeholder and
incomplete требования and failed таски. *Known Bugs* holds open findings — with
the user's authorization quoted when an accepted exception covers one — and
requirements that failed acceptance with no finding naming them. In an OpenSpec project the closing publish adds the export's own items
under the same key scheme — `[<run dir>#openspec]` for the change awaiting
`openspec archive` or for a refused or failed export,
`[<run dir>#openspec-validation]` for a change the OpenSpec command line
rejected, `[<run dir>#openspec-<R##>]` for a self-briefed fork — and moves an
earlier run's `#openspec` item to *Settled* once the tree shows the user
archived that change ([`phases.md`](phases.md), *OpenSpec Export*). *Fixes Without
Maestro* is the one section the user writes into; a line this run's preflight
already read is dropped at its closure, and one added since is kept. Every
item is keyed `[<run dir>#<id>]`, so an item from another run is carried until
the user takes or dismisses it, and a run that closes again regenerates its own.
Past about sixty lines the oldest settled items give way to a count; open work
is never trimmed. Decisions are not repeated there: each run's `decisions.md`
and the memory block hold them. A write that fails does not fail the publish,
which reports `progress: failed`, and the next closing publish rewrites it.
An identical retry also repairs a missing file or a file still naming the prior
closure. If the header already names this run, closing instant and outcome,
and the export's items have not changed, the retry reports `progress: kept`
and preserves its original commit and user fixes; a changed export outcome
rewrites the file under the original commit. Reopening and closing again regenerates the file normally.

The dashboard is opened directly and there is no second entry point beside it.
An `index.html` pointing at a self-contained page would be an artifact with no
writer, which is how it survived unnoticed in this tree until the dashboard was
actually built.

## One Writer Each

| Artifact | Writer | Readers | Mutable |
|---|---|---|---|
| `brief.md` | manifest | manifest, G2, acceptance (the manifest plus the additions) | append-only |
| `manifest.md` | manifest | briefing, spec, plan, acceptance, G1, G2, G3, G4 | append-only |
| `prior.md` | preflight | briefing, spec, plan, memory | no |
| `codebase.md` | spec | spec, plan, build, repair, G2 architecture, G3 consistency | no |
| `research/Qnn.json` | spec | coordinator in spec, plan, build and repair; only selected facts reach spec/tasks | no |
| `answers.md` | briefing | spec, G1, G2 architecture, the OpenSpec writer, the closing publish (its `OpenSpec:` lines) | append-only |
| `reference.md` | briefing | G2 reference reader, acceptance reference reader; the plan cites its ids into task files | append-only |
| `spec.md` | spec | plan, build, review, G2 intent, G2 architecture | yes, by amendment only |
| `interfaces.md` | plan | build, review, G3, memory | no |
| `discovered-interfaces.md` | build | build, memory | append-only |
| `shared.md` | plan | the plan, through `--plan-render` into each citing task file | no |
| `tasks/NN-<slug>.md` | plan | build, review, G3 | no, at most 100 000 bytes as rendered (`--plan-units` › `oversized`) |
| `tasks/units.json` | plan | the plan, through `--plan-units` and `--plan-coverage` | yes, rewritten whole by `--plan-units --record` after each covered round |
| `plan-reads/r<round>-<NN>.md` | plan | the plan, through `--plan-coverage` and `--plan-trend` | no |
| `plan-reads/bare/NN-<slug>.md` | plan | the plan-consistency reader, with `shared.md` once | yes, rewritten whole by `--plan-bare` before each consistency reading |
| `plan-reads/trend.json` | plan | the plan, through `--plan-trend` and `--plan-units --record` | yes, rewritten whole by `--plan-trend --continue` when the user answers a G3 stall with "continue" |
| `tasks/NN-<slug>-handoff.md` | build | build, review | no |
| `reviews/NN-<slug>.md` | review | repair, acceptance | append-only |
| `reviews/standards.md` | review | acceptance, memory | no, written once per прогон |
| `report.md` | acceptance | the user | append-only |
| `evidence/<execution-id>/...` | acceptance | verification validator, acceptance | no |
| `decisions.md` | memory | the user, a later прогон's preflight | append-only |
| `amendments.md` | repair | build, review, acceptance | append-only |
| `openspec/` (in the run directory) | openspec | the closing publish | yes, rewritten whole until the closing publish takes it |
| `openspec/changes/maestro-<dir>/` | openspec | the user, OpenSpec, a later прогон's briefing and existing-code reader | yes, rewritten whole by its own run's closing publish until the user archives it |
| `config.json` | preflight | preflight | yes |
| `README.md` | preflight | the user, a later прогон | yes, its owned rows rewritten by publication |
| `PROGRESS.md` | acceptance | the user, a later прогон's preflight | yes, rewritten whole by every closing publish |
| `state.js` | preflight | dashboard, gates, metrics | yes |
| `<dir>/state.js` | preflight | the user | no |
| `dashboard.html` | preflight | the user | no |

The single-writer rule is the reason two artifacts exist where one would read
more naturally. `interfaces.md` holds the boundaries the plan derived from the
spec; `discovered-interfaces.md` holds what finished таски actually built. One
file written by two phases has no owner, and the first disagreement between them
is unattributable.

**`shared.md` is the one home of a fact two таски need**, written by the plan
as `### F-<n> — <title>` entries. It reaches no reader directly:
`sync.mts --plan-render` copies each entry a task file cites into that file's
section between `<!-- maestro:facts:start -->` and `<!-- maestro:facts:end -->`,
so a task file stays the one thing its executor, its reviewer and its G3 reader
are handed. The section is generated and never edited by hand. `tasks/units.json`
is the hash of every unit, each task file's text outside its units, every fact and `interfaces.md` after the last G3 round
whose reader returns were all covered, so the next round asks only about what
changed. `plan-reads/` keeps each reader return as it came back, which is what
`--plan-coverage` checks and what `--plan-trend` counts; `plan-reads/trend.json`
holds only the round the user last answered a stall with "continue". See [`phases.md`](phases.md) › *Task Granularity*.

The review phase is **not** among its readers. A review judges one таск against
the task file its executor was handed and the boundaries in `interfaces.md`;
what other таски discovered afterwards was not part of that contract, and
measuring against it would be judging an executor by words it never saw. The
build does hand a dependent таск the rows its direct blockers recorded — each row
reads `D## — from таск NN — <fact>` so they can be selected — but as context,
not contract: the таск is still judged against its task file and
`interfaces.md`.

**`codebase.md` is what existed before the прогон; `discovered-interfaces.md` is
what the build added.** The spec phase writes `codebase.md` once, in a project
with code, from the text the existing-code reader returned, and neither file is
ever appended to the other. It is handed to build and repair executors and to
the plan-consistency reader and, when relevant architectural decisions exist,
the contextual G2 architecture reader. Its decision section preserves record
paths, status, constraints, rationale and bounded discovery coverage. The task
reader, the reviewer, G1, blind G2 intent/reference and G4 readers are not handed
it: a task file is buildable without it, and a
blind reader holding the прогон's own reading of the code would check the past
instead of the work. Where `codebase.md` and `interfaces.md` disagree on a
name, `interfaces.md` wins, and a deliberate rename is a `renames <old>` row in
the Terms table.

Each task file contains the relevant user-contract excerpts, a `References` row
citing each `REF-*` id the таск follows with its role and location (or `none`),
the observable obligation IDs and check IDs it serves, its implementation owner
when implementation is required, the check execution owner, variants,
integration prerequisites, its Runtime resources (ports, databases, containers
and caches its checks use, or `none`), and its Test surface: the signatures from
`interfaces.md` its tests go through. `interfaces.md` carries shared boundaries, a Project conventions table (test, typecheck and lint commands, where tests live, prior art), a Terms
table naming each domain word once (term, meaning, name in code, words to
avoid, the user's wording), and the Seams table; the
executor does not receive the unrelated full specification. A verification-only
task can own an execution without claiming implementation files. G3's
mechanical half (`scripts/gates/check-g3.ts`) validates both
requirement-to-obligation-to-task and obligation-to-check-to-owner paths, that
every implementation owner is an integration dependency of the check, that the
check's execution owner transitively depends on each integration dependency,
that two таски sharing a path in `files` or `zone` are ordered by `blockedBy`,
and that the task graph has no cycle or missing prerequisite. From contract 8
it also reads the Seams table of `interfaces.md` and each task file's `Model`
and `References` rows, and nothing else of either: every producer and the
skeleton are `strong`, each `Model` row agrees with `tasks[].model`, and each
`References` row cites only register ids, each with a location, while every
available visual reference and contextual example is cited by some таск
([`gates.md`](gates.md) › *What G3 Reads In The Task Files*). An executor and a
reviewer are never handed `reference.md`; they open, read-only, the references
their task file's row names. Whether a declared prerequisite, seam
or completion artifact is consistent across task files is still the
plan-consistency reader's verdict, recorded against G3. Headless rendered criteria are valid task checks; a visible viewer
takeover is not.

`reference.md` is a neutral projection of declared source identity, role,
availability, and conditions. A reference the user replaced stays in it with
role `other` and the description `superseded by REF-n; was <its former role>`. The independent G2 and G4 reference passes may
open it and inspect the raw reference. It carries no check verdicts, accepted
exceptions, or implementation rationale. A contextual example cannot silently
become authoritative behavior. The verification index in `state.js` is the
single verdict source; neither this file nor `report.md` may override it.

Executors and browser runners write captures in their own temporary locations.
The orchestrator imports verified captures into the immutable run-owned
`evidence/<execution-id>/` directory before publishing the new snapshot.
The table names acceptance as the owner of the evidence shape; imports may occur
during build or review as well, under the same orchestrator-owned protocol.
Evidence paths and hashes are indexed in `state.js`; the dashboard still reads
no artifact files. See [`verification.md`](verification.md).

A handoff exists only for a таск that ran out of context before it was done. It
is written by the orchestrator from what the executor returned — the executor's
keyboard reaches project code and nothing else — and it holds what is finished,
what is not, and what the next executor needs in order to continue the same
таск. **Its absence is the normal case.** A run where every таск has one is a run
whose plan cut таски too large, and the handoff is the symptom rather than the
remedy.

The one other handoff is headed `## Lost Commit`: a resume found that a таск's
commit is no longer on `HEAD`'s history, and the таск is relaunched. It names
the lost shas, the rewritten twin when the check found one, and the zone, and it
says that nothing in it is verified finished — the zone is the starting point,
not a record of done work. It does not count as a handoff in `handoffs`. See
[`phases.md`](phases.md) › *Recovery*.

`report.md` is append-only rather than written once, and that is a consequence
of a failed G4 routing to repair. A прогон whose disagreements were repaired
reaches приёмка a second time, against a build that has changed. The second
reading appends its own sections under its own date; it does not replace the
first, because the first is the record of what the build did before it was
repaired, and that is the part somebody checking the прогон afterwards has no
other way to see.

`amendments.md` exists because `spec.md` already has a writer. When the build
demonstrates that a требование cannot be built as it was specified, the record of
that is not an edit to the specification — it is a new fact, written by the
phase that established it, and read by everyone downstream. Two phases editing
one file would leave the first disagreement between them with no owner, which is
the single thing this table exists to prevent.

### The Shape Of An `answers.md` Entry

One entry per question the брифинг put, or settled itself. The labels are
English and fixed, because G1 reads the entry by them; the values are the
прогон's language, after redaction.

```markdown
### R03 — способ оплаты
Asked: Как гость платит за заказ?
Options:
1. Оплата картой на сайте (recommended — деньги приходят до отправки заказа)
2. Оплата при получении
Answer: как советуешь
Chosen: Оплата картой на сайте
```

| Line | Holds |
|---|---|
| heading | the `R##` and a short gist of its требование — an id never travels alone |
| `Asked:` | the question as it was actually put |
| `Options:` | the numbered options; exactly one carries `(recommended — <reason>)`, and it is the answer `full` would self-brief |
| `Answer:` | the user's reply verbatim, or `self-briefed` for a fork the прогон settled itself |
| `Chosen:` | the full text of the option the reply selected, or `own answer`; an earlier decision's `follows …` / `contradicts …` citation goes at its end |
| `OpenSpec:` | only on a fork against an approved OpenSpec requirement: `<capability> › <Requirement name> — keep \| replace \| remove \| rename → <new name>`, one line ([`phases.md`](phases.md), *Existing OpenSpec Requirements*) |

A delegated reply — «как советуешь», a bare «да» — is why `Chosen:` exists. The
acceptance reader never sees the question, so the reply alone has lost the
decision; the option it selected, written out, has not. A fact the прогон read
in the repository instead of asking writes `Settled by reading: <paths>` and
one line of what they say, with no options.

### What The `Mutable` Column Means

`Mutable` is a column of values rather than a sentence. Three values, and no
fourth: `no` — the file is written once and never changes; `yes` — the file is
rewritten by its own writer; `append-only` — it grows, and nothing already in it
is touched. A row may qualify its value after a comma, as `spec.md` does with
"by amendment only"; the qualifier is prose and this section is where it is read.

`append-only` means three things at once:

- the text already in the file is **never edited** — not corrected, not
  reordered, not summarised;
- an append is **additive**: a reader who knew the earlier version of the file
  can still find all of it;
- **the shape of what is appended is owned by the one phase in the `Writer`
  cell**, while the appending itself happens in whichever phase the words
  arrive. Those are two different things and only the first one is the single
  writer's.

The last clause is what makes this value usable for `brief.md`, whose appends
happen in whichever phase the user speaks in and whose shape is still the
manifest phase's to define. A row carrying `append-only` states its own appender
rule in the prose of this section — what a well-formed entry is, and in what
order the entries go down. **Nothing checks that sentence**, because the check
that reads this table can read a value and cannot read prose; the rule is
text-held and is written down here rather than left to be discovered.

Two rows carry a rule that is more than "append at the end", and each is written
where its artifact is:

- **`brief.md`** — the additions block, specified under *Translate Once* below.
  It is the one row whose appender is not its writer.
- **`report.md`** — a round of приёмка appended under its own date, which is the
  paragraph just above.

The project memory file is **not in that table**, and its absence is deliberate.
It is the instruction file the agent host loads at session start, in the target
project's root: `CLAUDE.md`, `AGENTS.md` or `GEMINI.md`, resolved per host by
[`hosts.md`](hosts.md) and never a second one beside the first. It is not a run
artifact, not under `.maestro/`, and not written once per прогон but added to
across many. Its
single writer is named where the write permission is granted rather than here:
`safety.md` (`S5`) limits the orchestrator to run artifacts, the project memory
file, and version control, and [`phases.md`](phases.md) says what goes in it and
which region of it the прогон owns.

`prior.md` is how a прогон reads what earlier ones left, and what the user
keeps as their own words. Preflight writes it once through the helper, from the
memory block, the project glossary and the `decisions.md` of every earlier run
in the register. Briefing, the specification and the plan consult it, and every
blind reader withholds it. The project glossary is copied into it under a size
limit and is never written by the прогон.

Requirement **statuses are not in `manifest.md`.** The manifest holds requirement
text and nothing else, growing by rows; the statuses live in the run state, whose
writer is the preflight-created state file. That keeps the manifest free of the
one column two readers could disagree about, and gives the gates a single place
to read a status from. A requirement the user adds later becomes another row; a
withdrawn one keeps its row unchanged, because the withdrawal is a status and
belongs in the state. The two documents stay comparable only while they are both
lists of requirement text — the moment one of them carries a status, S1's
comparison of them has two answers to choose from.

## Lifecycle

- `brief.md` is dated in its filename because a feature slug outlives one
  sitting. The date marks the sitting, and one sitting is one бриф: a бриф
  dictated on a later day is a new file under that day's date, not an append to
  this one. What grows inside one file is the additions block, which holds the
  changes the user made while this прогон was running.
- `.maestro/` is committed, not ignored. It is the user's record of what was
  promised and what was delivered; a прогон that leaves nothing behind did not
  happen. The memory run after every closure commits it, together with the
  memory file and, in an OpenSpec project, the change folder the export wrote,
  and nothing else, as the прогон's last commit:
  `maestro: close <dir>` with a `Maestro-Run: <dir>` trailer (see
  [`phases.md`](phases.md), *Memory*). Without version control nothing is
  committed and the прогон says so.
- Nothing under `.maestro/` is deleted by a later прогон. A second прогон gets
  a second directory under its own start date; when `<YYYY-MM-DD>-<slug>`
  already exists, with or without `--wip`, the slug takes a numeric suffix.
- `.maestro/state.js` is one per project, so the next прогон's first publish
  replaces a closed run's state. That publish first keeps the closed state,
  byte for byte, as `state.js` inside the closed run's own directory; a
  missing directory or a different file already there refuses the publish and
  replaces nothing. An active run is never replaced by another.
- The run directory is renamed only by publication, and only to take `--wip`
  off when the run closes or to put it back when a closed contract-7 run is
  explicitly reopened. The date and the slug never change. The rename is
  `git mv` when the folder is tracked, so history follows it.
- The closing publish of the round that closes the run comes **before** that
  round's `report.md` is written, because the отчёт names files inside the
  directory. The отчёт also cites run artifacts by paths relative to its own
  directory, so a later reopening cannot break it.
- `openspec/changes/maestro-<dir>/` is the one thing outside `.maestro/` a
  прогон owns whole. Its `.openspec.yaml` names the run in `x-maestro-run`, and
  that key, not the folder name, is what makes it the run's. A folder of the
  same name without it is never overwritten. When the user archives the change,
  OpenSpec moves it to `openspec/changes/archive/<date>-maestro-<dir>/` and
  merges it into `openspec/specs/`; neither is ever written by a прогон. The
  closing commit takes the folder by pathspec, beside `.maestro`.
- Runs from before contract 7 keep the names they were written under. Commits
  and отчёты the user already has point at them, so they are never renamed.

## Redaction Gate

Every piece of user text — the бриф, every answer, every pasted fragment —
passes redaction **before it reaches a file**, never after.

- A detected secret becomes `[REDACTED:<VAR_NAME>]`. The variable name survives;
  the value does not.
- "Verbatim" always means "verbatim after redaction". The two rules are one rule.
- Before the first commit, redaction runs again over the whole of `.maestro/`.
- A secret found in an already-written file is rule `S2` from `safety.md`: a stop
  condition, reported with rotation advice.

## Translate Once

Every file is English; the user speaks Russian. The conversion happens exactly
once, in the manifest phase, and never again — with one exception, under *The
Additions Block* below, which is the user's own words quoted and not a text this
прогон composed:

1. Capture the redacted original-language text and SHA-256 in `verification.sourceSnapshots` before rendering English `brief.md`.
2. The requirements are numbered from that English text into `manifest.md`.
3. Independently audit source snapshots against the candidate manifest; correct omissions and redispatch before agreement. Then the numbered манифест is **shown to the user in Russian** before any other
   work begins, so the translated contract is agreed rather than substituted.
4. In `full` mode the манифест is still shown, without a question, and any
   wording whose translation was uncertain is listed under Assumptions in
   `report.md`.

No later phase re-translates anything. A phase that finds an English requirement
unclear asks about the requirement, not about the translation — asking about the
translation would reopen the contract after it was agreed.

### The Additions Block

`brief.md` is written once, in the manifest phase, and appended to afterwards.
The text written in phase 1 is frozen — it is the version G1 was agreed against,
and the frozen part is what makes an append recognisable as one. The file holds
two things, in this order:

1. the frozen text from the manifest phase;
2. one dated entry per change the user made after that, oldest first — the
   additions block.

An entry is two parts, and the order is the rule:

- **The user's words, verbatim after redaction, in the language they were said
  in.** This is the second place inside an artifact where a language other than
  English is allowed, and [`dials.md`](dials.md) carries the reasoning with the
  first. In short: the entry is a quotation, and a quotation keeps the language
  it was said in.
- **One line, visibly ours**, naming the `R##` the quotation touches and what was
  done about it — the requirement was dropped, a new `Rnn` was added, or it was
  deferred. The line is English, like the rest of the file. **Where the line and
  the quotation disagree, the quotation wins**, because the quotation is the
  ruler and the line is our reading of it.

The appends happen in whichever phase the user speaks in; the shape above is the
manifest phase's, which is the phase this table names as the writer.

## Embedded Completion Records

Manifest owns the source snapshots, anchored clauses, independent audit records
and initial scope baseline inside `state.js`; briefing owns amendment mappings.
Plan owns journeys and control selections; execution returns sealed temporary
captures and the orchestrator imports them. Repair owns extended attempt records.
These are fields in the existing snapshot, never additional editable verdict
files. Original text remains JSON in state; no second translated Markdown
authority is introduced. Reports and scope percentages are projections only.
History is append-only; the agreement baseline is immutable. Negative-control
captures use their control-run ID directories, separate from production runs.
Exact shapes and publication conditions: [verification.md](verification.md).

## Technical Research Records

`research/Qnn.json` exists only for a material uncertain external contract.
The coordinator publishes a redacted JSON object through `--research-record`;
the researcher returns data and writes nothing. Each record is immutable.
IDs match `Q` followed by 2–4 digits. A recheck uses a new ID and `supersedes`
the latest record for the same question and dependency name. No branching or
rewriting history is allowed. The terminal record is current, even when it is
unresolved; an earlier established record is then obsolete.

Required fields (no additional fields):

| Field | Shape |
|---|---|
| `id`, `question`, `impact` | ID; precise question; `feasibility` or `task-boundary` |
| `requirementIds` | 1–32 unique R IDs (`R` followed by at least two digits) |
| `dependency` | `{ name, version, versionSource }`; exact version/revision and its source locator, or literal `unknown` |
| `assumptions` | 0–8 nonempty strings describing applicability conditions |
| `status`, `fact`, `uncertainty` | `established` with nonempty fact and empty uncertainty, or `unresolved` with null fact and 1–8 uncertainty strings |
| `sources` | 0–8 objects `{ kind, location, version, applicability, supports, conflict }` |
| `budget` | `{ inspections, minutes }`: integer 0–8 and finite number 0–10, including failed accesses |
| `supersedes` | prior current record ID or null |

Source `kind` is `installed-source`, `installed-types`, `official-docs` or
`first-party-spec`. `location` contains the path/URL plus precise symbol,
line or section. `version` identifies that source's version. `applicability`
is `applicable`, `mismatch` or `unknown`; applicable sources must match the
dependency version exactly. `supports` is a nonempty statement or null;
`conflict` is a boolean declaring a contradiction. Installed sources precede
online ones in inspection order. `budget.inspections` is at least the source
count; failed inspections may leave no source. Zero sources is legal for an
unavailable unresolved question. Every string is at most 2,000 characters;
the candidate and published encoding are each at most 64 KiB, and a run holds
at most 128 records. Publication uses compact JSON when indentation would
exceed the read limit.

Establishment requires a known dependency version and version source, at least
one applicable support, no uncertainty, and no conflicting source except one
explicitly classified as a different-version mismatch. Unknown applicability
with a conflict blocks establishment. Partial observations in unresolved
records stay in `sources[].supports`, never `fact`. A mismatch classification
requires a known source version different from the dependency version.

These are structural checks, not proof of source meaning, authority or
exhaustiveness. The read-only procedure must justify classifications. Keep
locators relative to the project root or absolute external URLs, not the
run directory, so closing/reopening does not invalidate provenance.
Blind readers receive neither these records nor producer research notes.

Evidence source workspaces remain available until the [atomic import/publication receipt](verification.md#atomic-import-and-publication) confirms the exact destination records. An existing sealed execution directory cannot be reused for another attempt.

## Reusable Replay Tools

Run-local `_orchestrator/<tool-id>/<script>.mts` holds coordinator/replay tools
needed after workspace cleanup. Optional verification-3 `replayTools` entries
contain `id`, `path`, `sha256`, `checkIds` and original `invocation`. IDs are
unique across tools and evidence; metadata and bytes are immutable. Record a new
ID for changed tooling. Original check-execution invocations are never rewritten.
The installed import command accepts tool IDs in the same source map as captures,
and issues cleanup eligibility only after publication. Run-relative paths survive
closure/reopen relocation; a successor run has its own directory and collection.

Resume through `--project` checks hashes without executing scripts. Missing or
changed tools make replay unavailable, never successful by reconstruction. Recover
preserved bytes or disclose the limitation. Temporary disposable scratch remains
legal when it is not the only copy needed later. The coordinator directory and
its metadata are excluded from blind readers. Executors receive only bounded
replay material; storage never expands their allowed inputs.
