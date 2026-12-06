// The one type shared between the orchestrator and the dashboard.
//
// Authoritative definition: docs/spec/state-contract.md. This file is the
// executable half of it, and scripts/validate/state-matches-spec.ts fails the
// build when the two disagree — the contract is changed here first, then on
// both sides.

/**
 * Raised only by a removal, a rename, or a changed value set. Adding an
 * optional field raises nothing, because a reader ignores what it does not know.
 *
 * Version 2 changed three value sets at once: a таск can now be `failed`, a
 * stage can be `skipped`, and a требование can be delivered as a `placeholder`.
 * The optional fields that arrived with them — waves, counters, debt — would
 * have raised nothing on their own, and neither did `explain`, `language` or
 * `heldBy`, each of which arrived later on the same terms.
 *
 * Version 3 renamed one field: `tasks[].commit` became `tasks[].commits`. A
 * repaired таск lands twice, and a field holding one commit records the last
 * and loses the first — which is the one its original review was written
 * against. The dashboard has no handling to add because it never read the field
 * under either name, but it does carry its own copy of this number, and
 * `scripts/validate/state-matches-spec.ts` holds the two together.
 * Version 10 requires `result` at closure: one line in the прогон's language
 * saying what now exists, absent while the run is active and refused below 10.
 * Requiring a field raises the number, as `dir` did at 7 and `models` at 8;
 * a contract-9 run keeps closing without it. It keeps verification 3.
 * Version 9 widens `awaiting.kind` to the six stops on a question and adds
 * `awaiting.note` and `waits`, the closed waits `sync.mts` keeps. A wider value
 * set raises the number; it keeps verification 3.
 * Version 8 requires `models` and `tasks[].model`. It keeps verification 3.
 * Version 7 requires `dir`, the run directory named by its start date with a
 * `--wip` suffix exactly while the run is active. It keeps verification 3.
 * Version 6 requires verification 3: readiness, defects closing apart from
 * their task, strategy reviews and an authorized limit raise. It changes the
 * repair outcome and decision value sets and defines a finished blocker.
 * Version 5 requires source audit, frozen scope and completion safeguards.
 * Version 4 changes completion semantics: lifecycle, outcome and a versioned
 * verification index are required for a new state. Earlier states remain
 * readable without inferred verification; validateState enforces the version
 * boundary rather than narrowing this reader-facing interface.
 */
export const CONTRACT_VERSION = 10;

/** The stage ids from docs/spec/phases.md, in run order. */
export type StageId =
  | 'preflight'
  | 'manifest'
  | 'briefing'
  | 'spec'
  | 'plan'
  | 'build'
  | 'review'
  | 'acceptance';

export const STAGE_IDS: readonly StageId[] = [
  'preflight', 'manifest', 'briefing', 'spec',
  'plan', 'build', 'review', 'acceptance',
];

export type Mode = 'full' | 'semi' | 'interview' | 'manual';
export const MODES: readonly Mode[] = ['full', 'semi', 'interview', 'manual'];

export type Depth = 'strict' | 'normal' | 'deep';
export const DEPTHS: readonly Depth[] = ['strict', 'normal', 'deep'];

/**
 * How the прогон words what it shows the user — not how much it asks.
 *
 * It is the one dial in this file that produces no part of the build, which is
 * why it appears in no `DialChange`: there is nothing for the отчёт to attribute
 * to it. It is here at all because the dashboard renders its explanations in the
 * chosen register and `state.js` is the only thing the dashboard reads.
 */
export type Register = 'plain' | 'normal';
export const REGISTERS: readonly Register[] = ['plain', 'normal'];

/**
 * Which language the прогон speaks in — the second dial here that produces no
 * part of the build, and here for the register's reason exactly: the dashboard
 * paints its labels and its thirteen explanations in one of two languages, and
 * `state.js` is the only thing the dashboard reads.
 *
 * It appears in no `DialChange` for the same reason `Register` does not.
 */
export type Language = 'ru' | 'en';
export const LANGUAGES: readonly Language[] = ['ru', 'en'];

/**
 * Which session is driving this прогон — a claim, not a lock.
 *
 * `token` is short and random and the session mints it when it opens a прогон
 * that carries none. It is minted rather than discovered because no session
 * identity survives across Claude Code, Codex, Gemini CLI and dsh, and a pid or a
 * hostname would name the machine: two sessions on one laptop would look like
 * one holder, and one session outliving a restart would look like two.
 *
 * `since` is when that token was written, `Date.parse`-able like every other
 * stamp in this file.
 *
 * The field **detects** a second orchestrator; it does not prevent one. Nothing
 * here can expire a lease, and a session dies without releasing anything, so a
 * claim that refused would strand the next session in front of a прогон it
 * cannot touch. What it buys is that the second session finds out — and says so
 * to the user rather than deciding, because it cannot tell a live holder from a
 * dead one.
 */
export interface Holder {
  token: string;
  since: string;
}

/**
 * The прогон ended its turn on a question at `since`. `kind` names which stop
 * it is: one per stop on a question in `SKILL.md` › Asking A Question, with
 * `answer` for the dials, манифест and claim questions. Below contract 9 only
 * `answer` exists, so the wider set is refused there.
 */
export const AWAITING_KINDS = [
  'answer', 'briefing-round', 'spec-gate', 'plan-gate', 'one-way-action', 'repair-limit',
] as const;
export type AwaitingKind = typeof AWAITING_KINDS[number];

export interface Awaiting {
  kind: AwaitingKind;
  since: string;
  /**
   * From contract 9: one line, at most 160 characters, saying what is awaited
   * — never a value the user is asked to type, because the page and the
   * snapshots publish it.
   */
  note?: string;
}

/** The longest `awaiting.note` a state may carry. */
export const AWAITING_NOTE_MAX = 160;

/** One non-empty line of at most {@link AWAITING_NOTE_MAX} characters. */
export function isAwaitingNote(raw: unknown): raw is string {
  return typeof raw === 'string' && raw.trim() !== '' && !/[\r\n]/.test(raw) && raw.length <= AWAITING_NOTE_MAX;
}

/**
 * The longest `result` a closed state may carry.
 *
 * The sentence should name what was built and say "verified" only when the
 * outcome is `completed`. No check can read a sentence's claim, so that half
 * of the rule is prose only (`phases/7-acceptance.md` step 5); the shape below
 * is all `validateState` holds.
 */
export const RESULT_MAX = 200;

/** One non-empty line of at most {@link RESULT_MAX} characters. */
export function isResultLine(raw: unknown): raw is string {
  return typeof raw === 'string' && raw.trim() !== '' && !/[\r\n]/.test(raw) && raw.length <= RESULT_MAX;
}

/**
 * A wait that has ended: the прогон asked at `since` and its next write after
 * the reply came at `until`. The page subtracts it whole from every clock.
 */
export interface Wait {
  since: string;
  until: string;
}

export type StageStatus = 'pending' | 'active' | 'done' | 'failed' | 'skipped';
export const STAGE_STATUSES: readonly StageStatus[] =
  ['pending', 'active', 'done', 'failed', 'skipped'];

export type TaskStatus = 'queued' | 'running' | 'review' | 'repair' | 'done' | 'failed';
export const TASK_STATUSES: readonly TaskStatus[] =
  ['queued', 'running', 'review', 'repair', 'done', 'failed'];

export type RequirementStatus = 'open' | 'in-spec' | 'deferred' | 'dropped' | 'placeholder';
export const REQUIREMENT_STATUSES: readonly RequirementStatus[] =
  ['open', 'in-spec', 'deferred', 'dropped', 'placeholder'];

export type GateStatus = 'pending' | 'passed' | 'failed';
export const GATE_STATUSES: readonly GateStatus[] = ['pending', 'passed', 'failed'];

export type GateId = 'G1' | 'G2' | 'G3' | 'G4';
export const GATE_IDS: readonly GateId[] = ['G1', 'G2', 'G3', 'G4'];

/**
 * The two tiers a субагент runs on. `strong` builds what other таски rest on
 * and judges everything; `standard` builds the ordinary таски. Which model each
 * tier names is the run's `models`, resolved once by the dials phase.
 */
export const MODEL_TIERS = ['strong', 'standard'] as const;
export type ModelTier = typeof MODEL_TIERS[number];

/**
 * The model each tier runs on: a name the host reported, or `session` for
 * "pass no model, inherit the session's". Fixed for the whole прогон.
 */
export interface ModelPair {
  strong: string;
  standard: string;
}

export type Lifecycle = 'active' | 'closed';
export const LIFECYCLES: readonly Lifecycle[] = ['active', 'closed'];

export type ClosureOutcome = 'completed' | 'closed_with_exceptions' | 'stopped_incomplete';
export const CLOSURE_OUTCOMES: readonly ClosureOutcome[] =
  ['completed', 'closed_with_exceptions', 'stopped_incomplete'];

export type VerificationResult = 'passed' | 'failed' | 'incomplete';
export const VERIFICATION_RESULTS: readonly VerificationResult[] =
  ['passed', 'failed', 'incomplete'];

export type CheckResult = 'not_run' | 'passed' | 'failed' | 'unavailable' | 'stale';
export const CHECK_RESULTS: readonly CheckResult[] =
  ['not_run', 'passed', 'failed', 'unavailable', 'stale'];

/** An ISO 8601 date and time that names its zone: `Z` or `±hh:mm`. */
const MOMENT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})$/;

/**
 * Whether a stamp is a moment every reader of the state agrees on.
 *
 * `Date.parse` alone is not the rule: V8 reads "attempt 1" as a day in 2001
 * and a zoneless stamp as the reader's local time, so two machines would order
 * the same records differently. The pattern refuses both, and `Date.parse`
 * still has to accept what the pattern let through, which refuses a thirteenth
 * month or a twenty-fifth hour.
 * This is the one rule; validate, verification and closure all ask it.
 */
export function isMoment(value: unknown): value is string {
  return typeof value === 'string' && MOMENT.test(value) && Number.isFinite(Date.parse(value));
}

export type ReferenceRole = 'authoritative_behavior' | 'visual_reference' | 'contextual_example' | 'other';
export type DiscoveryStatus = 'observed' | 'source_derived' | 'unresolved';
export type FindingStatus = 'open' | 'resolved';
export type CoverageStatus = 'complete' | 'incomplete';

/** The source identity and access limits survive even when access is unavailable. */
export interface VerificationReference {
  id: string;
  statement: string;
  role: ReferenceRole;
  roleDescription?: string;
  location: string;
  accessMethod: string;
  available: boolean;
  limitation?: string;
  revision: string;
  conditions: string[];
  approvedDeviationIds: string[];
}

/** An inspected or deliberately uninspected reference surface. */
export interface ReferenceSurface {
  id: string;
  referenceId: string;
  source: string;
  inspected: boolean;
  equivalenceGroup?: string;
  variantIds: string[];
  limitation?: string;
}

export interface VerificationObligation {
  id: string;
  requirementIds: string[];
  referenceIds: string[];
  surfaceIds: string[];
  expectation: string;
  discovery: DiscoveryStatus;
  sourceEvidenceIds: string[];
  variantIds: string[];
  checkIds: string[];
  implementationTaskIds: string[];
  targetRevision: number;
  supersedes?: string;
}

export interface VerificationCheck {
  id: string;
  obligationIds: string[];
  method: string;
  target: string;
  procedure: string[];
  oracle: string;
  oracleEvidenceIds: string[];
  variantIds: string[];
  executionTaskId?: string;
  integrationDependencies: string[];
  required: boolean;
  /** Fingerprint for this check's declared relevant inputs now. */
  currentFingerprint: EvidenceFingerprint;
  /** A changed oracle/mask creates a new check with an authorized basis. */
  supersedes?: string;
  basisDecisionId?: string;
  oracleChangeBasis?: string;
  ignoreMask?: string[];
}

/** Only declared relevant inputs are fingerprinted; no credential values. */
export interface EvidenceFingerprint {
  reference: string;
  build: string;
  data: string;
  runtime: string;
  acceptanceInput: string;
  relevantPaths: string[];
  /** Relative project paths and hashes for declared relevant files. */
  inputHashes: Record<string, string>;
}

export interface VerificationEvidence {
  id: string;
  path: string;
  sha256: string;
  mediaType: string;
  capturedAt: string;
  origin: 'reference' | 'execution';
  basis?: string;
}

export interface CheckAssertion {
  name: string;
  result: 'passed' | 'failed';
  evidenceIds: string[];
}

export interface CheckExecution {
  id: string;
  checkId: string;
  result: CheckResult;
  fingerprint: EvidenceFingerprint;
  invocation: string;
  tool: string;
  host: string;
  executor: string;
  executedAt: string;
  viewport?: string;
  locale?: string;
  authVariant?: string;
  assertions: CheckAssertion[];
  evidenceIds: string[];
  limitation?: string;
  supersedes?: string;
}

export interface VerificationFinding {
  id: string;
  requirementIds: string[];
  obligationIds: string[];
  checkIds: string[];
  evidenceIds: string[];
  origin: 'coordinator' | 'executor' | 'reviewer' | 'independent' | 'user' | 'validator';
  description: string;
  status: FindingStatus;
  resolutionExecutionId?: string;
  supersedes?: string;
}

export interface VerificationDecision {
  id: string;
  kind: 'scope_amendment' | 'accepted_exception';
  authorizedBy: string;
  authorizedAt: string;
  authorization: string;
  /** The exact choices shown to the user when the decision was made. */
  presentedFindingIds: string[];
  presentedObligationIds: string[];
  selectedFindingIds: string[];
  selectedObligationIds: string[];
  previousTargetRevision?: number;
  targetRevision?: number;
  basis?: string;
}

export interface CoverageReview {
  id: string;
  requirementId: string;
  targetRevision: number;
  status: CoverageStatus;
  inspectedSurfaceIds: string[];
  uninspectedSurfaceIds: string[];
  reviewer: string;
  reviewedAt: string;
  inputDigest: string;
  limitation?: string;
}

export interface AcceptanceRound {
  id: string;
  targetRevision: number;
  inputDigest: string;
  referenceIds: string[];
  executionIds: string[];
  findingIds: string[];
  coverageReviewIds: string[];
  requirementResults: Record<string, VerificationResult>;
  g4: GateStatus;
  performedAt: string;
  supersedes?: string;
}

export interface PromisedWork {
  id: string;
  description: string;
  status: 'open' | 'done' | 'cancelled';
  acceptanceRoundId?: string;
  authorizationDecisionId?: string;
}

export interface RepairAttempt {
  id: string;
  findingId: string;
  taskId: string;
  at: string;
  outcome: 'repaired' | 'still_failing' | 'unavailable';
}

export interface RepairLimits {
  perFinding: number;
  total: number;
}

/** The single authoritative verification index, embedded in the state snapshot. */
export interface VerificationRecordV1 {
  version: 1;
  targetRevision: number;
  acceptanceInputDigest: string;
  references: VerificationReference[];
  surfaces: ReferenceSurface[];
  obligations: VerificationObligation[];
  checks: VerificationCheck[];
  executions: CheckExecution[];
  evidence: VerificationEvidence[];
  findings: VerificationFinding[];
  decisions: VerificationDecision[];
  coverageReviews: CoverageReview[];
  acceptanceRounds: AcceptanceRound[];
  promisedWork: PromisedWork[];
  repairLimits: RepairLimits;
  repairAttempts: RepairAttempt[];
}

/** Completion safeguards use exact original-language anchors, never translations. */
export interface SourceSnapshot {
  id: string;
  origin: 'initial' | 'addition';
  text: string;
  sha256: string;
  capturedAt: string;
  targetRevision: number;
}

export interface SourceClause {
  id: string;
  sourceId: string;
  start: number;
  end: number;
  quote: string;
  classification: 'requirement' | 'context';
  requirementIds: string[];
  exclusionReason?: string;
}

export interface ManifestAudit {
  id: string;
  sourceIds: string[];
  sourceDigests: Record<string, string>;
  manifestDigest: string;
  targetRevision: number;
  clauseIds: string[];
  findings: string[];
  result: 'passed' | 'failed' | 'incomplete';
  dispatchId?: string;
  readerId?: string;
  returnId?: string;
  auditedAt: string;
  limitation?: string;
}

export interface ScopeBaseline {
  id: string;
  sourceIds: string[];
  manifestDigest: string;
  auditId: string;
  agreementId: string;
  agreedAt: string;
  requirementIds: string[];
  expectations: Array<{ requirementId: string; clauseIds: string[]; text: string; checkIds: string[] }>;
}

export interface ScopeMapping {
  id: string;
  decisionId?: string;
  originalRequirementId: string;
  currentRequirementIds: string[];
  relation: 'unchanged' | 'changed' | 'split' | 'withdrawn';
  originalCheckIds: string[];
  targetRevision: number;
}

export interface VerificationJourney {
  id: string;
  requirementIds: string[];
  obligationIds: string[];
  checkIds: string[];
  fixture: string;
  variantIds: string[];
  steps: Array<{ action: string; assertion: string }>;
  integrationDependencies: string[];
  executionTaskId: string;
  targetRevision: number;
  reset: string;
  cleanup: string;
}

export interface ControlRun {
  id: string;
  phase: 'clean' | 'mutated' | 'restored';
  result: 'passed' | 'failed';
  oracleDigest: string;
  assertions: CheckAssertion[];
  evidenceIds: string[];
  executedAt: string;
  executor: string;
  invocation: string;
  fingerprint: EvidenceFingerprint;
}

export interface NegativeControl {
  id: string;
  checkId: string;
  targetRevision: number;
  selectionBasis: 'user_condition' | 'acceptance_critical' | 'severe_defect';
  applicability: string;
  defect: string;
  expectedAssertion: string;
  isolationFingerprint: string;
  mainFingerprint: EvidenceFingerprint;
  oracleDigest: string;
  result: 'not_run' | 'passed' | 'failed' | 'unavailable';
  runs: ControlRun[];
  findingId?: string;
  limitation?: string;
  supersedes?: string;
}

export interface RepairAttemptV2 extends RepairAttempt {
  rootFindingId: string;
  predecessorId?: string;
  hypothesis: string;
  diagnosis: string;
  evidenceIds: string[];
  strategy: 'minimal_reproduction' | 'interface_verification' | 'dependency_correction'
    | 'implementation_change' | 'independent_executor';
  action: string;
  followUpCheckIds: string[];
  diagnosisDispatchId?: string;
  diagnosisReturnId?: string;
  novelty?: 'accepted' | 'rejected' | 'unavailable';
}

/** Version dispatch preserves historical verification-1 outcomes verbatim. */
export interface VerificationRecordV2 extends Omit<VerificationRecordV1, 'version' | 'repairAttempts'> {
  version: 2;
  manifestDigest: string;
  sourceSnapshots: SourceSnapshot[];
  sourceClauses: SourceClause[];
  manifestAudits: ManifestAudit[];
  scopeBaseline?: ScopeBaseline;
  scopeMappings: ScopeMapping[];
  journeys: VerificationJourney[];
  negativeControls: NegativeControl[];
  repairAttempts: RepairAttemptV2[];
}

export type ReadinessProbeKind = 'source_identity' | 'secrets_excluded' | 'autoload' | 'bootstrap'
  | 'storage_and_cwd' | 'database' | 'listener' | 'browser' | 'write_boundary';
export const READINESS_PROBE_KINDS: readonly ReadinessProbeKind[] = ['source_identity', 'secrets_excluded', 'autoload', 'bootstrap', 'storage_and_cwd', 'database', 'listener', 'browser', 'write_boundary'];

export type ReadinessProbeResult = 'passed' | 'setup_failed' | 'unavailable' | 'not_applicable';
export const READINESS_PROBE_RESULTS: readonly ReadinessProbeResult[] = ['passed', 'setup_failed', 'unavailable', 'not_applicable'];

export type FailureCause = 'product' | 'test' | 'setup' | 'unavailable_capability';
export const FAILURE_CAUSES: readonly FailureCause[] = ['product', 'test', 'setup', 'unavailable_capability'];

export type DefectCause = 'product' | 'test' | 'contract' | 'evidence' | 'environment';
export const DEFECT_CAUSES: readonly DefectCause[] = ['product', 'test', 'contract', 'evidence', 'environment'];

export type DefectStatus = 'open' | 'verified' | 'superseded';
export const DEFECT_STATUSES: readonly DefectStatus[] = ['open', 'verified', 'superseded'];

export type RepairOutcomeV3 = 'defect_verified' | 'still_failing' | 'unavailable' | 'prerequisite_blocked';
export const REPAIR_OUTCOMES: readonly RepairOutcomeV3[] = ['defect_verified', 'still_failing', 'unavailable', 'prerequisite_blocked'];

export type RepeatKind = 'first' | 'same_action_failed' | 'different_action_same_cause'
  | 'new_cause_same_surface' | 'prerequisite_blocked' | 'coordination_correction';
export const REPEAT_KINDS: readonly RepeatKind[] = ['first', 'same_action_failed', 'different_action_same_cause', 'new_cause_same_surface', 'prerequisite_blocked', 'coordination_correction'];
/** The two repeat kinds that say the method, not the executor, is what failed. */
export const SAME_CAUSE_REPEAT_KINDS: readonly RepeatKind[] = ['same_action_failed', 'different_action_same_cause'];

export type ExpectedProgress = 'defect_verified' | 'scenario_verified' | 'task_closure';
export const EXPECTED_PROGRESS: readonly ExpectedProgress[] = ['defect_verified', 'scenario_verified', 'task_closure'];

export type StrategyTrigger = 'batch_without_closure' | 'same_cause_survived' | 'budget_exhausted' | 'limit_request';
export const STRATEGY_TRIGGERS: readonly StrategyTrigger[] = ['batch_without_closure', 'same_cause_survived', 'budget_exhausted', 'limit_request'];

export type StrategyDecision = 'change_strategy' | 'stop_incomplete' | 'request_limit';
export const STRATEGY_DECISIONS: readonly StrategyDecision[] = ['change_strategy', 'stop_incomplete', 'request_limit'];

/** One probe of the verification target, made by trying the capability. */
export interface ReadinessProbe {
  kind: ReadinessProbeKind;
  result: ReadinessProbeResult;
  evidenceIds: string[];
  limitation?: string;
}

/**
 * Whether the candidate can be evaluated at all, recorded before a broad run.
 * A setup failure here is the coordinator's to correct; it never spends a
 * repair attempt, and thousands of identical errors behind it are not a
 * product inventory.
 */
export interface ReadinessRecord {
  id: string;
  targetFingerprint: EvidenceFingerprint;
  executedAt: string;
  probes: ReadinessProbe[];
  supersedes?: string;
}

export interface VerificationCheckV3 extends VerificationCheck {
  /** Probes this check's result depends on, besides `source_identity`. */
  readinessProbes?: ReadinessProbeKind[];
}

export interface CheckExecutionV3 extends CheckExecution {
  readinessId?: string;
  failureCause?: FailureCause;
  intermittent?: IntermittentSample;
}

/** Optional bounded evidence protocol, activated only by observed intermittency. */
export interface IntermittentScenario {
  role: 'original' | 'minimized';
  checkId: string;
  sampleCount: number;
  invocation: string;
  conditionsEvidenceId: string;
}

export interface IntermittentRepair {
  id: string;
  rootFindingId: string;
  declaredAt: string;
  observedExecutionIds: string[];
  maxRuns: number;
  maxDurationMs: number;
  scenarios: IntermittentScenario[];
  supersedes?: string;
}

export interface IntermittentSample {
  planId: string;
  scenario: IntermittentScenario['role'];
  phase: 'baseline' | 'candidate';
  sample: number;
  elapsedMs: number;
}

export interface VerificationDecisionV3 extends Omit<VerificationDecision, 'kind'> {
  kind: VerificationDecision['kind'] | 'limit_increase';
  strategyReviewId?: string;
  previousLimits?: RepairLimits;
  limits?: RepairLimits;
  forecast?: string;
  /**
   * A `limit_increase` scoped to one таск: the failed таск the user agreed to
   * let fly again. Its presence makes the decision a task raise, which carries
   * none of the total-budget fields above. A scope on the existing kind rather
   * than a new kind, because a new kind widens a value set and would move
   * `CONTRACT_VERSION`; the meaning is the same one, a budget raised only on
   * the user's words and never reset.
   */
  taskId?: string;
  /** How many more restarts the user granted that таск: a whole number, 1 or more. */
  attempts?: number;
  /**
   * A `limit_increase` scoped to G4: how many more acceptance rounds the user
   * granted the target revision named in `targetRevision`, a whole number, 1
   * or more. Its presence makes the decision a round grant, which carries
   * neither the task fields nor the total-budget ones. A scope on the existing
   * kind for the same reason as `taskId`: a new kind would move
   * `CONTRACT_VERSION`, and the meaning is the same budget raised on the
   * user's words.
   */
  rounds?: number;
}

/**
 * Restarts a таск may spend before it is `failed` and the run asks the user
 * (`phases/8-repair.md`). A task-scoped `limit_increase` raises one таск's
 * ceiling by its `attempts`; nothing lowers it and nothing zeroes the counter.
 * The dashboard holds a copy, compared with this one by `npm run dashboard`.
 */
export const TASK_RETRY_CEILING = 2;

/**
 * Acceptance rounds one target revision may spend (`phases/7-acceptance.md`):
 * the first blind reading, and one after the repair of what it found. What the
 * last round within budget finds goes to the отчёт and a question, never to
 * repair. A round-scoped `limit_increase` raises it; a scope amendment starts
 * a new revision with a budget of its own. A count of rounds rather than of
 * findings, because each round is a whole blind pass over a running build —
 * the most expensive reading in a run — and a second round that found
 * something new used to open a cycle of its own.
 */
export const ACCEPTANCE_ROUND_BUDGET = 2;

/** The causal unit a bounded repair can close; the parent task closes only through review. */
export interface Defect {
  id: string;
  parentTaskId: string;
  rootFindingId: string;
  findingIds: string[];
  causeClass: DefectCause;
  counterexample: string;
  repairCriteriaCheckIds: string[];
  residualParentCriteria: string[];
  status: DefectStatus;
  verifiedExecutionIds: string[];
  supersedes?: string;
}

export interface RepairAttemptV3 extends Omit<RepairAttemptV2, 'outcome'> {
  outcome: RepairOutcomeV3;
  defectId: string;
  repeatKind: RepeatKind;
  expectedProgress: ExpectedProgress;
  readyUpstreamTaskIds: string[];
  blockingPrerequisites: string[];
  unlocksTaskIds: string[];
  commit?: string;
}

/** The seven questions a repeated incomplete batch must answer before another attempt. */
export interface StrategyAnswers {
  contractConsistent: string;
  dependenciesReady: string;
  environmentEvaluable: string;
  detectorDistinguishes: string;
  rootCauseTargeted: string;
  taskClosable: string;
  nextChange: string;
}

export interface StrategyReview {
  id: string;
  at: string;
  trigger: StrategyTrigger;
  attemptIds: string[];
  closedTaskIds: string[];
  answers: StrategyAnswers;
  decision: StrategyDecision;
  nextApproach: string;
  dispatchId: string;
  returnId: string;
}

/**
 * Contract 6. Records carried verbatim from verification 2 on resume are named
 * in the two inherited lists, so the rules that demand a new field skip exactly
 * them and history stays readable without invented readiness or defects.
 */
export interface VerificationRecordV3 extends Omit<VerificationRecordV2, 'version' | 'checks' | 'executions' | 'decisions' | 'repairAttempts'> {
  version: 3;
  checks: VerificationCheckV3[];
  executions: CheckExecutionV3[];
  decisions: VerificationDecisionV3[];
  readiness: ReadinessRecord[];
  defects: Defect[];
  strategyReviews: StrategyReview[];
  repairAttempts: Array<RepairAttemptV2 | RepairAttemptV3>;
  inheritedExecutionIds: string[];
  inheritedAttemptIds: string[];
  intermittentRepairs?: IntermittentRepair[];
  repairDispatches?: RepairDispatch[];
  replayTools?: ReplayTool[];
  repairAccounting?: RepairAccounting;
}

/** A prospective attempt reserves capacity; only a returned result becomes an RA. */
export interface RepairDispatch {
  id: string;
  at: string;
  base: string;
  status: 'reserved' | 'dispatched' | 'returned' | 'cancelled';
  proposal: Omit<RepairAttemptV3, 'at' | 'outcome' | 'commit'>;
  settledAt?: string;
  cancellationReason?: string;
  executionIds?: string[];
}

/** Activation records an explicit inventory, never an inferred counter equality. */
export interface RepairAccounting {
  status: 'complete' | 'incomplete';
  reviewedAt: string;
  evidenceIds: string[];
  note: string;
}

/** Verification 2 and 3 both carry the source and completion safeguards. */
export type SafeguardedRecord = VerificationRecordV2 | VerificationRecordV3;

export type VerificationRecord = VerificationRecordV1 | VerificationRecordV2 | VerificationRecordV3;

/**
 * Which dial moved, and at which phase boundary it took effect. `polish` stays
 * in the type because a contract-7 state may record it; it is refused from 8.
 */
export interface DialChange {
  dial: 'mode' | 'depth' | 'polish';
  from: string;
  to: string;
  atPhase: StageId;
}

/** One suite run, counted rather than described. */
export interface TestResult {
  passed: number;
  failed: number;
}

export interface StageEntry {
  id: StageId;
  status: StageStatus;
  startedAt?: string;
  finishedAt?: string;
  /**
   * One short human phrase, not a log line — «6 вопросов», «5 тасков в 3 волны».
   * A `skipped` stage is never written without one: a stage left unexplained
   * reads as a прогон that stalled there.
   */
  note?: string;
}

export interface TaskEntry {
  /** `NN`, zero-padded, assigned by the plan phase. */
  id: string;
  title: string;
  /** Traceability back to the манифест. Never empty — that is half of G3. */
  requirementIds: string[];
  status: TaskStatus;
  blockedBy: string[];
  /**
   * The dependency layer this таск sits in: `1 + max(wave of its blockers)`,
   * then split so that no two таски in one wave write the same files.
   *
   * Assigned once, by the plan phase, and never renumbered. It describes the
   * plan, not the frontier: when a таск finishes and the next becomes
   * launchable, that is the build moving through the plan. Renumbering as the
   * run progresses makes rows jump between groups on the dashboard, and a user
   * with no way to know the numbers were rewritten reads it as a lost plan.
   */
  wave?: number;
  /** The part of the boundary map this таск owns — why its wave-mates cannot collide with it. */
  zone?: string[];
  /** Restarts from scratch. */
  retries?: number;
  /** Trips through the repair phase. */
  repairs?: number;
  /**
   * Times the таск outgrew a context and was relayed to a fresh one.
   * **Not a defect count**: nothing was found wrong, the таск was long.
   */
  handoffs?: number;
  /**
   * Which tier builds this таск, written once by the plan phase and never
   * changed: a producer of a seam and the skeleton are `strong`. Required from
   * contract 8; optional in the type because an older state has none and runs
   * every таск on the session's model.
   */
  model?: ModelTier;
  /**
   * The changed lines, tests included, the plan expected this таск to carry:
   * its share of the volume estimate step 2 of the plan phase opens with,
   * written once at the cut. Absent means not estimated — a run that began
   * before the field, or a таск added without one. Read by `metrics:cost`
   * beside the lines git says the таск changed, and by no screen.
   *
   * Optional at every version: it widens no value set and the dashboard does
   * not render it, so `CONTRACT_VERSION` did not move for it.
   */
  estimatedLines?: number;
  /** What the таск delivered, as paths. */
  files?: string[];
  startedAt?: string;
  finishedAt?: string;
  tests?: TestResult;
  /**
   * The commits this таск landed in, in the order they landed.
   *
   * A list rather than one commit because a repaired таск lands twice, and the
   * first is what its original review was written against. `commits[0]^..` to
   * the last, over this таск's own files, is therefore the whole of what it did
   * and nothing another таск did — which is what makes reviewing it possible
   * once later waves are in the tree.
   */
  commits?: string[];
  /**
   * The commits a resume found `HEAD`'s history no longer holds (`sync.mts
   * --commits-check`), moved here out of `commits`. Moved, so that `commits`
   * stays exactly the union review reads, and a lost sha is never reviewed or
   * reported lost twice; kept, so that the таск's own history is not rewritten
   * either. A sha leaves `commits` only into this list and never leaves it.
   *
   * Optional at every version and unseeded: absent means nothing was lost.
   * Adding it widens no value set, so `CONTRACT_VERSION` did not move for it.
   */
  lostCommits?: string[];
}

export interface RequirementEntry {
  /** `R01`… , assigned by the manifest phase. */
  id: string;
  status: RequirementStatus;
  /** Required for `deferred`, `dropped`, and for `open` at G1. */
  reason?: string;
  /**
   * One English line naming the требование, written by the manifest phase.
   * Optional: a state written before the field existed has none, and from
   * verification 2 the dashboard leads with the user's quoted words instead.
   */
  title?: string;
}

export interface GateEntry {
  id: GateId;
  status: GateStatus;
  findings: string[];
}

/**
 * What the прогон owes the user but has not settled.
 *
 * `emptyEnv` holds variable **names** only. Safety rule S2 forbids a credential
 * ever reaching disk, and a list of environment variables is the obvious place
 * to break it by accident.
 */
export interface Debt {
  placeholders: string[];
  assumptions: string[];
  emptyEnv: string[];
}

/**
 * What a `oneWay` line may record: an inward change the user should know about
 * before building on top. Outward actions are S4's and are asked, not listed.
 * Each line reads `<kind> — <subject> — <taskId> <short commit>`.
 */
export const ONE_WAY_KINDS = ['deleted', 'renamed', 'migration', 'dependency-major'] as const;
export type OneWayKind = typeof ONE_WAY_KINDS[number];

/**
 * What a `signals` line may record: a reader that asked for an input it is
 * denied, a reader that did work its brief forbids, and a таск that wrote outside
 * the files it owns. Each line reads `SIG-<n> <kind> — <subject> — <who>`, and
 * the subject is a file name or a path, never content — so a secret has no way
 * into the line. Read by the metrics tool, which groups them for whoever
 * maintains Maestro.
 */
export const SIGNAL_KINDS = ['withheld-request', 'brief-exceeded', 'out-of-zone-write'] as const;
export type SignalKind = typeof SIGNAL_KINDS[number];

/**
 * What the user did with an open item an earlier прогон left in
 * `.maestro/PROGRESS.md`: took it into this run, or said it is no longer
 * relevant. Leaving it for later is no entry at all, so the file carries it on.
 */
export const LEFTOVER_DISPOSITIONS = ['taken', 'dismissed'] as const;
export type LeftoverDisposition = typeof LEFTOVER_DISPOSITIONS[number];

/**
 * One carried item the user disposed of, written by briefing from the
 * leftovers question and read by the closing publish (decision D2 of the
 * progress-file plan).
 *
 * `key` is `<origin dir>#<state id>`, the stable name the progress file gives
 * the item, because the file is rewritten whole at every closure and an item
 * with no key could not be told apart from its regenerated copy. `answer` is
 * the user's reply verbatim, after redaction; `at` is when it was given.
 */
export interface LeftoverEntry {
  key: string;
  disposition: LeftoverDisposition;
  answer: string;
  at: string;
}

/**
 * The whole file. Written by the orchestrator at phase boundaries and task
 * transitions only; read by the dashboard and by nothing else.
 *
 * **Everything contract 2 added is optional here, and required by
 * `validateState` when the state says it is contract 2.** This type describes
 * any state a reader may meet, including one written under contract 1 — which
 * `isValidState` deliberately still accepts, because the finished прогон this
 * repository can measure was written before these fields existed. Declaring
 * them required would narrow such a state to a type claiming a `wave` it does
 * not have, and the compiler would then carry that claim everywhere. The
 * version gate in the validator is where the promise is actually kept.
 */
export interface RunState {
  contractVersion: number;
  runId: string;
  slug: string;
  /**
   * The run directory under `.maestro/`, required from contract 7:
   * `<YYYY-MM-DD>-<slug>` plus `--wip` while active. Optional in the type
   * because an older state has none and resolves its directory from `slug`.
   */
  dir?: string;
  /**
   * The model each tier runs on, resolved by the dials phase and seeded by
   * preflight; every dispatching phase reads it. Required from contract 8.
   * Optional in the type because an older state has none, and a recovering
   * session re-reads the dials from here, never from the phase rules.
   */
  models?: ModelPair;
  /** ISO 8601, written once. */
  startedAt: string;
  /** ISO 8601, restamped at every write — what lets the page say how old it is. */
  updatedAt?: string;
  mode: Mode;
  depth: Depth;
  /** Contract 7 and below; refused from 8; read by nothing. */
  polish?: boolean;
  /**
   * Optional, and absent is not `normal`. Every state written before the
   * register existed lacks it, and a reader that supplied a value on the
   * writer's behalf would report a choice nobody made.
   */
  explain?: Register;
  /**
   * Optional, and absent is not `ru`. A state written before the language dial
   * existed lacks it, and the page's own rule decides what to paint then — the
   * contract only says the field may be missing.
   */
  language?: Language;
  /**
   * Optional, and absent means unclaimed rather than free: a прогон nobody
   * claimed carries none, and so does every state written before the field
   * existed. See {@link Holder} for why it detects rather than prevents.
   */
  heldBy?: Holder;
  dialChanges: DialChange[];
  stages: StageEntry[];
  currentStage: StageId;
  tasks: TaskEntry[];
  requirements: RequirementEntry[];
  gates: GateEntry[];
  /** Required for contract 4; absent in a read-only historical state. */
  lifecycle?: Lifecycle;
  /** Required only for a closed contract-4 state. */
  outcome?: ClosureOutcome;
  /** Required for a stopped incomplete run. */
  stopReason?: string;
  /**
   * The прогон's own sentence about what now exists, written by acceptance in
   * the прогон's language and read by the dashboard. Required on a closed
   * contract-10 state, absent while active, refused below 10. It claims nothing
   * it cannot back, which is prose only: see {@link RESULT_MAX}.
   */
  result?: string;
  /** Required for contract 4; records and verdicts publish atomically. */
  verification?: VerificationRecord;
  debt?: Debt;
  /** Delivered beyond what was asked, one line apiece, with the требование it served. */
  additions?: string[];
  /**
   * Inward one-way changes, one line apiece, written by the review phase from
   * the per-commit diffs. Absent in a run that began before the scan existed.
   */
  oneWay?: string[];
  /**
   * Recorded signals, one `SIG-<n> <kind> — <subject> — <who>` line apiece,
   * appended by build, review and acceptance. Absent in a run that began
   * before the field existed.
   */
  signals?: string[];
  /**
   * Whether the project held code at preflight, written once by preflight from
   * `--memory-read`'s `existingCode.present`. Absent in a run that began before
   * the field existed. The spec phase reads it only to decide whether to
   * dispatch the existing-code reader; no tool or page reads it.
   */
  existingCode?: boolean;
  /**
   * The user's disposition of items an earlier прогон left open, one entry per
   * item named in the briefing's leftovers question. Optional and unseeded:
   * absent means nothing was offered or nothing was named. Written by briefing
   * alone; the closing publish reads it to drop taken items from
   * `.maestro/PROGRESS.md` and settle dismissed ones. The dashboard ignores it.
   */
  leftovers?: LeftoverEntry[];
  /** The last full suite run. */
  tests?: TestResult;
  /** ISO 8601, set by the acceptance phase. */
  finishedAt?: string;
  /** ISO 8601, set when a phase fails or the run stops; cleared on resume. */
  interruptedAt?: string;
  /**
   * Set in the write that precedes a stop on a question, absent from the next
   * write after the reply. Never on a closed run. What lets the dashboard tell
   * a прогон waiting for its reader from one nobody is driving.
   */
  awaiting?: Awaiting;
  /**
   * From contract 9: the closed waits, oldest first, never overlapping. Kept by
   * `sync.mts --publish`, which appends one whenever `awaiting` ends; the
   * orchestrator carries the list as it read it and never writes it.
   */
  waits?: Wait[];
}

/** Durable replay locator, separate from the immutable original invocation. */
export interface ReplayTool {
  id: string;
  path: string;
  sha256: string;
  checkIds: string[];
  invocation: string;
}
