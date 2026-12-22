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

## The command line

The extension contains the full `unbent` command line, which works anywhere, including in a terminal outside VS Code. It's at `~/.vscode/extensions/unbentai.unbent-<version>/dist/cli.js`. Add an alias so you can type `unbent`:

```bash
# ~/.zshrc or ~/.bashrc
alias unbent='node "$(ls -d ~/.vscode/extensions/unbentai.unbent-* | sort -V | tail -1)/dist/cli.js"'
```

| Command | What it does |
| --- | --- |
| `unbent validate [dir] [--format text\|json] [--strict]` | Check contracts and code. Exits 1 on errors, and with `--strict` also on warnings. |
| `unbent context <component> [dir] [--task "<text>"]` | Print the compiled task context for a component. |
| `unbent verify <component> [dir] [--only a,b] [--format text\|json]` | Run the component's checks and record the result as evidence. |
| `unbent task <component> "<description>" [dir] --engine claude\|codex\|copilot\|cmd:<command>` | Run a governed task. Options: `--cycles 3`, `--timeout 1200` (seconds), `--model m`, `--allow-tools Bash`, `--ungoverned`, `--require-design`, `--max-cost <usd>`, `--max-tokens <n>`. |
| `unbent architect [dir] --engine claude\|codex\|copilot\|cmd:<command>` | Have an agent map the repository into proposed contracts. Options: `--cycles 3`, `--timeout 1800`, `--model m`, `--verify` (also run the test commands it wrote). |
| `unbent propose <folder> [dir] [--id x] [--type t] [--description "..."]` | Add code no component covers to the architecture, as a proposed component. |
| `unbent accept <component...>\|--all [dir]` | Accept proposed components. |
| `unbent structure <component> [dir] [--format text\|json] [--adopt [--only keys]]` | Show the designed and built structure of a component. `--adopt` copies code that is not in the design into the contract. A designed element built with another signature takes the code's signature only when you name it: `--adopt --only <key>`. |
| `unbent scaffold <component> [dir] [--only keys] [--write]` | Generate code skeletons for the planned parts of the design. Dry run unless `--write`. Never changes existing code. |
| `unbent diagram [dir] [--format html\|mermaid] [--out file] [--watch]` | Draw the architecture. `--watch` redraws on every change. An HTML page reloads itself in the browser. |
| `unbent import [dir] [--write]` | Propose contracts for uncovered folders. Dry run unless `--write`. |
| `unbent submit <component> [dir] --summary "<text>" --files a,b [--tests "..."] [--task t]` | Record an agent's evidence. Runs Unbent's verification first if nothing has verified the last change; refused unless it passed. |
| `unbent evidence [component] [dir] [--limit 20]` | Show recent evidence records. |
| `unbent evidence verify [dir] [--require-signed] [--anchor <folder>]` | Check the ledger's hash chain, signatures, and that nothing checkpointed was removed or rewritten. |
| `unbent evidence checkpoint [dir] [--anchor <folder>]` | Record each ledger file's record count and last hash in `.unbent-checkpoints.jsonl` (commit it), signed if you have a key; `--anchor` also writes a copy outside the repository. |
| `unbent gate [dir] --base <ref> [--require-signed] [--json]` | The final check for a branch or release: full verification of every component changed since `<ref>`, run now, plus `contracts check` and the ledger chain. Trusts no earlier record. See [CI](ci.md). |
| `unbent mcp [dir]` | Run the MCP server over stdio. |
| `unbent hook session-start\|claude-pre-edit\|claude-post-edit\|claude-stop` | The Claude Code hook handlers. They read the hook's JSON on stdin. |
| `unbent hook copilot-pre-edit\|copilot-post-edit\|copilot-stop` | The GitHub Copilot CLI hook handlers. They also read apply_patch patches that change several files. |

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
| `calculate_impact` | The components that depend on the changed ones, directly or indirectly |
| `run_verification` | Run a contract's checks; recorded as evidence from Unbent |
| `submit_evidence` | Record the agent's claim. Runs the verification first when none is fresh; refused unless it passes |
| `propose_component` | Add uncovered code to the architecture as a proposed component |
| `get_evidence` | Read the evidence ledger |

## Files Unbent reads and writes

| Path | Written by | Contents | Commit it? |
| --- | --- | --- | --- |
| `architecture/*.unbent.yaml` | You (by hand or in the explorer), agents, Draft from Code | The contracts | Yes |
| `.unbent/evidence/<component>.jsonl` | Verification, agents | The evidence ledger | Team choice |
| `.unbent/runs/` | Governed tasks, architect runs | Run records | Team choice |
| `.unbent/sessions/` | Claude Code hooks | Files each session changed | No |
| `.mcp.json` | Connect Coding Agents | The `unbent` MCP server for Claude Code, with paths on this machine | Usually no |
| `.claude/settings.local.json` | Connect Coding Agents | The Claude Code hooks, with paths on this machine | No (per-machine by design) |
| `.github/hooks/unbent.json` | Connect Coding Agents | The GitHub Copilot CLI hooks, with paths on this machine | Usually not: it holds paths for this machine |
| `~/.codex/config.toml` | You (pasted) | The `unbent` MCP server for Codex | Not in the repository |
| `.unbentignore` | You | Folders that aren't part of the architecture | Yes |

Contracts can live anywhere in the workspace; `architecture/` is the convention. Unbent finds every `*.unbent.yaml` and `*.unbent.yml`.

## Environment variables

| Variable | Used by | Meaning |
| --- | --- | --- |
| `UNBENT_CLAUDE_BIN` | Governed tasks, architect | Path to the `claude` command, if it isn't on `PATH` |
| `UNBENT_CODEX_BIN` | Governed tasks, architect | Path to the `codex` command, if it isn't on `PATH` |
| `UNBENT_COPILOT_BIN` | Governed tasks, architect | Path to the `copilot` command, if it isn't on `PATH` |
| `UNBENT_ALLOW_CONTRACT_EDITS` | Claude Code pre-edit hook | Set to `1` to let an agent edit existing contracts. They are read-only for agents by default. |
| `UNBENT_COMPONENT`, `UNBENT_ROOT` | Verification commands | Set for each `run:` command: the component id and the workspace root |
| `UNBENT_PROMPT`, `UNBENT_GOVERNED` | `--engine cmd:<command>` | The prompt, and `1` or `0` for governed, for a custom agent command |

## Troubleshooting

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
Unbent reads imports with patterns, not a full parser. TypeScript path aliases (`tsconfig` `paths`), `importlib` and dynamic import strings are not resolved. See [how imports are resolved](language.md#how-imports-are-resolved).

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
Python, TypeScript and JavaScript imports are checked. Contracts, verification commands and evidence work for any language.

**Does it work with Copilot or Cursor?**
Any agent that supports MCP can use the Unbent tools. The edit and Stop hooks are specific to Claude Code.
