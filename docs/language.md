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

| `quality_gates` | The contract's `quality:` gates are met by what the other checks measured (added automatically; see [Engineering assurance](assurance.md)) |

Tool names (`ruff`, `eslint`, `tsc`, `semgrep`, `gitleaks`, `osv_scan`, `trivy`, `pytest`, `vitest`,
`node_test`, `sbom`) run that tool on the component and read its report; a tool that is not installed is
`insufficient`. See [Engineering assurance](assurance.md), which also covers `quality:` and
`security.classification`.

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

## API contracts

`api` describes what a component offers and listens to: operations (optionally HTTP), the events it
publishes and consumes, and the schemas they use, as JSON Schema.

```yaml
component:
  id: orders
  dependencies:
    allowed: [catalog]
  api:
    operations:
      - name: create_order
        method: POST
        path: /orders
        request: CreateOrder
        response: Order
        errors: [OutOfStock]
      - name: list_orders
        method: GET
        path: /orders
        response: Order[]
    events:
      publishes: [OrderCreated]
      consumes: [catalog.PriceChanged]
    schemas:
      CreateOrder:
        type: object
        required: [items]
        properties:
          items: { type: array, items: { $ref: catalog.Item } }
      Order: { type: object, properties: { id: { type: string } } }
      OutOfStock: { type: object, properties: { sku: { type: string } } }
      OrderCreated: { type: object, properties: { order: { $ref: Order } } }
```

A type is a schema name (`Order`), an array of one (`Order[]`), or another component's schema
(`catalog.Item`), which is allowed only if this component may use that one. `$ref` inside a schema works
the same way. Unbent checks that every type and reference resolves (UNBENT-070), that every consumed
event has a publisher (UNBENT-071) and that no operation, or HTTP method and path, is declared twice
(UNBENT-072). `unbent api orders --openapi` writes OpenAPI 3.1 for the HTTP operations, and
`--json-schema` a JSON Schema (2020-12) bundle with every schema the component uses, other components'
included. `unbent diff` marks API changes that break callers: a removed operation, event or field, a new
required field, a changed type, method or path.

## Flows and state machines

```yaml
component:
  id: orders
  dependencies:
    allowed: [billing]
  flows:
    - name: place-order
      description: A customer places an order and pays for it.
      actors: [client]                    # participants that are not components
      steps:
        - "client -> orders: placeOrder(Order)"
        - "orders -> billing: charge(Invoice)"
        - "billing --> orders: Receipt"   # --> is a reply
        - "orders --> client: Confirmation"
  states:
    - name: Order
      initial: draft
      final: [delivered, cancelled]
      transitions:
        - "draft -> placed: place"
        - "placed -> paid: pay"
        - "paid -> delivered: deliver"
        - "placed -> cancelled: cancel"
```

A flow is a sequence diagram written as steps. A call between two components must be one the caller's
contract allows (UNBENT-090); a participant must be a component or one of the flow's actors, and a
call written `name(…)` to a component with an `api` must name one of its operations (UNBENT-091). A
state machine's states must all be reachable from `initial`, a state with no way out must be `final`,
and one event may not lead from a state to two places (UNBENT-092); list `states` to have transitions
to anything else reported. Flows a component takes part in, and its state machines, go into the
agent's task context. `unbent flow` lists them; `unbent flow orders place-order` draws one as Mermaid;
`unbent document` includes them.

## Decisions and requirements

```yaml
component:
  id: orders
  decisions: [ADR-0003]
```

Architecture decision records live as Markdown in `docs/adr/` (or `docs/decisions/`, `doc/adr/`, `adr/`,
`decisions/`, `architecture/decisions/`). Front matter is read when present:

```markdown
---
id: ADR-0003
title: Orders publish events instead of calling billing
status: accepted          # proposed | accepted | rejected | deprecated | superseded
date: 2026-12-23
components: [orders, billing]
---
```

Records without front matter work too: the id comes from an `ADR-n:` heading or the number in the
file name, the status from a `Status:` line or a `## Status` section, components from a `Components:`
line. A decision is about a component when the record names it or the contract lists it. Accepted and
proposed decisions go into the agent's task context, with the instruction to say so rather than work
around one. `unbent adr new "Title" --component orders` starts a numbered record; `unbent adr` lists them.

Requirements live in `.unbent-requirements.yaml` and point at the components that meet them and the
verification checks that show it:

```yaml
requirements:
  - id: REQ-12
    title: An order is never charged twice
    components: [orders, billing]
    verified_by: [billing:tests]
```

`unbent trace` follows each requirement to its components' current verification: it is *met* when
every component's current verification passed and every named check passed in it. `--strict` exits 1
otherwise. UNBENT-080 to 082 report decisions, contracts and requirements that name what doesn't exist.

## Entry points

```yaml
component:
  id: cli
  entry: true
```

`entry: true` marks a component that runs on its own: a CLI, a server, an app, an extension. Design
checks (`unbent design`, plan approval) start from entry points: a component nothing that runs uses,
directly or through others, is *unreachable*, and building it is wasted work. Frameworks' entry points
are found without the field: Next.js routes and pages (`app/**/page.tsx`, `route.ts`, `pages/**`), Django
(`urls.py`, `wsgi.py`, `asgi.py`, `manage.py`) and Python `__main__.py`. `entry: false` overrides that. With
no entry points at all, reachability is not checked.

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
- Resolved since 1.5: `tsconfig`/`jsconfig` `paths`, `baseUrl` and `extends`; npm, yarn and pnpm workspace packages;
  `importlib.import_module` and `__import__` with a literal name. Not resolved: names built at run time
  (record runtime traces for those, see [rules](rules.md)).
- An implementation path nested inside another component's path belongs to the nested component.

## Other languages

Run `unbent languages` to see what Unbent reads in a workspace: each language, how it is read and how
many of its files there are.

- **Go** (`.go`), read with Tree-sitter. Imports that start with the module in `go.mod`, or with a local
  `replace … => ./…`, are internal and map to the folder they name. Everything else is a package: the standard
  library, or `host/owner/repo` for a module. Model SDKs (`github.com/openai/openai-go`,
  `github.com/anthropics/anthropic-sdk-go`, `github.com/sashabaranov/go-openai`, `google.golang.org/genai` and others)
  count for `llm_calls`.
- **Rust** (`.rs`), read with Tree-sitter. `use crate::…`, `self::…`, `super::…` and `mod x;` are internal and map
  to the module's file or folder. A crate of the same Cargo workspace (a `[package]` name in a `Cargo.toml` below
  the root) is internal and maps to its `src/`. Other crates are packages; `async_openai`, `anthropic_sdk`, `ollama_rs`, `rig` and similar
  count for `llm_calls`.
- Go and Rust contracts use `implementation.language: go` or `rust`. Classes, functions and methods appear in the
  architecture view. Skeletons are not generated for them, and links are checked per file, not per name.

### Your own languages

For any other language, describe how its imports look in `.unbent-languages.yaml` at the workspace root:

```yaml
languages:
  - id: kotlin                       # used as implementation.language
    label: Kotlin
    extensions: [.kt, .kts]
    import: '^import\s+([\w.]+)'    # one line; the first group is the imported name
    separator: "."                    # splits the name into folders (default "/")
    roots: [src/main/kotlin]          # where names start (default: the workspace)
    llm: [com.openai, com.anthropic]  # packages that count as model SDKs
```

A name that leads to a folder or file under one of the roots is internal; anything else is a package. A name
starting with `.` is relative to the importing file. This is a line pattern, not a parser: an import split over
several lines, or one inside a comment, is read as the pattern finds it. A mistake in the file (an id that is
already a language, an extension another language owns, a pattern that does not compile) is reported as
UNBENT-011 and that language is left out; the others still apply.

**C and C++** work this way. The roots are the folders you give the compiler with `-I`:

```yaml
languages:
  - id: c
    label: C
    extensions: [.c, .h]
    import: '^\s*#\s*include\s*[<"]([^>"]+)[>"]'
    roots: [src, include]
```

A header is looked for beside the including file first, then as a whole name under each root in order. What is found nowhere, such as
`<stdio.h>`, counts as a package. Includes behind `#if` are read whether or not the condition holds, and a header named by a macro is
not seen.

**A clean result says that the includes follow the contracts, nothing more.** Whether the code compiles and links, only the compiler
knows: a function that is declared and nowhere defined has a perfectly good include. So give each C component both checks:

```yaml
verification:
  - { name: compiles, run: "cc -Wall -Werror -Isrc -Iinclude -c src/orders/orders.c -o /dev/null" }
  - { name: links, run: "make" }
```

## Excluding folders

A repository sometimes contains code that isn't part of its architecture, such as sample projects (which may have contracts of their own), test fixtures, vendored libraries or a website. List those folders in `.unbentignore` at the workspace root, one per line, relative to the root:

```gitignore
# .unbentignore
examples/
benchmarks/fixtures/
vendor/
```

Unbent then reads no contracts from them, doesn't propose them as components, and doesn't report their code as uncovered, either as drift or in the evidence gate. `#` starts a comment.

### Generated code and frameworks

A line with `*` or `?` is a glob, relative to the root (`**` crosses folders, `*` does not). Matching
files are also left out of the dependency checks, which suits generated code that imports whatever it
needs. A line starting with `@` names a preset:

| Preset | Leaves out |
| --- | --- |
| `@generated` | protobuf and gRPC stubs (`*_pb2.py`, `*_pb.js`, `*.pb.ts`), `*.generated.*`, `*.gen.ts`, `__generated__/` and `generated/` folders |
| `@django` | `migrations/` folders |
| `@nextjs` | `next-env.d.ts` and the `.next/` and `out/` build output |

```gitignore
# .unbentignore
@generated
@django
**/fixtures/**
```

`unbent import` suggests the presets a repository looks like it needs (Django: `manage.py` or `apps.py`;
Next.js: `next.config.*`; generators: generated files present), and writes them with `--write` when there
is no `.unbentignore` yet. It never edits an existing one: `.unbentignore` is a protected file, and a
change to it needs a policy owner's approval in the release gate, which also analyzes with the base
branch's ignore file. An unknown preset leaves nothing out.

A file an agent writes is checked even when its name matches: naming a file `x.generated.ts` does not
get it past the checks. A changed file a component owns still needs evidence in the gate.
