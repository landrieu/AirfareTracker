import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [react()],
  // Relative addresses: the site lives in a folder of landrieu.cc.
  base: './',
  server: {
    host: '127.0.0.1',
    port: 5180,
    strictPort: true,
    proxy: { '/api/graphql': { target: 'http://127.0.0.1:8089', rewrite: () => '/airfares-tracker/api/graphql' } },
  },
})
