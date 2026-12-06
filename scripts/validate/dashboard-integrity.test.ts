import assert from 'node:assert/strict';
import test from 'node:test';

import {
  checkDashboard,
  checkDashboardFile,
  customProperties,
  scriptBlock,
  sliceObjectLiteral,
  stripComments,
  type SpecSources,
  type Violation,
} from './dashboard-integrity.ts';
import { RUN_DIR_PATTERN } from '../state/paths.ts';
import { LEVELS, resolveLevel } from '../shared/log.ts';

const VOCABULARY = `# Vocabulary

## Stage Labels

| Stage id | Label | Label (en) |
|---|---|---|
| preflight | Подготовка | Setup |
| build | Разработка | Development |

## Value Labels

| Field | Value | Label | Label (en) |
|---|---|---|---|
| \`stages[].status\` | \`pending\` | Ожидает | Waiting |
| \`tasks[].status\` | \`queued\` | В очереди | Queued |
| \`requirements[].status\` | \`open\` | Открыто | Open |
| \`gates[].status\` | \`pending\` | Ожидает | Waiting |
| \`mode\` | \`semi\` | Полуавтомат | Semi |
| \`depth\` | \`normal\` | Обычная | Normal |
| \`explain\` | \`plain\` | Простые | Plain |
| \`verification.strategyReviews[].decision\` | \`stop_incomplete\` | Остановить | Stop |
| \`verification.repairAttempts[].outcome\` | \`still_failing\` | Всё ещё не проходит | Still failing |
| \`verification.readiness[].probes[].result\` | \`passed\` | Пройдена | Passed |
| \`oneWay[].kind\` | \`deleted\` | Удаления | Deletions |
| \`verification.checks[].result\` | \`stale\` | Устарела | Out of date |
| \`verification.executions[].failureCause\` | \`setup\` | Ошибка настройки | Setup failed |
| \`verification.defects[].causeClass\` | \`test\` | Тест | Test |
| \`verification.defects[].status\` | \`open\` | Открыт | Open |
| \`verification.acceptanceRounds[].requirementResults\` | \`incomplete\` | Не проверено до конца | Not fully checked |

## Screen Labels

| Label | Label (en) | What it names |
|---|---|---|
| Ход разработки | Development progress | The таски as they are being built |

## Run Condition

| Condition | Label | Label (en) | When |
|---|---|---|---|
| \`working\` | Идёт работа | Working | anything else |
| \`waiting\` | Ждёт вас | Waiting for you | a stop on a question |

## Requirement Progress

| Progress | Label | Label (en) | When |
|---|---|---|---|
| \`built\` | Построено | Built | every таск naming it is done |
| \`in-progress\` | В работе | In progress | anything else live |
| \`deferred\` | Отложено | Deferred | the user put it off |

## Feed

| Kind | Label | Label (en) |
|---|---|---|
| \`gate\` | итог проверки | a check's result |
| \`task-started\` | таск взят в работу | a task started |

| Unstamped | Label | Label (en) |
|---|---|---|
| \`accepted\` | таск принят ревью | a task accepted by review |
| \`retry\` | перезапуск таска | a task restarted |

| Gate | Label | Label (en) |
|---|---|---|
| \`G1\` | проверка требований | the requirements check |
| \`G2\` | проверка спецификации | the specification check |

## Plain Words

| Shorthand | Say instead |
|---|---|
| гейт, гейты | проверка |
| медиана | серединное значение |

| Shorthand (en) | Say instead (en) |
|---|---|
| gate, gates | check |
| median | middle value |

## Banned Synonyms

| Banned | Use instead |
|---|---|
| сборк | прогон |
| исполнител | субагент |

| Banned (en) | Use instead (en) |
|---|---|
| build | run |
| session | run |
`;

const PHASES = `# Phases

| Id | Name | Stage | Reads | Produces |
|---|---|---|---|---|
| preflight | Preflight | yes | a | b |
| build | Build | yes | a | b |
| memory | Memory | no | a | b |
`;

const GATES = `# Gates

| Gate | After phase | Pass condition |
|---|---|---|
| G1 | preflight | something |
`;

const DASHBOARD = `# Dashboard

## What It Renders

| Key | Region | Shows | Source |
|---|---|---|---|
| \`progress\` | Прогресс проекта | the whole road | \`stages[]\` |
| \`gates\` | Gates | G1-G4 | \`gates[]\` |

## Осталось Runs To Acceptance

| Stage | Low | High |
|---|---|---|
| \`review\` | 0.09 | 1.11 |
| \`acceptance\` | 0.09 | 0.39 |

## A Narrow Pane

| Width | From there up |
|---|---|
| \`48rem\` | the estimate stands beside the band |
| \`62rem\` | the roomy padding and numbers |
`;

const SPEC: SpecSources = {
  'vocabulary.md': VOCABULARY,
  'phases.md': PHASES,
  'gates.md': GATES,
  'dashboard.md': DASHBOARD,
};

/** What the page exports beside its words: the lists no language owns. */
const LOGIC = {
  RUN_DIR_PATTERN: RUN_DIR_PATTERN.toString(),
  ONE_WAY_ORDER: "['deleted', 'renamed', 'migration', 'dependency-major']",
  TASK_RETRY_CEILING: '2',
  STAGE_ORDER: "['preflight', 'build']",
  GATE_AFTER: "{ G1: 'preflight' }",
  EXPLAIN_ORDER: "['progress', 'gates']",
  CONDITION_ORDER: "['working', 'waiting']",
  REQUIREMENT_PROGRESS_ORDER: "['built', 'in-progress', 'deferred']",
  FEED_KIND_ORDER: "['gate', 'task-started']",
  FEED_UNSTAMPED_ORDER: "['accepted', 'retry']",
  GATE_ORDER: "['G1', 'G2']",
  STAGE_SHARE: '{ review: { low: 0.09, high: 1.11 }, acceptance: { low: 0.09, high: 0.39 } }',
  explain: "function (key) { return key === 'nothing' ? [] : ['what it is', 'what it holds']; }",
  explainStage: "function (id) { return id === 'nothing' ? [] : ['what it does', 'where it is']; }",
  findingsLine: "function (count, register) { return register === 'plain'"
    + " ? 'Проверка оставила ' + count : 'Гейт оставил ' + count; }",
};

/** One language's branch of `L10N`, which is where every word lives. */
const RU = {
  STAGE_LABEL: "{ preflight: 'Подготовка', build: 'Разработка' }",
  STAGE_STATUS: "{ pending: 'Ожидает' }",
  TASK_STATUS: "{ queued: 'В очереди' }",
  REQUIREMENT_STATUS: "{ open: 'Открыто' }",
  GATE_STATUS: "{ pending: 'Ожидает' }",
  MODE: "{ semi: 'Полуавтомат' }",
  DEPTH: "{ normal: 'Обычная' }",
  REGISTER: "{ plain: 'Простые' }",
  STRATEGY_DECISION: "{ stop_incomplete: 'Остановить' }",
  REPAIR_OUTCOME: "{ still_failing: 'Всё ещё не проходит' }",
  READINESS_RESULT: "{ passed: 'Пройдена' }",
  ONE_WAY_KIND: "{ deleted: 'Удаления' }",
  CHECK_RESULT: "{ stale: 'Устарела' }",
  FAILURE_CAUSE: "{ setup: 'Ошибка настройки' }",
  DEFECT_CAUSE: "{ test: 'Тест' }",
  DEFECT_STATUS: "{ open: 'Открыт' }",
  REQUIREMENT_RESULT: "{ incomplete: 'Не проверено до конца' }",
  CONDITION: "{ working: 'Идёт работа', waiting: 'Ждёт вас' }",
  REQUIREMENT_PROGRESS: "{ built: 'Построено', 'in-progress': 'В работе', deferred: 'Отложено' }",
  FEED_KIND: "{ gate: 'итог проверки', 'task-started': 'таск взят в работу' }",
  FEED_UNSTAMPED: "{ accepted: 'таск принят ревью', retry: 'перезапуск таска' }",
  GATE_NAME: "{ G1: 'проверка требований', G2: 'проверка спецификации' }",
  EXPLAIN: "{ progress: function () { return ['что это', 'что показывает']; } }",
  STAGE_EXPLAIN: "{ preflight: function () { return ['подготовка заводит прогон']; },"
    + " build: function () { return ['разработка пишет код']; } }",
  STAGE_EXPLAIN_PLAIN: "{ preflight: function () { return ['самое начало']; },"
    + " build: function () { return ['тут пишут код проекта']; } }",
  UI: "{ themeAria: 'Тема страницы' }",
};

const EN = {
  STAGE_LABEL: "{ preflight: 'Setup', build: 'Development' }",
  STAGE_STATUS: "{ pending: 'Waiting' }",
  TASK_STATUS: "{ queued: 'Queued' }",
  REQUIREMENT_STATUS: "{ open: 'Open' }",
  GATE_STATUS: "{ pending: 'Waiting' }",
  MODE: "{ semi: 'Semi' }",
  DEPTH: "{ normal: 'Normal' }",
  REGISTER: "{ plain: 'Plain' }",
  STRATEGY_DECISION: "{ stop_incomplete: 'Stop' }",
  REPAIR_OUTCOME: "{ still_failing: 'Still failing' }",
  READINESS_RESULT: "{ passed: 'Passed' }",
  ONE_WAY_KIND: "{ deleted: 'Deletions' }",
  CHECK_RESULT: "{ stale: 'Out of date' }",
  FAILURE_CAUSE: "{ setup: 'Setup failed' }",
  DEFECT_CAUSE: "{ test: 'Test' }",
  DEFECT_STATUS: "{ open: 'Open' }",
  REQUIREMENT_RESULT: "{ incomplete: 'Not fully checked' }",
  CONDITION: "{ working: 'Working', waiting: 'Waiting for you' }",
  REQUIREMENT_PROGRESS: "{ built: 'Built', 'in-progress': 'In progress', deferred: 'Deferred' }",
  FEED_KIND: "{ gate: \"a check's result\", 'task-started': 'a task started' }",
  FEED_UNSTAMPED: "{ accepted: 'a task accepted by review', retry: 'a task restarted' }",
  GATE_NAME: "{ G1: 'the requirements check', G2: 'the specification check' }",
  EXPLAIN: "{ progress: function () { return ['what it is', 'what it holds']; } }",
  STAGE_EXPLAIN: "{ preflight: function () { return ['setup opens the run']; },"
    + " build: function () { return ['development writes the code']; } }",
  STAGE_EXPLAIN_PLAIN: "{ preflight: function () { return ['the very beginning']; },"
    + " build: function () { return ['where the code gets written']; } }",
  UI: "{ themeAria: 'Page theme' }",
};

/**
 * The render the стадия check reads: the rows are built at run time, so the
 * static half of that check is that the function attaches the button at all.
 */
const RENDER = `<script>
  function renderStages(state) {
    var info = put(row, 'button', 'i', 'info');
    info.setAttribute('data-explains', 'stage:' + stage.id);
    focusKey(info, 'stage:' + stage.id);
  }
</script>`;

/** The regions of the What It Renders table, as the markup marks them. */
const EXPLAINED = ['progress', 'gates'];

const REGIONS = [
  'run-clock', 'dials', 'band', 'strip', 'cards', 'task-squares',
  'stages', 'tasks', 'requirements', 'gates', 'handover', 'feed',
  'requirement-rows', 'requirement-folds',
];

/** The reader's own controls: one button per theme, one per language. */
const SWITCHES = [
  '<button data-theme-choice="light"></button>',
  '<button data-theme-choice="dark"></button>',
  '<button data-language-choice="ru">RU</button>',
  '<button data-language-choice="en">EN</button>',
].join('\n');

/**
 * The three theme states, with one token apiece so the sets can be compared,
 * and the two width queries the breakpoint table above names.
 */
const STYLE = `<style>
  :root,
  :root[data-theme="light"] { --bg: #fff; }
  @media (prefers-color-scheme: dark) {
    :root:not([data-theme]) { --bg: #000; }
  }
  :root[data-theme="dark"] { --bg: #000; }
  @media (min-width: 48rem) { #band { gap: 1rem; } }
  @media (min-width: 62rem) { body { padding: 1.5rem; } }
</style>`;

/** A page shaped like the real one, small enough that a test can bend one part of it. */
function page(overrides: {
  logic?: Partial<Record<keyof typeof LOGIC, string>>;
  /** One language's maps, overridden the way the real page nests them. */
  ru?: Partial<Record<keyof typeof RU, string>>;
  en?: Partial<Record<keyof typeof EN, string>>;
  regions?: string[];
  /** Regions marked with `data-region`, which is where each i is hung. */
  explained?: string[];
  body?: string;
  /** The renderStages source the стадия check reads. `null` leaves it out. */
  render?: string | null;
  omitLogicBlock?: boolean;
  logicSource?: string;
  /** The body of the page's plain-explanation literal, read as source. */
  plain?: string | null;
  plainEn?: string | null;
  /** The body of the snapshot block. `null` leaves the block out entirely. */
  snapshot?: string | null;
  /** The reader's two switches, and the stylesheet that gives the theme three states. */
  switches?: string;
  style?: string;
} = {}): string {
  const root = { ...LOGIC, ...(overrides.logic ?? {}) };
  const entries = Object.entries(root).map(([name, value]) => `${name}: ${value}`).join(',\n    ');
  const branch = (maps: Record<string, string>): string =>
    Object.entries(maps).map(([name, value]) => `${name}: ${value}`).join(',\n      ');
  const l10n = `var L10N = {\n    ru: {\n      ${branch({ ...RU, ...(overrides.ru ?? {}) })}\n    },`
    + `\n    en: {\n      ${branch({ ...EN, ...(overrides.en ?? {}) })}\n    }\n  };\n`;
  const regions = (overrides.regions ?? REGIONS)
    .map(id => `<div id="${id}"></div>`).join('\n');
  const explained = (overrides.explained ?? EXPLAINED)
    .map(key => `<section data-region="${key}"><h2>${key}</h2></section>`).join('\n');
  const plainBody = overrides.plain === undefined
    ? "progress: function () { return ['простыми словами']; }"
    : overrides.plain;
  const plainEnBody = overrides.plainEn === undefined
    ? "progress: function () { return ['in words anyone has']; }"
    : overrides.plainEn;
  const plainLiteral =
    (plainBody === null ? '' : `L10N.ru.EXPLAIN_PLAIN = {\n    ${plainBody}\n  };\n`)
    + (plainEnBody === null ? '' : `L10N.en.EXPLAIN_PLAIN = {\n    ${plainEnBody}\n  };\n`);
  const source = overrides.logicSource
    ?? `${l10n}${plainLiteral}globalThis.MAESTRO_LOGIC = {\n    ${entries},\n    L10N: L10N\n  };`;
  const logicBlock = overrides.omitLogicBlock ? '' : `<script id="logic">\n${source}\n</script>`;
  const snapshotBody = overrides.snapshot === undefined
    ? '/* maestro:snapshot:start */\nglobalThis.MAESTRO_SNAPSHOT = null;\n/* maestro:snapshot:end */'
    : overrides.snapshot;
  const snapshotBlock = snapshotBody === null
    ? '' : `<script id="snapshot">\n${snapshotBody}\n</script>`;

  return [
    '<!doctype html>', '<html lang="ru">', '<head><title>Maestro</title>',
    overrides.style ?? STYLE, '</head>', '<body>',
    '<h2>Ход разработки</h2>', '<h2>Development progress</h2>',
    overrides.switches ?? SWITCHES,
    regions, explained,
    overrides.render === undefined ? RENDER : (overrides.render ?? ''),
    overrides.body ?? '', snapshotBlock, logicBlock, '</body>', '</html>',
  ].join('\n');
}

const messages = (html: string, spec: SpecSources = SPEC): string =>
  checkDashboard(html, spec).map(v => v.message).join('\n');

test('a page that matches the specification passes', () => {
  assert.deepEqual(checkDashboard(page(), SPEC), []);
});

test('an external stylesheet is reported', () => {
  const found = messages(page({ body: '<link rel="stylesheet" href="https://cdn.example/a.css">' }));
  assert.match(found, /reaches off the page/);
});

test('a protocol-relative script source is reported', () => {
  const found = messages(page({ body: '<script src="//cdn.example/a.js"></script>' }));
  assert.match(found, /reaches off the page/);
});

test('a CSS url on another origin is reported', () => {
  const found = messages(page({ body: '<style>body { background: url(https://x/y.png); }</style>' }));
  assert.match(found, /reaches off the page/);
});

test('a runtime network call is reported', () => {
  const found = messages(page({ body: '<script>fetch("state.js");</script>' }));
  assert.match(found, /"fetch\(" is a network call/);
});

test('a network API named inside a comment is not reported', () => {
  // The page explains why it does not use fetch. A checker that reads its own
  // comments reports the page for saying what it does not do.
  const html = page({ body: '<!-- state.js is not read with fetch or XMLHttpRequest -->' });
  assert.deepEqual(checkDashboard(html, SPEC), []);
});

test('a network API named in a JavaScript comment is not reported either', () => {
  const html = page({ body: '<script>\n/* not a fetch( call */\n// XMLHttpRequest is blocked here\n</script>' });
  assert.deepEqual(checkDashboard(html, SPEC), []);
});

test('a missing region is reported by name', () => {
  const found = messages(page({ regions: REGIONS.filter(id => id !== 'gates') }));
  assert.match(found, /no element with id "gates"/);
});

test('every missing region is reported, not only the first', () => {
  const violations = checkDashboard(page({ regions: [] }), SPEC);
  assert.equal(violations.filter(v => v.check === 'regions').length, REGIONS.length);
});

test('a page with no logic block is reported and checking stops there', () => {
  const violations = checkDashboard(page({ omitLogicBlock: true }), SPEC);
  assert.equal(violations.length, 1);
  assert.match(violations[0]?.message ?? '', /no <script id="logic">/);
});

test('a logic block that needs a DOM is reported', () => {
  const found = messages(page({ logicSource: 'globalThis.MAESTRO_LOGIC = { x: document.title };' }));
  assert.match(found, /does not evaluate on its own/);
});

test('a logic block that exports nothing is reported', () => {
  const found = messages(page({ logicSource: 'var unused = 1;' }));
  assert.match(found, /did not export MAESTRO_LOGIC/);
});

test('a stage label the page words differently is reported with both wordings', () => {
  const found = messages(page({ ru: { STAGE_LABEL: "{ preflight: 'Подготовка', build: 'Сборка' }" } }));
  assert.match(found, /"build" is labelled "Сборка" in the page and "Разработка" in the specification/);
});

test('a repair outcome the page words differently from the vocabulary is reported with both wordings', () => {
  const found = messages(page({ ru: { REPAIR_OUTCOME: "{ still_failing: 'Не проходит' }" } }));
  assert.match(found, /verification\.repairAttempts\[\]\.outcome \(ru\) "still_failing" is labelled "Не проходит" in the page and "Всё ещё не проходит" in the specification/);
});

test('a repair outcome the vocabulary names and the page lacks is reported', () => {
  const found = messages(page({ en: { REPAIR_OUTCOME: '{}' } }));
  assert.match(found, /verification\.repairAttempts\[\]\.outcome \(en\) "still_failing" has a label in the specification and none in the page/);
});

test('a stage the vocabulary labels and the page forgot is reported', () => {
  const found = messages(page({ ru: { STAGE_LABEL: "{ preflight: 'Подготовка' }" } }));
  assert.match(found, /stage \(ru\) "build" has a label in the specification and none in the page/);
});

// The whole point of nesting the words by language: the same defect in the
// other branch is found by the same loop, and names the language it is in.
test('the same drift in the English branch is reported and names the language', () => {
  const found = messages(page({ en: { STAGE_LABEL: "{ preflight: 'Setup' }" } }));
  assert.match(found, /stage \(en\) "build" has a label in the specification and none in the page/);
});

test('a language the page carries and this checker does not know is reported', () => {
  const html = page().replace('en: {', 'de: {}, en: {');
  assert.match(messages(html), /carries a "de" branch in L10N/);
});

test('a language the page has stopped carrying is reported', () => {
  const html = page().replace(/\n    en: \{[\s\S]*?\n    \}/, '')
    .replace('L10N.en.EXPLAIN_PLAIN', 'var UNUSED_EN');
  assert.match(messages(html), /carries no "en" branch in L10N/);
});

test('a label the page invented is reported', () => {
  const found = messages(page({
    ru: { STAGE_LABEL: "{ preflight: 'Подготовка', build: 'Разработка', ghost: 'Призрак' }" },
  }));
  assert.match(found, /stage \(ru\) "ghost" is labelled in the page and defined nowhere/);
});

test('a value label is checked the same way as a stage label', () => {
  const found = messages(page({ ru: { TASK_STATUS: "{ queued: 'В работе' }" } }));
  assert.match(found, /tasks\[\]\.status \(ru\) "queued" is labelled "В работе" in the page/);
});

test('every value map is compared, not just the first', () => {
  const found = messages(page({
    ru: { MODE: "{ semi: 'Ручной' }", DEPTH: "{ normal: 'Глубокая' }" },
  }));
  assert.match(found, /mode \(ru\) "semi"/);
  assert.match(found, /depth \(ru\) "normal"/);
});

test('a stage order that differs from phases.md is reported', () => {
  const found = messages(page({ logic: { STAGE_ORDER: "['build', 'preflight']" } }));
  assert.match(found, /STAGE_ORDER is \[build, preflight\] and phases.md is \[preflight, build\]/);
});

test('a non-stage phase does not belong in the stage order', () => {
  const found = messages(page({ logic: { STAGE_ORDER: "['preflight', 'build', 'memory']" } }));
  assert.match(found, /STAGE_ORDER is \[preflight, build, memory\]/);
});

test('a gate pointing at the wrong stage is reported', () => {
  const found = messages(page({ logic: { GATE_AFTER: "{ G1: 'build' }" } }));
  assert.match(found, /gate "G1" is labelled "build" in the page and "preflight" in the specification/);
});

test('a stage share the page holds differently from the specification is reported with both numbers', () => {
  const found = messages(page({ logic: { STAGE_SHARE: '{ review: { low: 0.09, high: 1.2 }, acceptance: { low: 0.09, high: 0.39 } }' } }));
  assert.match(found, /review's high share is 1\.2 in the page and 1\.11 in the specification/);
  assert.match(found, /node scripts\/metrics\/shares\.ts/);
});

test('a stage share only one side carries is reported', () => {
  const found = messages(page({ logic: { STAGE_SHARE: '{ review: { low: 0.09, high: 1.11 } }' } }));
  assert.match(found, /"acceptance" has a share in the specification and none in the page/);
  const extra = messages(page({ logic: { STAGE_SHARE: '{ review: { low: 0.09, high: 1.11 }, acceptance: { low: 0.09, high: 0.39 }, build: { low: 1, high: 1 } }' } }));
  assert.match(extra, /"build" has a share in the page and none in the specification/);
});

test('a specification without the share table is reported', () => {
  const spec = { ...SPEC, 'dashboard.md': SPEC['dashboard.md'].replace(/## Осталось Runs To Acceptance[\s\S]*$/, '') };
  assert.match(messages(page(), spec), /dashboard\.md has no table with columns Stage, Low and High/);
});

test('a vocabulary with no value table is reported once, not as every field', () => {
  const spec: SpecSources = { ...SPEC, 'vocabulary.md': '# Vocabulary\n\n| Stage id | Label |\n|---|---|\n| preflight | Подготовка |\n| build | Разработка |\n' };
  // The screen-label table is missing from this fixture too, and says so
  // separately; the point here is that one absent value table is one finding
  // rather than seven.
  const violations = checkDashboard(page(), spec)
    .filter(v => v.check === 'labels')
    .filter(v => /no table with columns Field, Value and Label/.test(v.message));
  // One per language rather than one in all: the table is missing for both, and
  // each language is a repair of its own column.
  assert.equal(violations.length, 2);
});

test('stripComments keeps every line number in place', () => {
  const source = 'a\n<!--\nb\n-->\nc';
  const stripped = stripComments(source);
  assert.equal(stripped.split('\n').length, source.split('\n').length);
  assert.equal(stripped.split('\n')[4], 'c');
  assert.doesNotMatch(stripped, /b/);
});

test('stripComments leaves a URL inside code alone', () => {
  // Blanking a trailing `//` comment must not eat the `//` of a real origin,
  // which is the one thing this checker exists to find.
  const stripped = stripComments('  var a = "https://example.test";');
  assert.match(stripped, /https:\/\/example\.test/);
});

test('scriptBlock returns null for a block that is not there', () => {
  assert.equal(scriptBlock('<html></html>', 'logic'), null);
});

// --- the snapshot, and the reason it must stay empty here --------------------

test('a page with no snapshot block is reported', () => {
  const found = messages(page({ snapshot: null }));
  assert.match(found, /no <script id="snapshot"> block/);
});

test('a snapshot block without its markers is reported', () => {
  // The sync tool replaces what lies between the markers. Without them it has
  // nothing to find, and the page would show the same state for the whole run.
  const found = messages(page({ snapshot: 'globalThis.MAESTRO_SNAPSHOT = null;' }));
  assert.match(found, /carries no maestro:snapshot:start … maestro:snapshot:end pair/);
});

test('a snapshot carrying a real run is reported', () => {
  // This is the one that matters: the asset is the copy nothing rewrites, so a
  // run left in it ships into every project the skill is installed into.
  const found = messages(page({
    snapshot: '/* maestro:snapshot:start */\n'
      + 'globalThis.MAESTRO_SNAPSHOT = { runId: "r1", slug: "someones-project", stages: [] };\n'
      + '/* maestro:snapshot:end */',
  }));
  assert.match(found, /snapshot in this repository is not empty/);
});

test('an empty snapshot with untidy whitespace still passes', () => {
  const found = messages(page({
    snapshot: '/* maestro:snapshot:start */\n\n  globalThis.MAESTRO_SNAPSHOT = null;  \n\n/* maestro:snapshot:end */',
  }));
  assert.doesNotMatch(found, /snapshot/);
});

test('a screen label the specification owns and the page dropped is reported', () => {
  // The card labels are static text, so no value map can see them drift.
  const spec: SpecSources = {
    ...SPEC,
    'vocabulary.md': VOCABULARY.replace('| Ход разработки |', '| Ход сборки |'),
  };
  const violations = checkDashboard(page(), spec).filter(v => v.check === 'labels');
  assert.equal(violations.length, 1);
  assert.match(violations[0]?.message ?? '', /"Ход сборки".*does not carry it/s);
});

test('a vocabulary with no screen label table is reported', () => {
  const spec: SpecSources = {
    ...SPEC,
    'vocabulary.md': VOCABULARY.slice(0, VOCABULARY.indexOf('## Screen Labels')),
  };
  const messages = checkDashboard(page(), spec)
    .filter(v => v.check === 'labels').map(v => v.message).join('\n');
  assert.match(messages, /no table with columns Label and What it names/);
});

test('a region the specification names and the page cannot explain is reported', () => {
  const found = messages(page({ logic: { EXPLAIN_ORDER: "['progress']" } }));
  assert.match(found, /names the region "gates" and the page's EXPLAIN_ORDER does not carry it/);
});

test('a region the page explains and the specification does not name is reported', () => {
  const found = messages(page({ logic: { EXPLAIN_ORDER: "['progress', 'gates', 'weather']" } }));
  assert.match(found, /the page explains "weather" and the What It Renders table does not name it/);
});

test('a region marked twice, or not at all, is reported', () => {
  // The i is hung on the element carrying the attribute, so two of them means
  // two i for one region, and none means a region nobody can ask about.
  assert.match(
    messages(page({ explained: ['progress', 'gates', 'gates'] })),
    /region "gates" carries 2 data-region attribute\(s\)/,
  );
  assert.match(
    messages(page({ explained: ['progress'] })),
    /region "gates" carries 0 data-region attribute\(s\)/,
  );
});

test('markup that marks a region the specification does not know is reported', () => {
  const found = messages(page({ explained: ['progress', 'gates', 'weather'] }));
  assert.match(found, /the markup marks "weather" as a region/);
});

test('a region whose explanation comes back empty is reported', () => {
  // An i that opens an empty popover is worse than no i: it promises an answer
  // and then has none.
  const found = messages(page({
    logic: { explain: "function () { return []; }" },
  }));
  assert.match(found, /region "progress" has no explanation behind it/);
});

test('a region with nothing to hang its i on is reported', () => {
  // `page` gives every marked region an h2. A region built without one, and
  // without naming itself, mounts no button at all.
  const found = messages(page({
    body: '<section data-region="progress"><p>без заголовка</p></section>',
    explained: ['gates'],
  }));
  assert.match(found, /region "progress" has neither an h2 to hang its i beside/);
});

test('a region that names itself needs no heading', () => {
  const html = page({ explained: ['gates'] })
    .replace('<section data-region="gates"><h2>gates</h2></section>',
      '<section data-region="gates"><h2>gates</h2></section>'
      + '<div data-region="progress" data-region-label="Тумблеры"></div>');
  assert.deepEqual(checkDashboard(html, SPEC), []);
});

// --- the plain register ----------------------------------------------------

test('a region explained in one register and silent in the other is reported', () => {
  const found = messages(page({
    logic: {
      explain: "function (key, state, now, marks, register) {"
        + " return register === 'plain' ? [] : ['что это', 'что сейчас']; }",
    },
  }));
  assert.match(found, /region "progress" has no explanation behind it in the plain register/);
  assert.doesNotMatch(found, /in the normal register/);
});

test('a plain explanation carrying banned shorthand is reported, with the word named', () => {
  const found = messages(page({
    plain: "progress: function () { return ['считается по медиана после гейта']; }",
  }));
  assert.match(found, /a plain string in the plain explanations \(ru\) says "медиана"/);
  assert.match(found, /says "гейт"/);
});

// A branch a fixture never reaches still ships, and the empty state of a region
// is exactly the branch a fixture forgets — so the block is read, not called.
test('shorthand in a branch that is never taken is reported all the same', () => {
  const found = messages(page({
    plain: "progress: function (state) { return [state.tasks ? 'всё хорошо' : 'нет медиана']; }",
  }));
  assert.match(found, /says "медиана"/);
});

test('a label the screen shows is exempt, in its exact form and nowhere else', () => {
  const spec: SpecSources = {
    ...SPEC,
    'vocabulary.md': SPEC['vocabulary.md']
      .replace('| Ход разработки | Development progress | The таски as they are being built |',
        '| Ход разработки | Development progress | The таски as they are being built |'
        + '\n| Гейты | Checks | The four checks |'),
  };
  const withLabel = (body: string): string =>
    page({ plain: body })
      .replace('<h2>Ход разработки</h2>', '<h2>Ход разработки</h2><h2>Гейты</h2><h2>Checks</h2>');

  // The block the reader just clicked on is called «Гейты» on the screen, and a
  // popover forbidden from naming it could not teach it.
  assert.deepEqual(
    checkDashboard(withLabel("progress: function () { return ['Блок «Гейты» — это проверки']; }"), spec),
    [],
  );
  // The same word as ordinary prose is still shorthand.
  assert.match(
    checkDashboard(withLabel("progress: function () { return ['сразу после гейта']; }"), spec)
      .map(v => v.message).join('\n'),
    /says "гейт"/,
  );
});

test('a page with no plain-explanation block at all is reported', () => {
  assert.match(messages(page({ plain: null })),
    /carries no L10N\.ru\.EXPLAIN_PLAIN block to check/);
  assert.match(messages(page({ plainEn: null })),
    /carries no L10N\.en\.EXPLAIN_PLAIN block to check/);
});

test('a specification with no Plain Words table is reported', () => {
  const spec: SpecSources = {
    ...SPEC,
    'vocabulary.md': SPEC['vocabulary.md'].replace('| гейт, гейты | проверка |', ''),
  };
  // The table itself is what is missing, not one of its rows.
  const stripped: SpecSources = {
    ...spec,
    'vocabulary.md': spec['vocabulary.md']
      .replace(/## Plain Words[\s\S]*$/, ''),
  };
  assert.match(messages(page(), stripped),
    /vocabulary\.md has no table with columns Shorthand and Say instead/);
});


// --- the reader's own two controls ------------------------------------------
//
// Neither can be pressed from here. What is held instead is that each choice is
// offered once, that the theme has all three of its states in the stylesheet,
// and that the language control still carries the sentence saying what it does
// not do.

test('a theme with no button is reported', () => {
  const found = messages(page({
    switches: SWITCHES.replace('<button data-theme-choice="dark"></button>', ''),
  }));
  assert.match(found, /the theme "dark" is offered 0 time\(s\)/);
});

test('a language the page carries and cannot be switched to is reported', () => {
  const found = messages(page({
    switches: SWITCHES.replace('<button data-language-choice="en">EN</button>', ''),
  }));
  assert.match(found, /the language "en" is offered 0 time\(s\)/);
});

// The state nobody clicks to reach, and therefore the one a change loses: no
// attribute at all, with the media query deciding.
test('a stylesheet with no follow-the-system dark block is reported', () => {
  const found = messages(page({
    style: STYLE.replace(':root:not([data-theme]) { --bg: #000; }', ''),
  }));
  assert.match(found, /no "system dark" theme block/);
});

test('a colour defined in one theme and not the other is reported', () => {
  const found = messages(page({
    style: STYLE.replace(':root[data-theme="dark"] { --bg: #000; }',
      ':root[data-theme="dark"] { --bg: #000; --ink: #fff; }'),
  }));
  assert.match(found, /"--ink" is declared in the "chosen dark" theme block and not in the light one/);
});

test('customProperties reads a block and nothing past its brace', () => {
  const css = ':root { --a: 1; --b: 2; }\n:root[data-theme="dark"] { --c: 3; }';
  assert.deepEqual(customProperties(css, ':root {'), ['--a', '--b']);
  assert.deepEqual(customProperties(css, ':root[data-theme="dark"] {'), ['--c']);
  assert.equal(customProperties(css, ':root[data-theme="sepia"] {'), null);
});

test('a folded findings line that says «гейт» in the plain register is reported', () => {
  // The line lives in a shared function, so reading the block as source cannot
  // see it. It is scanned by being called, and this is the proof that it is.
  const found = messages(page({
    logic: {
      findingsLine: "function (count) { return 'Гейт оставил ' + count + ' находок'; }",
    },
  }));
  assert.match(found, /the folded findings line \(ru\) says "гейт"/);
});

test('a page with no folded findings line at all is reported', () => {
  // Silently skipping an absent function is how a check comes to be believed
  // rather than enforced — which is the defect this whole block answers.
  const found = messages(page().replace('findingsLine:', 'unusedLine:'));
  assert.match(found, /exports no findingsLine/);
});

test('a map nested inside another literal is still found', () => {
  // `L10N.ru.UI` is written `UI: {` inside `ru: {` inside `var L10N = {`, and
  // is never assigned by its full name. Looking only for `L10N.ru.UI = {`
  // returned null, the caller skipped, and every sentence the view composes
  // shipped unscanned while the check stayed green.
  const source = "var L10N = {\n  ru: { UI: { a: 'один' } },\n  en: { UI: { a: 'one' } }\n};\n"
    + "L10N.ru.EXPLAIN_PLAIN = { p: 'потом' };";
  assert.match(sliceObjectLiteral(source, 'L10N.ru.UI')!, /один/);
  assert.doesNotMatch(sliceObjectLiteral(source, 'L10N.ru.UI')!, /one'/);
  assert.match(sliceObjectLiteral(source, 'L10N.en.UI')!, /one/);
  // The direct form still wins, and it is the one the real page uses here.
  assert.match(sliceObjectLiteral(source, 'L10N.ru.EXPLAIN_PLAIN')!, /потом/);
  assert.equal(sliceObjectLiteral(source, 'L10N.de.UI'), null);
});

test('a banned word in the composed sentences is reported', () => {
  // Every branch of a UI function has to be safe for the plain reader: the map
  // is shared by both registers and read as source, so a branch never taken
  // still ships. This is the check that was silently doing nothing.
  const found = messages(page({
    ru: { UI: "{ themeAria: 'Тема страницы', gap: 'после гейта' }" },
  }));
  assert.match(found, /the composed sentences \(ru\) says "гейт"/);
});

test('a page with no composed sentences at all is reported', () => {
  const found = messages(page().replace('UI: {', 'UNUSED: {'));
  assert.match(found, /carries no L10N\.ru\.UI block to check/);
});


// --- the стадия explanations, and the synonyms that reach both registers ----

test('a стадия the registries do not hold is reported', () => {
  const found = messages(page({
    ru: { STAGE_EXPLAIN: "{ preflight: function () { return ['подготовка']; } }" },
  }));
  assert.match(found, /L10N\.ru\.STAGE_EXPLAIN does not hold the стадия "build"/);
});

test('a стадия explained in one register and silent in the other is reported', () => {
  const found = messages(page({
    ru: { STAGE_EXPLAIN_PLAIN: "{ preflight: function () { return ['начало']; } }" },
  }));
  assert.match(found, /L10N\.ru\.STAGE_EXPLAIN_PLAIN does not hold the стадия "build"/);
  assert.doesNotMatch(found, /STAGE_EXPLAIN does not hold/);
});

test('a registry key no стадия will ever open is reported', () => {
  const found = messages(page({
    en: {
      STAGE_EXPLAIN: "{ preflight: function () { return ['a']; },"
        + " build: function () { return ['b']; }, polish: function () { return ['c']; } }",
    },
  }));
  assert.match(found, /holds "polish", which STAGE_ORDER does not know/);
});

test('a page whose explainStage answers nothing is reported, not skipped', () => {
  const found = messages(page({ logic: { explainStage: 'function () { return []; }' } }));
  assert.match(found, /стадия "preflight" has no explanation behind it in the normal register/);
});

test('a page that exports no explainStage at all is reported', () => {
  const found = messages(page({ logic: { explainStage: 'undefined' } }));
  assert.match(found, /exports no explainStage/);
});

test('rows drawn without an i are reported even though every text is there', () => {
  // The registries can be complete and the стадии still mute: the button is
  // built at run time, and this is the only half of it a source read can see.
  const found = messages(page({ render: null }));
  assert.match(found, /renderStages/);
});

test('shorthand in a стадия plain text is reported with the word named', () => {
  const found = messages(page({
    ru: {
      STAGE_EXPLAIN_PLAIN: "{ preflight: function () { return ['начало, потом гейт']; },"
        + " build: function () { return ['тут пишут код']; } }",
    },
  }));
  assert.match(found, /the plain стадия explanations \(ru\) says "гейт"/);
});

test('a banned synonym is reported in the normal register too', () => {
  // The case that used to pass: shorthand is a rule about the plain reader, a
  // banned synonym is a rule about everyone.
  const found = messages(page({
    ru: { EXPLAIN: "{ progress: function () { return ['доля сборки']; } }" },
  }));
  assert.match(found, /L10N\.ru\.EXPLAIN says "сборк".*say "прогон" instead/);
});

test('a banned synonym is reported in a стадия explanation as well', () => {
  const found = messages(page({
    en: {
      STAGE_EXPLAIN: "{ preflight: function () { return ['it opens the session']; },"
        + " build: function () { return ['b']; } }",
    },
  }));
  assert.match(found, /L10N\.en\.STAGE_EXPLAIN says "session"/);
});

test('a banned word that survives only inside a defined label is not reported', () => {
  // «Ход разработки» is a Screen Label, so it is removed before the scan — and
  // only in its exact form. A label that happened to contain a banned stem
  // must not fail the page that shows it.
  const spec: SpecSources = {
    ...SPEC,
    'vocabulary.md': VOCABULARY.replace('| сборк | прогон |', '| разработк | прогон |'),
  };
  const quiet = "{ preflight: function () { return ['начало']; },"
    + " build: function () { return ['тут пишут код']; } }";
  const withLabel = page({
    ru: {
      EXPLAIN: "{ progress: function () { return ['Ход разработки']; } }",
      STAGE_EXPLAIN: quiet,
    },
  });
  assert.doesNotMatch(messages(withLabel, spec), /says "разработк"/);
  const naked = page({
    ru: {
      EXPLAIN: "{ progress: function () { return ['так идёт разработка']; } }",
      STAGE_EXPLAIN: quiet,
    },
  });
  assert.match(messages(naked, spec), /says "разработк"/);
});

test('a specification with no Banned Synonyms table is reported', () => {
  const spec: SpecSources = {
    ...SPEC,
    'vocabulary.md': VOCABULARY.slice(0, VOCABULARY.indexOf('## Banned Synonyms')),
  };
  assert.match(messages(page(), spec), /no table with columns Banned and Use instead/);
});

test('a page whose run directory grammar drifted from the runtime grammar is refused', () => {
  assert.match(messages(page({ logic: { RUN_DIR_PATTERN: String.raw`/^(\d{4}-\d{2}-\d{2})-(.+)$/` } })),
    /RUN_DIR_PATTERN is .* but skills\/maestro\/tools\/runtime\/state\/paths\.mts holds/);
  assert.match(messages(page({ logic: { RUN_DIR_PATTERN: 'null' } })), /RUN_DIR_PATTERN is missing/);
});

test('a link built from the state is reported, and the page\'s own two files are not', () => {
  const linked = page({ body: '<script>\n  anchor.href = detail.files[0];\n</script>' });
  assert.match(messages(linked), /\.href\s*=.*builds an address/);
  const attribute = page({ body: '<script>\n  image.setAttribute(\'src\', evidence.path);\n</script>' });
  assert.match(messages(attribute), /setAttribute\('src'.*builds an address/);
  const markup = page({ body: '<script>\n  row.innerHTML = finding;\n</script>' });
  assert.match(messages(markup), /"innerHTML" builds an address or markup/);
  const own = page({ body: '<script>\n  script.src = STATE_FILE + \'?v=\' + generation;\n'
    + '  validation.src = VALIDATION_FILE + \'?v=\' + generation;\n</script>' });
  assert.equal(checkDashboard(own, SPEC).filter(v => v.check === 'links').length, 0);
});

test('a one-way kind the vocabulary labels and the English page forgot is reported', () => {
  const found = messages(page({ en: { ONE_WAY_KIND: '{}' } }));
  assert.match(found, /oneWay\[\]\.kind \(en\) "deleted" has a label in the specification and none in the page/);
});

test('markup and windows built at run time are reported like links', () => {
  for (const line of ['row.outerHTML = finding;', 'row.insertAdjacentHTML("beforeend", finding);',
    'document.write(finding);', 'window.open(detail.files[0]);', 'frame.srcdoc = finding;']) {
    const found = checkDashboard(page({ body: `<script>\n  ${line}\n</script>` }), SPEC).filter(v => v.check === 'links');
    assert.equal(found.length, 1, line);
  }
});

test('a page whose one-way kinds drifted from the contract is reported', () => {
  assert.match(messages(page({ logic: { ONE_WAY_ORDER: "['deleted', 'renamed']" } })),
    /ONE_WAY_ORDER .* but skills\/maestro\/tools\/runtime\/state\/contract\.mts holds/);
  assert.match(messages(page({ logic: { ONE_WAY_ORDER: 'null' } })), /ONE_WAY_ORDER is missing/);
});

test('a page whose retry ceiling drifted from the runtime is reported', () => {
  assert.equal(messages(page()).includes('TASK_RETRY_CEILING'), false);
  assert.match(messages(page({ logic: { TASK_RETRY_CEILING: '3' } })),
    /TASK_RETRY_CEILING is 3, but skills\/maestro\/tools\/runtime\/state\/contract\.mts holds 2/);
  assert.match(messages(page({ logic: { TASK_RETRY_CEILING: 'undefined' } })), /TASK_RETRY_CEILING is missing/);
});

test('a node the view makes focusable without a focus key is reported, because the next poll would drop focus from it', () => {
  const bare = page({ body: "<script>\n  row.setAttribute('tabindex', '0');\n</script>" });
  assert.match(messages(bare), /focusable without a focus key/);
  const button = page({ body: "<script>\n  var toggle = put(host, 'button', label, 'findings-toggle');\n</script>" });
  assert.match(messages(button), /focusable without a focus key/);
  const keyed = page({ body: "<script>\n  row.setAttribute('tabindex', '0');\n  focusKey(row, key);\n</script>" });
  assert.equal(checkDashboard(keyed, SPEC).filter(v => v.check === 'focus').length, 0);
});

test('the shipped page passes against the shipped specification', async () => {
  const found = await checkDashboardFile('skills/maestro/assets/dashboard.html', 'docs/spec');
  assert.deepEqual(found, []);
});

test('a condition the page words differently from the vocabulary is reported with both wordings', () => {
  const found = messages(page({ ru: { CONDITION: "{ working: 'Работаем', waiting: 'Ждёт вас' }" } }));
  assert.match(found, /condition \(ru\) "working" is labelled "Работаем" in the page and "Идёт работа" in the specification/);
});

test('a condition the vocabulary names and the page lacks is reported', () => {
  const found = messages(page({ en: { CONDITION: "{ working: 'Working' }" } }));
  assert.match(found, /condition \(en\) "waiting" has a label in the specification and none in the page/);
});

test('a condition the page words and the vocabulary does not define is reported', () => {
  const found = messages(page({
    ru: { CONDITION: "{ working: 'Идёт работа', waiting: 'Ждёт вас', paused: 'Пауза' }" },
    logic: { CONDITION_ORDER: "['working', 'waiting', 'paused']" },
  }));
  assert.match(found, /condition \(ru\) "paused" is labelled in the page and defined nowhere in the specification/);
  assert.match(found, /vocabulary\.md lists the conditions \[working, waiting\] and the page's CONDITION_ORDER is \[working, waiting, paused\]/);
});

test('a vocabulary with no Run Condition table is reported rather than skipped', () => {
  const found = messages(page(), { ...SPEC, 'vocabulary.md': VOCABULARY.replace(/## Run Condition[\s\S]*?(?=## Plain Words)/, '') });
  assert.match(found, /vocabulary\.md has no table with columns Condition and Label\b/);
  assert.match(found, /vocabulary\.md has no table with columns Condition and Label \(en\)/);
});

test('a page with no band to render the header into is reported', () => {
  const found = messages(page({ regions: REGIONS.filter(id => id !== 'band') }));
  assert.match(found, /no element with id "band"/);
});

test('a requirement progress bucket the page words differently from the vocabulary is reported with both wordings', () => {
  const found = messages(page({ ru: { REQUIREMENT_PROGRESS: "{ built: 'Готово', 'in-progress': 'В работе', deferred: 'Отложено' }" } }));
  assert.match(found, /requirement progress \(ru\) "built" is labelled "Готово" in the page and "Построено" in the specification/);
});

test('a requirement progress bucket the vocabulary names and the page lacks is reported', () => {
  const found = messages(page({ en: { REQUIREMENT_PROGRESS: "{ built: 'Built', 'in-progress': 'In progress' }" } }));
  assert.match(found, /requirement progress \(en\) "deferred" has a label in the specification and none in the page/);
});

test('a requirement progress bucket the page words and the vocabulary does not define is reported', () => {
  const found = messages(page({
    ru: { REQUIREMENT_PROGRESS: "{ built: 'Построено', 'in-progress': 'В работе', deferred: 'Отложено', verified: 'Проверено' }" },
  }));
  assert.match(found, /requirement progress \(ru\) "verified" is labelled in the page and defined nowhere in the specification/);
});

test('requirement progress rows out of the page\'s order are reported', () => {
  const found = messages(page({ logic: { REQUIREMENT_PROGRESS_ORDER: "['deferred', 'in-progress', 'built']" } }));
  assert.match(found, /vocabulary\.md lists the requirement progress buckets \[built, in-progress, deferred\] and the page's REQUIREMENT_PROGRESS_ORDER is \[deferred, in-progress, built\]/);
});

test('a page with no squares to draw the таски into is reported', () => {
  const found = messages(page({ regions: REGIONS.filter(id => id !== 'task-squares') }));
  assert.match(found, /no element with id "task-squares"/);
});

test('a feed kind the page words differently from the vocabulary is reported with both wordings', () => {
  const found = messages(page({ ru: { FEED_KIND: "{ gate: 'проверка', 'task-started': 'таск взят в работу' }" } }));
  assert.match(found, /feed kind \(ru\) "gate" is labelled "проверка" in the page and "итог проверки" in the specification/);
});

test('a feed kind the vocabulary lists and the page cannot return is reported, naming both files', () => {
  const found = messages(page({ logic: { FEED_KIND_ORDER: "['gate']" } }));
  assert.match(found, /vocabulary\.md lists the feed kinds \[gate, task-started\] and the page's FEED_KIND_ORDER is \[gate\]/);
  assert.match(found, /dashboard\.html/);
});

test('an unstamped kind the page lacks is reported', () => {
  const found = messages(page({ en: { FEED_UNSTAMPED: "{ accepted: 'a task accepted by review' }" } }));
  assert.match(found, /unstamped kind \(en\) "retry" has a label in the specification and none in the page/);
});

test('a check the page names differently in words is reported with both wordings', () => {
  const found = messages(page({ en: { GATE_NAME: "{ G1: 'the brief check', G2: 'the specification check' }" } }));
  assert.match(found, /check name \(en\) "G1" is labelled "the brief check" in the page and "the requirements check" in the specification/);
});

test('a page without the feed region is reported', () => {
  const found = messages(page({ regions: REGIONS.filter(id => id !== 'feed') }));
  assert.match(found, /no element with id "feed"/);
});

test('each label table logs which table it held and how many violations it found', (t) => {
  if (LEVELS[resolveLevel(process.env['LOG_LEVEL'])] > LEVELS.INFO) {
    t.skip('LOG_LEVEL hides INFO');
    return;
  }
  const lines: string[] = [];
  const write = t.mock.method(process.stderr, 'write', (chunk: string | Uint8Array) => {
    lines.push(String(chunk));
    return true;
  });
  try {
    checkDashboard(page({ ru: { FEED_KIND: "{ gate: 'проверка', 'task-started': 'таск взят в работу' }" } }), SPEC);
  } finally {
    write.mock.restore();
  }
  const info = (table: string, language: string): Record<string, unknown> => {
    const line = lines.find(text => text.startsWith('INFO [dashboard-integrity.')
      && text.includes(`"table":"${table}"`) && text.includes(`"language":"${language}"`));
    assert.ok(line, `no INFO line names the table ${table} (${language})`);
    return JSON.parse(line.slice(line.indexOf('{'))) as Record<string, unknown>;
  };
  assert.equal(info('FEED_KIND', 'ru')['violations'], 1);
  assert.equal(info('FEED_KIND', 'en')['violations'], 0);
  assert.equal(info('GATE_NAME', 'ru')['violations'], 0);
  assert.equal(info('CONDITION', 'ru')['violations'], 0);
});

/** The layout findings alone, for a page whose stylesheet one test bends. */
const layoutFindings = (html: string, spec: SpecSources = SPEC): Violation[] =>
  checkDashboard(html, spec).filter(v => v.check === 'layout');

/** The fixture stylesheet with one more rule before its end. */
const styleWith = (rule: string): string => STYLE.replace('</style>', `  ${rule}\n</style>`);

test('a width query the breakpoint table has no row for is reported, naming the width', () => {
  const found = layoutFindings(page({ style: styleWith('@media (min-width: 40rem) { h1 { margin: 0; } }') }));
  assert.equal(found.length, 1);
  assert.match(found[0]!.message, /min-width: 40rem.*the page and dashboard\.md › A Narrow Pane has no row for it/);
  assert.ok(found[0]!.line > 0, 'the finding points at the query\'s line');
});

test('a breakpoint row no width query uses is reported, naming the width', () => {
  const spec = { ...SPEC, 'dashboard.md': DASHBOARD.replace(
    '| \`62rem\` | the roomy padding and numbers |',
    '| \`62rem\` | the roomy padding and numbers |\n| \`80rem\` | a third column |') };
  const found = layoutFindings(page(), spec);
  assert.equal(found.length, 1);
  assert.match(found[0]!.message, /80rem.*in dashboard\.md › A Narrow Pane and no width query in the page uses it/);
});

test('a max-width query is reported, because the page is narrow-first', () => {
  const found = layoutFindings(page({ style: styleWith('@media (max-width: 62rem) { h1 { margin: 0; } }') }));
  assert.equal(found.length, 1);
  assert.match(found[0]!.message, /max-width: 62rem.*narrows.*write the narrow value as the base rule and the wide one under min-width/);
});

test('a range query that narrows is reported like max-width', () => {
  for (const prelude of ['(width < 62rem)', '(width <= 62rem)']) {
    const found = layoutFindings(page({ style: styleWith(`@media ${prelude} { h1 { margin: 0; } }`) }));
    assert.equal(found.length, 1, prelude);
    assert.match(found[0]!.message, /narrows/, prelude);
  }
});

test('a colour-scheme query is not a width query and is not reported', () => {
  const found = layoutFindings(page({ style: styleWith('@media (prefers-color-scheme: light) { h1 { margin: 0; } }') }));
  assert.deepEqual(found, []);
});

test('a specification without the breakpoint table is reported once, and nothing is compared to it', () => {
  const spec = { ...SPEC, 'dashboard.md': DASHBOARD.slice(0, DASHBOARD.indexOf('## A Narrow Pane')) };
  const found = layoutFindings(page({ style: styleWith('@media (min-width: 40rem) { h1 { margin: 0; } }') }), spec);
  assert.equal(found.length, 1);
  assert.match(found[0]!.message, /dashboard\.md has no table with columns Width and From there up/);
});

test('the layout check logs the two sets of breakpoints it compared', (t) => {
  if (LEVELS[resolveLevel(process.env['LOG_LEVEL'])] > LEVELS.INFO) {
    t.skip('LOG_LEVEL hides INFO');
    return;
  }
  const lines: string[] = [];
  const write = t.mock.method(process.stderr, 'write', (chunk: string | Uint8Array) => {
    lines.push(String(chunk));
    return true;
  });
  try {
    checkDashboard(page(), SPEC);
  } finally {
    write.mock.restore();
  }
  const line = lines.find(text => text.startsWith('INFO [dashboard-integrity.layout] breakpoints compared'));
  assert.ok(line, 'no INFO line from the layout check');
  const facts = JSON.parse(line.slice(line.indexOf('{'))) as Record<string, unknown>;
  assert.deepEqual(facts['page'], ['48rem', '62rem']);
  assert.deepEqual(facts['spec'], ['48rem', '62rem']);
});
