# Architecture

This template separates the React UI from the native shell. React never talks to Tauri directly. It talks to one interface, `NativeBridge`, and two implementations decide where the call goes.

## Flow

```
React components              app/features, app/components
      | useBridge() -> NativeBridge (app/bridge/types.ts)
      v
TauriBridge (native)          app/bridge/tauri-bridge.ts
MemoryBridge (preview, tests) app/bridge/memory-bridge.ts
      | invoke("items_create", { input })
      v
Tauri command                 src-tauri/src/commands/items.rs
      | validate, then ItemRepository
      v
SqliteItemRepository          src-tauri/src/items/sqlite.rs
      v
SQLite file in the app data directory

Events flow back the other way:
SqliteItemRepository -> command -> emit "items:changed" to every window
      -> NativeEvents (app/services/NativeEvents.tsx) -> TanStack Query invalidation
```

Each layer has one job:

- **Components** render state and call hooks such as `useItems()` and `useCreateItem()`. They never import `@tauri-apps/*`. An ESLint rule enforces this outside `app/bridge`.
- **Bridge** turns a method call into a command call, or into an in-memory operation, and maps failures to `BridgeError`.
- **Commands** are thin async functions. They validate the input, call the repository, emit the change event and return.
- **Repository** is a trait (`ItemRepository`). The SQLite implementation is one of its implementations, which keeps the commands independent of storage.

## Bridge contract

Each command name matches its Rust function name. Arguments are camelCase in JavaScript.

| Command        | Arguments                  | Returns                |
| -------------- | -------------------------- | ---------------------- |
| `app_info`     | none                       | `AppInfo`              |
| `items_list`   | none                       | `Item[]`, newest first |
| `items_get`    | `{ id }`                   | `Item`                 |
| `items_create` | `{ input: NewItem }`       | `Item`                 |
| `items_update` | `{ id, patch: ItemPatch }` | `Item`                 |
| `items_delete` | `{ id }`                   | `null`                 |

- **Event:** `items:changed` carries `{ kind: "created" | "updated" | "deleted", id }`. It is emitted to all windows after each successful mutation.
- **Errors:** Rust returns `{ kind, message }`. `kind` is one of `validation`, `notFound`, `storage`, `io` or `internal`. `toBridgeError` in `app/bridge/errors.ts` turns that shape, plain strings and `Error` objects into a `BridgeError`.
- **DTOs:** the types in `app/bridge/generated/` are written by ts-rs from the Rust structs. Run `npm run bindings` after changing them. CI fails if the committed files are out of date.

## Data

- The database is `app.db` in the OS app data directory. On Linux that is `~/.local/share/com.example.tauritemplate/app.db`.
- Pragmas: `journal_mode = WAL`, `foreign_keys = ON` and `busy_timeout = 5000`.
- Migrations are an append-only list in `src-tauri/src/db/migrations.rs`. Each migration runs in one transaction, and `PRAGMA user_version` records the version. Never edit a migration that has shipped. Add a new one instead.
- IDs are UUID v7 strings. Timestamps are epoch milliseconds.
- Validation: the title is trimmed and must be 1 to 200 characters. Notes may be at most 10,000 characters. `MemoryBridge` uses the same limits and counts characters the same way.

## Security model

**Content Security Policy** (`src-tauri/tauri.conf.json`)

- `security.csp` applies to release builds: `default-src 'self'` with only the IPC origins, `img-src` for local and asset URLs, and `style-src 'unsafe-inline'`. No remote origins are allowed.
- `security.devCsp` applies to `tauri dev`. It adds the Vite dev WebSocket and `script-src 'unsafe-inline'` for the inline script that `@vitejs/plugin-react` injects for React Refresh. Release builds never use it.

**Capabilities** (`src-tauri/capabilities/default.json`)

- The capability applies only to the `main` window.
- It grants the core, log, opener, updater and process permissions, plus each app command by name.

**App commands are denied by default.** `src-tauri/build.rs` lists every command in the app manifest, so Tauri generates an `allow-` and a `deny-` permission for each. A command runs only if the capability grants its `allow-` permission. Add a grant only when the window needs it.

**Links** open in the system browser. `ExternalLink` calls `bridge.system.openExternal`, which uses the opener plugin with http, https, mailto and tel only.

## Add a native method

1. **Define the DTOs in Rust.** Derive `Serialize`, `Deserialize` and `TS`, with `#[serde(rename_all = "camelCase")]` and `#[ts(export)]`. Run `npm run bindings` to write the TypeScript types.
2. **Write the command** as a `#[tauri::command] async fn` in `src-tauri/src/commands/<domain>.rs`. Keep it thin: validate, call the repository or state, emit any event, return.
3. **Register it** in `tauri::generate_handler!` in `src-tauri/src/lib.rs`, and add its name to `AppManifest::commands` in `src-tauri/build.rs`.
4. **Grant it** in `src-tauri/capabilities/default.json` as `allow-<kebab-name>`.
5. **Expose it on the bridge.** Add the method to `NativeBridge` in `app/bridge/types.ts`. Implement it in `TauriBridge` (`tauri-bridge.ts`) and in `MemoryBridge` (`memory-bridge.ts`), using the same validation and error kinds.
6. **Test it.** Add a Rust unit test next to the code. Add a `mockIPC` contract test in `app/bridge/__tests__/tauri-bridge.test.ts` that checks the command name and argument shape. Add a component test that renders the feature with `renderWithBridge`.

## Tests

- `npm run test:rust` runs the Rust tests: migrations on a fresh and an existing database, CRUD and patch semantics, NotFound and validation errors, error serialization, and persistence across reopening.
- `npm run test:web` runs Vitest with jsdom: the memory bridge's parity rules, the Tauri command contract, error normalization, and the component flows.
- Tests use the real providers. Contexts are not mocked.
