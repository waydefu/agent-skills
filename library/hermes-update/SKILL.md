---
name: hermes-update
description: "Use when updating Hermes Agent (hermes update), when an update was interrupted or stuck, when it reports 'Desktop app build owed' or uv hardlink EPERM, or when checking the Hermes version or update state on this F8 PRoot arm64 box."
license: MIT
metadata:
  origin: "f8-workstation"
  author: "Claude Code (2026-11-12)"
  version: "1.0.0"
  platforms: "linux"
  original-sha256: "9b43635dff4e"
---

# Hermes 更新（F8 PRoot）

安裝方式：git，目錄 `/usr/local/lib/hermes-agent`，launcher `/root/.local/bin/hermes`（指向 `/usr/local/bin/hermes`）。
2026-11-12 實測：v0.22.5 → v0.23.1（`3b42157858`）。數字會過時，每次現場查。

## 本機必須保留的修補

`pm/index_config.py` 有一行本機 patch（PRoot 的 hardlink EPERM 修法）：

```
"UV_LINK_MODE",  # local patch (F8 PRoot): hardlinks into the uv cache fail with EPERM
```

- `hermes update` 會自動 stash 本機修改、更新後還原，所以 patch 會保留。
- 更新後用 `git -C /usr/local/lib/hermes-agent status --short` 確認仍有 `M pm/index_config.py`。
- 若看到 `No such file` 或 patch 消失，先停下來，不要繼續更新。

## 正確流程（一次一條，確認結果再下一步）

```bash
hermes --version                       # 1. 目前版本
timeout 300 hermes update --check      # 2. 唯讀：有沒有新版（GitHub fetch，曾超過 5 分鐘，會被 timeout 砍）
hermes update --plan                   # 3. 唯讀：列出執行中的服務；"none detected" 才能直接更新
UV_LINK_MODE=copy timeout 1800 hermes update --yes   # 4. 實際更新（必須用 UV_LINK_MODE=copy）
```

- **不要用 `timeout 900` 或更短**。2026-11-11 實測：900 秒被砍在 venv 同步中途，留下半完成的 venv。
- 更新要放背景執行（`run_in_background`），不要前景等。
- 不要省略 `UV_LINK_MODE=copy`。沒有它，`uv sync` 會在 hardlink 上失敗：
  `Failed to install ... cause: failed to copy ... Failed to hardlink`。

## 卡住或中斷時

| 現象 | 原因 | 處理 |
|---|---|---|
| `update.log` 有 `Desktop app build owed: dependencies did not finish` | 依賴同步沒完成，venv 半更新 | 用 `UV_LINK_MODE=copy` 重跑（上一次被砍的會留下這行） |
| `previous update ... was interrupted` | 上一輪中途被砍 | 直接重跑，新 run 會接手完成 |
| `hermes-update.lock` 存在 | 上一輪殘留的鎖 | 讀鎖內 PID；`kill -0 PID` 失敗才是殘留，`rm -f` 該鎖。PID 活著就不要動 |
| 殘留的 `update_completion.py` / `pm/worker.py` 行程，父行程已不在，卡在 `pipe_read` | 上一輪被砍後的孤兒 | 只對這些確切 PID 做 `kill`，不用 broad pkill |

## 驗證（更新完成後）

```bash
hermes --version                       # 應為新版號，且不是 `.dirty`
hermes update --check                  # 應說 "Up to date with the latest release"
hermes --help >/dev/null && echo ok    # venv 能執行
git -C /usr/local/lib/hermes-agent status --short   # 應只剩 M pm/index_config.py
```

- `--version` 仍舊版號 = 依賴同步沒完成，版本資訊不會更新，不是更新成功。
- `update.log` 尾端應有 `Already up to date` 與 `Desktop app is up to date`。

## 陷阱

- **PRoot 的 `ps` ELAPSED 不可信**：`/proc` 的時間是 proot-distro 偽造的，會顯示比實際長很多。判斷進度用 `update.log` 的時間戳，或 `hermes-completion-*/request.json` 的 `started_at`（UTC）。
- 更新完成的判斷要看 `update.log`，不要只看背景任務的 exit code：`exit 143` 代表被 SIGTERM 砍，不代表失敗的原因。
- `hermes --version` 顯示 `v0.22.5+...dirty` 與 `Latest release v0.23.1` 同時出現，表示程式碼已更新、依賴還沒同步。
- ChatGPT／Claude 桌面版的更新與 Hermes 無關，不要混在一起處理。
