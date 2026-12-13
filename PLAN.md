# Plan: production-ready Tauri v2 + React template (`/root/tauri-template`)

## Context

The user wants a reusable, production-ready desktop app template on **Tauri v2** (not Electron) with a **React** frontend. It has to build for Windows, macOS and Linux and ship through a GitHub Actions release pipeline. `/root/Lurka` (a 2021 Electron + React app) is the structural reference:

- `app/`: React UI.
- `electron/`: native shell.
- `config/`: webpack, gulp and mocha tooling.
- `public/`: static assets.
- CI: Travis and AppVeyor publish installers to GitHub Releases through electron-builder and electron-updater.

Lurka has no IPC layer. This template adds a typed, injectable bridge so React can call native (Rust) methods, and demonstrates it with SQLite-backed CRUD.

Outcome:

- `npm start` runs the app with hot reload.
- `npm run build` produces installers for the current OS.
- A manual "Release" workflow bumps the version, tags it, opens a PR, builds every platform and publishes a GitHub Release with auto-update metadata.

This file is the handover for the implementing agents. So far `/root/tauri-template` contains only this PLAN.md.

## Decisions

Confirmed with the user:

- `npm run build` is one command that builds React and Rust and writes installers for the current OS. `npm start` (alias `npm run dev`) launches the app with hot reload.
- Releases come from a manual `workflow_dispatch`. It bumps the version on a `release/vX.Y.Z` branch, tags `vX.Y.Z`, opens a PR to `main`, builds every platform and publishes the GitHub Release.
- SQLite stores the CRUD data: rusqlite with bundled SQLite and versioned migrations, with the DB file in the OS app-data dir.

Chosen as defaults:

- TypeScript, npm, desktop only (no mobile).
- Plain CSS Modules plus CSS variables, with no UI framework.
- Folder names: `app/` mirrors Lurka. `src-tauri/` keeps the Tauri convention, which the CLI, tauri-action, rust-cache and the docs all assume.

## Verified versions (Dec 2026)

Checked against the npm registry, the crates.io index and GitHub tags.

| npm                                                  | version                           | crates                                       | version           |
| ---------------------------------------------------- | --------------------------------- | -------------------------------------------- | ----------------- |
| @tauri-apps/cli, @tauri-apps/api                     | 2.13.0                            | tauri / tauri-build                          | 2.13.0 / 2.8.0    |
| @tauri-apps/plugin-log / -opener                     | 2.10.2 / 2.7.3                    | tauri-plugin-log / -opener                   | 2.10.2 / 2.7.3    |
| @tauri-apps/plugin-process / -updater                | 2.4.0 / 2.14.1                    | tauri-plugin-process / -updater              | 2.4.0 / 2.14.1    |
| react, react-dom                                     | 19.3.1                            | tauri-plugin-single-instance / -window-state | 2.5.5 / 2.5.1     |
| @types/react / @types/react-dom                      | 19.3.3 / 19.3.0                   | rusqlite (feature `bundled`)                 | 0.44.0            |
| @tanstack/react-query                                | 5.108.7                           | uuid (feature `v7`)                          | 1.29.3            |
| vite / @vitejs/plugin-react                          | 8.4.2 / 6.3.1                     | ts-rs                                        | 12.0.1            |
| typescript (pin `~6.0.3`, see below)                 | 6.0.3                             | serde (derive) / serde_json                  | 1.0.230 / 1.0.157 |
| vitest / @vitest/coverage-v8 / jsdom                 | 5.1.2 / 5.1.2 / 31.2.0            | thiserror / log                              | 2.0.21 / 0.4.35   |
| @testing-library/react / dom / jest-dom / user-event | 16.3.3 / 10.4.2 / 8.0.0 / 14.6.15 | tempfile (dev)                               | 3.27.0            |
| eslint / @eslint/js / typescript-eslint              | 10.17.0 / 10.0.1 / 8.75.0         |                                              |                   |
| eslint-plugin-react-hooks / -react-refresh           | 7.1.1 / 0.5.8                     |                                              |                   |
| eslint-config-prettier / globals / prettier          | 10.2.0 / 17.15.0 / 3.10.2         |                                              |                   |
| @types/node                                          | 26.6.12                           |                                              |                   |

- **GitHub Actions:** `actions/checkout@v7`, `actions/setup-node@v7`, `dtolnay/rust-toolchain@stable`, `Swatinem/rust-cache@v2` and `tauri-apps/tauri-action@v1` (v1.0.0).
- **Toolchains:** Node 26 is the Active LTS, so `.nvmrc` is `26`. `engines.node` is `^22.13.0 || ^24.0.0 || >=26.0.0`, the intersection of the vite 8, eslint 10 and vitest 5 engine ranges. Rust stable is 1.100.1. The crate MSRVs are tauri 1.92 and window-state 1.94, so set `rust-version = "1.94"` with edition 2024.

Constraints found during verification. Do not undo these:

- **TypeScript stays on 6.0.3.** TypeScript 7.0.2 (the Go port) has no classic JS API: its exports are only `lib/version.cjs` and `unstable/*`. typescript-eslint 8.75 requires `typescript >=4.8.4 <6.1.0`. Upgrade once typescript-eslint supports 7.
- **No eslint-plugin-react.** Version 7.37.5 does not support ESLint 10 (its peer range is `^9.7`).
- **No rusqlite_migration.** Version 2.9.0 pins rusqlite `^0.43`. Hand-roll migrations with `PRAGMA user_version` instead.
- **No tauri-specta.** It is still 2.0.0-rc.30. Use ts-rs 12, which is stable, to generate the DTO types.
- **Stay on Tauri 2.x.** Tauri 3.0 is still alpha.
- **Prerelease versions must be numeric.** MSI rejects non-numeric prerelease identifiers: `1.2.0-1` is fine, `1.2.0-beta.1` fails (tauri-bundler `msi/mod.rs`).

## Repository layout

```
tauri-template/
  PLAN.md  README.md  LICENSE (MIT, placeholder holder)
  package.json  package-lock.json  index.html (-> /app/main.tsx)  vite.config.ts
  tsconfig.json  tsconfig.app.json  tsconfig.node.json  eslint.config.js
  .prettierrc.json  .prettierignore  .editorconfig  .gitattributes (* text=auto eol=lf)
  .gitignore  .nvmrc  app-icon.svg  .vscode/extensions.json
  .cargo/config.toml          [env] for ts-rs (repo root so cargo finds it from root or src-tauri)
  app/                        React frontend (Lurka app/)
    main.tsx  App.tsx
    bridge/                   types.ts tauri-bridge.ts memory-bridge.ts errors.ts context.tsx index.ts
      generated/              ts-rs output, committed, never hand-edited
    features/landing/  features/items/  features/updater/
    services/                 non-rendering components (Lurka app/services pattern): NativeEvents, Updater
    components/               Button, Card, ExternalLink, ErrorBoundary
    styles/                   tokens.css global.css
    test/                     setup.ts renderWithBridge.tsx
  public/                     logo.svg, favicon
  src-tauri/                  Rust native shell (Lurka electron/)
    Cargo.toml Cargo.lock build.rs tauri.conf.json tauri.updater.conf.json
    capabilities/default.json  icons/ (generated by `npm run icons`, committed)
    src/main.rs lib.rs error.rs state.rs events.rs
    src/commands/{mod,app,items}.rs
    src/items/{mod,model,repository,sqlite,validate}.rs
    src/db/{mod,migrations}.rs
  scripts/version.mjs
  docs/ARCHITECTURE.md  docs/RELEASING.md
  .github/workflows/{ci,build-app,release}.yml  .github/dependabot.yml
```

How Lurka maps onto the template:

| Lurka                                        | Template                                   |
| -------------------------------------------- | ------------------------------------------ |
| `app/`                                       | `app/`                                     |
| `electron/`                                  | `src-tauri/`                               |
| `config/` (webpack, gulp, mocha)             | root vite, vitest and eslint configs       |
| `electron_packaging.js`                      | `bundle` section of `tauri.conf.json`      |
| `build/`                                     | `dist/` + `src-tauri/target/` (gitignored) |
| electron-updater                             | tauri-plugin-updater                       |
| `handleRedirect` (open links in the browser) | opener plugin + `ExternalLink`             |
| `.travis.yml`, `.appveyor.yml`               | `.github/workflows/`                       |

`.gitignore` covers: node_modules, dist, coverage, src-tauri/target, src-tauri/gen/schemas, _.log, .DS_Store, .env_.

## npm scripts

| Script                         | Runs                                                                                                                              | Notes                                                           |
| ------------------------------ | --------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| `start`, `dev`                 | `npm run dev`, `tauri dev`                                                                                                        | app with HMR                                                    |
| `build`                        | `tauri build`                                                                                                                     | installers for current OS in `src-tauri/target/release/bundle/` |
| `build:debug`                  | `tauri build --debug`                                                                                                             |                                                                 |
| `web:dev`                      | `vite`                                                                                                                            | browser-only UI on MemoryBridge; `beforeDevCommand`             |
| `web:build`                    | `tsc -b && vite build`                                                                                                            | `beforeBuildCommand`                                            |
| `check`                        | format:check, lint, typecheck, test                                                                                               | what CI runs                                                    |
| `lint`                         | `lint:web` (`eslint .`) + `lint:rust` (`cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets --locked -- -D warnings`) |                                                                 |
| `format`, `format:check`       | prettier + `cargo fmt --manifest-path src-tauri/Cargo.toml` (`--check`)                                                           |                                                                 |
| `typecheck`                    | `tsc -b`                                                                                                                          |                                                                 |
| `test`                         | `test:web` (`vitest run`) + `test:rust` (`cargo test --manifest-path src-tauri/Cargo.toml --locked`)                              |                                                                 |
| `bindings`                     | `cargo test --manifest-path src-tauri/Cargo.toml export_bindings`                                                                 | regenerates `app/bridge/generated`                              |
| `icons`                        | `tauri icon app-icon.svg`                                                                                                         | SVG input verified in tauri-cli                                 |
| `doctor`                       | `tauri info`                                                                                                                      |                                                                 |
| `version:check`, `version:set` | `node scripts/version.mjs check` / `set`                                                                                          |                                                                 |
| `tauri`                        | `tauri`                                                                                                                           |                                                                 |

Pitfall: `beforeDevCommand` and `beforeBuildCommand` must call `web:dev` and `web:build`, never `dev` or `build`. Those call back into Tauri and recurse forever.

Plain `cargo test` and `cargo clippy` compile with `cfg(dev)` because the `custom-protocol` feature is off. Because a `devUrl` is set, they embed no assets and do not need `dist/` (verified in tauri-codegen `context.rs`).

## Native side (`src-tauri/`)

**tauri.conf.json**

- Identity: `$schema: https://schema.tauri.app/config/2`, `productName: "Tauri Template"`, and `identifier: "com.example.tauritemplate"` (a placeholder; the README covers renaming).
- `version: "../package.json"` makes package.json the single source of truth. Tauri supports a path here (verified in tauri-utils).
- build: `beforeDevCommand: "npm run web:dev"`, `devUrl: "http://localhost:1420"`, `beforeBuildCommand: "npm run web:build"`, `frontendDist: "../dist"`.
- app.windows: a single window with `label: "main"`, about 1100x720, minimum 720x480, centered.
- app.security.csp:

  ```
  default-src 'self';
  connect-src ipc: http://ipc.localhost;
  img-src 'self' asset: http://asset.localhost blob: data:;
  style-src 'self' 'unsafe-inline'
  ```

  This follows the Tauri docs example, with no remote origins.

- `devCsp` must be set explicitly, because without it dev mode falls back to `csp` (verified). Start from `csp` and add `ws://localhost:1420` to connect-src. If the Vite React preamble is blocked in dev, relax `devCsp` only, never `csp`.
- bundle:
  - `targets: "all"` and icons from `icons/`.
  - `createUpdaterArtifacts: false`.
  - `macOS.signingIdentity: "-"` gives an ad-hoc signature, so unsigned Apple Silicon downloads do not show as "damaged". The `APPLE_SIGNING_IDENTITY` env var overrides it (verified in tauri-cli).
  - `windows.nsis.installMode: "currentUser"`.
  - Placeholders for category, shortDescription and copyright.

**tauri.updater.conf.json** is an overlay that CI merges with `--config`, and only when the updater key secret exists. It contains:

- `bundle.createUpdaterArtifacts: true`
- `plugins.updater.pubkey: "REPLACE_WITH_PUBLIC_KEY"`
- `plugins.updater.endpoints: ["https://github.com/OWNER/REPO/releases/latest/download/latest.json"]`
- `plugins.updater.windows.installMode: "passive"`

**Cargo.toml**

- Package `tauri-template`. Its version is synced by `scripts/version.mjs`.
- Library `[lib] name = "tauri_template_lib"`. The lib/bin split leaves room for mobile later.
- Dependencies are the versions in the table above. Single-instance, updater and window-state go under `[target.'cfg(not(any(target_os = "android", target_os = "ios")))'.dependencies]`.
- `[profile.release]`: `codegen-units = 1`, `lto = true`, `opt-level = "s"`, `panic = "abort"`, `strip = true`.

**build.rs** calls:

```rust
tauri_build::try_build(
    tauri_build::Attributes::new().app_manifest(
        tauri_build::AppManifest::new().commands(&[/* every app command */]),
    ),
)
```

This generates `allow-<kebab-name>` and `deny-<kebab-name>` permissions for each command (verified). App commands then become deny-by-default, so each one must be granted in capabilities.

**capabilities/default.json** applies to windows `["main"]` and grants:

- Tauri and plugins: `core:default`, `log:default`, `opener:default` (http, https, mailto and tel), `updater:default`, `process:allow-restart`.
- App commands: `allow-app-info`, `allow-items-list`, `allow-items-get`, `allow-items-create`, `allow-items-update`, `allow-items-delete`.

**lib.rs `run()`**, in this order:

1. `tauri_plugin_single_instance::init(|app, _args, _cwd| { /* show + focus "main" */ })`, desktop only. Register it first, as the plugin docs require.
2. `tauri_plugin_log::Builder::new()` with Stdout and LogDir targets, plus Webview in debug builds. Level is Debug in debug builds and Info in release.
3. `tauri_plugin_opener::init()`, `tauri_plugin_process::init()`, and `tauri_plugin_window_state::Builder::default().build()` (desktop).
4. `.setup(|app| ...)`:
   - Register `tauri_plugin_updater::Builder::new().build()` only if `app.config().plugins.0.contains_key("updater")`. The updater config is mandatory, so unconfigured builds would otherwise fail at startup.
   - Create `app.path().app_data_dir()`.
   - Open `SqliteItemRepository` at `<app_data>/app.db`.
   - Call `app.manage(AppState { items: Arc<dyn ItemRepository> })`.
5. `.invoke_handler(tauri::generate_handler![...])` and `.run(tauri::generate_context!())`.

`main.rs` holds `#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]` and calls `tauri_template_lib::run()`.

**Dependency injection on the Rust side**

- `trait ItemRepository: Send + Sync` defines `list`, `get`, `create`, `update` and `delete`, each returning `Result<_, AppError>`.
- `SqliteItemRepository` wraps `Mutex<rusqlite::Connection>` and has two constructors: `open(path)`, and `open_in_memory()` for tests.
- Commands are thin `async fn`s taking `State<'_, AppState>` and `AppHandle`. Each one validates, calls the repository, emits `items:changed` (`use tauri::Emitter`; an emit failure is logged, not returned) and returns.
- Never hold the mutex across an `.await`.

**DB**

- Pragmas: `journal_mode=WAL`, `foreign_keys=ON`, `busy_timeout=5000`.
- Migrations are an ordered `&[&str]`. Every index at or above `PRAGMA user_version` runs in one transaction, then `user_version` is set.
- Migration 1 creates the table and an index on `created_at`:

  ```sql
  items(
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    notes TEXT NOT NULL DEFAULT '',
    done INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )
  ```

- IDs are uuid v7 strings. Timestamps are epoch milliseconds (i64).

**error.rs**

- `AppError` (thiserror) has the variants `Validation`, `NotFound`, `Storage(rusqlite::Error)`, `Io(std::io::Error)` and `Internal`.
- A custom `Serialize` produces `{ "kind": "validation" | "notFound" | "storage" | "io" | "internal", "message": string }`, following the pattern in the Tauri docs.
- Log storage, io and internal errors at error level.

## Bridge contract (the interface between WS1 and WS2)

Each invoke name equals its Rust fn name, and JS args are camelCase:

| Command        | JS args                    | Returns                |
| -------------- | -------------------------- | ---------------------- |
| `app_info`     | none                       | `AppInfo`              |
| `items_list`   | none                       | `Item[]`, newest first |
| `items_get`    | `{ id }`                   | `Item`                 |
| `items_create` | `{ input: NewItem }`       | `Item`                 |
| `items_update` | `{ id, patch: ItemPatch }` | `Item`                 |
| `items_delete` | `{ id }`                   | `null`                 |

The `items:changed` event carries `ItemsChanged { kind: "created" | "updated" | "deleted", id }`. It is emitted to all windows after each successful mutation.

DTOs are Rust structs with `#[derive(Serialize, Deserialize, TS)]`, `#[serde(rename_all = "camelCase")]` and `#[ts(export)]`:

- `AppInfo { name, version, tauriVersion, os, arch, debug }`:
  - `version` comes from `app.package_info().version`, not `CARGO_PKG_VERSION`.
  - `tauriVersion` comes from `tauri::VERSION`.
  - `os` and `arch` come from `std::env::consts`.
- `Item { id, title, notes, done, createdAt, updatedAt }`.
- `NewItem { title, notes? }` and `ItemPatch { title?, notes?, done? }` use `#[ts(optional_fields)]` and `#[serde(default)]`. A patch changes only the fields provided, and `updatedAt` always bumps.
- `ItemsChanged`. The error shape is mirrored in TS by `BridgeError`.
- Validation: `title` is trimmed and must be 1 to 200 characters; `notes` may be at most 10,000 characters.

`.cargo/config.toml` sets:

- `[env] TS_RS_EXPORT_DIR = { value = "app/bridge/generated", relative = true }`.
- `TS_RS_LARGE_INT = "number"`, so i64 timestamps become TS `number` instead of `bigint`.

## Frontend (`app/`)

The bridge is the injectable layer:

- **`types.ts`** defines `interface NativeBridge`:
  - `runtime: 'tauri' | 'memory'`
  - `app.info()`
  - `items.list / get / create / update / remove`, plus `items.onChanged(listener)`, which returns an unsubscribe function
  - `system.openExternal(url)`
  - `updater.check()` (returns `UpdateInfo | null`) and `updater.installAndRestart()`
  - `log.info / warn / error`

  DTO types are re-exported from `generated/`.

- **`tauri-bridge.ts`** uses `invoke` (`@tauri-apps/api/core`), `listen` (`@tauri-apps/api/event`), `openUrl` (plugin-opener), `check` (plugin-updater), `relaunch` (plugin-process) and the plugin-log functions. All of these exports are verified in the 2.13 type definitions. `check()` returns `null` when the updater plugin is not registered.
- **`memory-bridge.ts`** is an in-memory implementation with the same validation and error kinds. It backs `npm run web:dev` in a normal browser and every component test.
- **`errors.ts`**: `BridgeError` (kind + message) and `toBridgeError(unknown)`, which handles Rust `{kind, message}` objects, plugin string errors and `Error` instances.
- **`context.tsx`**: `BridgeProvider` and `useBridge()`.
- **`index.ts`**: `createBridge()` returns `isTauri() ? new TauriBridge() : new MemoryBridge(seed)`.
- Feature code never imports `@tauri-apps/*` directly. Enforce this with ESLint `no-restricted-imports` everywhere outside `app/bridge/`.

Data flow:

- TanStack Query hooks in `features/items/` (`useItems`, `useCreateItem`, `useUpdateItem`, `useDeleteItem`) invalidate `['items']` on success.
- `services/NativeEvents.tsx` subscribes to `items.onChanged` and invalidates as well, which keeps multiple windows in sync.

UI (the hello world landing page):

- **Hero:** logo, "Hello, World", a tagline, and chips for the app version, OS/arch, Tauri version and a runtime badge ("Native" or "Browser preview").
- **"Get started" cards:** edit the UI, add a native command, ship a release.
- **Items panel:**
  - add form, list with a done toggle, inline edit, delete
  - empty, loading and error states, with `aria-live` for errors
- **UpdateBanner:** driven by `services/Updater`. It checks once at startup, only when the runtime is Tauri and the build is production.
- **Footer:** an `ExternalLink` to the docs through `system.openExternal`.
- **Styling:**
  - CSS Modules plus design tokens
  - light and dark modes through `prefers-color-scheme`
  - the system font stack (no remote fonts, so the CSP stays strict)
  - visible focus states

**main.tsx** renders, outermost first: `createRoot` > `ErrorBoundary` > `QueryClientProvider` > `BridgeProvider bridge={createBridge()}` > `App`.

**vite.config.ts** uses the Tauri docs settings (verified):

- dev server: port 1420 with `strictPort`, `clearScreen: false`, `TAURI_DEV_HOST`/HMR handling, and `**/src-tauri/**` ignored by the watcher
- env: `envPrefix: ['VITE_', 'TAURI_ENV_']`
- build: `build.target` is `chrome105` on Windows and `safari13` elsewhere; minify and sourcemaps are toggled by `TAURI_ENV_DEBUG`
- alias: `@` points to `app`
- Vitest config in the same file: jsdom, `setupFiles: app/test/setup.ts`, v8 coverage

**TS:** strict, `noUncheckedIndexedAccess`, `verbatimModuleSyntax`, `moduleResolution: bundler`, `jsx: react-jsx`. Use `paths` `@/*` without `baseUrl`, and list `types` explicitly.

**ESLint 10 flat config:**

- `defineConfig` and `globalIgnores` from `eslint/config`.
- `@eslint/js` recommended, then typescript-eslint `recommendedTypeChecked` with `projectService`.
- `reactHooks.configs.flat.recommended` and `reactRefresh.configs.vite()` (both verified in their READMEs).
- `eslint-config-prettier/flat` last.
- Ignore `dist`, `src-tauri`, `app/bridge/generated` and `coverage`.

## CI/CD (`.github/`)

Every workflow uses `permissions: contents: read` at workflow level and raises permissions per job.

Rust jobs repeat the same steps:

1. Check out the repo with `actions/checkout@v7`.
2. On Ubuntu, run `apt-get install -y libwebkit2gtk-4.1-dev libappindicator3-dev librsvg2-dev patchelf xdg-utils` (the Tauri pipeline docs list).
3. Set up Node with `actions/setup-node@v7`, using `node-version-file: .nvmrc` and `cache: npm`, then run `npm ci`.
4. Install Rust with `dtolnay/rust-toolchain@stable`. On macOS, add the `aarch64-apple-darwin` and `x86_64-apple-darwin` targets.
5. Cache with `Swatinem/rust-cache@v2` and `workspaces: './src-tauri -> target'`.

**ci.yml** runs on pull_request, push to main and workflow_dispatch, with concurrency set to cancel-in-progress:

- **`web`** (ubuntu-latest): prettier check, eslint, typecheck, vitest with coverage, `web:build` and `version:check`.
- **`rust`**, a matrix over `ubuntu-22.04`, `windows-latest` and `macos-latest`:
  - `cargo fmt --check` (Ubuntu only)
  - clippy with `-D warnings`, and `cargo test --locked`
  - a bindings drift check on Ubuntu: `git diff --exit-code -- app/bridge/generated`, and no untracked files there

**build-app.yml** can be called as a reusable `workflow_call` or run by `workflow_dispatch`. Its inputs are `ref`, `release-id` and `tag-name`; callers pass `secrets: inherit`.

- **Matrix:** three jobs on different OSes:
  - `macos-latest` with `--target universal-apple-darwin`
  - `ubuntu-22.04`, whose older glibc gives wider AppImage/deb compatibility
  - `windows-latest`, which produces both MSI and NSIS

  Commented-out optional entries: `ubuntu-22.04-arm` (public repos only) and Windows arm64.

- **Why a single universal macOS job:** tauri-action builds `latest.json` per job by listing assets, downloading, merging, deleting and re-uploading, so concurrent jobs can race. Two separate macOS jobs would finish at nearly the same time. tauri-action maps a universal build to both `darwin-aarch64` and `darwin-x86_64` (verified in `upload-version-json.ts`).
- **Optional signing.** Each kind is enabled only when its secret exists. Missing secrets arrive as empty strings, and Tauri reads `APPLE_*` with `var_os`, so an empty value counts as set (verified). Job-level flags such as `HAS_APPLE_CERT: ${{ secrets.APPLE_CERTIFICATE != '' }}` and `HAS_UPDATER_KEY: ${{ secrets.TAURI_SIGNING_PRIVATE_KEY != '' }}` gate the steps below.
  - **macOS (`HAS_APPLE_CERT`):** write these to `$GITHUB_ENV`: `APPLE_CERTIFICATE`, `APPLE_CERTIFICATE_PASSWORD` and `APPLE_SIGNING_IDENTITY` (required, since it must match the certificate), plus the notarization credentials. Those are `APPLE_API_ISSUER`, `APPLE_API_KEY` and `APPLE_API_KEY_PATH`, or `APPLE_ID`, `APPLE_PASSWORD` and `APPLE_TEAM_ID`. Without the certificate, ad-hoc signing from the base config applies.
  - **Updater (`HAS_UPDATER_KEY`):**
    - Fail fast if `tauri.updater.conf.json` still contains `REPLACE_` placeholders.
    - Export `TAURI_SIGNING_PRIVATE_KEY` and `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`.
    - Append `--config src-tauri/tauri.updater.conf.json` to the args. tauri-action resolves `--config` relative to `projectPath` (verified).
  - **Windows** (documented, optional): Azure Artifact Signing through a `bundle.windows.signCommand` overlay with `AZURE_CLIENT_ID`, `AZURE_CLIENT_SECRET` and `AZURE_TENANT_ID`, enabled only when those secrets exist.
- **`tauri-apps/tauri-action@v1` inputs** (all verified in its v1.0.0 `action.yml`):
  - `releaseId`, `tagName` and `releaseDraft: true`, set when provided
  - `args`, `updaterJsonPreferNsis: true`, `retryAttempts: 1`
  - `uploadWorkflowArtifacts: true` when no release-id is given, so manual test builds produce downloadable artifacts

**release.yml** runs on `workflow_dispatch` with inputs `bump` (choice: patch, minor or major), `version` (an optional explicit override) and `draft` (boolean, default false). The workflow refuses to run unless `github.ref` is main. It uses concurrency group `release` with no cancellation.

1. **`prepare`** (`contents: write`, `pull-requests: write`, `actions: write`):
   1. Check out main with `fetch-depth: 0`, then set up Node and run `npm ci`.
   2. Run `node scripts/version.mjs set <version|bump>` to update package.json, package-lock.json, Cargo.toml and Cargo.lock.
   3. Fail if tag `vX.Y.Z` already exists, with the message "merge or close the pending release PR first".
   4. Commit `chore(release): vX.Y.Z` as `github-actions[bot]` on `release/vX.Y.Z`, create an annotated tag `vX.Y.Z`, and push the branch and tag.
   5. Run `gh pr create --base main`. Then run `gh workflow run ci.yml --ref release/vX.Y.Z`, because pushes and PRs made with `GITHUB_TOKEN` do not trigger workflows (workflow_dispatch is the exception). If a `RELEASE_TOKEN` secret (PAT or GitHub App token) exists, use it instead of `GITHUB_TOKEN`.
   6. Create a draft release with `gh api repos/{owner}/{repo}/releases`, passing `tag_name`, `name`, `draft=true`, `generate_release_notes=true`, and `prerelease` when the version contains `-`. Output its `.id`. Use the ID rather than a tag lookup, because tag lookups do not return drafts.
   7. Outputs: `version`, `tag`, `release_id`.
2. **`build`**: `uses: ./.github/workflows/build-app.yml` with ref = tag, release-id and tag-name, plus `secrets: inherit` and `contents: write`.
3. **`publish`** (needs build; skipped when `draft` is true):
   - If the updater is enabled, check that the release's `latest.json` contains `darwin-aarch64`, `darwin-x86_64`, `linux-x86_64` and `windows-x86_64`. Fail with recovery steps if it does not.
   - Then run `gh api -X PATCH .../releases/<id> -F draft=false`, setting `make_latest` for stable releases.
   - Publishing only after every platform has uploaded means `releases/latest/download/latest.json` is never partial.

Repo setup, documented in `RELEASING.md`:

- Settings > Actions > General: workflow permissions set to "Read and write", and "Allow GitHub Actions to create and approve pull requests" enabled.
- Merge release PRs with a merge commit. Squash or rebase would leave the tag commit out of main's history.

**dependabot.yml** runs weekly for npm (`/`), cargo (`/src-tauri`) and github-actions (`/`). It groups `@tauri-apps/*` with `tauri*`, react, eslint with typescript-eslint, and vite with vitest.

**scripts/version.mjs** (Node, no dependencies):

- `check` asserts that package.json, the `Cargo.toml` version and the Cargo.lock root `[[package]]` all match.
- `set` takes a bump keyword or an explicit version:
  1. Run `npm version <x> --no-git-tag-version --ignore-scripts`.
  2. Rewrite the `Cargo.toml` version and the `name = "tauri-template"` entry in Cargo.lock as a deterministic text edit, with no cargo network access.
  3. Reject invalid semver, and reject prereleases with non-numeric identifiers (the MSI rule).

## Docs

- **README.md:**
  - What the template is.
  - Prerequisites:
    - Linux: `libwebkit2gtk-4.1-dev build-essential curl wget file libxdo-dev libssl-dev libayatana-appindicator3-dev librsvg2-dev` (the Tauri prerequisites).
    - Rust >= 1.94 through rustup, and Node per `.nvmrc`.
  - Quick start: `npm install`, `npm start`, `npm run build`.
  - Scripts table and project structure.
  - A "Rename the template" checklist: productName, identifier, Cargo package/lib names, package.json name, icons and updater endpoint.
  - Troubleshooting: if the window is blank on Linux or WSLg, try `WEBKIT_DISABLE_DMABUF_RENDERER=1`.
- **docs/ARCHITECTURE.md:**
  - A flow diagram: React -> NativeBridge -> invoke -> command -> repository -> SQLite, with events flowing back.
  - The security model: CSP, capabilities, and the app-command ACL.
  - The "Add a native method" recipe:
    1. Define the DTOs in Rust with `#[derive(TS)] #[ts(export)]` and run `npm run bindings`.
    2. Write `#[tauri::command] async fn` in `src-tauri/src/commands/<domain>.rs`.
    3. Register it in `generate_handler!` and in `AppManifest::commands` (`build.rs`).
    4. Grant `allow-<kebab-name>` in `capabilities/default.json`.
    5. Add the method to `NativeBridge`, then implement it in `tauri-bridge.ts` and `memory-bridge.ts`.
    6. Add a Rust unit test, a `mockIPC` contract test and a component test.
- **docs/RELEASING.md:**
  - The release flow and repo setup.
  - A secrets table:
    - updater: `TAURI_SIGNING_PRIVATE_KEY`, `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`
    - macOS signing: `APPLE_CERTIFICATE`, `APPLE_CERTIFICATE_PASSWORD`, `APPLE_SIGNING_IDENTITY`
    - macOS notarization: `APPLE_API_ISSUER`, `APPLE_API_KEY`, `APPLE_API_KEY_PATH`, or `APPLE_ID`, `APPLE_PASSWORD`, `APPLE_TEAM_ID`
    - Windows signing: the `AZURE_*` secrets
    - optional: `RELEASE_TOKEN`
  - Enabling auto-updates: run `npm run tauri signer generate -- -w ~/.tauri/<app>.key`, paste the pubkey and endpoint into `tauri.updater.conf.json`, and add the secrets.
  - Prerelease rules.
  - Recovery: delete the draft release and tag, close the PR, and dispatch again.

## Workstreams for implementing agents

WS0 blocks everything else. WS1, WS2 and WS3 can then run in parallel, and WS4 comes last. The Bridge contract above is the interface between WS1 and WS2.

- **WS0 Scaffold:**
  - `git init`, package.json, all configs, and a minimal `src-tauri` with no commands.
  - `app-icon.svg` plus `npm run icons`, and a placeholder React page.
  - Done when `npm start` opens a window and `npm run build` produces Linux bundles locally.
- **WS1 Native core:**
  - error, state, db, items, commands and events
  - plugins, the build.rs ACL and capabilities
  - committed ts-rs bindings and Rust tests
- **WS2 Frontend:**
  - the bridge, landing page, items feature, services, styles and tests
  - Can start on MemoryBridge with hand-written types that match the contract, then switch to `generated/`.
- **WS3 CI/CD:** `scripts/version.mjs`, `ci.yml`, `build-app.yml`, `release.yml` and `dependabot.yml`.
- **WS4 Docs and final pass:** README, ARCHITECTURE, RELEASING and LICENSE, then the full verification below.

Conventions for every agent:

- **Verify, don't guess.** Check any API not marked verified here against the docs for the installed version.
- **Ask before** reading inside `node_modules/` or running git history commands.
- **Commits:** author is `"$(git config user.name) <$(git config user.email)>"`. No Co-Authored-By trailer or other AI attribution in commits or PRs.
- **Subagents:** if you spawn any, use the haiku model (user preference).
- **Style:** no emojis or em-dashes in code, docs or commit messages.
- **Lockfile:** generate `package-lock.json` from a clean state (`rm -rf node_modules package-lock.json && npm install`) so the optional native bindings for every OS (`@tauri-apps/cli-*`, rolldown) are recorded. CI uses `npm ci`.

## Verification

Local checks (WSL2 Ubuntu):

1. **Toolchain.** Run `rustup update stable && rustup default stable`, because the local rustc is 1.53 and the MSRV is 1.94. Install the Linux prerequisites. The local Node 22.23.4 satisfies `engines`.
2. **Full check.** `npm ci && npm run check` must pass prettier, eslint, tsc, vitest, clippy and cargo test.
3. **Bindings.** After `npm run bindings`, `git status --porcelain app/bridge/generated` prints nothing.
4. **Browser preview.** Run `npm run web:dev` and open http://localhost:1420. The landing page shows "Browser preview" and CRUD works in memory.
5. **Native app.** Run `npm start`; the window opens under WSLg.
   - The landing page shows the real version, linux/x86_64 and Tauri 2.13.x.
   - Create, edit, toggle and delete items.
   - After a restart, items persist in `~/.local/share/com.example.tauritemplate/app.db`.
   - A second launch focuses the first window.
   - HMR works, and the devtools console shows no CSP violations.
6. **Installers.** `npm run build` produces deb, rpm and AppImage under `src-tauri/target/release/bundle/`.
   - Run the AppImage and repeat the step 5 smoke test.
   - If AppImage bundling fails under WSL (FUSE), check with `npm run build -- --bundles deb` and leave AppImage to CI.
7. **Required tests:**
   - Rust:
     - migrations on a fresh DB, and idempotent
     - the CRUD round trip and patch semantics
     - NotFound and validation errors
     - error serialization shape
     - persistence across reopen (tempfile)
   - TS:
     - MemoryBridge parity with the Rust behavior
     - a TauriBridge `mockIPC` contract test asserting the command names and arg shapes of all six commands
     - the ItemsPanel flows
     - Landing rendering the app info
     - `toBridgeError` normalization

On GitHub, after pushing to a repo:

8. CI is green on all three OSes for a PR.
9. Dispatching "Build app" produces artifacts: a universal macOS dmg/app, Windows msi and nsis, and Linux deb, rpm and AppImage.
10. Dispatching "Release" with `bump=patch`:
    - The PR `release/v0.1.1` opens with CI checks.
    - Tag `v0.1.1` is pushed.
    - The draft release fills up and is then published.
11. **Updater**, once keys are configured:
    1. Install v0.1.1.
    2. Release v0.1.2.
    3. The banner appears. Install and relaunch, and the app shows v0.1.2.

macOS and Windows builds are verified only in CI, because neither can be built on this WSL machine.

## Handover prompt (give to each implementing agent; set the workstream line)

```
You are implementing a production-ready Tauri v2 + React desktop app template in /root/tauri-template.

Read /root/tauri-template/PLAN.md in full before doing anything. It is the source of truth for the
layout, verified package versions, the native bridge contract (commands, DTOs, events, error shape),
the CI/CD design and the verification steps. Do not change its decisions or version constraints
(TypeScript ~6.0.3, no eslint-plugin-react, no rusqlite_migration, no tauri-specta, Tauri 2.x)
without asking the user.

Your workstream: <WS0 Scaffold | WS1 Native core | WS2 Frontend | WS3 CI/CD | WS4 Docs and final pass | ALL, in order WS0, then WS1/WS2/WS3, then WS4>
- WS0 must be committed before WS1 to WS3 start. If /root/tauri-template has no package.json or
  src-tauri/ yet and you are not WS0, stop and report.
- Stay within your workstream's files. If you need a change to the bridge contract, do not change it
  on your own: stop and report.
- When workstreams run in parallel, each agent works in its own git worktree and branch created from
  the WS0 commit. Merge in the order WS1, WS2, WS3, then WS4.

Rules:
- Check any API, flag or version that PLAN.md does not mark as verified against the docs for the
  installed version before you use it. Do not guess.
- Ask before reading anything inside node_modules/, and before running git history commands
  (git log, git blame).
- The local Rust is 1.53, so first run: rustup update stable && rustup default stable. Install any
  missing Linux prerequisites listed in PLAN.md.
- Commit with --author="$(git config user.name) <$(git config user.email)>". Add no Co-Authored-By
  trailer or any other AI attribution to commits or PR descriptions.
- No emojis or em-dashes in code, docs or commit messages.
- If you spawn subagents, use the haiku model.

You are done when your workstream's items from PLAN.md exist, `npm run check` passes (once WS0 is in),
and the matching Verification steps in PLAN.md pass. Report what you verified, include command output
for any failure, and list anything you skipped.
```

## Status

Implementation of WS0 to WS4 is complete on `main`. Commits: d251b2c (WS0 scaffold), 34b99a3 (WS1 native core), 8e4e920 (WS2 frontend), aa9c0ac (WS3 CI/CD), 696b95c (stop tracking generated permission files), 528eb39 (docs and `npm run build:windows`).

Verified in the `tauri-env:noble` container (Ubuntu 24.04, WebKitGTK 4.1, Rust 1.100.1, Node 22.23.4):

- `npm run check` passes: Prettier, cargo fmt, ESLint, clippy with `-D warnings`, typecheck, Vitest (33 tests) and `cargo test` (30 tests).
- The committed bindings in `app/bridge/generated` match the Rust DTOs.
- `npm run build` produces the deb, rpm and AppImage bundles.
- `npm start` builds, launches the app and runs for three minutes without a crash.
- The browser preview serves at http://localhost:1420.

Not verified: how the native window looks, the GitHub Actions workflows (there is no remote yet), the Windows and macOS builds (`npm run build:windows` must run on Windows), the updater end to end, and code signing.
