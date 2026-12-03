# Agent Skills

跨專案 AI Agent 技能與治理庫。完整保存 Ponytail 上游，按需選擇程度與技能；Superpowers 的獨有工程流程已整合為五項本地技能，去除重複啟動與流程。

- [AGENTS.md](AGENTS.md): minimal entry point
- [Reference router](router/route.mjs) · [Registry](router/registry.json) · [Tests](tests/router.test.mjs)
- [Task ledger template](docs/ledger-template.md)
- [Dynamic routing](docs/dynamic-routing.md)
- [Portable skills index](skills/README.md)
- [Context efficiency guidance](docs/context-efficiency.md)
- [Superpowers source study](research/superpowers-source-study.md)
- [Unified routing proposal](docs/superpowers-routing-proposal.md)
- [Upstream registry](research/upstream.md)

Fetch the full pinned Ponytail source with `git submodule update --init --recursive`. This only retrieves source; it does not activate plugins or hooks.

Independent project; upstream license and attribution remain intact.

Reference router (Node 18+): `node tests/router.test.mjs`. Advisory only; no automatic plugin installation. Live host and behavioral qualification pending.
