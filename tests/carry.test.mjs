// Run: node --test tests/carry.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { carriedOf, hold, letGo, reconnectText } from '../src/utils/carry.ts'

test('the question before a reconnect counts what is kept and what is lost', () => {
  assert.equal(reconnectText(0, 0, false), 'The open tabs stay.')
  assert.equal(reconnectText(1, 0, false), 'The open tabs stay. 1 unsent change in table tabs is kept.')
  assert.equal(reconnectText(2, 3, true), 'The open tabs stay. 2 unsent changes in table tabs are kept. 3 unsent changes in query results or a table structure will be lost. An open transaction is rolled back.')
})
test('held changes are handed to one tab', () => {
  const a = hold({ offset: 1 }), b = hold({ offset: 2 })
  assert.equal(carriedOf(a).offset, 1)
  letGo(a)
  assert.equal(carriedOf(a), undefined)
  assert.equal(carriedOf(b).offset, 2)
  assert.equal(carriedOf(undefined), undefined)
})
