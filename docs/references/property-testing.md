# Property testing (on demand)

For parsers, codecs, normalization, ordering and state transitions identify an independently specified invariant (e.g. idempotence, round-trip, conservation, independent oracle). Choose generators that exercise empty, ordinary, boundary, invalid and representation-specific inputs. Avoid duplicated implementation in expected values or vacuous filtered generators. Record seed and minimized counterexample; preserve regressions. Use existing test framework; new dependencies require normal project authority. A few examples cannot establish a property over a domain. Bound repetitions and record coverage limits. This augments GPU gate design, not a replacement.

Source: [DMI property-based testing](https://github.com/HundredBillion/dmi_superpowers/blob/f1a0c48ffbf9bbfeb9abf30144064ae1cb74afc7/skills/property-based-testing/SKILL.md); see provenance for indirect Trail of Bits influence.
