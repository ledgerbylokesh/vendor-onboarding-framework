import assert from 'node:assert/strict'
import test from 'node:test'
import { minor, decimal, day, code } from '../dist/safety.js'
import { csv } from '../dist/csv.js'
import { createReadAdapter } from '../dist/adapters.js'

test('decimal scale, large integers and negative amounts retain precision', () => {
  assert.equal(minor('123456789012345678.99', 'USD', 'amount'), 12345678901234567899n)
  assert.equal(decimal(-1023n, 'KWD'), '-1.023')
  assert.equal(decimal(10n, 'JPY'), '10')
  assert.throws(() => minor('1.01', 'JPY', 'amount'), /precision/)
  assert.throws(() => minor(0.1, 'USD', 'amount'), /decimal string/)
  assert.throws(() => minor('1.00', 'RUB', 'amount'), /currency/)
})

test('dates, zero-width identifiers, quoted CSV and spreadsheet formulas are checked', () => {
  assert.equal(day('2024-03-01') - day('2024-02-28'), 2)
  assert.throws(() => day('2026-04-31'), /invalid/)
  assert.throws(() => code('A|B', 'id'), /identifier/)
  assert.equal(csv(['Value'], [[' =2+2'], ['\u200B@SUM(1)'], ['" a,b'], [-2], ['\nx']]),
    '"Value"\r\n"\' =2+2"\r\n"\'\u200B@SUM(1)"\r\n""" a,b"\r\n"-2"\r\n"\'\nx"\r\n')
  assert.throws(() => csv(['Value'], [[]]), /column/)
})

test('integration adapter uses only GET, rejects redirects and validates paging scope', async () => {
  const calls = []
  const collection = 'https://finance.example.invalid/data/DemoItems'
  const fetch = async (url, options) => {
    calls.push([url, options.method, options.redirect])
    return Response.json({value:[url], ...(calls.length === 1 ? {'@odata.nextLink':'?$skiptoken=2'} : {})})
  }
  const adapter = createReadAdapter({collection,token:async ()=>'local-test',map:row=>row,fetch})
  assert.equal((await adapter()).length, 2)
  assert.ok(calls.every(([, method, redirect]) => method === 'GET' && redirect === 'error'))
  for (const next of ['https://other.example.invalid/data/DemoItems','/data/Other',collection]) {
    const invalid = createReadAdapter({collection,token:async ()=>'local-test',map:row=>row,
      fetch:async () => Response.json({value:[], '@odata.nextLink':next})})
    await assert.rejects(invalid(), /pagination/)
  }
  const bad = createReadAdapter({collection,token:async ()=>'local-test',map:row=>row,fetch:async () => new Response(null,{status:429})})
  await assert.rejects(bad(), /HTTP 429/)
})
