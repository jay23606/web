import { defineConfig } from '@playwright/test'

// Browser tests of the web UI: this build (dist/, served by `vite preview`) in front of a real manydb engine, which
// works on a SQLite file it creates. Build both first: `npm run build` here, and `go build -o manydb .` in the engine
// repository cloned next to this one (or point MANYDB_BIN at a binary). Then `npm run test:e2e`.
const PORT = Number(process.env.MANYDB_E2E_PORT ?? 7812) // the page, as the tests open it
const API = PORT + 1 // the engine behind it

export default defineConfig({
  testDir: 'e2e',
  testMatch: '*.spec.ts',
  fullyParallel: false, // one server and one database file: the specs run in order
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  timeout: 30_000,
  expect: { timeout: 7_000 },
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: { baseURL: `http://127.0.0.1:${PORT}`, trace: 'retain-on-failure', viewport: { width: 1280, height: 800 } },
  webServer: [
    { command: `node e2e/server.mjs ${API}`, url: `http://127.0.0.1:${API}/api/meta`, reuseExistingServer: false, timeout: 30_000, stdout: 'pipe', stderr: 'pipe' },
    { command: `npx vite preview --host 127.0.0.1 --port ${PORT} --strictPort`, env: { MANYDB_API: `http://127.0.0.1:${API}` }, url: `http://127.0.0.1:${PORT}/`, reuseExistingServer: false, timeout: 30_000, stdout: 'pipe', stderr: 'pipe' },
  ],
})
