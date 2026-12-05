# Request Flight Recorder (tombstone-less dispatch servers)

When the process dies too fast for tick counters (<1s under a client
startup burst), with no tombstone/core: stop aggregating, start recording
the request stream.

## Two layers, cheap first

1. **Wire proxy** between client and server (e.g. xtrace-class proxy): zero
   server changes. Proves what the client SENT. If the last-sent request is
   stable across runs, skip layer 2 and go straight to replay.
2. **In-server ring** of the last 64-256 requests, hooked at the single
dispatch entry point. Per entry: timestamp, client id, sequence, major
   opcode, minor opcode, request length, resource id when cheap. Persist to
   mmap/file **per request** — never on a tick; the process will not live
   to flush.

## After the failing request is known

- Recorder's job is done at "request N enters handler, dies inside". Stop
  recording everything.
- Put **stage markers** (enter/leave + which decision branch) at the
  fallback chokepoint the request actually takes (the CPU-access wrappers
  every fallback path funnels through), plus a one-line state dump per
  object: pitch, CPU pointer, lock pointer — check the three agree.
- Synchronous log lines are a sufficient channel if evidence shows logs
  arrive milliseconds before death; no signal-handler dump needed.
- **Backing matrix**: vary each object's backing store (plain vs
  accelerated) x operation variant (non-blending vs blending). Outcome
  splits the fault into read-source / write-dest / multi-object-lock-
  lifecycle without guessing.

## Stop rule

Flight recorder answers "which request, which stage". The next step is a
minimal replay of that request, not more instrumentation.
