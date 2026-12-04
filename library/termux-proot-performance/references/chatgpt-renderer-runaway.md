# ChatGPT Renderer Runaway (2026-09-06 case)

Single `--type=renderer` pinned at ~36% CPU for over an hour (65 min CPU time,
682M RSS) while sibling renderers idled. App History DB was empty, so the
burner was the main chat window itself, not a tab. Profile was only 132M:
not bloat, a runaway page/loop amplified by CPU-only compositing.

## Detect (noisy-neighbor proof, not a snapshot)

1. Prefer `f8-doctor`: it double-samples renderers 10s apart and WARNs with
   the PID when one exceeds 25% in BOTH samples.
2. Manual: two `ps` samples of `--type=renderer` CPU%. Hot twice = stuck;
   hot once = startup transient.

## Identify

- Copy the app History DB to /tmp and query **domains only** via python
  sqlite3 (never print full URLs; they can carry tokens). Empty history
  means the main window is the burner.
- `pkill -f` / `ps | grep` match your own shell: use the bracket trick
  (`pkill -f "usr/lib/chatg[p]t/ChatGPT"`), never chain a self-matching
  pkill with more work in one command (one such command SIGTERMed its own
  session mid-task).

## Fix and verify

- Restart the app (cloud-side conversations survive; local settings untouched),
  then re-sample renderers after ~2 minutes: expect 4-10%, no single pin.
- Recurrence within ~25 min (4% climbing back to ~20%) confirms chronic
  trigger, not a one-off: log the foreground conversation at WARN time and
  hunt the trigger across two occurrences before claiming repair.
