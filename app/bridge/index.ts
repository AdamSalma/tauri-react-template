import { isTauri } from '@tauri-apps/api/core';

import { MemoryBridge, PREVIEW_SEED } from './memory-bridge';
import { TauriBridge } from './tauri-bridge';
import type { NativeBridge } from './types';

export { BridgeProvider } from './context';
export { BridgeError, toBridgeError, type BridgeErrorKind } from './errors';
export type {
  AppInfo,
  ChangeKind,
  Item,
  ItemPatch,
  ItemsChanged,
  NativeBridge,
  NewItem,
  RuntimeKind,
  UpdateInfo,
} from './types';
export { useBridge } from './use-bridge';

/** The native bridge inside Tauri, and the in-memory bridge in a plain browser. */
export function createBridge(): NativeBridge {
  return isTauri() ? new TauriBridge() : new MemoryBridge(PREVIEW_SEED);
}
