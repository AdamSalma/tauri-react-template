import { useBridge } from '@/bridge';
import { useUpdateCheck } from '@/features/updater/useUpdateCheck';

/**
 * Starts the update check once at launch. It runs only in the native app and only in production
 * builds, so development never reaches a release endpoint. Renders nothing.
 */
export function Updater() {
  const bridge = useBridge();
  useUpdateCheck(bridge.runtime === 'tauri' && import.meta.env.PROD);
  return null;
}
