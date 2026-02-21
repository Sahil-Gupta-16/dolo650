/**
 * Global polyfills — imported as the very first import in the root _layout.tsx
 * so that Buffer is available before any library module code runs.
 */
import { Buffer } from 'buffer';

// Hermes doesn't ship with a Buffer global — polyfill it now.
if (!(global as any).Buffer) {
    (global as any).Buffer = Buffer;
}
