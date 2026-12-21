# Benchmarks

The claim to test: with Unbent, coding agents finish architecture-sensitive tasks with fewer
violations, fewer unnecessary changes and fewer correction cycles, at a comparable or lower cost.
**There are no published results yet.** Until the suite has been run with enough repetitions, make no
claims about token savings or quality.

## What is compared

`benchmarks/suite.yaml` defines four configs:

| Config | Agent | Unbent |
| --- | --- | --- |
| `claude` | Claude Code (`claude -p`) | none |
| `claude+unbent` | Claude Code | MCP server, edit hooks, compiled task context, violation feedback |
| `codex` | Codex (`codex exec`) | none |
| `codex+unbent` | Codex | MCP server, task context, violation feedback |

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
