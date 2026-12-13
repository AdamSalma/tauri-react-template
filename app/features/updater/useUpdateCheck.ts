import { useQuery } from '@tanstack/react-query';

import { useBridge } from '@/bridge';

export const UPDATE_CHECK_QUERY_KEY = ['updater', 'check'] as const;

/**
 * Runs the update check and keeps the result for the whole session. Pass `enabled: false` to read
 * the cached result without starting a new check.
 */
export function useUpdateCheck(enabled: boolean) {
  const bridge = useBridge();
  return useQuery({
    queryKey: UPDATE_CHECK_QUERY_KEY,
    queryFn: () => bridge.updater.check(),
    enabled,
    staleTime: Infinity,
    gcTime: Infinity,
    refetchOnWindowFocus: false,
  });
}
