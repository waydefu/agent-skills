# User-level .desktop overrides (no system pollution)

Pattern verified on Ubuntu PRoot + XFCE (Termux): keep GPU flags, env
wrappers, and experiments out of vendor files and out of the repo.

## Layout

- Wrapper scripts live in `~/.local/bin/` (e.g. `cursor-gpu`,
  `hermes-gpu`, `chatgpt-web`): env vars + Chromium/Electron flags +
  `exec "$BIN" "$@"`. One indirection level max
  (`.desktop` → wrapper → binary), no wrapper chaining.
- Launchers live in `~/.local/share/applications/*.desktop` (override)
  and `~/Desktop/*.desktop` (visible icons). Never edit
  `/usr/share/applications/*`; never commit project-level
  `<repo>/.cursor/settings.json` for machine-local tuning — User-level
  settings only.
- Dynamic binary resolution inside the wrapper (probe candidate paths,
  `$NAME_BIN` env override) survives app updates that move the real
  binary. Static absolute paths in `Exec=` rot on upgrade.

## Validation (run after every edit)

- `desktop-file-validate <file>`: zero `error:` lines required. Known
  trap: unquoted `~` in `Exec=` (e.g.
  `VK_LOADER_LAYERS_DISABLE=~implicit~`) is a reserved-character error;
  fix by moving env into the wrapper (quoted shell assignment) and
  reducing `Exec=` to the wrapper path. Remaining `hint:` lines that
  match stock-file conventions are acceptable.
- `bash -n <wrapper>` for syntax; `update-desktop-database
  ~/.local/share/applications` to refresh.
- Rollback is deletion: remove the override file and the stock entry
  takes over again.

## Chromium single-instance caveat

Double-clicking a `.desktop` that reuses the app's production profile
flashes a blank window and hands off to the running instance (check
`SingletonLock`/`SingletonSocket` mtimes in the profile dir) — that is
not a failed launch and not GPU evidence either way. Truly testing new
flags requires quitting the old instance first; warn the user when that
ends their session (e.g. quitting Hermes kills the chat).

## CDP reuse pattern (`chatgpt-web` example)

One wrapper can front an already-running automation browser: ensure the
daemon is up, `GET /json/list`, activate an existing matching tab
(`/json/activate/<id>`) instead of opening duplicates, else `PUT
/json/new?<url>`. Login stays a user action inside the window; the
script never touches credentials.
