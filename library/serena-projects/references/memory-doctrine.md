# Memory doctrine: navigation, not law

## The rule

A Serena memory answers WHERE, never WHAT. Allowed: file paths, routing
decisions, branch/scope markers, "status lives in <doc>, re-read it"
pointers, dated durable measurements, tool quirks with dates. Forbidden:
restatements of governed rules, gate statuses, version numbers — point at
the canon file instead.

## Why (session case: clinic, 2026-09-08)

`domain/rules` was first written with the project's actual rules
(role source, outbox pattern, UTC, `completed` authority, stage gates).
Review caught it: the repo already owns `AGENTS.md` / `GOVERNANCE.md` /
Decision Register / ADRs as canon. Any canon edit without a matching memory
edit yields two answers. Fix: deleted the rules copy, wrote two pointers:

- `clinic-entrypoints` — authority start (AGENTS, GOVERNANCE, docs/INDEX,
  Decision Register, generated-state-is-not-Canon) + routing per lane
  (frontend via INDEX first; deploy authority always re-read live).
- `clinic-code-map` — directory → role, paths only, ends with
  "authority files win over this map on any conflict."

## `mem:` hygiene

Every `` `mem:NAME` `` must resolve. After any memory edit run
`serena memories check` from the project root. Session proof: a
`` `mem:governance/safety-floor` `` reference to a never-created memory
survived writing and was caught only by the check — then fixed to a plain
canon pointer.

## Live vs snapshot

Current redlines live in `global/` memories; dated frozen snapshots live in
spec docs. Cross-point both ways (memory names the spec section, spec names
the memory) so neither is mistaken for the other.

## Active-project trap

Memories land wherever is ACTIVE, silently. A session that touched N
projects must re-`activate_project` before every write batch — session
proof: five deletes returned "not found" because the active project was
still the previous one. Verify on disk afterwards (file under that
project's `memories/`, not `global/`).
