import { defineConfig } from 'vite';

export default defineConfig({
  // c2pa-web ships a WebAssembly binary that must not be pre-bundled.
  optimizeDeps: {
    exclude: ['@contentauth/c2pa-web'],
  },
  build: {
    target: 'es2022',
  },
});
