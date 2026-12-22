import { test } from 'node:test'
import assert from 'node:assert/strict'
import { visible } from '../src/utils/visible.ts'

test('visible draws control and bidirectional characters and leaves the rest alone', () => {
  assert.equal(visible('a\x1b[31mb\x07\x7f'), 'a␛[31mb␇␡')
  assert.equal(visible('a\u202eb\x9b'), 'a<U+202E>b<U+009B>')
  assert.equal(visible('select 1\r\n\tfrom t -- é 日本 👩\u200d💻'), 'select 1\n\tfrom t -- é 日本 👩\u200d💻')
})
