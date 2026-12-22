# Rules

| Code | Severity | Meaning | Typical fix |
| --- | --- | --- | --- |
| UNBENT-001 | error | Code imports another component that is not in `dependencies.allowed` | Go through an allowed component, or (architecture decision) allow the dependency |
| UNBENT-002 | error | An LLM SDK is imported while `constraints.llm_calls: forbidden` | Call the component that is allowed to use LLMs |
| UNBENT-003 | error | Two contracts share an id | Rename one |
| UNBENT-004 | error | `dependencies.allowed` names an unknown component | Fix the id or add the contract |
| UNBENT-005 | error | Dependency cycle, or a component allowing itself | Break the cycle |
| UNBENT-006 | warning | `implementation.path` does not exist | Fix the path |
| UNBENT-010 | error | YAML syntax error or invalid field | See the message |
| UNBENT-030 | info | Drift: an allowed dependency is never used | Remove the permission, or keep it if it is planned |
| UNBENT-031 | info | Drift: a source folder next to governed code has no contract | `unbent import`, or add a contract |
| UNBENT-032 | warning | Drift: an interface type in the contract is not defined in the code | Define it, or update the contract |
| UNBENT-033 | info | A module, class, function or method in the designed `structure` is not built yet | `unbent scaffold <id> --write`, build it with an agent, or remove it from the design |
| UNBENT-034 | warning | Design drift: code is built with another signature (parameters, types, return type, base class) than its design | Change the code, or update the design |
| UNBENT-040 | info | A component was proposed by an agent and is awaiting review | Check its dependencies and constraints, then accept it |
| UNBENT-050 | error | Runtime: a component called another component its contract does not allow (seen in a recorded trace) | Remove the call (often dependency injection, a registry or a dynamic import), or allow the dependency |
| UNBENT-051 | error | Runtime: a component whose contract forbids LLM calls reached an LLM API (by host or `gen_ai.*` span attributes) | Route the call through the component that may call LLMs |
| UNBENT-052 | warning | Runtime: p95 latency of calls into a component is above its `constraints.p95_latency_ms` | Make it faster, or raise the budget (an owner must approve that) |

UNBENT-050 to 052 come from runtime traces in `.unbent/runtime/` (`unbent runtime record -- <command>`, or
`unbent runtime import <otlp.json>`). Without traces they never fire.

Codes are stable; CI configuration and suppressions refer to them.

## How the code is read

UNBENT-001 to 034 come from reading source files, not from a compiler. Imports (`import`, `from … import`,
`require`, dynamic `import()` with a string literal) and declarations (classes, functions, methods and
their signatures) are found with language-aware scanners for Python and JavaScript/TypeScript that skip
comments and strings. They are not full parsers: there is no type checker, no language server and no
Tree-sitter grammar behind them. Imports built at run time (`importlib`, a computed `require`, dependency
injection, plugin registries) are invisible to them; record runtime traces for those (UNBENT-050).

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
