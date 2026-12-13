import { useId, useState, type FormEvent } from 'react';

import { toBridgeError, type Item } from '@/bridge';
import { Button } from '@/components/Button';

import styles from './ItemRow.module.css';
import { useDeleteItem, useUpdateItem } from './useItems';

interface ItemRowProps {
  item: Item;
}

export function ItemRow({ item }: ItemRowProps) {
  const updateItem = useUpdateItem();
  const deleteItem = useDeleteItem();
  const [editing, setEditing] = useState(false);
  const [draftTitle, setDraftTitle] = useState(item.title);
  const [draftNotes, setDraftNotes] = useState(item.notes);
  const titleInputId = useId();
  const notesInputId = useId();
  const busy = updateItem.isPending || deleteItem.isPending;

  const failedMutation = [updateItem, deleteItem].find((mutation) => mutation.isError);
  const errorMessage = failedMutation ? toBridgeError(failedMutation.error).message : null;

  const startEditing = () => {
    setDraftTitle(item.title);
    setDraftNotes(item.notes);
    setEditing(true);
  };

  const handleSave = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    updateItem.mutate(
      { id: item.id, patch: { title: draftTitle, notes: draftNotes } },
      { onSuccess: () => setEditing(false) },
    );
  };

  if (editing) {
    return (
      <li className={styles.item}>
        <form className={styles.editForm} onSubmit={handleSave} aria-label={`Edit ${item.title}`}>
          <label htmlFor={titleInputId} className={styles.label}>
            Title
          </label>
          <input
            id={titleInputId}
            className={styles.input}
            value={draftTitle}
            required
            onChange={(event) => setDraftTitle(event.target.value)}
          />
          <label htmlFor={notesInputId} className={styles.label}>
            Notes
          </label>
          <textarea
            id={notesInputId}
            className={styles.textarea}
            rows={3}
            value={draftNotes}
            onChange={(event) => setDraftNotes(event.target.value)}
          />
          <div className={styles.actions}>
            <Button type="submit" size="small" disabled={busy || !draftTitle.trim()}>
              Save
            </Button>
            <Button
              variant="secondary"
              size="small"
              disabled={busy}
              onClick={() => setEditing(false)}
            >
              Cancel
            </Button>
          </div>
          {errorMessage ? (
            <p role="alert" className={styles.error}>
              {errorMessage}
            </p>
          ) : null}
        </form>
      </li>
    );
  }

  return (
    <li className={styles.item}>
      <div className={styles.row}>
        <label className={styles.check}>
          <input
            type="checkbox"
            className={styles.checkbox}
            checked={item.done}
            disabled={busy}
            onChange={() => updateItem.mutate({ id: item.id, patch: { done: !item.done } })}
          />
          <span className={item.done ? styles.done : undefined}>{item.title}</span>
        </label>
        <div className={styles.actions}>
          <Button variant="secondary" size="small" disabled={busy} onClick={startEditing}>
            Edit
          </Button>
          <Button
            variant="danger"
            size="small"
            disabled={busy}
            onClick={() => deleteItem.mutate(item.id)}
          >
            Delete
          </Button>
        </div>
      </div>
      {item.notes ? <p className={styles.notes}>{item.notes}</p> : null}
      {errorMessage ? (
        <p role="alert" className={styles.error}>
          {errorMessage}
        </p>
      ) : null}
    </li>
  );
}
