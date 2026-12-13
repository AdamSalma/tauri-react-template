import { ExternalLink } from '@/components/ExternalLink';
import { ItemsPanel } from '@/features/items/ItemsPanel';

import { GetStartedCards } from './GetStartedCards';
import { Hero } from './Hero';
import styles from './Landing.module.css';

export function Landing() {
  return (
    <div className={styles.page}>
      <Hero />
      <main className={styles.content}>
        <GetStartedCards />
        <ItemsPanel />
      </main>
      <footer className={styles.footer}>
        <ExternalLink href="https://v2.tauri.app/">Tauri documentation</ExternalLink>
      </footer>
    </div>
  );
}
