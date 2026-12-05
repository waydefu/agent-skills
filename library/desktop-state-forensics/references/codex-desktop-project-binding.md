# Worked example: Codex Desktop project binding (2026-09-08)

Symptom: project "GPU加速" showed an empty folder list; "add folder" picks
appeared to do nothing, no error surfaced.

## Layers found (read-only)

- Authoritative: `~/.codex/state_5.sqlite` → `projects` / `project_roots`
  (`project_id, position, path`). Held the OLD path
  `/root/Documents/ChatGPT/GPU加速` (an empty git placeholder: only `.git`,
  zero commits).
- UI cache: `~/.codex/.codex-global-state.json` →
  `local-projects.<id>.rootPaths`. Held `[]` (empty).
- Target: `/root/projects/GPU加速` — not itself a git root, but contains
  three git repos under `src/` (`f8-ahb`, `f8-ahb-debug`, `upstream`);
  all `.md` files present and readable (no ".md ban" — the add-folder
  picker only accepts folders, single files attach via chat instead).

## Timeline from `.bak` files

- `...before-gpu-root-20260908-180509.bak`: `rootPaths` = old placeholder.
- `...before-gpu-root-final-20260908-180600.bak`: briefly the NEW path.
- Later backups + live file: `[]` — something cleared it post-edit.
- `logs_2.sqlite` (`logs` table) held NO validation/rejection error, so
  "non-git roots are silently dropped" stayed an unproven hypothesis and
  was reported as such.

## Fix applied (user chose full switch)

1. Backed up both files to `~/.codex/backup-manual-<ts>/` (verified via
   `find`, since `ls` hides the dotfile backup).
2. `kill -TERM <main pid>`, confirmed zero procs via anchored pgrep + `ps`.
3. One script updated DB row + JSON `rootPaths` (+ timestamps), leaving the
   pending thread workspace `cwd` untouched to preserve chat context.
4. Relaunched `/usr/lib/chatgpt/ChatGPT --no-sandbox --ozone-platform=x11
   --disable-gpu --disable-dev-shm-usage`; both layers still held the new
   path after 10s+; `SingletonLock` pointed at the new PID.
