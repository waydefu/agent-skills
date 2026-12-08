#!/usr/bin/env bash
# Removes this plugin from Claude Code and undoes the latest --switch of install-claude.sh:
# re-enables upstream ponytail@ponytail if the switch disabled it, and puts the agent-router entry back.
set -euo pipefail
MARKET=waydefu-agent-skills
CLAUDE_HOME=${CLAUDE_CONFIG_DIR:-$HOME/.claude}
STATE=${XDG_STATE_HOME:-$HOME/.local/state}/agent-skills
claude plugin uninstall "agent-skills@$MARKET" || true
claude plugin marketplace remove "$MARKET" || true
rm -f "$STATE/installed-commit"
backup=$(ls -d "$STATE"/backup-* 2>/dev/null | sort | tail -1 || true)
[ -n "$backup" ] || { echo "removed; no switch backup to restore"; exit 0; }
if node -e 'const s=JSON.parse(require("fs").readFileSync(process.argv[1],"utf8"));process.exit(s.enabledPlugins?.["ponytail@ponytail"]?0:1)' "$backup/settings.json"; then
  claude plugin enable ponytail@ponytail && echo "re-enabled ponytail@ponytail"
fi
if [ -e "$backup/agent-router" ] && [ ! -e "$CLAUDE_HOME/skills/agent-router" ]; then
  mkdir -p "$CLAUDE_HOME/skills" && mv "$backup/agent-router" "$CLAUDE_HOME/skills/agent-router" && echo "restored $CLAUDE_HOME/skills/agent-router"
fi
mv "$backup" "$backup.restored"
echo "removed; restored from $backup"
