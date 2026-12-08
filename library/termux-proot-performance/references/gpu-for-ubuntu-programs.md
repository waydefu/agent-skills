# GPU for Ubuntu (glibc) programs in PRoot — Adreno 840 via /opt/mesa-kgsl

Device: POCO F8 Ultra (SM8850, Adreno 840, KGSL `UBWC_MODE=6`), Ubuntu 24.04 PRoot, Termux:X11.
Evidence (GPU加速 repo, `evidence/session/gl/`): `MESA-KGSL-UBUNTU-BUILD-01.md`, `GL-FEASIBILITY-01.md`,
`GL-BENCH-02-RESULT.md`, `ELECTRON-GPU-PROBE-RESULT.md`, `ELECTRON-BENCH-01-RESULT.md` (2026-09-24);
`f8-gpu` / `f8-doctor` re-verified 2026-09-25.

## Which Mesa a program gets

| Program | Mesa it loads | Vulkan devices |
|---|---|---|
| Ubuntu program, no env | Ubuntu Mesa 25.2.8 (no KGSL backend) | **0**; GL = llvmpipe |
| Ubuntu program under `f8-gpu` | `/opt/mesa-kgsl` (Mesa 26.0.6, Turnip KGSL + Zink, patches 0017/0018/0019) | **1: `Adreno (TM) 840`** |
| Termux `glxinfo` / `vulkaninfo` / `eglinfo` (on PATH) | Termux's own bionic Mesa | Adreno, regardless of what Ubuntu programs get |

Termux binaries are not evidence for Ubuntu programs. `vulkaninfo` with the mesa-kgsl ICD even fails in the
bionic linker (`not accessible for the namespace "(default)"`), which shows the two worlds do not mix.

## f8-gpu (`/usr/local/bin/f8-gpu`)

```bash
export VK_ICD_FILENAMES=/opt/mesa-kgsl/share/vulkan/icd.d/freedreno_icd.aarch64.json
export VK_LOADER_LAYERS_DISABLE='*'          # Ubuntu's implicit layer list breaks vkCreateInstance
export LD_LIBRARY_PATH=/opt/mesa-kgsl/lib    # glvnd dlopens libEGL_mesa.so.0 / libGLX_mesa.so.0 by name
export __EGL_VENDOR_LIBRARY_FILENAMES=/opt/mesa-kgsl/share/glvnd/egl_vendor.d/50_mesa.json
export __GLX_VENDOR_LIBRARY_NAME=mesa
export MESA_LOADER_DRIVER_OVERRIDE=zink GALLIUM_DRIVER=zink
```

Verified: Vulkan (ctypes enumeration through Ubuntu's loader) and EGL surfaceless (`zink Vulkan 1.4 (Adreno (TM) 840 (MESA_TURNIP))`,
OpenGL ES 3.2). The GLX path on its own has not been separately verified.

## Probes (no window, no X; never touch Stable `:1`)

```bash
f8-gpu python3 /root/build/mesa-kgsl/probes/vkprobe.py    # expect: devices 1, 'Adreno (TM) 840'
python3 /root/build/mesa-kgsl/probes/vkprobe.py           # red control: devices 0
```
`f8-doctor` embeds the same probe and FAILs when the device list is empty.

## Where the GPU pays and where it does not

- **GL/Vulkan programs**: GL-BENCH-02 (touch-free, 8 valid segments, A/A passed) → `GL_GPU_BENEFIT` 5.38× / 4.86× score with
  per-frame CPU 0.10× / 0.11×; `VK_GPU_BENEFIT` 3.93× / 4.99×, 0.18×. Remaining cost: on-screen presentation. Zink presents through
  drisw, and the X server burned 55–74 CPU-seconds on-screen vs 4–5 off-screen (descriptive; CPU copy suspected, not proven).
  DRI3 + AHardwareBuffer zero-copy would remove it: termux-x11 already imports AHB (`loriePixmapFromFds`, modifiers 1255/1256),
  but no Mesa build here has the client side yet.
- **Electron/Chromium**: `ELECTRON_GPU_NO_BENEFIT` (Cursor, V2 vs `--disable-gpu`: 0.963× / 0.966×, threshold ≤0.80). Scroll and
  typing CPU is JS; X is under 1.1 s per 30 s. Do not pitch GPU as a fix for editor or chat-app lag.
- CPU drivers are noisy: lavapipe repeated itself at 1.61× and llvmpipe at 1.72×, so speed thresholds must come from a measured A/A.
- Long benchmarks need the phone left untouched; a phone in a bag still registers touches and invalidated GL-BENCH-01.

## Electron / Chromium recipe (works; not used daily)

```bash
f8-gpu env LD_PRELOAD=/root/build/electron-probe/nopci/libnopci.so <app> \
  --ignore-gpu-blocklist --use-gl=angle --use-angle=vulkan \
  --enable-features=Vulkan,VulkanFromANGLE,DefaultANGLEVulkan
```
- `libnopci.so` makes `dlopen("libpci.so*")` return NULL. Without it ANGLE's libpci calls `exit(1)` on the missing
  `/proc/bus/pci/devices` → GPU process `exit_code=256` every launch → `FATAL: GPU process isn't usable`. This, not the driver,
  caused every ANGLE crash recorded before 2026-09-24 (Ubuntu Mesa dies the same way).
- Both halves are needed: libnopci alone lands on llvmpipe and the GPU process idles around 2.6 cores.
- `--use-angle=vulkan` (V2) was picked over `--use-angle=gl-egl` through Zink (V1): one layer fewer, and lower idle CPU
  (0.15 vs 0.28 cores, measured 30–50 s after start while possibly still loading; not a conclusion).
- Verify on the child: the gpu-process cmdline and Chromium's own renderer string (`ANGLE (Qualcomm, Vulkan 1.4 … Adreno (TM) 840 …)`).
- Test with an isolated `--user-data-dir` on an experimental display. Afterwards, sweep for leftover processes of that profile
  (do not use `$!` as a process-group id here).

## Current launchers (2026-09-25)

- `cursor-gpu` (daily Cursor): `--disable-gpu` since 2026-09-09; old env lines commented out.
- `hermes-gpu` (daily Hermes): `--disable-gpu` since 2026-09-25 (user approved). Its old env (Ubuntu ICD + `--use-gl=desktop`)
  gave Ubuntu programs 0 devices, so Hermes was already rendering in software; old env lines are commented out,
  backup `hermes-gpu.bak-20260925`.
- ChatGPT desktop launchers: `--disable-gpu`.
- `chatgpt-web` + `ChatGPT-Web.desktop`: chatgpt.com in full Chromium through the hermes-chrome profile and CDP 9222; reuses an
  existing tab via `/json/activate/<id>`. CDP `/json/list` is pretty-printed, so flatten with `tr '\n' ' '` before grepping and
  allow optional spaces (`"url": *"`). Software rendering; it is the right-click lane, not a fast lane.
