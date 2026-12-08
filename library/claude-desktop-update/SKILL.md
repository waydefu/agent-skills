---
name: claude-desktop-update
description: Use when a Claude model (e.g. a new Sonnet/Opus) is missing or greyed out in Claude Desktop's Code tab, or when the user asks to update Claude / Claude Desktop / Claude Code (更新 Claude、Claude 桌面更新、更新 Claude Code), or when Claude Desktop crashes or closes right after an update (閃退, SIGTRAP), or when Claude Desktop asks to log in again on every launch (登入不持久、每次都要重新登入) on this F8 PRoot arm64 box. Covers the Desktop→Claude Code version pin, the safe single-package apt upgrade, the post-update launch-flag fix, login persistence (gnome-libsecret), the SIGTRAP pitfall record, restarting the app safely, and post-restart verification.
metadata:
  origin: "f8-workstation"
  original-sha256: "6e53229f4f38"
---

# Claude Desktop／Claude Code 更新（讓新模型可選）

> 2026-10-03 實作確認（Sonnet 5.5）：Desktop 2.2553.13 → 2.9939.4，Claude Code 2.1.280 → 2.1.284。
> 2026-11-15：Desktop 5.1231.2 → 5.11492.5，Claude Code 2.1.321 → 2.1.325；重啟沒有閃退（SIGTRAP 未重現）。
> 數字會過時；每次都現場查，不要引用這裡的版本號當現況。

## 更新後閃退（SIGTRAP）：先讀採坑檔

> 2026-11-12：Desktop 5.1231.2 更新後主程序啟動即 SIGTRAP，根因是 PRoot tracer 對 memfd／`/proc/self/fd` 的
> 重新開啟處理錯誤，不是 Desktop 本身壞掉。完整紀錄與部署明細：
> `/root/projects/GPU加速/evidence/session/proot/CLAUDE-DESKTOP-MEMFD-20261112-PITFALLS.md`（報告與部署各有同名 `-REPORT.md`、`-DEPLOYMENT.md`）。
> 三個要點：
> - 更新後先查 `TracerPid` 與 tracer 執行檔，別把正常的 tracing 停止當成根因。
> - `open('/proc/self/fd/N')` 不能用 `dup` 取代，會丟掉 `O_CLOEXEC` 與原本的 access mode。
> - 替換正在跑的 tracer 要原子替換並保留原版備份，且要使用者批准。

## 核心機制（先懂這個，不然會白忙）

**Claude Code 的版本是 Desktop app 釘死的，不是自己更新的。**

- Desktop 的 `app.asar` 內嵌 manifest：`{"version":"2.1.284","manifest":{...}}`。
  app 啟動時只會下載這一版到 `/root/.config/Claude/claude-code/<version>/<哈希>/claude`（**多一層哈希目錄**，例如 `2.1.325/9e0304bfa689/claude`）。
- `main.log` 會寫 `session spawn on required_version:2.1.280:...`——這就是釘住的版本。
- 所以：**只重啟舊版 app 不會拿到新 Claude Code**（2026-10-03 早上重啟過，仍是 2.1.280）。
  新模型需要新 Claude Code → 需要新 Desktop app。
- `DISABLE_AUTOUPDATER=1` 擋不到這條路；也不要用 npm 自行裝 Claude Code 去替換——Desktop 只認它釘的版本。
- **Desktop app 版本 ≠ Claude Code 版本**（`dpkg -s claude-desktop` vs `$CLAUDE_CODE_EXECPATH --version`）。
  2026-09-23：Desktop 剛升完，Opus 5.5 仍灰掉，卡的是 Claude Code 2.1.280+。
- **不要用記憶回答「有沒有某個模型」**：本機模型表會過期（2026-09-23 差點斷言沒有 Opus 5.5）。
  查 `claude-api` skill、官方文件，或 `.claude.json` 的 `additionalModelOptionsCache` /
  `cachedGrowthBookFeatures.tengu_startup_announcements`。
- 官方文件：<https://code.claude.com/docs/en/desktop-linux>（Linux beta，只支援 Debian 系）。
  官方說法是 `apt upgrade` 全升；本機刻意只升單一套件以縮小風險面。

## 步驟 0：診斷（不改任何東西）

```bash
# 1. 模型存不存在、需要哪一版 Claude Code —— 查權威來源，不要憑記憶
#    https://platform.claude.com/docs/en/about-claude/models/overview
#    Claude Code 版本對應：npm 版本時間 + release notes
curl -s https://registry.npmjs.org/@anthropic-ai/claude-code | python3 -c "
import json,sys; d=json.load(sys.stdin); print(d['dist-tags'])"

# 2. 本機選單快取（若寫著 'Update to 2.1.xxx+ to use ...' 答案就在這）
python3 -c "
import json; d=json.load(open('/root/.claude.json'))
for o in d.get('additionalModelOptionsCache',[]):
    print(o.get('label'), '|', o.get('description'), '|', o.get('value'))"

# 3. 目前在跑的 Claude Code、已下載的版本、app 釘的版本
$CLAUDE_CODE_EXECPATH --version
ls -la /root/.config/Claude/claude-code/
grep -o 'required_version:[0-9.]*' /root/.config/Claude/logs/main.log | tail -1

# 4. 已安裝 vs repo 最新的 Desktop
dpkg -s claude-desktop | grep -E '^(Status|Version)'
curl -s https://downloads.claude.ai/claude-desktop/apt/stable/dists/stable/main/binary-arm64/Packages \
  | grep -E '^(Version|Filename):' | tail -4
```

判讀：新模型需要的 Claude Code > `required_version` → 走下面的 Desktop 升級。

## 步驟 1–5：只升 claude-desktop（一次一條，確認再下一步）

```bash
apt update                                                    # 1. 只更新索引
apt list --upgradable 2>/dev/null | grep -i claude            # 2. 有新版？
apt-get install --only-upgrade -s claude-desktop              # 3. 模擬：必須只有 Inst/Conf claude-desktop
DEBIAN_FRONTEND=noninteractive apt-get install --only-upgrade -y \
  --no-install-recommends claude-desktop                      # 4. 實升（背景跑，~169 MB，約 10 分鐘）
f8-claude-flags                                               # 5. 補回 launch flags（更新必洗掉）
```

- **不要** `apt upgrade` 全系統（本機有 100+ 套件待升）。
- `--no-install-recommends` 刻意：recommends 是 Cowork 的 qemu/virtiofsd，PRoot 沒 KVM。
- 收尾：`dpkg -s claude-desktop` 要 `install ok installed`；`dpkg --audit` 無輸出 = 乾淨。
  中途 `install ok unpacked` 是過渡態，別判失敗。
- 在 Code tab 裡跑不會砍掉自己（已載入的 process 不受換檔影響）。

## 步驟 6：確認新 app 釘的 Claude Code 版本（重啟前）

```bash
python3 - <<'E'
import re
b=open('/usr/lib/claude-desktop/resources/app.asar','rb').read()
m=re.search(rb'\{"version":"(2\.\d+\.\d+)","manifest"',b); print(m.group(1).decode())
E
```

（`grep -aoE` 在 asar 上會撞 ugrep complexity limit，用 python。）
這個數字 ≥ 新模型需要的版本，才值得重啟。

## 步驟 7：重啟 app（會結束目前所有 Code session）

```bash
# 主行程 = 沒有 --type= 的那個（不要用 pgrep | head -1：PID 繞回後第一個常是子行程，
# 2026-10-03 實測抓到 311 = --type=utility，主行程其實是 26897）
for p in $(pgrep -x claude-desktop); do tr '\0' ' ' </proc/$p/cmdline | grep -q -- '--type=' || echo $p; done
kill <pid>
```

`f8-shard --auto=electron` 是包裝的 bash 行程，不必另外 kill。

再從桌面啟動器開（Exec 已含正確 flags），或：

```bash
setsid /usr/lib/claude-desktop/claude-desktop --password-store=gnome-libsecret \
  --no-sandbox --disable-gpu --disable-dev-shm-usage --ozone-platform=x11 \
  >/dev/null 2>&1 </dev/null &
```

**不要** `pkill -f '^claude-desktop'`（本機也禁止 broad pkill）——實際 cmdline 以 `/usr/lib/...` 開頭，
`^` 匹配不到；寫成 `pkill -f ... && setsid ...` 時 pkill 回非 0，`&&` 後面整段不執行，
看起來像重啟了其實什麼都沒發生。`pgrep -f claude-desktop` 會抓到 16 個（含 zygote／gpu-process／crashpad），
`pgrep -x` 只比對 process name，約 12 個。

**有沒有真的重啟**：crashpad 的 `_version=` annotation 是**跑著的**版本，`dpkg -s` 是**裝著的**版本，
兩者不一致 = 還沒真的重啟。

## 登入持久化（不只更新後；每次要重新登入時先看這段）

- 啟動參數必須帶 `--password-store=gnome-libsecret`。少了它，Electron safeStorage 在 PRoot 找不到後端
  （`Local State` 無 `encrypted_key`、`os_crypt.portal.prev_init_success=false`），每次開 app 都要重新登入。
- **app 平常執行就會重生** `~/.local/share/applications/com.anthropic.Claude.desktop`（`X-Claude-Generated=true`）
  並洗掉 flags（2026-09-23 實測，不只更新時）。`/root/Desktop/Claude.desktop` 是手寫的，不會被動到。
- 所以**發現要重新登入時第一個就先跑 `f8-claude-flags`**（冪等，已 patch 的會跳過）。
- 代價：每次 Linux 桌面重開，第一次啟動跳一次 keyring 解鎖密碼（使用者選擇保留密碼，不做免密解鎖）。

## 步驟 8：重啟後驗證

```bash
ls -la /root/.config/Claude/claude-code/                       # 應出現新版目錄
/root/.config/Claude/claude-code/<新版>/*/claude --version   # 多一層哈希目錄；重啟後約 30 秒才下載完，太早查會看不到
grep -o 'required_version:[0-9.]*' /root/.config/Claude/logs/main.log | tail -1
```

- **舊 session 繼續用舊 Claude Code**（`CLAUDE_CODE_EXECPATH` 在 session 啟動時釘死）→ 開新 session。
- 新 session 的模型選單應出現新模型；或 `/model` 選它。
- 仍選不到 → 回到步驟 0 第 2 條讀 `additionalModelOptionsCache` 的 description，
  那裡會寫真正的擋點（版本、方案、組織政策）。
- 新版目錄出現後，`main.log` 會寫 `Keeping version <舊版>: in use or downloading this run`：舊版因現有 session 在用而暫留，session 都結束後才可刪。
- 若重啟後要重新登入 → 先跑 `f8-claude-flags`（`--password-store=gnome-libsecret` 被洗掉）。
