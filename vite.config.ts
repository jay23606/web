import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// The build lands in dist/. A release attaches it to a tag as manydb-web_<version>.tar.gz, and the engine repository
// pins one of those and embeds it in the binary (see its web.lock and `make web`).
const proxy = { '/api': { target: process.env.MANYDB_API ?? 'http://127.0.0.1:7788', changeOrigin: false } }
export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: { outDir: 'dist', emptyOutDir: true },
  // changeOrigin must stay off: the API checks Origin against Host.
  server: { proxy },
  preview: { proxy }, // the browser tests serve dist/ this way, in front of a real engine
})
