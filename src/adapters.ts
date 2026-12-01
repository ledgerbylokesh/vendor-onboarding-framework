import { InputError, object, rows } from './safety.js'

export function mockCollection<T>(fixture: unknown, map: (row: unknown) => T): T[] {
  return rows(object(fixture, 'collection').value, 'collection.value').map(map)
}

export function createReadAdapter<T>(options: {
  collection: string
  token: () => Promise<string>
  map: (row: unknown) => T
  fetch?: typeof fetch
  maxPages?: number
}) {
  const first = new URL(options.collection)
  const limit = options.maxPages ?? 25
  if (first.protocol !== 'https:' || first.username || first.password || first.hash || first.pathname === '/') {
    throw new InputError('collection', 'expected a trusted HTTPS collection URL')
  }
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) throw new InputError('maxPages', 'expected 1–100 pages')

  return async (): Promise<T[]> => {
    const result: T[] = []
    const visited = new Set<string>()
    let next = first
    const token = await options.token()
    if (typeof token !== 'string' || !token.trim() || /[\r\n]/.test(token)) throw new InputError('token', 'invalid read credential')
    for (;;) {
      if (visited.size >= limit || visited.has(next.href)) throw new InputError('pagination', 'loop or page limit reached')
      visited.add(next.href)
      const res = await (options.fetch ?? fetch)(next.href, {
        method: 'GET', redirect: 'error', headers: { Accept: 'application/json', Authorization: `Bearer ${token}` },
        signal: AbortSignal.timeout(15000),
      })
      if (!res.ok) throw new Error(`Read request failed (HTTP ${res.status})`)
      const payload = object(await res.json(), 'collection')
      result.push(...mockCollection(payload, options.map))
      const link = payload['@odata.nextLink']
      if (link === undefined) return result
      if (typeof link !== 'string' || !link.length) throw new InputError('pagination', 'invalid next link')
      next = new URL(link, next)
      if (next.origin !== first.origin || next.pathname !== first.pathname || next.username || next.password || next.hash) {
        throw new InputError('pagination', 'next link leaves the configured collection')
      }
    }
  }
}
