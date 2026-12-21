# manydb web

The browser interface of [manydb](https://github.com/manydb/engine): React, TanStack Router and Query, Tailwind v4.
The engine serves it (`manydb --frontend`) from a build embedded in the binary, and it must behave the same as the
terminal UI. Design rules are in `DESIGN.md`.

## Develop

Clone this repository next to the engine:

```
manydb/
  engine/   github.com/manydb/engine
  web/      this repository
```

```sh
(cd ../engine && go build -o manydb . && ./manydb --frontend)   # the API on 127.0.0.1:7788
npm install
npm run dev                                                      # the app, with /api proxied to the engine
```

`MANYDB_API` points the proxy somewhere else. The proxy keeps `changeOrigin: false` because the engine checks
`Origin` against `Host`.

## Test

```sh
npm run typecheck
npm test              # unit tests (node --test)
npm run build         # into dist/
npm run test:e2e      # browser tests: dist/ served by vite preview, in front of ../engine/manydb (or MANYDB_BIN)
```

The engine's parity tests read this source to check that both UIs offer the same actions, menus and settings:
`MANYDB_WEB_SRC=$PWD make parity` in the engine repository. CI runs them on every push.

## Release

Push a tag (`v1.2.3`). The release workflow attaches `manydb-web_1.2.3.tar.gz` and `checksums.txt` to it. The change
reaches users when the engine's `web.lock` is moved to that version and the engine is released.

## Shortcuts

A key binding is one action in both UIs. The engine resolves the keymap and serves it at `GET /api/meta`;
`src/utils/keys.ts` runs the same state machine as the terminal UI. Every action implemented here must be listed in
`SUPPORTED` in `src/routes/Workspace.tsx`, or the help screen greys it out. Change the terminal UI in the same pass.
