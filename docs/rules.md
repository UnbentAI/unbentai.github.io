# Rules

| Code | Severity | Meaning | Typical fix |
| --- | --- | --- | --- |
| UNBENT-001 | error | Code imports another component that is not in `dependencies.allowed` | Go through an allowed component, or (architecture decision) allow the dependency |
| UNBENT-002 | error | An LLM SDK is imported while `constraints.llm_calls: forbidden` | Call the component that is allowed to use LLMs |
| UNBENT-003 | error | Two contracts share an id | Rename one |
| UNBENT-004 | error | `dependencies.allowed` names an unknown component | Fix the id or add the contract |
| UNBENT-005 | error | Dependency cycle, or a component allowing itself. One finding per group of components that depend on each other, naming the shortest cycle and, for a larger group, every member | Break the cycle |
| UNBENT-006 | warning | `implementation.path` does not exist | Fix the path |
| UNBENT-010 | error | YAML syntax error or invalid field | See the message |
| UNBENT-011 | warning | A language in `.unbent-languages.yaml` cannot be used | Fix the entry the message names ([other languages](language.md#your-own-languages)) |
| UNBENT-030 | info | Drift: an allowed dependency is never used | Remove the permission, or keep it if it is planned |
| UNBENT-031 | info | Drift: a source folder next to governed code has no contract | `unbent import`, or add a contract |
| UNBENT-032 | warning | Drift: an interface type in the contract is not defined in the code | Define it, or update the contract |
| UNBENT-033 | info | A module, class, function or method in the designed `structure` is not built yet | `unbent scaffold <id> --write`, build it with an agent, or remove it from the design |
| UNBENT-034 | warning | Design drift: code is built with another signature (parameters, types, return type, base class) than its design | Change the code, or update the design |
| UNBENT-040 | info | A component was proposed by an agent and is awaiting review | Check its dependencies and constraints, then accept it |
| UNBENT-050 | error | Runtime: a component called another component its contract does not allow (seen in a recorded trace) | Remove the call (often dependency injection, a registry or a dynamic import), or allow the dependency |
| UNBENT-051 | error | Runtime: a component whose contract forbids LLM calls reached an LLM API (by host or `gen_ai.*` span attributes) | Route the call through the component that may call LLMs |
| UNBENT-052 | warning | Runtime: p95 latency of calls into a component is above its `constraints.p95_latency_ms` | Make it faster, or raise the budget (an owner must approve that) |
| UNBENT-070 | error | API contract: a request, response, error or event type, or a schema's `$ref`, is not defined in the component's `api.schemas`, or names another component's schema that it may not use | Define the schema, or allow the dependency |
| UNBENT-071 | warning | API contract: an event is consumed that no component publishes | Publish it somewhere, or stop consuming it |
| UNBENT-072 | error | API contract: an operation name, or an HTTP method and path, is declared twice | Rename or merge them |
| UNBENT-080 | warning | A decision record names a component that doesn't exist | Fix the name, or mark the decision superseded |
| UNBENT-081 | warning | A contract's `decisions` lists an id no decision record has | Add the record, or fix the id |
| UNBENT-082 | warning | `.unbent-requirements.yaml` is unreadable, or a requirement names an unknown component or a `verified_by` check that isn't `component:check` with a check that component declares | Fix the name or add the check |
| UNBENT-100 | warning | An external dependency is not in `.unbent-lock.json`, or its pin changed since the lock was written | `unbent remote update`, then commit the lock |
| UNBENT-101 | error | An external dependency names a component its repository does not publish | Fix the name, or ask the provider to publish it |
| UNBENT-102 | error | An external component's version does not satisfy the pinned range | Change the range, or pin another version |
| UNBENT-103 | error | An external component does not offer an operation, event, schema or designed element listed in `uses` | Adapt to the provider's change, or pin an older version |
| UNBENT-090 | error | A flow has a component call another that its contract may not use | Allow the dependency, or change the flow |
| UNBENT-091 | warning | A flow step is malformed, names a participant that is neither a component nor one of the flow's actors, or calls an operation the component's `api` doesn't have | Fix the step, add the actor or the operation |
| UNBENT-092 | warning | A state machine has a malformed transition, a state it can't reach, a non-final dead end, a state not in its `states` list, or one event leading to two states | Fix the transitions, or mark the state final |
| UNBENT-061 | warning | Coupling: a component uses (in its contract or its code) more components than the policy's `architecture.max_fan_out` | Split it, or go through fewer components |

UNBENT-050 to 052 come from runtime traces in `.unbent/runtime/` (`unbent runtime record -- <command>`, or
`unbent runtime import <otlp.json>`). Without traces they never fire.

UNBENT-061 fires only when `.unbent-policy.yaml` sets `architecture.max_fan_out`. `unbent metrics` shows fan-in,
fan-out, instability, blast radius, unused dependencies, orphans and hotspots for every component.

Codes are stable; CI configuration and suppressions refer to them.

## How the code is read

UNBENT-001 to 034 come from reading source files, not from a compiler or type checker.

**Imports** are read with Tree-sitter parsers for Python, TypeScript, JavaScript, Go and Rust (WebAssembly builds:
nothing native to install). Comments, strings and JSX text are never mistaken for imports. Unbent reads:

- `import`, `from … import` (including multi-line), and `importlib.import_module("…")` or `__import__("…")`
  with a literal name;
- `import`, `export … from`, `require("…")`, `import("…")` and `import x = require("…")`;
- type-only imports (`import type`, `export type … from`, Python imports under `if TYPE_CHECKING:`). These
  are still dependencies: a type couples one component to another;
- `tsconfig.json` or `jsconfig.json` `paths` and `baseUrl` (following `extends`), and packages of the
  workspace itself (npm, yarn and pnpm workspaces), so `@app/billing` resolves to the component it names.

Imports whose name is built at run time (a computed `require`, `import_module(name)`, dependency injection,
plugin registries) are invisible to any static reader; record runtime traces for those (UNBENT-050).

**Declarations** (classes, interfaces, functions, methods and their signatures, for the design checks
UNBENT-032 to 034) come from the same syntax trees. Signatures are the source text, with whitespace
collapsed, so a design reads as the code is written. Python definitions under `if`, `try` or `with` count at
their level; functions defined inside functions do not.

If the parsers cannot load, or with `UNBENT_PARSER=scan`, the scanners used before 1.5 read both. They can
mistake an import written in a comment or string for a real one, and can lose declarations that follow a
one-line arrow function.

Results are cached by file content in each process (the MCP server, the editor, the CLI), so an unchanged
file is read but not parsed again; any edit to a file parses it afresh.

## Suppressing a finding

Put a comment on the offending line or the line above:

```python
from src.llm.client import complete  # unbent-ignore: UNBENT-001 migration in progress, ARCH-12
```

```ts
// unbent-ignore: UNBENT-002 evaluation script, never shipped
import Anthropic from '@anthropic-ai/sdk';
```

A suppressed finding does not disappear. It becomes an `info` entry ("Suppressed: … Reason: …"),
so suppressions stay visible in the Problems panel and in `unbent validate`. Only UNBENT-001 and
UNBENT-002 can be suppressed, because they are the only rules reported on source lines.

## Quick fixes (VS Code)

On UNBENT-001 and UNBENT-002 the light bulb offers:

- **Suppress on this line (with a reason).** Inserts the comment above, with `TODO: reason` to replace.
- **Allow "x" in the y contract (architecture change).** UNBENT-001 only. Adds the dependency to the
  contract and keeps its comments. Use it when the architecture really should change, not to silence the check.
