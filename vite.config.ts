import path from 'node:path'
import { defineConfig } from 'vite'
import { configDefaults } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
    },
  },
  test: {
    environment: 'node',
    // mobile/ has its own Jest (jest-expo) suite: run it with `cd mobile && npm test`.
    exclude: [...configDefaults.exclude, 'mobile/**'],
    // Node 22.4+ ships a built-in localStorage global that shadows jsdom's
    // window.localStorage in test workers. Turn it off where Node supports the flag.
    execArgv: process.allowedNodeEnvironmentFlags.has('--experimental-webstorage')
      ? ['--no-experimental-webstorage']
      : [],
  },
})
