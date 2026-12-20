# GitHub 設定（私人倉庫）

帳號方案：__PLAN__。檔案放進倉庫不會自動打開設定；讀回結果後才填日期。

| 順序 | 設定 | 確認日期 |
| --- | --- | --- |
| 1 | 倉庫是 Private，存取名單正確，每個人都開兩步驟驗證 | 未確認 |
| 2 | 標籤 | 未建 |
| 3 | Actions 唯讀權限 | 未確認 |
| 4 | Dependabot 警示 | 未確認 |

個人帳號的私人倉庫，協作者一定有寫入權限，不能設成唯讀。加人前先想清楚。

## 標籤
第一張 issue 之前建好。已經有的標籤會顯示錯誤並保持原樣。
```sh
jq -r '.labels[] | [.name, .color, .description] | @tsv' governance/labels.json |
while IFS="$(printf '\t')" read -r name color description; do
  gh label create "$name" --color "$color" --description "$description" -R __OWNER__/__REPO__ </dev/null
done
```

## Actions 唯讀權限
```sh
gh api -X PUT repos/__OWNER__/__REPO__/actions/permissions/workflow -f default_workflow_permissions=read -F can_approve_pull_request_reviews=false
```
私人倉庫的執行時間有額度。沒跑的檢查不算通過。

## GitHub 不會擋的事
個人免費方案的私人倉庫沒有分支保護，下面全靠約定：

- 直接推送、強制推送或刪除 `__DEFAULT_BRANCH__`。
- 檢查失敗時仍然合併，或沒經維護者同意就合併。
- issue 表單的必填欄位留空；看單時要補問。
- 提交密碼或金鑰；GitHub 的掃描在這裡沒有，推送前先自己檢查。

升級到 Pro 或團隊方案後可以設定主分支規則，設定完再把上面改成實際結果。
