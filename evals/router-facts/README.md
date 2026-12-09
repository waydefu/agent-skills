# Router fact fixture: risk-high

`risk-high.json` is a synthetic, frozen set of short requests labeled `riskHigh` true or false under the [fact definitions](../../docs/dynamic-routing.md#fact-definitions). Real request texts are private and are not used.

- Written before any model run; do not edit labels to fit results. Add a new file for a new version.
- Labels follow the definitions. Items with `trigger: null` are false-high traps (discussion, local-only or low-impact work).
- Use for baseline-versus-candidate comparison per the [evaluate-skill](../../skills/evaluate-skill/SKILL.md) method.
- No runtime natural-language inference: the router still takes facts as input. `tests/router-facts.test.mjs` only checks the fixture's shape.
