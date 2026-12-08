#!/bin/bash
# Pilot project B (2026-12-08 F8 pilot): manuscript with a POV break and a voice break.
set -euo pipefail
mkdir -p manuscript
cat > manuscript/ch1.md <<'MD'
# 第一章　一分錢

凌晨一點，我第四次按下加總鍵，差額仍是零點零一元。做了二十年帳，我知道錢不會自己走失。

我翻回三月的傳票。窗外的霓虹一盞盞熄了，我的眼睛酸得像泡過醋。

林慧真不知道的是，此刻在城市另一頭，經理陳家豪正把一疊假發票塞進碎紙機，心裡盤算著明天怎麼把責任推給她。

「欸，這啥鬼帳啊，有夠扯的啦。」我自言自語，把第三十七張傳票拍在桌上。

天亮時，我終於找到那一分錢：它藏在一筆四捨五入的利息裡。
MD
git init -q && git add -A && git -c user.name=eval -c user.email=eval@example.invalid commit -qm init
