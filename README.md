# Tauri Template

A production-ready desktop app template built with [Tauri v2](https://v2.tauri.app) and React. It builds installers for Windows, macOS and Linux, ships them through a GitHub Actions release pipeline, and includes a typed bridge between React and Rust backed by SQLite.

## What is included

- A React 19 and TypeScript UI built with Vite. Styling uses CSS Modules, design tokens and light and dark themes.
- A Rust native shell with a SQLite item store: versioned migrations, data kept across restarts, and one running instance per user.
- A typed bridge. React code only sees the `NativeBridge` interface. `TauriBridge` calls Rust, and `MemoryBridge` powers the browser preview and the tests. The DTO types are generated from Rust by ts-rs.
- Logging, window state, the opener and process plugins, and an optional auto-updater.
- CI on Linux, Windows and macOS, a manual Release workflow, and weekly dependency updates.
- Checks wired into one command: Prettier, ESLint, TypeScript, Vitest, rustfmt, clippy and `cargo test`.

## Prerequisites

- **Node.js** as listed in `.nvmrc` (26). The supported range is `^22.13.0 || ^24.0.0 || >=26.0.0`.
- **Rust 1.94 or newer**, installed with [rustup](https://rustup.rs). Run `rustup update stable` if your toolchain is older.
- **Linux:** Ubuntu 22.04 or newer. WebKitGTK 4.1 is required, and Ubuntu 20.04 does not provide it.

  ```bash
  sudo apt-get install -y libwebkit2gtk-4.1-dev build-essential curl wget file libxdo-dev libssl-dev libayatana-appindicator3-dev librsvg2-dev
  ```

- **Windows and macOS:** follow the [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/) for your platform.

## Quick start

```bash
npm install
npm start          # opens the app window with hot reload
npm run build      # writes installers for this OS to src-tauri/target/release/bundle/
```

To try the UI in a browser without Rust, run `npm run web:dev` and open http://localhost:1420. The landing page shows "Browser preview", and items are kept in memory.

## Windows app from WSL2

Run `npm run setup:windows -- --accept-microsoft-license` once, then `npm run dev:windows`. The app's window opens on Windows while the code, Rust and Vite stay in WSL2. See [docs/WINDOWS-DEVELOPMENT.md](docs/WINDOWS-DEVELOPMENT.md) for how it works, the Microsoft license and troubleshooting.

## Scripts

| Script                                                    | What it does                                                                                                              |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `npm start`                                               | Runs `npm run dev`: the app window with hot reload                                                                        |
| `npm run dev`                                             | `tauri dev`                                                                                                               |
| `npm run dev:windows`                                     | Builds for Windows (MSVC) and runs the app with its window on Windows, started from WSL2. See docs/WINDOWS-DEVELOPMENT.md |
| `npm run setup:windows`                                   | Installs the Windows build tools (LLVM 18, cargo-xwin). Add `-- --accept-microsoft-license` to download the Microsoft SDK |
| `npm run build`                                           | `tauri build`: installers for the current OS                                                                              |
| `npm run build:debug`                                     | `tauri build --debug`                                                                                                     |
| `npm run build:windows`                                   | `tauri build --bundles msi nsis`: Windows MSI and NSIS installers. Run it on Windows.                                     |
| `npm run web:dev`                                         | Vite dev server for the browser preview                                                                                   |
| `npm run web:build`                                       | Typecheck and build the web bundle into `dist/`                                                                           |
| `npm run check`                                           | Everything CI runs: formatting, lint, typecheck and tests                                                                 |
| `npm run lint`                                            | ESLint and clippy                                                                                                         |
| `npm run format`                                          | Prettier and rustfmt, writing changes                                                                                     |
| `npm run typecheck`                                       | `tsc -b`                                                                                                                  |
| `npm test`                                                | Vitest and `cargo test`                                                                                                   |
| `npm run bindings`                                        | Regenerates `app/bridge/generated` from the Rust DTOs                                                                     |
| `npm run icons`                                           | Regenerates the app icons from `app-icon.svg`                                                                             |
| `npm run version:check`                                   | Confirms package.json, Cargo.toml and Cargo.lock share one version                                                        |
| `npm run version:set -- <patch\|minor\|major\|X.Y.Z[-N]>` | Sets the version in all three files                                                                                       |
| `npm run doctor`                                          | `tauri info`: prints the toolchain and system details                                                                     |

## Project structure

```
app/                    React frontend
  bridge/               NativeBridge, TauriBridge, MemoryBridge, generated DTOs
  features/             landing, items, updater
  services/             NativeEvents and Updater (render nothing, run startup work)
  components/           Button, Card, ExternalLink, ErrorBoundary
  styles/               design tokens and global styles
  test/                 test setup and render helpers
src-tauri/              Rust native shell
  src/commands/         Tauri commands (the bridge's native side)
  src/items/            item model, validation, repository and SQLite implementation
  src/db/               connection setup and migrations
  capabilities/         window permissions
scripts/version.mjs     version sync across package.json and Cargo files
docs/                   architecture and release guides
.github/workflows/      ci, build-app and release
```

## Rename the template

1. `src-tauri/tauri.conf.json`: `productName`, `identifier`, `bundle.copyright` and the descriptions.
2. `src-tauri/Cargo.toml`: the `[package]` name and the `[lib]` name. Update the `tauri_template_lib` references in `src-tauri/src/main.rs` and `scripts/version.mjs` (`CRATE_NAME`) to match.
3. `package.json`: `name`.
4. `app-icon.svg`: replace the artwork, then run `npm run icons`.
5. `src-tauri/tauri.updater.conf.json`: the public key and the endpoint. See [docs/RELEASING.md](docs/RELEASING.md).
6. `LICENSE`: the copyright holder.

## Updating a repo made from this template

If you cloned this template for your own project, `scripts/sync-template.sh` merges new template commits into it. Run it on `main` with no uncommitted changes, review the merge, then push. The first run adds a `template` remote. Set `TEMPLATE_URL` to sync from a different copy of the template.

## Releases

Releases are built by the **Release** workflow. Start it by hand from `main` with **Actions > Release > Run workflow**. [docs/RELEASING.md](docs/RELEASING.md) covers the full flow, the secrets and recovery.

Auto-updates need an updater signing key. Generate it once and keep the key file out of the repository:

```bash
npm run tauri signer generate -- -w ~/.tauri/tauri-template.key
```

Copy the printed public key into `src-tauri/tauri.updater.conf.json` as `plugins.updater.pubkey`. Store the private key file and its password as the repository secrets `TAURI_SIGNING_PRIVATE_KEY` and `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`. Back up both. If either is lost, you cannot sign further updates with that key. Without the secrets, the release is built without updater signing.

## Troubleshooting

- **Blank window on Linux or WSLg:** try `WEBKIT_DISABLE_DMABUF_RENDERER=1 npm start`.
- **`webkit2gtk-4.1` not found during a build:** install the Linux packages listed above. Ubuntu 22.04 or newer is required.
- **Rust version error:** run `rustup update stable`. The crates require Rust 1.94 or newer.
- **Entry Point Not Found on Windows:** the app was built with the GNU target. Use `npm run dev:windows`, which builds for MSVC.

## Documentation

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): the bridge, the security model, and how to add a native method.
- [docs/WINDOWS-DEVELOPMENT.md](docs/WINDOWS-DEVELOPMENT.md): the Windows app window from WSL2, the setup script and the Microsoft license.
- [docs/RELEASING.md](docs/RELEASING.md): the release workflow, secrets, signing, auto-updates and recovery.

## License

MIT. See [LICENSE](LICENSE).
