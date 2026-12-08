---
name: safe-migration
description: Plan and verify compatibility-preserving contract, schema or data migrations.
license: MIT
metadata:
  zh: "安全遷移"
  zh-hint: "規劃並驗證不破壞相容性的介面、結構或資料遷移"
  category: "Git 與 CI"
---

# Safe migration

Inventory readers, writers, consumers, owners, active usage and rollback versions. Record a compatibility matrix before changes. Expand compatibility first: old producers may omit new fields and rollback consumers must tolerate new data. Use one controlled translation/dual-write boundary where required, with clear source of truth, idempotency, divergence detection and reconciliation. Backfill with bounded resumable batches; switch readers using measured per-consumer evidence; stop old writes only when consumers allow it. Contract/remove old shape only after all producers, consumers and rollback images are compatible and the destructive step is separately authorized. Each stage has an executable acceptance and rollback check. A successful new build alone is not proof of safe coexistence. Use taskGraph for dependencies, GPU gate/verification for proof, review-work for independent review.

## Sources
- [HundredBillion/dmi_superpowers / skills/migrating-safely/SKILL.md](https://github.com/HundredBillion/dmi_superpowers/blob/f1a0c48ffbf9bbfeb9abf30144064ae1cb74afc7/skills/migrating-safely/SKILL.md)
- [mattpocock/skills / skills/engineering/to-tickets/SKILL.md](https://github.com/mattpocock/skills/blob/fe3b143d813e0d9f0b22531e4e4c5f239745d643/skills/engineering/to-tickets/SKILL.md)
Original local synthesis; see research/peer-integrations.md for provenance and limits.
