import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, type RenderResult } from '@testing-library/react';
import type { ReactElement, ReactNode } from 'react';

import { BridgeProvider, type NativeBridge } from '@/bridge';
import { MemoryBridge, type MemorySeedItem } from '@/bridge/memory-bridge';

export function createTestQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
}

export interface RenderWithBridgeOptions {
  bridge?: NativeBridge;
  seed?: readonly MemorySeedItem[];
  queryClient?: QueryClient;
}

export interface RenderWithBridgeResult extends RenderResult {
  bridge: NativeBridge;
  queryClient: QueryClient;
}

/** Renders with the real providers and the in-memory bridge. Contexts are never mocked. */
export function renderWithBridge(
  ui: ReactElement,
  options: RenderWithBridgeOptions = {},
): RenderWithBridgeResult {
  const bridge = options.bridge ?? new MemoryBridge(options.seed);
  const queryClient = options.queryClient ?? createTestQueryClient();

  function Providers({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={queryClient}>
        <BridgeProvider bridge={bridge}>{children}</BridgeProvider>
      </QueryClientProvider>
    );
  }

  const result = render(ui, { wrapper: Providers });
  return { ...result, bridge, queryClient };
}
