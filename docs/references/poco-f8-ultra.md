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

## #11 現況（2026-12-03）

[Claude 試點 #16](https://github.com/waydefu/agent-skills/pull/16)只驗到 headless 下兩個專案的部分技能內容一致；自動選技仍 HOLD。不代表桌面版或第二宿主通過。下次逐題記錄宿主／ABI、專案、固定版本、預期與實際技能、手動或自動入口、內容摘要雜湊及結果。先測日常中英文問法與不該啟動技能的反例，再測第二宿主、版本切換和回退；不提交原始會話。
