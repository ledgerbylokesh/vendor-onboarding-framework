import { createReadAdapter, object } from '../dist/index.js'

// Untested live integration example. Callers supply an authorized sandbox
// collection and a token provider. Importing this module performs no I/O.
export function readCollection(collection, getToken, map = (row) => object(row, 'row')) {
  return createReadAdapter({ collection, token: getToken, map })()
}
