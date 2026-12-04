# APK PLT/GOT Symbolization Without a Matching DWARF Library

Use this when an Android native APK crashes with no usable tombstone and the
APK contains only a stripped `.so`.

## Provenance gate

1. Hash the APK and extract the exact ABI library.
2. Read the embedded ELF Build ID with `readelf -n`.
3. Search available unstripped libraries by Build ID, not filename or source
   commit alone.
4. If no matching Build ID exists, mark local DWARF as non-authoritative. Prove
   the mismatch by comparing Build IDs and, when useful, bytes/control flow at
the requested offset.

## Recover the original call from a signal-handler backtrace

A custom signal handler often appears as frame 0. A printed `module+offset` may
therefore be the handler continuation, not the instruction that faulted. If
`PC=0` and the signal context has a non-zero `LR`:

```text
load_bias = observed_address_of_known_symbol
             - (ELF_symbol_value + reported_symbol_addend)
original_offset = saved_LR - load_bias
```

Disassemble the exact APK around `original_offset`. The instruction immediately
before the saved LR is the call whose return address was saved.

## Resolve an indirect PLT call

For an AArch64 PLT entry, record the complete sequence:

```asm
adrp x16, ...
ldr  x17, [x16, #GOT_OFFSET]
add  x16, x16, #...
br   x17
```

Then:

- compute the GOT virtual address;
- inspect the matching `R_AARCH64_JUMP_SLOT` relocation with `readelf -rW`;
- inspect the symbol's `WEAK`/`UND` status with `readelf -Ws`;
- if the fault PC is zero at `br x17`, record a null indirect target with
  `CONTROL_FLOW_EXACT` confidence;
- do not claim the register's runtime numeric value if the crash logger did
  not record that register—derive only what the control flow proves.

## Source correspondence

Search the frozen source snapshot for the exact symbol/call. Record separately:

- declaration line and weak/strong attributes;
- call-site line;
- null check after the call, if any;
- whether the check is unreachable because the PLT target itself is null.

If APK DWARF is unavailable, call this `INFERRED_SOURCE`, even when the source
call pattern matches the exact APK control-flow chain. Do not edit source while
performing this analysis.
