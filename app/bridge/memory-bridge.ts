import { BridgeError } from './errors';
import type {
  AppInfo,
  Item,
  ItemPatch,
  ItemsChanged,
  NativeBridge,
  NewItem,
  UpdateInfo,
} from './types';

/** Same limits as src-tauri/src/items/validate.rs. */
export const TITLE_MAX_CHARS = 200;
export const NOTES_MAX_CHARS = 10_000;

export interface MemorySeedItem {
  title: string;
  notes?: string;
  done?: boolean;
}

/** Items shown by the browser preview so the list is not empty on first load. */
export const PREVIEW_SEED: readonly MemorySeedItem[] = [
  { title: 'Try the items panel', notes: 'Add, edit, toggle or delete an item.' },
  { title: 'Change the UI', notes: 'Edit app/features/landing to make it yours.' },
  { title: 'Add a native command', notes: 'See docs/ARCHITECTURE.md.', done: true },
];

/** Counts Unicode code points, matching Rust's `chars().count()`. */
function codePointLength(value: string): number {
  return [...value].length;
}

function validateTitle(raw: string): string {
  const title = raw.trim();
  const length = codePointLength(title);
  if (length === 0) {
    throw new BridgeError('validation', 'title must not be empty');
  }
  if (length > TITLE_MAX_CHARS) {
    throw new BridgeError('validation', `title must be at most ${TITLE_MAX_CHARS} characters`);
  }
  return title;
}

function validateNotes(notes: string): string {
  if (codePointLength(notes) > NOTES_MAX_CHARS) {
    throw new BridgeError('validation', `notes must be at most ${NOTES_MAX_CHARS} characters`);
  }
  return notes;
}

/** Newest first, ties broken by id descending, as the SQLite query orders them. */
function compareNewestFirst(a: Item, b: Item): number {
  if (a.createdAt !== b.createdAt) {
    return b.createdAt - a.createdAt;
  }
  if (a.id === b.id) {
    return 0;
  }
  return a.id < b.id ? 1 : -1;
}

/**
 * Runs `work` and returns a promise for its result. A synchronous throw becomes a rejection,
 * which matches how the native bridge reports failures.
 */
function settle<T>(work: () => T): Promise<T> {
  return new Promise<T>((resolve) => {
    resolve(work());
  });
}

/**
 * In-memory implementation for the browser preview and component tests. It follows the same
 * validation, ordering, patch and error rules as the Rust repository.
 */
export class MemoryBridge implements NativeBridge {
  readonly runtime = 'memory';

  private records: Item[] = [];
  private readonly listeners = new Set<(change: ItemsChanged) => void>();

  constructor(seed: readonly MemorySeedItem[] = []) {
    const base = Date.now() - seed.length * 1000;
    seed.forEach((entry, index) => {
      const timestamp = base + index * 1000;
      this.records.push({
        id: crypto.randomUUID(),
        title: validateTitle(entry.title),
        notes: entry.notes === undefined ? '' : validateNotes(entry.notes),
        done: entry.done ?? false,
        createdAt: timestamp,
        updatedAt: timestamp,
      });
    });
  }

  readonly app = {
    info: (): Promise<AppInfo> =>
      settle(() => ({
        name: 'Tauri Template',
        version: __APP_VERSION__,
        tauriVersion: 'browser preview',
        os: 'browser',
        arch: 'n/a',
        debug: import.meta.env.DEV,
      })),
  };

  readonly items = {
    list: (): Promise<Item[]> =>
      settle(() => [...this.records].sort(compareNewestFirst).map((item) => ({ ...item }))),

    get: (id: string): Promise<Item> => settle(() => ({ ...this.findOrThrow(id) })),

    create: (input: NewItem): Promise<Item> =>
      settle(() => {
        const title = validateTitle(input.title);
        const notes = input.notes === undefined ? '' : validateNotes(input.notes);
        const now = Date.now();
        const item: Item = {
          id: crypto.randomUUID(),
          title,
          notes,
          done: false,
          createdAt: now,
          updatedAt: now,
        };
        this.records.push(item);
        this.emit({ kind: 'created', id: item.id });
        return { ...item };
      }),

    update: (id: string, patch: ItemPatch): Promise<Item> =>
      settle(() => {
        // Validate before the lookup, as the Rust command does.
        const title = patch.title === undefined ? undefined : validateTitle(patch.title);
        const notes = patch.notes === undefined ? undefined : validateNotes(patch.notes);
        const current = this.findOrThrow(id);
        const updated: Item = {
          ...current,
          title: title ?? current.title,
          notes: notes ?? current.notes,
          done: patch.done ?? current.done,
          // Always move updatedAt forward, even when two writes share a millisecond.
          updatedAt: Math.max(Date.now(), current.updatedAt + 1),
        };
        this.records = this.records.map((record) => (record.id === id ? updated : record));
        this.emit({ kind: 'updated', id });
        return { ...updated };
      }),

    remove: (id: string): Promise<void> =>
      settle(() => {
        this.findOrThrow(id);
        this.records = this.records.filter((record) => record.id !== id);
        this.emit({ kind: 'deleted', id });
      }),

    onChanged: (listener: (change: ItemsChanged) => void): (() => void) => {
      this.listeners.add(listener);
      return () => {
        this.listeners.delete(listener);
      };
    },
  };

  readonly system = {
    openExternal: (url: string): Promise<void> =>
      settle(() => {
        window.open(url, '_blank', 'noopener,noreferrer');
      }),
  };

  readonly updater = {
    // Updates exist only in the native app, so the browser preview never reports one.
    check: (): Promise<UpdateInfo | null> => settle(() => null),
    installAndRestart: (): Promise<void> =>
      settle(() => {
        throw new BridgeError('internal', 'Updates are only available in the native app.');
      }),
  };

  readonly log = {
    info: (message: string): void => {
      console.info(message);
    },
    warn: (message: string): void => {
      console.warn(message);
    },
    error: (message: string): void => {
      console.error(message);
    },
  };

  private findOrThrow(id: string): Item {
    const record = this.records.find((candidate) => candidate.id === id);
    if (!record) {
      throw new BridgeError('notFound', `item ${id} was not found`);
    }
    return record;
  }

  private emit(change: ItemsChanged): void {
    for (const listener of this.listeners) {
      listener(change);
    }
  }
}
