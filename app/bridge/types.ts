import type { AppInfo } from './generated/AppInfo';
import type { ChangeKind } from './generated/ChangeKind';
import type { Item } from './generated/Item';
import type { ItemPatch } from './generated/ItemPatch';
import type { ItemsChanged } from './generated/ItemsChanged';
import type { NewItem } from './generated/NewItem';

export type { AppInfo, ChangeKind, Item, ItemPatch, ItemsChanged, NewItem };

/** `tauri` inside the native app, `memory` for the browser preview and tests. */
export type RuntimeKind = 'tauri' | 'memory';

/** An update found by the updater plugin. Fields mirror the plugin's Update object. */
export interface UpdateInfo {
  version: string;
  currentVersion: string;
  date: string | null;
  body: string | null;
}

/** The only native surface that React code may use. Feature code depends on this, never on Tauri. */
export interface NativeBridge {
  readonly runtime: RuntimeKind;
  readonly app: {
    info(): Promise<AppInfo>;
  };
  readonly items: {
    list(): Promise<Item[]>;
    get(id: string): Promise<Item>;
    create(input: NewItem): Promise<Item>;
    update(id: string, patch: ItemPatch): Promise<Item>;
    remove(id: string): Promise<void>;
    /** Subscribes to item changes made in any window. Returns an unsubscribe function. */
    onChanged(listener: (change: ItemsChanged) => void): () => void;
  };
  readonly system: {
    openExternal(url: string): Promise<void>;
  };
  readonly updater: {
    /** Resolves to the available update, or null when there is none or checks are unavailable. */
    check(): Promise<UpdateInfo | null>;
    installAndRestart(): Promise<void>;
  };
  readonly log: {
    info(message: string): void;
    warn(message: string): void;
    error(message: string): void;
  };
}
