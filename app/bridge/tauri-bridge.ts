import { invoke } from '@tauri-apps/api/core';
import { listen, type UnlistenFn } from '@tauri-apps/api/event';
import { error as logError, info, warn } from '@tauri-apps/plugin-log';
import { openUrl } from '@tauri-apps/plugin-opener';
import { relaunch } from '@tauri-apps/plugin-process';
import { check as checkForUpdate, type Update } from '@tauri-apps/plugin-updater';

import { BridgeError, toBridgeError } from './errors';
import type {
  AppInfo,
  Item,
  ItemPatch,
  ItemsChanged,
  NativeBridge,
  NewItem,
  UpdateInfo,
} from './types';

/** Emitted to every window after each successful item mutation (see src-tauri/src/events.rs). */
export const ITEMS_CHANGED_EVENT = 'items:changed';

/** Runs a Tauri call and rethrows any failure as a BridgeError. */
async function call<T>(request: Promise<T>): Promise<T> {
  try {
    return await request;
  } catch (error) {
    throw toBridgeError(error);
  }
}

function toUpdateInfo(update: Update): UpdateInfo {
  return {
    version: update.version,
    currentVersion: update.currentVersion,
    date: update.date ?? null,
    body: update.body ?? null,
  };
}

function subscribeToItemsChanged(listener: (change: ItemsChanged) => void): () => void {
  let subscribed = true;
  let unlisten: UnlistenFn | undefined;

  listen<ItemsChanged>(ITEMS_CHANGED_EVENT, (event) => {
    if (subscribed) {
      listener(event.payload);
    }
  })
    .then((stop) => {
      // The caller may have unsubscribed before the listener finished registering.
      if (subscribed) {
        unlisten = stop;
      } else {
        stop();
      }
    })
    .catch((error: unknown) => {
      void warn(`Could not subscribe to ${ITEMS_CHANGED_EVENT}: ${toBridgeError(error).message}`);
    });

  return () => {
    subscribed = false;
    unlisten?.();
    unlisten = undefined;
  };
}

/** Native implementation. Each method maps to one command in src-tauri/src/commands. */
export class TauriBridge implements NativeBridge {
  readonly runtime = 'tauri';

  /** The update returned by the last check. The install step needs the plugin handle, not the info. */
  private pendingUpdate: Update | null = null;

  readonly app = {
    info: (): Promise<AppInfo> => call(invoke<AppInfo>('app_info')),
  };

  readonly items = {
    list: (): Promise<Item[]> => call(invoke<Item[]>('items_list')),
    get: (id: string): Promise<Item> => call(invoke<Item>('items_get', { id })),
    create: (input: NewItem): Promise<Item> => call(invoke<Item>('items_create', { input })),
    update: (id: string, patch: ItemPatch): Promise<Item> =>
      call(invoke<Item>('items_update', { id, patch })),
    remove: async (id: string): Promise<void> => {
      await call(invoke<null>('items_delete', { id }));
    },
    onChanged: (listener: (change: ItemsChanged) => void): (() => void) =>
      subscribeToItemsChanged(listener),
  };

  readonly system = {
    openExternal: (url: string): Promise<void> => call(openUrl(url)),
  };

  readonly updater = {
    check: async (): Promise<UpdateInfo | null> => {
      try {
        const update = await checkForUpdate();
        this.pendingUpdate = update;
        return update ? toUpdateInfo(update) : null;
      } catch (error) {
        // Checks run in the background, so a failed check must never block the app.
        this.pendingUpdate = null;
        void warn(`Update check failed: ${toBridgeError(error).message}`);
        return null;
      }
    },
    installAndRestart: async (): Promise<void> => {
      const update = this.pendingUpdate;
      if (!update) {
        throw new BridgeError(
          'internal',
          'No update is ready to install. Check for updates first.',
        );
      }
      try {
        await update.downloadAndInstall();
        await relaunch();
      } catch (error) {
        throw toBridgeError(error);
      }
    },
  };

  readonly log = {
    info: (message: string): void => {
      void info(message);
    },
    warn: (message: string): void => {
      void warn(message);
    },
    error: (message: string): void => {
      void logError(message);
    },
  };
}
