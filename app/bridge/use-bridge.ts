import { createContext, useContext } from 'react';

import type { NativeBridge } from './types';

/** Holds the active bridge. Components reach native code through useBridge, never through Tauri. */
export const BridgeContext = createContext<NativeBridge | null>(null);

export function useBridge(): NativeBridge {
  const bridge = useContext(BridgeContext);
  if (!bridge) {
    throw new Error('useBridge must be used inside a BridgeProvider.');
  }
  return bridge;
}
