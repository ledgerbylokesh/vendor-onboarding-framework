import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { mockCollection, object, unique } from '../dist/index.js'

const read = name => JSON.parse(readFileSync(new URL(`../sample-data/${name}.json`, import.meta.url)))
test('SharePoint samples use declared columns, types and unique list keys', () => {
  const schema = read('sharepoint-schema')
  const lists = read('sharepoint')
  assert.ok(Object.keys(schema).length)
  assert.deepEqual(Object.keys(lists).sort(), Object.keys(schema).sort())
  for (const [name, list] of Object.entries(lists)) {
    const { key, fields, select } = schema[name]
    assert.equal(fields[key], 'string')
    assert.ok(select.includes(key) && select.every(column => Object.hasOwn(fields, column)))
    const items = mockCollection(list, item => object(object(item, 'item').fields, 'item.fields'))
    assert.ok(items.length)
    assert.equal(unique(items, item => item[key]).length, items.length)
    for (const item of items) {
      assert.ok(typeof item[key] === 'string' && item[key].trim())
      for (const [column, value] of Object.entries(item)) assert.equal(typeof value, fields[column], column)
    }
  }
})
