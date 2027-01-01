# Reference

## VS Code commands

All commands are in the Command Palette under **Unbent:**, and the common ones are also in the Unbent view's title bar.

| Command | What it does |
| --- | --- |
| **Validate Architecture** | Re-check every contract and the code it governs. This also happens automatically on every save. |
| **Show Architecture** | Open the architecture explorer: the system, then each component's modules, classes and functions. Design from here. |
| **Design New Component…** | Design a component: id, type, language, folder and dependencies. Then add its modules, classes and functions in the explorer. |
| **Generate Code from Design…** | Write skeletons for the planned parts of a component's design. Existing code is not changed. |
| **Build Design with Agent…** | A governed task that passes only when the design is built as designed. |
| **Map Architecture with an Agent…** | Have Claude Code or Codex map the repository into proposed contracts. |
| **Draft Architecture from Code (no agent)** | Draft contracts for uncovered folders from their imports, without an agent. |
| **Accept Proposed Components…** | Accept contracts that agents proposed. Also the ✓ in the Unbent view and *accept* on the diagram. |
| **Show Task Context** | Show the context an agent gets for a component: its contract, neighbours and rules. |
| **Run Verification** | Run a component's verification checks and record the result as evidence. |
| **Run Governed Task…** | Have an agent implement a task inside one component, looping with feedback until it complies. |
| **Show Evidence** | List verifications, agent claims and runs, newest first. |
| **Connect Coding Agents (MCP)** | Set up the MCP server and hooks for Claude Code, or a config block for Codex. |
| **Open Contract for This File** | Open the contract of the component a file belongs to. Also in the editor's context menu and as a quick fix on every Unbent problem. |
| **Get Started (Walkthrough)** | The guided tour: set up, the tutorial example, the explorer, fixing a violation, agents, evidence, modes, the health check. |
| **Open an Example Project…** | Copy an example to a folder you choose and open it in a new window. |
| **Create Diagnostic Bundle** | Write the `unbent doctor --bundle` file and open it, so you can read it before attaching it to an issue. |
| **Migrate from an Earlier Release** | Show what `unbent migrate` would change and do it on confirmation. Offered on startup when a folder still has Forma names. |
| **Governance Monitor** | What agents tried that governance refused or warned about, by category and agent, and what happened next. See [Policy and interventions](governance.md). |

### In the editor

- **Hover** an import to see which component it reaches and whether the contract allows it, or an LLM SDK import to see whether the component may call a model. Hover a component id in a contract to see its purpose, dependencies and dependents.
- **Outline and breadcrumbs** for every `*.unbent.yaml`: sections, allowed dependencies, operations, events, schemas, designed modules, classes and functions, checks, flows and states.
- **Go to Definition** (F12) on a component id in a contract opens that contract; on a designed `module:` it opens the file.
- **Quick fixes:** in code, allow the dependency or LLM calls in the contract, or suppress the finding with a reason. In a contract, remove an unknown (UNBENT-004) or unused (UNBENT-030) dependency, generate the planned design (UNBENT-033) or accept a proposed component (UNBENT-040).
- **Keyboard** in the architecture explorer: Tab moves between cards; Space selects; Enter opens; the arrow keys move to the nearest card in that direction; `/` searches; `C` opens the comments; Escape goes back; `1`–`4` change the level. Cards are buttons to screen readers, motion stops when the system asks for reduced motion, and high-contrast themes get solid borders. The fallback colours meet WCAG AA (4.5:1) in light and dark.

## The command line

The extension contains the full `unbent` command line.

- **In VS Code terminals** it works with nothing to install. Open a new terminal and type `unbent status`.
- **In other terminals,** such as Terminal or iTerm, run **Unbent: Install 'unbent' Terminal Command** once from the
  Command Palette. It goes in a folder your shell already uses, and Unbent asks before it changes a shell settings file. It stays
  current when the extension updates, and it does not need Node.js. On Windows, the command copies the folder for you to add to Path.

Without VS Code, for example on a build server, run the file `dist/cli.js` of the extension with Node.js. See [CI](ci.md).

| Command | What it does |
| --- | --- |
| `unbent init [dir] [--mode m] [--agents claude,copilot,codex\|none] [--no-draft] [--precommit] [--ci github,…] [--dry-run] [--json]` | One-step setup: detect languages, frameworks and installed agents; draft contracts from the code; write the mode; connect the agents; run the first analysis. Agents may not run it. |
| `unbent doctor [dir] [--json]` | Health check: Node, git, parsers, policy, contracts, agent configuration, Forma names to migrate, `.unbent/`, interrupted runs, the ledger, keys, verification tools. Each problem with its fix; exits 1 on a problem. |
| `unbent doctor [dir] --bundle [--out <file>]` | Write a diagnostic bundle for a bug report (default `.unbent/diagnostics/`): versions, platform, the health check, component ids and kinds, rule codes with file and line, counts. No source code, contract text, evidence content or environment values; paths are relative and secrets are redacted. Nothing is sent anywhere. |
| `unbent agents check <engine> [--run] [--timeout s] [--json]` | The [SDK](sdk.md) conformance kit for an engine (`claude`, `codex`, `copilot`, `cmd:<command>` or `module:<file>`): shape, availability and capabilities; with `--run`, also a short run and a cancelled one. |
| `unbent example [list]` · `unbent example <id> <dir>` | List the example projects, or copy one to a new folder: `tutorial-shop` (TypeScript, one deliberate violation, a README tutorial) or `agent-platform` (Python). No state is copied. |
| `unbent migrate [dir] [--dry-run] [--json]` | Upgrade a repository written for an earlier release: `*.forma.yaml` → `*.unbent.yaml`, `.forma/` → `.unbent/`, `forma-ignore: FORMA-…` → `unbent-ignore: UNBENT-…`, `forma.*` VS Code settings, the `forma` MCP server in `.mcp.json` and Codex, `.gitignore`. Idempotent; says what to do by hand (old hooks, `FORMA_*` variables). Agents may only dry-run it. |
| `unbent status [dir]` | Where things stand: the architecture, the active plan, evidence and the ledger, contract changes and runtime traces, then what to do next. |
| `unbent mission list` · `draft <prd.md> [--out mission.yaml]` · `start <mission.yaml>` · `show [id]` · `run [id]` · `report [id]` · `control [id] [--watch]` · `commit [id] [--wip]` · `pr [id]` · `messages [id] [--to x]` · `say <to> "<text>"` · `answer <message-id> "<text>"` · `note <id> "<text>"` | A mission: milestones from a requirements document, each a task graph, run in order. Agents on it message each other and share findings through MCP; an open question holds it until a person answers. `report` is the assurance report and readiness gate. `control` writes Mission Control, a self-refreshing page. `commit` commits on `mission/<id>`, citing the evidence. `pr` opens a draft pull request with the report. See [agents](agents.md). |
| `unbent defects list [--all]` · `check [id...]` · `show <id>` · `add <component> "<summary>"` · `repair <id> --agents a,b` · `close <id> --by "<name>"` | Failures on record. A repair goes to an agent that did not cause the defect, and counts only when Unbent's own verification passes afterwards. |
| `unbent scope list [--json]` · `allow <component> <other> --by "<name>"` · `refuse <component> <other> --by "<name>" [--note "…"]` · `revoke <component> <other> --by "<name>"` | What tasks asked to change beyond their own component, what Unbent decided and why, and which interfaces changed. `allow` lets tasks on a component change another one too. Agents may only list. See [agents](agents.md#when-a-task-needs-another-component). |
| `unbent review list` · `request <component> --author <agent>` · `run <id> --engine <reviewer>` · `show <id>` · `decide <id...> approve\|changes --by "<name>"` | A change reviewed by someone other than its author. Failing checks decide "changes"; a reviewer who disagrees with passing checks leaves a dispute for a person. |
| `unbent changes [run or mission] [--json]` · `unbent undo <run> --by <name>` | What finished tasks changed, line by line, and taking one back: all of it, or nothing if a file changed since. |
| `unbent ship [status]` · `review [--reader <agent>]` · `commit --message "<text>" [--branch b] --by <name>` · `pr [--title "<text>"] [--draft] --by <name>` · `push --by <name>` · `merge [--method merge\|squash\|rebase] --by <name>` | From changed files to merged on GitHub: the whole change is reviewed, and only what was reviewed is pushed and merged. `--base` names the target branch, `--anyway` goes on although the reader asks for changes. See [the chat](chat.md#your-changes-from-review-to-merge). |
| `unbent find "<words>" [--json]` | Search decisions, reports, lessons and conversations in this folder. |
| `unbent remember ["<text>"] [--forget <id>] [--by <name>]` | How you like things done. Every assistant in the chat is told. |
| `unbent edit <conversation> <message> --by <name>` | Make the change to files an assistant proposed in the chat, check it, and keep it so that `unbent undo` can take it back. |
| `unbent approvals [dir] [--json] [--html [file]]` | What waits for you as few decisions as it is, the work each one starts, and what became of every yes. |
| `unbent gaps [dir] [--json]` | What of the architecture is complete, partial or missing, down to functions, and why. |
| `unbent comments [list] [--all] [--json]` · `add <component>[:<part>] [--to <component>] "<text>" --by "<name>"` · `reply <id> "<text>"` · `resolve\|reopen <id> --by "<name>"` | Comments on a component, a part of one or a connection. Agents that work there are given the open ones; they may reply, not settle them. |
| `unbent recommend [--engine <agent>] [--model m]` · `list [--json]` · `accept\|dismiss <id> --by "<name>"` | Components the architecture could use, each with its reason. Nothing is added until a person accepts it. |
| `unbent knowledge [list]` · `add "<text>"\|<file.md>\|<set> [--as domain\|management\|guardrails] [--org] --by <name>` · `show <id>` · `for <component> [--task "..."]` | What every agent is told besides the contracts: the domain, how work is run, and rules to keep. Sets: `owasp-web`, `owasp-llm`, `privacy`, `change-control`. |
| `unbent skills [list]` · `show <name>` · `learn [<mission>] [--from <conversation>]` · `try <name> [--max-cost usd]` · `on\|off <name> --by <name>` · `share <name> [--org] --by <name>` · `add <folder> [--org] --by <name>` | Ways of working that held here, given to agents for tasks they fit. See [Skills](governance.md#skills). |
| `unbent autopilot rewind [id] [<point>] [--say "..."] [--go-on] --by <name>` | Put a mission's code and plan back to an earlier point. Without a point: what there is. |
| `unbent autopilot brief [id] [q1="..."] --by <name>` · `report [id] [--json]` · `fix <id> <r1 r2...> [--dismiss] [--max-cost n] --by <name>` · `steer <id> [--at phase or task] [--say "..."] [--agent e] [--limit usd] --by <name>` | What a mission asks before it starts, its report, the suggestions you approve, and a change of course. See [autonomy](autonomy.md#clear-first-then-hands-off). |
| `unbent autopilot start <config.yaml>` · `status [id]` · `ask <fact> [id]` · `pause` · `resume` · `stop` · `approve <id>... --by <name>` · `dashboard [id]` · `scores` · `backlog` · `trial [1-7] [id]` · `levels` | A mission that runs without anyone at the keyboard, from one file. See [autonomy](autonomy.md). |
| `unbent machines [list]` | Machines that lend their agents, and whether they have room now. |
| `unbent record show [--mission id]` · `why <event-id>` · `then <event-id>` · `export <file>` · `verify <file>` · `interventions [--mission id]` | The flight recorder: one timeline of evidence, interventions, messages, defects, repairs and reviews, each linked to its causes. Exports are redacted and hash-chained; `interventions` analyses a mission by agent and rule, and shows who caused and who repaired each defect. |
| `unbent docs check [component] [--examples]` · `sync <component>` · `approve <component> --by "<name>"` · `impact <a,b>` | Governed documentation: a contract's `documentation:` section names its documents. They must exist, keep up with the interface, link only to what exists, document only endpoints the contract has, and run their examples. Approved requirements cannot be rewritten. The `documentation` verification check makes it block completion. |
| `unbent kill [--reason "..."]` · `--status` · `--release` | The kill switch: every agent in the workspace stops within a second, and none starts until a person releases it. |
| `unbent enforcement [--json]` | What is enforced for each agent, and by what: its hooks, the gate, or an isolated worker (`--isolate-agents` on task, parallel, graph and mission runs). |
| `unbent graph list` · `create <parts.yaml> [--id x]` · `plan [plan-id]` · `show [id] [--json]` · `add <id> <component> "<task>" [--after a,b] [--priority n]` · `run [id] [--engine e] [--concurrency n]` | A persistent task graph: tasks with dependencies and priorities, saved in `.unbent/graphs/` after every change. A task starts as soon as what it builds on has passed. Tasks can be added while it runs, and running it again continues after a crash or a cancel. See [agents](agents.md). |
| `unbent mode [observe\|assist\|strict]` | Show the policy mode, or change it in `.unbent-policy.yaml` (keeping the rest of the file). Agents may not change it. |
| `unbent validate [dir] [--format text\|json] [--strict]` | Check contracts and code. Exits 1 on errors, and with `--strict` also on warnings. |
| `unbent context <component> [dir] [--task "<text>"] [--budget 400] [--rank [--json]]` | Print the compiled task context for a component. With `--task`, the files are ranked for the task and cut to `--budget` tokens (0: list them all, unranked). `--rank` prints just the ranking with each signal's score. |
| `unbent verify <component> [dir] [--only a,b] [--format text\|json]` | Run the component's checks and record the result as evidence. |
| `unbent contract-tests <component> [--url <base>] [--start "<cmd>"]` / `--write [--out <file>] [--lang python\|node]` | Run the interface contract tests from the component's `api` (each operation implemented; each HTTP operation answers as declared), or save them as a pytest or node:test file. See [Engineering assurance](assurance.md). |
| `unbent precommit [dir] [--verify] [--no-secrets]` | Check what is staged: Unbent errors in the components it touches, contracts loosened without an owner's approval, secrets in added lines; `--verify` also verifies those components. Exits 1 to stop the commit. See [CI](ci.md#before-each-commit). |
| `unbent hooks install [--cli <path>] [--verify] [--force]` | Install `unbent precommit` as the git pre-commit hook (respects `core.hooksPath`; never replaces another hook without `--force`). |
| `unbent ci init <github\|gitlab\|azure\|bitbucket\|circleci\|pre-commit>… [--copy-cli] [--force]` | Write CI templates: the gate on pull requests; on release tags, the gate and a signed evidence bundle. |
| `unbent recover [dir] [--dry-run]` | Finish what a crash interrupted: roll back half-applied changes, remove the worktrees of a run that stopped, mark an interrupted refactoring resumable, repair logs whose last record was cut short. Commands that change files do this first on their own. See [Engineering assurance](assurance.md). |
| `unbent baseline [show] [dir]` / `unbent baseline update <component> [--check name]` | Show the stored performance baselines, or run the component's `metric:` checks and store their medians in `.unbent-baselines.json`. People only: agents are stopped. See [Engineering assurance](assurance.md). |
| `unbent task <component> "<description>" [dir] --engine claude\|codex\|copilot\|cmd:<command>` | Run a governed task. Options: `--cycles 3`, `--timeout 1200` (seconds), `--model m`, `--allow-tools Bash`, `--ungoverned`, `--require-design`, `--max-cost <usd>`, `--max-tokens <n>` (hard budget), `--warn-cost <usd>`, `--warn-tokens <n>` (soft budget), `--context-budget <tokens>` (for the ranked files; default 400, 0 gives the layout before 1.7), `--retry <task id>` (start from that failed run), `--fresh` (no memory, no recovery), `--component-only` (not the components that use it), `--also a,b` (further components the task changes and must verify). Budgets default to the policy's. |
| `unbent architect [dir] --engine claude\|codex\|copilot\|cmd:<command>` | Have an agent map the repository into proposed contracts. Options: `--cycles 3`, `--timeout 1800`, `--model m`, `--verify` (also run the test commands it wrote). |
| `unbent propose <folder> [dir] [--id x] [--type t] [--description "..."]` | Add code no component covers to the architecture, as a proposed component. |
| `unbent accept <component...>\|--all [dir]` | Accept proposed components. |
| `unbent structure <component> [dir] [--format text\|json] [--adopt [--only keys]]` | Show the designed and built structure of a component. `--adopt` copies code that is not in the design into the contract. A designed element built with another signature takes the code's signature only when you name it: `--adopt --only <key>`. |
| `unbent scaffold <component> [dir] [--only keys] [--write]` | Generate code skeletons for the planned parts of the design. Dry run unless `--write`. Never changes existing code. |
| `unbent diagram [dir] [--format html\|mermaid\|svg] [--out file] [--watch]` | Draw the architecture. `--watch` redraws on every change. An HTML page reloads itself in the browser. SVG (`--out x.svg`) is a standalone image: proposed components dashed, components with errors outlined in red, dependencies the contracts do not allow as red dashed arrows. |
| `unbent document [dir] [--out architecture.md\|.html] [--title "..."] [--level hld\|lld]` | The architecture as one document, high-level and low-level design: a summary table, gaps, recommended components, open comments, the diagram (SVG next to a Markdown file, inline in HTML, and Mermaid), entry points, design problems, and per component its contract, interfaces, constraints, verification, coupling and designed structure. Also **Unbent: Export Architecture Document…**. |
| `unbent import [dir] [--write]` | Propose contracts for uncovered folders. Dry run unless `--write`. |
| `unbent submit <component> [dir] --summary "<text>" --files a,b [--tests "..."] [--task t]` | Record an agent's evidence. Runs Unbent's verification first if nothing has verified the last change; refused unless it passed. |
| `unbent evidence [component] [dir] [--limit 20]` | Show recent evidence records. |
| `unbent evidence verify [dir] [--require-signed] [--anchor <folder>]` | Check the ledger's hash chain, signatures, and that nothing checkpointed was removed or rewritten. |
| `unbent evidence bundle --release <version> [--component a,b] [--out file]` | A signed evidence bundle for a release: contracts, each component's verification of the released code, ledgers, checkpoints, approvals, artifact hashes. Exits 1 when a component is not verified as released. |
| `unbent evidence verify-bundle <file> [--key public.pem] [--require-signed]` | Check a bundle anywhere: signature, ledger chains, each component verified and passed; in the repository, also contracts and artifacts. |
| `unbent evidence redact --by <name> [--pattern <regex>] [--field <path>] [--reason text] [--dry-run]` | Redact records already written (plus the policy's `evidence.redact` rules); a redaction record vouches for each change, so the chain still verifies. |
| `unbent evidence prune --by <name> [--max-age-days N] [--max-records N] [--delete] [--dry-run]` | Remove the oldest records under `evidence.retention` (archived unless `--delete`), behind a signed marker; chain and checkpoints still verify. |
| `unbent evidence checkpoint [dir] [--anchor <folder>]` | Record each ledger file's record count and last hash in `.unbent-checkpoints.jsonl` (commit it), signed if you have a key; `--anchor` also writes a copy outside the repository. |
| `unbent gate [dir] --base <ref> [--require-signed] [--offline] [--json]` | The final check for a branch or release: full verification of every component changed since `<ref>`, run now, plus `contracts check`, the ledger chain and every external dependency against its provider (`--offline`: against the lock). Trusts no earlier record. See [CI](ci.md). |
| `unbent policy [show] [dir]` | Show the governance policy in effect (`.unbent-policy.yaml`). |
| `unbent policy approve <file> [dir] --by <owner> [--note "..."] [--base ref]` | Approve a protected file's current content, as a policy owner named in the base's policy. |
| `unbent profile [dir] [--runs 5] [--json]` | How long analysis takes here: first run, each later process (hooks, CLI), a long-running process, one proposed edit, and a real pre-edit hook end to end. |
| `unbent impact <component> [--interface input\|output] [--symbol Name[,Name]] [--dir d] [--json]` | Before changing a component: the components that depend on it (nearest first), the files of direct dependents that import it and the lines that mention the changed names, dependents' interfaces that use a changed type, and the current verifications the change invalidates. Also **Unbent: Show Impact of a Change** in VS Code. |
| `unbent diff <from> [to] [--dir d] [--json]` | Compare two versions of the architecture: each a git revision, a snapshot (`snapshot:<name>`, or its name) or `working` (the default for `to`). Components added, removed and changed, down to designed modules, classes and method signatures; dependencies added and removed; loosening changes marked `!`. Also **Unbent: Compare Architecture With…**. |
| `unbent snapshot save <name> [--note "..."]`, `list`, `restore <name\|revision> [--yes]` | Keep the contracts as they are now in `.unbent/snapshots/` (local, like the rest of `.unbent/`; tag a commit to share a version). `restore` shows the diff and, with `--yes`, writes the contracts back and deletes those the version does not have. Agents may not run `restore`; loosening changes still need an owner's approval in the gate. |
| `unbent api <component> [--openapi \| --json-schema] [--out file] [--dir d]` | A component's operations, events and schemas; OpenAPI 3.1 for its HTTP operations, or a JSON Schema bundle of every schema it uses. Exits 1 if its API contract has errors. |
| `unbent flow [component [name]] [--format mermaid\|text] [--dir d]` | List flows and state machines, or draw one as Mermaid (`--format text` for the steps). Exits 1 if a flow breaks a contract (UNBENT-090). |
| `unbent refactor plan [--base ref] [--goal "…"]` / `show [id]` / `approve [id] [--allow-design-problems]` / `run [id] --engine e [--resume]` | Turn the design change since a git revision or snapshot into one agent task per component, in waves (providers first); a person approves it for those exact contracts; `run` runs each wave like `unbent parallel`. A failed task skips only the tasks that build on it; progress is saved after each wave and `--resume` continues. |
| `unbent decompose "<goal>" [--components a,b] [--max 4] [--json]` | Split a goal into one part per component it concerns, in waves by dependency (providers first), as a plan to approve and run with `unbent refactor approve\|run`. |
| `unbent cancel [dir]` | Stop the task, parallel or plan run going on in the repository. Agents are stopped, nothing is applied, and the run records how far it got. Ctrl+C in the running terminal does the same. |
| `unbent export [dir] [--out file] [--all] [--repo id] [--stdout] [--since ref]` | Write `unbent-manifest.json`: the public components with their interfaces, API, designed signatures, versions and a hash. `--since`: classify the changes since a release (breaking → major, additions → minor); exits 1 if a version bump is too small. See [Across repositories](cross-repo.md). |
| `unbent consumers check [--offline] [--repo id] [--json]` | Check this version of each public component against the repositories in its `consumers:` list, at their ref; exits 1 if it breaks one. |
| `unbent remote update [--offline] [--only c]` / `unbent remote list` | Fetch each `dependencies.external` pin into `.unbent/remote/` and write `.unbent-lock.json`; list what each pin resolved to. |
| `unbent adr [list] [--component id] [--dir d]` / `unbent adr new "Title" [--component a,b]` | List decision records with their status and components, or start a numbered one from the template. |
| `unbent trace [dir] [--json] [--strict]` | Each requirement in `.unbent-requirements.yaml`, its components' current verification and the checks that show it; `--strict` exits 1 if any is unmet. |
| `unbent template [list]`, `apply <name> [dir] [--language python\|typescript] [--to dir] [--src dir] [--dry-run]` | Start from a pattern: writes editable contracts (never over an existing file or component id) that pass the design check. Also **Unbent: New Architecture from a Pattern…**. |
| `unbent design [check] [dir] [--json]` | Design validation: entry points, dependency cycles, components no entry point reaches, interface types of unbuilt components that no component owns. Exits 1 on problems. |
| `unbent metrics [dir] [--days 90] [--json]` | Per component: fan-in, fan-out, instability, blast radius, files, lines, commits in the last N days and hotspot score; then cycles, allowed-but-unused dependencies and orphans. |
| `unbent index [dir] [--clear]` | Build the analysis index in `.unbent/index`, or delete it. Analyses keep it up to date wherever `.unbent/` exists. |
| `unbent interventions [dir] [--since <date>] [--json]` | What agents tried that governance refused, warned about or would have refused (observe mode), and what happened next; and what governance cost: time agents waited in hooks and tokens Unbent added, per agent and session. |
| `unbent bench <suite.yaml> [--config a,b] [--task x,y] [--runs n] [--out dir] [--context-budget n]` | Run the agent benchmark (spends real tokens for claude, codex and copilot configs). `--context-budget 0` runs governed configs with the prompt layout before 1.7, for comparison. See [the benchmarks](benchmarks.md). |
| `unbent bench sizes [--sizes 10,50,200] [--files 10] [--runs 3] [--out file.md] [--json]` | Unbent's own costs on generated repositories of each size: analysis (cold, from the index, warm, one edit), the pre-edit hook, and a task prompt's tokens before 1.7 and in 1.7. No agent runs. |
| `unbent agents [--json]` | The installed coding agents, their versions and what each supports: compiled context, refusing an edit before it is written, checking shell commands, holding the session until evidence is in, resume, MCP, usage reporting, cancellation. |
| `unbent estimate <component> "<task>" [--engine e] [--dir d] [--json]` / `unbent estimate --accuracy` | Before a task: its prompt size and the input tokens (low–mid–high) and cost to expect, from earlier runs on this component, then this engine, then all. `--accuracy`: each past run's estimate against what it used. |
| `unbent memory [component] [--json]` / `memory add <component> "<text>" [--kind note\|decision\|pitfall]` / `memory forget <id>` | Task memory: the problems earlier governed tasks on a component ran into (pitfalls, with how often) and notes people added. The most relevant go into each task's prompt. Kept in `.unbent/memory.json`. |
| `unbent mcp [dir]` | Run the MCP server over stdio. |
| `unbent hook session-start\|claude-pre-edit\|claude-post-edit\|claude-stop` | The Claude Code hook handlers. They read the hook's JSON on stdin. |
| `unbent hook copilot-pre-edit\|copilot-post-edit\|copilot-stop` | The GitHub Copilot CLI hook handlers. They also read apply_patch patches that change several files. |
| `unbent hook codex-pre-edit\|codex-post-edit\|codex-stop` | The Codex hook handlers, passed for governed runs. |

`[dir]` defaults to the current folder.

## MCP tools

The MCP server gives agents these tools. The [agents guide](agents.md) explains how they fit together.

| Tool | What it does |
| --- | --- |
| `get_architecture` | Components, allowed dependencies, observed edges and error counts |
| `get_component_contract` | One contract, as parsed |
| `get_task_context` | The compiled context for working in one component, by id or by file |
| `check_dependency` | Whether component X may import Y (a component or a package), with the reason |
| `validate_change` | Check changed files, or proposed contents before writing them |
| `get_component_structure` | A component's modules, classes, functions and methods: planned, built, different or code only, with file and line |
| `get_policy` | Constraints and rationale, and which are enforced or only declared |
| `calculate_impact` | The components that depend on the changed ones, directly or indirectly; with `change`, the interface-level impact (as `unbent impact`) |
| `check_design` | Design validation: cycles, unreachable components, interface types nobody owns (optionally with a plan's new dependencies) |
| `run_verification` | Run a contract's checks; recorded as evidence from Unbent |
| `submit_evidence` | Record the agent's claim. Runs the verification first when none is fresh; refused unless it passes |
| `propose_component` | Add uncovered code to the architecture as a proposed component |
| `request_scope` | In a governed task: ask to change another component the work needs, with the reason. Unbent grants it or stops the task for a person |
| `get_evidence` | Read the evidence ledger |

## Files Unbent reads and writes

| Path | Written by | Contents | Commit it? |
| --- | --- | --- | --- |
| `architecture/*.unbent.yaml` | You (by hand or in the explorer), agents, Draft from Code | The contracts | Yes |
| `.unbent/evidence/<component>.jsonl` | Verification, agents | The evidence ledger | Team choice |
| `.unbent/runs/` | Governed tasks, architect runs | Run records | Team choice |
| `.unbent/sessions/` | Claude Code hooks | Files each session changed | No |
| `.unbent/index/` | Every analysis, where `.unbent/` exists; `unbent index` | What each file imports, keyed by its modification time and size, so a new process parses only what changed | No (it ignores itself) |
| `.mcp.json` | Connect Coding Agents | The `unbent` MCP server for Claude Code, with paths on this machine | Usually no |
| `.claude/settings.local.json` | Connect Coding Agents | The Claude Code hooks, with paths on this machine | No (per-machine by design) |
| `.github/hooks/unbent.json` | Connect Coding Agents | The GitHub Copilot CLI hooks, with paths on this machine | Usually not: it holds paths for this machine |
| `~/.codex/config.toml` | You (pasted) | The `unbent` MCP server for Codex | Not in the repository |
| `.unbentignore` | You (`unbent import --write` creates it with detected presets) | Folders that aren't part of the architecture; globs and presets (`@generated`, `@django`, `@nextjs`) for generated and framework code | Yes |
| `.unbent-lock.json` | `unbent remote update` | What each external pin resolved to, and the component as it was then; analysis reads only this | Yes |
| `unbent-manifest.json` | `unbent export` | The components this repository publishes to others | Yes, or attach to a release |
| `.unbent-requirements.yaml` | You | Requirements, the components that meet them and the checks that show it (`unbent trace`) | Yes |
| `docs/adr/*.md` | You (`unbent adr new`) | Architecture decision records linked to components | Yes |
| `.unbent-policy.yaml` | You | Mode, policy owners, protected files, blocked commands, budgets | Yes |
| `.unbent-approvals.jsonl` | `contracts approve`, `policy approve` | Approvals of contract changes and protected files | Yes |
| `.unbent-checkpoints.jsonl` | `evidence checkpoint` | Ledger checkpoints | Yes |
| `.unbent/evidence/_interventions.jsonl` | Hooks | Interventions and their outcomes | Team choice |

Contracts can live anywhere in the workspace; `architecture/` is the convention. Unbent finds every `*.unbent.yaml` and `*.unbent.yml`.

## Environment variables

| Variable | Used by | Meaning |
| --- | --- | --- |
| `UNBENT_CLAUDE_BIN` | Governed tasks, architect | Path to the `claude` command, if it isn't on `PATH` |
| `UNBENT_CODEX_BIN` | Governed tasks, architect | Path to the `codex` command, if it isn't on `PATH` |
| `UNBENT_COPILOT_BIN` | Governed tasks, architect | Path to the `copilot` command, if it isn't on `PATH` |
| `UNBENT_ALLOW_CONTRACT_EDITS` | Pre-edit hooks | Set to `1` to let an agent edit existing contracts. They are read-only for agents by default. |
| `UNBENT_ALLOW_PROTECTED_EDITS` | Pre-edit hooks | Set to `1` to let an agent's edit tools write protected files (the gate still asks for an owner's approval). |
| `UNBENT_PARSER` | Analysis | `scan` reads code with the line scanners instead of the Tree-sitter parsers |
| `UNBENT_INDEX` | Analysis | `0` turns the analysis index off |
| `UNBENT_POLICY_MODE` | Hooks, tasks, gate | `observe`, `assist` or `strict`: overrides the policy's mode |
| `UNBENT_AGENT` | Hooks | The agent's name in intervention records; set by the hook handler (`claude`, `copilot`, `codex`) |
| `UNBENT_COMPONENT`, `UNBENT_ROOT` | Verification commands | Set for each `run:` command: the component id and the workspace root |
| `UNBENT_PROMPT`, `UNBENT_GOVERNED` | `--engine cmd:<command>` | The prompt, and `1` or `0` for governed, for a custom agent command |

## Troubleshooting

These are the editor's problems. [Troubleshooting](troubleshooting.md) covers the gate, refused agents,
hangs, interrupted runs and Windows.

**Reporting a bug.**
Run **Unbent: Create Diagnostic Bundle** (or `unbent doctor --bundle`), read the file, and attach it to the issue. It holds no source code and secrets are redacted.

**A repository from the Forma days.**
`unbent migrate --dry-run` lists what changes; `unbent migrate` does it. Review and commit the result.

**The Unbent view is empty.**
There are no contracts in the workspace yet. Use one of the three buttons in the view (see [Getting started](getting-started.md)), or check that the folder you opened is the repository root.

**Every button in the Unbent view's title bar appears twice.**
Two copies of the extension are loaded, usually right after installing a new build over an older one with a different publisher. Run **Developer: Reload Window**.

**Claude Code doesn't use the Unbent tools.**
- Run `/mcp` in Claude Code. If `unbent` is missing or not approved, approve it, or run **Connect Coding Agents** again and restart Claude Code in the repository.
- Check that `node --version` works in the terminal where Claude Code runs.

**Edits aren't checked, or Claude finishes without evidence.**
The hooks aren't installed. Run **Connect Coding Agents** and tick *Claude Code: check every edit, require evidence*. Then restart Claude Code; it reads hooks when it starts.

**Claude was let go with "session ended without verified evidence".**
The Stop hook refused 3 times and then let the agent finish, so a check it couldn't fix never traps it. Run **Run Verification** on the components listed, and look at the failing check.

**A verification check is reported as `skipped` and the result is `incomplete`.**
The check has a name but no `run:` command, and isn't one of the built-in checks. Add a command, or use a built-in: `schema_validation`, `dependency_validation`, `contract_validation`, `drift_check`, `design_implemented`.

**Map Architecture with an Agent didn't run the agent's test commands.**
That's deliberate: nobody has reviewed them yet. Read them in the contracts, then run **Run Verification**, or `unbent architect --verify`.

**An import isn't detected, or is attributed to the wrong component.**
Imports are read with Tree-sitter, and `tsconfig`/`jsconfig` paths, workspace packages and `importlib` with a literal name are resolved. Names built at run time are not: record runtime traces for those. If the parsers did not load, `unbent doctor` says so, and Unbent falls back to line scanners. See [how imports are resolved](language.md#how-imports-are-resolved).

**The path in `.mcp.json` points to an old extension version.**
Unbent repoints it the next time VS Code starts with the repository open. You can also run **Connect Coding Agents** again.

## Frequently asked

**Does Unbent change my code?**
No. Unbent itself only writes contracts (when you ask it to) and its own records in `.unbent/`. Agents change code, inside the rules.

**Does it send my code anywhere?**
Unbent runs locally and has no server. When you use an agent feature, the agent (Claude Code or Codex) works with your code under your own account, as it does without Unbent.

**Can an agent loosen a contract to make a violation go away?**
Not with the Claude Code hooks installed: existing contracts are read-only for the agent. An agent can *propose* a new component, but never with LLM access, and someone has to accept it.

**What languages are supported?**
Python, TypeScript, JavaScript, Go and Rust imports are checked, and those of languages declared in `.unbent-languages.yaml`. Contracts, verification commands and evidence work for any language.

**Does it work with Copilot or Cursor?**
Any agent that supports MCP can use the Unbent tools. The edit and Stop hooks are specific to Claude Code.
