# Dynamic skill routing

Status: initial policy, not a tested host integration.

Choose at task start and reconsider on material changes in scope, evidence or risk. No fixed default mode. Determine task type, affected surface, risk, reversibility, existing controls, host support and token budget.

| Mode | Candidate task |
| --- | --- |
| off | Exploratory design, creative work, or when minimization conflicts with requirements |
| lite | Small reversible changes and routine maintenance |
| full | Ordinary implementation and debugging |
| ultra | Explicit simplification or removal of redundant complexity, only when acceptance criteria and safety are preserved |

Mode is a simplification policy, not model reasoning effort. High-risk changes require stronger verification regardless of mode. When uncertain about security or behavior, use the safer verification path rather than stronger compression.

| Upstream feature | Select when |
| --- | --- |
| ponytail | Implementation or design simplification is useful |
| ponytail-review | Review a diff, branch or PR |
| ponytail-audit | Repository-wide assessment |
| ponytail-debt | Track intentional shortcuts and follow-up debt |
| ponytail-gain | Inspect upstream benchmark evidence |
| ponytail-help | Discover commands or capabilities |
| band | User wants session metrics and compatible host support exists |

The complete upstream tree is available for discovery; this table is an initial index of documented commands, not an exhaustive directory manifest. Other upstream capabilities remain available after inspection. Read the pinned skill instructions only when applicable. Use native host invocation if supported; otherwise read the skill as reference, never pretend a command ran. Band import, installation, hooks and telemetry require explicit authorization and security review.

## GPU-derived portable skills

Use the short [skill index](../skills/README.md). Select safe-git-ci-discipline for repository writes/CI, evidence-first-debugging for a proven or suspected defect, no-guess-search when authoritative external verification is needed, evidence-first-gate-test-design when designing a gate or oracle, and verification-integrity when making a verification claim. Multiple may apply; load each only as needed and reuse overlapping evidence. Off disables Ponytail simplification, not required verification or governance.

Imported skills are preserved verbatim. Host policies, explicit user requests to research, current project authority and authorization take precedence. Local GPU paths, memory identifiers, named model tiers and hardware-specific crash examples are illustrative, not portable dependencies. Mandatory external verification must not be delayed by the no-guess-search heuristic. Where a tool cannot perform a required check, report the limitation; never invent shell state or a passed test.

See [context efficiency](context-efficiency.md) for progressive disclosure and tool/memory routing.

Superpowers: see the [source study](../research/superpowers-source-study.md) and [unified routing proposal](superpowers-routing-proposal.md). Selective adoption only after evaluation; do not activate the upstream bootstrap automatically. Do not duplicate governance or override upstream instructions silently.

Record a short decision (mode, selected skills, reason, checks) in task handoff; no extra report for trivial changes unless needed. Do not load skill bodies just to choose among them.

Future implementation: capability detection, manifest generation from pinned tree, host adapters and route tests. Compare baseline vs routed workflows on quality, latency and token usage; no savings claims until measured.
