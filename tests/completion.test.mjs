// Run: node --test tests/completion.test.mjs  (ranking and alias rules mirror internal/ui/util.go fuzzy and RankCandidates)
import test from 'node:test'
import assert from 'node:assert/strict'
import { aliasesIn, fuzzy, rank, splitRef, statementAt, tablesRead } from '../src/components/query/Completion.ts'

test('fuzzy is a case-insensitive subsequence match', () => {
  assert.equal(fuzzy('', 'x'), 0)
  assert.equal(fuzzy('zz', 'users'), null)
  assert.ok(fuzzy('usr', 'users') !== null)
})

test('a prefix match outranks a scattered one', () => {
  const out = rank('us', [{ text: 'status', kind: 'column' }, { text: 'users', kind: 'table' }, { text: 'xyz', kind: 'column' }])
  assert.deepEqual(out.map((c) => c.text), ['users', 'status'])
})

test('aliases and the tables a statement reads', () => {
  assert.deepEqual(aliasesIn('select * from public.customers c join orders as o on 1=1 where x'), { customers: 'public.customers', c: 'public.customers', orders: 'orders', o: 'orders' })
  assert.deepEqual(tablesRead('update a set x=1; insert into b select * from c'), ['a', 'b', 'c'])
  assert.deepEqual(tablesRead('select * from "shop".customers'), ['shop.customers'])
})

test('W-P2-08: alias. on a schema-qualified table keeps the schema', () => {
  const a = aliasesIn('select * from shop.customers c where c.me')
  assert.equal(a.c, 'shop.customers')
  assert.deepEqual(splitRef(a.c), ['shop', 'customers'])
  assert.deepEqual(splitRef('customers'), ['', 'customers'])
  assert.equal(statementAt('select 1; select 2; select 3', 12).trim(), 'select 2')
})

test('#12: every table of a comma-separated FROM resolves', () => {
  const pick = (sql, ...ks) => { const a = aliasesIn(sql); return ks.map((k) => a[k]) }
  assert.deepEqual(pick('select * from customers c, orders o where c.id = o.cid', 'c', 'o'), ['customers', 'orders'])
  assert.deepEqual(pick('select * from customers, app.orders as o, "Items" i order by 1', 'o', 'i'), ['app.orders', 'items'])
  assert.deepEqual(pick('select * from (select a, b from inner_t t) s, orders o', 't', 'o'), ['inner_t', 'orders'])
  assert.deepEqual(pick('select * from a x join b y on x.id = y.id, c z where 1 in (1, 2)', 'x', 'y', 'z'), ['a', 'b', 'c'])
  assert.deepEqual(pick('update a x, b y set x.n = 1, y.m = 2', 'x', 'y', 'm'), ['a', 'b', undefined])
  assert.deepEqual(tablesRead('select * from a x /* , no n */, b y -- , no m'), ['a', 'b'])
  assert.deepEqual(tablesRead('insert into a select p, q from b y'), ['a', 'b'])
  assert.deepEqual(tablesRead('select * from a x, '), ['a'])
})
