import { useState, type FormEvent } from 'react';

import { toBridgeError } from '@/bridge';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';

import { ItemRow } from './ItemRow';
import styles from './ItemsPanel.module.css';
import { useCreateItem, useItems } from './useItems';

export function ItemsPanel() {
  const items = useItems();
  const createItem = useCreateItem();
  const [title, setTitle] = useState('');
  const trimmedTitle = title.trim();

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!trimmedTitle) {
      return;
    }
    createItem.mutate({ title: trimmedTitle }, { onSuccess: () => setTitle('') });
  };

  return (
    <Card className={styles.panel}>
      <div className={styles.header}>
        <h2>Items</h2>
        <p className={styles.muted}>Saved in a local SQLite database.</p>
      </div>

      <form className={styles.form} onSubmit={handleSubmit}>
        <label htmlFor="new-item-title" className={styles.label}>
          New item
        </label>
        <div className={styles.formRow}>
          <input
            id="new-item-title"
            className={styles.input}
            value={title}
            placeholder="What needs doing?"
            onChange={(event) => setTitle(event.target.value)}
          />
          <Button type="submit" disabled={!trimmedTitle || createItem.isPending}>
            Add item
          </Button>
        </div>
      </form>

      {createItem.isError ? (
        <p role="alert" className={styles.error}>
          {toBridgeError(createItem.error).message}
        </p>
      ) : null}

      {items.isPending ? (
        <p role="status" className={styles.muted}>
          Loading items...
        </p>
      ) : null}

      {items.isError ? (
        <p role="alert" className={styles.error}>
          Could not load items: {toBridgeError(items.error).message}
        </p>
      ) : null}

      {items.isSuccess && items.data.length === 0 ? (
        <p className={styles.muted}>No items yet. Add your first one above.</p>
      ) : null}

      {items.isSuccess && items.data.length > 0 ? (
        <ul className={styles.list} aria-label="Items">
          {items.data.map((item) => (
            <ItemRow key={item.id} item={item} />
          ))}
        </ul>
      ) : null}
    </Card>
  );
}
