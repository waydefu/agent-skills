---
name: native-crash-triage
description: "Use when a native crash has no tombstone. Triage from logs."
license: MIT
metadata:
  origin: "f8-workstation"
  author: "Hermes Agent"
  version: "1.1.0"
  platforms: "linux"
  original-sha256: "ed7c84dbfc77"
---

# Native Crash Triage (No Tombstone)

## Overview

For native deaths (SIGSEGV/SIGABRT) where there is no tombstone, no core,
and logs may already be wrapped: squeeze the crash signature dry, correct
the premise, rank suspects — then stop instead of guessing.

## 1. Correct the premise first

- When a narrower trigger already reproduces (e.g. WM with compositor OFF
dies), stop testing the wider trigger (compositor ON). Reframe the question.
- Distinguish "server died first" from "client died first": check server PID
liveness + protocol probes right after the trigger. The first process to fail
owns the bug; the other is a witness.

## 2. Read the signature literally

- `SEGV_ACCERR` (code 2) = permission fault: lean toward stride/mapping-size
mismatch or past-the-end write, not a null deref (`SEGV_MAPERR`, code 1).
- Fault address near a page tail (e.g. `...ffe0`) supports past-the-end of a
small mapping. One sample is a hint, never proof.
- The last log line before death names the operation *in flight*; the guilty
line is usually what the code does *after* that log call. Read the next lines
of that function.
- `tombstoned: Permission denied` / `crash_dump failed to attach`: stop
waiting for a backtrace, switch to repro minimization immediately.

## 3. Tiny-resource edge

- Converted GPU buffers report driver stride after `describe` (e.g. stride 64
for 1x1 on alignment). Suspect order: (1) stale pitch used by a later CPU
path, (2) post-GPU repair passes writing an accumulated union box past a tiny
buffer, (3) stride-unit confusion (pixels vs bytes vs words).
- If pixel tests only cover large sizes, add 1x1 / 1xN / Nx1 boundary cases
before any fix.

## 4. Do not lose counters to the crash

- Tick-aggregated counters that print every Ns read as zero when the process
dies before the first tick: that is "no data", not "no workload".
- Log probe entries immediately (or every N ops) so a crash still leaves
samples. Until the system survives one tick under load, workload questions
are UNKNOWABLE — mark textbook expectations as inference, never measured.

## 5. Stop rule

- No backtrace + wrapped logs + single fault address = rank suspects with
confidence labels, propose the cheapest falsifier. Do not present a ranked
suspect as root cause.

## 6. Catch the failing request (flight recorder)

- When death is faster than any tick, record the request stream: wire proxy
first (cheap, proves what was sent), in-server last-N ring second
(authoritative, proves what entered the handler). Then stage-mark only the
fallback chokepoint and split backing x operation variant.
See `references/flight-recorder.md`.

## 7. No-op control first (op matrix)

- Before bisecting backing/size/operator, run one TRUE NO-OP variant that
traverses the full request path but touches no pixels (e.g. Render `Dst`,
a zero-length write). If the no-op lives while every pixel-touching variant
dies at the same handler-enter point, the bug is in the pixel-access
section (pointers/strides handed to the worker), not in request plumbing,
validation, migration setup, or lock accounting.
- Then split remaining axes one at a time (backing x op x size x dst-kind),
fresh instance per trial. An axis that dies in ALL cells (e.g.
REGULAR/REGULAR also dies) exonerates that whole subsystem — update the
ranking immediately instead of carrying it.
- A constant-source variant with no drawable (e.g. solid-fill source)
splits "source handling" from "everything else": if it dies too, the
killer is in common code (region computation, validation, worker core).

## 8. Tombstoned-denied forensics checklist

- `adb logcat -b crash -d`: debuggerd writes to the crash buffer, not the
default buffer. Runners that only dump `-b main` (or `-t N` windows)
systematically miss crash forensics — capture the crash buffer per trial.
- `debuggerd -b <pid>` needs root; do not burn turns retrying it
unprivileged. `adb bugreport` needs no root but only unwinds LIVE
processes — useless for an already-dead crasher, right tool for hangs.
- Fault-code triage: `SEGV_MTESERR` = MTE tag fault (ARMv9); code 2
`SEGV_ACCERR` positively excludes MTE. Scudo (Android 11+ default)
guard pages / quarantine turn small heap overruns into permission faults —
page-tail fault addresses on tiny allocations fit this shape.
- Cheapest heap-overflow discriminator: `android:gwpAsanMode="always"`
debug build, one repro run. A hit reports allocation/free stacks directly.
- Permanent bypass: enable the `libunwind` meson option and confirm the
server's own `OsSigHandler` ("Caught signal … Server aborting") reaches
logcat — an in-process backtrace that never needs tombstoned.
- Verdict authority: "no SIGSEGV" in a lossy channel (wrapped logcat
window) is NOT evidence of no-crash. Verdicts come from the most
authoritative channel (ring file / process liveness / protocol
round-trip), never from absence in a lossy log.

## 9. Cross-host APK symbolization when no tombstone exists

For a frozen Android APK, never apply a convenient local DWARF file merely
because its ABI and source tree look similar. Bind the symbol file to the APK
embedded library by Build ID first. If no matching unstripped library exists,
record that limitation and use the APK's own stripped ELF for control-flow
forensics; do not claim an exact source line from a non-matching local build.
The reusable procedure is in `references/apk-plt-got-symbolization.md`.

When the backtrace prints `module+offset` but the fault PC is zero, distinguish
the signal-handler frame from the original fault. Use a known exported symbol
and its observed backtrace address to derive the load bias, then subtract that
bias from the saved LR. The instruction immediately before that LR is the
original call site. Disassemble the exact APK PLT entry, identify the final
`br`/`blr` register, and inspect its GOT relocation with `readelf -rW` and
weak/undefined status with `readelf -Ws`. A weak undefined symbol whose PLT
register branches to zero is a high-confidence null indirect-call chain; still
label the source line as source-snapshot correspondence when APK DWARF is
absent.

Keep three provenance labels separate: `EXACT` (matching Build ID/DWARF),
`CONTROL_FLOW_EXACT` (APK stripped bytes and relocations prove the branch), and
`INFERRED_SOURCE` (frozen source matches the call pattern but has no exact
DWARF binding). Never merge them into one stronger claim.

Proven root-cause pattern (NDK/EGL): a hand-written `__attribute__((weak))`
declaration of a driver entrypoint inside a C++ translation unit emits a
C++-mangled symbol (e.g. `_Z31eglGetNativeClientBufferANDROIDPK15AHardwareBuffer`)
that can never bind to the driver's C-ABI export — the GOT slot stays null
and the first call dies as `br xN` to zero (PC=0, LR just past the
`bl <name>@plt`). Do not fix with `extern "C"` on the weak declaration;
fold the entrypoint into the existing typed `eglGetProcAddress` dispatch with
an extension-token gate and NULL fail-closed.

## 10. SIGKILL-class death (no signal, no tombstone, no last words)

- Signature: server + harness + driver processes vanish near-simultaneously;
launcher log ends mid-telemetry with no error line; keepalive outputs lack
their release markers; no `.done`/dump file; no tombstone and no signal
line anywhere. This is SIGKILL-class (LMK, force-stop, or a device-side
event) — not an in-process crash. Do not apply SIGSEGV reasoning and do
not blame the last-logged operation.
- Death clock: bracket the moment with last-write mtimes of the launcher
log versus client outputs (±minutes is fine; do not overclaim seconds).
- Orphaned client markers: client-side completion lines without the
matching server-side dump are orphaned witnesses, never data. A missing
server record file after a SIGKILL-class death is expected when the dump
happens at teardown — record the loss, do not reconstruct.
- Scope check before theorizing: phone pings, unrelated processes (stable
display, host shell) are alive, but the whole target-app side plus its ADB
wireless endpoint are gone together — suspect a device-side event. Confirm
LMK only via logcat (`lmkd`/`lowmemorykiller`) after the ADB lane is back;
without it the cause stays UNKNOWN.
- Stop rule: re-establish ADB first (phone-screen re-pair if discovery
repeats a refused port), prove no residue on the target display, then
rerun from a clean launch. Never resume mid-matrix on a half-dead display.

## 11. Entry-marker falsifier when the backtrace is only the handler

- If the only backtrace is the crash handler's own epilogue (frame resolves
to the handler after its backtrace call, Uctx PC unmappable), the fault site
is UNKNOWN — do not read the handler address as the crash site.
- Split "died before the suspect call" from "died inside it" with two
synchronous markers: PRECALL immediately before the call instruction, ENTRY
as the first statement of the callee. Same log stream as normal output.
- Read exactly: neither marker = fault before the call site; PRECALL only =
fault in call/prologue/earliest entry (not "inside the body"); both = body
entered, fault later.
- Absence of post-return log lines is not negative proof of non-entry when
the harness logs only after return. And one clean run after markers does not
explain an earlier crash — record it observed/non-reproduced, never merged.
