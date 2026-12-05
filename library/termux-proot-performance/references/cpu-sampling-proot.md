# CPU Sampling under PRoot

Validated 2026-09-09 during a 30-minute Cursor idle watch
(POCO F8 Ultra, Ubuntu PRoot, Termux:X11). Three ways the numbers lie,
and the working recipe for each.

## 1. `top -bn1` first `%Cpu` sample is the average since boot, not now

Symptom: every sample reads ~100% idle / 0.0% use no matter what.
Fix — take the SECOND iteration (current), not the first:

```sh
IDLE=$(top -bn2 -d 1 2>/dev/null | grep '%Cpu' | tail -1 | awk '{print $8}')
USE=$(awk "BEGIN{printf \"%.1f\", 100-$IDLE}")
```

## 2. `ps` %CPU is a lifetime average per process, not current load

Read the SLOPE, not the absolute: a cursor main line decaying
30% -> 18% across 30 minutes means current use sits below average =
the process is idling/cooling. A high value that never decays over
5+ minutes is the real busy signal.

## 3. Your own sampler pollutes the TOP list

Short-lived `ps`/`top`/`grep` regularly spike to 20-150% inside a
single snapshot. Filter them out of rankings:

```sh
ps -eo pcpu,comm --sort=-pcpu | grep -v -E 'ps$|top$|COMMAND' | head -n 4
```

## 4. PRoot `/proc` is translated — absolutes are suspect

`loadavg` can sit frozen (e.g. 0.12 for minutes) and top deltas can
read flat 0.0%. Trust relative trends (per-process slopes over 5+
minutes) and cross-check with user-felt lag. For ground-truth instant
CPU, sample in the Termux-native shell, not inside PRoot.

## 5. The tracer's own CPU, and averages since start

The PRoot tracer is the usual hidden cost (see `proot-tracer.md`). Read `utime+stime` (fields 14+15 of
`/proc/<tracer>/stat`, `CLK_TCK`=100) twice, 30 s apart; that difference over the window is its current
cores. For an average since the process started, divide by `ps -o etimes= -p <pid>`. Do not compute age
from `/proc/uptime` minus starttime: under PRoot the two do not share a base, and the result came out
negative (2026-09-25).

## Long-window monitoring pattern

Background loop appends `[HH:MM:SS] CPU=..% load=.. TOP:...` lines to
a log file plus `--- 5MIN MARK HH:MM:SS ---` every 30 samples. Every
report re-reads the log (`tail`), so an interrupted wait loop can
always catch up with a summary instead of losing the window.
