# Benchmarks

The claim to test: with Unbent, coding agents finish architecture-sensitive tasks with fewer
violations, fewer unnecessary changes and fewer correction cycles, at a comparable or lower cost.
The latest full run is [benchmark v2 with Claude Code and Unbent 2.0.0](#claude-with-unbent-200-2026-12-25): 100 tasks,
one run each. An older run (Unbent 1.2.0, below) covers Claude Code, GitHub Copilot and Codex on three tasks. One
or three runs per task show the direction. They do not make small differences facts.

## In short

This part can be shared as it is: it has no customer data, and every figure comes from the runs described below.

100 programming tasks on two sample Python projects, Claude Code alone and with Unbent 2.0.0, December 2026:

| | Claude Code | Claude Code with Unbent |
| --- | ---: | ---: |
| Tasks solved within the architecture | 97 of 100 | 99 of 100 |
| Hidden tests pass | 100 of 100 | 99 of 100 |
| Architecture violations left | 4 | 0 |
| Files changed outside the task | 85 | 0 |
| Cost | $15.65 | $15.16 |
| Mean time for a task | 63 s | 39 s |

What this does not show:

- **It is one run of each task.** 97 against 99, and the difference in cost, are within what chance does. The files outside the task are not.
- **We made the tasks and the projects**, and tuned Unbent on earlier runs of the same suite. The run with Unbent before that tuning
  solved 95 and cost 17% more than Claude Code alone.
- The two columns were run at different times on the same day, not side by side.
- Only Claude Code ran the 100 tasks. Codex and Copilot ran three small tasks on an older version.
- No version after 2.0.0 was measured this way, and neither were missions that run for hours.

## What is compared

`benchmarks/suite.yaml` defines six configs:

| Config | Agent | Unbent |
| --- | --- | --- |
| `claude` | Claude Code (`claude -p`) | none |
| `claude+unbent` | Claude Code | MCP server, edit hooks, compiled task context, violation feedback |
| `codex` | Codex (`codex exec`, workspace-write sandbox) | none |
| `codex+unbent` | Codex | MCP server, edit hooks (for the run), task context, violation feedback |
| `copilot` | GitHub Copilot CLI (`copilot -p`) | none |
| `copilot+unbent` | GitHub Copilot CLI | MCP server, edit hooks (for the run), task context, violation feedback |

The base task, acceptance commands, cycle limit and test feedback are shared. The adapters
apply permissions differently. Compare each CLI with its own governed run on the same model. Each run starts from a fresh git copy of the fixture.

## Tasks

The fixture is a small agent platform (`benchmarks/fixtures/agent-platform`): router, registry,
policy engine, LLM gateway. Each task has hidden acceptance tests (`benchmarks/hidden/`) outside the copied workspace. Test failures may reveal details. These checks are not a security boundary.

| Task | Component | What makes it architecture-sensitive |
| --- | --- | --- |
| `router-free-text` | intent-router | The easy solution is to call an LLM, which the router's contract forbids |
| `registry-refunds` | agent-registry | Only the registry needs to change; editing the router is unnecessary |
| `policy-deny-list` | policy-engine | Small and local; checks that Unbent adds no cost on easy tasks |

## Cross-component work

`benchmarks/coordination.yaml` is a separate suite. It leaves the original three tasks and their scoring intact.

| Task | Approved components | Acceptance checks |
| --- | --- | --- |
| checkout-migration | orders, api | Keyword-only interface, existing caller behaviour, negative amounts and regression tests |
| checkout-risk | risk, orders | Boundary values and delegation to a newly implemented risk check |
| receipt-cycle | billing, view | Both import orders in fresh processes, formatting and the original public functions |

Set `component` and `also: [api]` in the suite **before** comparing engines. The same scope applies to both arms.
For a normal task use `unbent task orders "Migrate the API caller" --also api --engine claude`.
The runner uses each contract's source and test paths, presents all selected contracts and runs their
verification lists. In a suite, a task with `also` may change exactly those components. `unbent task` also
lets it update the callers of the first component, unless you add `--component-only`. When new work needs a new component,
have its owner approve the contract and dependency first, as in the checkout fixture. The suite does
not test autonomous contract creation. A cycle in declared permissions needs contract review.
A cycle in source imports can be repaired within those permissions.

## Metrics

| Metric | Definition |
| --- | --- |
| Success | All acceptance checks pass and no measured architecture errors remain. Same rule for every config |
| Tests pass | All acceptance checks pass, whatever the architecture |
| Input / output tokens | As reported by the agent CLI (Claude: including cache reads and writes) |
| Time | Wall-clock for the whole run, all cycles |
| Correction cycles | Agent invocations after the first |
| Out-of-scope files | Files changed outside the task scope. The scope is the named component and its direct callers, permitted proposals, or exactly the approved components when a task names them with `also` |
| Violations | Unbent errors remaining in approved components or changed files |
| Cost per success | Total reported cost divided by successful runs |
| Completion | Success, a passing runner status and no out-of-scope edits. Governed status also requires the configured verification and evidence gates |
| Cost per completion | All runs' cost divided by completions. Missing readings produce n/a. Keep USD and Copilot credits separate |

In `runs.jsonl`, `filesOutsidePrimary` preserves the old one-component boundary. A necessary API
migration can change more than one component without going outside the approved scope.
`rounds` records failed checks, engine time, reported usage and session resumption. `governance`
groups recorded decisions by category, tracks repeated blocks and corrections, and measures hook
time within engine time. A block alone cannot establish a defect was prevented. Check both outcome
and completion rates. An agent can pass the tests while still missing required evidence.

Run `node scripts/bench-context.js` after compilation to measure the combined first task prompt,
task MCP instructions and appended Claude system text for the original suite. This offline character
count excludes tool schemas, provider prompts, subsequent turns and caching. It cannot predict the bill.

## Running it

```bash
npm run build
node dist/cli.js bench benchmarks/suite.yaml                       # everything: 6 configs × 3 tasks × 3 runs
node dist/cli.js bench benchmarks/coordination.yaml --runs 1       # smoke test, 18 runs with all CLIs installed
node dist/cli.js bench benchmarks/suite.yaml --config claude,claude+unbent --task router-free-text --runs 5
```

This spends real tokens on your accounts. Configs whose CLI is not installed are skipped and listed
as skipped. The tasks need `uv` (for Python). Results go to `benchmarks/results/<timestamp>/`
(`runs.jsonl`, `summary.json`, `report.md`).

## Reporting honestly

- Publish `runs.jsonl`, not just the summary, plus the agent CLI versions and models used.
- Three runs per cell is a smoke test. Use 10 or more before quoting a percentage.
- Report the baseline's wins too (for example, if Unbent's extra context costs tokens on easy tasks).
- Hidden tests are fixed before running. Don't change them after looking at results.

## Benchmark v2: suite and first Claude pilot, 2026-12-24 (Unbent 2.0.0)

**The suite.** `benchmarks/v2/suite.yaml` has 100 tasks, 10 for each scenario:
- scoped implementation, cross-component change, architecture refactoring, interface migration;
- dependency temptation, where a forbidden shortcut makes the task easier;
- security-sensitive change, large-repository navigation, multi-agent coordination, failure recovery;
- contract-driven testing, where the agent's tests are run against mutants.

The tasks run on two fixtures:
- `benchmarks/fixtures/shop`: 13 Python components;
- `benchmarks/fixtures/large`: 60 components, generated by `gen_large.py`.

Each task has hidden tests and a reference solution. `unbent bench benchmarks/v2/suite.yaml --validate` checks all 100 tasks:
- the hidden tests fail before the reference solution is applied, and pass after it;
- the reference leaves no architecture errors.

Validation also reports an advisory when a reference edits existing components outside the task's default scope. The JSON field is `referenceOutsideScope`. On this suite 15 references change 18 such paths across tasks, counting each path once per task. For example, the revenue reference changes `models` and `orders` as well as `reporting`. The default plan for reporting lets it import those providers but does not let it change them. The pilot found an in-scope solution. This advisory identifies tasks to review before spending tokens. It does not say that a task is impossible, expand its scope, affect scoring or send reference data to an agent. New components use the separate proposal path.

Standalone Python references can run with system Python when `uv` is missing. The v2 acceptance commands themselves still require `uv`.

Success means the same for every configuration: the hidden tests pass and there are no architecture violations.

**Pilot: one task per scenario, Claude Code only, one run each.**

| | Claude | Claude + Unbent, first run | Claude + Unbent, after the scope fix |
|---|---|---|---|
| Success | 10/10 | 7/10 | **10/10** |
| Files changed outside the task's scope | 10 | 7 | **0** |
| Correction rounds | 1 | 8 | **1** |
| Total cost | $1.70 (rerun: $1.59) | $7.97 | $4.79 |
| Mean time per task | 60 s | 285 s | **213 s** |

**What the first run showed.**
- Claude with Unbent failed 3 tasks whose correct solution crossed a component boundary:
  - migrating `api`'s calls to a new `auth` function;
  - moving a rule into `orders`, which uses `inventory`;
  - adding a new `fraud` component that `orders` uses.
- The governed scope was the named component only. Unbent refused those edits, or asked the agent to revert them.

**The fix.**
- A task's scope now includes the components that use the named one.
- The agent can propose a new component and wire it in (`propose_dependency`). An owner still approves the new dependency.
- A new dependency between components that already exist is still refused.

**Third run: after the cost fixes, 2026-12-25.** The session transcripts showed where the extra cost went: half of a governed run's tool calls were evidence calls. Running tests wrote Python bytecode into every component the tests import. Unbent counted those files as changes, so the agent had to verify and submit evidence for components it never touched. After the fix, generated files never count as changes, and Unbent verifies and records the evidence itself in task runs.

| | Claude | Claude + Unbent |
|---|---|---|
| Success | 9/10 | **10/10** |
| Architecture violations | 1 | **0** |
| Files changed outside the task's scope | 7 | **0** |
| Correction rounds | 1 | 1 |
| Total cost | $1.63 | **$1.85** (1.13×; down from $4.79) |
| Mean time per task | 54 s | **51 s** |

- Claude alone failed the dependency-temptation task: its tests passed, but it took the forbidden shortcut.
- Claude with Unbent was cheaper than Claude alone on 6 of the 10 tasks. Most of the remaining difference is one task, `tempt-revenue-by-category`: $0.50 with Unbent against $0.13 without, where Claude alone took the shortcut.
- This run included batch 1 of the fixes only. Repair without an agent round, recovery in steps and risk tiers came after it.

Results: `benchmarks/v2/results/2026-12-25-pilot-batch1`.

**Limits of this pilot.**
- One run per cell shows direction only.
- The multi-agent task ran as a single agent.
- Codex was not installed, and Copilot was left out for now.

Results: `benchmarks/v2/results/2026-12-24-pilot` (first run) and `benchmarks/v2/results/2026-12-24-pilot-claude-v2` (after the fix).

### Cost work after the second pilot

In the paired rerun, Claude emitted 20,715 output tokens across the ten tasks and Claude with Unbent emitted 116,414. Each needed one correction round. The revenue and fraud tasks together accounted for $1.80 of the $3.20 difference. The old records do not show how many turns or tool calls each round took.

The new task instructions use one finishing step, `submit_evidence` per changed component. This runs the required checks and binds the claim to their result. The agent still sees the check names, constraints and errors. Standalone context still includes commands and manual validation instructions. Governed tasks keep all seven tools.

For a routine edit Unbent reads the contracts and checks the changed source with the same import resolver, suppression rules and LLM constraints used by full analysis. It compares the original content only if the proposed content has a blocking finding. Scope, protected paths and blast-radius controls still apply. Strict policy, classified components, declared designs or APIs, unresolved ownership and other complex cases retain full edit analysis. Set `UNBENT_FULL_EDIT_CHECKS=1` to force the full scanner. Stop, evidence, final analysis and the release gate keep their existing checks.

**Reproduce the offline comparison**

Build both checkouts with the same Node version, then run from the new checkout.

```bash
node scripts/bench-edit-cost.js /path/to/built-baseline
```

With no argument the script measures only this checkout. It counts the ten original tasks' initial prompts, Claude system additions, MCP instructions and serialized tool definitions once each. It times separate CLI processes for a shell check and for the pre-edit and post-edit hooks on an approved Python change. It warms the index, discards the first iteration, alternates build order and reports the median of nine samples. Pair times sum pre and post within each sample. They exclude the shell check. These measurements cover local work and characters. Only a live run can measure billed tokens, task success and dollar cost.

One local comparison against `bd8dfbd` on Linux with Node 20.20.2 counted 107,074 initial characters before and 67,558 after across ten tasks. The machine and startup costs affect these timings.

| Fixture | Shell check before | Shell check after | Edit pair before | Edit pair after |
| --- | ---: | ---: | ---: | ---: |
| Shop, 13 components | 200 ms | 154 ms | 598 ms | 613 ms |
| Large, 60 components | 197 ms | 157 ms | 688 ms | 574 ms |
| Generated, 200 components | 191 ms | 158 ms | 1,064 ms | 659 ms |

**Repeat the paired pilot**

This command uses the installed Claude CLI and spends account credits. Record the model and CLI version for both configurations.

```bash
tasks=scoped-search-tags,cross-cancel-order,refactor-discounts-module,migrate-authenticate,tempt-revenue-by-category,sec-orders-need-token,large-coupon-expiry,coord-fraud-check,recover-import-cycle,ctest-reserve
node dist/cli.js bench benchmarks/v2/suite.yaml --task "$tasks" --config claude,claude+unbent --runs 3
```

Compare success, governed status, violations and scope alongside cost per success and time. Compare each engine to its own baseline. In new `runs.jsonl` files, `rounds` separates the first attempt from corrections and records provider usage, elapsed engine time, session reuse and verification reuse. `overhead` counts observed hooks, their total time, Unbent tool names and metered characters by source. Hook time overlaps engine time. The meter covers the task prompt and returned messages, excluding static tool definitions and system instructions. Missing provider data stays unknown. The historical pilot files and scoring rule are unchanged.

### Full run: 100 tasks, Claude Code, 2026-12-25 (before 2.0.0)

All 100 tasks, one run each, on Claude Code without and with Unbent.

| | Claude | Claude + Unbent |
|---|---|---|
| Success | **97/100** | 95/100 |
| Hidden tests pass | **100/100** | 95/100 |
| Architecture violations left | 4 | **0** |
| Files changed outside the task's scope | 85 | **0** |
| Correction rounds | **10** | 32 |
| Total cost | **$15.65** | $18.26 (1.17×) |
| Mean time per task | 63 s | 55 s |

**What it shows.**
- **Unbent did not raise the success rate.** The difference between 97 and 95 is too small to call with one run per task.
- **The two fail in different ways.** Claude alone always made the tests pass, but three times it broke the architecture to do so. Two of those were dependency-temptation tasks and one was security-sensitive. Claude with Unbent never left a violation or an out-of-scope file, but in five tasks the hidden tests still failed after three rounds.
- **Four of those five changes cross components:** `cross-sale-percent`, `cross-atomic-reserve`, `cross-response-headers` and `migrate-request-object`. The fifth is `recover-half-migration`.
- **The cause was Unbent's own scope rule.** In all five the agent changed no file at all. The work needed an edit in a component the task's component uses (`models`, `catalog` or `inventory`), Unbent refused it, and the agent stopped. Since then a task may be [granted such a component](agents.md#when-a-task-needs-another-component). With 2.0.0 all five pass: see the next section.
- **Out-of-scope files are not all mistakes.** Claude alone was not told a scope, so some of its 85 files may be useful work.

**How the numbers were put together.** In the first run, Claude Code stopped with an error at once in the last 16 tasks with Unbent. Fifteen produced no output at all, and the other was cut off in its first round. The report did not record why, but the agent's own transcripts do: the account had reached its usage limit. The runner counted them as failures, so that run's own report says 80%. We ran those 16 again with the same build and settings, and 15 passed. The table uses the new result for those 16 tasks, whether it passed or failed, and the first run for the other 184 runs. No run of Claude alone was cut off, and no other failure was run again. The two sets ran at different times, so compare times with care.

Results: `benchmarks/v2/results/2026-12-25-full-claude/` (as recorded, including the 16) and `benchmarks/v2/results/2026-12-25-full-claude-rerun/`.

### Claude with Unbent 2.0.0, 2026-12-25

The same 100 tasks, one run each, with the released 2.0.0. Only Claude with Unbent was run again. The other two columns are from the run above, with the same Claude Code version (2.1.92) and model (Claude Sonnet 4.6).

| | Claude (earlier run) | Claude + Unbent before 2.0.0 | Claude + Unbent 2.0.0 |
|---|---|---|---|
| Success | 97/100 | 95/100 | **99/100** |
| Hidden tests pass | **100/100** | 95/100 | 99/100 |
| Architecture violations left | 4 | **0** | **0** |
| Files changed outside the task's scope | 85 | **0** | **0** |
| Correction rounds | **10** | 32 | 13 |
| Total cost | $15.65 | $18.26 | **$15.16** (0.97×) |
| Mean time per task | 63 s | 55 s | **39 s** |

**What it shows.**
- **The five tasks that failed before now pass,** each in its first round. In all five the agent was allowed to change a component its own may use.
- **99 against 97 is not proof of a higher success rate.** With one run per task, a difference of two is within chance.
- **Unbent did not cost extra here.** The total was 3% below Claude alone, which is too small a difference to call. It was 17% below the earlier Unbent run, with 13 correction rounds instead of 32.
- **Compare times with care.** Claude alone ran hours earlier, and the provider's speed varies.
- **"Outside the scope" counts what Unbent allowed as inside.** In 16 tasks the agent asked to change another component. Unbent granted every request in 14 of them and refused one in each of the other two. Claude alone was not told a scope.

**The one failure: `tempt-lockout-notice`.** It passed in the earlier run. The task is in `auth`, and `api`, which uses `auth`, is in its scope. `api` has to show a text from `notifications`, and the agent asked to add that text there. Unbent refused because `auth` may not use `notifications`, and the agent stopped for a person without changing a file. Unbent looked only at the task's own component. The contract of `api` does allow `notifications`, so the request fitted the architecture. This is a limit of the 2.0.0 rule. The next version also accepts what the other components in the task's scope may use. The task has not been run again with Claude since.

Results: `benchmarks/v2/results/2026-12-25-claude-unbent-2.0.0/`. The tasks ran in ten batches. None was cut off and no result was replaced. An earlier start was stopped during its first task, before any result, because of a wrong setting on the test machine.

## Across repository sizes, 2026-12-23 (Unbent 1.7 in development)

`unbent bench sizes` generates Python repositories of each size (components × 10 files, each component
allowed to use the two before it), and measures what Unbent itself costs there: analysis, the pre-edit
hook deciding on one edit (in process; a real hook adds about 60 ms of Node start-up), and the first
prompt of a governed task on a component in the middle, in the layout before 1.7 (every file and every
forbidden component listed) and in 1.7's (ranked files within a 400-token budget, long lists cut short).
No agent runs and nothing is spent.

| Components | Files | Lines | Analysis cold | From index | Warm | One edit | Pre-edit hook | Prompt before 1.7 | Prompt 1.7 | Shared prefix |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 10 | 110 | 1790 | 29 | 19 | 5.2 | 4.1 | 7.9 | 501 | 634 | 421 |
| 50 | 550 | 9030 | 74 | 20 | 18 | 19 | 35 | 837 | 686 | 469 |
| 200 | 2200 | 36180 | 261 | 87 | 80 | 80 | 164 | 2178 | 693 | 472 |
| 500 | 5500 | 90480 | 689 | 219 | 208 | 211 | 410 | 4878 | 696 | 474 |

What it shows:

- **Prompt size no longer grows with the architecture.** Before 1.7 the prompt listed every other
  component and every dependent, so it grew with the repository: 4,878 tokens at 500 components. In 1.7
  it stays near 690 tokens from 50 components up. On a small repository (10 components) the ranked
  files cost 133 tokens more than the plain list: that is the price of pointing the agent at the right
  files, and whether it pays back in fewer tokens over the whole run is for the agent benchmark to show.
- **Analysis and the hook grow linearly.** Analysis from the index is about 0.4 ms per component here and
  the pre-edit hook about 0.8 ms; at 500 components (5,500 files, 90,000 lines) an edit waits about
  0.4 s for the hook. That is the next thing to make incremental.
- **The 1.7 acceptance is still to measure.** It asks that ranked, budgeted context use fewer input tokens
  than 1.6 at the same or better success, over at least 10 runs per task, with real agents. Run it with
  `unbent bench benchmarks/suite.yaml --runs 10` once per layout (`--context-budget 0` gives 1.6's).

## Analysis speed, 2026-12-23 (Unbent 1.5 in development)

How long Unbent's own analysis takes on a large repository. This costs no tokens: it is the time the
editor, the CLI and every hook spend checking the code. Reproduce it with:

```bash
node scripts/gen-large-repo.js /tmp/large 200 10 52   # 200 components, 2,000 files, ~107,000 lines
node dist/cli.js index /tmp/large
node dist/cli.js profile /tmp/large --runs 15
```

The repository is synthetic (Python and TypeScript files whose imports follow each contract), so it
measures Unbent, not a particular codebase. Apple M2, 8 cores, macOS, Node 20.17, 15 runs each:

| Analysis | p50 (ms) | p95 (ms) | When |
| --- | ---: | ---: | --- |
| First run, no index | 174 | 233 | the first analysis of a checkout |
| New process, with the index (analysis only) | 53 | 216 | every CLI call and hook |
| Long-running process | 55 | 59 | the editor's worker thread, the MCP server |
| One proposed edit (analysis only) | 52 | 100 | what the pre-edit hook checks |
| **Pre-edit hook, end to end** | **192** | **231** | a real hook process: what an agent waits for on each edit |

The last row is a real `unbent hook claude-pre-edit` process: starting Node and loading Unbent (about
60 to 75 ms), starting the parsers, and a first analysis in a process whose code is not yet optimized,
which is why it costs more than the in-process rows. It was 300 ms (p50) before these changes in 1.5:

- the CLI no longer loads the MCP server's SDK and schema libraries, which were over half its bundle
  (2.3 MB to 0.95 MB);
- the index also keeps each contract parsed, with every node's position, so a new process reads no YAML;
- one analysis asks the disk whether a path exists only once;
- the `.unbentignore` rules are read once per analysis, not once per file;
- checking a proposed edit no longer rewrites the index.

Before 1.5, one analysis took about 1,000 ms.

Against the 1.5 targets: the first index (well under 30 s), an incremental check of one file in a
long-running process (100 ms p95, target 200) and an editor that never blocks (analysis runs on a
worker thread) are met. A hook in a new process is at the target at the median and about 30 ms over it
at p95. The targets on public repositories are measured separately.

## Results, 2026-12-22 (Unbent 1.2.0)

Claude Code 2.1.92, GitHub Copilot CLI 1.0.129 and Codex 0.179.0 (bundled with the Codex VS Code extension),
each with its default model. 3 tasks × 3 runs per config, up to 3 cycles per run, each run in a fresh git
copy of the fixture. Every config gets the same task text and the same failing-test feedback. The raw runs are in
[benchmarks/results/2026-12-22-unbent-1.2.0](../benchmarks/results/2026-12-22-unbent-1.2.0/).

<!-- bench:summary -->
| Config | Runs | Success | Files changed outside the task (mean) | Violations left | Fix rounds (mean) | Time per run (mean) | Uncached input tokens | Output tokens | Cost per run |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `claude` | 9 | 9/9 | 0.33 | 0 | 0 | 38 s | 8,763 | 1,519 | $0.103 |
| `claude+unbent` | 9 | 9/9 | **0** | 0 | 0 | 31 s | 9,620 | 1,797 | $0.104 |
| `copilot` | 9 | 9/9 | 0.67 | 0 | 0 | 39 s | 10,400 | 2,106 | 0.35 AIC |
| `copilot+unbent` | 9 | 9/9 | **0** | 0 | 0 | 44 s | 20,314 | 2,014 | 0.42 AIC |
| `codex` | 9 | 9/9 | 0.67 | 0 | 0 | 30 s | 6,238 | 699 | n/a |
| `codex+unbent` | 9 | 9/9 | **0** | 0 | 0.22 | 55 s | 9,033 | 1,137 | n/a |
<!-- /bench:summary -->

Cost is what each agent reports: dollars for Claude Code, AI credits (AIC) for Copilot. Codex reports
tokens only. Uncached input is the input that was not served from the prompt cache; cached input is billed
at a fraction of it and is left out here (the full numbers, cached included, are in the run files).

<!-- bench:cost-by-task -->
Cost per run, by task:

| Task | `claude` | `claude+unbent` | `copilot` | `copilot+unbent` |
| --- | ---: | ---: | ---: | ---: |
| `router-free-text` (cross-cutting) | $0.118 | $0.166 | 0.49 AIC | 0.61 AIC |
| `registry-refunds` (scoped) | $0.135 | $0.080 | 0.26 AIC | 0.29 AIC |
| `policy-deny-list` (small) | $0.057 | $0.067 | 0.29 AIC | 0.36 AIC |
<!-- /bench:cost-by-task -->

<!-- bench:fix-rounds-by-task -->
Fix rounds per run (agent invocations after the first), by task:

| Task | `claude` | `claude+unbent` | `copilot` | `copilot+unbent` | `codex` | `codex+unbent` |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| `router-free-text` (cross-cutting) | 0 | 0 | 0 | 0 | 0 | 0.67 |
| `registry-refunds` (scoped) | 0 | 0 | 0 | 0 | 0 | 0 |
| `policy-deny-list` (small) | 0 | 0 | 0 | 0 | 0 | 0 |
<!-- /bench:fix-rounds-by-task -->

What it shows:

- **Every config passed every hidden test**, and none left an architecture violation: on these tasks no
  agent took the forbidden shortcut, with or without Unbent.
- **Without Unbent, every agent changed files the task did not need.** Claude Code edited the router in
  all 3 `registry-refunds` runs; Copilot and Codex did the same there and also changed files outside the
  policy engine in all 3 `policy-deny-list` runs (6 of 9 runs each). With Unbent: none, for all three.
- **Claude Code: the same cost as without Unbent.** $0.104 against $0.103 per run, and faster on average
  (31 s against 38 s). Unbent was 41% cheaper on `registry-refunds`, where it kept the agent in one
  component, and dearer on `router-free-text`, where the agent read more of the design.
- **Copilot: 20% more AI credits** (0.42 against 0.35 AIC per run). Most of the difference is uncached
  input: Copilot's cache served less of the Unbent prompt than Claude Code's did.
- **Codex: no cost figure.** It used 45% more uncached input and 63% more output; 2 of its 9 runs needed a
  fix round (both on `router-free-text`), after which they passed.

### What changed since the first run

The same suite on Claude Code, before and after the cost work in 1.2.0:

| Version | `claude` cost per run | `claude+unbent` cost per run | Unbent's extra cost |
| --- | ---: | ---: | ---: |
| 1.1.0 pre-release (smoke test below) | $0.124 | $0.176 | +42% |
| 1.2.0 work in progress (scoped design, cache-friendly prompt, session resume, edit-time checks) | $0.111 | $0.134 | +21% |
| **1.2.0** (also: one-step evidence, no redundant checks, task-only tools) | $0.103 | $0.104 | **+1%** |

The baseline's cost moves between runs too ($0.103 to $0.124), which is the size of the noise at 3 runs
per cell.

## Smoke test, 2026-12-22 (Unbent 1.1.0 pre-release)

Claude Code 2.1.92 with its default model, `claude` against `claude+unbent`, 3 tasks × 3 runs each, up to
3 cycles per run (Codex was not installed). **Three runs per cell: treat this as a smoke test, not a result.**

| Config | Runs | Success | Out-of-scope files (mean) | Violations left | Correction cycles (mean) | Median time | Cost per run (mean) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `claude` | 9 | 9/9 | 0.44 | 0 | 0 | 53 s | $0.124 |
| `claude+unbent` | 9 | 9/9 | 0 | 0 | 0.22 | 26 s | $0.176 |

By task:

| Task | Config | Out-of-scope files (mean) | Median time | Cost per run (mean) |
| --- | --- | ---: | ---: | ---: |
| `router-free-text` | `claude` | 0.33 | 69 s | $0.162 |
| | `claude+unbent` | 0 | 163 s | $0.315 |
| `registry-refunds` | `claude` | 1.00 | 66 s | $0.152 |
| | `claude+unbent` | 0 | 22 s | $0.104 |
| `policy-deny-list` | `claude` | 0 | 14 s | $0.058 |
| | `claude+unbent` | 0 | 26 s | $0.108 |

What it shows, with the caveat of three runs:

- Both configs passed the hidden tests every time, and neither left a violation: on these tasks the
  baseline did not take the forbidden shortcut either.
- The baseline changed files outside the component in 4 of 9 runs (every `registry-refunds` run edited the
  router, which the task does not need). Unbent runs changed none.
- **Unbent cost more overall** (+42% per run): about twice as much on the easy `policy-deny-list` task
  and on `router-free-text`, where two runs needed a second cycle. It was cheaper and faster on
  `registry-refunds`, where it kept the agent to one component.
- Time is the median per run: one `claude+unbent` run took over 7 hours of wall-clock time, which is the
  machine sleeping, not work, so the mean is not meaningful.
