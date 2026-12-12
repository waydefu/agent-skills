# 任務列的技能選單與一鍵安裝：規劃（2026-12-08）

狀態：S1–S5 已實作（2026-12-08，`feat/skill-band`）；實作與規劃的差異：目錄產物是 `hooks/band/catalog.ts`（不是 JSON，band 模組可直接 import），欄位放在 `SKILL.md` 的 `metadata` 底下（規格只允許這六個頂層鍵）。S6 已於 2026-12-08 在 F8 完成：裝在 `45e06f1`，上游 Ponytail 停用，`~/.claude/skills/agent-router` 移到 `~/.local/state/agent-skills/backup-20261208-213354/`，`f8-rules` 改為 plugin 啟用時不管該入口（waydefu/GPU#138）；新會話驗證載入 27 個技能。互動會話的任務列外觀由使用者開新會話確認。2026-12-09 使用者改定版面：左邊只放用看的、右邊放要點的；拿掉未展開列的常用技能與星號，層級改成點等級鈕在列上方開選單，「⋯」開工具（技能目錄、複製、看板、更新），下文 3.2 的常用清單與 3.3 的星號已不適用。原規劃：使用者 2026-12-08 提出需求；本檔記錄查證過的現況、設計、分階段與驗收。標「待查證」的項目動手前要先查官方文件或實測，不能照本檔的推測直接做。

## 一、需求（使用者原意）

1. 技能要汰舊換新：整套改用本倉庫的 plugin，退掉上游 Ponytail plugin 與舊的 `agent-router` 入口。
2. 任務列已經能切 Ponytail 等級，也有審查、稽核。要把**本倉庫有的技能都加進任務列，以繁體中文顯示**。
3. 任務列很小，所以**未展開時只顯示常用技能**；展開後才是完整清單，可依種類選。
4. 常用清單可以自己加減。
5. **一鍵安裝**：一個動作把技能倉庫下載並裝好。

## 二、現況（2026-12-08 查證）

| 項目 | 現況 | 出處 |
|---|---|---|
| 任務列 | 輸入框上方一列。未展開：等級鈕、花費、時間、重用、測試狀態，以及「審查」「稽核」「看板」「詳情」四個按鈕。展開：五個等級按鈕（auto／off／lite／full／ultra）、「複製」「審查」「稽核」「看板」「精簡」與指標 | `hooks/band/register.tsx`（519 行） |
| 介面語言 | 任務列、回覆、看板都是繁體中文；指令名與等級名維持英文 | [`plugins.md`](plugins.md) Task band |
| 按鈕怎麼執行技能 | 呼叫和使用者打字相同的指令（`$.command.run`），所以技能本身是唯一的邏輯 | `register.tsx` 的 `run` |
| 指令 | `/task-mode <等級>`、`/task-band [on\|off\|size]` | 同上 |
| 已註冊的技能 | `skills/` 下 27 個，路由資料在 `router/registry.json`（以技能 id 為鍵） | 目錄與檔案 |
| 資料庫技能 | `library/` 下 33 個，依設計**不安裝、不列出、不路由**，只在需要時依路徑讀 | [`../library/INDEX.md`](../library/INDEX.md) |
| Claude Code 安裝 | 有 marketplace 與 plugin 的 manifest（`.claude-plugin/`）；實機安裝的資格驗證尚未完成 | [`plugins.md`](plugins.md)、[`references/claude-install-qualification.md`](references/claude-install-qualification.md) |
| 與上游 Ponytail 並存 | 上游啟用時，本任務列不畫、不寫帳本，`/task-mode` 不生效並會說明 | [`plugins.md`](plugins.md) |
| 子代理注入範圍 | 可用 `AGENT_SKILLS_SUBAGENT_MATCHER`（正規表示式）限定代理類型 | [`plugins.md`](plugins.md) Scoping worker injection |
| F8 上實際在用的 | 固定版本的唯讀副本（`.pinned-commit` 為 `30b9b80`）、上游 `ponytail@ponytail` 5.3.2、`~/.claude/skills/agent-router` 入口。也就是還沒換 | F8 本機 |

## 三、設計

### 3.1 技能目錄（資料）

任務列需要一份「有哪些技能、中文叫什麼、屬於哪一類、怎麼執行」的資料。不手寫在程式裡，否則新增技能時會漏。

- 新增 `hooks/band/catalog.json`，每個技能一筆：`id`、`zh`（中文名稱，8 個字以內）、`zhHint`（一句中文說明）、`category`、`invoke`（`command` 或 `none`）。
- `zh`、`zhHint`、`category` 寫在各技能 `SKILL.md` 的 frontmatter（新欄位），由一支腳本（`scripts/build-catalog.mjs`）產生 `catalog.json`。正本是 `SKILL.md`，`catalog.json` 是產物並進版控。
- 測試（要有應紅案例）：`skills/` 下每個技能目錄都要出現在 `catalog.json`；少一個、多一個、或 `catalog.json` 與重新產生的結果不同，測試就失敗。
- `SKILL.md` 的本文維持英文。那是給模型讀的，改語言會改變路由與行為，不在這次範圍。

種類（初稿，共 8 類；歸屬以各技能的說明為準，實作時逐一確認）：

| 種類 | 技能 |
|---|---|
| 規劃 | `design-and-plan`、`execute-plan`、`agent-router` |
| 除錯 | `evidence-first-debugging`、`diagnose-session`、`variant-analysis` |
| 審查與驗證 | `review-work`、`verification-integrity`、`evidence-first-gate-test-design`、`exhaustive-audit`、`evaluate-skill` |
| Ponytail | `ponytail`、`ponytail-review`、`ponytail-audit`、`ponytail-debt`、`ponytail-gain`、`ponytail-help`、`ponytail-band` |
| Git 與 CI | `safe-git-ci-discipline`、`safe-migration` |
| 倉庫治理 | `repository-governance-bootstrap`、`repository-agent-collaboration`、`markdown-governance` |
| 搜尋與偵查 | `no-guess-search`、`repository-scout` |
| 專門領域 | `web-design-engineering`、`fiction-prose-craft` |

### 3.2 未展開：只顯示常用

- 現有那一列不變，把寫死的「審查」「稽核」換成「常用技能」按鈕。
- 常用清單存在 plugin 的本機儲存（`$.store`，鍵 `favorites`，值為技能 id 的陣列）。預設值是現在的兩個：`ponytail-review`、`ponytail-audit`，所以升級後畫面不變。
- 寬度不夠時（`bodyColumns` 小），從後面開始省略，最後放一個「+N」表示還有幾個；點它等於展開。「看板」「詳情」固定保留。
- 測試：常用 0 個、2 個、8 個，在寬 60 與 120 欄下各自畫出的按鈕數；常用清單裡有已不存在的技能 id 時要略過而不是出錯。

### 3.3 展開：依種類瀏覽

- 展開後在等級按鈕下方加一區「技能」：
  - 第一列是種類按鈕（8 個），目前選的那個以主要樣式顯示；選擇存在 `$.store`（鍵 `category`）。
  - 第二列起是該種類的技能，每個技能一個按鈕（中文名稱）。
  - 每個技能旁有「☆／★」切換是否為常用。
- 桌面版是比例字型，沿用現有做法：會斷行的地方用 SVG 或固定寬度的 `Box`，不靠空白對齊。
- `invoke` 為 `none` 的技能（只供路由使用、不適合直接執行的）顯示為不可按，並在說明寫「由路由器選用」。
- 測試：切換種類後列出的技能與 `catalog.json` 一致；加入與移除常用後，未展開列跟著變。

### 3.4 點下技能時做什麼

- 與現有「審查」「稽核」相同：執行該技能的指令，不另寫邏輯。
- 需要參數的技能（例如要指定範圍）：**待查證** plugin 介面有沒有「把文字放進輸入框而不送出」的能力。有的話改成填入指令讓使用者補參數；沒有的話就直接執行，由技能自己問。

### 3.5 一鍵安裝

目標是一條指令完成下載、檢查、安裝，並且能回退。

- 新增 `scripts/install-claude.sh`，步驟：
  1. 下載：把倉庫 clone 到固定位置（F8 上沿用 `/root/.local/share/agent-skills`），checkout 指定的 commit（預設為 `main` 當下的完整 SHA，並寫進 `.pinned-commit`）。
  2. 檢查：`npm test`、`npm run check:governance`、`claude plugin validate <路徑>`。任何一步失敗就停，什麼都不裝。
  3. 安裝：以本機 marketplace 加入並安裝 plugin。**待查證**確切指令（`claude plugin marketplace add`、`claude plugin install` 的參數與是否需要互動確認），以官方文件與 `claude plugin --help` 為準。
  4. 偵測衝突：上游 `ponytail@ponytail` 是否啟用、`~/.claude/skills/agent-router` 是否存在。預設只回報，不動。
  5. 帶 `--switch` 才做汰舊換新：停用上游 Ponytail、移除舊入口；改動前把要改的檔案備份到帶日期的目錄。
  6. 印出回退指令。
- `scripts/uninstall-claude.sh`：移除 plugin，並在有備份時還原。
- 任務列加一個「更新技能」按鈕（放在展開區）：執行同一支腳本的更新路徑，先顯示「目前 commit → 新 commit、變更的技能」，使用者再按一次才套用。**待查證** plugin 能不能執行這種會改動自身安裝的指令，以及更新後是否需要重開會話。
- 不做的事：不自動更新、不在背景下載、不改全域設定以外的東西。這與 [`plugins.md`](plugins.md) 開頭的承諾一致（hook 不用網路）；下載只發生在使用者按下按鈕或執行腳本時。這一點要在 `plugins.md` 寫明，因為它改變了「不用網路」的範圍。

### 3.6 汰舊換新的順序（F8）

1. 完成 Claude Code 的資格驗證（[`references/claude-install-qualification.md`](references/claude-install-qualification.md)）：啟動、resume、壓縮之後上下文裡只有一份 controller；子代理只收到簡短的 worker 說明。
2. 設定 `AGENT_SKILLS_SUBAGENT_MATCHER`，讓注入範圍與現在上游的 `PONYTAIL_SUBAGENT_MATCHER` 相同（只注入寫程式的子代理）。
3. 執行 `install-claude.sh --switch`。
4. 更新 F8 的全域規則「技能來源」段與 `f8-rules sync` 的檢查項，改成指向 plugin。
5. 開新會話驗證：任務列出現、等級可切、常用技能可按、上游 Ponytail 已停用。
6. 觀察幾天，沒問題再刪備份。

## 四、分階段與驗收

| 階段 | 內容 | 驗收 |
|---|---|---|
| S1 | 技能目錄：frontmatter 新欄位、產生腳本、`catalog.json`、測試 | `npm test` 通過；刪掉一個技能的 `zh` 欄位時測試變紅 |
| S2 | 未展開列改成常用技能 | `claude plugin test .` 通過；預設畫面與現在逐字相同；常用 0／2／8 個的案例 |
| S3 | 展開區的種類與技能、加入常用 | `claude plugin test .` 通過；在桌面版與終端機各截一張圖，由人看過 |
| S4 | 一鍵安裝與移除腳本 | 在用完即丟的設定目錄裡安裝、移除各一次；檢查步驟故意失敗時不安裝（應紅案例） |
| S5 | 任務列的「更新技能」按鈕 | 先顯示差異、第二次按才套用；取消時什麼都不變 |
| S6 | F8 汰舊換新 | 第 3.6 節第 5 步全部成立；回退指令實際跑過一次 |

S1 到 S3 只動本倉庫，可以直接做。S4、S5 會碰使用者的 Claude 設定，在用完即丟的設定目錄驗過才到實機。S6 是實機切換，要使用者同意才做。

## 五、風險

- **任務列太擠**：常用太多時未展開列會把指標擠掉。用「+N」收合，並把常用上限訂為 6 個（可調）。
- **翻譯走樣**：中文名稱太短容易和別的技能混淆。每個名稱都附一句 `zhHint`，並由使用者過目一次。
- **更新自己**：plugin 在執行中更新自己的檔案，行為依主程式而定（待查證）。若不可靠，「更新技能」按鈕只做到下載與檢查，並提示重開會話。
- **「不用網路」的承諾**：下載功能要在文件寫清楚它只在使用者操作時發生。

## 六、要使用者決定的

1. 預設的常用技能：維持「審查」「稽核」兩個，還是你要指定一組？
2. 種類的分法與名稱（第 3.1 節的表）要不要調整？
3. `library/` 的 33 個資料庫技能要不要也列進選單？它們依設計不安裝、不路由；列進來的話點下去只能是「請模型依路徑讀這份技能」，並且會讓選單長一倍。本規劃預設不列。

## 七、還沒查證的

- `claude plugin` 安裝本機 marketplace 的確切指令與互動行為。
- plugin 介面能不能把文字填進輸入框而不送出。
- plugin 能不能安全地更新自己，以及更新後是否要重開會話。
- 27 個技能各自能不能直接當指令執行（`invoke` 欄位要逐一確認）。
