---
name: drive-video-playback
description: "Use when a Google Drive video will not play in a browser or embed (black screen, endless spinner, 0:00), when the user wants a Drive video downloaded to the F8 Ultra, or when a phone video (HEVC, 10-bit HLG HDR, iPhone MOV) must become a plain H.264 MP4 that any browser plays. Covers the diagnosis, the download path, HDR-to-SDR conversion and the fast Termux MediaCodec route."
license: MIT
compatibility: "POCO F8 Ultra, Claude desktop built-in browser (Chromium 156, linux aarch64), Termux native ffmpeg 9.1 + PRoot ffmpeg"
metadata:
  origin: "video-agent"
  original-sha256: "3ff61512c57d"
  author: "Claude Code (2026-12-06)"
  version: "1.0.1"
---

# Drive 影片：播不了、下載、轉成到處能播的 MP4

## 1. 先判斷是哪一種「播不了」

| 現象 | 原因 | 處理 |
|---|---|---|
| 網頁用 `<video src="drive 連結">` 播不了 | Drive 下載連結回的是 HTML（大檔病毒掃描頁）、CORS／Range 不完整、會限流 | 嵌入改用 `<iframe src="https://drive.google.com/file/d/<ID>/preview">`；要真的 `<video>` 就換主機（YouTube 不公開、R2、Bunny） |
| Drive 網頁本身顯示「影片仍在處理中」 | 剛上傳還在轉檔 | 等幾分鐘 |
| Claude 桌面版內建瀏覽器：`/view` 卡 0:00 黑畫面、`/preview` 一直轉圈 | 實測（2026-12-06）一般 MP4 與 YouTube 都能播，只有 Drive 播放器（`youtube.googleapis.com/embed` 跨網域 iframe）拿不到串流；推測是登入 cookie 沒帶進 iframe，**未證實** | 不要在內建瀏覽器硬試；下載到本機再播，或請使用者用手機／一般 Chrome |

內建瀏覽器能解 H.264、VP9、AV1，**不能解 HEVC**（`canPlayType` 回空字串）。所以手機原檔即使下載下來也常播不了，要轉 H.264。

## 2. 下載

1. 從 Drive 網址或資料夾頁取得檔案 ID；用 Drive 連接器 `get_file_metadata` 看 `fileSize`、`mimeType`。連接器的 `download_file_content` 會把整個檔案以 base64 塞進上下文，影片一律不要用。
2. 權限是「知道連結的任何人」時，直接 curl（背景執行，完成後比對位元組數）：
   ```bash
   curl -L --fail -sS -o <檔名> "https://drive.usercontent.google.com/download?id=<ID>&export=download&confirm=t"
   ```
   私人檔案這條會失敗，改請使用者自己從 Drive 下載，或用內建瀏覽器的下載按鈕。
3. 下載前先看 `df -h /`；過 95% 就停（裝置紅線）。

## 3. 看素材

```bash
ffprobe -v error -select_streams v:0 -show_entries stream=codec_name,pix_fmt,color_transfer,color_primaries,r_frame_rate:stream_side_data=rotation -of compact <檔>
```

iPhone 直拍典型值：`hevc`、`yuv420p10le`、`arib-std-b67`（HLG）、`bt2020`、`rotation=-90`。
- 10-bit → **不能**用 MediaCodec 硬解（`c2.qti` 會無限迴圈），只能 CPU 解碼。
- HLG／bt2020 → 要轉 bt709，否則 SDR 播放器上畫面發灰褪色。
- 旋轉 → ffmpeg 預設自動轉正，不用自己加 `transpose`。

## 4. 轉成 H.264 MP4

用 Termux 原生 ffmpeg：CPU 解碼，CPU `zscale`＋`tonemap=hable` 做 HDR→SDR，MediaCodec 硬體編碼。素材與腳本要放 Termux 讀得到的地方（素材 `/sdcard/...`，腳本 `/data/data/com.termux/files/home/...`），經 `f8-heavy` ＋ `termux-bg-run` 執行：

```bash
#!/data/data/com.termux/files/usr/bin/bash
HB="zscale=tin=arib-std-b67:min=bt2020nc:pin=bt2020:t=linear:npl=100,format=gbrpf32le,zscale=p=bt709,tonemap=hable:desat=0,zscale=t=bt709:m=bt709:r=tv,format=nv12"
ffmpeg -nostdin -hide_banner -v error -y -i "$IN" -map 0:v:0 -map 0:a:0 -vf "$HB" \
  -c:v h264_mediacodec -ndk_codec 1 -b:v 8M -c:a aac -b:a 128k -movflags +faststart -fs 1500M "$OUT"
```

**不要用 GPU `libplacebo`**（`-init_hw_device vulkan`）：在這台手機上它雖然最快（≈26 fps），但人物動作時邊緣會出現錯位的背景區塊，像「光學迷彩」。2026-12-06 用同一段 5 秒對照：libplacebo 接 `h264_mediacodec`（8M、25M）或接 `libx264` 都有，CPU hable 接 `h264_mediacodec` 沒有，所以是 GPU 色調映射的問題、不是編碼器。機制未查明（推測 Adreno Vulkan 驅動讀到未更新完的畫面區塊）。整體 SSIM 幾乎抓不到（只掉 0.01），要放大人物邊緣看。

```bash
f8-heavy /usr/local/bin/termux-bg-run --timeout <秒> --tail 20 /data/data/com.termux/files/home/.cache/video-agent/jobs/<腳本>.sh
```

`-map 0:v:0 -map 0:a:0` 必帶：iPhone MOV 另有好幾條 metadata 軌，不指定會出錯或帶進垃圾軌。

**實測（2026-12-06，1080p30 HEVC Main10 HLG，10 秒＝300 格）**：

| 做法 | 時間 | 速度 | 畫面 |
|---|---|---|---|
| CPU `zscale`＋`tonemap=hable` ＋ `h264_mediacodec` | 18.1 s | ≈17–21 fps | 自然、邊緣乾淨 → **用這個**；`-filter_threads 8` 沒有變快（19.2 s） |
| GPU libplacebo `bt.2390` ＋ `h264_mediacodec` | 11.3 s | ≈26 fps | 顏色自然，但動作邊緣有錯位區塊（見上），**不能交件** |
| CPU `zscale` 直接 HLG→bt709（不做色調映射）＋ `h264_mediacodec` | 6.0 s | ≈50 fps | 亮部過曝、膚色偏橘，不能交件 |
| PRoot `libx264` ＋ hable | — | ≈10 fps | 自然，但最慢 |

先轉 10 秒（`-t 10`）看速度，並放大人物邊緣在動作時的截圖，再跑全片；`--timeout` 用「總格數 ÷ 實測 fps × 2」。一般 8-bit SDR 素材不需要色調映射，直接用 MediaCodec 硬解＋硬編（見 `video-agent-editing`）。

## 5. 收尾

- 逾時或中止後證明沒有殘留 ffmpeg：`ps -eo comm | grep -cx ffmpeg` 要是 0（`ps -eo args | grep ffmpeg` 會匹配到自己那層 shell 的命令列，看起來像有殘留）。砍只砍確切 pid，先用 `ps -o pid,args -p <pid>` 記下命令列（廣域 kill 會被 hook 擋）。
- 轉檔用的工作複本（`/sdcard/Movies/agent-cuts/work/`）交件後刪掉，避免佔兩份空間。
- 用 `ffprobe` 核對輸出的長度＝原檔、`h264`、`yuv420p`、`color_transfer=bt709`，抽幾格截圖看顏色，並放大人物在動的邊緣（頭、肩、手）找錯位區塊。
- 在內建瀏覽器開 `file://` 實播一次，確認 `currentTime` 有前進、`videoWidth` 正確。
