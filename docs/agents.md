# Working with coding agents

Unbent does not replace Claude Code, Codex or Copilot. It gives them the architecture through MCP,
checks what they write and records evidence. There are three levels of integration. Use as many as you like.

## 1. MCP server: agents can ask

**Unbent: Connect Coding Agents (MCP)** in the Unbent view's title bar sets this up:

- **Claude Code:** adds a `unbent` server to `.mcp.json` in the workspace. Claude Code asks you to
  approve it the first time. The entry contains absolute paths for this machine, so you may prefer
  not to commit `.mcp.json`. After an extension upgrade, Unbent updates the path on startup.
- **Codex:** copies a `[mcp_servers.unbent]` block to the clipboard for `~/.codex/config.toml`.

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
| `submit_evidence` | Record the agent's claim. Refused unless Unbent's own verification passed after the last change and no errors are open |
| `propose_component` | Add code that no component covers to the architecture, as a proposed component |
| `get_evidence` | Read the ledger |

The server's instructions tell the agent to fetch the task context first, check imports before
adding them, validate after editing, verify and submit evidence before finishing, and never edit contracts to make a
violation go away.

## 2. Hooks: Claude Code is checked after each edit and cannot finish unverified

Pick **Claude Code: check every edit, require evidence** in the same command. It adds two hooks to
`.claude/settings.local.json`:

- `PostToolUse`: after every Edit or Write, the hook validates the file. If the edit introduced a
  violation, Claude gets the message back straight away (exit code 2) and fixes it in the same session.
  It also records which files the session changed, in `.unbent/sessions/`.
- `Stop`: when Claude tries to finish, the hook runs the evidence gate (below) for every component the
  session changed. If evidence is missing, stale or incomplete, Claude is sent back with the exact steps.
  After 3 refusals it is let go, so a check it cannot fix never traps it, and you get a message
  that the session ended without verified evidence.

Instructions in a prompt are advice that an agent can skip. These hooks are enforcement. In a live
test with no Unbent instructions at all, Claude said "Done", the Stop hook refused, and Claude ran
`unbent verify` and `unbent submit` before it was allowed to finish.

Codex has no equivalent hooks here; use governed tasks or the CI gate.

## 3. Governed tasks: Unbent runs the agent

**Unbent: Run Governed Task…** (or the ▶ on a component), or from a terminal:

```bash
unbent task intent-router "Route free-text billing questions to the billing agent" --engine claude
unbent task intent-router "…" --engine codex --cycles 2
unbent task intent-router "…" --engine "cmd:./my-agent.sh"   # any command; prompt in $UNBENT_PROMPT
```

What happens:

1. Unbent builds a task scoped to the component (`implementation.path` and `implementation.tests`) and
   compiles its context into the prompt.
2. It runs the agent headless. Claude Code runs as `claude -p` with `acceptEdits`, the Unbent MCP server,
   the edit hook, and a pre-edit hook that makes `.unbent.yaml` read-only. Codex runs as `codex exec --full-auto`
   with the MCP server.
3. Unbent then checks the result independently: files changed outside the scope, contract violations,
   the component's `verification` list, and the evidence gate. A task does not pass, whatever its code
   looks like, until the agent has verified and submitted evidence for what it changed.
4. If anything fails, the problems go back to the agent as the next prompt, up to `--cycles` (default 3).
5. The run is written to `.unbent/runs/<task>.json` and appended to the evidence ledger.

Use `--allow-tools Bash` if the agent should be able to run commands (e.g. tests) under Claude Code.
Use `--model` to pick a model.

## 4. Let an agent map the architecture

For a repository without contracts (or with only some), **Unbent: Map Architecture with an Agent…**
(also in the Unbent view's welcome screen), or:

```bash
unbent architect . --engine claude        # or codex, or cmd:<command>
unbent architect . --engine claude --verify   # also run the test commands it writes
```

The agent gets the folder overview, Unbent's static draft and the contract format, and writes one
contract per component. Then Unbent checks the result against the code and sends problems back
(up to `--cycles`, default 3). It checks that:

- every source folder is covered;
- `dependencies.allowed` matches what the code imports: missing ones are UNBENT-001, unused ones UNBENT-030;
- the contracts are valid, interfaces exist, and paths exist;
- no code changed. With Claude Code a hook blocks any edit that is not to a new contract, and
  contracts that already existed are off limits. Codex has no hooks, so Unbent reports code changes as failures.

Every new contract is marked `status: proposed`. Read them, check the permissions (especially
`llm_calls: allowed`), and accept them. Verification commands the agent wrote are **not run** unless
you pass `--verify`, because nobody has reviewed them yet. The run lists them so you can check them first.

In a live test on the example with its contracts deleted, Claude Code mapped the 4 components in one
cycle (88 s, $0.23), with the same dependency graph as the hand-written contracts.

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

- **Four levels.** The system (components and their dependencies), a component (its modules, each with its classes and functions), a module (classes with their method signatures), and a class. Double-click or press Enter to drill in. Use Escape, Backspace or the breadcrumbs to drill out. Search (`/`) finds any component, class or function.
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

1. a Unbent verification run started after the last change, and passed;
2. an agent claim was recorded after the last change (and so is bound to a passing run);
3. the claim's `files_changed` lists every file that actually changed.

The Claude Code Stop hook and the governed task runner both enforce this. Agents without MCP tools can
satisfy it from a shell: `unbent verify <component>`, then
`unbent submit <component> --summary "…" --files a,b --tests "…"`.

A contract with no `verification` list still gets `schema_validation` and `contract_validation`, so
"verified" never means that nothing ran.

View it with `unbent evidence` or **Unbent: Show Evidence**. Whether to commit `.unbent/` is a team choice:
committing gives an audit trail in history, ignoring keeps diffs clean.
