// Run: node --test tests/workspaces.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'

const store = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) } }
globalThis.sessionStorage = store()
globalThis.localStorage = store()
const { openSessions, loadTabs, lastWorkspaces, remember, renameConnection, dropConnection, tabsFor } = await import('../src/utils/workspaces.ts')

test('P2-29: valid JSON of the wrong shape reads like nothing stored', () => {
  for (const bad of ['5', '[]', '"x"', 'true']) {
    sessionStorage.setItem('manydb-open', bad); localStorage.setItem('manydb-last', bad)
    assert.deepEqual(openSessions(), {}); assert.deepEqual(lastWorkspaces(), {})
    assert.doesNotThrow(() => remember('a', 's1'))
    sessionStorage.removeItem('manydb-open')
  }
  for (const bad of ['{}', '[]', '5', '{"tabs":3,"active":[0,0]}', '{"tabs":[],"active":"x"}']) {
    sessionStorage.setItem('manydb-tabs-s1', bad)
    assert.equal(loadTabs('s1'), null, bad)
  }
  sessionStorage.setItem('manydb-tabs-s1', '{"tabs":[{"kind":"query"},null],"active":[1,0],"split":false}')
  assert.deepEqual(loadTabs('s1'), { tabs: [{ kind: 'query' }], active: [1, 0], split: false })
})

test('tabs of tables come back only on their own database', () => {
  const v = { tabs: [{ kind: 'table' }, { kind: 'query', text: 'a' }, { kind: 'diagram' }, { kind: 'query', text: 'b' }], active: [3, 0], split: false, database: 'alpha' }
  assert.deepEqual(tabsFor(v, 'alpha'), { v, gone: 0 })
  assert.equal(tabsFor({ ...v, database: undefined }, 'beta').gone, 0) // saved by an older version
  const r = tabsFor(v, 'beta')
  assert.equal(r.gone, 2)
  assert.deepEqual(r.v.tabs.map((t) => t.text), ['a', 'b'])
  assert.deepEqual(r.v.active, [1, 0]) // the same tab stays in front
})

test('a renamed connection keeps its open workspace, colours and diagram layout', () => {
  const keep = globalThis.localStorage
  globalThis.localStorage = Object.defineProperties({}, Object.fromEntries(Object.entries({ // the entries are its own keys, as in a browser
    getItem(k) { return Object.hasOwn(this, k) ? this[k] : null }, setItem(k, v) { this[k] = String(v) }, removeItem(k) { delete this[k] },
  }).map(([k, value]) => [k, { value }])))
  sessionStorage.setItem('manydb-open', '{"lite":"s1","b":"s2"}')
  for (const [k, v] of Object.entries({
    'manydb-last': '{"lite":"main","b":"x"}', 'manydb-objcolors:lite': 'c', 'manydb-objcolors:lite2': 'other', 'manydb.folded.lite': 'f', 'manydb-er:lite/main/public': 'p', 'manydb-er-colors:lite/main/public': 'q', 'manydb-er:liter/main/public': 'r',
  })) localStorage.setItem(k, v)
  renameConnection('lite', 'shop')
  assert.deepEqual(openSessions(), { shop: 's1', b: 's2' })
  assert.deepEqual({ ...localStorage }, {
    'manydb-last': '{"shop":"main","b":"x"}', 'manydb-objcolors:shop': 'c', 'manydb-objcolors:lite2': 'other', 'manydb.folded.shop': 'f', 'manydb-er:shop/main/public': 'p', 'manydb-er-colors:shop/main/public': 'q', 'manydb-er:liter/main/public': 'r',
  })
  dropConnection('shop')
  assert.deepEqual({ ...localStorage }, { 'manydb-last': '{"b":"x"}', 'manydb-objcolors:lite2': 'other', 'manydb-er:liter/main/public': 'r' })
  assert.deepEqual(openSessions(), { shop: 's1', b: 's2' }) // the caller closes that
  globalThis.localStorage = keep
})

test('a session has one name', () => {
  sessionStorage.setItem('manydb-open', '{"a":"s1","b":"s2"}')
  remember('c', 's1') // renamed by another program
  assert.deepEqual(Object.entries(openSessions()), [['c', 's1'], ['b', 's2']])
  remember('b', 's1')
  assert.deepEqual(openSessions(), { b: 's1' })
  remember('d', 's3')
  assert.deepEqual(openSessions(), { b: 's1', d: 's3' })
})
