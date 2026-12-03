# Peer integrations — 2026-12-03

Scope: source-level review and selective implementation. No external install, hook execution, telemetry, or imported benchmark claim. Exact source pins:

| Source | Revision | Adopted | Deferred / rejected |
| --- | --- | --- | --- |
| [HundredBillion/dmi_superpowers](https://github.com/HundredBillion/dmi_superpowers/tree/f1a0c48ffbf9bbfeb9abf30144064ae1cb74afc7) | `f1a0c48ffbf9bbfeb9abf30144064ae1cb74afc7` | Variant analysis, safe migration, property testing, PR handoff | Codex reproducible package/trust check; no duplicate full workflow |
| [mattpocock/skills](https://github.com/mattpocock/skills/tree/fe3b143d813e0d9f0b22531e4e4c5f239745d643) | `fe3b143d813e0d9f0b22531e4e4c5f239745d643` | Domain glossary/ADR, deep modules, vertical slices/DAG, behavioral tests, standards/spec review | Tracker setup, publishing and HTML/CDN reports; no automatic external writes |
| [Supersynergy/agent-token-saver](https://github.com/Supersynergy/agent-token-saver/tree/593149c3cd48b2c89fdd7ff6433c72a5df529378) | `593149c3cd48b2c89fdd7ff6433c72a5df529378` | Raw evidence fallback and exact-line selection | Native process wrapper, installer and raw-log lifecycle; no blanket compression |
| [Supersynergy/agent-token-saver-skill-router](https://github.com/Supersynergy/agent-token-saver-skill-router/tree/613f58cf12c782793c3423a290dabedd7b804256) | `613f58cf12c782793c3423a290dabedd7b804256` | Phase-oriented primary/support, lazy loads | Pre-model host integration, index cache, privacy-safe outcome learning; no fixed fuzzy cap on gates |
| [cursor/plugins](https://github.com/cursor/plugins/tree/ee0b0d82edfc0b352f78943a4703b7866d0f98e6) | `ee0b0d82edfc0b352f78943a4703b7866d0f98e6` | Deep structural/correctness/security review | Native two-agent orchestration; no mandatory giant-file split or duplicate reviewers |

## Source evidence

- [HundredBillion/dmi_superpowers / README.md](https://github.com/HundredBillion/dmi_superpowers/blob/f1a0c48ffbf9bbfeb9abf30144064ae1cb74afc7/README.md)
- [HundredBillion/dmi_superpowers / docs/upstream-workflows.md](https://github.com/HundredBillion/dmi_superpowers/blob/f1a0c48ffbf9bbfeb9abf30144064ae1cb74afc7/docs/upstream-workflows.md)
- [HundredBillion/dmi_superpowers / skills/variant-analysis/SKILL.md](https://github.com/HundredBillion/dmi_superpowers/blob/f1a0c48ffbf9bbfeb9abf30144064ae1cb74afc7/skills/variant-analysis/SKILL.md)
- [HundredBillion/dmi_superpowers / skills/migrating-safely/SKILL.md](https://github.com/HundredBillion/dmi_superpowers/blob/f1a0c48ffbf9bbfeb9abf30144064ae1cb74afc7/skills/migrating-safely/SKILL.md)
- [HundredBillion/dmi_superpowers / skills/property-based-testing/SKILL.md](https://github.com/HundredBillion/dmi_superpowers/blob/f1a0c48ffbf9bbfeb9abf30144064ae1cb74afc7/skills/property-based-testing/SKILL.md)
- [HundredBillion/dmi_superpowers / skills/creating-a-pull-request/SKILL.md](https://github.com/HundredBillion/dmi_superpowers/blob/f1a0c48ffbf9bbfeb9abf30144064ae1cb74afc7/skills/creating-a-pull-request/SKILL.md)
- [HundredBillion/dmi_superpowers / scripts/build-codex-package.py](https://github.com/HundredBillion/dmi_superpowers/blob/f1a0c48ffbf9bbfeb9abf30144064ae1cb74afc7/scripts/build-codex-package.py)
- [mattpocock/skills / skills/engineering/domain-modeling/SKILL.md](https://github.com/mattpocock/skills/blob/fe3b143d813e0d9f0b22531e4e4c5f239745d643/skills/engineering/domain-modeling/SKILL.md)
- [mattpocock/skills / skills/engineering/codebase-design/SKILL.md](https://github.com/mattpocock/skills/blob/fe3b143d813e0d9f0b22531e4e4c5f239745d643/skills/engineering/codebase-design/SKILL.md)
- [mattpocock/skills / skills/engineering/to-tickets/SKILL.md](https://github.com/mattpocock/skills/blob/fe3b143d813e0d9f0b22531e4e4c5f239745d643/skills/engineering/to-tickets/SKILL.md)
- [mattpocock/skills / skills/engineering/tdd/SKILL.md](https://github.com/mattpocock/skills/blob/fe3b143d813e0d9f0b22531e4e4c5f239745d643/skills/engineering/tdd/SKILL.md)
- [mattpocock/skills / skills/engineering/code-review/SKILL.md](https://github.com/mattpocock/skills/blob/fe3b143d813e0d9f0b22531e4e4c5f239745d643/skills/engineering/code-review/SKILL.md)
- [mattpocock/skills / skills/engineering/improve-codebase-architecture/SKILL.md](https://github.com/mattpocock/skills/blob/fe3b143d813e0d9f0b22531e4e4c5f239745d643/skills/engineering/improve-codebase-architecture/SKILL.md)
- [Supersynergy/agent-token-saver / docs/RTK.md](https://github.com/Supersynergy/agent-token-saver/blob/593149c3cd48b2c89fdd7ff6433c72a5df529378/docs/RTK.md)
- [Supersynergy/agent-token-saver / docs/SKILLS.md](https://github.com/Supersynergy/agent-token-saver/blob/593149c3cd48b2c89fdd7ff6433c72a5df529378/docs/SKILLS.md)
- [Supersynergy/agent-token-saver-skill-router / README.md](https://github.com/Supersynergy/agent-token-saver-skill-router/blob/613f58cf12c782793c3423a290dabedd7b804256/README.md)
- [Supersynergy/agent-token-saver-skill-router / SKILL.md](https://github.com/Supersynergy/agent-token-saver-skill-router/blob/613f58cf12c782793c3423a290dabedd7b804256/SKILL.md)
- [cursor/plugins / thermos/README.md](https://github.com/cursor/plugins/blob/ee0b0d82edfc0b352f78943a4703b7866d0f98e6/thermos/README.md)
- [cursor/plugins / thermos/skills/thermo-nuclear-review/SKILL.md](https://github.com/cursor/plugins/blob/ee0b0d82edfc0b352f78943a4703b7866d0f98e6/thermos/skills/thermo-nuclear-review/SKILL.md)
- [cursor/plugins / thermos/skills/thermo-nuclear-code-quality-review/SKILL.md](https://github.com/cursor/plugins/blob/ee0b0d82edfc0b352f78943a4703b7866d0f98e6/thermos/skills/thermo-nuclear-code-quality-review/SKILL.md)

The DMI study identifies Trail of Bits skills (CC BY-SA 4.0) as indirect inspiration for variant/property testing and Addy Osmani agent-skills (MIT) for source-driven development/migrations. These original repositories were not independently inspected in this pass. Our additions use original wording and independent implementations, not verbatim upstream files or direct ports of CC BY-SA material. Preserve upstream attribution and assess compatibility before any future direct import. DMI's root license, Matt's license, both ATS licenses and Thermos's local license were read as MIT; preserve notices for any substantial copied material. No claim that every file in those repos shares the root license.

## Qualification

New pure helpers validate task dependencies, phase partition and conservative literal-presence projection. Phase loading is advisory and does not replace approval, worker isolation, evidence or independent review. Projection never transforms failed checks; exact-line selection is not semantic equivalence. Raw capture/storage belongs to a separately qualified runtime. Upstream measured benefits do not transfer to this repo. Native packaging reproducibility, live adapters, behavioral evaluations, privacy-safe feedback and complete upstream parity remain open. No new third-party executable dependencies or submodules in this pass.
