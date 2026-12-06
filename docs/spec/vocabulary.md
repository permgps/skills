# Vocabulary

One concept, one word. A second word for the same thing is how a person reads
the documentation and then finds nothing on screen that matches it.

These terms are what the user sees: in the chat, on the dashboard, and in the
final report. The documents in this directory are English; the strings below are
data being defined, and there are **two columns of them** because the прогон
speaks whichever language the user does. `Label` is Russian, `Label (en)` is
English, and [`dials.md`](dials.md) says which one a прогон is painting in.

**Neither column is generated from the other.** They are two label sets held to
one meaning, and each is held to its own list of words it may not use — the two
lists are different lists, for reasons stated where they are defined. A row with
one column filled and the other empty is a defect and is reported as one: a
half-translated screen is worse than an untranslated one, because the reader who
hits the gap cannot even guess what was meant.

## Core Terms

| Term | Term (en) | Means | Not to be called |
|---|---|---|---|
| прогон | run | The whole cycle, from the brief to acceptance | сборка, билд, сессия, запуск |
| Разработка | Development | The one stage where project code is written | сборка |
| таск | task | One unit of work, cut in the plan phase, handed whole to one субагент | задача, тикет, issue, стори |
| субагент | subagent | An agent the прогон hands one таск or one check to, which works in its own context and reports back | исполнитель, читатель, воркер, агент |
| бриф | brief | What the user originally asked for, in their own words | задача, ТЗ |
| Дополнения | Additions | What the user said about the бриф after it was frozen — the dated block at the end of `brief.md` | правки, уточнения |
| требование | requirement | One numbered line of the manifest, `R##` | пункт, пожелание |
| манифест | manifest | The numbered list of requirements | список требований, чеклист |
| приёмка | acceptance | The final check of the build against the manifest | тестирование, проверка |

The distinction that carries the most weight is **прогон** versus
**Разработка**. One word for both the whole and one of its parts breaks the
report and the dashboard at the same time: "прогон прервался" and "разработка
прервалась" must be able to mean different things.

The second is **бриф** versus **таск**. The user states a бриф; the system cuts
таски. Calling both "задача" makes it impossible to say which one a gate failed
against, so "задача" is banned outright rather than assigned to either.

## Stage Labels

Exactly one word per stage in each language. These are the only stage names the
user ever sees — the ids in `phases.md` are internal and never displayed, which
is why `Label (en)` is a separate column rather than the id capitalised.

| Stage id | Label | Label (en) |
|---|---|---|
| preflight | Подготовка | Setup |
| manifest | Требования | Requirements |
| briefing | Брифинг | Briefing |
| spec | Спецификация | Specification |
| plan | План | Plan |
| build | Разработка | Development |
| review | Ревью | Review |
| acceptance | Приёмка | Acceptance |

`build` is labelled `Development` and never `Build`. The word `build` is a
banned synonym in English for the same reason `сборка` is in Russian: it is what
half the trade calls the whole прогон, and one word for the whole and for one of
its stages breaks the отчёт and the dashboard at once.

## Value Labels

Every other word the user sees. The state stores value ids; the dashboard, the
chat and the отчёт resolve them here at render time, for the same reason stage
labels are not stored: a wording change must never require a state migration.

**Both label columns are the enforcement surface.**
`scripts/validate/spec-integrity.ts` scans every table carrying `Label` against
the Russian banned list and every table carrying `Label (en)` against the
English one, so a status accidentally called "задача" — or one called a
"ticket" — fails the build exactly like a stage would. A row that fills one
column and leaves the other empty is reported too, because a language cannot be
half-supported.

| Field | Value | Label | Label (en) |
|---|---|---|---|
| `stages[].status` | `pending` | Ожидает | Waiting |
| `stages[].status` | `active` | Идёт | Running |
| `stages[].status` | `done` | Готово | Done |
| `stages[].status` | `failed` | Сбой | Stopped |
| `stages[].status` | `skipped` | Пропущен | Skipped |
| `tasks[].status` | `queued` | В очереди | Queued |
| `tasks[].status` | `running` | В работе | In progress |
| `tasks[].status` | `review` | На ревью | In review |
| `tasks[].status` | `repair` | На исправлении | In repair |
| `tasks[].status` | `done` | Готов | Finished |
| `tasks[].status` | `failed` | Упал | Failed |
| `requirements[].status` | `open` | Открыто | Open |
| `requirements[].status` | `in-spec` | В спецификации | In the specification |
| `requirements[].status` | `deferred` | Отложено | Deferred |
| `requirements[].status` | `dropped` | Снято | Dropped |
| `requirements[].status` | `placeholder` | Заглушка | Placeholder |
| `gates[].status` | `pending` | Ожидает | Waiting |
| `gates[].status` | `passed` | Пройден | Passed |
| `gates[].status` | `failed` | Провален | Not passed |
| `mode` | `full` | Полный | Full |
| `mode` | `semi` | Полуавтомат | Semi |
| `mode` | `interview` | Интервью | Interview |
| `mode` | `manual` | Ручной | Manual |
| `depth` | `strict` | Строгая | Strict |
| `depth` | `normal` | Обычная | Normal |
| `depth` | `deep` | Глубокая | Deep |
| `explain` | `plain` | Простые | Plain |
| `explain` | `normal` | Обычные | Normal |
| `verification.strategyReviews[].decision` | `change_strategy` | Сменить подход | Change approach |
| `verification.strategyReviews[].decision` | `stop_incomplete` | Остановить | Stop |
| `verification.strategyReviews[].decision` | `request_limit` | Запросить попытки | Ask for more attempts |
| `verification.repairAttempts[].outcome` | `repaired` | Исправлено | Repaired |
| `verification.repairAttempts[].outcome` | `defect_verified` | Исправление подтверждено | Fix verified |
| `verification.repairAttempts[].outcome` | `still_failing` | Всё ещё не проходит | Still failing |
| `verification.repairAttempts[].outcome` | `unavailable` | Не удалось проверить | Could not be checked |
| `verification.repairAttempts[].outcome` | `prerequisite_blocked` | Ждёт другой таск | Waiting on another task |
| `verification.readiness[].probes[].result` | `passed` | Пройдена | Passed |
| `verification.readiness[].probes[].result` | `setup_failed` | Ошибка настройки | Setup failed |
| `verification.readiness[].probes[].result` | `unavailable` | Недоступна | Unavailable |
| `verification.readiness[].probes[].result` | `not_applicable` | Не нужна | Not needed |
| `oneWay[].kind` | `deleted` | Удаления | Deletions |
| `oneWay[].kind` | `renamed` | Переименования | Renames |
| `oneWay[].kind` | `migration` | Миграции | Migrations |
| `oneWay[].kind` | `dependency-major` | Крупные обновления зависимостей | Major dependency upgrades |
| `verification.checks[].result` | `not_run` | Не запускалась | Not run |
| `verification.checks[].result` | `passed` | Пройдена | Passed |
| `verification.checks[].result` | `failed` | Не прошла | Did not pass |
| `verification.checks[].result` | `unavailable` | Недоступна | Unavailable |
| `verification.checks[].result` | `stale` | Устарела | Out of date |
| `verification.executions[].failureCause` | `product` | Ошибка в продукте | Fault in the product |
| `verification.executions[].failureCause` | `test` | Ошибка в тесте | Fault in the test |
| `verification.executions[].failureCause` | `setup` | Ошибка настройки | Setup failed |
| `verification.executions[].failureCause` | `unavailable_capability` | Нечем проверить | No way to check |
| `verification.defects[].causeClass` | `product` | Продукт | Product |
| `verification.defects[].causeClass` | `test` | Тест | Test |
| `verification.defects[].causeClass` | `contract` | Контракт | Contract |
| `verification.defects[].causeClass` | `evidence` | Доказательства | Evidence |
| `verification.defects[].causeClass` | `environment` | Окружение | Environment |
| `verification.defects[].status` | `open` | Открыт | Open |
| `verification.defects[].status` | `verified` | Подтверждён | Verified |
| `verification.defects[].status` | `superseded` | Заменён | Superseded |
| `verification.acceptanceRounds[].requirementResults` | `passed` | Прошло проверку | Passed the check |
| `verification.acceptanceRounds[].requirementResults` | `failed` | Не прошло проверку | Did not pass the check |
| `verification.acceptanceRounds[].requirementResults` | `incomplete` | Не проверено до конца | Not fully checked |

`repaired` is a verification 1–2 outcome. Verification 3 no longer writes it,
and it keeps its label so that a historical state still reads.

`Готово` and `Готов` differ because one describes a stage and the other a таск,
and Russian will not let one form serve both without reading as a mistake. They
are two labels for two fields, not a synonym pair.

`Сбой` and `Упал` are the same distinction: a stage fails on something the user
has to resolve, a таск fails after its retries are spent. One word for both would
make «сбой» mean either «прогон остановился» or «один таск из шести не вышел».

**English keeps both distinctions, and it did not have to.** Nothing in the
language forces `Done` and `Finished` apart, or `Stopped` and `Failed` — one
word would have been grammatical in each pair. They are kept apart because the
distinction is about the прогон and not about Russian: a stage that stopped is
the whole run waiting for the user, and a таск that failed is one таск of six
that spent its retries. A column that collapsed them would say, in English only,
something the Russian column is careful not to say.

`Обычная` and `Обычные` are two labels for two fields — the depth and the
register — and Russian gives them different forms because they agree with
different nouns. On screen neither is ever shown bare: the register's chip reads
«Объяснения: Простые», so the two can never be read as one setting stated twice.

## Screen Labels

The words the dashboard shows that are not the value of any field. They are
named here for the same reason the value labels are: the page must not invent a
term, and a term with two homes drifts.

| Label | Label (en) | What it names |
|---|---|---|
| Что происходит | What is happening | The band at the top of the page: the прогон's condition, the bar, one sentence about the таски, the таски in flight and the strip of stages |
| Прогресс проекта | Project progress | The bar in the header band: the share of the whole прогон travelled — stages weighted by how long they take, the build subdivided by how far its таски have got |
| Покрытие брифа | Brief coverage | The share of live требования that reached the specification, as a line under G2 in Гейты. A different number from прогресс on purpose: one measures the road, the other the value |
| Рабочее время | Time worked | Time the прогон has been worked on |
| Осталось | Remaining | The estimate, always a range, of the remaining таски and the review and acceptance still ahead, and only once enough таски have finished to build it from |
| Таски | Tasks | How many таски are accepted out of how many were cut, with one square per таск |
| Допущения | Assumptions | Decisions the прогон made for the user because nobody was asked |
| Переменные | Variables | Environment variables the build needs and nobody has filled — names only, never values |
| Тесты | Tests | The last suite, and the таск it ran after |
| Требования | Requirements | Live требования built, in progress and deferred |
| Этапы | Stages | The stage timeline |
| Ход разработки | Development progress | The таски as they are being built, grouped by волна |
| Волна | Wave | One layer of the plan — the таски that may run at the same time |
| Критический путь | Critical path | The longest remaining chain of blocked таски, which is what the estimate is measured along |
| Календарных | Calendar | Wall-clock time from the start, pauses included — shown beside Рабочее время, never instead of it |
| Объяснения | Wording | Which register the прогон is speaking in — the label that keeps `Обычные` from being read as the depth's `Обычная` |
| Вне контракта | Off-contract | Таски whose status is not one the contract defines — counted, shown as written, and worth nothing on the bar |
| Гейты | Checks | The four checks of the прогон, each after its own stage |
| Дефекты | Defects | Contract 6: a таск's verified and open defects, beside its status word. A verified defect closes no таск |
| Попытки исправления | Repair attempts | Contract 6: repair attempts used out of the total limit, on the Таски card |
| Решение по стратегии | Strategy decision | Contract 6: the latest strategy review's decision, beside the repair attempts |
| Готовность к проверке | Readiness | Contract 6: whether the current candidate's latest readiness record passed, failed in setup, or lacks a capability, with the probe kinds that did not pass |
| Ваш ход | Your move | What only the user can settle, gathered in one region |
| Лента | Feed | What just happened, newest first, each event read from a stamp the state carries |
| Заглушки | Placeholders | Visible stand-ins for facts only the user has — prices, addresses, texts |
| Обещано доделать | Promised work | Work the прогон promised and has not finished — contract 4 and later |
| Необратимые изменения | One-way changes | Inward changes the user should know about before building on top: deletions, renames, migrations, major upgrades |
| Причина остановки | Why it stopped | The reason a прогон stopped without full verification, as the прогон wrote it |
| Отчёт | Report | Where a closed прогон's отчёт is, as a path the page names under the header and never opens |
| Принятые исключения | Accepted exceptions | Under the header of a прогон closed with exceptions: up to three findings or obligations the user accepted and that are still outstanding, each with its требование ids |
| и ещё | and more | After the accepted exceptions: how many more there are than the three named |
| Принято вашими словами | Accepted in your words | The words with which the user accepted the exceptions, quoted whole from the latest decision that covers one — not the words a требование came from, which are «Вашими словами» |
| последнее из | the latest of | Beside «Принято вашими словами» when more than one decision accepted an outstanding exception: «(последнее из N решений)» |
| Метка прогона | Run claim | The short token a chat writes when it takes the прогон, shown only when the прогон has gone quiet for too long |
| Вашими словами | In your words | The user's own words a требование came from, quoted in the language they were said in |
| Как проверено | How it was checked | The checks behind one требование, each with its result |
| Открытые замечания | Open findings | Findings against one требование that are not yet resolved |
| Таски требования | Tasks for it | The таски that name one требование |
| Не покрыто тасками | No task covers it | A live требование no таск names |
| Услышано, но не взято | Heard, not taken | The user's words the manifest phase classified as context rather than a требование, each with its reason |
| Сверх запрошенного | Beyond the ask | What the прогон delivered that nobody asked for |
| Файлы | Files | What a таск delivered, as paths |
| Зона таска | Owned area | The part of the boundary map one таск owns |
| Сохранено в истории | Saved in history | The project-history entries a таск landed in, as short hashes |
| Передачи свежему субагенту | Passed to a fresh subagent | Times a таск outgrew a context and was relayed — not a defect |
| Заходы в ремонт | Trips to repair | Times a таск went through the repair phase |
| Перезапуски | Restarts | Times a таск was started again from scratch |
| лимит поднят вами | limit raised by you | The note after a таск's restarts once the user let a failed таск fly again: «3 из 4» counts them against the ceiling the user raised, never against a reset counter |
| Служит требованиям | Serves | The требования one таск names |
| Ждёт тасков | Waits for | The таски one таск is blocked by |
| На критическом пути | On the critical path | The marker on a таск that sits on the chain the estimate is measured along |
| Ждёт вашего ответа | Waiting for your reply | The notice that replaces the silence line while the прогон is stopped on a question |
| Сейчас от вас ничего не ждут | Nothing is waiting on you right now | The one muted line of an empty Ваш ход |
| Пока ничего не произошло | Nothing has happened yet | The one muted line of an empty Лента |
| Вид не распознан | Kind not recognised | The group of one-way changes whose kind the contract does not define, kept as written |
| Показать ещё | Show more | The press that opens a folded group, with the number of lines behind it |
| Свернуть | Fold | The press that folds an opened group again |
| Фильтр требований | Filter the requirements | The group of chips over the requirement list, as a screen reader names it |
| Все | All | The chip that shows every требование, with their count; the other chips add up to it |
| Показать все | Show all | The press under the requirement list, with the count of the chosen chip — the whole group, not the part still hidden |
| В этой группе требований нет | No requirements in this group | The one muted line of a chosen chip that holds nothing |
| Причина | Reason | The muted line under a deferred, placeholder or dropped требование: its `reason`, as the прогон wrote it |
| G1 | G1 | The gate after брифинг, shown as a row of Гейты |
| G2 | G2 | The gate after спецификация |
| G3 | G3 | The gate after план |
| G4 | G4 | The gate at приёмка |

**«Гейты» is `Checks` in English and not `Gates`, and that asymmetry is
deliberate.** The Russian label is a borrowed word that a non-programmer cannot
read, so `plain` needs the exemption below to keep it on screen at all —
decision 2, and the `i` beside the block is what teaches it. English has an
ordinary word for the thing, so it takes the ordinary word, and `gate` stays on
the English shorthand list with **no** exemption to soften it. A language that
already owns the plain word does not need to be taught the trade's one.

**The build block is «Ход разработки», never «Ход сборки».** `сборка` is banned
below, and the stage it shows is called `Разработка`, so the block is named after
the stage rather than after the activity.

`Осталось` is a range and says so. A single wall-clock number would be a
fabrication dressed as a measurement; a range built from таски that already
finished is neither. Its caption says what it covers: «с ревью и приёмкой»
while both stages are ahead, the one stage left once the other is behind, and
«Осталось закрыть прогон» when only the closing is.

## Run Condition

The word the header band says about the прогон. No field holds it: the page
derives it from `lifecycle`, `outcome`, `interruptedAt`, `awaiting` and
`stages[]`, by the rule in [`dashboard.md`](dashboard.md) › *The Header Says
What Is Happening*. The rows are in the order the page lists them, and
`npm run dashboard` holds the page's words and that order to this table.

| Condition | Label | Label (en) | When |
|---|---|---|---|
| `working` | Идёт работа | Working | Anything not below — including a chat that has gone silent, which the page cannot tell from a busy one |
| `waiting` | Ждёт вас | Waiting for you | The прогон is stopped on a question to the user; this outranks a failed стадия |
| `finished` | Завершён | Finished | The прогон closed with `completed` or `closed_with_exceptions`, or an old one wrote `finishedAt`. It says closed and never verified: whether the work was verified is the run notice's sentence. A closed run shows its result line in this colour; one closed `closed_with_exceptions` shows the word, border and result line in the warning colour instead, with its accepted exceptions under the result |
| `failed` | Сбой | Failed | The прогон closed as `stopped_incomplete`, was interrupted, or a стадия failed with nobody asked. A closed run shows its result line in this colour |

## Requirement Progress

Where a live требование stands, as the Требования card counts it. No field
holds it: the page derives it from `requirements[]` and `tasks[]`, by the
table in [`dashboard.md`](dashboard.md) › *Four Cards* (rows P2–P6, grouped
here as three buckets). The rows are in the order the page lists them, and
`npm run dashboard` holds the page's words and that order to this table.

| Progress | Label | Label (en) | When |
|---|---|---|---|
| `built` | Построено | Built | Not deferred, and every таск naming it is done. Never verified; the card says Прошло проверку only once the current finished-work check passed |
| `in-progress` | В работе | In progress | Not deferred, and no таск names it, or one that does is running, in review, in repair, queued, failed or off-contract |
| `deferred` | Отложено | Deferred | The user put it off. Live, so it counts in the denominator, but never built |

The requirement list's filter uses these three words for its chips, beside
«Все» from *Screen Labels* and the status word «Снято» from *Value Labels* —
[`dashboard.md`](dashboard.md) › *Your Words, Filtered*.

## Feed

The words of the «Лента» region. No field holds them: the page derives every
event from a stamp the state already carries, by the rule in
[`dashboard.md`](dashboard.md) › *A Feed Derived From The State*. Each table is
in the order the page lists its keys — `FEED_KIND_ORDER`,
`FEED_UNSTAMPED_ORDER` and `GATE_ORDER` — and `npm run dashboard` holds the
page's words and those orders to these tables.

The kinds of event, in the order they happen at one instant. The region's `i`
names them.

| Kind | Label | Label (en) |
|---|---|---|
| `gate` | итог проверки | a check's result |
| `repair-attempt` | попытка исправления | a repair attempt |
| `task-handed-in` | таск сдан на ревью | a task handed in to review |
| `stage-started` | начало этапа | a stage started |
| `task-started` | таск взят в работу | a task started |

What happens in a прогон and is never in the feed, because it leaves no stamp.
The `i` names these too, so their absence reads as a rule rather than a gap.

| Unstamped | Label | Label (en) |
|---|---|---|
| `accepted` | таск принят ревью | a task accepted by review |
| `sent-back` | таск отправлен на исправление | a task sent back for repair |
| `retry` | перезапуск таска | a task restarted |
| `handoff` | передача таска свежему субагенту | a task passed to a fresh subagent |

The four checks named in words. The feed's lines use them in both registers,
and the plain register uses them alone, since G1–G4 are shorthand there
(*Plain Words* below).

| Gate | Label | Label (en) |
|---|---|---|
| `G1` | проверка требований | the requirements check |
| `G2` | проверка спецификации | the specification check |
| `G3` | проверка плана | the plan check |
| `G4` | проверка готовой работы | the finished-work check |

## Plain Words

The register ([`dials.md`](dials.md)) has two values. In `normal` the terms above
are used as they stand. In `plain` two further rules hold, and they pull in
opposite directions on purpose.

**A term defined above stays.** The plain register does not rename прогон to
«процесс» or таск to «шаг». One concept, one word is the rule this document
opens with, and a register that renamed things would leave the user reading a
screen whose words appear nowhere in what they were told. What `plain` adds is
**one clause of explanation the first time a term appears**, in the same
sentence — «таск — это один кусок работы, который делает один субагент».
Once, and then never again in that прогон: a term re-explained every time reads
as a tool that does not remember it already said it.

**Shorthand goes.** The words below are not terms of this specification. They
are the trade's own abbreviations, and no gloss redeems them for a reader who
has never built software. In `plain` they may not appear at all — not
explained, not in brackets, not once.

| Shorthand | Say instead |
|---|---|
| G1, G2, G3, G4 | name the check in words: «проверка требований», «проверка спецификации», «проверка плана», «проверка готовой работы» |
| гейт, гейты | проверка |
| спека, спек | спецификация |
| коммит | сохранение в истории проекта |
| репозиторий | папка проекта с историей изменений |
| ворктри | отдельная копия проекта |
| слаг | короткое имя латинскими буквами |
| стейт | состояние прогона |
| валидатор | проверка |
| артефакт | файл, который делает прогон |
| деплой | публикация |
| рантайм | во время работы |
| парсинг | чтение файла |
| медиана | серединное значение |
| хендофф | передача таска свежему субагенту |
| хэш, хеш | короткий номер сохранения в истории проекта |
| токен | метка |

The `Shorthand` column holds the words themselves, comma-separated where a
family shares one replacement. It is read by a checker, so a word added here
starts being enforced in the same change.

### The English List, Derived Anew

**The list below is not a translation of the one above, and translating either
into the other would produce the wrong list.** The two were derived from
different questions, and this paragraph exists so that nobody later "fixes" the
asymmetry.

«гейт», «спека», «ворктри», «слаг», «стейт» are banned above because they are
**not Russian words at all**. They are English ones written in Cyrillic, they
mean nothing to a reader who has never built software, and they are easy to
catch precisely because they look foreign on the page.

`gate`, `state`, `commit`, `repo` are banned below for the opposite reason. They
are ordinary English words a child knows, wearing a second, technical sense that
the reader will not have. Nothing looks foreign, nothing stands out, and the
sentence reads perfectly while meaning something else — which makes the English
list **harder** to enforce, not easier.

| Shorthand (en) | Say instead (en) |
|---|---|
| G1, G2, G3, G4 | name the check in words: the requirements check, the specification check, the plan check, the finished-work check |
| gate, gates | check |
| commit, commits | a saved step in the project's history |
| repo, repos, repository, repositories | the project folder with its history |
| worktree, worktrees | a separate copy of the project |
| slug, slugs | a short name in Latin letters |
| state | how far the run has got |
| validator, validators | check |
| artifact, artifacts | a file the run makes |
| deploy, deployment | publishing |
| runtime | while it is running |
| parse, parsing | reading a file |
| median | middle value |
| handoff, handoffs | passing a task to a fresh worker |
| hash, hashes | the short number of a saved step |
| token, tokens | mark |

**The slug and the run's directory are two names, not one.** Since contract 7
the slug is only the short name; the folder the run writes into is the state's
`dir` — the day the run started, then the slug, then `--wip` while it is in
progress. A sentence for the user that points at that folder names it by its
date and short name, says «still in progress» rather than `--wip`, and never
spells either `slug` or `dir`.

**The two lists are also matched differently, and that is not an oversight.**
The Russian list is matched as a substring, because Russian inflects: «гейта»,
«гейтом» and «гейты» all have to fail, and one entry catching all of them is why
a bare stem is enough. English does not inflect that way, and matching it as a
substring would ban the innocent word that contains the guilty one — `spec`
inside `specification`, `state` inside `statement`, `gate` inside `mitigate`. So
the English list is matched **on word boundaries**, which is why a plural that
matters is written out as its own entry above rather than left to a stem.

`spec` is absent for exactly that reason: the word it would be replaced by
contains it, so the entry could never be both enforced and satisfied. What is
banned is the abbreviation used as a noun in the chat, and the rule for that
lives in the bundle's `SKILL.md` with the rest of what nothing checks.

**A label defined above is exempt, in its exact form and nowhere else.** The
screen says «Гейты» and numbers the rows `G1`…`G4` in both registers — that is
decision 2, and it is what keeps the documentation and the screen saying one
word. The `i` beside such a block is the thing that teaches it, and a popover
forbidden from naming what the reader just clicked on cannot. So «Блок „Гейты“ —
это четыре проверки» is allowed and «после гейта» is not, in the same sentence.
The checker removes every defined label from a plain string before it looks for
shorthand, which is exactly this rule and no wider.

**The chat has no such exemption**, and the rule for it in the bundle's
`SKILL.md` is absolute: say «проверка спецификации», never `G2`. Nothing is on
screen beside a sentence in the chat, so there is nothing there for a label to
connect to.

**The boundary between the two rules is where this is easiest to get wrong.**
`Заглушка`, `Волна`, `Ваш ход` and `Критический путь` are **labels**, defined in
the tables above. They stay on the screen in both registers, and `plain`
explains each of them once. `спека`, `коммит` and `стейт` appear in none of
those tables — they are not labels, they are shorthand, and this section
removes them.

### What Is Checked And What Is Not

`scripts/validate/dashboard-integrity.ts` reads the `Shorthand` column and holds
every plain string the dashboard ships against it. That is every plain sentence
this repository can see.

**Where a string lives decides which rule it lives under.** The normal-register
explanations are not scanned and may use the trade's words freely. The plain
explanations are read as source, because a branch never taken still ships. The
map of sentences the view composes is read as source too — and it is shared by
both registers, so **every branch of it must be safe for the plain reader**,
including the branch only `normal` reaches. Wording that genuinely has to differ
between the registers lives in a function the checker **calls** with each
register instead, which is how the silence notice and the folded findings line
are reached. A page that stops exporting one of those is reported rather than
skipped: a check silently not running and a check that passes look the same from
outside. The chat is composed at run time by the прогон itself;
no checker reads a word of it, and it is governed by the rule in the bundle's
`SKILL.md` instead.

The two guarantees are not equal. The difference is written down here rather
than left to be discovered by a user who was promised plain words and was shown
`G2`.

## Verification and Closure Wording

Use separate language for activity and verified conformance in every register.
A stage or task may be done while G4 is failed or pending. For contract-4 runs,
the dashboard says “Verified completed” / “Подтверждено выполнено” only for
`lifecycle: closed`, `outcome: completed`, and current passing G4. It says
“Closed with accepted exceptions” / “Закрыто с принятыми исключениями” for
`closed_with_exceptions`, retaining failed and incomplete counts. It says
“Stopped without full verification” / “Остановлено без полного подтверждения”
for `stopped_incomplete`. Active runs name current G4 and failed/incomplete
counts without a delivery claim. Historical runs say verification was not
established and still show their original G4, including a failed gate.

The requirements region continues to show planning statuses, then adds derived
verification results by requirement ID. A 100% activity bar never changes the
closure wording. A rejected candidate displays its revision and validation
reason while the previous valid snapshot is hidden from success presentation.

## Banned Synonyms

| Banned | Use instead |
|---|---|
| сборк | прогон |
| билд | прогон |
| задач | таск |
| тикет | таск |
| issue | таск |
| ТЗ | бриф |
| исполнител | субагент |
| читател | субагент |

A banned word may not appear in any label defined anywhere in this
specification. `scripts/validate/spec-integrity.ts` enforces this against every
`Label` column, which is why the labels above are the enforcement surface rather
than a style suggestion. `scripts/validate/dashboard-integrity.ts` holds the
dashboard's own explanations to the same list, in **both** registers — a banned
word is not shorthand a plain reader is spared and a normal reader is allowed,
it is a second name for something already named here, and the reader who meets
it has no way to know the two are the same thing.

**The `Banned` column holds stems, not whole words**, for the reason the English
list is matched differently: Russian inflects, the column is matched as a
substring, and a row reading «читатель» would let «читателя» through in the very
sentence it was written to catch. So the row reads «читател» and every ending is
caught by the one entry. The `Use instead` column is prose for a human and
carries the whole word.

**«исполнитель» and «читатель» are banned on the screen and in the chat, and
nowhere else.** The specification's own `executor` and `independent reader` —
the prompt files, the phase files, the ids they pass around — keep those names.
They are internal English identifiers the user never reads, and the Russian word
the user *does* read is allowed to differ from them. This paragraph is here so
that the next reader finds the asymmetry recorded rather than mistaking it for a
rename someone left half-finished.

### Banned Synonyms (en)

The same question asked of English, which is why this list — unlike the two
shorthand lists — really is the Russian one asked again rather than a different
rule. Every entry is a word the trade uses for a thing that already has a name
here.

| Banned (en) | Use instead (en) |
|---|---|
| session | run |
| build | run |
| ticket | task |
| issue | task |
| job | task |

Held against every `Label (en)` column, on word boundaries, for the reason given
under *Plain Words*: `build` must fail and `rebuilt` must not.

## Scope Projection Labels

These labels use the same plain wording in both registers. Fractions always
include the denominator; unknown/empty scope never supplies a percentage.

| Meaning | Russian | English |
|---|---|---|
| Frozen requested scope | Исходный объём | Original scope |
| Authorized current scope | Текущий объём | Current scope |
| Missing baseline/evidence | не установлено | not established |
| Empty scope | не применимо | not applicable |
| Scope additions | Добавлено | Added |
| Authorized deferrals | Отложено | Deferred |
| Withdrawals | Удалено | Dropped |
| Changed original expectations | Изменено | Changed |
| Residual accepted defects | Принятые исключения | Accepted exceptions |
