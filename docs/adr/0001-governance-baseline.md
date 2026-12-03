# ADR 0001 — staged solo-maintainer governance

Status: accepted and activated (2026-12-03, Ruleset ID `28637243`; see [SETUP.md](../governance/SETUP.md)). Context: single maintainer, public plugin runtime, several host adapters and no live required checks at baseline.

Decision: standard baseline with security-focused checks, compact map, issue taxonomy and read-only CI. Use squash by default for this repo's compact history (other projects can retain merge commits for evidence ancestry). Require PR and real checks after observed CI contexts exist; zero required human approvals avoids solo deadlock. Independent review requirements remain risk-based and cannot be fabricated. No blanket admin bypass. No automatic label writes or settings mutations from a pull request.

Alternatives: enforce rules before CI (deadlock risk); full enterprise controls (unnecessary complexity); docs-only governance (no machine checks). Consequences: owner must complete verified settings activation; the bootstrap validator cannot protect itself from arbitrary workflow edits. Gate changes require explicit review. Revise if qualified maintainers or higher-risk deployment are added.