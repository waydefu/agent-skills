# PRoot tracer — cost, proot-fast, how to measure

Evidence (GPU加速 repo, `evidence/session/proot/`): `PROOT-KOMPAT-OVERHEAD-01.md`, `PROOT-FAST5-STAT-AT-ENTER-01.md`,
`PROOT-FAST6-STATX-AT-ENTER-01.md`, `PROOT-FAST-NETLINK-01.md`; status in `HANDOFF-NEXT-SESSION-20260925.md` (2026-09-25).

## Why the tracer matters

PRoot is one ptrace supervisor thread for the whole Ubuntu userland. Every intercepted syscall stops the caller and costs about
30 µs of tracer work; paths also get translated. On 2026-09-23 stock proot ran at 0.97–1.01 cores with only Claude Desktop and
Claude Code open, and nothing a GPU or app setting did could reach that cost.

Root causes found:
- `--kernel-release` (set by proot-distro) turns on kompat, which intercepts futex/epoll and more with no work to do and hides the vDSO,
  so even `clock_gettime` traps.
- Socket send/recv interception (added for bwrap compatibility) made send+recv 35× slower and routed all Electron IPC through the tracer.
- stat/fstat/statx stop twice (enter and exit) and translate the path twice.

## proot-fast versions (`~/build/proot-fast/`, loader path compiled into each `outN/libexec`: never delete out2/out5/out6)

| Version | Change | sha256 prefix | Status |
|---|---|---|---|
| v1 `out/` | socket/clone interception only with `PROOT_BWRAP_COMPAT=1` | 2a513992 | NO_BENEFIT on its own |
| v2 `out2/` | v1 + kompat-lean (no pointless futex/epoll traps, vDSO back) | 8a30e9d6 | former daily |
| v5 `out5/` | v2 + newfstatat/fstat answered at the enter stop | adb3d6d6 | validated |
| **v6 `out6/`** | v5 + statx answered at the enter stop | **2d5596dc** | **daily since 2026-09-25 09:46** |

v3 (netlink experiment) and v4 (busy-wait hypothesis, falsified) are never deployed.
Switches: `PROOT_STAT_AT_ENTER=0` (turn off v5/v6 answering), `PROOT_KOMPAT_FULL=1` (original kompat),
`PROOT_BWRAP_COMPAT=1` (socket interception plus netlink emulation).

## Daily selection

- `$PREFIX/bin/f8desk` and `f8desk-external` set `PD_PROOT_BIN` for proot-distro: v6, else v5, else v2, else stock.
- `~/.f8-proot-stock` forces stock. The "F8 設定" widget toggles it. Either way it takes effect when the desktop restarts
  ("F8 工作站" → close, then open).
- `/etc/ld.so.preload` → `/usr/local/lib/libf8ifaddrs.so` fixes `getifaddrs` under proot-fast (Node `os.networkInterfaces()`).
  Remove `/etc/ld.so.preload` to undo.

## Measure

```bash
t=$(awk '/TracerPid/{print $2}' /proc/self/status); ls -l /proc/$t/exe; sha256sum /proc/$t/exe | cut -c1-8
/root/build/proot-bench/sysbench2        # expect: vdso present, futex_wake ~0.2 µs, getpid ~0.2 µs
/root/build/proot-bench/statxloop 3000   # v6 on the daily desktop: by path ~47 µs, by fd ~30 µs (v2 bench: 94–111 / 68–85)
```
Tracer CPU: read `utime+stime` (fields 14+15, `CLK_TCK`=100) from `/proc/<tracer>/stat` twice, 30 s apart. For an average since
start, divide by `ps -o etimes= -p <tracer>`; do not use `/proc/uptime`, whose base does not match starttime under PRoot.
Baselines (descriptive, same method): stock 0.360 cores, v2 0.013, v6 0.007. Measured gains: Cursor tracer −94% (v2);
idle daily apps lower in 16/16 pairs (v2); stat −41%, fstat −45% (v5); statx −37% (v6); AI-tool style workload −28% v6 vs v2.

v5 and v6 each shipped with a byte-identical smoke run (stat_smoke 59 lines, smoke 23, daily_check 14), a deliberately
broken build that the smoke caught (v5b, v6b), and a five-app health check (v5-sanity-01, v6-sanity-01). Add `node -e 'console.log(os.networkInterfaces())'`
and `ip addr` to any new smoke: the getifaddrs regression slipped through because no smoke listed interfaces.

## Known issues under proot-fast (none affect daily apps)

- Python `ifaddr`/zeroconf still fails (ctypes bypasses the preload shim): find ADB by UDP-connect for the local IP plus a TCP scan of 30000–50000.
- Node sees only IPv4 interfaces (`lo`, `wlan0`); stock also shows three IPv6-link-local-only ones.
- `bwrap --unshare-net` does not work; launch with `PROOT_BWRAP_COMPAT=1` if something needs it.
- tar reports `Cannot change mode ... No such file or directory` on hard links: stock proot does the same (link2symlink).
- In the PRoot syscall table, arm64 syscall 79 is `PR_fstatat64`, not `PR_newfstatat`.
