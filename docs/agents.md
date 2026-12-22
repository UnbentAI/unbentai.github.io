# Working with coding agents

Unbent does not replace Claude Code, Codex or Copilot. It gives them the architecture through MCP,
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
| `calculate_impact` | Components that depend on the changed ones, transitively |
| `run_verification` | Run the contract's checks; recorded as evidence from Unbent |
| `submit_evidence` | Record the agent's claim. If nothing has verified the last change, it runs Unbent's verification first. Refused unless that verification passed and no errors are open |
| `propose_component` | Add code that no component covers to the architecture, as a proposed component |
| `get_evidence` | Read the ledger |

The server's instructions tell the agent to fetch the task context first, check imports before
adding them, validate after editing, verify and submit evidence before finishing, and never edit contracts to make a
violation go away.

## 2. Hooks: Claude Code is checked after each edit and cannot finish unverified

Pick **Claude Code: check every edit, require evidence** in the same command. It adds three hooks to
`.claude/settings.local.json`:

- `SessionStart`: records the working tree as the session starts (in git: HEAD and the files that
  already differed from it). At the end, every file that changed since then counts as the session's,
  including files written by shell commands, code generators or `git checkout`, which no edit hook sees.
  Your own uncommitted changes from before the session are not counted.
- `PostToolUse`: after every Edit or Write, the hook validates the file. If the edit introduced a
  violation, Claude gets the message back straight away (exit code 2) and fixes it in the same session.
  It also records which files the session changed, in `.unbent/sessions/`.
- `Stop`: when Claude tries to finish, the hook runs the evidence gate (below) for every component the
  session changed. If evidence is missing, stale or incomplete, Claude is sent back with the exact steps.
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

Edit hooks see the agent's edit tools, not shell commands. A file written with `echo >` in a shell is
not checked as it is written; it is caught when Unbent checks the result of the round.

## 3. Governed tasks: Unbent runs the agent

**Unbent: Run Governed Task…** (or the ▶ on a component), or from a terminal:

```bash
unbent task intent-router "Route free-text billing questions to the billing agent" --engine claude
unbent task intent-router "…" --engine codex --cycles 2
unbent task intent-router "…" --engine copilot
unbent task intent-router "…" --engine "cmd:./my-agent.sh"   # any command; prompt in $UNBENT_PROMPT
```

What happens:

1. Unbent builds a task scoped to the component (`implementation.path` and `implementation.tests`) and
   compiles its context into the prompt.
2. It runs the agent headless. Claude Code runs as `claude -p` with `acceptEdits`, the Unbent MCP server,
   the edit hook, and a pre-edit hook that makes `.unbent.yaml` read-only. Codex runs as `codex exec` in the
   workspace-write sandbox with the MCP server and the same hooks, passed for the run only. GitHub Copilot runs as `copilot -p` with the MCP server and the same hooks, put
   in `.github/hooks/` for the run and removed afterwards.
3. Unbent then checks the result independently: files changed outside the scope, contract violations,
   the component's `verification` list, and the evidence gate. A task does not pass, whatever its code
   looks like, until the agent has verified and submitted evidence for what it changed.
4. If anything fails, the problems go back to the agent, up to `--cycles` (default 3). The next round
   continues the agent's own session (`--resume` for Claude Code and Copilot, `codex exec resume` for
   Codex), so it gets only the problems, not the whole task again.
5. The run is written to `.unbent/runs/<task>.json` and appended to the evidence ledger.

Use `--allow-tools Bash` if the agent should be able to run commands (e.g. tests) under Claude Code.

`--max-cost <usd>` and `--max-tokens <n>` set a budget: once the engine has reported that much use, no
further correction cycle starts, and the report says why it stopped (`budgetExceeded`). With
`unbent parallel` the budget applies to each part. Engines that report no cost or tokens are only
limited by `--cycles`.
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
- **The fixed part of the prompt comes first.** Rules and contract come before the task, so a second
  task on the same component reuses the agent's prompt cache, which Claude and Copilot bill at a
  fraction of the normal input price.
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
- **Docstrings and connections.** The inspector shows an element's documentation from the code, and lists what it *uses* and what it is *used by*, across components. Click one to go there.
- **Review an agent plan on the diagram.** When an agent proposes a plan, the explorer opens a review: the components it asks to change are ringed in blue, everything else is dimmed, and each new dependency it asks for is drawn as a dashed blue arrow. A panel shows the task, the paths, the rationale and *Approve* / *Reject* (in a browser, the commands to run). Click the plan in the summary bar to reopen it; Escape closes it.
- **History** (system view). A time bar replays every commit that changed a contract: components that appeared are outlined green, new dependencies are drawn green, and each card shows how much evidence the ledger held by then. Drag it, press ▶ to replay, or use `[` and `]` to step; Escape returns to now.
- **Runtime.** After `unbent runtime record`, each component shows the p95 latency of calls into it as a colour scale, green to red: against its `p95_latency_ms` budget when it has one, otherwise against the slowest component. Calls that no contract allows are drawn as red dotted lines.
- **Design status everywhere.** Each element is ● built, ○ planned (designed, not in the code yet), ◐ different (built with another signature), or · not designed (in the code only). Each component shows a progress bar of how much of its design is built.
- **An inspector** for the selected item: the designed and actual signatures side by side, the differences, findings, dependencies, and actions.
- **Agents at work:** *agent editing* (a Claude Code session with Unbent's hooks changed it in the last 30 minutes and hasn't verified it), *verified* (a passing verification is newer than the code), or *changed since verified*. **Proposed** components are dashed, with *Accept*. Code that no component covers is dotted, with *Add to architecture*.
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
