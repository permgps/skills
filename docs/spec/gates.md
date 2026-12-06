# Gates

Four gates. Each one runs after a phase, in every mode, at every depth. A gate
that fails is not a warning: the phase is redone.

| Gate | After phase | Pass condition |
|---|---|---|
| G1 | briefing | Every требование has a status and no unexplained open entry; every `answers.md` entry that offered options marks exactly one recommended and records the chosen option in full; contract 5 also requires a fresh returned independent source audit and frozen initial agreement |
| G2 | spec | Every live требование is dispositioned; independent intent and raw-reference passes find no unresolved mandatory coverage gap; when relevant architectural records exist, the contextual architecture reader finds no unresolved contradiction |
| G3 | plan | Every in-spec or placeholder требование maps to an obligation and implementation owner; every required check has an execution owner that transitively depends on each integration dependency; no two таски share a file unless one transitively blocks the other; a task reader finds each task executable, and a plan-consistency reader given every task file (without its generated facts section, with `shared.md` once) finds no coordination defect between them, each reader's return covering every unit, таск and seam it was asked about; from contract 8, every producer in the Seams table and the skeleton (the sole таск of wave 1) are `strong`, each task file's `Model` row agrees with `tasks[].model`, and each task file's `References` row cites only ids the register holds, each with a location, while every available visual reference and contextual example is cited by some таск |
| G4 | acceptance | Current, applicable evidence and independent discovery cover the current contract; failures and incomplete checks are reconciled under [`verification.md`](verification.md); contract 6 also closes `completed` with no open defect, and stops after an exhausted budget only with a `budget_exhausted` strategy review |

## Evidence

| Gate | What proves it |
|---|---|
| G1 | The status map has no unexplained open entries; each `answers.md` entry with options carries a gist, one recommendation, an `Answer:` and a `Chosen:` that names an offered option or `own answer`; v5 has a current source/manifest audit and initial agreement baseline |
| G2 | Status map, obligation/source coverage map, independent intent and raw-reference discovery findings; conditional architecture-reader findings and sourced decision dispositions |
| G3 | Requirement → obligation → implementation task and obligation → check → execution task mappings, including verification-only tasks; from contract 8, the Seams table's Producer task ids, and the `Model` and `References` rows of each task file, and nothing else of it, against `tasks[].model` and `verification.references`; the reader returns kept under `plan-reads/`, each covered by `sync.mts --plan-coverage`, and a `sync.mts --plan-units` that reports no violation |
| G4 | Current check executions, complete coverage reviews, union of substantiated findings, and a fresh acceptance round |

The requirement id is what makes a finding evidence rather than an opinion. A
G4 finding that names no `R##` cannot be counted against the coverage the
dashboard renders, cannot be handed to whoever repairs it, and cannot be told
apart from a remark about the build — so it does not satisfy the gate it was
produced by.

### What G1 Reads In `answers.md`

The entry shape is in [`artifacts.md`](artifacts.md). For every entry that put
options to the user, G1 reports a heading that is a bare `R##`, a count of
recommended options other than one, a missing `Answer:`, a missing
`Chosen:`, a `Chosen:` that is neither `own answer` nor one of the offered
options, and a `self-briefed` answer whose `Chosen:` is not the recommended
option. Entries without options — facts settled by reading, and runs recorded
before the rule — are not read, and a missing `answers.md` is a бриф that
opened no forks. A file that exists and cannot be read leaves the gate
unchecked, never passed.

Nothing checks whether the recommendation was the right one, whether the
question was worth asking, or whether the chosen text was shown back to the
user. Those stay the phase file's discipline.

### What G3 Reads In The Task Files

From contract 8, and never below it, G3 reads two rows of each task file: `Model`
and `References`. The register is `state.verification.references`;
`reference.md` is only its projection. A `References` cell reads `none`, or
holds one or more `REF-*` ids in backticks, each followed by its location; an
id not in backticks is prose. G3 reports a task file with no `References` row,
a row that is neither form, a cited id with no location, and a cited id the
register does not hold. It reports, once each, every reference that is
available and whose role is `visual_reference` or `contextual_example` and that
no таск cites. An authoritative behaviour, a reference of role `other`, and an
unavailable reference may stay uncited, and citing one is allowed. A reference
the user replaced is recorded by briefing as `other`, so only its replacement
is required. Findings come
in task order, then in register order; a таск with no task file is reported by
the `Model` half alone.

Nothing checks that a location matches the register's wording, or that a таск
cites the right reference rather than some reference. Those stay the plan
phase's discipline and the plan-consistency reader's.

## Why The Manifest Is Checked Twice

G2 and G4 are the same question asked at the two ends of the run: does this match
what the user actually said, with our paraphrase of it taken away. G2 asks while
the answer is still a paragraph of spec and cheap to change. G4 asks when it is
the last chance to know.

Everything between them measures against the contract the executors were
actually given — the task file the plan cut out of `spec.md`, and the
boundaries in `interfaces.md`. Not `spec.md` itself: an executor never sees
it, and judging one against words it never saw produces findings nobody can
act on.

## What "Blind" Means

At G4 the acceptance check is performed by a reader that has `manifest.md`, the
dated additions in `brief.md`, and the running build, and does **not** have
`spec.md`, the plan, the task files, the review notes, or the бриф's original
text. The withholding is the mechanism: a reader who has seen the specification
will confirm the specification, not the бриф.

**The бриф's original text is withheld, and its additions are not.** That reads
like an inconsistency and it is not one. The original text is what the манифест
was numbered from, and it was shown back to the user at G1 as the agreed
contract — so a reader holding both would be holding two copies of one thing and
would answer from the looser one exactly where they disagree, which is the
disagreement this gate exists to surface. An addition never passed G1. It is
what the user said *after* the contract was agreed, and no reading of it has
been agreed by anybody, which is precisely why it has to travel as the user's
words alone rather than as a paraphrase — and why the reader is told, in its own
brief, that the quotation wins over any line the прогон wrote beside it.

### What Each Independent Reader Is Given

Source audit precedes agreement and is a G1 prerequisite; G2, G3 and G4 also
use independent subagents — G3 two of them, a task-file reader per таск and one
plan-consistency reader. Each of those
readers is handed a fixed list of things. The same list otherwise lives in five
places: this table, the phase table, the phase file, the reader's own brief, and
`SKILL.md`. The last of those is the one that drifts, because it is the one
nothing compares.

So the list gets a machine-readable form. `scripts/validate/gate-readers.ts`
holds every reader's brief to the `Given` and `Withheld` columns below, name for name: a name
present in one and not the other is a finding that names both places.

Four more readers and one writer are held here and gate nothing. The standards reader is
dispatched once after review over the whole прогон; its output is observations
only. The existing-code reader is dispatched once at the start of the spec
phase, in a project with code; its text becomes `codebase.md`, which only the
plan-consistency and conditional G2 architecture readers below are given. The
commit reader is dispatched by preflight only when more than thirty commits over code landed
since the last closure; its at most ten lines replace the list in `prior.md`.
The technical researcher answers one material external-contract question with
a bounded read-only search; it receives only its question envelope and project
root. The OpenSpec writer is dispatched once after a closure that exports, in a
project with OpenSpec; it drafts one change from verified requirements and is
withheld `codebase.md` like the blind readers. The blindness of all five is
held the same way as the gate readers'. The same check holds the places the
standards reader's one input is gathered from, named alike in phase 6, in
[`phases.md`](phases.md) and in the brief.

| Gate | Reader's brief | Given | Withheld |
|---|---|---|---|
| G1 source | `manifest-reader.md` | redacted source snapshots, candidate manifest | coordinator clause inventory, spec.md, answers.md, tasks, prior audit conclusions, `prior.md`, `codebase.md`, `research/` |
| G3 task | `task-reader.md` | the task file, `interfaces.md` | `spec.md`, `manifest.md`, the other task files, `prior.md`, `codebase.md`, `research/` |
| G3 consistency | `plan-consistency-reader.md` | every bare task file, `shared.md`, `interfaces.md`, `codebase.md` | `spec.md`, `manifest.md`, `prior.md`, `research/` |
| G2 intent | `independent-reader.md` | `brief.md`, `spec.md` | the манифест, `answers.md`, this phase's own reasoning, `prior.md`, `codebase.md`, `research/` |
| G2 architecture | `spec-architecture-reader.md` | `spec.md`, `codebase.md`, `manifest.md`, `answers.md` | `brief.md`, `prior.md`, the plan, prior verdicts, the repository, `research/` |
| G2 reference | `reference-reader.md` | user preservation request and current additions, neutral reference register, raw reference sources | generated inventory conclusions, implementation rationale, prior verdicts, `prior.md`, `codebase.md`, `research/` |
| G4 | `acceptance-reader.md` | `manifest.md`, the additions block of `brief.md`, neutral raw reference register and capture identity, the running build | `spec.md`, the plan, the task files, `reviews/`, prior dispositions, the бриф's original text, `prior.md`, `codebase.md`, `research/`, `openspec/` |
| standards (no gate) | `standards-reader.md` | every таск's per-commit diffs, the project's documented standards | `spec.md`, `manifest.md`, the task files, `interfaces.md`, `reviews/`, `prior.md`, `codebase.md`, `research/` |
| existing code (no gate) | `existing-code-reader.md` | `manifest.md`, `answers.md`, the repository, changed since the last closure | `brief.md`, `spec.md`, `prior.md`, `codebase.md`, `research/` |
| technical research (no gate) | `technical-researcher.md` | question envelope, the project root | `brief.md`, `spec.md`, `manifest.md`, `prior.md`, `codebase.md`, `research/` |
| commits (no gate) | `commit-reader.md` | the project root, the range | `prior.md`, `PROGRESS.md`, `brief.md`, `spec.md`, `manifest.md`, `codebase.md`, `research/` |
| OpenSpec writer (no gate) | `openspec-writer.md` | `manifest.md`, `answers.md`, `spec.md`, task titles, the verification projection, the OpenSpec index, the main specs of the forks, the run directory and the closing day | `brief.md`, `reviews/`, `prior.md`, `codebase.md`, `research/` |

The G2 architecture reader is contextual, not blind: it is dispatched only when
`codebase.md` contains relevant decision records. It compares the spec with
current constraints and explicit, sourced departures; obsolete records cannot
block a spec. Incomplete discovery remains a limitation, never proof of absence.
Its return participates in the existing G2 budgets. It is never handed to the
blind intent, reference or acceptance readers. See `phases.md` under *Existing
Architectural Decisions* for discovery and conflict handling.

The reference reader's first discovery pass is not bounded by the generated
inventory. The orchestrator then reconciles its findings with all other
origins and executes the scheduled checks. A source signature or matching
digest cannot satisfy a browser behavior check. A browser capability limit
makes affected checks incomplete, with G4 `pending` unless an established
failure already makes it `failed`. Required parity is checked at every mode and
depth. A completed acceptance stage says the phase ran; it does not
imply G4 passed or the product is verified.

A name in `Given` is something the reader's brief must declare it has; a name in
`Withheld` is one it must declare it does not have and will not ask for. The
list is short on purpose — a reader handed more than this stops being a reader
and becomes a second opinion on work it has already seen.

## Failure Behavior

- A failed gate returns control to the phase it follows. That phase runs again
  with the gate's findings as input.
- A gate may fail twice on the same finding. On the third failure the run stops
  and reports what cannot be satisfied, rather than looping.
- G1, G2 and G3 each run at most 60 rounds, whatever each round found. A round
  is one evaluation of the gate — its mechanical half, every reader dispatched
  for it, and what came back. A G3 return sent back to a fresh reader for the
  units it skipped belongs to the same round, and a later G3 round asks only
  about the units that changed (see [`phases.md`](phases.md) › *Task
  Granularity*). A failed round appends one line to the gate's
  `findings`, opening with the round number, so the count survives a compaction
  as the number on the last line. When the sixtieth round fails, and each
  sixtieth after it, the run stops on a question (`awaiting.kind` `answer`, the
  note naming the gate and the count of open findings) and shows that round's
  open findings with three answers: another 60 rounds; the next phase now, with
  the gate left `failed` and those findings quoted in the отчёт's *What is
  left*; or stop the run. The gate is not passed by the second answer — it is
  the user moving past it, and the state keeps saying `failed`.
- The rule above counts one finding; the round budget counts rounds. A run whose
  plan gate found something new in each of sixty rounds met only the first rule
  and never stopped: each fix gave a fresh reader new text to question, and the
  plan phase ran twelve hours. The round budget does not replace the first rule
  — one finding failing a third time still stops the run long before sixty.
- G3 also stops when its findings stop halving. The helper counts each saved
  round's open findings from the reader returns in `plan-reads/` — unit
  `finding` verdicts plus the distinct `CD-N` ids of each consistency return — and from round 5 compares the
  last round with the round four recorded rounds earlier. More than half is
  `stalled`, and the run stops on the round budget's question, in every mode:
  continue, which restarts the comparison so it can fire again four rounds
  later; the build now, with G3 left `failed` and its open findings quoted in
  the отчёт's *What is left*; or stop the run. Reaching the sixtieth round in
  the same round is one question naming both reasons. A run's plan gate ran
  twenty-four rounds overnight with findings falling 147, 102, 66, 66, 57, 40,
  46 and then creeping to seven, every one new: neither rule above could stop
  it before sixty, and the stall check would have asked at round 7.
- G4 runs at most two rounds per target revision: the first, and one after the
  repair of what it found (see *G4 Cannot Send Its Phase Back* below). What the
  second round finds is not sent to repair. The run stops on a question
  (`awaiting.kind` `answer`, the note naming G4 and the count of open findings)
  in every mode, `full` included, with three answers: close
  `closed_with_exceptions` on the user's acceptance of the set shown; close
  `stopped_incomplete`; or one more round, granted only by the user's words in a
  `limit_increase` with `targetRevision` and `rounds`. The same choice as a G1–G3
  round budget, with G4's closures in place of moving on to the next phase.
- Every other loop that can repeat is bounded, and G1 and G2 deliberately have
  no stall check:

  | Loop | Bound |
  |---|---|
  | G1, G2 rounds | the third-time rule and the 60-round budget. No stall check: their readers return no unit verdicts to count, and their rounds cost about a twentieth of G3's in the run that motivated the check (G2: eleven rounds, about 35 million tokens; G3: about 730 million) |
  | G3 rounds | the third-time rule, the stall check, and the 60-round budget |
  | G4 rounds | two per target revision, raised only by the user's round grant; a scope amendment starts a new revision with its own two. No 60-round budget and no stall check: each round is a whole blind reading over a running build, the most expensive reading in a run, so two is the bound |
  | A G3 return sent back for its missing units | twice per таск per round; a unit still unjudged after the third return is a finding of that round |
  | An executor's refused return | sent back once; a second refusal is an incomplete таск that goes to repair |
  | Repair | two attempts per root finding, the global repair budget, and a strategy review after a batch that closed nothing; only the user's words raise the limit |
  | Polish | retired: the dial value is kept as written and read by nothing |
- A gate is never "passed with notes". Findings are either acted on, or recorded
  as an explicit deferral against a requirement id, which itself changes that
  requirement's status.
- A G3 finding from the plan-consistency reader, or a mechanical collision, is a
  coordination defect. It is fixed in the task files or `interfaces.md` before
  any executor is dispatched and never reduces a requirement.
- A thin таск the plan-consistency reader observes — little work, and a natural
  neighbour it could join without breaking a cut rule — is an observation on
  the таск's `ok` line, never a finding, and it cannot fail G3. The plan merges
  the pair or keeps it and names the reason to the user
  ([`phases.md`](phases.md) › *Task Granularity*).

### G4 Cannot Send Its Phase Back

The first rule above was written for the three gates that can. Приёмка re-run
against the same манифест and the same build produces the same finding: acting
on a disagreement means changing the build, and the build is not what this phase
touches.

So G4 fails sideways rather than backwards. `report.md` is written whether the
gate passed or not — it is the record of what disagreed, and withholding it on a
failure would delete the evidence at the moment it matters most. G4 is recorded
`failed` with its findings, and **each disagreement travels to the repair phase
through the таски that carry its `R##`.** When those таски have been repaired and
re-reviewed, приёмка runs again — against a build that is now different, which is
the one condition under which asking the same question twice can produce a
different answer.

Two bounds stop this from circling. The first is the round budget above: a
target revision spends two rounds, and what the second finds goes to the
отчёт and the question, not to repair. The second round stays a whole blind
reading, because a fix can break a требование that passed, and only a whole
reading sees that. What is bounded is the repair that follows a reading. The
second is the two-failure budget: a disagreement that survives two repairs stops
the прогон, which names the требования and both attempts. Under contract 6 the stop follows the repair budget and its strategy
reviews: a disagreement becomes defects under the таски that carry its `R##`,
a batch that closed no таск triggers a strategy review, and a stop after an
exhausted budget carries the `budget_exhausted` review. A требование nobody can build is a fact about the требование, and it
is reported rather than retried a third time.

## Completion Extension Routing

Source audit is not a fifth gate. Read the bounded original-language snapshots
and candidate manifest in a fresh dispatch, discover clauses independently, and
return anchored mappings/findings before agreement. Later blind acceptance gets
neither snapshots, clause/audit conclusions, nor planned journeys or controls
in its initial handoff. Scheduled execution follows independent discovery.

G4 `pending` is an explicit output when checks, controls, independent returns or
required external prerequisites are missing. A startup code defect opens
`startup-defect`; a service/tool/value limitation records unavailable checks.
A coverage omission opens `coverage-omission` and adds check/task ownership,
invalidating affected passes. Repair never passes G4 itself. All mode/depth
combinations keep these rules. Exact records and transitions
live in [verification.md](verification.md).

Under contract 6, a failed readiness probe opens no repair door at all: it is
setup, corrected by a superseding readiness record. An unavailable probe makes
only the checks that declare it unavailable, and G4 `pending`. A product
failure on a ready candidate opens its door as before, as a defect under the
parent таск. Progress between rounds is reported as defects verified and таски
closed, never as findings filed.

## Codex Gate Dispatch

The [shared host contract](hosts.md#shared-codex-execution-contract) applies to
CLI and app independently. No reader receives coordinator history or the runtime
recipe. Use the declared Given/Withheld inputs and a full role prompt, with
fresh context explicitly selected. Missing isolation, an actual final return,
or trustworthy input evidence cannot establish a gate pass. Opaque envelopes
remain opaque; filesystem visibility and prompt inputs are separate evidence.

## dsh Gate Dispatch

The [shared dsh contract](hosts.md#shared-dsh-execution-contract) applies to
every gate reader. Each reader is a fresh `subagent` child whose tool description
and canary probe both showed it does not share the coordinator's conversation;
`subagent_fork` never runs a reader. No reader receives coordinator history or
the runtime recipe, and a reader is never re-used through `send_message` for a
second gate or a retry. Missing isolation or a completion notice that cannot be
matched to its child cannot establish a gate pass.
