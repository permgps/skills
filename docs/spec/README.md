# Behavior Specification

This directory defines **what Maestro does**, and only Maestro. It is the source
every future `skills/maestro/SKILL.md` and `phases/*.md` file is written from.

It is not a set of agent instructions. A phase file tells an agent how to act;
these documents state the behavior that agent must produce. When the two
disagree, this specification is right and the phase file is a bug.

The package holds a second skill, and it has a second specification.
[`scout/`](scout/README.md) defines **what Scout does** and is the source
`skills/scout/SKILL.md` is written from. The two are separate directories
because they are separate skills: Scout runs before a прогон starts and produces
no run artifact, so nothing in this directory describes it and nothing in
`scout/` may restate a rule that lives here. Where Scout needs one of these rules
it links to it, under the one-owner rule below, which spans both directories
rather than each of them separately.

A прогон runs the same with Scout absent. Nothing in this directory is
conditional on the other skill existing.

## Reading Order

| # | Document | Owns |
|---|---|---|
| 1 | `vocabulary.md` | Every user-facing term, the stage labels, and the banned synonyms |
| 2 | `safety.md` | The rules that hold at every setting, and what happens when one breaks |
| 3 | `dials.md` | Registers, languages, modes, depths and models, their triggers and resolution |
| 4 | `phases.md` | The phase order, what each reads and produces, the OpenSpec reading and export, the per-mode matrix |
| 5 | `gates.md` | G1–G4: when each runs, what passes it, what a failure does |
| 6 | `artifacts.md` | Every file a run writes, its single writer, its lifecycle |
| 7 | `state-contract.md` | The run-state schema, who writes it, how it is versioned |
| 8 | `verification.md` | Evidence, coverage, aggregation, decisions, and closure |
| 9 | `dashboard.md` | What the dashboard renders, and what it may never read |
| 10 | `hosts.md` | What a прогон needs from an agent host, and what a missing capability costs |

Read them in that order once. After that each document stands alone, which is
the point: a phase file being written needs one of them, not all ten.

## Identifier Schemes

| Scheme | Shape | Assigned in | Example |
|---|---|---|---|
| Requirement | `R` + two digits | manifest phase | `R07` |
| Task | two digits | plan phase | `03` |
| Gate | `G` + one digit | fixed by this specification | `G2` |
| Safety rule | `S` + one digit | fixed by this specification | `S4` |
| Stage id | lowercase, single word | fixed by `phases.md` | `briefing` |
| Discovered fact | `D` + two digits | build phase | `D01` |

Identifiers are never reused inside a run and never renumbered. A dropped
requirement keeps its id and gains a status; it does not vanish, because a
manifest whose numbering shifts cannot be checked against anything.

## Rules For This Specification Itself

1. **One owner per statement.** A rule lives in exactly one document. If two
   documents need it, the second links to the first. Two copies drift, and the
   drift stays invisible until a gate disagrees with itself. **The rule spans
   `scout/` too.** Two specifications in one tree is exactly the arrangement in
   which the same sentence acquires two homes, so the boundary is stated as a
   test rather than a preference: a statement belongs here when it is about what
   a прогон does, and there when it is about what Scout does before one starts.
   A statement that seems to be about both is about neither — it is two
   statements, and they are written separately.
2. **Behavior, not phrasing.** No document here contains text meant to be pasted
   into a prompt.
3. **Machine-checkable where it matters.** The tables named in the next section
   have a fixed column layout because `scripts/validate/spec-integrity.ts`
   parses them. Renaming a column is a breaking change to that script.
4. **Russian appears only as data.** These documents are English. A Russian
   string inside them is always a user-facing label being defined, never prose.
   Since the language dial, every such label has an English twin in a `(en)`
   column beside it, and that twin is data in exactly the same way — English
   prose and an English label are told apart by which column they sit in.

## Machine-Readable Tables

| Document | Table | Required columns |
|---|---|---|
| `vocabulary.md` | Stage labels | `Stage id`, `Label`, `Label (en)` |
| `vocabulary.md` | Banned synonyms | `Banned`, `Use instead` |
| `vocabulary.md` | Banned synonyms (en) | `Banned (en)`, `Use instead (en)` |
| `vocabulary.md` | Plain words | `Shorthand`, `Say instead` |
| `vocabulary.md` | Plain words (en) | `Shorthand (en)`, `Say instead (en)` |
| `phases.md` | Phases | `Id`, `Name`, `Stage`, `Reads`, `Produces` |
| `phases.md` | Mode Matrix | `Phase`, then one column per mode defined in `dials.md` |
| `dials.md` | Modes | `Mode`, `Default`, `Human gates` |
| `dials.md` | Register | `Register`, `Default`, `What changes` |
| `dials.md` | Language | `Language`, `What changes` — and no `Default`, because it is derived |
| `gates.md` | Gates | `Gate`, `After phase`, `Pass condition` |
| `artifacts.md` | Run artifacts | `Artifact`, `Writer`, `Readers`, `Mutable` |
| `state-contract.md` | State fields | `Field`, `Type`, `Written in`, `Read by` |

`dials.md`'s `Default` column has a second reader:
`scripts/validate/dials-defaults.ts` holds each dial's value set and its marked
default to the same answer in this document, the bundle's `phases/0-dials.md`
and its `SKILL.md`. The bundle has no column to put a default in, so it declares
one in a sentence — «Built-in default for `mode`: `semi`» — and that phrasing is
the contract the checker reads. **The sentence names the dial**, because a file
declaring two of them would otherwise read as one dial's default stated twice.
A project's own pinned default lives in the user's `.maestro/config.json` and is
outside anything this repository can check.

The validator enforces that gates point at phases that exist, that every
artifact has exactly one writer, that every state field is produced and consumed,
that the stage sets in `phases.md` and `vocabulary.md` are identical, that the
mode matrix has one row per stage and one column per mode with no cell left
empty, and that no banned synonym appears in any defined label.

`vocabulary.md`'s `Shorthand` column has its own reader:
`scripts/validate/dashboard-integrity.ts` holds every plain string the dashboard
ships against it, and requires each region — and each of the eight стадии of the
timeline — to be explained in both registers rather than only in the one its
author was reading in. It reads the plain block
as source rather than calling it, because a branch never taken still ships. A
label defined anywhere in `vocabulary.md` is exempt in its exact form, and only
in that form — the popover beside «Гейты» is the thing that teaches the word,
and one forbidden from naming it could not. **The chat has no such reader**:
it is composed at run time, and the rule for it lives in the bundle's
`SKILL.md`. That difference is stated in `vocabulary.md` rather than left to be
discovered.

The `Banned` column has **two** readers, and they cover different surfaces.
`spec-integrity` holds it against every label defined in this directory;
`dashboard-integrity` holds it against every sentence the page ships, in both
registers. The second is not a duplicate of the plain-word scan above it:
shorthand is a rule about the plain reader and a banned synonym is a rule about
everyone, because a second name for a thing already named leaves the reader who
meets both with no way to know they are one thing.

## Running The Checks

```bash
npm run check                                          # everything below, in order

node scripts/validate/spec-integrity.ts docs/spec      # this specification vs itself
node scripts/validate/spec-integrity.ts docs/spec/scout    # and Scout's, under its own profile
node scripts/validate/bundle-integrity.ts skills/maestro   # the skill bundle's structure
node scripts/validate/bundle-integrity.ts skills/scout     # and Scout's, whose steps live in steps/
node scripts/validate/dashboard-integrity.ts \
  skills/maestro/assets/dashboard.html docs/spec           # the dashboard asset
node scripts/validate/state-matches-spec.ts docs/spec  # the contract vs its code
node scripts/validate/host-degradation.ts \
  docs/spec skills/maestro                               # host degradations vs the bundle
node scripts/validate/repair-doors.ts \
  docs/spec skills/maestro                               # the repair phase's doors
node scripts/validate/dials-defaults.ts \
  docs/spec skills/maestro                               # the mode set and its default
node scripts/validate/gate-readers.ts \
  docs/spec skills/maestro                               # what each blind reader is handed
node scripts/validate/report-sections.ts \
  docs/spec skills/maestro                               # the отчёт's sections, both copies
node scripts/validate/viewer-ownership.ts skills/maestro    # the view boundary
node --test 'scripts/**/*.test.ts'                     # the checkers themselves
node scripts/validate/readme-references.ts README.md   # the root README's links, scripts and sections; held by the suite above
npm run parity:browser                                 # real pointer regression; requires browser and loopback
npm run parity:workflow                                # real independent discovery; requires Codex CLI

LOG_LEVEL=DEBUG node scripts/validate/spec-integrity.ts docs/spec
```

Scripts are TypeScript and run directly: Node 22.18+ strips the types, so there
is no build step between the source and the command above. `npm run typecheck`
runs `tsc --noEmit` separately when only the types are in question.

`dashboard-integrity` takes the asset and the specification directory, and
defaults to both paths above. It proves the page is self-contained and that the
labels, stage order and gate map it copies still match `vocabulary.md`,
`phases.md` and `gates.md` — the page holds those copies because the state
stores ids and labels are resolved at render time, and an unchecked copy drifts.
It also proves that nothing the page shows is mute: every region and every
стадия must answer in both registers and both languages, and the стадия rows —
which are drawn at run time and so cannot be read statically — must be built
with the button that opens them.

`bundle-integrity` takes a bundle directory and proves its structure: the
frontmatter, every link, that no phase file reaches another, and that every phase
and brief is reachable. For Maestro it also proves that `SKILL.md` › *Recovery*
names no phase file to re-read after a compaction except `phases/8-repair.md`,
and that the condition limiting that re-read to a repair in flight is still
there ([`phases.md`](phases.md), *Loading Rule* and *Recovery*). It also proves that every brief under `prompts/` keeps its
субагент a leaf ([`phases.md`](phases.md), *A Субагент Is A Leaf*). The brief
must carry the rule's sentence itself, matched with whitespace normalised so that
re-wrapping a paragraph is not a failure. Unlike `viewer-ownership`, no marker is
used here, because this sentence is identical in every brief and is the
instruction itself: a marker would still pass after the sentence beside it was
deleted.

For Maestro it also holds two things its profile declares. **The resident
budget:** `SKILL.md`'s line count and the length of its `description` each have
an exact ceiling in `MAESTRO_BUNDLE`. A file over its ceiling is refused, and so
is a file under it, until the constant is lowered to match. So the number can
only fall, and a shortening that leaves the old ceiling in place fails the run.
The ceiling makes room costly; it does not keep the reasoning in
[`phases.md`](phases.md) *What Stays Resident* out of the file — the sentence
test does that. **Who starts the skill:** only the user, and every host with a
documented declaration is told. Claude Code and dsh read
`disable-model-invocation: true` from the frontmatter, and Codex reads `policy.allow_implicit_invocation: false` from
`agents/openai.yaml`. The bundle is refused when either declaration is missing,
so the two cannot drift apart ([`hosts.md`](hosts.md) *Who Starts The Skill*).
Two things are not held. One is whether a kept sentence changes the прогон's
behaviour: the ceiling holds length, and which sentence goes is judgement.
The other is Scout, whose profile carries neither rule.

`host-degradation` takes the same two paths and proves that a capability
[`hosts.md`](hosts.md) marks as degrading has both of its halves inside the
bundle: preflight establishes it by trying it, and the phase that spends it says
what its absence costs. The first end-to-end прогон is why the check exists —
the rule for a missing worktree lived only in `references/hosts.md`, which is
opened only on a host the прогон was not running on, so the wave that lost its
isolation had nothing to read. The two halves are marked in the phase files with
`<!-- maestro:probes:<capability> -->` and `<!-- maestro:degrades:<capability> -->`,
and a capability the specification calls a stop condition may not carry the
second one. It also holds the bundle's own `references/hosts.md` against this
document: every degrading capability owes a cost row there, each row names the
capability it is the runtime half of, and a row that stops the прогон where the
specification says it narrows — or the reverse — is the same defect seen from
the reference side.

`gate-readers` proves that every independent reader — the gate readers of G1,
G2, G3 and G4, and the standards, existing-code and commit readers that gate nothing —
is handed exactly
what [`gates.md`](gates.md) says it is. That
list lives in five places: the gate table, the phase table, the phase file, the
reader's own brief in `prompts/`, and `SKILL.md`. Four of them are prose a model
reads at run time; the brief is the fifth, and it was the one nothing compared —
a reader whose inputs drifted was still a reader, and the gate would report
against a list nobody had agreed. `gates.md` therefore carries the list a second
time as a table, and this check holds each brief's own declaration to it name
for name, naming both places when they disagree.

Architectural-decision scenarios live in
`scripts/validate/fixtures/architectural-decisions/scenarios.mts`. Its
`prepareDecisionScenarios(root)` creates disposable projects and separate reader
inputs for accepted, superseded, absent, conflicting, incomplete and unknown
records. Expected outcomes stay outside those inputs. Fresh reader runs exercise
the shipped prompts; they are separate from `npm run check`, which holds the
declared boundaries and anchors rather than judging semantic relevance.

OpenSpec scenarios live in `scripts/validate/fixtures/openspec/scenarios.mts`.
Its `prepareOpenSpecProject(root)` writes a disposable project by hand, with
approved specs, an earlier Maestro change, a foreign proposal and an archived
change; nothing in it is copied from OpenSpec (D1). Expected outcomes stay
outside what any reader is handed. Fresh-context runs exercise the briefing
rule, the existing-code reader and the OpenSpec writer, and they are recorded
in `docs/parity-verification.md` › *OpenSpec Interoperability*.
Under `npm run check`, `scripts/openspec/openspec.test.ts` reads the same
project's OpenSpec index and holds it to the fixture's expected outcome.

It reads both the `Given` and `Withheld` columns against named tables in each
reader brief. It also holds who is handed `codebase.md`: the G3 consistency and
conditional G2 architecture rows must give it, every other row must withhold it, `executor.md` names it in its
opening, `reviewer.md` in what it has not seen, and no other brief mentions it.
It holds the places the standards reader's documents are gathered from: phase
6's step, [`phases.md`](phases.md) › *One Standards Pass* and the brief each
name every host's memory file, taken from the runtime's host table, and
`CONTRIBUTING*`, `CODING_STANDARDS*`, `STYLEGUIDE*` and `docs/`. This checks declared input boundaries; an actual dispatch still
needs workflow evaluation because a prompt file cannot prove what the agent
received at run time.

`report-sections` proves that the отчёт's sections are one list. The bundle's
acceptance phase and [`phases.md`](phases.md) each carry a `| Section | Holds |`
table; their Section columns must name the same sections in the same order,
both must carry *Questions to forward*, *Hard to undo* and *Checks to run on the
target*, and neither they nor
[`artifacts.md`](artifacts.md) may say how many sections there are — a count in
prose had already been written out six times, and it is the copy nobody updates.
It reads the bundle and this specification, never a прогон's `report.md`.

`repair-doors` proves that every door into the repair phase declared in
[`phases.md`](phases.md) is listed by the bundle's own repair phase and marked
`<!-- maestro:opens:<door> -->` in the phase that sends work through it. The same
прогон is why: the specification's prose said repair had two entrances, a
paragraph forty lines below described a third, the bundle said three, and the
build wrote «carried to the repair phase» into a row for which none of them
existed. A door nobody opens is a promise, and this is the check that reads it
as a defect.

Pass a directory to the validator to check a different tree; it defaults to
`docs/spec`. **Which profile it applies is resolved from the directory's own
name**, not from its path: a directory called `scout` is checked against Scout's
required documents and declared tables, anything else against these. That is why
this run does not reach `scout/` on its own — it reads its directory
non-recursively and filters for names ending in `.md`, so the subdirectory is not
among them, and widening it to walk would make every rule here apply to a tree
that does not have the same documents. `LOG_LEVEL` accepts `DEBUG`, `INFO`, `WARN`, `ERROR` and defaults to
`INFO`, so a CI run can be quietened without editing the script. Use the glob
form for the tests — a bare directory argument is not resolved as a test target.

Exit codes: `0` clean, `1` the specification contradicts itself, `2` the
directory could not be read.

## Measuring A Finished Прогон

```bash
node scripts/metrics/measure.ts <project>/.maestro   # or: npm run metrics -- <project>/.maestro
node scripts/metrics/measure.ts <project>/.maestro --json
```

The target is the directory that holds `state.js` — `.maestro/`, beside the run
directories, which is also the default — or the `state.js` file itself.

Every figure comes from `state.js` and nothing else, which is the rule
[`dashboard.md`](dashboard.md) sets for the same reason: a measurement that
reached into `manifest.md` or a task file would be a second source of truth about
a прогон. What the state does not record is printed as a dash rather than
inferred from a neighbouring field.

**A прогон can be measured after its project has moved on.** A gate refuses a
state whose evidence no longer matches the files. This command and
`metrics:cost` read the state as a record instead, and the `recorded evidence`
line says how many files the checks cite have changed or gone since. No figure
depends on that line, and a measured прогон is not a verified one. A malformed
state is still refused.

Exit codes are `0` measured and `2` the state could not be read. There is no `1`:
this script checks nothing, and a прогон that went badly is measured exactly as
successfully as one that went well.

### The Retrospective

The last section, `retrospective`, is for whoever maintains Maestro rather than
for the user. It groups what the прогон recorded about itself into five classes,
always in this order, each labelled by what it would propose:

| Class | Proposes | Read from | Cites |
|---|---|---|---|
| withheld requests | judgement | `signals` lines of kind `withheld-request` | `SIG-N` |
| briefs exceeded | judgement | `signals` lines of kind `brief-exceeded` | `SIG-N` |
| writes outside files | mechanical | `signals` lines of kind `out-of-zone-write` | `SIG-N` |
| superseded readiness | mechanical | `verification.readiness[].supersedes` | `RD-a→RD-b` and the probes that did not pass |
| repeated defect causes | judgement | same-cause `repeatKind` attempts, and a non-`product` `causeClass` shared by live defects of two or more таски | `RA-N (DF-M)`, `DF-N (<cause>)` |

**Mechanical** proposes a validator; **judgement** proposes a prompt rule. A
class with something cited prints its proposal on the line below. The proposals
are prompts for a maintainer, not verdicts: nothing at `npm run check` proves
one right. `product` defects are not cited, because a product defect in several
таски is the work repair exists for; the other causes recurring point at the
прогон's method.

**"not recorded" is not zero.** The first three classes read `signals`, which
a прогон begun before the field existed does not carry; the last two read the
version-3 verification record, which contracts below 6 do not carry. Either
prints `not recorded`. Only structured fields are read: a `counterexample` or
a `diagnosis` is prose, and grouping prose by resemblance would make the
retrospective an opinion.

## Measuring What A Прогон Cost

```bash
node scripts/metrics/cost.ts <project>   # or: npm run metrics:cost -- <project>
node scripts/metrics/cost.ts <project> --run <state> --log-dir <dir> --json --out <file>
```

`measure.ts` keeps its rule; this is its sibling and reads three sources, each
named in the output: the host's transcripts (Claude Code only; any other
`--host` exits `2`), the run's `state.js`, and git.

- **One model call is one unique message id** across every transcript file.
  The host writes a call as a line per content block, each carrying the same
  usage, and a resumed session replays earlier records into its new file, so a
  sum over lines overstates every total.
- **Units** weight each call's usage by its model's price ratios to that
  model's own uncached input: cache writes 1.25 (5-minute) and 2 (1-hour),
  output 5, cache reads 0.1 except on models priced lower. They are ratios, not
  money, and a run on several models says its units do not convert.
- **Roles** come from the dispatch label [`dials.md`](dials.md) › *Who Runs On
  Which Tier* sets, `maestro:<brief> [NN]`. The forms recorded прогоны wrote are
  read too: `executor task 05`, `reviewer re-review task 05`, and
  `executor repair DF-12`, which is the таск that defect was recorded against. An
  id counts only when the state holds it, a label naming several таски belongs to
  none, and a number after another word, as in `wave 02`, is never a таск. Five
  role names that are not briefs are read through a fixed list
  (`scripts/metrics/roles.ts`), and the output counts them. A таск's later
  executor contexts count as repair, as does one whose label says `repair`; a
  context handoff is counted as repair too. A context without a readable label is
  reported as unattributed with the reason, never guessed.
  The orchestrator is the run's main session inside the window: its calls of
  the `maestro` skill, and those recording no skill in a session that records
  `maestro` somewhere, a resumed one's replayed records included. Another
  skill's calls, and a second terminal's in the same project, are counted
  apart. A log where no session records `maestro` cannot tell them apart, so
  every main session is counted and the output says so.
- **The window** runs from `startedAt` to `finishedAt`, or `updatedAt` while
  the run is open; idle time is the closed `waits` (contract 9 on), and before
  that it is `not recorded`.
- **The volume estimate** is set against the lines git says each таск changed, as
  a ratio for the run and as the median per таск, because one таск that commits
  bulk data can carry the run's ratio. A таск with a commit git cannot read is
  named and left out.
- **Peak context** stands beside the таск's `handoffs` and the times the host
  compacted the executor. A compacted context peaks at the host's threshold, so
  its peak says nothing about the таск's size.
- **Whether a review blocked** is read from the version-3 verification record:
  a defect on that таск whose root finding came from the reviewer. The review
  file is prose and is not parsed.

No message text, tool input or dispatch description is printed. Exit codes are
`0` measured and `2` the arguments, host, state or transcripts could not be
read.

## Running The Gates

```bash
node scripts/gates/check-g1.ts <run-dir>   # after брифинг: every требование has a status, every answer its chosen option
node scripts/gates/check-g2.ts <run-dir>   # after the spec: none left open
node scripts/gates/check-g3.ts <run-dir>   # after the plan: the map holds both ways, producers and the skeleton are strong, and every comparable is cited
node scripts/gates/check-g4.ts <run-dir>   # after приёмка: current checks and coverage establish G4
node scripts/gates/debug-tags.ts <run-dir> [repo-dir]   # in review: no таск leaves a [maestro-debug:…] line behind
node scripts/gates/one-way.ts <run-dir> [repo-dir]      # in review: oneWay records every mechanical one-way change
```

Independent G1 source audit, G2 intent/reference discovery, and G4 blind discovery
have a semantic half no mechanical gate can establish. The scripts validate
records and declared evidence. The shipped helper performs the same structured
publication checks; actual reader execution remains a separate prerequisite.

These are **not** part of `npm run check`, and no phase file names them. They
read a прогон's `state.js` — a file this repository never contains — so there is
nothing here for them to run against. `<run-dir>` defaults to `.maestro`.
`debug-tags` also reads git: it shows each commit in `tasks[].commits` from
`[repo-dir]`, which defaults to the directory holding the run directory, and a
commit it cannot show is the same `2` as an unreadable state.

What they are for is making each gate's pass condition executable and tested
rather than only described. `scripts/` ships with this repository and not inside
the skill bundle, so a прогон in a target project cannot reach them; the phase
file states the same condition in the orchestrator's own terms, and these say it
in a form that can be proven.

Exit codes: `0` the gate passes, `1` it fails with findings, `2` the state could
not be read at all. The last is kept distinct because an unreadable state is not
a failed gate — nothing was checked, and reporting it as a failure would send a
phase back to redo work that was never judged.

## Completion Protocol Structure

Contract-6 completion records — verification 3, with readiness, defects and
strategy reviews — are compared with the exact field declarations in
`verification.md`; the bundled helper and dashboard must declare the same
version. `npm run bundle` checks entry inputs, numbered actions, output fields,
missing-capability outcomes, examples, and next actions for fifteen owning
procedures. Existing reader, repair-door, host, and viewer checks preserve their
handoff boundaries. These structural checks cannot establish source-inventory
completeness or whether a repair strategy is substantively new.

## External-Contract Research Checks

`node --test scripts/validate/technical-research.test.mts` checks bounded
provenance records and drives the copied `sync.mts --research-record` command.
It covers installed/latest version mismatch, conflicting and unavailable
sources, immutable retries, supersession, malformed history, legacy state,
closing/reopening relocation, a second run and the repository's real package
metadata. `npm run readers` holds research withholding even when both sides of
a declaration drift together; bundle mutation tests hold conditional dispatch
and freshness at spec, plan, build and repair.

Volume-sized cut scenarios live in
`scripts/validate/fixtures/volume-cut/scenarios.mts`. Its
`prepareVolumeScenarios(root)` writes each scenario's `spec.md`, and
`codebase.md` where the project has code, into a disposable directory. The
three scenarios are an 18-edit list under the ceiling, a build of about 7,000
lines, and two neighbours with a README. The per-item estimates and the
expected cut stay outside those inputs. Fresh readers apply the plan phase's
step 2 to them and to the recorded прогоны, and the readings are recorded in
`docs/parity-verification.md` › *Volume-Sized Cut*. `npm run check` holds only
that each scenario is the case it claims to be; whether a reader cut it well
is judgement.

Synthetic source scenarios live in
`scripts/validate/fixtures/technical-research/scenarios.mts`. Fresh-context
reader evaluation exercises version mismatch, source conflict and unavailable
access; a separate handoff evaluation checks no-dispatch local changes and
superseding unresolved evidence. These are prompt evaluations, not a live
Maestro run or proof that a real external source was interpreted correctly.
The helper checks structure and declared provenance only. It never fetches
sources or establishes their truth.
