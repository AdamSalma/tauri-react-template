import { describe, expect, it, vi } from 'vitest';

import { BridgeError } from '../errors';
import { MemoryBridge, NOTES_MAX_CHARS, TITLE_MAX_CHARS } from '../memory-bridge';

/** Resolves with the BridgeError a promise rejects with, failing the test if it resolves. */
async function rejectionOf(promise: Promise<unknown>): Promise<BridgeError> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof BridgeError) {
      return error;
    }
    throw error;
  }
  throw new Error('Expected the promise to reject.');
}

function pause(milliseconds: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

describe('MemoryBridge', () => {
  it('creates an item with a trimmed title and empty notes by default', async () => {
    const bridge = new MemoryBridge();

    const created = await bridge.items.create({ title: '  Buy milk  ' });

    expect(created).toMatchObject({ title: 'Buy milk', notes: '', done: false });
    expect(created.createdAt).toBe(created.updatedAt);
  });

  it('lists items newest first', async () => {
    const bridge = new MemoryBridge();
    const first = await bridge.items.create({ title: 'first' });
    await pause(2);
    const second = await bridge.items.create({ title: 'second' });

    const ids = (await bridge.items.list()).map((item) => item.id);

    expect(ids).toEqual([second.id, first.id]);
  });

  it('rejects a blank title with a validation error', async () => {
    const bridge = new MemoryBridge();

    const error = await rejectionOf(bridge.items.create({ title: '   ' }));

    expect(error.kind).toBe('validation');
  });

  it('counts the title limit in characters, not UTF-16 units', async () => {
    const bridge = new MemoryBridge();
    const emoji = '\u{1F600}'.repeat(TITLE_MAX_CHARS);

    await expect(bridge.items.create({ title: emoji })).resolves.toMatchObject({ title: emoji });
    const error = await rejectionOf(
      bridge.items.create({ title: 'a'.repeat(TITLE_MAX_CHARS + 1) }),
    );
    expect(error.kind).toBe('validation');
  });

  it('rejects notes over the limit', async () => {
    const bridge = new MemoryBridge();

    const error = await rejectionOf(
      bridge.items.create({ title: 'ok', notes: 'n'.repeat(NOTES_MAX_CHARS + 1) }),
    );

    expect(error.kind).toBe('validation');
  });

  it('applies a partial patch and bumps updatedAt', async () => {
    const bridge = new MemoryBridge();
    const created = await bridge.items.create({ title: 'Write tests', notes: 'keep me' });

    const updated = await bridge.items.update(created.id, { done: true });

    expect(updated).toMatchObject({ title: 'Write tests', notes: 'keep me', done: true });
    expect(updated.createdAt).toBe(created.createdAt);
    expect(updated.updatedAt).toBeGreaterThan(created.updatedAt);
  });

  it('validates the patch before looking up the id, as the Rust command does', async () => {
    const bridge = new MemoryBridge();

    const error = await rejectionOf(bridge.items.update('missing', { title: '  ' }));

    expect(error.kind).toBe('validation');
  });

  it('reports notFound for unknown ids', async () => {
    const bridge = new MemoryBridge();

    expect((await rejectionOf(bridge.items.get('missing'))).kind).toBe('notFound');
    expect((await rejectionOf(bridge.items.update('missing', { done: true }))).kind).toBe(
      'notFound',
    );
    expect((await rejectionOf(bridge.items.remove('missing'))).kind).toBe('notFound');
  });

  it('emits created, updated and deleted events until unsubscribed', async () => {
    const bridge = new MemoryBridge();
    const listener = vi.fn();
    const unsubscribe = bridge.items.onChanged(listener);

    const item = await bridge.items.create({ title: 'watch me' });
    await bridge.items.update(item.id, { done: true });
    await bridge.items.remove(item.id);
    unsubscribe();
    await bridge.items.create({ title: 'after unsubscribe' });

    expect(listener.mock.calls).toEqual([
      [{ kind: 'created', id: item.id }],
      [{ kind: 'updated', id: item.id }],
      [{ kind: 'deleted', id: item.id }],
    ]);
  });

  it('returns copies, so callers cannot change stored items', async () => {
    const bridge = new MemoryBridge();
    const created = await bridge.items.create({ title: 'original' });

    const [listed] = await bridge.items.list();
    if (listed) {
      listed.title = 'changed by caller';
    }

    expect((await bridge.items.get(created.id)).title).toBe('original');
  });

  it('seeds the given items', async () => {
    const bridge = new MemoryBridge([{ title: 'one' }, { title: 'two', done: true }]);

    const items = await bridge.items.list();

    expect(items.map((item) => item.title).sort()).toEqual(['one', 'two']);
    expect(items.find((item) => item.title === 'two')?.done).toBe(true);
  });

  it('identifies itself as the browser preview and reports the app version', async () => {
    const bridge = new MemoryBridge();

    expect(bridge.runtime).toBe('memory');
    expect((await bridge.app.info()).version).toBe(__APP_VERSION__);
  });
});
