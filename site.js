{
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
document.documentElement.classList.add('js');

/* ---------- data ---------- */
const RULES = [
  ['UNBENT-001', 'e', 'Unauthorized dependency'], ['UNBENT-002', 'e', 'Forbidden LLM call'], ['UNBENT-003', 'e', 'Duplicate component id'],
  ['UNBENT-004', 'e', 'Unknown dependency'], ['UNBENT-005', 'e', 'Dependency cycle'], ['UNBENT-006', 'w', 'Missing implementation path'],
  ['UNBENT-010', 'e', 'Invalid contract'], ['UNBENT-030', 'i', 'Unused permission'], ['UNBENT-031', 'i', 'Code with no contract'],
  ['UNBENT-032', 'w', 'Interface type not in code'], ['UNBENT-033', 'i', 'Planned, not built yet'], ['UNBENT-034', 'w', 'Built differently from the design'],
  ['UNBENT-040', 'i', 'Proposed by an agent'], ['UNBENT-050', 'e', 'Undeclared call at runtime'], ['UNBENT-051', 'e', 'LLM call at runtime where forbidden'],
  ['UNBENT-052', 'w', 'p95 latency over budget']
];

const LOOP = [
  ['Contract', 'Each component gets a .unbent.yaml contract: allowed dependencies, constraints such as “no LLM calls”, interfaces and the checks that prove it works.', 'M7 3h7l4 4v14H7zM14 3v4h4M10 12h5M10 16h5'],
  ['Context', 'Before an agent touches code, Unbent compiles the contracts down to exactly what this task needs and hands them over through MCP.', 'M4 6h16M4 12h10M4 18h7'],
  ['Edit', 'Claude Code, GitHub Copilot or Codex writes the code. Contracts stay read-only for the agent, so it can’t quietly widen its own permissions.', 'M4 20l4-1 11-11-3-3L5 16zM14 6l3 3'],
  ['Check', 'Every edit is checked against the architecture. Violations land in the Problems panel and go straight back to the agent.', 'M12 3l8 4v5c0 5-3.5 8-8 9-4.5-1-8-4-8-9V7z'],
  ['Verify', 'The contract’s own checks run (schemas, dependencies, tests, latency budgets) and the result is timestamped.', 'M5 12.5 10 17 19 7'],
  ['Evidence', 'The agent submits what it changed. The claim is accepted only if Unbent’s verification passed after the last change.', 'M6 3h12v18l-6-4-6 4z']
];

const WORKFLOWS = [
  {
    name: 'Mission', cmd: 'unbent mission run shop --isolate-agents',
    steps: [
      ['From a PRD to milestones', 'The requirements document becomes milestones and task graphs, approved by a person before anything runs.',
        [['p', '$ unbent mission draft docs/prd/orders.md --out mission.yaml'], ['o', 'Wrote mission.yaml: 2 milestones, 3 tasks.'], ['p', '$ unbent mission start mission.yaml && unbent mission approve shop --by Ana'], ['o', 'Mission shop: approved, approved by Ana.']]],
      ['Agents in isolated workers', 'Claude Code and Codex take the tasks as their dependencies pass, each in a sandbox that keeps contracts out of reach.',
        [['p', '$ unbent mission run shop --isolate-agents'], ['d', '[store] claude › worker (sandbox-exec), contracts read-only'], ['d', '[api]   codex  › waits for store'], ['o', '✓ store passed · verification passed']]],
      ['They talk instead of guessing', 'A question holds the mission until a person answers; findings reach every later task.',
        [['w', 'api › request_clarification: Soft-delete orders?'], ['', 'Mission held: 1 open question.'], ['p', '$ unbent mission answer msg-3f2a "Yes, keep deleted_at."'], ['o', '✓ api passed']]],
      ['Defects repaired by another agent', 'A failure is registered; a different agent repairs it and Unbent verifies the repair itself.',
        [['e', 'def-91c0 test api: 2 tests failed'], ['p', '$ unbent defects repair def-91c0 --agents claude,codex'], ['o', "def-91c0: repaired — claude passed, Unbent's verification passed"]]],
      ['Ready, then a draft PR', 'The readiness gate reads only the record; the pull request is a draft a person merges.',
        [['p', '$ unbent mission report shop'], ['o', 'Ready to release. Mission completed.'], ['p', '$ unbent mission commit shop && unbent mission pr shop'], ['o', 'Draft pull request opened with the assurance report.']]]
    ]
  },
  {
    name: 'Governed task', cmd: 'unbent task intent-router "Route free-text requests" --engine claude',
    steps: [
      ['Compile the context', 'The router’s contract, its allowed neighbours and its constraints become the agent’s brief.',
        [['p', '$ unbent task intent-router "Route free-text requests" --engine claude'], ['d', 'Cycle 1/3 · engine claude'], ['', 'Context: intent-router (deterministic-router)'], ['', '  may use        agent-registry, policy-engine'], ['', '  llm_calls      forbidden'], ['', '  p95 latency    100 ms']]],
      ['Agent edits, Unbent checks', 'Each edit is validated the moment it is written.',
        [['d', 'claude › Edit src/router/router.py'], ['e', 'src/router/router.py:9:6 ERROR UNBENT-001'], ['', '  Unauthorized dependency: intent-router → llm-gateway.'], ['', '  Policy: Intent routing must be deterministic.']]],
      ['Problems go back', 'Violations become the next instruction, not a review comment days later.',
        [['w', 'Feedback to agent:'], ['', '- UNBENT-001 router.py:9 intent-router may not import llm-gateway'], ['d', 'Cycle 2/3'], ['d', 'claude › Edit src/router/router.py'], ['o', '✓ 0 errors · 4 components']]],
      ['Verify', 'The checks named in the contract run, including the latency budget.',
        [['d', 'claude › run_verification intent-router'], ['o', '✓ schema_validation'], ['o', '✓ dependency_validation'], ['o', '✓ routing_accuracy'], ['o', '✓ latency_benchmark']]],
      ['Submit evidence', 'Accepted only because a passing verification is newer than the last edit.',
        [['d', 'claude › submit_evidence intent-router'], ['', '  files    src/router/router.py'], ['', '  tests    routing_accuracy passed'], ['o', '✓ evidence accepted']]],
      ['Pass', 'The run is recorded with every cycle, check and claim.',
        [['o', 'PASSED in 2 cycles'], ['d', 'Recorded .unbent/runs/task-intent-router.json']]]
    ]
  },
  {
    name: 'Design to code', cmd: 'unbent scaffold billing --write',
    steps: [
      ['Design the component', 'In the explorer: a component, its modules, classes and method signatures. All of it planned.',
        [['d', 'architecture/billing.unbent.yaml'], ['', '  structure:'], ['', '    - module: invoice.py'], ['', '      classes:'], ['', '        - name: Invoice'], ['', '          methods: ["total() -> Decimal", "finalize() -> None"]'], ['w', '○ 6 planned (UNBENT-033)']]],
      ['Generate the skeleton', 'Planned parts become code. New files are created; existing code is never changed.',
        [['p', '$ unbent scaffold billing --write'], ['o', 'create src/billing/invoice.py  (Invoice, Invoice.total, Invoice.finalize)'], ['o', 'create src/billing/meter.py  (UsageMeter, UsageMeter.record)']]],
      ['An agent builds it', 'A governed task that passes only when the design is built as designed.',
        [['p', '$ unbent task billing "Implement the design" --engine claude --require-design'], ['d', 'Cycle 1/3 · the design is in the agent’s context'], ['w', '- Design not built yet: UNBENT-034 total() returns Decimal in the design, float in code'], ['d', 'Cycle 2/3']]],
      ['Built as designed', 'Every element matches its signature. design_implemented passes.',
        [['o', '● 6 built · 0 planned · 0 different'], ['o', '✓ design_implemented'], ['o', 'PASSED in 2 cycles']]],
      ['Drift stays visible', 'Change a signature in code later and the explorer shows it, on every save.',
        [['e', 'router.py:15 UNBENT-034 Design drift: route(request, strict) in the design, (request) in code']]]
    ]
  },
  {
    name: 'Map a codebase', cmd: 'unbent architect --engine claude',
    steps: [
      ['Scan the repository', 'Folders, languages and real imports are measured before the agent writes a word.',
        [['p', '$ unbent architect . --engine claude'], ['', 'Found 4 source folders, 0 contracts'], ['d', '  src/llm  src/policy  src/registry  src/router']]],
      ['The agent drafts contracts', 'In architect mode it may only create new contracts. Code stays untouched.',
        [['d', 'claude › Write architecture/intent-router.unbent.yaml'], ['d', 'claude › Write architecture/policy-engine.unbent.yaml'], ['d', 'claude › Write architecture/agent-registry.unbent.yaml'], ['d', 'claude › Write architecture/llm-gateway.unbent.yaml'], ['e', 'blocked › Edit src/router/router.py (architect mode: contracts only)']]],
      ['Unbent checks the map', 'Coverage, declared dependencies against real imports, and schema validity.',
        [['o', '✓ every source folder is covered'], ['o', '✓ allowed dependencies match imports'], ['o', '✓ 4 contracts valid']]],
      ['Proposed, not imposed', 'Everything the agent wrote is enforced at once but marked proposed.',
        [['w', '4 proposed components (UNBENT-040)'], ['d', 'Agent-written test commands were not run. Use --verify after reviewing them.']]],
      ['You accept', 'Review dependencies and constraints, then make them yours.',
        [['p', '$ unbent accept --all'], ['o', '✓ accepted agent-registry, intent-router, llm-gateway, policy-engine']]]
    ]
  },
  {
    name: 'New code joins', cmd: 'claude "Add a billing export module"',
    steps: [
      ['Agent adds a module', 'New code appears in a folder no contract covers.',
        [['p', '$ claude "Add a billing export module"'], ['d', 'claude › Write src/billing/export.py']]],
      ['Stop hook steps in', 'The agent tries to finish. Unbent sends it back with the exact steps missing.',
        [['e', 'Stop hook · Unbent: not finished'], ['', '- src/billing has no component. Call propose_component.'], ['', '- No verification since the last change.']]],
      ['propose_component', 'Unbent writes the contract itself: dependencies from real imports, LLM calls forbidden.',
        [['d', 'claude › propose_component src/billing'], ['o', '✓ proposed billing (may use agent-registry, llm_calls: forbidden)']]],
      ['Verify and submit', 'The new component earns its evidence like any other.',
        [['d', 'claude › run_verification billing'], ['o', '✓ passed · 2 checks'], ['d', 'claude › submit_evidence billing'], ['o', '✓ evidence accepted']]],
      ['Diagram updates', 'billing appears, dashed and verified, with a one-click accept.',
        [['p', '$ unbent diagram --watch --out architecture.html'], ['o', '↻ billing · proposed by agent · verified']]]
    ]
  },
  {
    name: 'Agent plans', cmd: 'unbent plan propose',
    steps: [
      ['The agent asks first', 'Before it edits, the agent declares the components it will change and any new dependency it needs.',
        [['d', 'claude › propose_plan'], ['', '  task          Route refund requests to the refunds agent'], ['', '  components    intent-router, agent-registry'], ['', '  dependencies  intent-router → policy-engine'], ['w', '⏸ plan-20261222-28f5e3 awaiting approval: code edits are refused until then']]],
      ['You review it on the diagram', 'The scope is ringed, everything else dimmed, the new dependency drawn dashed. Approve or reject in place.',
        [['p', '$ unbent plan approve plan-20261222-28f5e3'], ['o', '✓ approved · intent-router may now use policy-engine (contract updated, recorded as evidence)']]],
      ['Out of scope is refused before it is written', 'Least privilege, enforced at write time by the PreToolUse hook.',
        [['d', 'claude › Edit src/llm/client.py'], ['e', 'blocked › src/llm/client.py is outside the approved plan (intent-router, agent-registry)']]],
      ['So is a violation', 'The hook checks the content the edit would produce, not the file after the fact.',
        [['d', 'claude › Edit src/router/router.py'], ['e', 'blocked › this edit adds UNBENT-001: intent-router → llm-gateway is not allowed'], ['o', 'claude › Edit src/router/router.py  (rewritten through policy-engine) ✓']]]
    ]
  },
  {
    name: 'Parallel agents', cmd: 'unbent parallel',
    steps: [
      ['One agent per component', 'Each part runs as a governed task in its own git worktree, limited to its component.',
        [['p', '$ unbent parallel refunds.yaml --engine claude'], ['d', 'base 4e1c09a2; 3 part(s), up to 3 at once'], ['d', '[intent-router] cycle 1/3: running claude (governed)…'], ['d', '[agent-registry] cycle 1/3: running claude (governed)…'], ['d', '[policy-engine] cycle 1/3: running claude (governed)…']]],
      ['Followed live', 'The explorer shows one lane per agent: its cycle, files changed and pass or fail.',
        [['o', '[agent-registry] passed: 1 file(s) changed'], ['w', '[policy-engine] cycle 1: not yet (1 violation)'], ['o', '[policy-engine] passed in 2 cycles'], ['o', '[intent-router] passed: 2 file(s) changed']]],
      ['Merged, then checked together', 'Passing parts are merged and the merged tree is verified as a whole.',
        [['o', '[agent-registry] merged'], ['o', '[policy-engine] merged'], ['o', '[intent-router] merged'], ['o', 'PASSED · 0 violations in the merged tree'], ['d', 'Recorded .unbent/runs/parallel-20261222T020000.json']]]
    ]
  },
  {
    name: 'Runtime check', cmd: 'unbent runtime record',
    steps: [
      ['Record what really runs', 'A zero-setup Python tracer, or your OpenTelemetry traces. No code changes.',
        [['p', '$ unbent runtime record -- uv run pytest -q'], ['d', '42 passed in 3.1s'], ['', 'Recorded 1,204 calls between components']]],
      ['Find what the imports hide', 'Calls the contracts do not allow, LLM calls where they are forbidden, latency over budget.',
        [['e', 'src/router/router.py:9 ERROR UNBENT-050'], ['', '  intent-router called llm-gateway 2 time(s) at runtime; its contract does not allow it.'], ['o', 'p95 latency: intent-router 41 ms (budget 100 ms)']]],
      ['Seen on the diagram', 'Undeclared calls are drawn in red; each component shows its p95 latency as a colour scale.',
        [['p', '$ unbent verify intent-router --only runtime_conformance'], ['e', '✗ runtime_conformance (1 undeclared call)']]]
    ]
  },
  {
    name: 'CI gate', cmd: 'unbent validate --strict',
    steps: [
      ['Validate on every push', 'The same rules run in CI and fail the build on errors.',
        [['p', '$ unbent validate examples/agent-platform'], ['e', 'src/router/router.py:9:6 ERROR UNBENT-001'], ['', '  Unauthorized dependency: intent-router → llm-gateway.'], ['e', 'src/router/router.py:10:8 ERROR UNBENT-002'], ['', '  Forbidden LLM call: intent-router imports "openai".'], ['', '4 component(s), 2 error(s), 0 warning(s).'], ['d', 'exit 1']]],
      ['Suppress with a reason', 'Exceptions are written down next to the code and stay visible.',
        [['', 'from src.llm.client import complete  # unbent-ignore: UNBENT-001 migration, ARCH-12'], ['w', 'info  Suppressed: UNBENT-001 · Reason: migration, ARCH-12']]],
      ['Green build', 'Strict mode also fails on warnings when you want it to.',
        [['p', '$ unbent validate --strict'], ['o', '4 component(s), 0 error(s), 0 warning(s).'], ['d', 'exit 0']]]
    ]
  }
];

const COMPONENTS = {
  'intent-router': { x: 290, y: 40, desc: 'Routes each request to an agent without calling a model.', yaml: `component:
  id: intent-router
  type: deterministic-router
  description: Routes each request to an agent
    without calling a model.
  dependencies:
    allowed: [agent-registry, policy-engine]
  constraints:
    llm_calls: forbidden
    p95_latency_ms: 100
    rationale: Intent routing must be deterministic.
  verification:
    - schema_validation
    - dependency_validation
    - name: routing_accuracy
    - name: latency_benchmark` },
  'policy-engine': { x: 70, y: 190, desc: 'Evaluates engineering and access policies.', yaml: `component:
  id: policy-engine
  type: policy-engine
  dependencies:
    allowed: [agent-registry]
  constraints:
    llm_calls: forbidden
  implementation:
    language: python
    path: src/policy/` },
  'llm-gateway': { x: 510, y: 190, desc: 'The only component allowed to talk to model providers.', yaml: `component:
  id: llm-gateway
  type: service
  description: The only component allowed
    to talk to model providers.
  constraints:
    llm_calls: allowed
  implementation:
    language: python
    path: src/llm/` },
  'agent-registry': { x: 290, y: 340, desc: 'Catalogue of registered agents and their capabilities.', yaml: `component:
  id: agent-registry
  type: service
  dependencies:
    allowed: []
  constraints:
    llm_calls: forbidden
  implementation:
    language: python
    path: src/registry/` },
  billing: { x: 540, y: 340, desc: 'Billing export, added by an agent and proposed into the architecture.', yaml: `# Proposed by agent. Review before accepting.
component:
  id: billing
  status: proposed
  proposed_by: agent
  dependencies:
    allowed: [agent-registry]
  constraints:
    llm_calls: forbidden
  implementation:
    path: src/billing/` }
};
const EDGES = [['intent-router', 'policy-engine'], ['intent-router', 'agent-registry'], ['policy-engine', 'agent-registry'], ['billing', 'agent-registry']];
const W = 180, H = 62;

const INSTALL = [
  ['Download the package', 'Use the button on this page. It holds the extension, the CLI and the MCP server.', null],
  ['Install it in VS Code', 'Or use Extensions › … › Install from VSIX.', 'code --install-extension unbent-2.14.1.vsix'],
  ['Start the architecture', 'Design from scratch, draft from code, or map with an agent: all three are in the Unbent view.', null],
  ['Connect your agents', 'Run “Connect Coding Agents (MCP)”. Claude Code also gets the edit and Stop hooks.', null],
  ['Explore and build', 'Run “Show Architecture”: switch between system, modules, classes and functions, design, generate code, and watch your agents work.', null],
  ['Ask your architecture', 'Run “Open Chat”, ask the whole system or @ a component, and type / for commands.', null],
  ['Not sure what next?', 'One screen with where things stand and the commands to run next.', 'unbent status']
];

const FEATURES = [
  ['Talk to your architecture', 'One chat for questions, ideas and architecture. Every reply shows which assistant answered; when one runs out, another takes over. Changes are written only when you accept them.', 'M4 5h16v11H9l-5 4zM8 9h8M8 12h5'],
  ['Go, Rust and your own languages', 'Python, TypeScript, JavaScript, Go and Rust are read with real parsers. Describe any other language’s import line and its components are checked too.', 'M8 6l-6 6 6 6M16 6l6 6-6 6M14 4l-4 16'],
  ['Least privilege for agents', 'Agents declare a plan; you approve it on the diagram. Writes outside it are refused before they land.', 'M12 3l8 4v5c0 5-3.5 8-8 9-4.5-1-8-4-8-9V7zM9 12l2 2 4-4'],
  ['Prevented, not reported', 'An edit that would add a forbidden dependency or LLM call is refused before it is written.', 'M12 8v5M12 16.5v.5M10.3 3.8 2.6 17a2 2 0 0 0 1.7 3h15.4a2 2 0 0 0 1.7-3L13.7 3.8a2 2 0 0 0-3.4 0z'],
  ['Missions from a PRD', 'A requirements document becomes milestones, each a persistent task graph. Agents message each other, ask instead of guessing, and share what they learn.', 'M4 4h16v4H4zM4 10h10v4H4zM4 16h6v4H4z'],
  ['Mixed agents, one task graph', 'Claude Code, Codex and Copilot in parallel, routed by capability and budget. A crashed or stalled task is taken back and tried again.', 'M4 6h16M4 12h16M4 18h16M8 4v4M14 10v4M10 16v4'],
  ['Isolated workers', 'Each agent runs in the operating system’s sandbox: it writes only its worktree, contracts and acceptance tests are read-only, and it sees only its own credentials. One command stops them all.', 'M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4'],
  ['Repair and review', 'A failure becomes a defect another agent repairs, verified by Unbent itself. Reviewers are never authors, and failing checks outrank any reviewer.', 'M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.5-.5-.5-2.5z'],
  ['Flight recorder', 'One timeline of every edit, refusal, message, defect, repair and review, each linked to what caused it. Exports are redacted and tamper-evident.', 'M12 7v5l3 3M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z'],
  ['Governed documentation', 'Documents are part of the contract: an invented endpoint, a doc left behind by an interface change, a failing example or a rewritten requirement blocks completion.', 'M6 3h9l3 3v15H6zM9 9h6M9 13h6M9 17h4'],
  ['Mission Control', 'The task graph, messages, interventions and the record in one page, in the editor or the browser. A readiness gate decides when a mission becomes a draft pull request.', 'M3 4h18v12H3zM8 20h8M12 16v4'],
  ['Runtime conformance', 'Traces show the calls imports hide: undeclared calls, LLM calls, p95 latency over budget.', 'M3 12h4l3-8 4 16 3-8h4'],
  ['Architecture explorer', 'System, modules, classes and functions, with links between them, docstrings, history and a minimap.', 'M3 12h4M17 12h4M12 3v4M12 17v4M8 8l8 8M16 8l-8 8'],
  ['Design to functions', 'Design modules, classes and method signatures, then generate the skeletons or have an agent build them.', 'M4 4h6v6H4zM14 4h6v6h-6zM9 14h6v6H9zM7 10v2h10v-2M12 12v2'],
  ['Governance Monitor', 'Every refusal is recorded with what came next: corrected, repeated, bypassed. First-pass compliance and recovery time, by category and agent.', 'M3 12h4l3-8 4 16 3-8h4M3 21h18'],
  ['Policy modes', 'Observe, assist or strict. Protected files (CI, hook settings, the policy) need an owner, and agents cannot approve their own work.', 'M12 3l8 4v5c0 5-3.5 8-8 9-4.5-1-8-4-8-9V7zM12 9v4M12 16v.5'],
  ['Contract governance', 'Loosening a contract needs an approval from one of its owners, bound to its exact content.', 'M7 3h7l4 4v14H7zM14 3v4h4M10 13l2 2 3-3'],
  ['Signed evidence ledger', 'Hash-chained and Ed25519-signed: who changed what, what was verified and when, tamper-evident.', 'M6 3h12v18l-6-4-6 4z'],
  ['Compliance export', 'Ledger, plans and approvals mapped to SOC 2, ISO/IEC 42001 and EU AI Act controls, with gaps named.', 'M6 3h9l3 3v15H6zM9 9h6M9 13h6M9 17h4'],
  ['Context compiler', 'Agents get the contracts and the part of the design this task needs, not the whole repository’s rules.', 'M4 6h16M4 12h10M4 18h7'],
  ['Three agents', 'Claude Code, GitHub Copilot and Codex: the same MCP tools, the same edit hooks, the same evidence gate. Multi-file patches are checked file by file.', 'M4 7h16M4 12h16M4 17h16M8 4v6M16 14v6'],
  ['Governance at no extra cost', 'Checks run locally for free. Prompts carry only what the task needs, fix rounds resume the agent’s session, and problems are caught at edit time.', 'M12 3v18M17 7H9.5a3 3 0 0 0 0 6h5a3 3 0 0 1 0 6H6'],
  ['Problems panel', 'Violations look like compiler errors, with quick fixes that suppress with a reason or change the contract.', 'M4 5h16v14H4zM8 9h8M8 13h5'],
  ['Benchmarks', 'Compare governed and ungoverned agent runs on hidden tests, cost and violations.', 'M4 20V10M10 20V4M16 20v-7M22 20H2']
];

/* ---------- marquee ---------- */
const rulesHtml = RULES.map(([c, k, t]) => `<span><b class="${k}">${c}</b>${t}</span>`).join('');
$('#marquee').innerHTML = rulesHtml + rulesHtml;

/* ---------- loop ---------- */
$('#loopSteps').innerHTML = LOOP.map(([t, d]) => `<li><b>${t}</b><span>${d}</span></li>`).join('');
const R = 190, CX = 260, CY = 260;
$('#ringNodes').innerHTML = LOOP.map(([t, , icon], i) => {
  const a = (i / LOOP.length) * Math.PI * 2 - Math.PI / 2;
  const x = CX + R * Math.cos(a), y = CY + R * Math.sin(a);
  const ty = y + (Math.sin(a) >= -0.1 ? 60 : -46);
  return `<g class="rn" data-i="${i}"><circle cx="${x}" cy="${y}" r="30"/><g transform="translate(${x - 12} ${y - 12})"><path class="ic" d="${icon}"/></g><text x="${x}" y="${ty}">${t}</text></g>`;
}).join('');
let loopIdx = -1;
const setLoop = i => {
  if (i === loopIdx) return;
  loopIdx = i;
  $$('#loopSteps li').forEach((li, j) => li.classList.toggle('on', j === i));
  $$('.rn').forEach((g, j) => { g.classList.toggle('on', j === i); g.classList.toggle('done', j < i); });
  $('#arcC').style.strokeDashoffset = 1 - (i + 1) / LOOP.length;
  $('#coreNum').textContent = String(i + 1).padStart(2, '0');
  $('#coreLbl').textContent = LOOP[i][0];
};
setLoop(0);
const loopWrap = $('#loopWrap');
const pinned = () => matchMedia('(min-width: 901px)').matches;
$$('#loopSteps li').forEach((li, i) => li.addEventListener('click', () => {
  if (pinned()) {
    const top = loopWrap.getBoundingClientRect().top + scrollY;
    const span = loopWrap.offsetHeight - innerHeight;
    scrollTo({ top: top + span * (i + .5) / LOOP.length, behavior: calm ? 'auto' : 'smooth' });
  } else setLoop(i);
}));
let loopAuto = null;
const startLoopAuto = () => { if (!loopAuto && !calm) loopAuto = setInterval(() => setLoop((loopIdx + 1) % LOOP.length), 2600); };
const stopLoopAuto = () => { clearInterval(loopAuto); loopAuto = null; };

/* ---------- workflows ---------- */
let wf = 0, step = 0, timer = null, raf = 0, t0 = 0;
const STEP_MS = 4200;
const tabs = $('#wfTabs');
tabs.innerHTML = WORKFLOWS.map((w, i) => `<button class="tab" role="tab" id="tab-${i}" aria-selected="${i === 0}" type="button">${esc(w.name)}</button>`).join('');
const renderTerm = () => {
  const w = WORKFLOWS[wf];
  $('#termTitle').textContent = w.cmd;
  const lines = w.steps.slice(0, step + 1).flatMap(([, , l], si) => l.map(([c, t], li) => {
    const fresh = si === step;
    return `<span class="${c}${fresh ? ' ln-in' : ''}" style="${fresh ? `animation-delay:${li * 0.12}s` : ''}">${esc(t) || ' '}</span>`;
  }));
  $('#termBody').innerHTML = lines.join('\n') + '\n<span class="caret"></span>';
  const body = $('#termBody'); body.scrollTop = body.scrollHeight;
};
const renderWf = () => {
  const w = WORKFLOWS[wf];
  $$('.tab', tabs).forEach((b, i) => b.setAttribute('aria-selected', i === wf));
  $('#wfSteps').innerHTML = w.steps.map(([t, d], i) => `<li class="${i === step ? 'on' : i < step ? 'done' : ''}" data-i="${i}"><i>${i < step ? '✓' : i + 1}</i><b>${esc(t)}</b><span>${esc(d)}</span></li>`).join('');
  renderTerm();
};
const tick = now => {
  const p = Math.min(1, (now - t0) / STEP_MS);
  $('#termProg').style.transform = `scaleX(${p})`;
  if (p >= 1) {
    const w = WORKFLOWS[wf];
    if (step < w.steps.length - 1) step++; else { wf = (wf + 1) % WORKFLOWS.length; step = 0; }
    renderWf(); t0 = now;
  }
  raf = requestAnimationFrame(tick);
};
const play = () => { if (calm || raf) return; t0 = performance.now(); raf = requestAnimationFrame(tick); };
const pause = () => { cancelAnimationFrame(raf); raf = 0; };
tabs.addEventListener('click', e => {
  const b = e.target.closest('.tab'); if (!b) return;
  wf = $$('.tab', tabs).indexOf(b); step = 0; renderWf(); t0 = performance.now();
});
$('#wfSteps').addEventListener('click', e => {
  const li = e.target.closest('li'); if (!li) return;
  step = +li.dataset.i; renderWf(); t0 = performance.now();
});
const wfBox = $('.wf');
wfBox.addEventListener('pointerenter', pause);
wfBox.addEventListener('pointerleave', () => { if (wfVisible) play(); });
let wfVisible = false;
renderWf();

/* ---------- live architecture ---------- */
const graph = $('#graph');
const state = {};
let sel = 'intent-router';
const center = id => ({ x: COMPONENTS[id].x + W / 2, y: COMPONENTS[id].y + H / 2 });
const edgePath = (a, b) => {
  const p = center(a), q = center(b);
  const y1 = p.y < q.y ? p.y + H / 2 : p.y - H / 2, y2 = p.y < q.y ? q.y - H / 2 : q.y + H / 2;
  const my = (y1 + y2) / 2;
  return `M${p.x} ${y1} C${p.x} ${my} ${q.x} ${my} ${q.x} ${y2}`;
};
const LABEL = { ok: 'verified', edit: 'agent editing', bad: 'violation', prop: 'proposed', idle: 'unchanged', ghost: 'not mapped' };
const drawGraph = () => {
  const bad = state.badEdge;
  const edges = EDGES.map(([a, b]) => {
    const hidden = (a === 'billing' || b === 'billing') && state.billing === 'hidden';
    return hidden ? '' : `<path class="g-edge${a === 'billing' ? ' prop' : ''}" d="${edgePath(a, b)}" marker-end="url(#ah)"/>`;
  }).join('');
  const badEdge = bad ? `<path class="g-edge bad" d="${edgePath('intent-router', 'llm-gateway')}" marker-end="url(#ahb)"/><text class="g-elabel" x="${(center('intent-router').x + center('llm-gateway').x) / 2 + 40}" y="${(center('intent-router').y + center('llm-gateway').y) / 2 - 6}">UNBENT-001</text>` : '';
  const nodes = Object.entries(COMPONENTS).map(([id, c]) => {
    const st = state[id] || 'ok';
    const cls = [st === 'hidden' ? 'hidden' : st, id === 'billing' ? 'prop' : '', id === sel ? 'sel' : ''].join(' ');
    const meta = id === 'billing' ? `proposed · ${LABEL[st] || ''}` : LABEL[st];
    return `<g class="g-node ${cls}" data-id="${id}" tabindex="0" role="button" aria-label="${id}, ${meta}">
      <rect class="pulse" x="${c.x}" y="${c.y}" width="${W}" height="${H}" rx="14"/>
      <rect class="box" x="${c.x}" y="${c.y}" width="${W}" height="${H}" rx="14"/>
      <text x="${c.x + 18}" y="${c.y + 27}">${id}</text>
      <text class="meta" x="${c.x + 18}" y="${c.y + 46}">${meta}</text>
    </g>`;
  }).join('');
  const ghost = `<g class="g-node ghost"><rect class="box" x="40" y="340" width="${W}" height="${H}" rx="14"/><text x="58" y="367">scripts/</text><text class="meta" x="58" y="386">3 files · not mapped</text></g>`;
  graph.innerHTML = `<defs>
    <marker id="ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 10 5 0 10z" fill="#3f6f62"/></marker>
    <marker id="ahb" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 10 5 0 10z" fill="#ff6f59"/></marker>
  </defs>${edges}${badEdge}${ghost}${nodes}`;
  inspect();
};
const yamlHtml = y => esc(y).split('\n').map(l => {
  if (/^\s*#/.test(l)) return `<span class="cm">${l}</span>`;
  return l.replace(/^(\s*-?\s*)([a-z_0-9]+)(:)(.*)$/i, (_, a, k, c, v) => `${a}<span class="y">${k}</span>${c}<span class="v">${v}</span>`);
}).join('\n');
const inspect = () => {
  const c = COMPONENTS[sel], st = state[sel] || 'ok';
  $('#inspTitle').textContent = sel;
  const chip = $('#inspState');
  chip.className = 'chip ' + (st === 'hidden' ? 'prop' : st);
  chip.textContent = sel === 'billing' ? 'proposed' + (st === 'ok' ? ' · verified' : '') : LABEL[st];
  $('#inspDesc').textContent = c.desc;
  $('#inspYaml').innerHTML = yamlHtml(c.yaml);
};
const feed = $('#feed');
const log = (t, msg) => { feed.insertAdjacentHTML('afterbegin', `<li><em>${t}</em><span>${esc(msg)}</span></li>`); };
graph.addEventListener('click', e => { const g = e.target.closest('.g-node[data-id]'); if (g) { sel = g.dataset.id; drawGraph(); } });
graph.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.dataset.id) { e.preventDefault(); sel = e.target.dataset.id; drawGraph(); } });

const SCRIPT = [
  [0, () => { Object.keys(COMPONENTS).forEach(k => state[k] = 'ok'); state.billing = 'hidden'; state.badEdge = false; feed.innerHTML = ''; log('10:42:01', 'Claude Code session started'); }],
  [900, () => { state['intent-router'] = 'edit'; sel = 'intent-router'; log('10:42:03', 'claude edits src/router/router.py'); }],
  [2300, () => { state['intent-router'] = 'bad'; state.badEdge = true; log('10:42:04', 'UNBENT-001 intent-router → llm-gateway, sent back to agent'); }],
  [4100, () => { state['intent-router'] = 'edit'; state.badEdge = false; log('10:42:09', 'claude removes the llm-gateway import'); }],
  [5400, () => { state['intent-router'] = 'ok'; log('10:42:12', 'intent-router verified · evidence accepted'); }],
  [6600, () => { state.billing = 'edit'; sel = 'billing'; log('10:42:20', 'claude writes src/billing/export.py'); }],
  [7900, () => { log('10:42:22', 'propose_component billing (may use agent-registry)'); }],
  [9100, () => { state.billing = 'ok'; log('10:42:26', 'billing verified · awaiting your review'); }]
];
let timers = [];
const replay = () => {
  timers.forEach(clearTimeout); timers = [];
  if (calm) { SCRIPT.forEach(([, f]) => f()); drawGraph(); return; }
  SCRIPT.forEach(([t, f]) => timers.push(setTimeout(() => { f(); drawGraph(); }, t)));
};
$('#replay').addEventListener('click', replay);
SCRIPT.forEach(([, f]) => f());
sel = 'intent-router';
drawGraph();

/* ---------- features + install ---------- */
$('#cards').innerHTML = FEATURES.map(([t, d, ic]) => `<article class="card rv"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ic}"/></svg><h3>${t}</h3><p>${d}</p></article>`).join('');
$$('.card').forEach(c => c.addEventListener('pointermove', e => {
  const r = c.getBoundingClientRect();
  c.style.setProperty('--cx', `${e.clientX - r.left}px`); c.style.setProperty('--cy', `${e.clientY - r.top}px`);
}));
$('#install').innerHTML = INSTALL.map(([t, d, cmd], i) => `<li><b>${t}</b><p>${d}</p>${cmd ? `<div class="cmd"><code id="cmd-${i}">${esc(cmd)}</code><button class="copy" type="button" data-for="cmd-${i}">Copy</button></div>` : ''}</li>`).join('');
$('#install').addEventListener('click', async e => {
  const b = e.target.closest('.copy'); if (!b) return;
  try { await navigator.clipboard.writeText($('#' + b.dataset.for).textContent); b.textContent = 'Copied'; b.classList.add('done'); }
  catch { b.textContent = 'Select it'; }
  setTimeout(() => { b.textContent = 'Copy'; b.classList.remove('done'); }, 1800);
});

/* ---------- reveal + section observers ---------- */
$$('.head, .gate-grid > div:first-child, .dl, .with ul').forEach(el => el.classList.add('rv'));
const revealer = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); revealer.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
$$('.rv').forEach(el => revealer.observe(el));

const chats = $$('.chat');
chats.forEach(c => $$('.m', c).forEach((m, i) => m.style.setProperty('--i', i)));
const sectionWatch = new IntersectionObserver(es => es.forEach(e => {
  const t = e.target;
  if (chats.includes(t) && e.isIntersecting) { t.classList.remove('play'); void t.offsetWidth; t.classList.add('play'); }
  if (t.id === 'workflows') { wfVisible = e.isIntersecting; wfVisible ? play() : pause(); }
  if (t.id === 'live' && e.isIntersecting && !t.dataset.played) { t.dataset.played = 1; replay(); }
  if (t.id === 'loop' && !pinned()) e.isIntersecting ? startLoopAuto() : stopLoopAuto();
}), { threshold: .25 });
[...chats, $('#workflows'), $('#live'), $('#loop')].forEach(el => sectionWatch.observe(el));

const navLinks = $$('.links a');
const spy = new IntersectionObserver(es => es.forEach(e => {
  if (e.isIntersecting) navLinks.forEach(a => a.classList.toggle('on', a.getAttribute('href') === '#' + e.target.id));
}), { rootMargin: '-45% 0px -50% 0px' });
['loop', 'workflows', 'videos', 'live', 'gate', 'studio'].forEach(id => spy.observe($('#' + id)));

/* ---------- scroll + pointer parallax ---------- */
const nav = $('#nav'), bar = $('#progress'), stage = $('#stage');
const depthEls = $$('[data-depth]');
let ticking = false;
const onScroll = () => {
  ticking = false;
  const y = scrollY, max = document.documentElement.scrollHeight - innerHeight;
  bar.style.transform = `scaleX(${max > 0 ? y / max : 0})`;
  nav.classList.toggle('scrolled', y > 40);
  if (calm) return;
  depthEls.forEach(el => { el.style.transform = `translate3d(0, ${y * parseFloat(el.dataset.depth)}px, 0)`; });
  stage.style.transform = `translate3d(0, ${Math.min(y, 900) * 0.08}px, 0)`;
  if (pinned()) {
    const r = loopWrap.getBoundingClientRect();
    const span = loopWrap.offsetHeight - innerHeight;
    const p = Math.min(.999, Math.max(0, -r.top / span));
    setLoop(Math.floor(p * LOOP.length));
  }
  const cr = chat.getBoundingClientRect();
  chat.style.setProperty('--tilt', ((cr.top + cr.height / 2 - innerHeight / 2) / innerHeight * -8).toFixed(2));
};
addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
addEventListener('resize', onScroll);
onScroll();

if (!calm && matchMedia('(pointer: fine)').matches) {
  const hero = $('#hero');
  hero.addEventListener('pointermove', e => {
    const r = hero.getBoundingClientRect();
    hero.style.setProperty('--mx', ((e.clientX - r.left) / r.width - .5).toFixed(3));
    hero.style.setProperty('--my', ((e.clientY - r.top) / r.height - .5).toFixed(3));
  });
  hero.addEventListener('pointerleave', () => { hero.style.setProperty('--mx', 0); hero.style.setProperty('--my', 0); });
}

/* ---------- download availability ---------- */
const dl = $('#dlBtn');
fetch(dl.getAttribute('href'), { method: 'HEAD' }).then(r => { if (!r.ok) throw 0; }).catch(() => {
  if (location.protocol === 'file:') return;
  dl.insertAdjacentHTML('afterend', '<p class="note" style="flex-basis:100%;margin:0">The package isn’t published on this server yet. Run <code>npm run site</code> to add it.</p>');
});
}

// Workflow videos: real Claude Code + Unbent runs.
(() => {
  const VIDEOS = [
    { title: 'From architecture to code', text: 'Four contracts for a new reading-list app, then one prompt. Claude Code builds every component as designed while Unbent checks each edit, and the app runs at the end.',
      facts: ['Design drift caught by a hook and fixed (UNBENT-034)', '25/25 tests pass, 0 violations', 'Verified evidence for all 4 components', '2m 40s of agent time, $0.48'] },
    { title: 'Add a component to an existing codebase', text: 'A help-desk service with no contracts. Claude Code maps it, a new notifications component is designed and built as a governed task, and wiring it in needs an owner to approve the loosened contract.',
      facts: ['Mapped into contracts in 66 s', 'Rule-breaking edit refused before it was written', 'Loosening flagged until an owner approved it', '2 governed tasks, each passed in 1 cycle'] },
    { title: 'A full-stack feature', text: 'Reading status and star ratings for the app from video 1: designed in the contracts, built across backend and frontend inside an approved plan, then shown running.',
      facts: ['13 files across 4 components, all inside the plan', 'New API: PATCH /api/books/:id and ?status= filter', '44/44 tests pass, every component verified', '4m 34s of agent time, $0.90'] },
  ];
  const player = document.getElementById('vidPlayer');
  if (!player) return;
  const tabs = [...document.querySelectorAll('#vidTabs .tab')];
  const show = (i, play) => {
    const v = VIDEOS[i];
    tabs.forEach((t, k) => t.setAttribute('aria-selected', String(k === i)));
    if (!player.src.endsWith(`workflow-${i + 1}.mp4`)) {
      player.poster = `videos/workflow-${i + 1}.jpg`;
      player.src = `videos/workflow-${i + 1}.mp4`;
      document.getElementById('vidTrack').src = `videos/workflow-${i + 1}.vtt`;
    }
    document.getElementById('vidTitle').textContent = v.title;
    document.getElementById('vidText').textContent = v.text;
    document.getElementById('vidFacts').replaceChildren(...v.facts.map((f) => Object.assign(document.createElement('li'), { textContent: f })));
    if (play) player.play().catch(() => {});
  };
  tabs.forEach((t, i) => t.addEventListener('click', () => show(i, true)));
  show(0, false);
})();
