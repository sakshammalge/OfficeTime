import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'
import { companionPlugin } from './server/vite-plugin.ts'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), companionPlugin()],
  server: { host: '127.0.0.1' },
  preview: { host: '127.0.0.1' },
  test: {
    // Let jsdom provide browser storage instead of Node's file-backed Web Storage.
    execArgv: ['--no-experimental-webstorage'],
    setupFiles: ['./src/test-setup.ts'],
  },
})
