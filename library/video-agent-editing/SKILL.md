---
name: video-agent-editing
description: "Use when editing, cutting or exporting video on the POCO F8 Ultra (Termux + PRoot) with the video-agent CLI: probe footage, write timeline.json, render a 720p draft or a 2K/4K final through Termux-native MediaCodec, and hand the file to the user for review. Covers the run path, the device redlines and the known codec pitfalls."
license: MIT
compatibility: "POCO F8 Ultra, Termux native ffmpeg 9.1 + Ubuntu 24.04 PRoot; Claude Code, Hermes, Antigravity"
metadata:
  origin: "video-agent"
  original-sha256: "7f7964734a5f"
  author: "Claude Code (2026-12-06)"
  version: "1.0.1"
---

# video-agent 剪片 SOP

AI 負責剪，使用者只看成品回饋。專案：`/root/projects/video-agent`。決策與實測數據在該專案的 `HANDOFF.md`、`docs/EVALUATION-20261204.md`；不要重新評估已排除的方案（OpenShot、MoviePy、Remotion）。

## 流程

1. **素材放 Termux 讀得到的地方**：`/sdcard/...` 或 `/data/data/com.termux/...`。PRoot 內部路徑（例如 `/root/projects/...`）Termux 原生 ffmpeg 讀不到，`final` 模式會拒絕。
2. **索引素材**：`./video-agent probe <素材目錄>` → `index.json`（metadata、縮圖網格、靜音段、音量）。看 `index.json` 與縮圖決定剪點。
3. **寫剪輯單** `timeline.json`：
   ```json
   {"name": "trip", "fps": 30, "clips": [
     {"src": "/sdcard/DCIM/Camera/VID_001.mp4", "in": 3.2, "out": 9.0}]}
   ```
4. **出草稿**：`f8-heavy ./video-agent build cut.json` → `/sdcard/Movies/agent-cuts/<name>-draft.mp4`（PRoot libx264 720p）。
5. **出定稿**：`f8-heavy ./video-agent build cut.json --mode final --res 4k --codec hevc`（Termux MediaCodec，經 `termux-bg-run`）。
6. **驗收**：看輸出 JSON 的 `ok`（幀數＝預期、音畫差 ≤ 1 幀＋50 ms）；草稿另看 `check_sheet` 縮圖。把檔案路徑交給使用者，用手機播放器看。

## 紅線（違反就停）

- Termux 原生工作只經 `/usr/local/bin/termux-bg-run`（腳本放 `/data/data/com.termux/` 下）；編碼工作不得關掉 log 上限。長時間匯出外面再包 `f8-heavy`。
- 逾時、中止或 rc 124 之後，結束前用 `ps -eo pid,ppid,etime,args` 證明沒有殘留 ffmpeg；要砍只砍確切 pid。
- MediaCodec 硬解（`-c:v hevc_mediacodec -ndk_codec 1` 放在 `-i` 前）只限 8-bit 4:2:0（`yuv420p`／`yuvj420p`）。其他格式（10-bit HDR、HEVC Rext、`gbrp`）`c2.qti` 會無限迴圈，改 CPU 解碼。
- 會寫出大檔的工作先看 `df -h /`，過 95% 就停；ffmpeg 加 `-fs` 上限。

## MediaCodec 參數

- 輸出必帶 `-pix_fmt nv12 -ndk_codec 1` 和明確 `-b:v`（4K30 HEVC 20–25M、4K60 HEVC 35–45M、4K30 H.264 25–30M、1080p H.264 約 8M）。
- 晶片沒有 AV1 硬編（`av1_mediacodec` rc=187）。
- 實測：4K30 HEVC 硬解→硬編約 100 fps；軟解→硬編約 49 fps。

## 手機 HDR 素材（iPhone 直拍）

iPhone 影片常是 HEVC Main10、HLG（`color_transfer=arib-std-b67`、`bt2020`）、`rotation=-90`。照紅線用 CPU 解碼；要輸出一般 SDR 時先做 HDR→SDR 色調映射，不然畫面發灰或亮部過曝。用 CPU `zscale`＋`tonemap=hable` 接 MediaCodec（1080p 約 17–21 fps）；GPU `libplacebo` 雖快，在這台會讓動作邊緣出現錯位區塊，不要用。指令與實測比較見 `drive-video-playback` 技能。CLI 目前的 `scale`／`format=nv12` 鏈**不做**色調映射，HDR 素材進 `build` 前要先轉好。ffmpeg 預設自動轉正直拍影片，不用自己加 `transpose`。

## CLI 尚未支援

字幕（libass）、轉場、BGM／ducking、字卡覆蓋層。要加時：BGM／ducking 放在整軌音訊 pass；會動到畫面的東西要納入片段雜湊，以免破壞快取。
