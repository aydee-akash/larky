import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { nodePolyfills } from 'vite-plugin-node-polyfills'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    nodePolyfills({
      globals: {
        Buffer: true,
        global: true,
        process: true,
      },
    }),
  ],
  // Required for XMTP browser SDK
  optimizeDeps: {
    exclude: ['@xmtp/browser-sdk'],
  },
  worker: {
    format: 'es',
  },
})
