import { describe, expect, it } from 'vitest';

import { BridgeError, toBridgeError } from '../errors';

describe('toBridgeError', () => {
  it('returns an existing BridgeError unchanged', () => {
    const original = new BridgeError('validation', 'title must not be empty');

    expect(toBridgeError(original)).toBe(original);
  });

  it('maps a serialized Rust AppError to its kind and message', () => {
    const error = toBridgeError({ kind: 'notFound', message: 'item abc was not found' });

    expect(error).toBeInstanceOf(BridgeError);
    expect(error.kind).toBe('notFound');
    expect(error.message).toBe('item abc was not found');
  });

  it('falls back to the internal kind for an unknown kind', () => {
    const error = toBridgeError({ kind: 'mystery', message: 'boom' });

    expect(error.kind).toBe('internal');
    expect(error.message).toBe('boom');
  });

  it('treats a plain string, such as a Tauri argument error, as internal', () => {
    const error = toBridgeError('missing field `input`');

    expect(error.kind).toBe('internal');
    expect(error.message).toBe('missing field `input`');
  });

  it('wraps an Error instance as internal', () => {
    const error = toBridgeError(new TypeError('bad type'));

    expect(error.kind).toBe('internal');
    expect(error.message).toBe('bad type');
  });

  it('describes anything else generically', () => {
    expect(toBridgeError(42)).toMatchObject({
      kind: 'internal',
      message: 'An unexpected error occurred.',
    });
  });
});
