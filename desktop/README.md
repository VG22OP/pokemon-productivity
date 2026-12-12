# PokeFocus for the desktop

The full app in a window, and your partner roaming the screen: take it out of its Poké Ball (Focus screen, or the
tray) and it walks along the bottom of your screen, over every app. Pick it up and put it down anywhere; tap it
five times for its special attack. It trains while a session runs (on any device) and naps on a break. Clicks
pass straight through everything except the pet. Settings > Desktop pet > Size makes it bigger or smaller.

It is a [Tauri](https://tauri.app) shell (Rust + the WebView2 already in Windows) around the web app, built to sit
in the background lightly:

- **No Node or dev server.** The shell serves the exported web app itself, on `127.0.0.1:47813`, and passes
  sign-in to Neon Auth (`src-tauri/src/server.rs`).
- **Windows only while needed.** Closing the PokeFocus window really closes it; the pet's window exists only
  while the pet is out. With both closed only the tray icon is left: one process, about 10 MB, no CPU.
- **Paused while minimised.** A minimised (or fully covered) app window's page is paused like a background tab.
- Quit from the tray icon. Starting PokeFocus again while it runs just brings the window back.

Note: the session alarm and alerts ring from the app window. With it closed, a session still finishes on time
(the timer is clock-based), but it rings only once you open the app, or on your phone.

## Run it

From the project folder:

```powershell
npm run desktop
```

This exports the web app to `desktop/web` and starts the shell. Sign in once in the PokeFocus window; the shell
keeps the sign-in for both windows (`data/auth.json` beside the app), so the pet follows straight away.

`npm run desktop:release` makes the small optimised build: `desktop/src-tauri/target/release/pokefocus-desktop.exe`.

## How it fits together

| Piece | Where |
| --- | --- |
| Windows, tray, Poké Ball, the pet's size | `src-tauri/src/main.rs` |
| Local server: the app's files and the sign-in proxy | `src-tauri/src/server.rs` |
| Taking clicks only over the pet (cursor tracking) | `src-tauri/src/cursor.rs` |
| `window.pokefocusDesktop`, injected into both windows | `src-tauri/src/bridge.js` |
| The web app's side of it | `src/services/desktopShell.js`, `petPresence.js`, `petSize.js` |
| What the pages may call | `src-tauri/capabilities/pokefocus.json` |

The app window loads `http://127.0.0.1:47813/?shell=desktop`, the pet `http://localhost:47813/?mode=pet`. Two
origins on purpose: each keeps its own storage, so the pet never takes the app window's running session for its
own (no double EXP), while the shell's server holds one sign-in for both. Only pages from these two origins may
use the sign-in proxy or call the shell.

Everything the shell keeps lives in `data/` next to the exe (or `POKEFOCUS_DATA_DIR`): `auth.json` (sign-in),
`pet-state.json` (out or in, size), `webview/` (the windows' storage).

## Toolchain, all on D:

No admin, nothing on C:. Rust (GNU) and a portable MinGW-w64, which provides the linker and `dlltool`:

| Tool | Where | Set up by |
| --- | --- | --- |
| Rust 1.100 (`x86_64-pc-windows-gnu`, minimal) | `D:\Apps\rustup`, `D:\Apps\cargo` | user env `RUSTUP_HOME`, `CARGO_HOME`; `D:\Apps\cargo\bin` on user PATH |
| MinGW-w64 GCC 16.2 (WinLibs, UCRT) | `D:\Apps\mingw64` | `D:\Apps\mingw64\bin` on user PATH |

Build output goes to `desktop/src-tauri/target` (also on D:).

An installer (`.exe` setup) needs the Tauri CLI (`cargo install tauri-cli`, then `cargo tauri build` in
`src-tauri`), with `"resources": { "../web/": "web/" }` added to `bundle` in `tauri.conf.json` so the web app
ships inside it.
