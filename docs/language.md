# The component language

Each component is described by one `*.unbent.yaml` file, anywhere in the workspace (by convention in
`architecture/`). Paths inside a contract are relative to the workspace root.

```yaml
component:
  id: intent-router              # required. kebab-case, unique in the workspace
  type: deterministic-router     # required. free text; used for display and by humans
  version: 1.0.0                 # optional. semantic version
  description: Routes each request to an agent without calling a model.

  dependencies:
    allowed:                     # whitelist of components this one may import
      - agent-registry           # everything else is UNBENT-001
      - policy-engine

  constraints:
    llm_calls: forbidden         # forbidden | allowed. forbidden makes LLM SDK imports UNBENT-002
    dynamic_tool_discovery: forbidden   # declarative: shown to agents, not checked in code
    p95_latency_ms: 100                 # checked against runtime traces (runtime_conformance)
    p95_min_samples: 20                 # optional. calls needed before the p95 is judged
    rationale: Intent routing must be deterministic.   # printed with every violation

  interfaces:
    input: IntentRequest         # must be defined in the implementation (else UNBENT-032)
    output: RoutingDecision

  implementation:
    language: python             # python | typescript | javascript
    path: src/router/            # folder (or file) this contract governs
    tests: tests/router/         # optional. governed tasks may also change files here

  verification:                  # what "done" means for this component
    - schema_validation          # built-in
    - dependency_validation      # built-in
    - name: routing_accuracy     # command: exit code 0 = passed
      run: uv run --no-project python -m unittest discover -s tests/router -t .
    - name: latency_benchmark
      run: uv run --no-project python -m tests.router.bench_latency
      timeout_s: 60

  status: proposed               # optional. written by an agent, awaiting review (UNBENT-040)
  proposed_by: claude            # optional. who proposed it
```

### How verification commands run

A command check runs in its own process group. When it times out, Unbent stops the command and
everything it started (SIGTERM, then SIGKILL two seconds later; `taskkill /T` on Windows), so a
background server or a stuck test runner cannot keep the check running.

Commands get a **reduced environment**: `PATH`, `HOME`, locale, temp-folder and toolchain variables
(`NODE_*`, `PYTHON*`, `JAVA_HOME`, `GOPATH`, `CARGO_HOME`, `VIRTUAL_ENV` and similar). Anything that looks
like a secret (`*_TOKEN`, `*_KEY`, `*_SECRET`, `*PASSWORD*`, cloud credentials) is not passed. A check
that needs a variable names it:

```yaml
    - name: integration
      run: npm run test:integration
      timeout_s: 300
      env: [DATABASE_URL]        # passed through from the environment, by name
      max_output_kb: 512         # keep the last 512 KB of output (default 1024)
      max_memory_mb: 2048        # Linux only: ulimit -v for the command
```

`UNBENT_PASS_ENV=NAME1,NAME2` passes more names for every check, and `UNBENT_VERIFY_ENV=inherit`
turns the reduction off (for example in a CI job whose environment holds nothing secret).

`status: proposed` marks a contract that an agent wrote (`unbent architect`, `propose_component`).
It is enforced like any other contract from the moment it exists, and drawn dashed in the diagram
until someone accepts it: **Unbent: Accept Proposed Components…**, the ✓ on the component, or
`unbent accept <id>|--all`. Accepting removes `status`, `proposed_by` and the "Proposed by" header.

## Designing the structure

A contract can design its component down to functions. `structure` lists the component's
modules (source files, relative to `implementation.path`), and in each the classes, their
methods, and the module-level functions. Design first and build to it, or adopt what the code
already has.

```yaml
  implementation:
    language: python
    path: src/intent_router/
  structure:
    - module: router.py
      description: Turns a user message into an intent.
      classes:
        - name: IntentRouter
          extends: BaseRouter
          methods:
            - "route(text: str, limit: int = 3) -> Intent"
            - signature: reset() -> None
              description: Forget the conversation.
        - name: Intent
          kind: interface        # class (default), interface, type or enum
      functions:
        - "normalize(text: str) -> str"
    - module: store.py         # not written yet: planned
  verification:
    - design_implemented
```

- A method or function is a signature in the component's language: `route(text: str) -> Intent`
  or `route(text: string): Intent`. **Quote it when it contains `: `**, or YAML reads it as a
  mapping. A bare name (`reset`) matches any parameters.
- Leave out `self` and `cls`. Only what the design states is compared: an omitted type or
  return type matches anything.
- A class can be written as just its name (`- Intent`).

Unbent compares the design with the code on every save. Each element is **planned** (designed,
not built: UNBENT-033, info), **built**, **different** (UNBENT-034, warning: the parameters,
types, return type or base class disagree) or **code only** (in the code, not in the design,
which is allowed: a design can be partial). A planned module or class is reported once, not
once per member.

```sh
unbent structure intent-router            # the tree: ● built  ○ planned  ◐ different  · code only
unbent scaffold intent-router             # show the skeleton code for everything planned
unbent scaffold intent-router --write     # write it: new modules become files, members are added to existing classes
unbent structure intent-router --adopt    # copy code-only classes and functions into the design
```

Scaffolding only adds: it never changes code that exists, and running it twice adds nothing.
Bodies raise `NotImplementedError` (Python) or throw `Error('Not implemented: …')` (TypeScript).
Agents see the design in their task context and through the `get_component_structure` MCP tool,
and are told to build planned parts with the exact names and signatures.

## What is enforced

| Field | Enforced by |
| --- | --- |
| `dependencies.allowed` | UNBENT-001 on every import of another component's code that is not listed |
| `constraints.llm_calls: forbidden` | UNBENT-002 on imports of known LLM SDKs (OpenAI, Anthropic, LangChain, LiteLLM, Gemini, Mistral, Cohere, Ollama, Groq, Bedrock runtime, Vercel AI SDK…) |
| `structure` | UNBENT-033 for planned parts, UNBENT-034 where code differs from the designed signatures |
| `interfaces.input/output` | UNBENT-032 if no `class`/`interface`/`type`/`enum` (or assignment) of that name exists in the implementation |
| `implementation.path` | UNBENT-006 if missing. It is the scope of source checks and of governed tasks |
| `verification` | `unbent verify`, the `run_verification` MCP tool and governed tasks |
| everything else | Shown to agents in the task context. Not checked in code |

## Built-in verification checks

| Name | Passes when |
| --- | --- |
| `schema_validation` | The contract has no UNBENT-010 errors |
| `dependency_validation` | No UNBENT-001, 002, 004 or 005 errors for the component |
| `contract_validation` | No Unbent errors of any kind for the component |
| `drift_check` | No UNBENT-030, 031, 032 or 034 warnings for the component |
| `design_implemented` | Everything in the designed `structure` exists in code with its designed signature: no UNBENT-033 or 034 |
| `runtime_conformance` | Runtime traces of the component's **current** code observe it and show no UNBENT-050, 051 or 052. No traces, traces of older code, traces that never touch the component, or fewer timed calls than `p95_min_samples` (default 20) make it `insufficient`, never `passed` |

Any other name needs a `run` command. A name with no command is reported as `skipped`, and the
verification result is then `incomplete`, never `passed`. The same goes for a check that ran but had
too little to go on (`insufficient`).

Commands run through the shell from the workspace root, with `UNBENT_COMPONENT` and `UNBENT_ROOT`
set. Default timeout: 300 s. They come from the repository, so they have the same trust level as
`package.json` scripts or a Makefile.

## Owners

```yaml
component:
  id: payments
  owners: [alice, bob]
```

`owners` names the people who may approve **loosening** the contract: a new allowed dependency, an LLM
permission, a dropped or changed verification check, a bigger latency budget, a moved implementation
path, or removing the component. `unbent contracts check` fails on any loosening since the base branch
that no owner approved (see [CI](ci.md#contract-governance)). Without `owners`, anyone may approve.
Tightening never needs approval.

## Docstrings

Unbent reads each class, function and method's documentation: the Python docstring, or the JSDoc
comment above a TypeScript or JavaScript declaration, and a module's own docstring. The explorer shows it
in the inspector and on hover; `unbent structure --adopt` copies its first paragraph into the design's
`description`.

## How imports are resolved

- **Python:** `import a.b`, `from a.b import c` and relative imports (`from ..x import y`). An absolute
  module counts as internal when it exists as a file or folder next to the importing file or in one of
  its parent folders, up to the workspace root. Imports inside docstrings and comments are ignored.
- **JavaScript/TypeScript:** `import … from`, `export … from`, `import()`, `require()`. Relative
  specifiers are internal; bare specifiers are packages.
- Not resolved: `tsconfig` path aliases, Python namespace tricks (`importlib`, `__import__`), dynamic strings.
- An implementation path nested inside another component's path belongs to the nested component.

## Excluding folders

A repository sometimes contains code that isn't part of its architecture, such as sample projects (which may have contracts of their own), test fixtures, vendored libraries or a website. List those folders in `.unbentignore` at the workspace root, one per line, relative to the root:

```gitignore
# .unbentignore
examples/
benchmarks/fixtures/
vendor/
```

Unbent then reads no contracts from them, doesn't propose them as components, and doesn't report their code as uncovered, either as drift or in the evidence gate. Lines are folder paths, not glob patterns; `#` starts a comment.
