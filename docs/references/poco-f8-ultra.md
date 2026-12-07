# POCO F8 Ultra：共用技能與驗收

只在任務實際於 F8 執行、或會影響 F8 時讀本頁。GPU 管設備與日用紅線；Agent Skills 管工程方法。不要另做一套全域規則同步，也不要覆蓋宿主、使用者或當前專案的規則。

| 執行地 | 要分清楚的事 |
| --- | --- |
| Termux Native | Android／Bionic。記憶體不足時 Android 可能終止整個 Termux；資源未知時先單 controller、零子代理。依 GPU 既有規則，啟動子代理前 `MemAvailable ≥ 1500 MB`；重工作業經 `f8-heavy`。記憶體門檻只是必要條件之一，不代表取得派工授權。 |
| Ubuntu PRoot | glibc 使用者空間，共用 Android 核心。假 root 不會取得 Android 系統權限或隔離。路徑、連結及量測須綁定實際執行層。 |
| 從手機發起 Cloud | 檔案、權限和指令在 Cloud。Cloud 通過不等於 F8 通過。 |

F8 的日用狀態與操作權威在 GPU：[三條紅線](https://github.com/waydefu/GPU/blob/9376bc3da56e583efc2a06cb7dda2045c8a1b111/HANDOFF.md#L87-L91)、[Android／Termux 限制](https://github.com/waydefu/GPU/blob/9376bc3da56e583efc2a06cb7dda2045c8a1b111/docs/F8-MACHINE-LIMITS.md#L7-L21)、[PRoot 限制](https://github.com/waydefu/GPU/blob/9376bc3da56e583efc2a06cb7dda2045c8a1b111/docs/F8-MACHINE-LIMITS.md#L34-L51)。不碰 Stable `:1`；若另行獲准操作 ADB，只使用獨立 server 通道 `-P 5038`，不終止或重用既有 `5037`；凍結證據不重跑或改寫。兩個數值是 ADB server 通訊埠，不是手機偵錯端點。日常讀技能不需要 ADB、部署、重啟桌面或改 hooks。

## 一份技能來源，兩個專案驗收

1. 鎖住共用來源的 repo、完整 commit SHA 和代表性技能的相對路徑。Termux、PRoot 看見的路徑可以不同。讀 Markdown 就能開始，不要求 MCP 或背景服務。
2. 優先確認 cwd、實際執行地、使用者目標與當前專案規則，再依[路由](../dynamic-routing.md)按需讀當前技能。同名來源要明示選了哪一份；讀不到就回報，不能默默改用另一份。
3. 先在一個常用宿主，從規則不同的專案 A/B 讀回同一代表性技能。各自記錄宿主版本、repo、SHA、技能路徑、實際讀到的檔案 SHA-256，與該提交中的檔案核對。HEAD 相同不代表工作樹沒改。兩邊須讀同 SHA、同內容，而且能各自指出真正採用的專案規則。
4. 更新時記下舊 SHA，在隔離候選檢出驗新版本。經授權才切換共用入口，從第二個專案讀回新 SHA 與檔案。驗收失敗就依授權把入口指回舊版本並讀回核對，不改專案規則或 F8 現役設定。

第二個實際使用的 F8 宿主重做 A/B，才稱跨宿主驗收。手動讀取、自動發現、hooks、worker、重入／compaction、停用與回退分別記 `PASS`、`FAIL`、`NOT_RUN` 或 `N/A`。[宿主候選矩陣](../plugins.md)不是實機通過清單；GPU guard 的歷史測試、技能自動發現、MCP 實際連線也不是同一項。

工具按需使用。原生讀檔足夠就不加 MCP；RTK 不列為預設。若要引入新工具，以同一任務和同等品質比較總耗時、重試和漏失證據；有實測資料再記用量。見[工具指南](../tooling-setup.md)。

## GPU 參考資料的讀取範圍

GPU 是 F8 實機環境的外部參考，不是第二個審查對象。固定版本 `9376bc3da56e583efc2a06cb7dda2045c8a1b111`（2026-12-03 讀回），只直接讀下列四個檔案的指定行，不跟隨其中連結。原出處為已關閉的 [#7](https://github.com/waydefu/agent-skills/issues/7)。

| 檔案 | 範圍 |
| --- | --- |
| [AGENTS.md](https://github.com/waydefu/GPU/blob/9376bc3da56e583efc2a06cb7dda2045c8a1b111/AGENTS.md#L5-L40) | L5–40：入口規則、紅線、授權 |
| [HANDOFF.md](https://github.com/waydefu/GPU/blob/9376bc3da56e583efc2a06cb7dda2045c8a1b111/HANDOFF.md#L87-L91) | L87–91：三條紅線；L5–32 只看相關的現役狀態 |
| [F8-MACHINE-LIMITS.md](https://github.com/waydefu/GPU/blob/9376bc3da56e583efc2a06cb7dda2045c8a1b111/docs/F8-MACHINE-LIMITS.md#L7-L70) | L7–70：機器限制 |
| [01-FACT-SHEET.md](https://github.com/waydefu/GPU/blob/9376bc3da56e583efc2a06cb7dda2045c8a1b111/docs/f8-x-runtime-research-20261201/01-FACT-SHEET.md#L5-L40) | L5–14、L34–40：硬體、ABI、資源；有日期的觀察，不是即時量測 |

不 clone GPU、不遞迴走訪、不全庫搜尋，不讀 log、benchmark 輸出、`evidence/`、封存、原始碼、二進位檔或其他檔案。範圍內查不到就記 UNKNOWN 並寫明缺什麼；擴大範圍要使用者同意。

## 驗收矩陣（[#40](https://github.com/waydefu/agent-skills/issues/40)）

手動調用、宿主唯讀限制和自動發現分開記錄。F8 實測未標明 Native／PRoot ABI，不以 Cloud 或推測補上。

| 宿主 | 案例與結果 |
| --- | --- |
| F8 隔離：Claude Code 2.1.330／Haiku 5.5 | [PR #25](https://github.com/waydefu/agent-skills/pull/25) 的 `7ea40d8`，E1（F8 規則）手動唯讀試點 PASS：有差異和 CI 的案例、缺可核對 CI 的案例各兩次。4/4 展開固定技能本文；工具只有 Read、Skill、WebFetch，無 MCP。WebFetch 只能部分核對 CI，須區分無法核對和確認不存在。`ec30016` 只加研究文件，未另行實測。 |
| 同宿主、同一固定版本：E1 + E2（clinic 規則） | 雙專案完整矩陣未完成。按 [PR #25 驗收步驟](https://github.com/waydefu/agent-skills/blob/ec300160379140b1a3cafb2b72b9a1adfcb1572e/docs/references/claude-direct-review.md#acceptance-not-a-host-support-claim) 各跑三個新會話，核對有效工具、技能版本、專案規則及缺證據反例。早期 E2 展開過舊版，不能視為新版隔離驗收。 |
| 第二個實際使用的 F8 宿主（OpenCode 為候選） | NOT_RUN。先核對宿主版本及 ABI，在兩個隔離專案從同一固定版本手動讀回，再分欄驗唯讀、反例、自動發現、hook／worker／重入和移除。不改現役設定。 |
| Cloud | [試點 #16](https://github.com/waydefu/agent-skills/pull/16) 的 headless 證據不替代 F8。 |

同源更新／回退尚未驗收，自然語句自動選技仍 HOLD。結果回報至 [#40](https://github.com/waydefu/agent-skills/issues/40)（取代已關閉的 #11）；不提交登入資訊或原始會話。
