# Developing the Windows app from WSL2

`npm run dev:windows` runs the app with its window on Windows while the code, Rust and Vite stay in WSL2. The app runs on Windows and draws its window with WebView2, which loads the UI from the Vite dev server in WSL2 at http://localhost:1420.

## How it works

1. cargo-xwin builds the app for `x86_64-pc-windows-msvc` in WSL2. It uses LLVM's clang-cl, lld-link and llvm-rc, and the Microsoft C runtime and Windows SDK cached under `~/.cache/cargo-xwin`.
2. The script starts the Vite dev server on port 1420, unless a server is already answering there.
3. It copies the exe to `%TEMP%\tauri-template-dev` and starts it through WSL's Windows interop. The app's output goes to `src-tauri/target/dev-windows-app.log`.
4. WSL2 forwards localhost:1420 to Windows, so the window shows the live UI.
5. Closing the window, or pressing Ctrl-C, stops the app and the Vite server that the script started.

## One-time setup

Run the setup script in WSL2:

```bash
npm run setup:windows                                # installs the tools, no Microsoft download
npm run setup:windows -- --accept-microsoft-license  # also downloads the Microsoft CRT and Windows SDK
```

The script installs:

- `clang-18`, `lld-18` and `llvm-18` from the Ubuntu archive
- symlinks in `/usr/local/bin` for `clang-cl`, `lld-link`, `llvm-rc` and `llvm-lib`, pointing at LLVM 18
- the Rust target `x86_64-pc-windows-msvc`
- `cargo-xwin` 0.25.0, with `cargo install --locked`

With `--accept-microsoft-license`, it also caches the x86_64 Microsoft CRT and Windows SDK. That cache is about 616 MB in `~/.cache/cargo-xwin/xwin`.

### Microsoft license

The CRT and Windows SDK are covered by Microsoft's license at https://go.microsoft.com/fwlink/?LinkId=2086102. The cargo-xwin README says that using cargo-xwin means accepting that license. The script downloads those files only when you pass `--accept-microsoft-license`.

The setup was verified on Ubuntu 20.04 under WSL2 with Rust 1.100.1. Ubuntu's default LLVM 10 cannot compile the app's Windows resources: `llvm-rc` fails with "expected ','". That is why the script installs LLVM 18.

## Requirements

- Windows 10 or 11 with the Microsoft Edge WebView2 Runtime. It comes with Microsoft Edge and is installed on most machines. If the window stays blank, install the Evergreen WebView2 Runtime from Microsoft.
- WSL2 with Windows interop enabled, which is the default. Check it with `cmd.exe /c echo ok`.
- Rust installed with rustup, and Node.js and npm as described in the README.

## Daily use

```bash
npm run dev:windows
```

Frontend edits hot-reload in the window. After Rust edits, stop the command with Ctrl-C and run it again. The Rust build is incremental, so reruns are quick.

## Where things are

- App data, including the SQLite database: `%APPDATA%\com.example.tauritemplate`
- App logs: `%LOCALAPPDATA%\com.example.tauritemplate\logs`
- Output of the dev run: `src-tauri/target/dev-windows-app.log`

## Why MSVC and not GNU

The GNU target (`x86_64-pc-windows-gnu`) does not work for this app. Its exe's import table lists `CoCreateFreeThreadedMarshaler` under `WebView2Loader.dll`, which does not export that function. Windows shows an "Entry Point Not Found" dialog and the app never starts. The MSVC build imports the function from `combase.dll` and links WebView2 statically, so no loader DLL is needed. The cause of the GNU import attribution was not found. Do not use the GNU target for this app.

## Troubleshooting

- `missing cargo-xwin, ...`: run `npm run setup:windows -- --accept-microsoft-license`.
- The build fails in `llvm-rc` with "expected ','": an older LLVM is first on PATH. Run `npm run setup:windows` again so the links point at LLVM 18.
- The window does not appear: read `src-tauri/target/dev-windows-app.log`. If Windows showed a dialog, its text names the problem.
- "the dev server did not start": another program holds port 1420. Stop it and run the command again.
- The script was stopped uncleanly and the app is still open: run `/mnt/c/Windows/System32/taskkill.exe /IM tauri-template.exe /F` from WSL2.

## Scope

- `npm run build:windows` (MSI and NSIS installers) runs on Windows only. It is not built from WSL2.
- CI is not affected. The Windows CI job builds natively on Windows.

## Undo

```bash
sudo rm /usr/local/bin/clang-cl /usr/local/bin/lld-link /usr/local/bin/llvm-rc /usr/local/bin/llvm-lib
cargo uninstall cargo-xwin
rm -rf ~/.cache/cargo-xwin
rustup target remove x86_64-pc-windows-msvc
sudo apt-get remove clang-18 lld-18 llvm-18
```
