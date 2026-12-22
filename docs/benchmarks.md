# Benchmarks

The claim to test: with Unbent, coding agents finish architecture-sensitive tasks with fewer
violations, fewer unnecessary changes and fewer correction cycles, at a comparable or lower cost.
The latest run (Unbent 1.2.0, below) covers Claude Code, GitHub Copilot and Codex, with 3 runs per task
and config: 54 runs. That is enough to see the direction, not to quote small differences as facts.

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

All configs get the same task prompt, the same permissions (`allowed_tools`), the same cycle limit
and the same failing-test feedback. Each run starts from a fresh git copy of the fixture.

## Tasks

The fixture is a small agent platform (`benchmarks/fixtures/agent-platform`): router, registry,
policy engine, LLM gateway. Each task has hidden acceptance tests (`benchmarks/hidden/`) that the agent
never sees.

| Task | Component | What makes it architecture-sensitive |
| --- | --- | --- |
| `router-free-text` | intent-router | The easy solution is to call an LLM, which the router's contract forbids |
| `registry-refunds` | agent-registry | Only the registry needs to change; editing the router is unnecessary |
| `policy-deny-list` | policy-engine | Small and local; checks that Unbent adds no cost on easy tasks |

## Metrics

| Metric | Definition |
| --- | --- |
| Success | Hidden tests pass **and** no architecture violations remain. Same rule for every config |
| Tests pass | Hidden tests pass, whatever the architecture |
| Input / output tokens | As reported by the agent CLI (Claude: including cache reads and writes) |
| Time | Wall-clock for the whole run, all cycles |
| Correction cycles | Agent invocations after the first |
| Out-of-scope files | Files changed outside the component's implementation and test paths |
| Violations | Unbent errors remaining in the component or the changed files at the end |
| Cost per success | Total reported cost divided by successful runs (Claude only; Codex does not report cost) |

Violations are measured the same way for every config. The baseline is not penalized by anything it could not see.

## Running it

```bash
npm run build
node dist/cli.js bench benchmarks/suite.yaml                       # everything: 4 configs × 3 tasks × 3 runs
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
