# Contributing

Start with [AGENTS](AGENTS.md), [architecture](docs/ARCHITECTURE.md) and [governance setup](docs/governance/SETUP.md). Use a focused issue or PR, describe scope and acceptance, work on a branch, preserve licenses and provide exact evidence. Run npm test and npm run check:governance (Node 18+; CI Node 22). No external tool installation or host configuration is required for core tests. Disclose untested adapters and failed/blocked checks. Never weaken gates to obtain green. Do not post secrets or private vulnerability details; see [SECURITY](SECURITY.md). Merge and release remain maintainer decisions.

## A look at the changed interface

On the maintainer's machine, `f8-ship` (waydefu/GPU `core-src/git-hooks/README.md`) reads `.f8-ship.json` and asks for a screenshot of a changed interface. CI does not enforce it.

- `pre`, the task board (`hooks/band/board.ts`): open the generated page and record the look before the merge.
- `post`, the task band (`hooks/band/*.tsx`, `metrics.ts`): it can only be seen once installed, so the look is owed after the merge, and the next pull request that changes the band waits for it. Put related band changes into one pull request.
- Not listed: `catalog.ts` (generated skill names), `ledger.ts` and `types.d.ts` (nothing to see).

Added 2026-12-20. It should bring visual regressions to light before the next change builds on them; measured by the recorded looks (`pass`, `fail`, `none`) and the times it held back a change wrongly. Remove it on 2027-01-03 if no look was a `fail`, or earlier after more than 2 wrong holds.
