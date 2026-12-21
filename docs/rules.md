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

Codes are stable; CI configuration and suppressions refer to them.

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
