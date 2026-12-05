---
name: codex
description: "Delegate coding to OpenAI Codex CLI (features, PRs)."
license: MIT
metadata:
  origin: "hermes-skills-local"
  author: "Hermes Agent"
  version: "1.0.1"
  platforms: "linux, macos, windows"
  original-sha256: "ff7bcc52409d"
---

# Codex CLI

Delegate coding tasks to [Codex](https://github.com/openai/codex) via the Hermes terminal. Codex is OpenAI's autonomous coding agent CLI.

## When to use

- Building features
- Refactoring
- PR reviews
- Batch issue fixing

Use the Codex CLI for delegation. For ChatGPT Desktop verification, use a fresh local Codex conversation in the desktop app; a bundled CLI or standalone app-server run is a separate result.

## Prerequisites

- Codex installed: `npm install -g @openai/codex`
- OpenAI auth configured: either `OPENAI_API_KEY` or Codex OAuth credentials
  from the Codex CLI login flow
- Use a Git repository for normal coding work. For a read-only probe outside a repo, `codex exec --skip-git-repo-check` skips the repo-presence check, not sandboxing or trust policy.
- Use a PTY for interactive `codex`, not for JSONL one-shots. Attach stdin to `/dev/null` for `codex exec --json` with an explicit prompt.

For Hermes itself, `model.provider: openai-codex` uses Hermes-managed Codex
OAuth from `~/.hermes/auth.json` after `hermes auth add openai-codex`. For the
standalone Codex CLI, a valid CLI OAuth session may live under
`~/.codex/auth.json`; do not treat a missing `OPENAI_API_KEY` alone as proof
that Codex auth is missing.

## One-Shot Tasks

```
terminal(command="timeout 85s codex exec --json --ephemeral -s read-only 'Report a bounded read-only result' < /dev/null", workdir="~/project")
```

For scratch work with Git semantics:
```
terminal(command="cd $(mktemp -d) && git init && codex exec 'Build a snake game in Python'", pty=true)
```

## Background Mode (Long Tasks)

```
# Start in background with PTY
terminal(command="codex exec --sandbox workspace-write 'Refactor the auth module'", workdir="~/project", background=true, pty=true)
# Returns session_id

# Monitor progress
process(action="poll", session_id="<id>")
process(action="log", session_id="<id>")

# Only relay a real user decision; never send automatic approvals.

# Kill if needed
process(action="kill", session_id="<id>")
```

## Key Flags

| Flag | Effect |
|------|--------|
| `exec "prompt"` | One-shot execution, exits when done |
| `--sandbox workspace-write` (`-s`) | Sandboxed but auto-approves file changes in the workspace (the recommended auto-build mode) |
| `--sandbox read-only` (`-s`) | Use for non-mutating CLI probes; do not weaken it to make a diagnostic pass |

> **Deprecated:** `--full-auto` still works but the live CLI warns to use `--sandbox workspace-write` instead.

## Hermes Gateway Caveat

When invoking the Codex CLI from a Hermes gateway/service context (for example,
Telegram-driven agent sessions), Codex `workspace-write` sandboxing may fail even
when the same command works in the user's interactive shell. A typical symptom is
bubblewrap/user-namespace errors such as `setting up uid map: Permission denied`
or `loopback: Failed RTM_NEWADDR: Operation not permitted`.

Keep sandbox and approval policy unchanged. In F8 PRoot, the installed desktop CLI also reproduces `bwrap: Creating new namespace failed` with `-s read-only` while a permitted Hybrid2 MCP call can succeed in the same turn. Report shell startup, MCP result, and missing data separately; a shell that did not start cannot prove absence. Do not route around an explicit security refusal. For a desktop task, verify in an actual desktop session.

## Verify tool selection in ChatGPT Desktop

1. Confirm the target is a new **local Codex** conversation, not an ordinary ChatGPT chat. Check both the effective global instruction file and that the intended server is registered; registration exposes tools but does not set selection priority. Keep the current permissions and use a public, read-only fixture with an independently known answer.
2. Ask a neutral question that does not name the tool, such as counting regular files in a bounded directory. Verify in the same desktop conversation that the prompt was sent before looking for a result. If the window vanishes or the action is unconfirmed, check the app state before retrying; do not restart it or resend blindly.
3. Record **selected tool**, **successful call**, **correct answer**, and, for native routing, **matching service audit success** separately. A server connection, tool list, or CLI exit code of zero does not prove the task succeeded. For CLI-only diagnostics, use `codex exec -s read-only --ephemeral --json` and inspect completed tool events and the final answer; correlate any audit events from the same test window. Do not attribute a tool failure to an unrelated fallback or a rate-limit marker without matching evidence.

## PR Reviews

Clone to a temp directory for safe review:

```
terminal(command="REVIEW=$(mktemp -d) && git clone https://github.com/user/repo.git $REVIEW && cd $REVIEW && gh pr checkout 42 && codex review --base origin/main", pty=true)
```

## Parallel Issue Fixing with Worktrees

```
# Create worktrees
terminal(command="git worktree add -b fix/issue-78 /tmp/issue-78 main", workdir="~/project")
terminal(command="git worktree add -b fix/issue-99 /tmp/issue-99 main", workdir="~/project")

# Launch Codex in each
terminal(command="codex --sandbox workspace-write exec 'Fix issue #78: <description>. Commit when done.'", workdir="/tmp/issue-78", background=true, pty=true)
terminal(command="codex --sandbox workspace-write exec 'Fix issue #99: <description>. Commit when done.'", workdir="/tmp/issue-99", background=true, pty=true)

# Monitor
process(action="list")

# After completion, push and create PRs
terminal(command="cd /tmp/issue-78 && git push -u origin fix/issue-78")
terminal(command="gh pr create --repo user/repo --head fix/issue-78 --title 'fix: ...' --body '...'")

# Cleanup
terminal(command="git worktree remove /tmp/issue-78", workdir="~/project")
```

## Batch PR Reviews

```
# Fetch all PR refs
terminal(command="git fetch origin '+refs/pull/*/head:refs/remotes/origin/pr/*'", workdir="~/project")

# Review multiple PRs in parallel
terminal(command="codex exec 'Review PR #86. git diff origin/main...origin/pr/86'", workdir="~/project", background=true, pty=true)
terminal(command="codex exec 'Review PR #87. git diff origin/main...origin/pr/87'", workdir="~/project", background=true, pty=true)

# Post results
terminal(command="gh pr comment 86 --body '<review>'", workdir="~/project")
```

## Rules

1. **Choose the transport** — interactive UI needs a PTY; bounded `exec --json` uses no PTY, stdin `/dev/null`, a wall-clock timeout, and a fresh session. CLI exit 0 is not the task verdict; inspect final text, tool completion/error events, and `turn.completed.usage`.
2. **Declare the working directory** — for scratch coding that needs Git, use `mktemp -d` and `git init`; for a neutral read-only probe, keep unrelated project instructions out of scope.
3. **Use `exec` for one-shots** — `codex exec "prompt"` runs and exits cleanly
4. **`--sandbox workspace-write` for building** — auto-approves changes within the sandbox (`--full-auto` is deprecated for this)
5. **Background for long tasks** — use `background=true` and monitor with `process` tool
6. **Don't interfere** — monitor with `poll`/`log`, be patient with long-running tasks
7. **Follow local resource and authorization limits.** On F8, read `mem:global/dispatch-roster`, check `MemAvailable` before every launch, and run comparison cells serially. Pass only the decisive evidence and use the lightest model/effort allowed for the task.
