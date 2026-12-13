import { readFileSync } from 'node:fs';
import { fileURLToPath, URL } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

// Set by `tauri dev` only when the dev server must be reachable from another host.
const host = process.env.TAURI_DEV_HOST;

// package.json is the single source of truth for the version shown in the UI.
const { version } = JSON.parse(
  readFileSync(new URL('./package.json', import.meta.url), 'utf8'),
) as {
  version: string;
};

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./app', import.meta.url)),
    },
  },
  // Keep Rust compiler errors visible in the terminal instead of being cleared by Vite.
  clearScreen: false,
  server: {
    // Tauri expects a fixed port and fails if it is already in use.
    port: 1420,
    strictPort: true,
    host: host || false,
    hmr: host ? { protocol: 'ws', host, port: 1421 } : undefined,
    watch: {
      // Rust changes are handled by Cargo, not by Vite.
      ignored: ['**/src-tauri/**'],
    },
  },
  // Expose TAURI_ENV_* variables set by the Tauri CLI, alongside VITE_* variables.
  envPrefix: ['VITE_', 'TAURI_ENV_'],
  define: {
    __APP_VERSION__: JSON.stringify(version),
  },
  build: {
    target: process.env.TAURI_ENV_PLATFORM === 'windows' ? 'chrome105' : 'safari13',
    // Vite 8 minifies with Oxc by default; esbuild is no longer bundled.
    minify: !process.env.TAURI_ENV_DEBUG,
    sourcemap: !!process.env.TAURI_ENV_DEBUG,
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['app/test/setup.ts'],
    coverage: {
      provider: 'v8',
    },
  },
});
