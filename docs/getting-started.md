# Getting started in an existing codebase

This guide takes a repository that already exists, with no contracts yet, and puts it under Unbent. At the end you will have:
- a contract for every component;
- the existing violations listed in the Problems panel;
- Claude Code or Codex working inside those contracts, with a live diagram of what they change.

Plan for about 30 minutes, most of it spent reviewing the contracts. That review is the part that matters.

**New to Unbent?** Run **Unbent: Get Started (Walkthrough)** for a guided tour. **Unbent: Open an
Example Project…** (or `unbent example tutorial-shop ~/unbent-tutorial`) copies a small project with
one deliberate violation to find, understand and fix; its README walks through each step.

## The five-minute version

In VS Code, run **Unbent: Set Up This Repository…** (or click **Set Up This Repository** in the Unbent
view). On the command line, run `unbent init`. Either way, Unbent:

1. detects the languages, frameworks and coding agents installed;
2. asks how strict to be (**Observe**, **Assist** or **Strict**, below; change it any time with
   **Unbent: Change Mode** or `unbent mode`);
3. drafts a contract per source folder, as proposals to review;
4. connects the agents (Claude Code and GitHub Copilot are configured in the repository; for Codex it
   gives the block for your `~/.codex/config.toml`);
5. runs the first analysis and shows what it found.

| Mode | What it does |
| --- | --- |
| Observe | Records what agents do and what would have been refused; refuses nothing. For a first look. |
| Assist | Refuses contract violations and holds the session until evidence is in. The default. |
| Strict | Also refuses risky commands, accepts nothing incomplete and merges nothing partial. |

**Unbent: Health Check** (`unbent doctor`) checks the setup at any time: Node, git, the parsers, the
policy, the contracts, the agents' configuration (a path left behind by an upgrade, an agent installed
but not connected), the ledger, interrupted runs and missing verification tools. Each problem comes
with how to fix it.

The rest of this guide does the same steps by hand, with the review each one deserves.

## Before you start

You need:

- **VS Code 1.90 or later.**
- **Node.js 18 or later on your `PATH`.** The MCP server and the Claude Code hooks run with `node`. Check with `node --version`.
- **A coding agent, for the agent features:**
  - **Claude Code:** the `claude` command, installed and signed in. Check with `claude --version`.
  - **Codex:** the `codex` command, installed and signed in. If you only have the Codex VS Code extension, Unbent uses the `codex` it ships with.
  - **GitHub Copilot CLI:** the `copilot` command (`npm install -g @github/copilot`), signed in.

  Validation, the Problems panel and the diagram work without an agent.
- **Python, TypeScript, JavaScript, Go or Rust code.** Those are the languages whose imports Unbent reads. For another language, describe its import line in `.unbent-languages.yaml` ([other languages](language.md#other-languages)).

Start from a clean working tree, ideally on a new branch. Everything Unbent and the agents write is then easy to review with `git diff` and easy to undo.

```bash
git switch -c adopt-unbent
```

## Step 1. Install the extension

Install **Unbent** from the VS Code Marketplace (publisher *UnbentAI*). You can also download the `.vsix` from the website and run:

```bash
code --install-extension unbent-2.14.0.vsix
```

Open your repository's folder in VS Code (**File › Open Folder…**). Open the repository itself, not a parent folder. In a multi-root workspace each folder is analyzed on its own, and commands that act on one folder ask which.

A new **Unbent** icon appears in the activity bar. Click it. Because there are no contracts yet, the view offers three ways to start, covered in the next step.

## Step 2. Map the codebase into contracts

A *component* is a folder of code with one job, for example `src/billing/` or `packages/api/`. Unbent looks for components here:

- **Inside the usual containers:** each subfolder of `src/`, `lib/`, `packages/`, `apps/`, `libs/`, `services/`, `modules/` or `components/`.
- **Otherwise:** each top-level folder that contains source files.
- **Never:** `tests`, `docs`, `examples`, `scripts`, `fixtures`, `migrations`, `bin`, `public`, `assets`, `static` and `types`. Hidden folders, `node_modules`, `dist`, `build`, `out`, `venv` and `target` are skipped too.
- **Not in `.unbentignore`:** if the repository contains code that isn't part of its architecture, such as sample projects with their own contracts, fixtures or vendored code, list those folders in `.unbentignore` first. See [excluding folders](language.md#excluding-folders).

Pick one of three ways to create the contracts.

### Option A: let an agent map it (recommended)

Run **Unbent: Map Architecture with an Agent…** (from the Unbent view or the Command Palette) and choose **Claude Code** or **Codex**.

1. The architecture diagram opens, and a terminal panel shows the run.
2. Unbent gives the agent an overview of the folders, a draft built from the real imports, and the contract format.
3. The agent writes one contract per component into `architecture/`. With Claude Code, Copilot and Codex, a hook blocks any edit that isn't a new contract, so **your code is not touched**. A change made another way (a shell command) is still caught when Unbent checks the result, and reported as a failure.
4. Unbent checks the result and sends problems back to the agent, up to 3 rounds:
   - every source folder is covered;
   - allowed dependencies match what the code really imports;
   - every contract is valid;
   - the interfaces named in each contract exist in the code.
5. Every contract the agent wrote is marked **proposed**.

The agent uses your Claude Code or Codex account. A mid-sized repository usually takes a few minutes. For scale: the 4-component example project took 88 seconds and cost about $0.23 with Claude Code.

### Option B: draft from the code, without an agent

Run **Unbent: Draft Architecture from Code (no agent)**. Unbent lists the folders it found, with their language, file count, the components they import and any LLM SDKs they use. Untick any you don't want, and it writes draft contracts to `architecture/`.

These drafts describe **the code as it is today**: every dependency that exists is allowed. That's a starting point, not a design. Step 3 is where you tighten them.

### Option C: design it yourself

Run **Unbent: Design New Component…** (or *Design from scratch* in the empty explorer). Answer five questions: the id (`kebab-case`, such as `billing`), the type, the language, the folder for its code (it doesn't need to exist yet) and a description. Then pick the components it may use. Unbent writes `architecture/<id>.unbent.yaml` and opens the explorer on it.

Now design its inside, down to functions. In the explorer:

1. **+ Module** adds a source file, such as `invoice.py`.
2. **+ Class** and **+ Function** add to a module. **+ Method** adds to a class. Signatures are written in the component's language: `total(items: list[Line]) -> Decimal` or `total(items: Line[]): number`.
3. Everything you add is **planned** (dashed) until the code exists. Select an element to edit its signature, remove it, or see it in the contract.
4. **Generate code** writes skeletons for what's planned. New modules become files, and classes, functions and methods are added to the files that exist. The bodies raise `NotImplementedError` (Python) or throw (TypeScript). Existing code is never changed.
5. **Build with agent** has Claude Code or Codex implement the design. The task only passes once everything is built as designed.

The design lives in the contract's `structure`. See [designing the structure](language.md#designing-the-structure). The same works for code that exists: drill into any mapped component, and *Add to design* (or *Adopt code into the design*) turns what's there into the design to build on.

### Option D: start from a pattern

Run **Unbent: New Architecture from a Pattern…** (or `unbent template apply <name>`) and pick one: layered,
clean, hexagonal, modular monolith, event-driven, LLM gateway, RAG pipeline, intent routing, agent harness
or multi-agent orchestration. Unbent writes one editable contract per component, with the allowed
dependencies, the entry points and LLM calls limited to a gateway. Each pattern passes the design check
(`unbent design`) as written, so you can rename, cut and extend it, then build it under plans.
`unbent template list` describes them; `--dry-run` prints the contracts without writing them.

You can mix them all. Map the repository with an agent, then design new components, or extend existing ones, in the explorer.

## Step 3. Review the contracts

This step turns a description of today's code into the architecture you want. Open each file in `architecture/` (or click a component in the Unbent view) and check:

1. **`dependencies.allowed`:** which other components this one may import. Remove any dependency that shouldn't exist, even if the code uses it today. The offending imports then show as **UNBENT-001** errors, and that list is your clean-up backlog.
2. **`constraints.llm_calls`:**
   - `forbidden` turns any import of an LLM SDK (OpenAI, Anthropic, LangChain, LiteLLM and others) into **UNBENT-002**;
   - `allowed` should be rare, and deliberate.

   Agent-written contracts may set `allowed` when the code already calls a model, so check each one.
3. **`constraints.rationale`:** one sentence on *why*. It's printed with every violation, so agents and people see the reason, not just the rule.
4. **`verification`:** the checks that prove the component works.
   - The built-in checks always run.
   - Commands (`run:`) run in your shell, like a `package.json` script.
   - Commands an agent wrote are **not run until you've reviewed them**. Read each one before you accept the contract.
5. **`interfaces`:** the input and output types. They must exist in the code, or you get **UNBENT-032**.

When a contract is right, accept it in one of three ways:
- the ✓ next to it in the Unbent view;
- **accept** on the diagram;
- **Unbent: Accept Proposed Components…** to accept several at once.

Accepting removes the *proposed* marker. Proposed contracts are enforced from the moment they exist. Accepting only records that a person has reviewed them.

**Commit the contracts:**

```bash
git add architecture/
git commit -m "Add Unbent architecture contracts"
```

## Step 4. Deal with existing violations

Open the **Problems** panel (**View › Problems**). Every violation appears like a compiler error, on the line that causes it, with the contract's rationale. The light bulb (**Quick Fix**) on UNBENT-001 and UNBENT-002 offers:

- **Allow "x" in the y contract:** for when the architecture really should change. It edits the contract and keeps its comments.
- **Suppress on this line (with a reason):** for a known exception, such as a migration in progress. It adds a comment like this:

  ```python
  from src.llm.client import complete  # unbent-ignore: UNBENT-001 migration in progress, ARCH-12
  ```

  A suppressed finding stays visible as an *info* entry with its reason, so exceptions never disappear quietly.

Otherwise, fix the code. You can also hand the fix to an agent (step 6). The [rules reference](rules.md) explains every code.

You don't need zero violations to carry on. Unbent only stops agents from adding *new* ones, and makes them fix what they break.

## Step 5. Connect your coding agents

Run **Unbent: Connect Coding Agents (MCP)** and pick what to set up:

| Choice | What it writes |
| --- | --- |
| **Claude Code** | Adds an `unbent` MCP server to `.mcp.json` in the repository. Claude Code asks you to approve it the first time it starts there. |
| **Claude Code: check every edit, require evidence** | Adds two hooks to `.claude/settings.local.json`. One checks every edit; the other stops Claude from finishing without verified evidence. |
| **GitHub Copilot CLI: check every edit, require evidence** | Writes `.github/hooks/unbent.json`: the same checks for Copilot CLI. Copilot reads the MCP server from the `.mcp.json` above, once you trust the folder. |
| **Codex** | Copies a `[mcp_servers.unbent]` block to your clipboard. Paste it into `~/.codex/config.toml` and restart Codex. |

Both files contain absolute paths to the extension on this machine:
- **`.mcp.json`:** keep it out of git, or have each developer run the command themselves. After an extension update, Unbent repoints the path on startup.
- **`.claude/settings.local.json`:** it's already per-machine.

Restart Claude Code in the repository. Run `/mcp` inside Claude Code to check that the `unbent` server is connected.

## Step 6. Work as usual

Use Claude Code or Codex the way you already do, in the terminal or in VS Code. Unbent works in the background:

- **Before writing,** the agent can ask for the contract of the component it's working in, whether an import is allowed, and which components a change affects.
- **After every edit** (Claude Code with hooks), the edited file is checked. A new violation goes straight back to Claude, which fixes it in the same session.
- **New code with no component.** When the agent adds a folder no contract covers, it has to call `propose_component`. Unbent then writes a contract for it:
  - its dependencies are what that code imports;
  - LLM calls are always forbidden;
  - it's marked proposed, so you review and accept it like the others.
- **Before finishing** (Claude Code with hooks), the agent must run Unbent's verification of every component it changed, and submit evidence that names the files it changed. If it tries to stop early, the Stop hook sends it back with the exact steps. After 3 refusals the hook lets it go and tells you the session ended unverified, so a check the agent can't fix never traps it.

Codex gets the MCP tools and instructions, but there are no Codex hooks. To *enforce* the same rules for Codex, run the work as a governed task (step 8).

## Step 7. Watch the architecture live

Run **Unbent: Show Architecture** and keep it open beside your editor or terminal. It redraws whenever contracts, code or Unbent's records change, wherever the agent runs.

- **Four levels.** The system (components and their dependencies), a component (its modules, each with its classes and functions), a module (classes with their method signatures), and a class. Double-click or press Enter to drill in. Use Escape, Backspace or the breadcrumbs to drill out. Search (`/`) finds any component, class or function.
- **Design status everywhere.** Each element is ● built, ○ planned (designed, not in the code yet), ◐ different (built with another signature), or · not designed (in the code only). Each component shows a progress bar of how much of its design is built.
- **An inspector** for the selected item: the designed and actual signatures side by side, the differences, findings, dependencies, and actions.
- **Agents at work:** *agent editing* (a Claude Code session with Unbent's hooks changed it in the last 30 minutes and hasn't verified it), *verified* (a passing verification is newer than the code), or *changed since verified*. **Proposed** components are dashed, with *Accept*. Code that no component covers is dotted, with *Add to architecture*.
- **Activity** sits behind the bell: a badge counts new events, a toast shows each new one (mute them in the drawer), and the drawer lists sessions, verifications, evidence and runs.
- **Pan and zoom:** drag the background, scroll, or pinch (Ctrl or ⌘ with the wheel). Press F to fit.

You get a notification whenever an agent proposes a component.

**Ask about it in the chat.** Run **Unbent: Open Chat**, or select a component in the architecture view and choose **Chat about it**. Ask about the whole system, or type `@payments` to ask one component. Every reply says which assistant answered. If an assistant proposes a change to the architecture, nothing is written until you press Accept. Type `/` for commands such as `/validate` and `/verify payments`. See [Chat](chat.md).

## Step 8. Optional: let Unbent run the agent

For a well-defined change, **Unbent: Run Governed Task…** (or ▶ on a component) runs the agent for you:

1. Pick the component, describe the task, and choose Claude Code or Codex.
2. The agent works on that component only. Its brief includes the component's contract and the components it may use.
3. Unbent checks the result:
   - no files changed outside the component;
   - no contract violations;
   - the component's verification checks pass;
   - the agent has verified and submitted evidence.
4. Anything that fails goes back to the agent, up to 3 rounds.

This works the same way for Codex, so it's how you enforce the rules for agents without hooks.

## Step 9. Check the evidence

**Unbent: Show Evidence** lists what was verified, when, at which commit, and what each agent claimed. An agent's claim is only recorded when Unbent's own verification passed after the last change, so every claim points to the check behind it.

Unbent keeps its records in `.unbent/` in the repository:

| Path | Contents |
| --- | --- |
| `.unbent/evidence/<component>.jsonl` | The evidence ledger: verifications and agent claims |
| `.unbent/runs/` | Records of governed tasks and architect runs |
| `.unbent/sessions/` | Which files each Claude Code session changed |

Committing `.unbent/evidence/` and `.unbent/runs/` gives you an audit trail in history; ignoring them keeps diffs clean. That's a team choice. `.unbent/sessions/` is per-machine, so add it to `.gitignore`:

```gitignore
.unbent/sessions/
```

## Step 10. Make it stick in CI

Agents follow the contracts; CI makes them mandatory for everyone. See [the CI gate](ci.md).

## A checklist for the first day

- [ ] Extension installed, repository opened as the workspace folder
- [ ] Contracts generated (agent or import) and reviewed: dependencies, `llm_calls`, rationale, verification commands
- [ ] Contracts accepted and committed
- [ ] Existing violations fixed, suppressed with a reason, or accepted into the contract
- [ ] Claude Code / Codex connected; `/mcp` shows `unbent`
- [ ] Architecture diagram open while agents work
- [ ] `.unbent/sessions/` in `.gitignore`
- [ ] CI gate added
