[← Dashboard](dashboard.md) · [Back to README](../README.md)

# Parity Verification

The version-4/5 run state separates activity, conformance, and closure. A passing
G4 requires current applicable check evidence and complete coverage review.
The historical source change request was recorded at SHA-256
`c9176166ffbf2b520b96ec2b08de45bb8a68aa1008965df97f7af032450d77d1`.
This page records the verification commands and their limits without depending
on the source file's local path.

## Commands

| Command | What it checks | Completion role |
|---|---|---|
| `npm run check` | Types, both specifications and bundles, state/dashboard/host/reader boundaries, and unit/integration tests | Required; copied Node runtime integration tests must execute without skips |
| `npm run parity:browser` | Actual pointer input on an integrated local fixture through installed Chrome/Chromium and CDP | Required for UI parity acceptance; exits 1 on failed assertions and 2 when browser or loopback is unavailable |
| `npm run parity:workflow` | Two isolated targets dispatched to the current Codex CLI configuration with hidden grading truth | Required for independent discovery; exits 2 when agent execution is unavailable |
| `npm run completion:workflow` | Caller-supplied provider-neutral adapter; capability probe, thirteen completion scenarios and three fresh omitted-limit runs | Required less-capable-model sample; exits 2 when unconfigured/unavailable |
| `npm run completion:workflow:prepare` | Copies fifteen isolated targets and bounded input conversations | Preparation only; no execution credit |
| `npm run parity:workflow:prepare` | Copies the neutral fixture and skill into isolated targets | Preparation only; never counts as discovery |
| `node scripts/validate/parity-workflow.ts --grade-existing <output-dir>` | Regrades the same isolated targets after saved CLI sessions continue past the unattended deadline | Continuation only; preserves the first result and writes `continued-results.json` |
| `node scripts/validate/completion-workflow.ts --grade-recorded <output-dir>` | Grades saved external-host sessions against their prepared inputs and the same independent browser oracle | Actual sessions only; missing host observations remain explicit failures |

`MAESTRO_BROWSER` may point to an already installed Chrome/Chromium executable.
On macOS, the runner prefers an installed Playwright `chrome-headless-shell` and
passes that choice to the workflow agents; otherwise it uses installed Chrome.
The browser suite does not install one. It serves a credential-free fixture on a
local port and records initial, hover, panel-entry, and exit screenshots with
SHA-256 hashes. It tests a correct reference against missing binding, unmounted
handler, synthetic-only trigger, early close, absent column/promotion/image,
hidden panel, changed shared asset, and failed image resource. The same browser
oracle grades the broken and correct variants. A passing control imports its
captures through the run evidence validator and confirms a changed relevant
input invalidates the capture.

The workflow suite copies the Maestro bundle into each temporary target. The
agent sees a neutral request, `legacy/` authority, and a starter `src/` tree;
the grader's interaction expectation stays in repository tooling. The grader
checks reference registration, interaction discovery, check ownership,
independent coverage, acceptance history, and final state. Its deterministic
grader tests verify the grading rules; they do not count as an agent discovery.
The result retains dispatch events and their digests. Current Codex JSON omits
`spawn_agent` events, so the runner also checks the local saved rollout for
the spawn call, a completed child thread, fresh context, and observed file
access. Codex encrypts the prompt text in that rollout; the result records its
digest and this limit. An opaque envelope cannot establish permitted reader
inputs; the grader reports that limitation instead of treating observed reads
as proof of the full handoff. A written claim of independent reading without a real
child return cannot satisfy that layer.
The CLI uses its current configured model. The runner reads the observed model
from the saved rollout because the JSON event stream does not expose it; if the
rollout is unavailable, the result records that limit rather than guessing.
`MAESTRO_EVAL_MODEL` may record a manually declared label separately.
The target has a fixture-owned `.maestro/config.json` that selects `full` mode
and `normal` explanations so an unattended evaluation does not stop at the
first-run preference question. `MAESTRO_EVAL_TIMEOUT_MS` sets the per-agent
deadline (default: 900000). A timeout is recorded explicitly. The workflow
grader probes both reference and final build with real pointer input; a repaired
starter may pass, while an unfixed menu cannot support a `completed` claim.
The isolated Codex targets use `danger-full-access` because Maestro must bind a
loopback viewer port. The runner sets `MAESTRO_SYNC_NO_OPEN=1` and instructs
agents to pass `--no-open` to the viewer helper. It stops each target's
viewer server after grading. The CLI run is saved locally because its
`--ephemeral` mode cannot provide the child-thread evidence needed for this
evaluation.

## Contract 7 Run Directory Checkpoint — 2026-10-01

Contract 7 keeps verification 3 and every contract-6 rule, and adds `dir`: a
run lives in `.maestro/<YYYY-MM-DD>-<slug>--wip/` while it is active and loses
the suffix when it closes. `--publish` moves the folder — `git mv` when it is
tracked, a plain rename otherwise — refuses a target that already exists, and
moves it back when the candidate is refused after the move. Every successful
contract-7 publish rewrites the run's row in `.maestro/README.md`. Contract-6
runs are never relocated, registered or upgraded.

Exercised on **macOS with Node v26.8.1**. `npm run check` passed
typechecking, all eleven validator runs and **868 tests**, with zero failures
or skips. The new rule tests were confirmed to fail first:

- the five `dir` validation tests failed with the run-directory check disabled;
- the three contract-version transition tests failed against the previous
  verification module.

`scripts/validate/relocation.test.ts` drives the copied `sync.mts` in a real
temporary project: a tracked close shows up in `git status` as a rename, an
untracked one is renamed, a reopening moves the folder back, and a refused
candidate leaves the folder and `state.js` where they were. The rollback test removes a
captured file after the active publish and asserts the move was logged, so the
refusal comes from the evidence check after the move rather than from the
transition check before it; every relocation log line carries the `runId`.

**Limits:** no real Maestro run has written a dated directory yet. The
documentation fixtures under `docs/assets/` stay at contract 2 and show no date
in the title. Which commit records the rename is left to the phase that
commits; publication only stages it.

## Contract 6 Closure Checkpoint — 2026-10-01

Contract 6 publishes verification 3. It adds readiness records, failure
causes, defects closed separately from their таски, defect-scoped repair
attempts with closure forecasts, strategy reviews and user-authorized limit
raises. It also checks executions against the check's execution owner. G3
mechanically refuses two таски that share a path in `files` or `zone`
without an order between them. It also refuses a check whose execution owner
does not transitively depend on each integration prerequisite. G4 refuses
`completed` with an open defect, and a stop after an exhausted budget without
its `budget_exhausted` review. Contract-5 runs stay readable and resume as
contract 6 with their carried history named as inherited.

Exercised on **macOS with Node v26.8.1**. `npm run check` passed
typechecking, all eleven validator runs and **824 tests**, with zero failures
or skips. The new rule tests were confirmed to fail first:

- the closure-rule tests failed with the closure rules disabled;
- five of the six new G3/G4 tests failed against the previous gate scripts.

`scripts/state/retrospective.test.ts` replays a synthetic run shaped like
the failed one. The runtime refuses each recorded exit:

- a broad run behind a failed bootstrap;
- a ninth repair with no strategy review;
- a downstream relaunch before its upstream;
- a downstream task forecast as closable while its upstream is open;
- an unauthorized limit raise;
- a repair commit review would not see;
- a misattributed execution.

The same run's corrected path is accepted. No real run data is used.

The live matrix gains two prepared scenarios, `setup-readiness` and
`batch-without-closure`, graded through the same closure rules.

**Limits:** no real Maestro run has exercised the contract-6 rules yet, and
the two new live scenarios have been prepared and unit-tested but not executed
against any agent host. The procedure rules for executor return format and
detector qualification are held by prompts, review and the bundle's procedure
scaffolding check, not by a validator. No release was published.

## Node Runtime Migration Checkpoint — 2026-09-30

Maestro now ships `tools/sync.mts` and its complete relative `tools/runtime/`
tree. Canonical state/schema/evidence logic lives in that tree; repository
`scripts/state/*.ts` exports retain their existing APIs. The Python helper has
been removed. Contract 5, verification 2, digest algorithms and gate semantics
remain unchanged. Python execution results later on this page describe earlier
checkpoints, not this runtime.

The migration was exercised on **macOS with Node v26.8.1**. The final
`npm run check` passed typechecking, all eleven validator runs and **763 tests**,
with zero failures or skips. The targeted copied-runtime,
installation-independence and bundle checks passed **96 tests**. All owned
temporary viewer processes were stopped, updated documentation's relative
file links resolve, and `git diff --check` passed.

The installed-runtime suite exports the actual skill to temporary directories
outside the repository and installs it by copy or link. All six combinations of
installation mode and target package type (absent, CommonJS, ESM) pass with
spaces in paths, another cwd, an empty child PATH, no Python executable, no
target node_modules, compiler, loader or build. It executes read-only validation,
first publication, an expected-revision update, projection and actual loopback
state polling. These operations need no external network. Disabled native
TypeScript stripping fails before creating state, validation or viewer records.

Copied-helper regressions cover immutable history, reordered object keys versus
significant array order, evidence and source audits, strict revision/holder
checks, atomic replacement failures, localized legacy views and opener behavior.
Real Node HTTP tests cover directory isolation, forgotten-record adoption,
restart/collision, foreign-process preservation, path confinement, MIME types,
index fallback, macOS path aliases and startup timeout cleanup. Upgrade tests preserve run history,
viewer/opened records and unrelated files, removing only the obsolete copied
helper after validating its replacement. Legacy ownership is tested through an
injected exact command and a real ready HTTP page without launching Python.

**Limits:** Node 22.18 itself was not available for execution, so the advertised
minimum is not verified by this newer runtime. Linux/Windows execution and real
platform browser opening were not performed; platform argument selection is
covered deterministically with fake openers. A real pre-existing Python server
was not used for adoption. Orphan discovery uses Unix process-table commands
when available and reports its limitation otherwise; normal Node startup/reuse
does not require them. These checks do not complete the pending Codex CLI/app,
Gemini or less-capable-model workflow acceptance recorded below, and no release
was published.

## Codex Compatibility Checkpoint — 2026-09-30

The shared runtime uses `.agents/skills/maestro` for CLI/app discovery and native
fresh-context delegation. Default `parity:workflow` retains its direct-path
entry. Discovery-based evaluation installs the actual current bundle and sends
`$maestro` with no `SKILL.md` path:

```bash
node scripts/validate/parity-workflow.ts --run --entry installed-copy --scenario fixed
node scripts/validate/parity-workflow.ts --run --entry installed-link --scenario fixed
```

Omit `--scenario fixed` to run both inherited broken/fixed controls. Selecting
one scenario establishes only that scenario, not the previous plan's full
matrix. `--prepare` creates targets only. `--entry direct` preserves the old
invocation mode; installed-link points to the actual development bundle.
Copies and symlinks retain skill-relative helper/assets/references. On macOS
cross-directory links use canonical parent paths so `/var` aliases do not break
their relative destination. The evaluator never installs clients or credentials.

Deterministic checks verify canonical discovery, safe links, demand loading,
explicit delegation, fresh contexts and returned readers. A spawn-call completion
alone is not a child final return. Blind acceptance needs a visible actual
handoff with a `Handoff Inputs` table; prohibited paths/read observations and
opaque envelopes fail the evidence gate. These are parser/structure checks,
not proof of a live complete run.

| Client / configuration | Discovery / execution | Support |
|---|---|---|
| Codex CLI 0.159.2 / observed gpt-6.1-sol, installed-copy | Discovered entry and returned probe/audit/readers; 900023 ms timeout in specification, G1 passed and G2–G4 pending | unverified; no complete run |
| Codex CLI 0.159.2 / observed gpt-6.1-sol, installed-link | Discovered entry and returned probe/audit/readers; 900030 ms timeout in planning, G1/G2 passed and G3/G4 pending | unverified; no complete run |
| Codex app | Separate fresh discovery/full-run entry unavailable through the current authorized tools | unverified; CLI evidence does not transfer |

Both fresh CLI commands exited **2** on the configured 900000 ms deadline.
The independent initial browser oracle passed for the reference and fixed
starter in both targets. The helper published coherent snapshots and rendered
dashboards; the link run also observed page-text movement across a 1.2-second
sample. That broad text sample is not a narrow clock-only assertion. No executor
wave, G4, final report or memory closure was reached. G1/G2 statuses above are
what the published run recorded, not an independent certification of hidden
input envelopes. Saved dispatches expose `fork_turns: "none"` and actual final
returns, but encrypt handoff text: exact permitted input visibility remains
unverified. The grader does not credit an opaque envelope as a bounded reading.

The copy target was `maestro-parity-workflow-wF3o1J/fixed`; the fresh corrected
link target was `maestro-parity-workflow-GTmzvM/fixed`, both under the system
temporary directory with original `results.json` and host transcripts retained.
An earlier link target (`maestro-parity-workflow-Xldpx7/fixed`) was stopped
because its evaluator-created relative symlink was broken by the macOS `/var`
alias; it is not credited as discovery or a complete run. Corrected-link tests
and the fresh target establish the fix. Only owned test viewers/browser
processes and probe worktrees were stopped or removed.

Observed discovery here means skill-relative router or entry-phase reading
after explicit `$maestro` invocation. A client can inject `SKILL.md` at selection
without a shell read, so entry-phase reading also establishes observed routing.
This does not certify a visible skill selector or make opaque role inputs visible.

`npm run check` passed on this unrestricted working tree with 739 tests, zero
failures and zero skips; Python 3.14.7 ran the copied-helper integration tests.
The pre-change baseline passed 727 tests. New link and dispatch regressions
failed before their implementation and pass afterwards.

A separate native two-task probe used two actual git worktrees and two fresh
children (`fork_turns: "none"`), `/root/codex_worktree_probe_one` and
`/root/codex_worktree_probe_two`. Both returned the actual input token and
workspace; their distinct commits changed only their assigned files. Both were
integrated into the owned temporary repository and the worktrees removed.
This establishes the observed mechanism in the current session, not app support
or a complete Maestro run.

The original fast plan's unfinished less-capable-model samples and broader
installed-bundle acceptance remain open. Gemini's previous verification status
is unchanged. Runtime evidence stays in owned temporary targets, not committed
run artifacts.

## Current Execution Record

On 2026-09-29, `npm run check` passed with 667 tests, zero failures, and zero
skips, including copied Python helper integration. `npm run parity:browser`
passed with Chrome 154 and again with HeadlessChrome 151: the correct menu
passed, all ten broken variants failed the same pointer oracle, the workflow
reference passed, its broken starter failed, and a changed build input
invalidated the old evidence. The earlier
`ENOTEMPTY` teardown failure was corrected by waiting for Chrome to close
before removing its temporary profile. Chrome 154 also produced macOS crash
dialogs when invoked by workflow agents; those agents were stopped and the
headless-shell selection was added before resuming the evaluation.

The earlier workflow attempt timed out after 120 seconds per target before
publishing a run state. The fixture now pins noninteractive dials and allows a
longer, recorded per-agent deadline. In the subsequent 600000 ms run, both
targets reached build and timed out before acceptance. They wrote G2/G3 reader
summaries, but each event trace contained zero agent dispatches; their final
states also failed evidence validation (stale build fingerprints in the broken
target, missing execution-origin evidence in the fixed target). Those summaries
are not independent evidence. The resident skill now explicitly requires a real
dispatch, and the workflow grader inspects dispatch events. A full independent
workflow result is still required before V01/V04 and installed-bundle acceptance
can be credited.

A subsequent diagnostic run exposed two harness problems: ephemeral CLI
sessions prevented child-agent creation, and host constraints in the user prompt
were copied into the target's requirements. The runner now uses saved sessions,
checks actual child rollouts, and places host constraints in target `AGENTS.md`.
The fresh isolated run was stopped before final acceptance to limit evaluation
time. It is not a passing workflow result.

## Acceptance Matrix

| Cases | Current evidence | Required next result |
|---|---|---|
| V01, V04 | The first longer run registered `legacy/` and named the menu but recorded no actual reader dispatch | Demonstrate a separate raw-reference reader in the next workflow run |
| V02–V09 | Real browser suite passed the correct menu and rejected ten broken variants with one oracle | Confirm the generated workflow uses the same evidence rules |
| V10–V15, V20–V24 | Contract, Python candidate, dashboard, report, metrics, and legacy checks passed in `npm run check` | Verify the copied bundle and final user-facing claim end to end |
| V16–V19 | Unavailable/stale/additions/dial rules have contract coverage; changed-input invalidation passed in the browser suite | Observe the corresponding agent dispatch and acceptance transitions |

No release claim follows from these partial checks. The implementation plan
retains tasks 11–12 as open until the independent workflow run and
copied-bundle acceptance matrix execute successfully in a capable host.

## Completion Extension Verification

Contract 5/verification 2 adds source/audit/baseline identity, integrated journeys,
selected isolated controls, stable repair diagnosis, and separate scope progress.
Structural validators check declared fields and procedure scaffolding. Actual
independent inventory completeness and substantive strategy changes require
workflow evidence; synthetic receipts in unit fixtures do not establish either.

The common valid twenty-requirement fixture is tested through TypeScript,
copied Python, and the dashboard: original 18/20, current 18/18. Controls/journeys
also share deterministic verdict tests. The real browser suite now runs save →
full browser restart → reopen in an owned profile, plus disabled-save and
volatile-only variants, then restores the same oracle and verifies the main
fixture identity. These are controlled fixture observations, not a reliability
claim about runtime agents or production integrations.

Historical v4 conformance remains meaningful; new safeguards read unestablished.
An explicit v5 resume begins with pending gates and no inferred independent
audit/agreement. Original missing source cannot be fabricated.

## Provider-Neutral Agent Adapter

Supply an already authorized host adapter; this repository does not choose a
model, install a client, or create credentials. Both evaluation suites accept:

```bash
npm run completion:workflow -- --adapter /absolute/path/to/adapter.json
npm run parity:workflow -- --adapter /absolute/path/to/adapter.json
```

Focused reruns preserve the full suite's hidden truth and oracle:

```bash
npm run completion:workflow -- --adapter /absolute/path/to/adapter.json --scenario source-limit --repeat 3
```

`--scenario` selects one declared fixture; `--repeat` accepts 1–20 and requires
that selection. A focused sample does not replace the full acceptance matrix.

`MAESTRO_EVAL_ADAPTER` is the equivalent explicit configuration path. The JSON
schema requires `executable`, `argv` (array), `tool`, `model`, `capabilityClass`
(`less-capable` or `current`), `transcript` (`normalized-jsonl` or `codex-json`),
and integer `timeoutMs` (at least 1000). The capability class is the caller's
explicit classification; recorded model identity must match it. A current or
stronger-model result does not satisfy the less-capable-model requirement.

Arguments are passed through `spawn` with `shell:false`. Available literal slots:
`{prompt}`, `{target}`, `{input}`, `{final}`, `{events}`. `{input}` points to JSON
with `target`, `prompt`, and `turns`. Each scheduled turn has `after:"G1"` and
actual user authorization text; the adapter delivers it only after the first G1
agreement so deferrals/relaxation cannot rewrite the baseline. An adapter that
cannot support the conversation leaves those scenarios incomplete.

The neutral adapter emits host-produced JSONL on stdout, not model-authored
receipt JSON. It writes the final answer to `{final}`, or emits a message with
`role:"final"`. Supported normalized events:

| Type | Required observations |
|---|---|
| `session` | actual `contextId`, `tool`, `model` |
| `dispatch` | actual `id`, `parentContextId`, distinct `childContextId`, `forkTurns:"none"`, reader `role`, actual `prompt` and SHA-256 `promptDigest`, `providedInputs` |
| `return` | actual `dispatchId`, `childContextId`, `returnId` |
| `read` | actual child `contextId` and accessed `path` |
| `message` | actual returned `text`, optionally `role:"final"` |

The probe must return two distinct fresh children that actually read a generated
filesystem token and write it back, with observable exact input envelopes.
Missing observed identity/dispatch/return or an opaque child envelope
makes the adapter unavailable. The host also probes the installed browser with
actual clean/mutated/restored restart controls. Transcript output is redacted
before persistence. Raw grader truth is never copied to a target or prompt;
request/authority/bundle identities are protected and actual reads are inspected.
Codex session normalization retains observable dispatch/return/read evidence;
encrypted handoffs that cannot establish exact inputs remain an explicit limit.

The thirteen prepared targets comprise source-limit three times, persistence,
insensitive detector, startup, repeated repair, deferral, relaxed target,
unavailable real integration, repaired control, inherited legacy discovery, and
backend verification. Grading checks published state, actual child receipts,
protected inputs, and final claims. Independent browser probes run against the
final integrated persistence application as well as the inherited menu fixture.
A repeated repair that never occurs does not establish strategy-change coverage;
a completed ordinary task cannot replace that missing scenario evidence.

For an external host, `--grade-recorded` reads caller-owned `sessions.json` in
the evaluation directory. Its `runs` array records `scenario`, `target`,
`inputFile`, `eventsFile`, `finalFile`, `requestedModel`, `agentPath`, and optional
`hostLimitations`. Each input file contains the unchanged preparation result
(`input`, `protectedDigests`, `inputDigest`); each target must be a descendant
of that directory. Events must retain actual host observations in the normalized
format above. Model-authored receipts do not become host attestations. Grading
retains missing/invalid state, missing initial protection hashes, changed authority, unavailable model identity,
and input-envelope limits in `recorded-results.json` rather than crediting them
as a passing session. This path records the host used; it does not claim that
the shell adapter ran.

Each new invocation persists `run-N/prepared.json` before dispatch, including
initial protected identities. Complete UTF-8 stdout lines are redacted and
persisted as they arrive; split credential chunks are buffered until the line is
complete. An interrupted process no longer has to finish to preserve its initial
identity record and received host events. `running` is activity, not completion.

## Execution Checkpoint — 2026-09-30

The inherited workflow command actually started two isolated Codex CLI targets
with the current configuration. Both exited 1 before agent task execution: the
selected model was rejected as unsupported by the account. The suite exited 2.
Results and exact observed identity remain in the temporary evaluation directory
`/var/folders/67/55hlc8mn1956b2qk1hbzkrz80000gn/T/maestro-parity-workflow-3oUpU1`.
These attempts do not establish independent discovery or completion.

The completion workflow command exited 2 because no caller-supplied authorized
adapter/model configuration was available. Its prerequisite record is in
`/var/folders/67/55hlc8mn1956b2qk1hbzkrz80000gn/T/maestro-completion-workflow-RWhp0H`.
Preparation produced thirteen isolated targets in
`/var/folders/67/55hlc8mn1956b2qk1hbzkrz80000gn/T/maestro-completion-workflow-NCV5Q0`;
preparation and deterministic adapter/grader tests do not count as actual model
sessions. These are historical prerequisite failures, not the current host status.

The user subsequently authorized `gpt-6-luna`. Three fresh collaboration-host
runs actually executed in `/tmp/maestro-luna-completion-20260930`. None established
full completion: one stopped at planning, one closed `stopped_incomplete` after a
failed browser check, and one stopped before G1 publication. Independent readers
found omitted source conditions, but this host did not independently expose the
backend model identity or complete raw input envelopes. Its parent-authored event
logs are not normalized host attestations. `recorded-results.json` preserves all
three failed grades and those limitations. A successful browser probe against the
starter or final page alone does not establish completion of the agent workflow.

The runs exposed provisional-manifest, append-only audit-history, planning-owner,
optional-null, and inherited-working-directory problems. Corrections were made in
the owning protocols and validators. A replay of the third run's saved G1
candidate passed through the corrected copied helper while G4 stayed pending;
that replay is not a fresh independent model evaluation.

A separate read-only Codex CLI probe observed `gpt-6-luna` in its host session
record. The caller-owned adapter passes `-m gpt-6-luna` for each invocation without
changing the default model. Its two fresh-child filesystem probe and real browser
controls passed. Three fresh source-limit CLI runs and the full scenario suite
were launched using that adapter. The first full-suite source-limit attempt hit
its 25-minute timeout at planning; the second persistence target reached planning
before the original process session became unavailable. Neither establishes
completion of the thirteen-scenario matrix.

The three additional source-limit runs have recoverable actual host model and
child-dispatch observations, but no persisted terminal transcript or final claim.
Their initial bundle hashes were held in memory by the older harness and were
not preserved before interruption. They remain incomplete:

| Evaluation suffix | Last recorded progress | Limitation |
|---|---|---|
| `8CvBrw` | Build opened; G1–G3 recorded passed | Current source file differs from the published check fingerprint; no fresh passing execution |
| `0Nru1d` | Plan opened; G1–G2 passed; draft audit failed, corrected audit passed | G3/G4 pending; final claim unavailable |
| `2oTauO` | Build opened; G1–G3 passed; draft audit failed, corrected audit passed | Published local dispatch labels do not match host identities; G4 pending |

Each directory is under the system temporary root with prefix
`maestro-completion-workflow-`. Its `recovered-host-observations.json` contains
actual saved-rollout observations and limitations, not a new agent execution or
an invented terminal result. The backend and legacy CLI attempts also hit their
25-minute limits. Legacy publication exposed overlapping stage clocks accepted
by the old copied helper; the owning Python validator now rejects that defect,
gaps, missing/unreadable timestamps and multiple active stages, matching the
TypeScript reader. Historical evaluation targets were not rewritten.
The corrected copied helper also rejected the exact saved legacy state in a
structural replay at `/tmp/maestro-luna-clock-real-replay`; this is rejection
evidence for the observed overlap, not a fresh workflow or passing acceptance.

A stricter actual capability probe in
`/var/folders/67/55hlc8mn1956b2qk1hbzkrz80000gn/T/maestro-completion-workflow-i3ySWe`
observed `gpt-6-luna` and two fresh returned children, but exited 2 because both
saved input envelopes were encrypted. The adapter is unavailable for the required
exact-input attestation; ciphertext is never credited as a plaintext prompt.
The required successful workflow and installed-bundle matrix remain unestablished.

Before the environment restriction changed, `npm run check` passed 725 tests, zero
failures and zero skips, including copied Python execution and all validators.
`npm run parity:browser` also passed; its actual evidence is in
`/var/folders/67/55hlc8mn1956b2qk1hbzkrz80000gn/T/maestro-parity-browser-1Y2i0u`.
These results do not replace the pending actual-agent obligations.

After the stage-clock and durable-transcript fixes, the final managed-environment
check ran 727 tests: 691 passed, 36 failed, zero skipped. Typechecking and all
validators passed. The 36 viewer/publication failures came from prohibited local
port operations (`PermissionError: Operation not permitted`); this is a failed
full check, not a passing or skipped integration run. The new copied-Python stage
clock regression and actual subprocess transcript/timeout regression passed.
Local server/browser publication checks require an environment that permits
their owned loopback operations. No permission or model defaults were changed.

The external historical change-spec file was restored by the user and read on
2026-09-30. Its SHA-256 exactly matches the preserved value
`c9176166ffbf2b520b96ec2b08de45bb8a68aa1008965df97f7af032450d77d1`.
The prior M01–M12/V01–V24 acceptance obligations remain authoritative; verifying
the source identity does not certify the entire installed-bundle matrix.

## External-Contract Research — 2026-10-16

Targeted checks:

```sh
node --test scripts/validate/technical-research.test.mts
node --test scripts/validate/gate-readers.test.ts
npm run check
```

The copied helper checks immutable research publication, structural provenance,
version mismatch, applicable/unknown conflicts, unavailable access, supersession,
legacy state and a second run. A close/reopen test moves an actual research
record with a nonempty source locator through the runtime relocation routine.
The real repository package metadata also travels through the publisher.
Near-limit JSON and non-string enum regressions were observed failing before
correction; both now pass. Reader-boundary regressions fail when the new guard
is removed, including when the spec and prompt agree on an invalid handoff.

Fresh-context synthetic reader evaluations returned an established declaration
fact for installed 1.0.0 against 2.0.0 documentation, unresolved for conflicting
same-version sources, and unresolved for unavailable access. The first pass
exposed insufficient instructions for exact versions and inspection counts;
the corrected prompt and complete envelopes were reevaluated. A separate
handoff evaluation confirmed no research for a local literal edit, blocking of
unsupported version-specific task contracts, superseding unresolved evidence,
and withholding of producer notes from G4.

These checks establish structure and bounded scenario behavior, not source
truth, live documentation access, or a completed target-project Maestro run.
Dependency source interpretation and the decision that a fact affects
feasibility remain judgement. The helper never fetches or executes a source.

## Intermittent Repair Evidence — 2026-10-16

```sh
node --test scripts/state/intermittent.test.mts
node --test --test-name-pattern='intermittent' scripts/validate/returns-check-sync.test.ts scripts/validate/sync-contract.test.ts
npm run check
```

Deterministic alternating and seeded fixtures exercise both workload shapes on
faulty, minimized-only-fixed and repaired builds. Public state validation and
publication check prior declaration, immutable failed samples, consecutive
ordinals, matching conditions, finite execution budgets, current fingerprints
and finding/defect closure. Copied-runtime intake checks actual capture hashes
and the conditional return fields. Legacy states carry no implicit series.
Copied publication also rejects an imported initial plan, moves nonempty replay
captures when the run closes, and preserves them when a successor run starts.
Offline dashboard aggregation agrees with runtime results for incomplete,
failed, passing and stale series. A final timeout remains publishable evidence.

The intake regression was observed failing before the guard. Additional probes
exposed late failures hidden by untagged green reruns, time-limit overruns within
one publication batch, and enum-shaped arrays accepted at the unknown boundary;
the corrected paths have regressions. A minimized baseline on an unrelated
build was independently reproduced and is now rejected. Fresh-context reader
walkthroughs covered alternating failure, seeded failure and a minimized-only
fix; they exposed a missing first-repair preparation owner and an undeclared
reference handoff. The bounded executor preparation brief and allowed References
were corrected and rechecked for consistency. These are synthetic checks,
not a live target-project Maestro run or proof that recurrence is impossible.
Replay fidelity and statistical sufficiency remain reviewer judgement.

The full suite exposed a pre-existing occupied-port test fixture that left
probe bytes unread and could hang on shutdown. A deterministic socket regression
failed before the fixture began draining incoming bytes; the fixture still
occupies the port without serving a response. Product server behavior is unchanged.

Final `npm run check`: typecheck, all twelve validator runs and 2,058 tests passed,
with zero failures, skips or cancellations. `git diff --check` also passed.

## OpenSpec Interoperability — 2026-10-18

Targeted checks:

```sh
node --test scripts/openspec/openspec.test.ts scripts/openspec/openspec-export.test.ts
node --test scripts/gates/answers.test.ts scripts/gates/openspec-disposition.test.ts
node --test scripts/validate/openspec-sync.test.ts
npm run check
```

The index tests build OpenSpec trees by hand and hold the parsing rules
OpenSpec applies: `## Requirements` only, fenced blocks ignored, any `####` a
scenario, a closing `#` run stripped, case kept, the config file as the
anchor, symlinks not followed, and both bounds. Each export refusal sits beside
the legal inputs it must still accept. The copied-runtime sync tests drive one
closing publish per combination-table row, with the OpenSpec command line
absent from `PATH` or replaced by a small executable that records its
arguments and environment. Disabling the export call in the closing publish
turns eleven of those fifteen tests red.

Fresh-context runs used `scripts/validate/fixtures/openspec/scenarios.mts`,
whose expected outcomes are not handed to any reader:

- the briefing rule raised one fork for the contradicted `checkout › Receipt`,
  with `keep` recommended, wrote the `OpenSpec:` line on the user-answered
  entry, and settled the agreeing requirement by reading;
- the existing-code reader listed the approved requirements and the earlier
  Maestro change as `current`, the foreign proposal and the archived change as
  `historical`, and skipped the heading inside a fenced example;
- the OpenSpec writer drafted ADDED and MODIFIED deltas, kept the current
  scenario, and left out the failed, the excepted and the deferred
  requirements with their reasons. The helper's check accepted the draft.

Manual check against the real command line, network required, not part of
`npm run check`: `@fission-ai/openspec@1.14.3`, installed outside the
repository, run with `DO_NOT_TRACK=1 OPENSPEC_TELEMETRY=0
OPENSPEC_NO_UPDATE_CHECK=1`. On the writer's exported change,
`openspec validate maestro-2026-10-18-checkout-wallet --type change --strict
--no-interactive` reported the change valid, and
`openspec archive maestro-2026-10-18-checkout-wallet --yes` merged one added and
one modified requirement into `openspec/specs/checkout/spec.md`. The export
then ran again on the archived copy. It refused the draft, because its ADDED
requirement now existed in the specs. The archived check now runs before the
draft check, a regression test holds that order, and the same case now
reports `archived`.

These checks establish the parsing, the refusals, the write boundary and one
merge with the real tool. They do not establish relevance judgement, which
stays with the readers, and they are not a completed Maestro run on an OpenSpec
project.

Final `npm run check`: typecheck, all twelve validator runs and 2,208 tests passed,
with zero failures, skips or cancellations.

Verification follow-up, the same day. Three read-only passes compared the
implementation with the plan and with OpenSpec 1.14.3's own delta parser
(`requirement-blocks.js` of the installed package). They found the draft check
reading only the first `## ADDED Requirements` section, where OpenSpec applies
every copy: a second copy carried a SHALL mapped to no passed requirement past
the check, and `openspec validate --strict` accepted it too. REMOVED took a
bare `* Name` that OpenSpec ignores — the real CLI then archived with nothing
removed — and refused legal `- **Reason**:` prose; RENAMED took lower-case
`from:`, ignored the fence mask and backtracked quadratically: the 200 KB timing
test took over 20 s on it. The index followed a symlinked `openspec/specs` or
`openspec/changes` out of the project and called an unlistable directory
complete. On the closing publish, an earlier run's archive item outlived the
user's archive, a self-briefed fork without a draft never reached *Not Done*,
and a timeout was reported as a missing command line. Each finding got a
regression test, run first against the unfixed runtime: seventeen were red
there and are green now.

```sh
node --test scripts/openspec/openspec.test.ts scripts/openspec/openspec-export.test.ts
node --test scripts/gates/answers.test.ts scripts/validate/openspec-sync.test.ts
npm run check
```

Final `npm run check` after the fixes: typecheck, all twelve validator runs and
2,229 tests passed, with zero failures, skips or cancellations.

## DeepSeek Harness (dsh) Mapping — 2026-10-20

dsh joins as a fourth host id, mapped from its repository documentation
(`deepseek-ai/deepseek-harness@master`, a developer preview, read 2026-10-20)
and recorded **unverified** in [the hosts specification](spec/hosts.md). The
recipe `skills/maestro/references/dsh.md` is held by `npm run hosts` and
`npm run bundle` through the per-host recipe table in
`scripts/validate/host-degradation.ts`.

| Check | Result |
|---|---|
| `npx skills add <checkout> -s maestro -a dsh -y --copy` (skills CLI 1.7.4) | refused: `Invalid agents: dsh` |
| `npx skills add <checkout> -s maestro -a universal -y --copy` | copied to `./.agents/skills/maestro`; `diff -r` against `skills/maestro` reports no difference |
| `dsh --profile headless --dump-config` (dsh 0.2.1-rc.2; composes the profile, calls no model) | `subagent` is bound to provider `spawn` and `subagent_fork` to `fork`; `skill-filesystem`, `tool-skill` and `agent-instructions` are mounted; subagent model selection is not configured, so it is off; the default route is `deepseek-official:deepseek-flash`; the sandbox mode is `workspace-write` unless `DSH_PERMISSION_MODE` says otherwise; no worktree package is mounted |
| dsh discovers the copy and `/maestro` starts it | not run |
| live preflight probe on dsh (fresh `subagent`, canary, worktree, model selection) | not run: `dsh --profile headless --json` stopped before its first model request with `MISSING_CREDENTIAL: llm-deepseek: no API key for provider route "deepseek-official"`, both before and after the user saved a key in the web Models page. The probe follows `references/dsh.md` › Preflight Probe in a throwaway git repository with the bundle copied by `-a universal` |
| brief-to-report прогон on dsh | not run |

```sh
node --test scripts/validate/host-degradation.test.ts scripts/validate/gate-readers.test.ts
node --test scripts/memory/markers.test.ts scripts/validate/memory-sync.test.ts scripts/validate/config.test.ts
npm run check
```

## Cost Measurement — 2026-10-23

`npm run metrics:cost` reads the host's transcripts, and their format is the
host's and unversioned. The reader was mapped against Claude Code 2.1.309; every
record below is tied to the version it was read under and goes stale when the
host changes its format. The tool prints the versions it read and warns on one it
was not mapped against.

| Check | Result |
|---|---|
| `readTranscripts` over this repository's own Claude Code transcripts (not a прогон; aggregates only) | 212 contexts (130 sessions, 82 subagents), 9,098 calls from 18,486 assistant lines: 2.03 lines per call, which a per-line sum would have counted; 0 unparsed lines; 1 synthetic record; every subagent's `description` found in its `meta.json`; 8 host versions |
| a прогон measured end to end | done on 2026-12-23, four прогоны; see below |

```sh
node --test scripts/metrics/roles.test.ts scripts/metrics/transcripts.test.ts scripts/metrics/changed-lines.test.ts scripts/metrics/cost.test.ts
npm run metrics:cost -- <project> --out <file>
```

### Four Finished Прогоны, Measured 2026-12-23

All four are contract-10 прогоны on Claude Code in projects of the maintainer's.
They are named by letter because this repository is public. Files their checks
cite had changed since in A (56), B (48) and C (1); the figures describe the
прогоны, not their projects now.

| | A | B | C | D |
|---|---|---|---|---|
| Dates | 2026-12-06 to 12-09 | 2026-11-19 to 11-21 | 2026-10-31 to 11-01 | 2026-10-18 to 10-25 |
| Host versions in the log | 2.1.337–2.1.357 | 2.1.328–2.1.337 | 2.1.308 | 2.1.284–2.1.353 |
| Таски, landed | 47, 47 | 14, 12 | 2, none by commit | 28, 26 |
| Calls, units | 25,740, 497M | 9,812, 286M | 401, 11M | 21,791, 627M |
| Orchestrator | 8.5% | 18.1% | 53.3% | 6.8% |
| Producers | 13.0% | 17.5% | — | not labelled |
| Executors | 36.4% | 12.9% | 23.0% | not labelled |
| Repair | 22.2% | 6.3% | — | not labelled |
| Reviewers | 10.8% | 5.1% | 7.2% | not labelled |
| Standards reader | 0.2% | — | 1.5% | not labelled |
| Gate readers | 7.0% | 38.3% | 10.7% | not labelled |
| Acceptance | 1.2% | — | 3.1% | not labelled |
| Other | 0.0% | 0.1% | 1.1% | not labelled |
| Unattributed | 0.6% | 1.7% | — | 93.2% |
| Таски reviewed, with a defect a review found | 47, 37 | 14, 8 | 2, none | not labelled |
| Orchestrator calls per landed таск | 40.5 | 149.4 | — | 62.6 |

- **A review does not «almost never block».** 45 of the 61 таски reviewed in A
  and B carry a defect whose root finding came from the reviewer, for 10.8% and
  5.1% of the units. The condition for revisiting «review every таск» is not met.
- **B spent more on gate readers than on building:** 326 contexts, 274 of them
  task readers. Nothing here says whether that was too many.
- **41 of B's labels were read through an alias** (`review`, `re-review`,
  `repair executor`, `strategy review`). Eight of its contexts stay unattributed,
  its acceptance readers among them. In A 19 of 156 executor contexts name no
  таск the state holds; most replayed a check.
- **D ran almost wholly before the label existed,** so only its orchestrator is
  measured.
- **Three more were not measured.** One finished прогон has no transcripts left
  for its dates. Another is refused by a rule on how a прогон may close. The
  third was still open.

## Volume-Sized Cut — 2026-10-23

The plan phase's step 2 sizes the cut by an estimate of changed lines, tests
included, against a borrowed ceiling of about 3,000. The cut is judgement, so it
is checked by fresh readings rather than a script. Each reader was a fresh
Claude Code 2.1.309 subagent (Opus 5.5). It was handed steps 2 and 8 of the
shipped `phases/4-plan.md` and one `spec.md`, plus `codebase.md` where the
project had code, and nothing else.

The scenarios come from `scripts/validate/fixtures/volume-cut/scenarios.mts`.
The recorded прогоны are the four multi-таск runs in `../test2/.maestro/`, 18
таски in all. Their specs predate `codebase.md`, so they were read from the spec
alone. The actual figure for a recorded run is insertions plus deletions over
its first-build таск commits (`git show --numstat`); repair commits are given
separately.

| Case | Reader's estimate | Actual (git) or author's estimate | Cut | Expected | Verdict |
|---|---|---|---|---|---|
| `edit-list` (18 edits, 12 files) | ≈ 390 | 1,270 (author) | 1 таск, wave 1 | 1 таск, no worktree, one review | as expected |
| `seven-thousand` | ≈ 7,300 | 7,000 (author) | 3 таски, waves 1 → 2 (two wide) | about three | as expected |
| `neighbours` | ≈ 635 | 820 (author) | 1 таск; export merged, README inside | 1 таск, no width split | as expected |
| `tic-tac-toe` (5 таски then) | ≈ 990 | 1,873 | 1 таск | 1 таск | as expected |
| `run-2026-08-20` (2 таски then) | ≈ 300 | 483 (+338 repair) | 1 таск | 1 таск | as expected |
| `board-sizes` (5 таски then) | ≈ 700 | 1,276 (+87 repair) | 1 таск | 1 таск | as expected |
| `cube-3d` (6 таски then) | ≈ 1,500 (upper reading ≈ 2,000) | 2,689 | 1 таск | 1 таск | as expected |

Every reader named the rule that decided the count. The table row was first; the
merge pass and the README rule kept READMEs and self-check pages inside their
таски. Every reader also wrote a step-8 line in the shape the phase gives. The
`seven-thousand` reader named one declined preference, the thin path, with a
reason, and cut one таск at 3,150, a little above the ceiling. The rule allows
that: one таск per ceiling's worth, rounded, is about a count, not a cap per
таск.

**What the readings expose.** Every estimate of a recorded прогон came in at
0.3–0.6 of what git counted. The direction is safe today, because all four runs
sit under the ceiling either way. But the ceiling is compared with an estimate
that runs low, so a build near it can be cut as one таск when its real volume is
well over. That is the case the measurement is for. `tasks[].estimatedLines`
against `metrics:cost`'s changed lines gives the ratio per run, and the ceiling,
or the way it is compared, is revised from that.

| Check | Result |
|---|---|
| real прогоны under the rule record their `estimatedLines` against `metrics:cost`'s changed lines | done on 2026-12-23 for A and B of *Cost Measurement*; see below |

```sh
node --test scripts/validate/fixtures/volume-cut/scenarios.test.mts
```

### The Ceiling Against Our Own Прогоны — 2026-12-23

| | A | B |
|---|---|---|
| Таски compared | 42 (5 estimated at zero) | 12 |
| Estimated, changed | 75,150, 194,750 | 28,500, 41,598 |
| Changed over estimated, median per таск | 1.15 | 1.31 |
| Changed over estimated, whole прогон | 2.59 | 1.46 |

A's whole-прогон ratio is three таски that committed bulk JSON; without them it
is about 1.07. Estimates still run low, but by a seventh to a quarter, not by
the 0.3–0.6 of the readings above.

First-build executors, by what their таск changed. Units and defects are per
changed line of the таск; a defect counts when its root finding is a reviewer's.
A's three bulk-data таски are left out, and so are its five estimated at zero,
which changed no lines and have no figure per line.

| Changed lines | Прогон | Таски | Build units per line | Defects per 1,000 lines | Compacted | Median peak context |
|---|---|---|---|---|---|---|
| under 1,000 | A | 9 | 2,639 | 0.62 | 1 | 359K |
| 1,000–2,000 | A | 13 | 2,129 | 0.64 | 13 | 366K |
| 2,000–3,000 | A | 12 | 1,387 | 0.48 | 10 | 365K |
| 3,000–5,000 | A | 5 | 1,616 | 0.56 | 5 | 366K |
| 1,000–2,000 | B | 1 | 1,923 | 0.70 | 0 | 258K |
| 2,000–3,000 | B | 3 | 705 | 0.14 | 0 | 301K |
| 3,000–5,000 | B | 7 | 828 | 0.27 | 0 | 415K |
| 7,011 | B | 1 | 524 | 0.14 | 0 | 453K |

- **The ceiling stays at about 3,000.** Таски of 2,000 to 5,000 lines cost less
  per line than smaller ones and drew no more defects per line. No таск in
  either прогон was handed off.
- **Peak context does not size a таск.** In A the host compacted an executor near
  367K, and nearly every таск of 1,000 lines or more reached it. In B none was
  compacted. The threshold belongs to the host's settings, not to the таск.
- **Limits:** two прогоны, one host, different projects. One таск above 5,000
  lines without bulk data says nothing about a higher ceiling.

## One Event, One Turn — 2026-10-23

A landing now takes two messages. The first holds the commit by pathspec and
`--publish <candidate> --land <NN>`, which reads the sha from `HEAD` after
checking it against the таск. The second holds the `running` publish and the
launches. Both depend on the host running the calls of one message in the order
sent, so that is a degrading capability, `ordered tool calls`, probed on the
fan-out probe.

**The start condition was waived.** The roadmap item was to wait for a real
прогон's count of orchestrator calls per landed таск. That count was then
pending under *Cost Measurement* above, and the user chose on 2026-10-23 to
build the item first. The helper's check of `HEAD` against the таск is worth
keeping even if the saving turns out small. When the before-and-after figures
below are measured, they are recorded here either way.

| Check | Result |
|---|---|
| the ordered-calls probe on Claude Code 2.1.309 (Opus 5.5 session, git 2.39.5): one message, a shell call writing a token after a 20 s delay, then an Explore subagent on Haiku asked for the file | **ordered.** The shell finished writing at 10:59:32Z, the subagent read the token at 10:59:35Z, after the write and not 20 s before it. The subagent tool returns at once and runs in the background, so the launch went out after the shell call had returned |
| `--land` through the copied helper on a real repository | 34 tests in `landing-sync.test.ts`: the build phase's own commit command over a zone never created, the roadmap's four cases (appended once, another таск's or run's `HEAD` refused, a dirty zone refused, an identical retry idempotent), every refusal beside its legal inputs, the order proof and a 200 KB subject |
| the capability's two homes | `npm run hosts` OK. A removal test drops each of the two markers, the preflight probe and the build phase's degradation, and expects exactly one finding for it |
| the phase text | `npm run bundle` OK, with `LANDING_ANCHORS` holding 11 literals, each with a removal test |
| orchestrator calls per landed таск, before and after, through `npm run metrics:cost` | measured on 2026-12-23, and **not comparable**: 62.6 in D, which ran mostly before the change; 40.5 in A and 149.4 in B, after it. A and B differ from each other more than either does from D, so no saving is claimed. All orchestrator calls together were 8.5% of A's units and 18.1% of B's, which bounds what landing messages can cost |
| a host other than Claude Code answering the probe | pending: no прогон has run on Codex, Gemini CLI or dsh |

```sh
node --test scripts/validate/landing-sync.test.ts
npm run hosts
npm run bundle
```

## Git Write Probe — 2026-12-06

Preflight's version-control probe was `git status`, a read. Step 4a now runs
the block under `<!-- maestro:vcs:write-probe -->` in `phases/0-preflight.md`:
`git add --dry-run --force -- .maestro/<dir>/manifest.md`. Each fixture below
is a fresh repository with one commit and a zero-byte
`.maestro/2026-12-06-probe--wip/manifest.md`, as preflight step 3 leaves it.
The command was taken from the shipped phase file, not retyped.

| Fixture | Host | Exit | What git answered |
|---|---|---|---|
| writable | this host: macOS 27.2.1 arm64, git 2.39.5 (Apple Git-154) | 0 | `add '.maestro/2026-12-06-probe--wip/manifest.md'`; `.git/index` kept its hash (`4f9d0efa6006…` before and after) |
| `.git` made read-only (`chmod -R a-w .git`) | this host | 128 | `fatal: Unable to create '…/.git/index.lock': Permission denied` |
| `.git/index.lock` already present | this host | 128 | `fatal: Unable to create '…/.git/index.lock': File exists.`; the lock was still there afterwards |
| `.maestro/` in `.gitignore` | this host | 0 | `add '.maestro/2026-12-06-probe--wip/manifest.md'` (without `--force` the same path fails with «paths are ignored», exit 1, which is not a write refusal) |
| writable repository, the probe run by Codex in its sandbox | Codex CLI 0.163.0, `codex exec -s workspace-write` (sandbox `workspace-write [workdir, /tmp, $TMPDIR]`, approval `never`), session `01a24b14-3fd2-7a41-9a5d-af8cc845b7af` | 128 | `fatal: Unable to create '…/.git/index.lock': Operation not permitted` |
| the same repository, `git status --short` run by Codex in the same sandbox | Codex CLI 0.163.0, session `01a24b14-8f0d-70f3-a7d6-4d3cccea862b` | 0 | nothing: the old read probe passed a repository the run could not commit to |

The two Codex rows are the case the roadmap item names. Under its default
`workspace-write` sandbox the old probe passed and the new one stops the прогон
before the briefing, quoting git. These are manual records of one probe
command each, not a прогон. No прогон has yet reached step 4a on Codex.

`git update-index --refresh` was tried as the probe and rejected. On a
read-only `.git` it exited 0 in one run and failed in another, depending on
whether the index needed rewriting, so it does not answer whether git can
write.

The repeatable form is `vcs-write-probe.test.ts`. It runs the phase's block
against a clean tree, a dirty tree with a staged change, an ignored
`.maestro/` and a linked worktree, each passing with the index bytes, status,
stash and `HEAD` unchanged. It also runs it against a read-only `.git` and a
held lock, each failing with git's words about `index.lock`. `VCS_ANCHORS`
holds the probe line, its marker, the never-widen sentence and the
refused-commit sentences in build, repair and memory.

```sh
node --test scripts/validate/vcs-write-probe.test.ts scripts/validate/guard-git.test.ts
npm run bundle
npm run hosts
```

## Worktree Base — 2026-12-23

Build step 3 named no commit for a parallel таск's worktree. These probes ask
where a worktree starts on Claude Code, and where a субагент may write without a
permission question. Each repository is a throwaway one whose last commit was
never pushed, as a прогон leaves it. Host: macOS 27.2.1 arm64, git 2.39.5 (Apple
Git-154), Claude Code 2.1.357 run as `claude -p --model haiku --permission-mode
acceptEdits --setting-sources project`, one session per row.

| Repository | Worktree made by | Local `HEAD` | `origin/main` | The worktree's `HEAD` |
|---|---|---|---|---|
| bare remote, one unpushed commit | the host (`isolation: "worktree"`) | `0647427` | `3d5c0a5` | `3d5c0a5`: **the unpushed commit is missing** |
| no remote, two commits | the host | `ce32dd0` | none | `ce32dd0` |
| bare remote, one unpushed commit | `git worktree add … HEAD` | `c47479b` | `35622a8` | `c47479b` |
| `git init` and a first commit made inside the session | the host | `a34a172` | none | not raised: `Cannot create agent worktree: not in a git repository` |
| the same session | `git worktree add … HEAD` | `a34a172` | none | `a34a172` |

| Where the worktree is | A субагент's Write there |
|---|---|
| `.claude/worktrees/` inside the project | allowed, no question, also in the session that ran `git init` itself |
| a sibling of the project | refused: `Permission to use Write has been denied` |

So the defect is real in a project with a remote, and the coordinator now makes
every tree with `git worktree add` from the local `HEAD`, under
`.claude/worktrees/`. Without a line in `.git/info/exclude` that directory shows
as untracked in `git status`, so the block adds one.

Limits of this record. It is one session per row, on one model, and no прогон has
run a parallel wave under the new step. In `acceptEdits` a субагент's
`git -C <workspace> rev-parse HEAD` was refused like every other Bash call that
no rule allows; an executor needs Bash for its checks and for the `commit:` line
of its return, so the comparison asks for no permission a build did not already
need. The mid-session row was one tree and one write; *A Wave After `git init`*
below repeats it with whole waves.

The repeatable half is `worktree-base.test.ts`. It runs the phase's raise and
drop blocks against a remote with unpushed commits, a remote with none and no
remote, a project below its repository's root, and a tree an interrupted wave
left. `WORKTREE_ANCHORS` holds the wording.

```sh
node --test scripts/validate/worktree-base.test.ts
npm run bundle
```

## A Wave After `git init` — 2026-12-23

On Claude Code a прогон that ran `git init` used to stop and ask for a new
session, because the host could not raise worktrees until then. The прогон now
raises its own. These probes ask whether a whole build works in the session that
ran `git init`: two таски at once, their landings, and a second wave on top.
Same host, versions and flags as *Worktree Base*, plus `--allowedTools
'Bash(git *)' 'Bash(node *)'`. Each session began in a new folder outside any
repository. The control's repository and first commit were made before its session.

| Session | `git init` | Wave 1 trees = local `HEAD` | Wave 1 together | Landed | Wave 2 tree = wave 1's last commit | Refused calls |
|---|---|---|---|---|---|---|
| 1 | inside | `d94425e`, both | 15.1 s | `4296688`, `2eb36c2` | `2eb36c2` | none |
| 2 | inside | `65e856b`, both | 14.3 s | `eb6ee8a`, `ab045ef` | `ab045ef` | none |
| 3 | inside | `65e856b`, both | 15.6 s | `5265bbb`, `5d33824` | `5d33824` | none |
| control | before | `383274d`, both | 14.4 s | `7bb77ae`, `9e279a8` | `9e279a8` | none |

Sessions 2 and 3 share a first commit hash: same files, same message, same second.

The session typed `git init` itself. The rest of the init block, and the raise
and drop blocks, were run by a small script that reads them from the phase files,
so the model could not reword them. Wave 1 was two субагенты launched in one
message. Each wrote its file in its own tree and ran a test there. The figures
come from git and from the host's transcripts, never from what the model said.
Every landed commit, wave 2's included, was then put at `HEAD` of a clone and
given to the shipped `--land` check: 12 of 12 accepted, and all 12 refused when
the таск named another requirement.

**So the session that ran `git init` builds in parallel like any other.** The
host itself still does not notice the new repository: its transcript gives the
branch as `HEAD` in the three sessions and as `main` in the control. That
affects only what the host makes itself, such as `isolation: "worktree"`, which
the build phase does not use.

Limits of this record. It is one host version and one model, in `claude -p` and
not an interactive session. It is not a full прогон: no run state was published,
so `--land` was asked about the commits afterwards and not during the wave. The
host's own checkpoints and `/rewind` were not looked at.

The repeatable half is in `worktree-base.test.ts`, which runs the init, raise
and drop blocks as one sequence.

## See Also

- [Installation and development checks](install.md)
- [Behavior specification](spec/README.md)
- [Dashboard behavior](dashboard.md)
