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

Superpowers: compare against existing project workflows; selectively adopt planning, reproducible debugging, test-driven changes, independent review and completion evidence where they add value. Do not duplicate governance or override upstream instructions silently.

Record a short decision (mode, selected skills, reason, checks) in task handoff; no extra report for trivial changes unless needed. Do not load skill bodies just to choose among them.

Future implementation: capability detection, manifest generation from pinned tree, host adapters and route tests. Compare baseline vs routed workflows on quality, latency and token usage; no savings claims until measured.
