/** Error kinds returned by the Rust `AppError` (src-tauri/src/error.rs), plus `internal` for anything else. */
export type BridgeErrorKind = 'validation' | 'notFound' | 'storage' | 'io' | 'internal';

const ERROR_KINDS: readonly BridgeErrorKind[] = [
  'validation',
  'notFound',
  'storage',
  'io',
  'internal',
];

export class BridgeError extends Error {
  readonly kind: BridgeErrorKind;

  constructor(kind: BridgeErrorKind, message: string) {
    super(message);
    this.name = 'BridgeError';
    this.kind = kind;
  }
}

function isBridgeErrorKind(value: unknown): value is BridgeErrorKind {
  return typeof value === 'string' && ERROR_KINDS.some((kind) => kind === value);
}

function isSerializedAppError(value: unknown): value is { kind: unknown; message: string } {
  return (
    typeof value === 'object' &&
    value !== null &&
    'kind' in value &&
    'message' in value &&
    typeof value.message === 'string'
  );
}

/**
 * Normalizes anything thrown by the bridge into a BridgeError. Handles Rust `{ kind, message }`
 * objects, plain strings (Tauri reports argument decoding failures this way) and Error instances.
 */
export function toBridgeError(error: unknown): BridgeError {
  if (error instanceof BridgeError) {
    return error;
  }
  if (isSerializedAppError(error)) {
    const kind = isBridgeErrorKind(error.kind) ? error.kind : 'internal';
    return new BridgeError(kind, error.message);
  }
  if (typeof error === 'string') {
    return new BridgeError('internal', error);
  }
  if (error instanceof Error) {
    return new BridgeError('internal', error.message);
  }
  return new BridgeError('internal', 'An unexpected error occurred.');
}
