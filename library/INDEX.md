# Skill library (on demand, not registered)

Skills here are **not** installed, listed or routed. Hosts that auto-discover `skills/` never see this directory, so it adds no standing context cost. Read a `SKILL.md` by path only when the task needs it. Nothing here grants authority; project rules, host permissions and user scope still apply.

Promote a skill into `skills/` (registry, host catalogs, tests) only by a separate, reviewed change.

## Batch 1 — F8 workstation and small Hermes skills

Origin: `f8-workstation` skills are the user's own working procedures for the POCO F8 Ultra Termux/PRoot workstation (copied from the newest local copy; Hermes copy preferred). `hermes-skills-local` skills are bundled with Hermes Agent (MIT, see [LICENSE-Hermes](LICENSE-Hermes)). Frontmatter is reduced to the keys this repository allows and `metadata.original-sha256` records the source `SKILL.md`; bodies and supporting files are unchanged.

| Skill | Specific use | Original description | Origin | License |
|---|---|---|---|---|
| [termux-native-runner](termux-native-runner/SKILL.md) | 在 F8 Ultra 上用 Termux 原生服務（不在 PRoot tracer 下）啟動指令，讓背景任務正確連接。 | Use on F8 Ultra when launching native TermuxService commands (outside PRoot TracerPid!=0) so runs attach cleanly to reactive background tasks instead of dropping manual schedule timers. | f8-workstation | repository MIT |
| [claude-desktop-update](claude-desktop-update/SKILL.md) | Claude 桌面版：模型缺失、更新、閃退、登入不持久時的處理流程（版本固定、單套件升級、旗標、重啟與驗證）。 | Use when a Claude model (e.g. a new Sonnet/Opus) is missing or greyed out in Claude Desktop's Code tab, or when the user asks to update Claude / Claude Desktop / Claude Code (更新 Claude、Claude 桌面更新、更新 Claude Code), or when Claude Desktop crashes or closes right after an update (閃退, SIGTRAP), or when Claude Desktop asks to log in again on every launch (登入不持久、每次都要重新登入) on this F8 PRoot arm64 box. Covers the Desktop→Claude Code version pin, the safe single-package apt upgrade, the post-update launch-flag fix, login persistence (gnome-libsecret), the SIGTRAP pitfall record, restarting the app safely, and post-restart verification. | f8-workstation | repository MIT |
| [hermes-update](hermes-update/SKILL.md) | Hermes 更新中斷、卡住、uv hardlink EPERM、桌面版建置欠缺時的處理與版本確認。 | Use when updating Hermes Agent (hermes update), when an update was interrupted or stuck, when it reports 'Desktop app build owed' or uv hardlink EPERM, or when checking the Hermes version or update state on this F8 PRoot arm64 box. | f8-workstation | MIT |
| [termux-proot-performance](termux-proot-performance/SKILL.md) | Termux 桌面程式卡頓時的診斷（tracer、I/O、記憶體）與處置。 | Use when Termux desktop apps lag. | f8-workstation | MIT |
| [patch-tool-discipline](patch-tool-discipline/SKILL.md) | 使用模糊比對的 patch 工具改檔時的紀律（避免誤匹配、改錯位置）。 | Use when editing files with fuzzy-match patch tools. | f8-workstation | MIT |
| [mcp-server-setup](mcp-server-setup/SKILL.md) | 為任一客戶端安裝並接線 MCP 伺服器。 | Use when installing or wiring an MCP server for any client. | f8-workstation | MIT |
| [resume-triage](resume-triage/SKILL.md) | 沒有上下文就接手工作時的快速分流：先讀哪些檔、確認什麼。 | Use when resuming work with no context. | f8-workstation | MIT |
| [serena-projects](serena-projects/SKILL.md) | 設定 Serena 專案、記憶與索引。 | Use when setting up Serena projects, memories, indexes. | f8-workstation | repository MIT |
| [native-crash-triage](native-crash-triage/SKILL.md) | 原生程式崩潰卻沒有 tombstone 時，從 log 反推原因。 | Use when a native crash has no tombstone. Triage from logs. | f8-workstation | MIT |
| [upstream-control-builds](upstream-control-builds/SKILL.md) | 經 fork CI 建出可驗證的對照（control）二進位：綁定確切來源、髒工作樹與跨主機資格檢查點。 | Use when building a verified control binary via fork CI. | f8-workstation | MIT |
| [desktop-state-forensics](desktop-state-forensics/SKILL.md) | 桌面狀態被還原、或 AI 編碼程式不吃記憶／規則時，查權威儲存、快取、專案綁定與實際生效的上下文。 | Use when desktop state reverts or an AI coding app ignores memory/rules. Audit authoritative stores, caches, project binding, and effective context before changing anything. | f8-workstation | MIT |
| [linux-desktop-setup](linux-desktop-setup/SKILL.md) | 設定 Linux 桌面工具與 GUI 自動化。 | Use when configuring Linux desktop tools or GUI automation. | f8-workstation | MIT |
| [blocked-page-recovery](blocked-page-recovery/SKILL.md) | 抓取失敗（403／429、付費牆、WAF、機器人牆）時的繞行與復原流程。 | Use when a fetch fails: 403/429, paywall, WAF, bot wall. | Hermes Agent | MIT |
| [codebase-inspection](codebase-inspection/SKILL.md) | 用 pygount 盤點程式碼：行數、語言、比例。 | Inspect codebases w/ pygount: LOC, languages, ratios. | Hermes Agent | MIT |
| [codex](codex/SKILL.md) | 把寫程式工作委派給 OpenAI Codex CLI。 | Delegate coding to OpenAI Codex CLI (features, PRs). | Hermes Agent | MIT |
| [codex-quota-hybrid2](codex-quota-hybrid2/SKILL.md) | 不佔用 Hybrid 2.0 租約的情況下查 Codex 額度。 | Use when checking Codex quota without occupying Hybrid 2.0. | Hermes Agent | MIT |
| [hermes-agent-skill-authoring](hermes-agent-skill-authoring/SKILL.md) | 撰寫 repo 內的 SKILL.md：frontmatter 與結構。 | Author in-repo SKILL.md files: frontmatter and structure. | Hermes Agent | MIT |
| [inspecting-hermes-desktop-dom](inspecting-hermes-desktop-dom/SKILL.md) | 用 CDP 讀 Hermes 桌面版即時 DOM／CSS。 | Read the live Hermes desktop DOM/CSS over CDP. | Hermes Agent | MIT |
| [pinned-fork-research](pinned-fork-research/SKILL.md) | 稽核 fork 差異：釘住版本並比對原始碼。 | Use when auditing fork overlap. Pin and compare source. | Hermes Agent | MIT |
| [plan](plan/SKILL.md) | 把計畫寫成 markdown 存進 .hermes/plans/，不執行。 | Write a markdown plan to .hermes/plans/; no execution. | Hermes Agent | MIT |
| [requesting-code-review](requesting-code-review/SKILL.md) | 提交前審查：安全掃描、品質關卡、自動修正。 | Pre-commit review: security scan, quality gates, auto-fix. | Hermes Agent | MIT |
| [test-driven-development](test-driven-development/SKILL.md) | 強制 RED-GREEN-REFACTOR，先寫測試再寫程式。 | TDD: enforce RED-GREEN-REFACTOR, tests before code. | Hermes Agent | MIT |

## Batch 2 — larger Hermes skills

Same origin, reduction and attribution rules as batch 1 (`hermes-skills-local`, MIT, see [LICENSE-Hermes](LICENSE-Hermes)). `xlsx` keeps its own `LICENSE` file. `systematic-debugging` is Hermes' adaptation of obra/superpowers (MIT, see [LICENSE-Superpowers](../skills/LICENSE-Superpowers)). Supporting scripts, references and templates are copied unchanged, with two exceptions. `grounded-citations` adapts Chinese sentence counting, quote length and coverage checks locally (retain on sync). `github` drops `scripts/git-credential-token.py`, which printed a stored GitHub token to stdout (CodeQL `py/clear-text-logging-sensitive-data`); its callers now capture the token with `git credential fill` instead.

| Skill | Specific use | Original description | Origin | License |
|---|---|---|---|---|
| [hermes-agent](hermes-agent/SKILL.md) | 使用、設定、換主題、擴充與編排 Hermes Agent（CLI 旗標、設定檔、外掛、技能、子代理）。 | Use, configure, theme, extend, and orchestrate Hermes Agent. | Hermes Agent + Teknium | MIT |
| [github](github/SKILL.md) | 用 gh CLI 處理 PR、issue、review、repo 與驗證，含 CI 疑難排解參考。 | GitHub via gh CLI: PRs, issues, reviews, repos, auth. | Ben Barclay, Hermes Agent | MIT |
| [google-workspace](google-workspace/SKILL.md) | 用 gws CLI 或 Python 腳本操作 Gmail、Calendar、Drive、Docs、Sheets。 | Gmail, Calendar, Drive, Docs, Sheets via gws CLI or Python. | Nous Research | MIT |
| [xlsx](xlsx/SKILL.md) | 建立、讀取、編輯 Excel .xlsx 活頁簿與 CSV。 | Create, read, edit Excel .xlsx workbooks and CSVs. | Nous Research | MIT |
| [grounded-citations](grounded-citations/SKILL.md) | 回答與文件都要附可驗證的引用來源，不憑記憶。 | Ground answers and documents in cited, verifiable sources. | Hermes Agent + Teknium | MIT |
| [systematic-debugging](systematic-debugging/SKILL.md) | 四階段根因除錯：先理解 bug、找到根因再修。 | 4-phase root cause debugging: understand bugs before fixing. | Hermes Agent (adapted from obra/superpowers) | MIT |
| [claude-code](claude-code/SKILL.md) | 把寫程式工作委派給 Claude Code CLI（功能、PR）。 | Delegate coding to Claude Code CLI (features, PRs). | Hermes Agent + Teknium | MIT |
| [computer-use](computer-use/SKILL.md) | 以背景優先方式操作桌面，有訊號才升級到前景操作。 | Drive the desktop background-first; escalate on signal. | Francesco Bonacci, Hermes Agent | MIT |


## Batch 3 — video-agent project skills

Origin: `video-agent` skills are maintained in `/root/projects/video-agent/.claude/skills/` (canonical; `.agents/skills` there links to it). The copies here differ only by `metadata.original-sha256`, which records the source `SKILL.md`; edit the source first, then copy it here again.

| Skill | Specific use | Original description | Origin | License |
|---|---|---|---|---|
| [video-agent-editing](video-agent-editing/SKILL.md) | 在 F8 Ultra 用 video-agent CLI 剪片：素材索引、timeline.json、720p 草稿、Termux MediaCodec 2K／4K 定稿、交片驗收與裝置紅線。 | Use when editing, cutting or exporting video on the POCO F8 Ultra (Termux + PRoot) with the video-agent CLI: probe footage, write timeline.json, render a 720p draft or a 2K/4K final through Termux-native MediaCodec, and hand the file to the user for review. Covers the run path, the device redlines and the known codec pitfalls. | video-agent | MIT |
| [drive-video-playback](drive-video-playback/SKILL.md) | Drive 影片播不了時的判斷、下載公開檔，以及把手機 HEVC／10-bit HLG HDR 片轉成到處能播的 H.264（CPU 色調映射＋MediaCodec；GPU libplacebo 會讓動作邊緣錯位，禁用）。 | Use when a Google Drive video will not play in a browser or embed (black screen, endless spinner, 0:00), when the user wants a Drive video downloaded to the F8 Ultra, or when a phone video (HEVC, 10-bit HLG HDR, iPhone MOV) must become a plain H.264 MP4 that any browser plays. Covers the diagnosis, the download path, HDR-to-SDR conversion and the fast Termux MediaCodec route. | video-agent | MIT |

## Reports, slides and speaking notes

Original workflows · repository MIT · 按任務讀取。只改講稿就從講稿開始。多種成品共用題目、原始數值、限制、版本與必交清單。依需求將報告證據轉成投影片，再按實際放映路徑配稿，最後統一檢查。僅核對時直接讀 submission-check，不啟動製作。

| 入口 | 使用時機 | 產出 |
|---|---|---|
| [project-report](project-report/SKILL.md) | 專題介紹、進度、實驗、案例研究、自讀筆記 | 可編輯報告與可追溯圖表 |
| [presentation-craft](presentation-craft/SKILL.md) | 新製或修改簡報、把報告改成投影片 | 代表頁試做、完整簡報、備忘稿 |
| [speaker-script](speaker-script/SKILL.md) | 試講、逐頁講稿、手機朗讀、中英問答 | 對頁講稿與時間分配 |
| [submission-check](submission-check/SKILL.md) | 交件前自檢、唯讀核對、多人多版本封裝 | 逐項證據、限制與指定交件檔 |

例：讀取 `library/presentation-craft/SKILL.md`，用附件做一份可編輯的課堂簡報，沿用原檔動畫，另附手機講稿。只載入本次需要的輔助技能。
