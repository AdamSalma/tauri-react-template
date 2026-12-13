import type { ReactNode } from 'react';

import type { NativeBridge } from './types';
import { BridgeContext } from './use-bridge';

interface BridgeProviderProps {
  bridge: NativeBridge;
  children: ReactNode;
}

/** Makes one bridge available to every component below it. */
export function BridgeProvider({ bridge, children }: BridgeProviderProps) {
  return <BridgeContext.Provider value={bridge}>{children}</BridgeContext.Provider>;
}
