# Run-State Contract

One authoritative state snapshot, owned by the orchestrator. The bundled
helper validates and publishes `state.js` atomically; the dashboard reads the
snapshot and its validation envelope. Verification records are embedded in the
snapshot, while immutable captures live under the run's `evidence/` directory.
See [`verification.md`](verification.md) for the entity graph and result rules.

## Fields

| Field | Type | Written in | Read by |
|---|---|---|---|
| `contractVersion` | integer | preflight | dashboard |
| `runId` | string | preflight | dashboard |
| `slug` | string | preflight | dashboard |
| `dir` | string, the run directory under `.maestro/`, required from contract 7 | preflight | dashboard |
| `models` | `{ strong, standard }`, each `session` or a model name the host reports, required from contract 8 | preflight | every dispatching phase |
| `startedAt` | ISO 8601 string | preflight | dashboard |
| `updatedAt` | ISO 8601 string | preflight | dashboard |
| `heldBy` | optional `{ token, since }` | preflight | dashboard |
| `mode` | `full` \| `semi` \| `interview` \| `manual` | preflight | dashboard |
| `depth` | `strict` \| `normal` \| `deep` | preflight | dashboard |
| `polish` | boolean, contract 7 and below; refused from 8 | preflight | nothing |
| `explain` | `plain` \| `normal` | preflight | dashboard |
| `language` | `ru` \| `en` | preflight | dashboard |
| `dialChanges[]` | list of `{ dial, from, to, atPhase }`; `dial` is `mode` \| `depth`, and `polish` too below contract 8 | preflight | dashboard |
| `stages[]` | list of `{ id, status, startedAt?, finishedAt?, note? }` | preflight | dashboard |
| `currentStage` | stage id | preflight | dashboard |
| `tasks[]` | list of `{ id, title, requirementIds[], status, blockedBy[], wave, zone[], model, estimatedLines?, retries, repairs, handoffs, files[], startedAt?, finishedAt?, tests?, commits[], lostCommits?[] }` | plan | dashboard |
| `requirements[]` | list of `{ id, status, reason?, title? }` | manifest | dashboard |
| `gates[]` | list of `{ id, status, findings[] }`, each finding a string | preflight | dashboard |
| `lifecycle` | `active` \| `closed` in contracts 4–10 | preflight | dashboard |
| `outcome` | `completed` \| `closed_with_exceptions` \| `stopped_incomplete`, only when closed | acceptance | dashboard |
| `stopReason` | string, required for `stopped_incomplete` | acceptance | dashboard |
| `result` | one line of at most 200 characters saying what now exists, required once closed from contract 10 | acceptance | dashboard |
| `verification` | versioned verification index, required in contracts 4–10 | preflight | dashboard |
| `debt` | `{ placeholders[], assumptions[], emptyEnv[] }`, three lists of strings | preflight | dashboard |
| `additions` | list of strings | preflight | dashboard |
| `oneWay` | optional list of strings, one inward one-way change each | review | acceptance, dashboard |
| `signals` | optional list of strings, one recorded signal each, appended by build, review and acceptance | preflight | metrics |
| `existingCode` | optional boolean, whether the project held code at preflight | preflight | spec |
| `leftovers` | optional list of `{ key, disposition, answer, at }`, the user's disposition of items an earlier прогон left open, from contract 7 | briefing | the closing publish |
| `tests` | `{ passed, failed }` | build | dashboard |
| `finishedAt` | ISO 8601 closure timestamp, only when closed in contracts 4–10 | acceptance | dashboard |
| `interruptedAt` | ISO 8601 string | preflight | dashboard |
| `awaiting` | optional `{ kind, since, note? }`, set by every stop on a question from the манифест on; `note` from contract 9 | manifest | dashboard |
| `waits` | optional list of `{ since, until }`, the closed waits, from contract 9; appended by `sync.mts --publish` when `awaiting` ends, never by the orchestrator | manifest | dashboard |

**`language` is the second such dial, and it is here for the same reason.** The
dashboard has to paint its labels and its explanations in one of two languages,
and `state.js` is the only thing the dashboard reads. It is **optional** on the
same terms as `explain`: a state written before the dial existed carries no
`language`, and a reader that met an absent one and supplied `ru` on the
writer's behalf would be reporting a choice nobody made. What the page does with
an absent value is the page's own rule, stated in [`dashboard.md`](dashboard.md);
what the contract says is only that the field may not be there.

`contractVersion` does not move for it. See *Version 2* below, where `explain`
is recorded as having arrived later and raised nothing — an optional field that
widens no existing value set is exactly the case that changes no version.

**`explain` is the one dial the state carries that produces no part of the
build.** It is here because the dashboard has to render its thirteen
explanations in the register the user chose, and `state.js` is the only thing
the dashboard reads. It is **optional**: every state written before the register
existed has no `explain`, and the page renders such a state exactly as it
rendered it then. A reader that met an absent `explain` and supplied `normal` on
the writer's behalf would be reporting a choice nobody made.

**`Written in` names the phase that creates a field, not every phase that later
changes it.** `stages[]` is the example: preflight writes all eight entries and
each later phase only moves a status. `gates[]` works the same way — preflight
seeds G1–G4 as `pending`, and the phase each gate follows fills in that gate's
own status and findings. The column has room for one phase because there is one
writer; a field with two creators would have no owner.

**`Read by` names readers outside the orchestrator, which is why nearly every
row says `dashboard`.** The orchestrator reads its own state constantly — on
recovery after a compaction, and in the repair phase, which learns from
`tasks[].status` which таск arrived and by which entrance. Listing itself as a
reader of what it writes would turn a column about the integration point into a
list of everywhere the state is opened. The five exceptions name the phase or
tool that reads the field besides the page: `oneWay` is read by acceptance for
the отчёт, `signals` by the metrics tool and by no screen, `existingCode`
by the spec phase alone, `models` by every phase that dispatches a
субагент, and `leftovers` by the closing publish, which `sync.mts` performs.

`heldBy` was a dash here until the page began naming the claim inside its raised
silence notice; it now says `dashboard` because that is now true, not to keep the
column's shape.

**`awaiting` says the прогон ended its turn on a question.** `kind` names
which stop it is, one per stop in `SKILL.md` › *Asking A Question*:

| `kind` | The stop |
|---|---|
| `answer` | the манифест, a claim or stale-state question, a gate whose round budget is spent, and anything else that asks; the dials questions come before any state and write nothing |
| `briefing-round` | the брифинг block |
| `spec-gate` | the spec shown for approval in `manual` |
| `plan-gate` | the plan shown for approval in `manual` |
| `one-way-action` | an S4 action, from whichever phase meets it |
| `repair-limit` | the spent repair budget, or a таск that spent its two restarts and is `failed`, presented with its remaining options |

Below contract 9 only `answer` exists and every other kind is rejected.
`since` is the moment that turn ended, `Date.parse`-able like every other
stamp. From contract 9 an optional `note` says in one line, at most 160
characters, what is awaited — «спецификация на 12 разделов», never a value the
user is asked to type, because the page and every snapshot publish it. It is written in the same write that precedes the stop and is absent on
the next write after the user replies; a closed прогон never carries it, because a finished run waits
for nobody, and neither does an interrupted one: a question is not an
interruption, so a state carrying both `awaiting` and `interruptedAt` is
rejected. It exists so the page can tell a run waiting for its reader from a
run nobody is driving — the two are equally silent. It is **optional**, and
absent means the page applies its ordinary silence rule, exactly as for every
state written before the field existed. `contractVersion` did not move for the
field; it moved to 9 for the wider value set.

**`waits` is the time the прогон spent waiting, kept by `sync.mts`.** From
contract 9 each closed wait is `{ since, until }`, oldest first, never
overlapping, and an open `awaiting.since` is never before the last `until`.
The orchestrator only sets and clears `awaiting`; `sync.mts --publish` compares
the published state with the candidate and appends the wait that ended:

- **cleared** — the candidate carries no `awaiting`: the wait closes at
  `max(since, candidate.updatedAt)`. A closing or interrupting write carries no
  `awaiting`, so it closes the wait this way;
- **transition** — the candidate keeps the same `since` while `currentStage`, a
  стадия's status or a таск's status (matched by id, an entry on one side only
  counting too) changed: a forgotten clear. The wait closes at
  `max(since, candidate.updatedAt)` and `awaiting` is dropped from what is
  published. A requirement or gate change is not a transition;
- **new question** — the candidate carries another `since`: the old wait closes
  at `max(since, min(new since, candidate.updatedAt))` and the new one is open.

Every edge comes from the candidate's own stamps, never from a clock. A
candidate may carry `waits` only as it last read it — absent, the published
list, or the list publication computes — and anything else is refused with
field `waits`. A new run starts with none; a reopened run keeps its own. The
page subtracts every wait whole from its clocks
([`dashboard.md`](dashboard.md) › *Working Time, Not The Calendar*).

**`requirements[].title` is one English line naming a требование.** The
manifest phase writes it beside each entry; it is English for the reason every
file the прогон writes is. It is **optional** and never the primary text on the
page: from verification 2 the page leads with the user's own words quoted from
`sourceClauses`, and shows `title` beneath them, or alone for an older state.

**`heldBy` says which session is driving this прогон, and it is a claim rather
than a lock.** It carries a short random token the session mints when it opens a
прогон that carries none, and `since`, the moment that token was written —
`Date.parse`-able like every other stamp here. It is **optional**: a прогон
nobody claimed has no `heldBy`, and so does every state written before the field
existed.

The token is **minted, not discovered.** There is no session identity this
bundle can rely on across Claude Code, Codex, Gemini CLI and dsh, and a pid or
a hostname would name the machine instead — two sessions on one laptop would look
like one holder, and one session that outlived a restart would look like two.

**It detects a second orchestrator; it does not prevent one.** Nothing available
here prevents it honestly: there is no daemon, no lease that expires, and a
session dies without releasing anything, so a claim that refused would strand
the next session in front of a прогон it cannot touch — a failure worse than the
one being fixed, and silent besides. What the field buys is that the second
session finds out. A session meeting a token that is not its own says so and
asks: it cannot tell a live holder from a dead one, and deciding that on the
user's behalf is the one thing it is not equipped to do.

`contractVersion` does not move for it, on the same terms as `explain` and
`language` — an optional field that widens no value set raises nothing.

`stages[].id` is the stage id set defined in `phases.md`; it is not re-listed
here, because two lists of the same thing drift. Labels come from
`vocabulary.md` and are never stored in the state — the dashboard maps id to
label at render time, so a label change never requires a state migration.

**`tasks[].wave` is a layer, not a frontier.** It is `1 + max(wave of its
blockers)`, then split so no two таски in one wave write the same files, and it
is assigned once — by the plan phase, when the таски are cut. It is never
renumbered as the run progresses: a таск finishing and releasing what it blocked
is the build moving through the plan, not the plan changing. Renumbering makes
rows jump between groups on the dashboard, and a user with no way to know the
numbers were rewritten reads that as a lost plan. The build is still free to
launch anything whose blockers are done; what it may not do is rewrite the
number.

**`tasks[].commits` is a list because a repaired таск has more than one.**
A таск lands in one commit, and that commit's diff is the whole of what it did —
which is what makes a review of it possible at all. A таск that came back and was
repaired lands in a second one, and a field holding a single commit records the
last and loses the first. The first is exactly what the original review was
written against, so losing it loses what the re-review has to be measured by. The
entries are in the order they landed, and a таск's own work is the ordered
union of exactly these commits, read one commit at a time. A range from the
first commit's parent to the last is not that union once later waves land in
the tree: it carries every foreign commit between the two. See
[`phases.md`](phases.md) for what a re-review reads, and why it is not the tree.
Each of these commits carries the `Maestro-Run:` and `Requirements:` trailers
(`phases.md`, *Commits*), so the history ties it to its run and its
требования even where the state is no longer at hand.

**`tasks[].lostCommits` holds what a resume found `HEAD` no longer contains.**
Optional and unseeded: absent means nothing was lost. A sha leaves `commits`
only into this list, and it never leaves the list, so `commits` stays exactly
the union review reads and the таск's history is kept. A sha in both lists, or
twice in `lostCommits`, is refused. The publish also refuses three
transitions: a sha that was in `commits` and is now in neither list; a sha that
leaves `lostCommits`; and a таск going from `review`, `done` or `repair` back
to `queued` in a write that adds nothing to its `lostCommits` — a lost commit
is the only thing that sends a finished таск back. A repair attempt's
`commit` may be in either list. See [`phases.md`](phases.md) › *Recovery*.

**`tasks[].estimatedLines` is the plan's volume estimate for one таск**: the
changed lines, tests included, that the таск was expected to carry when it was
cut, as a whole number of 0 or more. The plan phase writes it once, with the
таск, as its share of the estimate the sizing step opens with
([`phases.md`](phases.md) › *Task Granularity*). Absent means not estimated: a
run that began before the field, or a таск added without one. `npm run
metrics:cost` prints it beside the lines git says the таск changed, which is how
the ceiling was checked against runs of our own and can be again; no screen reads
it. Anything other than a whole number of 0 or more is refused.

**The whole `tasks[]` array is written when the таски are cut**, every entry
`queued`, with its `blockedBy`, `wave`, `zone`, and the three counters at zero.
A counter created halfway through a run is a counter somebody increments from
`undefined`. An array published only as таски start makes the dashboard say the
таски were never cut while the build is running — the one moment the user is
most likely to look.

`retries`, `repairs` and `handoffs` count different things and only two of them
are about defects. **`handoffs` is not a defect count**: nothing was found
wrong, the таск outgrew a context and was relayed to a fresh one. Showing it
beside the other two as though it were the same kind of number is how a long
таск is read as a broken one.

**The three counters only grow.** A write that lowers one is refused, from
contract 2. From contract 6 the state also holds the retry ceiling the repair
phase states: two restarts (`TASK_RETRY_CEILING`), plus the `attempts` of
every task-scoped `limit_increase` naming the таск. A restart past the
ceiling, a `failed` таск moving without such a raise in the same write, and a
таск first published after another failed that takes its requirement are each
refused — [verification.md](verification.md#defects-attempts-and-strategy-reviews),
rule 6. These are transition rules only, so a state already published with a
third restart stays valid while its counter does not grow. No contract version
moved: the raise is a scope on an existing decision kind, and no value set widened.

**Acceptance spends two rounds per target revision** (`ACCEPTANCE_ROUND_BUDGET`),
from contract 6. A third round of one revision needs a round grant: a
`limit_increase` with `targetRevision` and `rounds`, quoting the user. Once
a revision's rounds are spent, no repair is reserved for what they found —
[verification.md](verification.md#defects-attempts-and-strategy-reviews), rule 7.
These too are transition rules only. No contract version moved, for the same
reason as the task raise.

**`debt` is what the прогон owes the user and has not settled**, and it is
written as it is decided rather than assembled at the end: a card that reads
zero for the whole run is a claim nobody checked. `emptyEnv` holds variable
**names** only — safety rule `S2` in [`safety.md`](safety.md) forbids a
credential ever reaching disk, and a list of environment variables is the
obvious place to break that by accident.

**A `debt.placeholders` line carries labels**, so the отчёт can turn it into a
question somebody else can answer: `R05 — question: … — matters: … — ask: …`,
with `ask:` optional and the same `question:` text kept for one missing fact.
The labels are prose's to keep, not the validator's: a line without them is
still accepted, and the отчёт quotes it as its own question.

**`oneWay` is what the прогон did that is hard to take back**, written by the
review phase from the per-commit diffs, one line per change:
`<kind> — <subject> — <taskId> <first seven of the commit>`. The kinds are
`deleted`, `renamed`, `migration` and `dependency-major`; their one home is
`ONE_WAY_KINDS` in `contract.mts`, and the validator refuses a line that does
not start with one of them and ` — `. The field is optional — an added optional
field raises nothing (see *Versioning*), and a contract-7 run already in
progress has none — but preflight seeds it empty, so an absent `oneWay` means
the scan never ran and the отчёт says "not recorded", never "nothing". Outward
actions are not listed here: `S4` asks before them.

**`signals` is what a reader did that the phase was told to record**, so the
next прогон can be planned against it rather than against someone's memory of
this one. One line per signal: `SIG-<n> <kind> — <subject> — <who>`. The kinds are
`withheld-request` (a reader asked for an input it is denied),
`brief-exceeded` (a reader did work its brief forbids) and `out-of-zone-write`
(a таск's commit touched a path outside the files it owns); their one home is
`SIGNAL_KINDS` in `contract.mts`. The subject is a withheld input's file name,
the phrase `patch instead of finding`, or a repository path — never content,
so a secret has no way into a line. `<who>` names the reader and the таск, and
for an out-of-zone write the short commit and the finding the review imported.
`n` is the list's length plus one at append time, and the validator refuses a
line of another shape and an id used twice. Optional and seeded empty by
preflight on the same terms as `oneWay`: an absent `signals` means the прогон
began before the field existed, and the metrics tool prints "not recorded",
never zero. Nothing in the прогон reads it back; the dashboard does not render it.

**`existingCode` is whether the project held code when the прогон began**,
written once by preflight in step 4b from `--memory-read`'s
`existingCode.present`. The rule that decides it lives in
`tools/runtime/existing-code.mts`, and the spec phase reads the field only to
decide whether to dispatch the existing-code reader. It is optional and not
seeded: an absent `existingCode` means the прогон began before the field
existed, and phase 3 dispatches no reader, exactly as before. The validator
accepts only a boolean. Its `Read by` cell names the spec phase rather than a
tool, because no tool or page reads it.

**`leftovers` is what the user did with work an earlier прогон left open.**
Briefing writes one entry per item the user named in its leftovers question:
`key` is the item's `<YYYY-MM-DD>-<slug>#<id>` exactly as `.maestro/PROGRESS.md`
shows it, `disposition` is `taken` or `dismissed`, `answer` is the user's reply
verbatim after redaction, and `at` is when it was given. An item left for later
gets no entry, so the closing publish carries it on. The validator refuses a
key of another shape, a key named twice, an empty answer and an `at` that is not
a moment. It is optional and not seeded, and below contract 7 it is refused,
because its keys name contract-7 run directories. The dashboard does not read it.

**`gates[].findings`, the three lists inside `debt`, `additions`, `oneWay` and
`signals` hold strings, one line each.** The rows above say so and the validator
enforces it; it is repeated here because the phase writing one of them is pulled
the other way. A finding names a требование, quotes what the reader said, and
records what was done about it, which reads like three fields — and a writer
that gives it three fields produces a state the dashboard prints as
`[object Object]`, the metrics tool counts as nothing, and G4's own checker
cannot read at all. The id goes inside the line. Prose that does not fit a line belongs in the phase's
document, which is where a прогон keeps its prose; the state carries what the
dashboard shows.

**Nothing here is a duration or a percentage.** Every clock, every share and
every estimate on the dashboard is derived from the marks above. A number stored
once is a number that goes stale silently; a number derived at render time
cannot.

## Value Sets

| Field | Values |
|---|---|
| `stages[].status` | `pending`, `active`, `done`, `failed`, `skipped` |
| `tasks[].status` | `queued`, `running`, `review`, `repair`, `done`, `failed` |
| `tasks[].model` | `strong`, `standard` |
| `requirements[].status` | `open`, `in-spec`, `deferred`, `dropped`, `placeholder` |
| `gates[].status` | `pending`, `passed`, `failed` |
| `lifecycle` | `active`, `closed` |
| `outcome` | `completed`, `closed_with_exceptions`, `stopped_incomplete` |
| `verification.executions[].result` | `not_run`, `passed`, `failed`, `unavailable`, `stale` |
| `verification.obligations[].result` | `passed`, `failed`, `incomplete` |
| `verification.readiness[].probes[].kind` | `source_identity`, `secrets_excluded`, `autoload`, `bootstrap`, `storage_and_cwd`, `database`, `listener`, `browser`, `write_boundary` |
| `verification.readiness[].probes[].result` | `passed`, `setup_failed`, `unavailable`, `not_applicable` |
| `verification.executions[].failureCause` | `product`, `test`, `setup`, `unavailable_capability` |
| `verification.defects[].causeClass` | `product`, `test`, `contract`, `evidence`, `environment` |
| `verification.defects[].status` | `open`, `verified`, `superseded` |
| `verification.repairAttempts[].outcome` | `defect_verified`, `still_failing`, `unavailable`, `prerequisite_blocked` |
| `verification.repairAttempts[].repeatKind` | `first`, `same_action_failed`, `different_action_same_cause`, `new_cause_same_surface`, `prerequisite_blocked`, `coordination_correction` |
| `verification.repairAttempts[].expectedProgress` | `defect_verified`, `scenario_verified`, `task_closure` |
| `verification.strategyReviews[].trigger` | `batch_without_closure`, `same_cause_survived`, `budget_exhausted`, `limit_request` |
| `verification.strategyReviews[].decision` | `change_strategy`, `stop_incomplete`, `request_limit` |
| `signals[]` | `withheld-request`, `brief-exceeded`, `out-of-zone-write` |
| `awaiting.kind` | `answer`, `briefing-round`, `spec-gate`, `plan-gate`, `one-way-action`, `repair-limit` |
| `leftovers[].disposition` | `taken`, `dismissed` |

**`pending` is a стадия's word and a гейт's, and never a таск's.** The three
sets sit one under another above and the middle one is the odd column out, which
is exactly how a real прогон came to write six таски with `pending` on one of
them: the phase file two steps earlier says the стадии are written `pending`,
and nothing said the таски were different. A cut таск is written `queued`. The
dashboard cannot count what it cannot name — it shows such a таск as written
rather than dropping it, and grades its progress at nothing.

`requirements[].reason` is required whenever the status is `deferred`, `dropped`,
`placeholder`, or still `open` at G1 — which is exactly what G1 checks. For a
`placeholder` the reason names what is still missing, because a требование
delivered as a visible gap and no note of what fills it is indistinguishable
from one that was met.

## Update Ritual

- The state is written at **phase boundaries and task transitions only**, never
  on a timer. A run with no state changes produces no writes.
- **A register change earns no write of its own.** It takes effect in the chat
  at once and reaches the state at the next ordinary write. It is not recorded
  in `dialChanges[]` either: that list says which part of the build was produced
  under which settings, and the register produces no part of the build. This is
  what keeps `contractVersion` at `2` — `dialChanges[].dial` keeps the
  values it had, and `explain` arrives as an optional field, which raises nothing.
- A стадия is opened by the same write that closes the one before it. For
  consecutive non-`skipped` стадии, `finishedAt` of one is `startedAt` of the
  next, so the стадии account for the whole прогон and no interval belongs to
  none of them. `skipped` стадии are stepped over — they carry a `note` and need
  no timestamps of their own. `scripts/state/validate.ts` enforces this as three rules:
  the two stamps meet, no more than one стадия is `active`, and no стадия is
  left open behind one that has already started. The last of those is the half
  of the write that gets forgotten — the next стадия is opened and the previous
  one is never closed — and until it was written down the chain gave up on that
  pair rather than reporting it, because one of the two stamps it compares was
  not there to compare. A стадия still `pending` behind one that has started is
  the same rule with a different sentence: it never opened, so it is reported
  as *never opened* rather than *still open*, against its `status` rather than
  its `finishedAt`, and repaired by marking it `skipped` with a `note` or by
  stamping the interval it actually ran. Nothing closes or skips it
  automatically — the write that opens the next стадия already owns that.

  **A стадия's status is a claim about its own clock**, and the same validator
  holds it to that claim: a `done` стадия carries both stamps, an `active` one
  carries a `startedAt` and no `finishedAt`, a `pending` one carries neither,
  and a `failed` one carries a `startedAt` — nothing writes a failed стадия yet,
  and whether it closes is not settled here. `skipped` is asked for no stamps
  and refused none: it needs no timestamps of its own, which is not the same as
  being forbidden them. The three chain rules compare neighbours and can only
  speak once both sides are stamped, so a half-written стадия stays invisible to
  them until a later one arrives to be measured against it; these rules speak
  about one стадия alone, and catch it while it is still the only thing wrong.

  **A stamp is a moment, not a note.** Whatever a стадия carries must be
  readable by `Date.parse`, which is what every reader of this state uses — the
  chain rule, `scripts/metrics/`, and the page alike. From contract 4 on, every
  stamp in the state is held stricter: an ISO 8601 date and time with `Z` or an
  offset. `Date.parse` alone reads `attempt 1` as a date in 2001, and stamps
  compared as strings put `12:15+03:00` after `10:00Z`, so a later failure
  could hide behind an earlier pass. States before contract 4 keep the looser rule. A string none of them can
  read is reported as its own finding rather than as a missing stamp, because
  the repair differs: one field has to be written, the other corrected.

  **The enforcement reaches each publication boundary.** Repository readers
  and writers use `scripts/state/validate.ts`; a real run supplies the complete
  candidate to the bundled `.maestro/sync.mts`, which validates before atomic
  publication. It checks the same version-4 graph, lifecycle, evidence
  integrity, statuses, timestamps, and spoken-field constraints. A rejected
  candidate is exposed as a diagnostic, never as an apparent successful run.
- **`currentStage` may not name a стадия that has not begun.** The dashboard
  believes this field over the стадии themselves — `currentStage()` in
  `dashboard.html` takes the entry carrying this id and searches for the
  `active` стадия only when no entry has it — so a value pointing at a `pending`
  стадия puts the wrong phase on screen, at the wrong position in the eight,
  under the word «ожидает». Only `pending` is a contradiction: `done` is what a
  прогон that reached the end carries, and a `currentStage` naming a стадия that
  another one has overtaken is the truthful half of that defect, which the rules
  above attribute to `stages[]` where it belongs. A стадия absent from `stages[]`
  is not a finding here, for the same reason the chain steps around one: a record
  that does not mention a стадия says nothing about it.
- **A writer re-reads the file under an exclusive write lock and compares
  `updatedAt` with the value it last read.** A stamp that moved means somebody
  else wrote in between, and that write is refused and reported rather than laid
  over the top. The claim and revision take two
  fields to say it: `heldBy` names who claimed the прогон, `updatedAt` says
  whether the claim still held at the moment it mattered. A `heldBy` token that
  belongs to another session is reported with the refusal, because *who* is the
  first thing the user will ask.

  `scripts/state/write.ts` enforces it — `writeState` accepts the `updatedAt`
  the caller last read and refuses when the file on disk carries a different one.
  A real прогон asks `.maestro/sync.mts` to publish the complete candidate with
  the expected revision and holder. Both writers use `.state-write.lock` in the
  state directory, created exclusively before reading history and released
  after all publication writes. A competing writer is refused. A changed
  candidate must have a strictly later `updatedAt`, compared as an instant;
  only an identical retry may reuse a revision. The compatibility writer
  applies the revision rule when `expect` is supplied; its unconditional mode
  remains available. The orchestrator still re-reads before composing a candidate.
- Every write is a whole-file write of a valid state. A partially written state
  is a broken dashboard, so the file is written to a temporary name and moved
  into place.
- `interruptedAt` is set when a phase fails or the run stops, and cleared when a
  resumed run passes its next phase boundary. A stop on a question is not one:
  it writes `awaiting` instead. It is what lets the dashboard show
  an interrupted прогон as interrupted rather than as frozen.
- **Five fields are written in the прогон's language; every other one is
  English.** `gates[].findings`, `tasks[].title`, `stages[].note`,
  `awaiting.note` and `result` are the
  прогон's own sentences to the user — the page has labels for everything else
  and no vocabulary at all for a line somebody composed — so these carry
  `language`. The boundary is who is speaking, not whether the page shows the
  line: `debt` and `oneWay` lines, `additions`, `stopReason`,
  `requirements[].title` and the verification record's text are record lines
  the отчёт and the gates read too, and the page quotes them in English as
  written rather than translating. `requirements[].reason` is read out of the
  отчёт.
  The rule and its reasoning live in
  [`../../skills/maestro/SKILL.md`](../../skills/maestro/SKILL.md) under
  *Language*, because it is the orchestrator that has to obey it.

  **`.maestro/sync.mts` holds it for `ru` only, and that edge is written here
  beside the enforcer.** A Russian line contains Cyrillic and an English one
  does not, so `ru` is decided by the alphabet. The mirror is not decidable — an
  English finding quoting the user's own Russian sentence is correct — and a
  check that failed the honest case would be worse than none. For `en` the rule
  in `SKILL.md` is the whole of the guarantee. Two languages reached one screen
  this way on 2026-08-22, and nothing anywhere noticed.
- The orchestrator never reads the dashboard's rendering of the state back. The
  state file is the only direction of travel.

## Precedence Over ARCHITECTURE.md

The architecture document carries an illustrative `RunState` type. Where it and
this contract disagree, **this contract wins**, and the illustration is corrected
to match rather than left to argue with it.

Two points were settled that way, and are recorded here because the reasoning is
not recoverable from the result:

| Point | First written as | Settled as | Why |
|---|---|---|---|
| Last stage id | `final` | `acceptance` | The stage is named after what it does, and the same word is used by `phases.md`, `gates.md` and the отчёт. `final` describes a position in a list, not an activity |
| `stages[].label` | stored in the state | absent | Labels live in `vocabulary.md` and are resolved at render time. Storing them would mean a wording change requires a state migration, and would give the same string two owners |

Both are settled here, and this document is where they are settled: any
illustration of the state elsewhere shows the shape, not the whole field list.
`scripts/validate/state-matches-spec.ts` checks this document against
`skills/maestro/tools/runtime/state/contract.mts` — never against an illustration.

## Version 5 Extension

Contract 5 requires verification version 2, including `manifestDigest`,
`sourceSnapshots`, `sourceClauses`, `manifestAudits`, `scopeMappings`, `journeys`,
and `negativeControls`. `scopeBaseline` is created at initial agreement and
then frozen. Exact nested fields, ownership, ID formats, digest/span rules and
missing-capability outcomes are specified in
[verification.md](verification.md#completion-extension-verification-2).
Contract 4 continues to use verification 1 with its historical completion rules.
Versions 1–3 keep their historical fields. New safeguards remain unestablished
until explicitly reconstructed from actual inputs and independent returns.
No version conversion invents an original source, agreement or audit.

## Version 6 Extension

Contract 6 requires verification version 3: readiness records, failure causes,
defects, extended repair attempts, strategy reviews and the `limit_increase`
decision, specified with exact fields in
[verification.md](verification.md#closure-extension-verification-3). It also
gives `tasks[].blockedBy` one meaning: a blocker is finished when it is
`review` or `done`, and a таск is never moved to `running` while a blocker is
`queued`, `running`, `repair` or `failed`. A таск with an open defect is never
`done`.

A contract-5 run stays readable and strictly validated as contract 5. An
explicit resume writes it as contract 6 with every verification-2 record
preserved verbatim, names the carried executions and attempts in
`inheritedExecutionIds` and `inheritedAttemptIds`, and starts `readiness`,
`defects` and `strategyReviews` empty. No resume fabricates readiness, a defect
or a review the run never had.

## Version 7 Extension

Contract 7 keeps verification version 3 and every contract-6 rule, and adds
`dir`: the name of the run directory under `.maestro/`. Every path a прогон
writes is built from `dir`, never rebuilt from `slug`, because a name derived
from `slug` alone answers wrongly for the whole life of the run.

- **Grammar.** `<YYYY-MM-DD>-<slug>`, followed by `--wip` while the run is
  active. The slug is the canonical slug of the state, and `--` can never occur
  inside it, so the name parses one way.
- **The date never moves.** It is the UTC day of `startedAt`, built by the same
  function that names `<YYYY-MM-DD>-brief.md`, so the two dates in one
  directory cannot disagree.
- **`--wip` iff active.** `dir` ends in `--wip` exactly when `lifecycle` is
  `active`. Any closure — `completed`, `closed_with_exceptions` or
  `stopped_incomplete` — takes the suffix off; reopening a closed contract-7
  run puts it back, with the date and the slug unchanged. The outcome is told
  apart in the register ([`artifacts.md`](artifacts.md)), not in the name.
- **Frozen identity.** Between two published contract-7 states `runId`, `slug`
  and `startedAt` do not change, so neither part of `dir` can drift through a
  later write.
- **Relocation belongs to publication.** A phase changes `dir` together with
  `lifecycle`; `--publish` moves the folder (see *Autonomous Runtime* below).

A contract-6 or older state carries no `dir`, resolves its directory from
`slug` and is never relocated or upgraded: it keeps its name, its contract, and
its place outside the register. A contract-6 run continues as contract 6, and
the legacy resume conversion still targets contracts 4–6. A `dir` on a state
below contract 7 is refused, because the field would carry a meaning that
contract does not have.

## Version 8 Extension

Contract 8 keeps verification version 3 and every contract-7 rule, and adds the
models dial ([`dials.md`](dials.md) › *Models*):

- **`models`** is `{ strong, standard }`: the model each tier runs on. Each
  half is a non-empty string, either `session` — pass no model, so the субагент
  inherits the session's — or a model name the host reported when the dials
  were resolved. The dials phase resolves it and preflight seeds it; it does not
  change for the life of the прогон. It lives in the state because a recovering
  session re-reads the dials from the state, never from the phase rules.
- **`tasks[].model`** is `strong` or `standard`: which tier builds the таск.
  The plan phase writes it at the cut and nothing changes it afterwards. A
  producer of a seam and the skeleton are `strong`; G3 holds that rule
  ([`gates.md`](gates.md)).

Both are required from contract 8 and refused below it, as `dir` is below 7: a
contract-7 run carries neither, runs every таск on the session's model, and is
never migrated. A tier on a contract-7 state would claim a choice nothing made.

Contract 8 also retires доводка:

- **`polish`** is refused from contract 8, and `polish` leaves the values of
  `dialChanges[].dial`. Below 8 it stays a required boolean, so every older
  state remains valid under its own rules, and nothing reads its value. A
  contract-7 run reopened with `polish: true` keeps the value as written; no
  доводка runs. A comparable now reaches the executor through the task file's
  *References* row ([`phases.md`](phases.md) › *Plan*).

## Version 9 Extension

Contract 9 keeps verification version 3 and every contract-8 rule, and lets a
wait for the user stop the clocks:

- **`awaiting.kind`** widens from `answer` to the six stops above.
- **`awaiting.note`** is an optional single line of at most 160 characters,
  in the прогон's language, that never holds a value.
- **`waits`** is the optional list of closed waits that `sync.mts` keeps.

All three are refused below 9, as `models` is below 8: a contract-8 run
reopened under 8 keeps waiting for an `answer` only, keeps today's
arithmetic, and is never migrated.

## Version 10 Extension

Contract 10 keeps verification version 3 and every contract-9 rule, and makes
closure say what now exists:

- **`result`** is one line of at most 200 characters, in the прогон's
  language, written by acceptance in the closing candidate. It names what was
  built and says "verified" only when the outcome is `completed`; no check
  can read that claim, so that half of the rule is prose only.
- A **closed** contract-10 state requires it (V3), and an empty, blank,
  multi-line or longer value is refused (V5).
- An **active** contract-10 state must not carry it (V2): a reopened run drops
  `result` together with `outcome` and `finishedAt`.
- It is refused **below 10** whatever the lifecycle (V6), as `models` is below
  8: a contract-9 run closes without it and is never migrated. A new run
  writes 10.

## Versioning

- `contractVersion` starts at `1` and is stored in every state file.
- **Adding an optional field** raises nothing. The dashboard ignores fields it
  does not know.
- **Removing or renaming a field, or changing a value set,** raises
  `contractVersion` and must land in the same change as the dashboard update that
  handles it. A dashboard that meets a higher `contractVersion` than it knows
  renders what it can and says plainly that the прогон used a newer contract.
- The contract is changed in `scripts/state/` before it is changed on either
  side. That is what makes the single integration point real rather than
  aspirational.

**Version 10** requires a new field at closure, `result`. A required field
is what raises it, as `dir` did at 7 and `models` at 8: an optional sentence
would raise nothing, and a closing прогон that left it out would end without
saying what it built. The dashboard's `KNOWN_CONTRACT_VERSION` moves with it;
a contract-9 state renders as it did, with no result line. **`leftovers` arrived later
within version 10 and raised nothing**: it is optional, widens no existing value
set, and the dashboard does not render it. A contract-7, 8 or 9 run may carry it,
because its keys need only a contract-7 run directory. **`tasks[].lostCommits`
arrived the same way and raised nothing**: optional at every version, it widens
no value set, and the dashboard ignores it — a reset таск shows as `queued`.
**`tasks[].estimatedLines` arrived the same way and raised nothing**: optional
at every version, it widens no value set, and the dashboard does not render it.

**Version 9** widens the value set `awaiting.kind` and adds two optional
fields, `awaiting.note` and `waits`. The value set is what raises it: a
contract-8 reader refuses every new kind. The dashboard's
`KNOWN_CONTRACT_VERSION` moves with it. From 9 the page
subtracts every wait from its clocks; a contract-8 state keeps today's
arithmetic, open `awaiting` included. The notice and the tab title apply at
every version, because neither is arithmetic.

**Version 8** requires two new fields, `models` and `tasks[].model`,
adds the value set `tasks[].model`, and removes `polish` and its
`dialChanges[].dial` value. A required field is what raises it: an
optional tier would raise nothing, and a прогон that left it out would build
every таск on one model while the plan said otherwise. The dashboard's
`KNOWN_CONTRACT_VERSION` moves with it and renders nothing new; a contract-7
state renders as it did.

**Version 7** requires a new field, `dir`, and gives the run directory a
meaning it did not have: a dated name whose suffix tracks the lifecycle. The
dashboard's `KNOWN_CONTRACT_VERSION` moves with it, and a contract-6 state
renders as it did, titled by its slug alone. **`oneWay` arrived later within
version 7 and raised nothing**: it is optional, the dashboard does not render
it, and a state without it is read as one written before the scan existed.
**`signals` arrived later still within version 7 and raised nothing**, for the
same reasons. **`existingCode` arrived later again within version 7 and raised
nothing**: it is optional, widens no value set, and the dashboard does not
render it.

**Version 6** changes four value sets — the repair outcome gains
`defect_verified` and `prerequisite_blocked` and loses `repaired`, decisions
gain `limit_increase`, and readiness, defect and strategy-review values arrive —
and gives `blockedBy` a defined meaning. The dashboard's
`KNOWN_CONTRACT_VERSION` moves with it, and a contract-5 state renders as it
did, without the new regions.

**Version 5** requires the source audit, frozen scope and completion
safeguards of verification 2.

**Version 4** changes the meaning of completion, so it requires `lifecycle`,
`verification`, and (for closed states) `outcome` and `finishedAt`. The
verification index has its own `version: 1`. Active states have neither terminal
outcome nor closure timestamp. `completed` is possible only with current passing
coverage, G4 passed, and no outstanding promises. Earlier versions remain
readable as historical, unverified records; their `finishedAt` does not assert
verified completion. A resume creates a new candidate and requires fresh
evidence. See [`verification.md`](verification.md) for all closure cases.

**Version 2** raised the number because three value sets changed at once, not
because of the fields that arrived with them:

| Change | Why it was needed |
|---|---|
| `tasks[].status` gains `failed` | A таск that a retry could not rescue is not `queued`, `running` or `done`, and rendering it as any of those is the dashboard reporting work that is not happening |
| `stages[].status` gains `skipped` | A stage consciously not run — briefing in the mode that asks nothing — left `pending` forever reads as a прогон stuck there. `skipped` is always written with a `note` saying why |
| `requirements[].status` gains `placeholder` | Safety rule `S3` already produces требования delivered as visible placeholders. The status gives the thing a name the отчёт and the dashboard can count, instead of `in-spec` claiming it was met |

The optional fields in the same version — `wave`, `zone`, the three counters,
`files`, `tests`, `commit` (renamed in version 3, below), `note`, `debt`,
`additions`, `updatedAt` — would
have raised nothing on their own. **`explain` arrived later and still raised
nothing**, for exactly that reason: it is an optional field and it widened no
value set. **`language` arrived later still, on the same terms and with the same
result.** **A state written under version 1 stays
readable**: the dashboard renders what it can, and the fields it does not find
render as absent rather than as zero.

**Version 3** raised the number for one rename:

| Change | Why it was needed |
|---|---|
| `tasks[].commit` becomes `tasks[].commits`, a list of strings in the order they landed | A repaired таск lands twice, and one field records the last and loses the first — which is the commit its original review was written against |

The rule above says a rename "must land in the same change as the dashboard
update that handles it", and this one is named rather than skipped, because a
change that quietly does not honour the clause is indistinguishable from one that
forgot. **The dashboard has no handling to add: it never read this field**, under
either name. What it does carry is its own `KNOWN_CONTRACT_VERSION`, a copy of
the number that moves with it — a dashboard left behind at `2` tells the user
their прогон "used a newer contract" over a field it does not render.
`scripts/validate/state-matches-spec.ts` compares the two, so the copy cannot be
left behind quietly.

## Autonomous Runtime and Publication Boundary

The sole installed command is `node .maestro/sync.mts`; its relative
`runtime/` tree ships beside it. Canonical state modules live in
`skills/maestro/tools/runtime/state/*.mts`; repository `scripts/state/*.ts`
exports are compatibility facades. The installed helper imports only its own
modules and `node:*` built-ins. It resolves the run directory from the copied
entrypoint and the project root from that directory's parent, irrespective of
cwd or the target's package type. It publishes contracts 4 through 10; each keeps its own verification version,
and contracts 7 to 10 share verification 3 with contract 6. The contract version of a
run does not change between two published states except through the legacy
resume conversion.

**Help and unknown commands.** The helper's commands, one line each with the
arguments the bundle passes, live in `runtime/usage.mts`; `sync.mts`
dispatches through a handler map keyed by the same flags, and `npm run bundle`
refuses a `sync.mts --<flag>` the table does not list and a listed command no
bundle file names (the viewer's `--serve` is internal and exempt). The route is
decided before anything touches the disk. `--help`, `-h` or `help` as the
first argument prints the usage and exits 0. A first argument that names no
command, or any argument in a refresh call other than `--no-open` and
`--reopen`, prints `sync: unknown command "<argument>"` and the usage and exits
2. Neither reads `state.js`, writes, mirrors, starts or adopts a server, nor
opens a page. A bare call, `--no-open` and `--reopen` mean refresh.

**Relocation and the register.** When a `--publish` candidate of contract 7 or later names a
`dir` other than the published one, publication moves `.maestro/<published>` to
`.maestro/<candidate>` after the structural checks and before the evidence
checks, which then run against the new location. The move is `git mv` when the
folder holds tracked files and a plain rename otherwise. A target that already
exists refuses the publish with nothing moved; any rejection after the move puts
the folder back by the same method. `--validate` and `--project` never move
anything. After every successful publish of contract 7 or later, publication rewrites the
run's row in `.maestro/README.md` from the published state; a register write that
fails does not undo the publish, is reported in the result, and is repaired by
the next publish.

**The progress file.** The publish that closes a run of contract 7 or later —
its candidate `closed`, the published state not — also rewrites
`.maestro/PROGRESS.md` (see [`artifacts.md`](artifacts.md)), naming in its
header the commit `git rev-parse HEAD` gives, or `none`. The result carries
`progress`: `written`, or `failed` when the file could not be written. A
failure does not undo the publish. Repeating a closed publish retries a missing
file or one whose header names another closure. If the header already matches
the run, closing instant and outcome, and the file already holds the OpenSpec
export's items for this outcome and no earlier run's change has been archived
since, it reports `progress: kept`, preserving the original commit and user
fixes; otherwise it rewrites the file with the original header commit. Active candidates leave the file alone and
carry no `progress`. Reopen followed by closure regenerates the file.

**The OpenSpec export.** The same closing publish, for a `completed` or
`closed_with_exceptions` candidate whose run directory holds an `openspec/`
draft, checks the draft and writes `openspec/changes/maestro-<dir>/` after the
relocation and before `PROGRESS.md`. The result carries
`openspec: { status, change, validation?, problems?, unresolved?, stale? }`,
where `status` is `written`, `kept`, `refused`, `archived` or `failed`, and
`validation` is `passed`, `failed` or `unavailable` on `written` and `kept`.
`problems` lists what to fix, at most twenty entries; on `unavailable` it
holds the timeout when there was one. `unresolved` lists the forks the run
answered itself, `{ requirementId, target }`, on any status. `stale: true`
marks a `refused` export that left this run's change from an earlier closure
in place. No state field records it and the
contract version does not change: the draft and the tree are the facts, and a
retry of the same closed publish derives the same answer. A publish without a
draft, an active candidate, and a `stopped_incomplete` closure carry no
`openspec` key. A failure never undoes the publish ([`phases.md`](phases.md),
*OpenSpec Export*).

`--validate <candidate>` and `--project <candidate>` are read-only: no state,
diagnostic, snapshot, viewer or opener writes. JSON actions emit one result on
stdout: exit 0 for valid/current/legacy/published, 1 for invalid/rejected state,
2 for unreadable input or JSON parsing failure. Legacy projection preserves
historical gates with verification explicitly not established.

**Memory.** The helper has two actions outside the state, and neither touches
`state.js`, the viewer or the opener. Each emits one JSON line under the same
exit codes.

- `--memory-read --run-dir <dir>` writes `.maestro/<dir>/prior.md` from the
  maestro block of every known memory file, the project glossary and the
  `decisions.md` of each register row except `<dir>`, followed by
  `.maestro/PROGRESS.md` and the commits over code since the closure it records.
  It reports `action: "written"`, `existingCode`, `blockFiles`, `runs`,
  `glossary`, `progress`, `commits` and `notRead`. `existingCode` is
  `{ present, source, first }`, also on `kept`. `progress` is `absent` or
  `read`. `commits` is `{ state, basis?, range?, count, paths }`: `state` is
  `none` (no closure recorded), `unavailable` (git could not say),
  `listed`, `summarised` or `unsummarised`; `basis` is `commit`,
  `closing-commit` (the closing commit of the recorded run, found by its
  subject, when the header's commit is not on `HEAD`'s history) or `date`;
  `paths` stops at fifty.
  `glossary` is `{ state, files, bytes, limit }`: `state` is `absent`,
  `read` or `over-limit`, `files` names every file found in read order,
  and `bytes` is their sum against the `limit`. Past the limit none of them
  is read; that is still exit 0. Past thirty commits the read writes nothing
  and reports `action: "summary-needed"` with `commits.state` the same; a
  second call with `--commit-summary` and one to ten lines on stdin writes them
  in place of the list, and `--no-commit-summary` writes the newest thirty
  subjects with a count of the rest. A summary of no lines or more than ten
  exits 1 with `{ error, lines }` and writes nothing. An existing `prior.md`
  is kept, whatever the flags, with `action: "kept"`.
  Malformed markers are reported under `notRead` and still exit 0. A missing,
  malformed or absent run directory exits 2.
- `--memory-write --host <claude-code|codex|gemini-cli|dsh>` reads the block body
  from stdin and splices it into the memory file [`hosts.md`](hosts.md)
  resolves for that host. It reports `path`, `file`, `bytes`,
  `action` (`created`, `appended` or `replaced`), `loadedByHost` and `reason`.
  The block always ends with the helper's tail, `## Working Between Runs`:
  the body is cut at that line and the canonical tail appended, so a carried
  or edited tail is replaced. An empty body keeps the block already there and
  refreshes its tail, or writes the tail alone where there is no block.
  - Exit 1: the block is in two files (`files`), the markers are malformed
    (`file`, `lines`), or the body carries a marker.
  - Exit 2: the host is missing or unknown, or no body was piped.
  - Canonical module: `tools/runtime/memory.mts`. `scripts/memory/markers.ts`
    is its facade.
- `--commits-check` reads `state.js` and checks every sha in every
  `tasks[].commits` against `HEAD`, without writing anything. It reports
  `{ result: "checked", head, run, checked, lost, onBranch?, unrecorded? }`:
  `checked` counts the shas read, `lost` lists `{ taskId, status, commits }`
  for each таск with a lost commit, each commit `{ sha, state, rewritten?,
  branches? }` with `state` `not-ancestor` or `missing`. `rewritten` is the
  newest commit on `HEAD`'s history with the same subject and the same
  `Maestro-Run:` trailer that no таск records; `branches` are the local
  branches that still hold a `not-ancestor` commit. `onBranch` is a
  branch every lost commit is on, the first by name when several are, set only
  when none is `missing`.
  `unrecorded` counts таски of a contract below 3, which carry no list.
  `lostCommits` already recorded are not checked again.
  - Exit 0: nothing lost, or `{ result: "unavailable", reason }` when git could
    not answer at all — a partial answer is never given, since a reset could
    act on it.
  - Exit 1: something is lost.
  - Exit 2: no readable `state.js` beside the helper (`{ error }`).
  - Canonical module: `tools/runtime/commits-check.mts`, over the bounded
    calls in `tools/runtime/history.mts`.
- `--publish <candidate> --land <NN>` is a strict publish that first records
  the commit таск `NN` just landed in. Inside the publication lock, after the
  closed waits are kept and before the candidate is validated, it reads `HEAD`
  of the project root and checks it against таск `NN` of the candidate, in this
  order, the first failure refusing:
  - the таск exists (`land-unknown-task`) and is `review` in the candidate
    (`land-not-review`): a landed таск is committed, not accepted;
  - the subject's first token is the таск's id, followed by the end of the
    subject, a space, a colon or `(` (`land-subject`);
  - `Maestro-Run:` is given once and equals the run name, `dir` without `--wip`
    or `slug` before contract 7 (`land-run`);
  - `Requirements:` is given once and lists the таск's `requirementIds` in id
    order, numbers compared as numbers (`land-requirements`);
  - the sha is in no таск's `lostCommits` (`land-lost`) and in no other таск's
    `commits` (`land-other-task`). When it is already the таск's last commit
    nothing is appended; when it is an earlier one, no new commit was made
    (`land-stale-head`);
  - the таск names a `zone` or `files` (`land-no-paths`), each a
    project-relative path (`land-path`), and `git status` over them, `.maestro/`
    excluded, untracked files included, prints nothing (`land-dirty`, naming up
    to 20 paths and their count).

  Then the sha is appended to that таск's `commits` and the candidate is judged
  as it will be written. The candidate file is not rewritten. The result carries
  `landed: { taskId, sha, appended }`, `appended` false when the candidate
  already carried the sha.
  - Exit 1: a refusal, as `{ field: "tasks[<i>].commits", message }` whose
    message opens with the rule; nothing is written.
  - Exit 2: `--land` on `--validate` or `--project`, `--land` without an id, or
    git unable to answer (`{ status: "unreadable", reason }`); nothing is
    written.
  - Canonical module: `tools/runtime/landing.mts`, over the bounded calls in
    `tools/runtime/history.mts`.
- `--plan-units [--record]` reads the run directory `state.js` names: its
  `tasks/NN-*.md`, `shared.md` (absent means no facts) and `interfaces.md`. It
  reports `{ result: "listed", tasks, facts, changed, violations, restated }`.
  `tasks` lists `{ id, frame, units: [{ id, hash, facts, changed }] }`. A unit
  is a list item opening with `` `U<n>` ``, its hash is the sha256 of its
  whitespace-normalised text, and `frame` is the same hash of the task file's
  text outside every unit and outside its facts section. `changed` compares
  them with `tasks/units.json`: a new or rewritten unit, a unit citing a fact
  whose hash moved, every remaining unit of a таск with a removed unit or a
  changed frame, or every unit when
  there is no baseline, the baseline has no frames, or `interfaces.md` changed.
  `violations` are `{ kind, task?, id?, detail }`, with `kind` one of
  `duplicate-unit`, `no-units`, `duplicate-fact`, `unknown-fact` or
  `stale-facts`, `malformed-facts` or `oversized`. `oversized` is a task file
  that, as rendered from `shared.md`, exceeds 100 000 UTF-8 bytes; it also
  carries `bytes`, `ceiling`, `body` (the bytes without the facts section) and
  `largestFacts` (up to five `{ id, bytes }`). `restated` lists each sentence of 160 characters or more that
  two or more task files carry outside their facts sections. `--record` writes
  `tasks/units.json` — every unit, frame, fact and `interfaces.md` hash — through a
  temporary file and a rename, and adds `recorded: true`.
  - Exit 0: no violation and nothing restated. Exit 1: either. Exit 2: no
    readable `state.js`, no `dir` in it, or no `tasks/` (`{ error }`).
  - Malformed facts markers in any task, or a reserved marker line inside a
    shared fact, return `{ result: "refused", violations }` and exit 1 before
    any command writes files or records a baseline. This also applies to
    `--plan-render` and `--plan-coverage`.
- `--plan-render` rewrites the section between `<!-- maestro:facts:start -->`
  and `<!-- maestro:facts:end -->` of every task file from `shared.md`: each
  cited `### F-<n>` entry, verbatim, in number order. It removes the section
  from a file that cites nothing and appends it to one that had none. It
  reports `{ result: "rendered", changed: [task ids] }`.
  Markers must occupy whole lines and form exactly one ordered pair per task,
  or both be absent. Inline quoted markers are ordinary text. Quote inline or
  escape literal marker examples in shared facts; standalone marker lines are
  reserved delimiters and cannot be copied verbatim into the generated section.
  - Exit 1: `{ result: "refused", violations }` for a cited id `shared.md` does
    not define, a fact defined twice, or malformed markers; nothing is written.
    Exit 2 as above.
- `--plan-coverage <NN|consistency> <return-file>... [--all]` reads a G3
  reader's return, or the first return and each one sent back for the units it
  skipped, read together, and reports `{ result: "covered"|"incomplete", requested, missing,
  unknown, duplicate, findings }`. A verdict line is `U<n>`, `T<NN>` or
  `seam <Seam cell>`, then `: ok` or `: finding`. For `NN` the requested ids
  are that task's changed units; for `consistency`, every таск with a changed
  unit and every Seams row whose producer or consumer cell names one. `--all`
  requests everything, whatever the baseline says.
  - Exit 0: covered. Exit 1: incomplete or malformed facts markers. Exit 2: bad arguments, an unreadable
    return file, or as above.
- `--plan-bare` writes every task file without its facts section to
  `plan-reads/bare/NN-<slug>.md`, through a temporary file and a rename, and
  deletes a task-file-named copy there whose таск no longer exists. It reports
  `{ result: "bare", dir, written, removed, bytesBefore, bytesAfter }`. This is
  what the plan-consistency reader is handed, with `shared.md` once.
  - Exit 0: written. Exit 1: malformed facts markers, nothing written. Exit 2
    as above.
- `--plan-trend [--continue]` counts each saved G3 round's open findings from
  the returns in the run directory's `plan-reads/`: files named
  `r<round>-<NN>.md` or `r<round>-consistency.md`, each with an optional
  `-<k>` re-send suffix; every other name is ignored. A round's count is its
  unit `finding` verdict lines plus, for each consistency return, its distinct
  `CD-N` ids: a re-send goes to a fresh reader, which numbers from `CD-1` again. A round is `unknown` when one of its returns carries no verdict line,
  or when it has task returns and no consistency return. It reports
  `{ result: "trend", verdict, rounds: [{ round, findings, files, cause? }], round?, findings?, compared?, trendFrom?, budgetReached, cause? }`.
  `verdict` is `none` (no round saved), `unknown` (the last round), `clean`
  (zero findings), `too-early` (before round 5, before four earlier counted
  rounds, or a compared round before `trendFrom`), `converging`, or `stalled`
  (more than half the findings of `compared`, the round four recorded rounds
  earlier, or the nearest counted one before it). `budgetReached` is true at
  round 60 and every sixtieth after it. A stall logs WARN `plan-units.stall`
  once. `--continue` writes `{ trendFrom: <last round> }` to
  `plan-reads/trend.json` and reports `result: "continued"` with the trend
  recomputed from there. `--plan-units --record` adds the same object as
  `trend`.
  - Exit 0: any verdict. Exit 2: an unreadable `plan-reads/` or return file,
    `--continue` with no saved round, or as above.
  - Canonical module: `tools/runtime/plan-units.mts`, for all five commands.
- `--openspec-index` reads the project's OpenSpec tree and reports
  `{ present, anchor, capabilities: [{ capability, path, requirements: [{ name, scenarios }] }],
  changes: [{ name, maestroRun }], archived: [{ folder, change }], incomplete, reasons, unreadable }`
  without writing anything. `present` needs `openspec/config.yaml` or `.yml`
  as a regular file inside the project; an escaping symlink is absent. At most
  500 spec files and 256 KB per file are read; past either, `incomplete` is
  true and `reasons` says why ([`phases.md`](phases.md), *Existing OpenSpec
  Requirements*).
  - Exit 0: present or absent. Exit 2: the project root could not be read.
  - Canonical module: `tools/runtime/openspec.mts`.
- `--returns-check <return-file> [--root <worktree>] [--base <commit>] [--owns-no-check]` reads
  an executor's return and reports
  `{ ok, blocks, findings: [{ rule, checkId, line, message }], unchecked: [{ checkId, fact, reason }] }`
  without writing anything. `findings` holds:
  - every rule the return format carries (the red run included);
  - `no-block` for a return with no block, unless `--owns-no-check` says
    the таск executes no check;
  - what only the worktree and git can show:
    - `commit-not-base` and `red-against-not-base` for a `commit:`, or a red
      run's `base`/`parent` sha, that is not `--base`;
    - `existing-check-new` for an `existing check <path>` that `--base` does
      not hold;
    - `capture-missing`, `capture-hash-mismatch`, `capture-hash-missing` and
      `capture-outside-root` for each capture under `--root`, the red run's
      included.

  A fact git could not decide — git absent, no `--base`, or a `--base` that is
  not a commit — goes to `unchecked` as `commit`, `red.against` or
  `red.existingCheck`, and refuses nothing. `--root` defaults to the project
  root.
  - Exit 0: nothing found. Exit 1: any finding. Exit 2: no return file named,
    or one that cannot be read (`{ error }`).
  - Canonical module: `tools/runtime/execution-return.mts`.
    `scripts/gates/execution-return.ts` is its facade and keeps the
    repository CLI.

Strict `--publish <candidate> [--expect <revision>] [--holder <token>] [--land <NN>]`
requires a matching expected revision whenever state exists, checks both prior
and candidate holders, refuses unreadable or invalid history, and validates
immutable records and confined evidence/input hashes. Object key order does not
change record identity; array order remains significant. Digest algorithms do
not change. The compatibility `writeState` API retains its documented optional
expect behavior; it is not the strict publication boundary.

**A new run succeeds a closed one.** When the prior state is `closed` and the
candidate is an active contract-7 run with another `runId`, the publish is the
new run's first write rather than a transition of the old one: the transition
rules, the relocation and the prior holder are not applied, because the closed
run's claim and records ended with it. `--expect` with the closed revision is
still required, so two sessions cannot both start a run over it. The new run's
directory must not share the closed run's date and slug — that name is the
closed run's own under its other suffix, and only a reopening takes it. Before
replacing, publication keeps the closed state in `.maestro/<dir>/state.js` (see
[`artifacts.md`](artifacts.md)) and the result names it under `succeeded`. A
prior state that is still active, under any `runId`, is never replaced this way.

Each replacement uses an exclusive temporary file in the destination directory,
write, fsync, close and rename, removing temporary files on failure. Publication
holds `.state-write.lock` across reading history, validation, relocation, state
replacement, register/progress and diagnostic/snapshot writes. The viewer opens
after release. This serializes cooperating writers; it is not a crash-atomic
multi-file transaction and cannot stop direct filesystem edits. A busy writer
returns a rejection without changing another writer's diagnostics. Re-read state
before retrying. Ordinary failures release the lock; after a killed process,
inspect its recorded PID and verify no writer is running before manually removing
the lock. Age alone never authorizes removal. Other rejections preserve the last
state and update diagnostics; a viewer failure may yield the file snapshot.

### Publishing Technical Research

`node .maestro/sync.mts --research-record <candidate.json> --run-dir <dir>`
validates and publishes one immutable `research/Qnn.json` under the current
run. `<dir>` must equal the validated current state's run directory (legacy
slug directories are supported); no new state field/version is required.
The helper reads no remote source, starts no viewer and changes no run state.
It holds the existing state-write lock, refuses symlinked destinations and
path escapes, and uses atomic replacement only for a new record. Identical
retries return `kept`; a different record with the same ID is refused.
Supersession must name the current record for the same question/dependency,
with no branch. The same question/dependency pair cannot acquire a second
independent history. Requirement IDs must exist in the current run. See
`artifacts.md` for the bounded schema; every historical record is validated before append.

Exit 0 returns JSON `{ status: "written" | "kept", id, researchStatus }`.
Exit 1 returns `{ status: "rejected", violations }` for invalid records,
unsafe destinations, history conflicts or a busy writer. Exit 2 returns
`{ status: "unreadable" }` for unreadable inputs/state/history. Existing
runs with no research are unaffected. A successful publish proves structure
and declared provenance only; it never proves the fact is true.

### Optional Intermittent Evidence

Verification 3 may carry `intermittentRepairs[]` and execution `intermittent`
attribution as defined in `verification.md` under Intermittent Repair Evidence.
They are optional additions without a contract-version bump. Earlier records
are never backfilled. Plans and samples are immutable; declaration precedes
sample publication. The helper validates shape, provenance references, bounded
series, comparison identity and closure eligibility without running a check.

## Historical Finding Resolutions

Historical reads preserve published findings, acceptance rounds and outcomes,
including resolutions an older helper accepted without a later passing execution
of the named check. This compatibility is restricted to historical reads and
unchanged carried records. First publication and newly resolved findings remain
strict, regardless of contract version. Current projections treat an invalid
historical resolution as unresolved until a truthful superseding finding is
resolved by new evidence or an authorized exception covers the remaining gap.
Historical output is never rewritten to manufacture a pass.
Superseded findings remain in history but do not count as current gaps, in
either historical closure validation or current projections. Exception closure
covers the current successor; scope progress and dashboard details use the same
current unresolved findings.

Repair dispatch/accounting optional fields follow the lifecycle in [verification](verification.md#durable-repair-reservations). Existing records without them remain readable; all publication writers enforce the protocol once enabled.
