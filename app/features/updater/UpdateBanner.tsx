import { useMutation } from '@tanstack/react-query';

import { toBridgeError, useBridge } from '@/bridge';
import { Button } from '@/components/Button';

import styles from './UpdateBanner.module.css';
import { useUpdateCheck } from './useUpdateCheck';

/** Shows a banner when the startup check found a newer version. Renders nothing otherwise. */
export function UpdateBanner() {
  const bridge = useBridge();
  const { data: update } = useUpdateCheck(false);
  const install = useMutation({
    mutationFn: () => bridge.updater.installAndRestart(),
  });

  if (!update) {
    return null;
  }

  return (
    <aside className={styles.banner} aria-label="Update available">
      <p className={styles.message}>
        Version {update.version} is available. You are on version {update.currentVersion}.
      </p>
      <Button size="small" disabled={install.isPending} onClick={() => install.mutate()}>
        {install.isPending ? 'Installing...' : 'Install and restart'}
      </Button>
      {install.isError ? (
        <p role="alert" className={styles.error}>
          {toBridgeError(install.error).message}
        </p>
      ) : null}
    </aside>
  );
}
