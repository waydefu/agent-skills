---
name: verification-integrity
description: "Prove every green signal ran on the intended inputs: tests, CI, builds, deploys and benchmarks checked against the exact commit, not a stale or partial run. Use before reporting something as passed, verified, deployed or done. Trigger on 驗收, 真的過了嗎, CI 綠了, 測試通過, 部署好了嗎, 結案前確認."
license: MIT
metadata:
  version: "0.1.1"
  author: "waydefu, Hermes Agent"
  platforms: "linux, macos, windows"
  zh: "查綠燈真假"
  zh-hint: "證明綠燈真的跑在該跑的輸入"
  category: "審查與驗證"
---

# Verification Integrity

A PASS is only meaningful when its inputs, artifact, environment, and acceptance criteria are bound to the intended change.

## When to Use

- CI, builds, generated files, packages, deployments, device qualification, benchmarks, or claims that a fix is live.
- A green check contradicts observed runtime behavior.
- Evidence crosses hosts, worktrees, branches, or artifacts.

## Procedure

1. **Name the claim.** State exactly what the check is supposed to prove and what it does not prove.
2. **Bind source.** Record repository, branch, full HEAD, dirty state, submodule pins, and relevant configuration.
3. **Bind the command.** Preserve the exact command and real exit status. For piped commands, use the producer's status (`pipefail`/equivalent), not the logger's success. Under `pipefail` a consumer that exits early (`head`, `grep -q`) can end the producer with SIGPIPE (status 141), which is not a producer failure: capture the output first when the status matters.
4. **Bind environment.** Record relevant OS, architecture, runtime/toolchain versions, and feature flags. Confirm flags reached the process that matters.
5. **Bind CI.** Require local HEAD = remote HEAD = workflow head SHA. A successful run on another commit is not evidence.
6. **Bind artifacts.** Download from the exact run; verify identity, size/hash where required, package/version, signer, archive integrity, expected binaries, and build IDs/symbol provenance.
7. **Bind live state.** A running process must map the qualified artifact. Launcher flags and process liveness do not prove child/backend behavior.
8. **Check coverage.** Positive tests alone do not prove a deny gate. Add negative cases, malformed inputs, failures, and completeness assertions.
9. **Keep layers separate.** Build PASS ≠ package PASS ≠ install binding PASS ≠ runtime correctness PASS ≠ performance PASS.
10. **Preserve negative evidence.** Never delete or overwrite a failed run to make the latest state look clean; label it historical or superseded.

## Anti-Patterns

- Re-running until green without explaining the first failure.
- Comparing stale generated output to another stale copy.
- Treating absence from a lossy log as proof an event did not happen.
- Claiming totals or completeness without machine counting.
- Reporting a host-tool blocker as a source defect.
- Replacing a missing artifact with an older one.
- Reading secrets to test whether redaction works.
- Reading only a job's status; a green job can still log warnings or skipped steps.
- Accepting a passing test of the decision logic as proof that the emitted value is one the consumer accepts; compare the real output with the consumer's documented contract.

## Report

```text
CLAIM
SOURCE BINDING
COMMAND + EXIT STATUS
ENVIRONMENT
CI HEAD BINDING
ARTIFACT BINDING
LIVE BINDING
ACCEPTANCE RESULTS
LIMITATIONS
VERDICT: PASS / FAIL / BLOCKED / NOT TESTED
```

## Verification

Before finalizing, confirm every declared PASS has an exact evidence source, every count is computed, every required gate actually ran, and every limitation is named without upgrading partial evidence into success.
