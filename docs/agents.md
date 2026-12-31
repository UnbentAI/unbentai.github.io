# Working with coding agents

Unbent does not replace Claude Code, Codex, Copilot or Antigravity. It gives them the architecture through MCP,
checks what they write and records evidence. There are three levels of integration. Use as many as you like.

## 1. MCP server: agents can ask

**Unbent: Connect Coding Agents (MCP)** in the Unbent view's title bar sets this up:

- **Claude Code:** adds a `unbent` server to `.mcp.json` in the workspace. Claude Code asks you to
  approve it the first time. The entry contains absolute paths for this machine, so you may prefer
  not to commit `.mcp.json`. After an extension upgrade, Unbent updates the path on startup.
- **Codex:** copies a `[mcp_servers.unbent]` block to the clipboard for `~/.codex/config.toml`.
- **GitHub Copilot CLI** reads the same `.mcp.json` as Claude Code (once you trust the folder), so the
  Claude Code entry covers it too.

Without VS Code: `unbent mcp <dir>` (or `node dist/mcp.js --root <dir>`) runs the server over stdio.

| Tool | What it does |
| --- | --- |
| `get_architecture` | Components, allowed dependencies, observed edges, error counts |
| `get_component_contract` | One contract, as parsed |
| `get_task_context` | The compiled context for working in one component (by id or by file) |
| `check_dependency` | May component X import Y (a component or a package)? With the reason |
| `validate_change` | Check changed files, or proposed contents before writing them |
| `get_component_structure` | A component's modules, classes, functions and methods: planned, built, different or code only, with file and line |
| `get_policy` | Constraints and rationale, and which are enforced or declarative |
| `calculate_impact` | Components that depend on the changed ones, transitively. With `change` (a component, and its `interface` or `symbols`): where dependents' code uses them, the interfaces that change with it and the verifications it invalidates |
| `check_design` | Whether the design holds together: cycles, components no entry point reaches, interface types nobody owns; optionally after a plan's new dependencies |
| `run_verification` | Run the contract's checks; recorded as evidence from Unbent |
| `submit_evidence` | Record the agent's claim. If nothing has verified the last change, it runs Unbent's verification first. Refused unless that verification passed and no errors are open |
| `propose_component` | Add code that no component covers to the architecture, as a proposed component |
| `get_evidence` | Read the ledger |

The server's instructions tell the agent to fetch the task context first, check imports before
adding them, validate after editing, verify and submit evidence before finishing, and never edit contracts to make a
violation go away.

## 2. Hooks: Claude Code is checked before and after each edit and cannot finish unverified

Pick **Claude Code: check every edit, require evidence** in the same command. It adds four hooks to
`.claude/settings.local.json`:

- `SessionStart`: records the working tree as the session starts (in git: HEAD and the files that
  already differed from it). At the end, every file that changed since then counts as the session's,
  including files written by shell commands, code generators or `git checkout`, which no edit hook sees.
  Your own uncommitted changes from before the session are not counted.
- `PreToolUse`: before every Edit, Write and Bash command. It refuses a forbidden import before it is
  written, any write to a contract, to Unbent's records or to a protected file (CI workflows, hook
  settings, the policy), writes outside an approved plan, and commands that would approve the agent's own
  work or that the policy blocks. Every refusal is recorded; see [Policy and interventions](governance.md).
- `PostToolUse`: after every Edit or Write, the hook validates the file. If the edit introduced a
  violation, Claude gets the message back straight away (exit code 2) and fixes it in the same session.
  It also records which files the session changed, in `.unbent/sessions/`.
- `Stop`: when Claude tries to finish, the hook runs the evidence gate (below) for every component the
  session changed, and checks every changed file against the approved plan, if there is one. If evidence is missing, stale or incomplete, Claude is sent back with the exact steps.
  After 3 refusals it is let go, so a check it cannot fix never traps it, and you get a message
  that the session ended without verified evidence. That end is also written to the evidence ledger
  (`session-unverified`); it shows in the activity panel and as a gap in `unbent compliance`.

The hooks guard the session. What reaches your main branch is checked again in CI with `unbent gate`
(see [CI](ci.md)), which re-verifies the final code and trusts nothing a session recorded.

Instructions in a prompt are advice that an agent can skip. These hooks are enforcement. In a live
test with no Unbent instructions at all, Claude said "Done", the Stop hook refused, and Claude ran
`unbent verify` and `unbent submit` before it was allowed to finish.

**GitHub Copilot CLI** gets the same checks: pick **GitHub Copilot CLI: check every edit, require
evidence**, which writes `.github/hooks/unbent.json` (Copilot loads repository hooks once you trust the
folder). Copilot often edits with a patch that touches several files at once; Unbent reads the patch,
works out each file's new content and checks every one. A forbidden import is refused before it is
written (`PreToolUse`), problems go back after the edit, and `Stop` keeps the session going until the
evidence is in.

**Codex** gets the same hooks in governed tasks, passed for the run only (`-c hooks=…`), so no project
file is written and no folder has to be trusted for good. For interactive Codex sessions, use governed
tasks or the CI gate.

Shell commands are checked from their command line before they run (`>`, `rm`, `mv`, `cp`, `sed -i`
and the like), which is a best-effort reading. Whatever a command really wrote is caught by the Stop
hook, which compares the whole working tree with the session's start. In `observe` mode nothing is
refused; what would have been is recorded ([Policy and interventions](governance.md)).

## 3. Governed tasks: Unbent runs the agent

**Unbent: Run Governed Task…** (or the ▶ on a component), or from a terminal:

```bash
unbent task intent-router "Route free-text billing questions to the billing agent" --engine claude
unbent task intent-router "…" --engine codex --cycles 2
unbent task intent-router "…" --engine copilot
unbent task intent-router "…" --engine antigravity
unbent task intent-router "…" --engine "cmd:./my-agent.sh"   # any command; prompt in $UNBENT_PROMPT
unbent task intent-router "…" --engine module:./my-agent.js   # an adapter written with the SDK
```

For another agent, write an adapter with the [agent adapter SDK](sdk.md): Unbent then runs it like the
built-in ones, attaches its MCP server and hooks where the agent supports them, and `unbent agents check`
tells you whether the adapter keeps the contract.

What happens:

1. Unbent builds a task scoped to the component (`implementation.path` and `implementation.tests`) and to
   the components whose contracts let them use it, so an interface change can update its callers. Writes
   anywhere else are refused as they happen. `--component-only` keeps the scope to the component itself,
   and `--also a,b` names further components the task changes: their contracts join the prompt and their checks must pass.
   It compiles the component's context into the prompt.
   If the work turns out to need another component, Unbent decides whether the task may change it: see
   [When a task needs another component](#when-a-task-needs-another-component).
   - New code goes into a new component: the agent calls `propose_component` for the folder first, and the
     proposed component's code is then in scope. `propose_dependency` wires it in (for example, orders may
     use the new fraud component). Unbent writes those contract changes, not the agent. They count as
     proposals in the run report, not as scope breaches. A person still accepts the proposed component,
     and an owner approves the new dependency before `unbent contracts check` passes.
   - A new dependency between components that already exist is refused. That is a decision for a person
     (`propose_plan`).
2. It runs the agent headless. Claude Code runs as `claude -p` with `acceptEdits`, the Unbent MCP server,
   the edit hook, and a pre-edit hook that makes `.unbent.yaml` read-only. Codex runs as `codex exec` in the
   workspace-write sandbox with the MCP server and the same hooks, passed for the run only. GitHub Copilot runs as `copilot -p` with the MCP server and the same hooks, put
   in `.github/hooks/` for the run and removed afterwards. Google Antigravity runs as `agy -p` with the MCP
   server, put in `.agents/mcp_config.json` for the run and removed afterwards. It has no hooks, so Unbent
   checks its work after each round, not each edit.
   The agent does not verify or submit evidence in a task run. When it stops, Unbent verifies every
   component it changed, alongside the task's acceptance checks, and records the evidence itself.
   Generated files (bytecode, caches, installed packages) never count as changes.
3. Unbent then checks the result independently: files changed outside the scope (contract edits that are
   not Unbent-written proposals count as outside it), contract violations,
   the component's `verification` list, and the evidence gate. A task does not pass, whatever its code
   looks like, until the agent has verified and submitted evidence for what it changed.
4. Files changed outside the scope are put back by Unbent itself when git holds their exact starting
   content. If nothing else failed, the task passes without another agent round.
   If anything fails, the problems go back to the agent, up to `--cycles` (default 3). The next round
   continues the agent's own session (`--resume` for Claude Code and Copilot, `codex exec resume` for
   Codex), so it gets only the problems, not the whole task again. A round that changes nothing and
   ends with the same problems gets one fresh session instead (only what is still wrong, on
   `--escalate-model` or the policy's `models.escalate` if set); if that does not help, the run stops
   rather than paying for more rounds.
   - Risk: a task is high risk when a component it touches is security-classified or may call an LLM,
     or when its blast radius reaches `architecture.blast_radius`. The policy's `models.low_risk` and
     `models.high_risk` pick the model per tier; `--model` overrides both.
5. The run is written to `.unbent/runs/<task>.json` and appended to the evidence ledger.

#### When a task needs another component

A sale price for `catalog` may need a new field in `models`. The agent either edits the file or calls
`request_scope` with the component and the reason. Unbent decides both the same way, and also finds
changes made by shell commands or by agents without hooks.

It is granted when all of these hold:

- the contract of the task's component already lets it use the other one, or that of a component in the
  task's scope because it uses the task's component;
- the other component has no `security.classification`, and the policy does not protect its files;
- fewer components depend on it than the policy's `architecture.blast_radius`, if that is set;
- no other agent is changing it at the moment;
- the task has been granted fewer than three others (`architecture.max_extensions`).

Then more is checked. The added component and every component whose contract uses it directly must pass
their own verification. The task may add to the component or fix it, but not remove what it offers others.

Contracts stay read-only and forbidden dependencies stay forbidden. When Unbent may not grant a component
the work needs, the run stops after that round and names it (`needsPerson`), instead of paying for more
rounds. It still passes if the task's own acceptance checks show the work was done without it. A person
decides with:

```bash
unbent scope list                                        # what was asked, decided and why; interface changes
unbent scope allow catalog models --by "<your name>"     # tasks on catalog may change models too
unbent scope refuse catalog models --by "<your name>"    # say no: a mission tries once without it (--note tells why)
unbent scope revoke catalog models --by "<your name>"
```

Agents may not run `allow` or `revoke`. `--component-only` fixes the scope for one task, and
`architecture.scope_requests: ask` in the policy leaves every request to a person.

Each decision is in the evidence ledger with its reason. So is what a passing task changed in each
component's interface: parts added, changed and removed, and who uses them. The next agent working on or
near that component gets recent changes in its prompt. On a mission, agents whose components use a changed
interface get a message.

Use `--allow-tools Bash` if the agent should be able to run commands (e.g. tests) under Claude Code.

`--max-cost <usd>` and `--max-tokens <n>` set a budget: once the engine has reported that much use, no
further correction cycle starts, and the report says why it stopped (`budgetExceeded`). With
`unbent parallel` the budget applies to each part. Engines that report no cost or tokens are only
limited by `--cycles`. `--warn-cost` and `--warn-tokens` set a soft budget: passing it is reported and
recorded, and the run carries on. Both budgets default to the policy file's (see
[Policy and interventions](governance.md)).
Use `--model` to pick a model.

## 4. Let an agent map the architecture

For a repository without contracts (or with only some), **Unbent: Map Architecture with an Agent…**
(also in the Unbent view's welcome screen), or:

```bash
unbent architect . --engine claude        # or codex, copilot, or cmd:<command>
unbent architect . --engine claude --verify   # also run the test commands it writes
```

Unbent first writes its own draft, at no cost: one contract per source folder, with the imports the
code has today as its dependencies. The agent then completes the draft (descriptions, types,
interfaces, and merging or splitting components where the folders are the wrong grouping) instead
of writing every contract itself. Then Unbent checks the result against the code and sends problems back
(up to `--cycles`, default 3). It checks that:

- every source folder is covered;
- `dependencies.allowed` matches what the code imports: missing ones are UNBENT-001, unused ones UNBENT-030;
- the contracts are valid, interfaces exist, and paths exist;
- no code changed. With Claude Code a hook blocks any edit that is not to a new contract, and
  contracts that already existed are off limits. Copilot and Codex get the same hook; a change made another way is reported as a failure.

Every new contract is marked `status: proposed`. Read them, check the permissions (especially
`llm_calls: allowed`), and accept them. Verification commands the agent wrote are **not run** unless
you pass `--verify`, because nobody has reviewed them yet. The run lists them so you can check them first.

In a live test on the example with its contracts deleted, Claude Code mapped the 4 components in one
cycle (88 s, $0.23), with the same dependency graph as the hand-written contracts.

## Keeping agent cost down

Unbent's own checks (validation, verification, the design comparison) run locally and cost nothing.
What costs money is the agent's tokens, so Unbent keeps what it adds to them small:

- **The prompt carries only the design the task needs.** A component whose design has more than 40
  elements shows full signatures only for the modules the task names and for parts still to build or
  fix. Every other module gets one line: it is built as designed, so its code says the same, and
  `get_component_structure` has the rest. The agent is told the context is already in the prompt, so it
  does not fetch it again over MCP.
- **Only the files the task needs, ranked.** Each file of the component, of the components it may use
  and of its direct dependents is scored on five signals: S = 0.30 A + 0.25 T + 0.20 D + 0.15 I + 0.10 V,
  where A is architectural relevance (its own code, a provider's, a dependent's), T task relevance (the
  task's words in its path, public symbols and text, rarer words counting more), D dependency distance,
  I interface relevance (defines the component's interface types or holds parts still to build) and V
  verification relevance (open violations, tests). The first three files that have to do with the task
  get an outline (the public symbols it names); the component's other files, and other components' files
  the task's words point to, are named; the rest are counted. All of it within the context budget (400
  tokens by default, `--context-budget`; 0 gives the layout before 1.7). `unbent context <component>
  --task "…" --rank` shows every file's scores. The weights are a starting point, to be calibrated with
  benchmarks.
- **Large architectures stay short.** Past 12 other components, "Must not import" states the rule and
  names only the likeliest offenders (components that use this one, providers of its providers); past
  12 dependents, only the direct ones are named. The hooks enforce the rest either way. A task prompt is
  then about the same size at 50 components as at 500 (see [the benchmarks](benchmarks.md)).
- **The most stable text comes first.** Prompt caches match on an exact prefix, and Claude, the OpenAI
  models behind Codex and the models behind Copilot all cache that way. A governed prompt opens with
  rules that are word for word the same for every task, then the component's contract and design (the
  same for every task on that component), and only then the task, its scope, the full design of the
  parts the task names, the ranked files and any feedback. The run report's `prompt` says how many
  tokens the shared part has and whether it reaches the 1,024 tokens these providers need before they
  cache anything.
- **Compact tool results.** MCP results are compact JSON, and `run_verification` returns what failed
  and why (passing checks by name only). The full report goes to the ledger, not into the agent's context.
- **Correction rounds continue the session.** A failed check costs a short follow-up message, not a
  fresh run that rereads the repository.
- **Fewer turns.** Every agent turn resends the conversation, so Unbent asks for as few as it can:
  `submit_evidence` runs the verification itself when it is missing (one call, not two), agents are
  not asked to call `validate_change` or `check_dependency` for what the hooks already check, and a
  governed task's MCP server lists only the six tools a task uses.
- **Problems are caught at edit time.** The pre-edit hook refuses a forbidden import before it is
  written, and the post-edit hook reports an edit that breaks a designed signature (UNBENT-034) at
  once, instead of after a whole round.
- **The architecture is drafted for free.** `unbent architect` starts from Unbent's static draft, and
  **Draft Architecture from Code** costs no tokens at all.

**What Unbent adds is measured.** A governed run counts the text Unbent itself put into the agent's
context (prompt, tool results, hook messages) and reports it as `unbentOverhead` in the run report and
as `unbentChars` in benchmark runs. In the 1.2.0 benchmark, Codex used about 2,000 more uncached input
tokens per run with Unbent and Copilot about twice as many. Unbent's prompt is 400 to 550 tokens and a
verification result about 350, so most of that difference comes from the extra turns (verifying,
submitting evidence) and from cache misses on the agent's side, which the meter now lets a benchmark
separate. Copilot's cache also varies a lot between identical runs without Unbent (7,500 to 21,000
uncached tokens for the same task), so compare its numbers over many runs.

**Estimates before, actual after.** Before a governed task starts, Unbent estimates its input tokens
from the prompt's size and what earlier runs used per prompt token: the component's own runs if there are
at least two, else the engine's, else all runs, else a default of 12 times the prompt. The range is the
middle half of those runs (at least four), or half to double the middle. The run report and the ledger
record the estimate next to the usage, `unbent task` prints both, and `unbent estimate --accuracy` lists
them for every run. `unbent estimate <component> "<task>"` gives the estimate without running anything.

**A retry starts from the last attempt.** When a governed task fails, its report stays in
`.unbent/runs/`. Run the same task again (or one sharing most of its words) on the component and the
prompt starts with what that attempt did: the files it changed, the problems still open when it stopped,
and what the agent said last. `--retry <task id>` names the run to start from; `--fresh` starts clean.
Once a run of the task passes, later runs no longer start from the failure.

**Task memory, scoped to components.** Every problem a governed task's rounds run into (a forbidden
import, a failed check, a file outside the scope) is kept as a pitfall of that component, with how many
times it happened, in `.unbent/memory.json`. People add decisions and notes with `unbent memory add`.
Each task's prompt gets the six most relevant: people's notes first, then pitfalls by how often and how
recently they happened and how well they match the task. Parallel parts, which run in worktrees, read
and add to the repository's memory. `unbent memory` lists it; `unbent memory forget <id>` drops a note.

**What each agent supports.** `unbent agents` asks each installed agent for its version and states what
Unbent can do with it: Claude Code supports everything; Codex and the Copilot CLI check shell commands
only where their hooks see them, and Codex reports tokens but not cost. Antigravity has no hooks: Unbent checks
what it changed after each round. Isolated on macOS, it cannot run commands itself, and it needs the default
network setting (`all`). A `cmd:` engine gets the compiled
context and nothing else, since Unbent cannot see inside it.

**What governance costs, measured.** Every hook call records how long the agent waited for it (the whole
hook process) and how much text it sent back; every MCP tool result and governed prompt records its
size. `unbent interventions` and the Governance Monitor show the totals per agent and per session: time
in hooks (mean and p95) and the tokens Unbent added, by prompts, tool results and hook messages. The
records are in `.unbent/overhead.jsonl`.

`unbent bench` measures the result: see [the benchmarks](benchmarks.md).

## 5. Keeping the architecture current as agents work

When an agent adds code that no component covers, the architecture has to grow with it:

- The agent calls `propose_component` (or runs `unbent propose <folder>`). Unbent writes the contract:
  the allowed dependencies are what that code imports today, and `llm_calls` is always `forbidden`.
  An agent can add a component to the map, but it cannot grant one LLM access. If the code imports
  an LLM SDK, that shows up as UNBENT-002 until a person decides.
- The evidence gate treats changed code outside every component as unfinished work. The Claude Code
  Stop hook sends the agent back to propose it, then to verify it and submit evidence for it.
- Other components still cannot import the new one until their own (reviewed) contracts allow it.

In a live test, Claude Code was asked to add `src/billing/`. With no other instruction, it wrote the
code, called `propose_component`, `run_verification` and `submit_evidence`, and the diagram showed
the new component (proposed, verified) within a second.

## 6. The architecture explorer

**Unbent: Show Architecture** redraws whenever contracts, source files or `.unbent/` change on disk.
So it follows agents wherever they run: Claude Code or Codex in a terminal, in VS Code, or in a
governed task.

- **Detail levels: System, Modules, Classes, Functions** (keys 1 to 4). *System* is the high-level design: components and their dependencies. *Modules* is the low-level design: every component as a lane with its modules, and the imports between them. *Classes* and *Functions* show every component at that depth, with which class or function uses which, across components; red links break a contract. They show what is linked to other code; *All elements* shows the rest, *Links inside components* adds internal links. Click a lane's header to show only that component and what it is linked to. You choose how deep to go, for the whole system at once.
- **Large drawings.** Links between the same two components are bundled into one trunk with a count; hover or select an element to see its own links (turn off *Bundle links* to see them all). When the drawing is larger than the screen, a minimap in the corner shows where you are: click or drag in it to move.
- **Drill down** into one component instead: a component (its modules, each with its classes and functions), a module (classes with their method signatures), and a class. Double-click or press Enter to drill in, from the system or from any level view. Use Escape, Backspace or the breadcrumbs to drill out. Search (`/`) finds any component, class or function.
- **How far it is.** Every component, and every part of one that is not finished, says *Complete*, *Partial* or *Gap*, with the reason in the panel: "4 of 8 designed parts built", "only a skeleton", "no tests", a check that failed, a contract error, a requirement that nothing shows to work. Unbent reads this from the contracts, the code and its own records, not from what an agent says. Click *complete*, *partial* or *gaps* in the summary bar to see only those. Requirements that no component builds are drawn as gaps too. In a terminal: `unbent gaps`.
- **Comments, beside the diagram.** Press `C` or **Comments**, select a component, a module, a class, a function or a line between two components, and write. People reply and resolve. An agent that works on that component is given the open comments with its task; it may reply (`unbent comments reply`), not settle them. They are kept in `.unbent/comments.jsonl`; commit it to share them. `unbent comments` lists them.
- **Recommended components** are drawn dotted, with dotted lines to what they would connect to. Unbent shows the ones a contract already names and nobody made. **Recommend** asks your assistant for more, with the reason, the gain and the risk of each; Unbent drops any that would break a contract. **Accept** writes the contract and who may use it, **Discuss** opens it in the chat, **Dismiss** leaves it out for good. Nothing joins the architecture before you accept it. In a terminal: `unbent recommend`, `unbent recommend accept <id>`.
- **Export** saves one document: the high-level design (components, connections, gaps, recommendations) and the low-level design (each component down to its functions, with what is not built and the open comments). `unbent document --out design.html`, with `--level hld` or `--level lld` for one of them.
- **Docstrings and connections.** The inspector shows an element's documentation from the code, and lists what it *uses* and what it is *used by*, across components. Click one to go there.
- **Review an agent plan on the diagram.** When an agent proposes a plan, the explorer opens a review: the components it asks to change are ringed in blue, everything else is dimmed, and each new dependency it asks for is drawn as a dashed blue arrow. A panel shows the task, the paths, the rationale and *Approve* / *Reject* (in a browser, the commands to run). Click the plan in the summary bar to reopen it; Escape closes it.
- **History** (system view). A time bar replays every commit that changed a contract: components that appeared are outlined green, new dependencies are drawn green, and each card shows how much evidence the ledger held by then. Drag it, press ▶ to replay, or use `[` and `]` to step; Escape returns to now.
- **Runtime.** After `unbent runtime record`, each component shows the p95 latency of calls into it as a colour scale, green to red: against its `p95_latency_ms` budget when it has one, otherwise against the slowest component. Calls that no contract allows are drawn as red dotted lines.
- **Design status everywhere.** Each element is ● built, ○ planned (designed, not in the code yet), ◐ different (built with another signature), or · not designed (in the code only). Each component shows a progress bar of how much of its design is built.
- **Edit on the graph** (system view). Drag from the dot at the bottom of a card to another card to allow that dependency; if it would make a cycle, Unbent says so first. Click a dependency to select it: remove the permission, or, for a red violation, allow it. A component's inspector edits its description, type, input and output types and API operations, marks it as an entry point, and deletes it (other contracts stop allowing it; its code stays and shows as unmapped). Every change is a comment-preserving edit to the contract, saved through the editor.
- **An inspector** for the selected item: the designed and actual signatures side by side, the differences, findings, dependencies, and actions.
- **Agents at work:** *agent editing* (a Claude Code session with Unbent's hooks changed it in the last 30 minutes and hasn't verified it), *verified* (a passing verification is newer than the code), or *changed since verified*. **Proposed** components are dashed, with *Accept*. Code that no component covers is dotted, with *Add to architecture*.
- **A mission at work.** Each component shows what the mission does to it as it happens: waiting, at work and by which agent, being checked, being repaired, done or stuck. The bar at the top follows the phases. New dependencies light up when they appear. It is read every 2 seconds while the view is open.
- **Activity** sits behind the bell: a badge counts new events, a toast shows each new one (mute them in the drawer), and the drawer lists sessions, verifications, evidence and runs.
- **Pan and zoom:** drag the background, scroll, or pinch (Ctrl or ⌘ with the wheel). Press F to fit.

### Building a design with an agent

**Build with agent** (in the explorer, or **Unbent: Build Design with Agent…**) runs a governed task
with `--require-design`. The agent gets the design in its task context, and the task passes only when
every planned element exists with its designed signature (no UNBENT-033 or 034), there are no
violations, and verification passes. Anything still missing is sent back to the agent. From the
command line:

```sh
unbent task billing "Implement the planned design" --engine claude --require-design
```

VS Code also shows a notification when an agent proposes a component.

Without VS Code:

```bash
unbent diagram . --out architecture.html --watch   # open it in a browser; the page reloads itself
unbent diagram . --out ARCHITECTURE.md --watch     # Mermaid in Markdown (GitHub renders it)
unbent diagram .                                   # Mermaid to stdout
```

"Agent editing" comes from the hook's session records, so it needs the Claude Code hooks.
Codex sessions show up through file changes and evidence, but not as "editing".

## 7. Agent plans: least privilege, scoped by architecture

Before it edits, an agent can declare a plan: the task, the components it will change, any extra paths,
and any new dependency between components it needs (`propose_plan`, or `unbent plan propose`). A person
approves or rejects it (**Unbent: Review Agent Plan**, a notification, or `unbent plan approve`).

- While a plan is *pending*, the PreToolUse hook refuses every code edit.
- Once *approved*, edits outside its components' paths are refused **before they are written**.
- Approving a plan with new dependencies adds them to the contracts, and the decision is recorded as evidence.
- **The design must hold together** (`check_design`, `unbent design`). Approval is refused when the plan's new
  dependencies create a cycle, or when a component it builds that has no code yet is reached by no entry
  point or names an interface type no component owns. `propose_plan` tells the agent at once. A person can
  approve anyway (**Approve anyway**, or `--allow-design-problems`); the ledger records what was accepted.
  Problems the design already had elsewhere never block a plan, so the plan that fixes them can be approved.
- `UNBENT_REQUIRE_PLAN=1` makes a plan mandatory: without one, edits are refused with instructions to propose one.
- A governed task (`unbent task`) runs under an approved plan for its component automatically.

Independently of plans, the PreToolUse hook now refuses a write that would **add** an UNBENT-001 or 002
violation (it checks the proposed content before it reaches disk), and refuses writes to Unbent's own
records (`.unbent/`, `.unbent-approvals.jsonl`). Set `UNBENT_PREVENT=0` to go back to reporting after the edit.

## 8. Parallel agents, one per component

```yaml
# parts.yaml
goal: Support refunds end to end
parts:
  - { component: agent-registry, task: Register a refunds-agent for the "refund" intent }
  - { component: intent-router, task: Route refund requests by keyword }
```

`unbent parallel parts.yaml --engine claude` (or **Unbent: Run Agents in Parallel…**) starts one governed
agent per part, at the same time, each in its own git worktree of the current working tree and limited to
its component by an approved plan. Parts must name different components whose paths do not overlap, so
their patches cannot conflict. Parts that pass are combined in a separate integration worktree, and
Unbent checks the combination there (architecture errors, and the full verification of each changed
component). Only if all of it passes is the combined change applied to your working tree, after
`git apply --check`. If anything fails, or a verification is only incomplete, your working tree is left
exactly as it was and the combined patch is saved in `.unbent/runs/parallel-<id>.patch`. Nothing is
committed. `--concurrency n` limits how many run at once; `--keep` keeps the worktrees.

**Unbent: Show Architecture** follows the run live: one lane per agent with its state, correction cycle,
files changed so far and violations, and the components being worked on are outlined on the diagram.
The lanes open by themselves when a run starts; click *Parallel run* in the summary bar to reopen them.
Progress is written to `.unbent/runs/parallel-live.json`, so `unbent diagram --watch` shows it too.

### Mixed agents in one run

Different agents can work side by side (2.1). List them in the parts file, in order of preference, with
limits for each. A part can name its agent, or the capabilities its agent must have:

```yaml
goal: Support refunds end to end
agents:
  claude: { max: 2 }                 # at most two parts at once
  codex: { max: 1, maxCostUsd: 2 }   # and a hard budget per part on this agent
  copilot: {}
  antigravity: {}
parts:
  - { component: agent-registry, task: Register a refunds-agent, engine: codex }
  - { component: intent-router, task: Route refund requests, requires: [preEditRefusal, holdUntilEvidence] }
  - { component: billing, task: Add refunds to the ledger }
```

`unbent parallel parts.yaml` (no `--engine`) then gives each part to the first agent that:
- is installed;
- has the capabilities the part requires (see `unbent agents`): `preEditRefusal`, `holdUntilEvidence`,
  `resume`, `mcp`, `shellCommands` (checked everywhere), `tokens`, `dollars` or `cancellation`;
- has a free place.

A part on a component that is security-classified, may call a model or that many others depend on goes to an agent that can be refused
an edit before it is made (Claude Code, Codex, Copilot), as long as one of the run's agents can and is not paused. The same holds for
every part when the policy is strict. An agent you name with `engine:` is used as you say.

**When an agent fails for reasons of its own**, the part goes to the next capable agent: it would not
start, crashed, or its runs never finished and it changed nothing. Its worktree is reset first. A part
whose agent broke a contract, strayed out of scope or failed its checks is **not** handed on, because the
work failed, not the agent. The run's output, the report and the `parallel-run` evidence record which
agent did each part and which agents it was handed on from. What a failed attempt spent counts towards
the part's usage.

Refactoring and decomposition plans take mixed agents too. Their tasks come from contracts, not a
parts file, so give the agents on the command line, in order of preference, with an optional limit:
`unbent refactor run --agents claude:2,codex` or `unbent graph plan <id> --agents claude:2,codex`.

### Task graphs: many tasks, saved as they go

A task graph runs many tasks that build on each other (2.1). It is saved in `.unbent/graphs/` after every
change, so it survives a crash. Make one from a parts file whose parts say what they build on, or from an
approved refactoring or decomposition plan:

```yaml
goal: Refunds end to end
agents: { claude: { max: 2 }, codex: { max: 1 } }   # optional, as for unbent parallel
parts:
  - { component: billing, task: Record refunds, priority: 1 }
  - { component: intent-router, task: Route refund requests, after: [billing] }
  - { component: agent-registry, task: Register a refunds-agent }
```

```bash
unbent graph create parts.yaml        # or: unbent graph plan <approved plan id>
unbent graph run --engine claude      # --concurrency n (default 2) and the parallel options
unbent graph show                     # states, what each task waits for, the critical path
unbent graph add <id> billing-audit "Audit refunds" --after billing   # also while it runs
```

- **No waves.** A task starts as soon as the tasks it builds on have passed. Among ready tasks, higher
  `priority` goes first, then the task that holds up the longest chain (the critical path).
- **Each task runs like one part of `unbent parallel`:** its own worktree, a plan scoped to its component,
  and the integration check. Integration happens one task at a time, on the working tree as it is then,
  so each task is checked together with everything applied before it.
- **Failures.** A task that fails its checks stays failed, and only the tasks that build on it are
  skipped; the rest go on. A run that breaks (a crash, no agent could start) is tried again, up to
  `maxAttempts` (default 2).
- **Crashes.** A running task holds a lease that its runner renews. If the runner dies, the next
  `unbent graph run` takes the task back (at once on the same machine, or when the lease runs out) and
  continues. What passed stays passed.
- **Resuming.** Run a failed or cancelled graph again after a fix: everything that did not pass gets
  another go.
- **Stalls.** With `--stall <seconds>`, a task whose run reports no progress for that long (no cycle, no
  check, no agent message) is stopped and tried again, as a crash would be. `unbent graph show` prints
  how long ago each running task last made progress. The agent and check timeouts still apply in a run.

The finished run is recorded in the `_graph` ledger, and each task's run in its component's ledger.

**Budgets and estimates.** Each task gets an estimate when it is added: the tokens (and dollars, once
earlier runs were priced) its prompt is expected to lead to, from earlier runs of that component and
agent, as `unbent estimate` works it out. `unbent graph show` prints the tokens expected for what is
left, and the critical path is the longest chain in expected work, not in number of tasks. Give the
whole graph a budget in the parts file (`budget: { maxCostUsd: 20, maxTokens: 2000000 }`) or with
`unbent graph budget <id> --max-cost 20`:
- before a task starts, its high estimate is reserved against what is left. A task that does not fit
  waits for running tasks to finish, and if it still does not fit, the graph stops with the reason;
- each run gets a hard cap of what is left, less what the other running tasks hold. Budgets are checked
  between correction cycles, so a single cycle can still go past the cap;
- what every attempt used is recorded per task. Raise the budget and run the graph again to continue.

### Refactoring plans: from a reviewed design change to agent tasks

Make the design change in the contracts first (add a component, change an interface, move a
dependency, remove a component), then:

```bash
unbent refactor plan --base main --goal "Cache answers"   # or --base snapshot:before
unbent refactor approve                                     # a person, for these exact contracts
unbent refactor run --engine claude
```

`plan` compares the contracts with the base and gives each component one task: **build** a new one,
**change** a changed one (the task lists what changed), **adapt** a component that uses an interface
that changed under it or a component that was removed. Tasks are ordered in waves, providers first:
a component that uses another in the plan runs in a later wave. A removed component's code is left for
you to delete. Design problems (cycles, unreachable or unowned components) that touch the change refuse
approval unless you pass `--allow-design-problems`. Approval is recorded in the evidence ledger and is
for the contracts as they are: change them afterwards and `approve` and `run` refuse until you make a
new plan. Agents may not run `unbent refactor approve`.

`run` runs each wave like `unbent parallel` (one worktree and one scoped agent per component, the
combination checked before anything is applied), and starts the next wave from the applied result. A
task that fails blocks only the tasks that build on it (the components that use it, and theirs, are
skipped); the others still run. After every wave the plan is saved with how each task ended, so
`unbent refactor run <id> --engine e --resume` picks up where it stopped and skips what passed. Plans
are kept in `.unbent/refactors/`; `unbent refactor show` prints the latest.

### Splitting a task along the architecture

```bash
unbent decompose "Show invoices in the customer's currency"   # or --components billing,rates
unbent refactor approve task-20261223T101500
unbent refactor run task-20261223T101500 --engine claude
```

`decompose` finds the components the goal is about (its words in their contracts, then in their code's
names; rare words count more), gives each one part scoped to that component, and orders the parts in
waves by the contracts' dependencies: a provider's part runs first, and the parts that use it start from
its finished work and are told so. Name the components yourself with `--components`; `--max` caps how
many it picks. The result is a plan like a refactoring plan: reviewed, approved, then run wave by wave.

### Stopping a run

`unbent cancel` (from any terminal), or Ctrl+C in the one running it, stops a task, parallel or plan run:
the agents' processes (and everything they started) are stopped, no further round, part or wave starts,
and nothing is applied to the working tree. A parallel run keeps the passing parts' combined patch in
`.unbent/runs/`; a plan run saves its progress for `--resume`; `unbent task ... --retry <id>` starts a
task again from what the cancelled one did. A second Ctrl+C quits at once.

### Missions: from a requirements document to milestones (2.2)

```yaml
# mission.yaml
id: shop
goal: A shop that takes orders
prd: docs/prd/orders.md
agents: { claude: { max: 2 }, codex: { max: 1 } }
milestones:
  - id: data
    tasks:
      - { component: store, task: Add the order table }
  - id: api            # follows data unless it names `after:`
    tasks:
      - { component: store, task: Add order queries }
      - { component: api, task: Add POST /orders, after: [store] }
```

`unbent mission draft docs/prd/orders.md --out mission.yaml` writes such a file from a document with
`## Milestone: <title>` headings and `- <component>: <task>` bullets. Edit it, then run
`unbent mission start mission.yaml` and `unbent mission run shop`. Each milestone is a task graph
(`unbent graph show shop.api`), so everything about graphs (budgets, stalls, resuming) holds.

Agents on a mission have six more MCP tools: `send_message`, `request_clarification`, `handoff_task`,
`report_blocker`, `get_task_status` and `remember_for_mission`. Messages, answers and shared findings are
kept in `.unbent/missions/` and reach every later task's prompt. A question or blocker holds the mission
until you answer it: `unbent mission show` lists them, `unbent mission answer <id> "<text>"` answers.

### Defects, repairs and review (2.3)

**What is solved leaves the list.** A defect is closed when its checks pass, whoever solved it, and you do
not have to say so. A passing verification of the code as it is now counts, whether a task, a mission, the chat, an assistant, the
editor or `unbent verify` ran it. Code changed by hand is checked by VS Code once it has been left alone for 20 seconds, in a trusted
folder and without a model (setting `unbent.checkDefectsAutomatically`). `unbent defects check`, or `/defects` in the chat, checks
every open defect at once. A finding of a person or reviewer, and work that was not done, are more than their checks and stay until
they are dealt with. A
mission also looks again at a defect it had given up when the code changes, and stops repairing when repairs keep ending in the
same failure after a change of approach.

**Codex, Copilot and other agents get every step.** Claude is given the task, its limits and the contract. The others get the same, and
after it numbered steps: what to read, where they may write, the exact commands to run until they pass, and how to end.

A failed graph task is a registered defect (`unbent defects list`). `unbent defects repair <id> --agents
claude,codex,gemini` gives it to the first listed agent that did not cause it and has not tried it, then
runs the component's verification itself; only a passing verification marks it repaired. Agents can
report defects (`report_defect`) and ask for review (`request_review`). `unbent review run <id> --engine
codex` has another agent review the change without editing it; contract errors or failing checks decide
"changes" regardless, and a reviewer who disagrees with passing checks leaves a dispute for you
(`unbent review decide <id> approve|changes --by "<name>"`).

### Isolated workers and the kill switch (2.4)

`unbent parallel parts.yaml --isolate-agents` (and the same on `task`, `graph run`, `mission run`) runs each
agent in the operating system's sandbox:
- it writes only its worktree;
- contracts, the policy, approvals and `acceptance/` tests are read-only to it, even if it skips its hooks;
- it sees only its own credentials.

The sandbox is the macOS sandbox, bubblewrap on Linux, or a Docker or Podman container on Windows (and
anywhere with `UNBENT_ISOLATION=container`). For containers, build the image agents run in once with
`unbent worker image --build`, or name your own with `UNBENT_WORKER_IMAGE`. `unbent worker` shows what this
machine uses.

`--network none|model|all` sets the agent's network:
- `none` is no network.
- `model` lets it reach its model's API: outbound HTTPS to public addresses, nothing else. On macOS the
  sandbox filters the port. On Linux and in containers the agent has no network of its own, and its only way
  out is Unbent's egress proxy, which also refuses loopback and private addresses. Refused connections are
  listed at the end of the run.
- `all` is the default.

Quotas (`--cpu-seconds`, `--memory-mb`, `--disk-mb`) are enforced by the kernel where the system allows it:
- CPU time: everywhere (`ulimit -t`; a Job Object on Windows; the container's limit).
- Memory of the whole process tree: a cgroup on Linux (a per-process limit without systemd user scopes), a
  Job Object on Windows, the container's limit. macOS has no unprivileged memory limit: it is sampled every
  half second there, unless you use a container.
- Disk: each file the agent writes is capped by the kernel (POSIX, containers); the worktree's total is
  sampled every 2 seconds, on Windows too.

`unbent enforcement` shows what is enforced for each agent and by what. `unbent kill` stops every agent
in the workspace at once, and none starts again until you run `unbent kill --release`.

### The flight recorder (2.4)

`unbent record show --mission shop` is the mission's timeline. Every event names its agent and links to
what caused it: `unbent record why <event-id>` explains a repair or a refusal back to the run that
started it. `unbent record interventions --mission shop` shows which agent was refused what, which
rules keep recurring, and who repaired whose defects. `unbent record export record.json` gives a
redacted, tamper-evident copy to share; `unbent record verify record.json` checks one.

## 9. Runtime conformance

Imports are not the whole story: dependency injection, plugin registries, `importlib` and HTTP calls to LLM
APIs are invisible to static analysis. `unbent runtime record -- <command>` (**Unbent: Record Runtime
Behaviour…**) runs a command, usually your tests, with a zero-setup Python tracer: it records calls between
your source files, their duration, and outbound connections. For other languages, export OpenTelemetry
spans as OTLP JSON and run `unbent runtime import <file>`. Spans map to components by `code.filepath`,
`unbent.component` or `service.name`.

From then on, analysis reports UNBENT-050 to 052 (see [rules](rules.md)), agents can call
`get_runtime_behaviour`, the explorer draws undeclared runtime calls, and the `runtime_conformance`
check can gate verification. `unbent runtime check` prints the summary.

Each recording or import is stamped with the code it observed (every component's source digest).
`runtime_conformance` only uses traces of the component's current code: change the code and the check is
`insufficient` until you record again. An import vouches that its traces come from the code as it is
now. A p95 budget is judged only with at least `p95_min_samples` timed calls (default 20).

## Evidence

`.unbent/evidence/<component>.jsonl` is an append-only log. Each record has a timestamp, the git commit, the
contract hash and a `source`:

- `unbent`: Unbent produced it (verification runs, governed task runs).
- `agent`: an agent's claim, from `submit_evidence` or `unbent submit`.

An agent's claim is only recorded when Unbent can back it. Its verification of the component must have
started after the newest change to the component's files, and passed. No Unbent errors may be open. The
claim stores the id of that verification run, so every claim in the ledger points at the check behind it.

### The evidence gate

Work on a component counts as done only when, for each component whose files changed:

1. Unbent ran the component's **full** verification (every check its contract requires) on exactly the
   current code and contract, and it passed. Each run records a digest of the component's files and the
   contract's hash; any change, by an edit tool, a shell command or a person, makes it stale;
2. an agent claim is bound to that verification run;
3. the claim's `files_changed` lists every file that actually changed.

A run with `--only` (or the MCP tool's `checks`) is a partial diagnostic. It is recorded, but never
counts as evidence, and a run that executes no check is `incomplete`, never `passed`.

The Claude Code Stop hook and the governed task runner both enforce this. Agents without MCP tools can
satisfy it from a shell: `unbent verify <component>`, then
`unbent submit <component> --summary "…" --files a,b --tests "…"`.

A contract with no `verification` list still gets `schema_validation` and `contract_validation`, so
"verified" never means that nothing ran.

### A tamper-evident ledger

Each record carries `prev`, the hash of the record before it in the same file, and `hash`, the SHA-256
of its own content. Editing, deleting, inserting or reordering a line breaks the chain, and
`unbent evidence verify` (**Unbent: Verify Evidence Ledger**) says where. Records from before 1.1 are
accepted at the start of a file.

A chain cannot show a cut: removing the last records of a file, or the whole file, leaves a valid chain.
`unbent evidence checkpoint` records every ledger file's record count and last hash in
`.unbent-checkpoints.jsonl`, signed when you have a key. Commit it. From then on `evidence verify` (and
`unbent gate`) also reports records removed or rewritten since the checkpoint, and deleted ledger files.
To protect the checkpoint itself, add `--anchor <folder>` or set `UNBENT_CHECKPOINT_ANCHOR` to a folder
outside the repository (a separate disk, a synced folder, a CI artifact store): a copy goes there, and
verification reads it too. Checkpoint at the end of each session or CI run.

`unbent keygen` creates an Ed25519 key outside the repository (`~/.config/unbent/signing-key.pem`, or
`$UNBENT_SIGNING_KEY`) and puts its public half in `.unbent/trusted-keys/`. From then on records and
approvals written on that machine are signed; `unbent evidence verify --require-signed` also rejects
unsigned or untrusted records. A key on the same machine as an agent can be read by that agent: for
stronger guarantees, keep it in CI or on another machine.

`unbent compliance` (**Unbent: Export Compliance Report…**) arranges the ledger, plans and approvals as
evidence for SOC 2 (CC8.1, CC7.2), ISO/IEC 42001 Annex A (A.6.2.4, A.6.2.6, A.6.2.8) and the EU AI Act
(Art. 12, Art. 14), and names the gaps. It organises evidence; it is not an audit opinion.

View it with `unbent evidence` or **Unbent: Show Evidence**. Whether to commit `.unbent/` is a team choice:
committing gives an audit trail in history, ignoring keeps diffs clean.
