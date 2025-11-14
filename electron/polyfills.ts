/**
 * Polyfills for browser globals needed by @xenova/transformers
 * in Node.js/Electron main process environment
 */

// Polyfill self and window globals for browser-based libraries
if (typeof globalThis.self === 'undefined') {
  globalThis.self = globalThis as any
}

if (typeof globalThis.window === 'undefined') {
  globalThis.window = globalThis as any
}

// Additional polyfills that might be needed
if (typeof globalThis.document === 'undefined') {
  globalThis.document = {} as any
}

// Export to ensure this module is executed
export {}
