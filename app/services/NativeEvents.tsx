import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';

import { useBridge } from '@/bridge';
import { ITEMS_QUERY_KEY } from '@/features/items/useItems';

/**
 * Keeps every window in sync: refetches items whenever the backend reports a change made
 * anywhere, including from another window. Renders nothing.
 */
export function NativeEvents() {
  const bridge = useBridge();
  const queryClient = useQueryClient();

  useEffect(
    () =>
      bridge.items.onChanged(() => {
        void queryClient.invalidateQueries({ queryKey: ITEMS_QUERY_KEY });
      }),
    [bridge, queryClient],
  );

  return null;
}
