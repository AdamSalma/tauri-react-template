import { useBridge } from '@/bridge';

import styles from './Hero.module.css';
import { useAppInfo } from './useAppInfo';

export function Hero() {
  const bridge = useBridge();
  const { data: info } = useAppInfo();
  const isNative = bridge.runtime === 'tauri';

  return (
    <header className={styles.hero}>
      <img className={styles.logo} src="/logo.svg" alt="" width={72} height={72} />
      <h1 className={styles.title}>Hello, World</h1>
      <p className={styles.tagline}>
        A production-ready desktop app template built with Tauri v2 and React.
      </p>
      <ul className={styles.chips} aria-label="App details">
        {info ? <li className={styles.chip}>Version {info.version}</li> : null}
        {info && isNative ? (
          <li className={styles.chip}>
            {info.os}/{info.arch}
          </li>
        ) : null}
        {info && isNative ? <li className={styles.chip}>Tauri {info.tauriVersion}</li> : null}
        <li className={[styles.chip, styles.badge].join(' ')}>
          {isNative ? 'Native' : 'Browser preview'}
        </li>
      </ul>
    </header>
  );
}
