import { clearMocks, mockIPC } from '@tauri-apps/api/mocks';
import { afterEach, describe, expect, it } from 'vitest';

import { TauriBridge } from '../tauri-bridge';

interface RecordedCall {
  cmd: string;
  args: unknown;
}

/** Installs an IPC mock that records every command and answers it with `respond`. */
function recordIpc(respond: (cmd: string) => unknown = () => null): RecordedCall[] {
  const calls: RecordedCall[] = [];
  mockIPC((cmd, args) => {
    calls.push({ cmd, args });
    return respond(cmd);
  });
  return calls;
}

const sampleItem = {
  id: 'item-1',
  title: 'Buy milk',
  notes: '',
  done: false,
  createdAt: 1,
  updatedAt: 1,
};

afterEach(() => {
  clearMocks();
});

describe('TauriBridge command contract', () => {
  it('calls app_info with no fields', async () => {
    const calls = recordIpc(() => ({
      name: 'Tauri Template',
      version: '0.1.0',
      tauriVersion: '2.13.0',
      os: 'linux',
      arch: 'x86_64',
      debug: false,
    }));

    const info = await new TauriBridge().app.info();

    expect(calls).toHaveLength(1);
    expect(calls[0]?.cmd).toBe('app_info');
    expect(calls[0]?.args ?? {}).toEqual({});
    expect(info.version).toBe('0.1.0');
  });

  it('sends each item command with the argument shape the Rust side expects', async () => {
    const calls = recordIpc((cmd) => (cmd === 'items_list' ? [sampleItem] : sampleItem));
    const bridge = new TauriBridge();

    await bridge.items.list();
    await bridge.items.get('item-1');
    await bridge.items.create({ title: 'Buy milk' });
    await bridge.items.update('item-1', { done: true });
    await bridge.items.remove('item-1');

    expect(calls.map((call) => ({ cmd: call.cmd, args: call.args ?? {} }))).toEqual([
      { cmd: 'items_list', args: {} },
      { cmd: 'items_get', args: { id: 'item-1' } },
      { cmd: 'items_create', args: { input: { title: 'Buy milk' } } },
      { cmd: 'items_update', args: { id: 'item-1', patch: { done: true } } },
      { cmd: 'items_delete', args: { id: 'item-1' } },
    ]);
  });

  it('resolves remove without a value', async () => {
    recordIpc(() => null);

    await expect(new TauriBridge().items.remove('item-1')).resolves.toBeUndefined();
  });

  it('rejects with a BridgeError built from the Rust error shape', async () => {
    const rustError: unknown = { kind: 'validation', message: 'title must not be empty' };
    mockIPC(() => {
      throw rustError;
    });

    await expect(new TauriBridge().items.create({ title: '  ' })).rejects.toMatchObject({
      kind: 'validation',
      message: 'title must not be empty',
    });
  });
});
