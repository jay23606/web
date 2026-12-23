// Run: node --test tests/hint.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { hint } from '../src/utils/hint.ts'

test('pool exhaustion is not reported as an SSL problem', () => {
  const e = 'failed to connect to `host=127.0.0.1 user=app database=app sslmode=prefer`: server error (FATAL: sorry, too many clients already (SQLSTATE 53300))'
  const h = hint(e)
  assert.match(h, /no free connections/)
  assert.doesNotMatch(h, /SSL|secure connection/)
  assert.match(hint('Error 1040: Too many connections'), /no free connections/)
  assert.match(hint('FATAL: remaining connection slots are reserved for non-replication superuser connections'), /no free connections/)
})

test('real TLS failures still get the SSL hint, others keep theirs', () => {
  assert.match(hint('tls: failed to verify certificate: x509: certificate signed by unknown authority'), /SSL settings/)
  assert.match(hint('server does not support SSL, but SSL was required'), /SSL settings/)
  assert.match(hint('dial tcp 127.0.0.1:1: connect: connection refused'), /Nothing answered/)
  assert.match(hint('password authentication failed for user "x"'), /not accepted/)
  assert.match(hint('something odd'), /Check the connection details/)
})

test('a bootstrap statement that failed is named with its reason, whatever words it holds', () => {
  const h = hint(`bootstrap (SET statement_timeout = 'soon'): ERROR: invalid value for parameter "statement_timeout": "soon" (SQLSTATE 22023)`)
  assert.match(h, /bootstrap statement of this connection failed: SET statement_timeout = 'soon'\. The reason: ERROR: invalid value for parameter "statement_timeout": "soon"/)
  assert.doesNotMatch(h, /in time/)
  assert.match(hint('bootstrap (SELECT f(1)): ERROR: permission denied for function f'), /failed: SELECT f\(1\)\. The reason: ERROR: permission denied for function f\./)
  // Redis gives the command without its arguments, DuckDB no statement
  assert.match(hint('bootstrap SELECT: ERR DB index is out of range'), /failed: SELECT\. The reason: ERR DB index is out of range\./)
  assert.match(hint('bootstrap: Parser Error: syntax error at or near "NOT"'), /failed\. The reason: Parser Error/)
  assert.match(hint('dial tcp: lookup bootstrap: no such host'), /host name could not be found/)
})

test('the name of a timeout setting is not a timeout', () => {
  assert.doesNotMatch(hint('FATAL: invalid value for parameter "lock_timeout": "soon"'), /in time/)
  for (const e of ['dial tcp 10.0.0.1:5432: i/o timeout', 'context deadline exceeded', 'connect: operation timed out', 'canceling statement due to statement timeout']) assert.match(hint(e), /did not answer in time/)
})
