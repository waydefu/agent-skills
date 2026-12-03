# Agent Skills

自有跨平台 Agent 工程外掛。完整鎖定 Ponytail 5.3.3 與 Superpowers 7.0.2 來源，保留 GPU 五項原始技能，統一為動態選擇、去重的本地技能與自有 Plugin/Hook。

- [Documentation index](docs/INDEX.md) · [Architecture](docs/ARCHITECTURE.md) · [Governance setup](docs/governance/SETUP.md)
- [Plugins and qualification](docs/plugins.md)
- [Dynamic routing](docs/dynamic-routing.md) · [registry](router/registry.json) · [full source map](router/upstream-map.json)
- [Model orchestration and native workflow modes](docs/model-orchestration.md)
- [Optional Serena / RTK / navigation tools](docs/tooling-setup.md) · [Evidence review](research/serena-rtk-evidence.md)
- [Skill index](skills/README.md) · [Ledger](docs/ledger-template.md)
- [Peer research and adoption](research/peer-integrations.md) · [Acknowledgments](ACKNOWLEDGMENTS.md)
- [Superpowers research](research/superpowers-source-study.md) · [Provenance](research/upstream.md)

```sh
git submodule update --init --recursive
npm test
```

Node 18+; no dependencies. Hooks/manifests are development candidates, not live-qualified releases. No automatic installation, telemetry or upstream hook execution. Feature parity pending for native tools listed in docs/plugins.md. MIT attribution retained.
