// Run: node --test tests/copy.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { parseTabs, plainText } from '../src/utils/copy.ts'

test('#50: rows copied as plain text are pasted as the same cells', () => {
  const rows = [['1', 'two\nlines', null], ['2', 'a\tb', ''], ['3', '"quoted"', 'he said "x", twice'], ['4', 'crlf\r\nend', 'x'], ['5', '=1+1\nx', '\tindented']]
  assert.deepEqual(parseTabs(plainText(rows)), rows.map((r) => r.map((v) => v && v.replace(/\r\n/g, '\n'))))
  assert.equal(plainText([['1', 'Ann, Bo'], ['2', null]]), '1\tAnn, Bo\n2\tNULL') // nothing to quote: as before
})
test('#50: one value is copied as it is', () => {
  assert.equal(plainText([['two\n"lines"']]), 'two\n"lines"')
  assert.equal(plainText([[null]]), 'NULL')
})
test('#50: text from elsewhere', () => {
  assert.deepEqual(parseTabs('a\tb\r\nc\td\r\n\r\n'), [['a', 'b'], ['c', 'd']]) // trailing blank lines are no rows
  assert.deepEqual(parseTabs('"a\tb'), [['"a', 'b']]) // a quote that never closes is text
  assert.deepEqual(parseTabs('"a" b\tc'), [['"a" b', 'c']])
  assert.deepEqual(parseTabs('a\t\n\nb'), [['a', ''], [''], ['b']])
  assert.deepEqual(parseTabs(''), [])
})
