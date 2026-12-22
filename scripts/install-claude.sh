#!/usr/bin/env bash
# One-step install of this plugin into Claude Code, pinned to one commit.
#
#   scripts/install-claude.sh [--ref REF] [--switch] [--check]
#
#   --ref REF   commit, branch or tag to install (default: main). It is resolved to a full SHA and the plugin is
#               installed from waydefu/agent-skills at that SHA, so the installed bytes are that commit.
#   --switch    also retire what this plugin replaces: disable upstream ponytail@ponytail and move the
#               ~/.claude/skills/agent-router entry aside. Both are backed up first; the rollback is printed.
#   --check     only report: installed commit, the commit REF resolves to, and the skills that changed. Installs nothing.
#
# Steps: resolve REF -> fetch that commit into a staging checkout -> npm test, governance check, plugin validate
# (any failure stops before anything is installed) -> install -> report conflicts -> optional switch -> rollback.
# Network is used only here, when a person runs this script or presses the band's update button.
set -euo pipefail

REPO=${AGENT_SKILLS_REPO:-waydefu/agent-skills}
MARKET=waydefu-agent-skills
PLUGIN=agent-skills@$MARKET
CLAUDE_HOME=${CLAUDE_CONFIG_DIR:-$HOME/.claude}
STAGE_ROOT=${XDG_CACHE_HOME:-$HOME/.cache}/agent-skills-install
STATE=${XDG_STATE_HOME:-$HOME/.local/state}/agent-skills
ref=main switch=0 check=0
while [ $# -gt 0 ]; do
  case $1 in
    --ref) ref=${2:?--ref needs a value}; shift 2 ;;
    --switch) switch=1; shift ;;
    --check) check=1; shift ;;
    -h|--help) sed -n '2,16p' "$0"; exit 0 ;;
    *) echo "unknown option: $1" >&2; exit 2 ;;
  esac
done
say() { printf '%s\n' "$*"; }
die() { printf 'install-claude: %s\n' "$*" >&2; exit 1; }
command -v claude >/dev/null || die "claude CLI not found"
command -v git >/dev/null || die "git not found"
command -v node >/dev/null || die "node 18+ not found"
url=${AGENT_SKILLS_URL:-https://github.com/$REPO.git}

# Heavy steps go through the machine's queue where it has one (F8: f8-heavy).
heavy() { if command -v f8-heavy >/dev/null; then f8-heavy "$@"; else "$@"; fi; }

# 1. Resolve REF to a full SHA.
if [[ $ref =~ ^[0-9a-f]{40}$ ]]; then sha=$ref
else
  sha=$(git ls-remote "$url" "$ref" "refs/heads/$ref" "refs/tags/$ref" | awk 'NR==1{print $1}')
  [ -n "$sha" ] || die "cannot resolve $ref on $url"
fi

# The commit installed now: the plugin's version is its 12-character commit (the manifests carry no version).
installed_version() {
  claude plugin list --json 2>/dev/null | node -e '
  let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{const p=JSON.parse(s||"[]").find(x=>x.id===process.argv[1]);console.log(p?p.version:"")})' "$PLUGIN"
}
inst_ver=$(installed_version) || die "claude plugin list failed; nothing installed"
# The commit the marketplace is pinned to in settings.json: its repo when the entry has no ref, empty without an entry.
pinned=$(node -e '
  const f=process.argv[1];let s={};try{s=JSON.parse(require("fs").readFileSync(f,"utf8"))}catch{}
  const m=(s.extraKnownMarketplaces||{})[process.argv[2]];console.log(m?.source?.ref??m?.source?.repo??"")' "$CLAUDE_HOME/settings.json" "$MARKET")
# Nothing to install or repair: the commit is installed, and the pin names it or there is none.
up_to_date() { [ "$inst_ver" = "${sha:0:12}" ] && { [ -z "$pinned" ] || [ "$pinned" = "$sha" ]; }; }

if [ "$check" = 1 ]; then
  say "installed: ${inst_ver:-none}"
  say "available: $sha ($ref)"
  if up_to_date; then say "up to date"; exit 0; fi
  if [ "$inst_ver" = "${sha:0:12}" ]; then say "pin to repair: $pinned"; exit 0; fi
  # Skill folders that changed: history without file contents is enough for a list of paths.
  tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
  git -C "$tmp" init -q && git -C "$tmp" fetch -q --filter=blob:none "$url" "$sha"
  if [ -n "$inst_ver" ] && base=$(git -C "$tmp" rev-parse -q --verify "$inst_ver^{commit}"); then
    say "changed skills:"; git -C "$tmp" diff --name-only "$base" "$sha" -- skills library | cut -d/ -f1-2 | sort -u | sed 's/^/  /'
  else say "changed skills: (the installed commit is not in the history of this ref; full install)"; fi
  exit 0
fi

# 2. Staging checkout of exactly that commit; submodules are not fetched (they are upstream references only).
stage=$STAGE_ROOT/$sha
if [ ! -d "$stage/.git" ]; then
  rm -rf "$stage.part"; mkdir -p "$STAGE_ROOT"
  git -C "$STAGE_ROOT" init -q "$stage.part"
  git -C "$stage.part" fetch -q --depth=1 "$url" "$sha"
  git -C "$stage.part" checkout -q --detach FETCH_HEAD
  mv "$stage.part" "$stage"
fi
[ "$(git -C "$stage" rev-parse HEAD)" = "$sha" ] || die "staging checkout is not $sha"

# 3. Checks. Any failure stops here: nothing is installed.
say "checking ${sha:0:12} ..."
(cd "$stage" && heavy npm test >"$stage.test.log" 2>&1) || die "npm test failed (log: $stage.test.log); nothing installed"
(cd "$stage" && node scripts/check-governance.mjs >/dev/null) || die "governance check failed; nothing installed"
claude plugin validate "$stage" >/dev/null 2>&1 || die "claude plugin validate failed; nothing installed"

# 4. Install. An installed plugin is updated in place: move the marketplace pin (its settings entry, then add at
# the new ref, the supported path), then `plugin update`. Never uninstall first: when this runs from the task band,
# removing the plugin unloads the band and kills this script before the new version is in (seen on F8, 2026-12-08).
# Runs a step in the background and waits: a signal then ends this script at once, with the step's pid at hand, instead
# of leaving a step behind that finishes after the pin was put back.
child="" added="" wrong_pin=""
killable() { local rc=0; "$@" & child=$!; wait "$child" || rc=$?; child=""; return "$rc"; }
# Sets the source of the marketplace entry to this JSON. settings.json is read again each time, since `claude` or another
# session may have changed other keys in it meanwhile, and replaced as a whole: a killed write must not leave half a file.
set_source() {
  node -e '
    const fs=require("fs"),[f,name,source]=process.argv.slice(1),s=JSON.parse(fs.readFileSync(f,"utf8"));
    const m=(s.extraKnownMarketplaces??={})[name]??={};if(JSON.stringify(m.source)===source)process.exit(0);
    m.source=JSON.parse(source);const file=fs.realpathSync(f),part=file+".install-claude";
    fs.writeFileSync(part,JSON.stringify(s,null,2)+"\n",{mode:fs.statSync(file).mode});fs.renameSync(part,file)' \
    "$CLAUDE_HOME/settings.json" "$MARKET" "$1" 2>/dev/null
}
# EXIT trap of the update path: the pin must not name a commit that is not installed.
restore_pin() {
  set +e; trap - EXIT; trap : HUP INT TERM PIPE   # a second signal or a closed terminal must not stop this half-way
  if [ -n "$child" ]; then
    kill "$child" 2>/dev/null
    for _ in {1..20}; do kill -0 "$child" 2>/dev/null || break; sleep 0.25; done
    kill -KILL "$child" 2>/dev/null; wait "$child" 2>/dev/null
  fi
  # The update itself may have finished before this script was stopped: then the new pin is the right one. Only with the
  # marketplace at that commit too, though: Claude Code does not load a plugin whose marketplace differs from its pin.
  if [ -n "$added" ] && [ "$(installed_version)" = "${sha:0:12}" ]; then
    printf 'install-claude: %s is installed, but this run did not finish; run it again to record it\n' "${sha:0:12}" >&2
    return
  fi
  # Tried twice: a second Ctrl-C reaches the node process below, which has no trap.
  if ! { set_source "$old_source" || set_source "$old_source"; }; then
    printf 'install-claude: could not restore the version pin: in %s, %s should have %s\n' "$CLAUDE_HOME/settings.json" "$MARKET" "${old_ref:+ref }${old_ref:-no ref}" >&2
    return
  fi
  if [ -n "$wrong_pin" ]; then
    printf 'install-claude: the version pin is back at %s as before this run, but %s is installed; run this script again\n' "${old_ref:0:12}" "$inst_ver" >&2
  else printf 'install-claude: version pin restored%s\n' "${old_ref:+ to ${old_ref:0:12}}" >&2; fi
  claude plugin marketplace add "$REPO${old_ref:+#$old_ref}" >/dev/null ||
    printf 'install-claude: marketplace add at the old pin failed; the marketplace checkout may still be at %s and the plugin may not load until this script is run again\n' "${sha:0:12}" >&2
}
# An exit status of 0 from `claude` does not prove that the version changed.
verify_installed() {
  local now; now=$(installed_version) || now=""
  [ "$now" = "${sha:0:12}" ] || die "expected ${sha:0:12} but claude plugin list shows ${now:-none}; not recorded as installed"
}
# Installed but pinned elsewhere (an earlier run was stopped in between): the update path below moves the pin too.
if up_to_date; then
  say "already installed at ${sha:0:12}"
elif [ -n "$inst_ver" ]; then
  old_source=$(node -e '
    const s=JSON.parse(require("fs").readFileSync(process.argv[1],"utf8")).extraKnownMarketplaces?.[process.argv[2]]?.source;
    if(!s)process.exit(1);console.log(JSON.stringify(s))' "$CLAUDE_HOME/settings.json" "$MARKET") || die "cannot move the marketplace pin in settings.json"
  old_ref=$(node -e 'console.log(JSON.parse(process.argv[1]).ref??"")' "$old_source")
  # The pin may be wrong already (an earlier run was killed outright): then go back to the commit that is installed, whose
  # full SHA is in the record. Not when only the pin is repaired: the old pin has to come back, so the next run retries.
  if [ "$inst_ver" != "${sha:0:12}" ] && [[ $old_ref =~ ^[0-9a-f]{40}$ && $old_ref != "$inst_ver"* ]]; then
    recorded=$(cat "$STATE/installed-commit" 2>/dev/null) || recorded=""
    if [[ $recorded =~ ^[0-9a-f]{40}$ && $recorded == "$inst_ver"* ]]; then
      old_ref=$recorded
      old_source=$(node -e 'console.log(JSON.stringify({...JSON.parse(process.argv[1]),ref:process.argv[2]}))' "$old_source" "$old_ref")
    else wrong_pin=1; fi
  fi
  new_source=$(node -e 'console.log(JSON.stringify({...JSON.parse(process.argv[1]),ref:process.argv[2]}))' "$old_source" "$sha")
  trap restore_pin EXIT
  set_source "$new_source" || die "cannot move the marketplace pin in settings.json"
  killable claude plugin marketplace add "$REPO#$sha" >/dev/null || die "marketplace add at ${sha:0:12} failed; the installed version is unchanged"
  added=1
  killable claude plugin update "$PLUGIN" || die "plugin update failed; the installed version is unchanged"
  verify_installed
  trap - EXIT
else
  # Not installed: a leftover marketplace pinned elsewhere would refuse the new ref.
  [ -n "$pinned" ] && { claude plugin marketplace remove "$MARKET" >/dev/null || true; }
  claude plugin install agent-skills --marketplace "$REPO#$sha" --scope user || die "claude plugin install failed"
  verify_installed
fi
mkdir -p "$STATE" && printf '%s\n' "$sha" >"$STATE/installed-commit"
# The task band's update button runs this copy, since it cannot know where a checkout is.
# A commit older than this script has none of its own: keep the one that is running.
# Copy beside it and rename over it: when the band runs this very copy, bash is still reading it, and writing into
# the same file made the rest of this run read the new script from the old offset ("hat: command not found").
next_script="$STATE/install-claude.sh.next.$$"
if { cp "$stage/scripts/install-claude.sh" "$next_script" 2>/dev/null || cp "$0" "$next_script"; } && mv -f "$next_script" "$STATE/install-claude.sh"; then :
else rm -f "$next_script"; say "warning: could not refresh $STATE/install-claude.sh; the update button keeps the previous copy"; fi

# 5. What this plugin replaces, if still present.
upstream_on=$(claude plugin list --json | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>console.log(JSON.parse(s).some(p=>p.id==="ponytail@ponytail"&&p.enabled)?1:0))')
router="$CLAUDE_HOME/skills/agent-router"
[ "$upstream_on" = 1 ] && say "conflict: upstream ponytail@ponytail is enabled; this plugin's task band stands down until it is disabled"
[ -e "$router" ] && say "conflict: $router also loads the router; with the plugin it would load twice"

# 6. Retire what it replaces, only on --switch, after a backup.
backup=""
if [ "$switch" = 1 ] && { [ "$upstream_on" = 1 ] || [ -e "$router" ]; }; then
  backup=$STATE/backup-$(date +%Y%m%d-%H%M%S)
  mkdir -p "$backup"
  cp -p "$CLAUDE_HOME/settings.json" "$backup/settings.json"
  if [ "$upstream_on" = 1 ]; then claude plugin disable ponytail@ponytail >/dev/null && say "disabled ponytail@ponytail"; fi
  if [ -e "$router" ]; then mv "$router" "$backup/agent-router" && say "moved $router to $backup/agent-router"; fi
fi

# 7. Rollback.
say ""
say "installed $PLUGIN at ${sha:0:12}; start a new session to load it."
say "rollback:"
say "  claude plugin uninstall $PLUGIN && claude plugin marketplace remove $MARKET"
if [ -n "$backup" ]; then
  [ "$upstream_on" = 1 ] && say "  claude plugin enable ponytail@ponytail"
  [ -e "$backup/agent-router" ] && say "  mv '$backup/agent-router' '$router'"
  say "  (settings before the switch: $backup/settings.json)"
fi
