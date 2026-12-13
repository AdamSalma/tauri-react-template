import { Card } from '@/components/Card';

import styles from './GetStartedCards.module.css';

const STEPS = [
  {
    title: 'Edit the UI',
    body: 'Change app/App.tsx and the files in app/features. Changes hot reload in the native window.',
  },
  {
    title: 'Add a native command',
    body: 'Follow the recipe in docs/ARCHITECTURE.md: a Rust command, its permission, then one bridge method.',
  },
  {
    title: 'Ship a release',
    body: 'Run the Release workflow, then follow docs/RELEASING.md to set up signing and auto-updates.',
  },
] as const;

export function GetStartedCards() {
  return (
    <section aria-labelledby="get-started-heading" className={styles.section}>
      <h2 id="get-started-heading" className={styles.heading}>
        Get started
      </h2>
      <div className={styles.grid}>
        {STEPS.map((step) => (
          <Card key={step.title}>
            <h3 className={styles.cardTitle}>{step.title}</h3>
            <p className={styles.cardBody}>{step.body}</p>
          </Card>
        ))}
      </div>
    </section>
  );
}
