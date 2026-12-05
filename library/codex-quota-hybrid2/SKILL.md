---
name: codex-quota-hybrid2
description: Use when checking Codex quota without occupying Hybrid 2.0.
license: MIT
metadata:
  origin: "hermes-skills-local"
  author: "Hermes Agent"
  version: "1.0.0"
  original-sha256: "96426228dbdf"
---

# Codex 額度與 Hybrid 2.0

## When to Use

在共用 Hybrid 2.0 租約的裝置上，評估 Codex 額度查詢是否會啟動工具伺服器時使用。

- 優先用官方 Codex app-server `account/rateLimits/read`，先傳 `initialize` 與 `initialized`；只輸出額度必要欄位，不讀或記錄憑證及私人工作階段。
- 查詢行程以 `-c mcp_servers.hybrid2.enabled=false` 啟動，避免啟用同名通道。只觀察到短時間不啟動子行程，不保證任意版本或其他別名的設定都不會占用租約。
- `-c mcp_servers={}` 不會清空原本的伺服器；且當 `hybrid2` 沒有設定時，單獨覆寫 `enabled=false` 可能因缺少 command 而啟動失敗。可在啟動失敗時用完整停用項目 `mcp_servers.hybrid2={command="__disabled__",enabled=false}` 重試；兩條路都要保持停用，且實測每個實際版本。
- 比較常駐與短暫行程時，實測牆上時間、CPU 與記憶體並報告樣本數；不要以單次量測推論電池耗電。完整診斷見 `systematic-debugging` 的 quota and status diagnostics 參考文件。
