import { useQuery } from '@tanstack/react-query';

import { useBridge } from '@/bridge';

export const APP_INFO_QUERY_KEY = ['app', 'info'] as const;

/** App version, platform and runtime details. They do not change while the app runs. */
export function useAppInfo() {
  const bridge = useBridge();
  return useQuery({
    queryKey: APP_INFO_QUERY_KEY,
    queryFn: () => bridge.app.info(),
    staleTime: Infinity,
  });
}
