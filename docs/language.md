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
    p95_latency_ms: 100                 # declarative: enforce with a verification command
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

`status: proposed` marks a contract that an agent wrote (`unbent architect`, `propose_component`).
It is enforced like any other contract from the moment it exists, and drawn dashed in the diagram
until someone accepts it: **Unbent: Accept Proposed Components…**, the ✓ on the component, or
`unbent accept <id>|--all`. Accepting removes `status`, `proposed_by` and the "Proposed by" header.

## What is enforced

| Field | Enforced by |
| --- | --- |
| `dependencies.allowed` | UNBENT-001 on every import of another component's code that is not listed |
| `constraints.llm_calls: forbidden` | UNBENT-002 on imports of known LLM SDKs (OpenAI, Anthropic, LangChain, LiteLLM, Gemini, Mistral, Cohere, Ollama, Groq, Bedrock runtime, Vercel AI SDK…) |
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
| `drift_check` | No UNBENT-03x drift findings for the component |

Any other name needs a `run` command. A name with no command is reported as `skipped`, and the
verification result is then `incomplete`, never `passed`.

Commands run through the shell from the workspace root, with `UNBENT_COMPONENT` and `UNBENT_ROOT`
set. Default timeout: 300 s. They come from the repository, so they have the same trust level as
`package.json` scripts or a Makefile.

## How imports are resolved

- **Python:** `import a.b`, `from a.b import c` and relative imports (`from ..x import y`). An absolute
  module counts as internal when it exists as a file or folder next to the importing file or in one of
  its parent folders, up to the workspace root. Imports inside docstrings and comments are ignored.
- **JavaScript/TypeScript:** `import … from`, `export … from`, `import()`, `require()`. Relative
  specifiers are internal; bare specifiers are packages.
- Not resolved: `tsconfig` path aliases, Python namespace tricks (`importlib`, `__import__`), dynamic strings.
- An implementation path nested inside another component's path belongs to the nested component.
