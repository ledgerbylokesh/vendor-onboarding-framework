export class InputError extends Error {
  constructor(readonly field: string, message: string) {
    super(`${field}: ${message}`)
    this.name = 'InputError'
  }
}

export function object(value: unknown, field: string): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new InputError(field, 'expected an object')
  return value as Record<string, unknown>
}

export function rows(value: unknown, field: string): unknown[] {
  if (!Array.isArray(value)) throw new InputError(field, 'expected an array')
  return value
}

export function text(value: unknown, field: string): string {
  if (typeof value !== 'string' || !value.trim() || value.length > 256) throw new InputError(field, 'expected 1–256 characters')
  return value.trim()
}

export function code(value: unknown, field: string): string {
  const result = text(value, field)
  if (!/^[a-z0-9][a-z0-9_.-]{0,63}$/i.test(result)) throw new InputError(field, 'expected an identifier')
  return result.toUpperCase()
}

export function choice<const T extends readonly string[]>(value: unknown, allowed: T, field: string): T[number] {
  if (typeof value !== 'string' || !allowed.includes(value)) throw new InputError(field, 'unexpected value')
  return value
}

export function flag(value: unknown, field: string): boolean {
  if (typeof value !== 'boolean') throw new InputError(field, 'expected true or false')
  return value
}

export function nonNegativeInteger(value: unknown, field: string): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0) throw new InputError(field, 'expected a non-negative safe integer')
  return value
}

export const DAY_MS = 86_400_000
export function day(value: unknown, field = 'date'): number {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000')) throw new InputError(field, 'expected YYYY-MM-DD')
  const ms = Date.parse(value + 'T00:00:00Z')
  if (!Number.isFinite(ms) || new Date(ms).toISOString().slice(0, 10) !== value) throw new InputError(field, 'invalid calendar date')
  return ms / DAY_MS
}

export function isoDay(value: number): string {
  return new Date(value * DAY_MS).toISOString().split('T')[0]!
}

const scales = { USD: 2, EUR: 2, INR: 2, JPY: 0, KWD: 3 } as const
export type Currency = keyof typeof scales

export function currency(value: unknown): Currency {
  if (typeof value !== 'string' || !Object.hasOwn(scales, value)) throw new InputError('currency', 'expected USD, EUR, INR, JPY or KWD')
  return value as Currency
}

export function minor(value: unknown, unit: Currency, field: string, signed = false): bigint {
  const match = typeof value === 'string' && /^(-?)(\d{1,18})(?:\.(\d{1,3}))?$/.exec(value)
  const scale = scales[currency(unit)]
  if (!match || (!signed && match[1]) || (match[3]?.length ?? 0) > scale) throw new InputError(field, `expected a decimal string at ${unit} precision (${scale})`)
  const amount = BigInt(match[2]!) * 10n ** BigInt(scale) + BigInt((match[3] ?? '').padEnd(scale, '0') || '0')
  return match[1] ? -amount : amount
}

export function decimal(value: bigint, unit: Currency): string {
  const scale = scales[currency(unit)]
  const sign = value < 0n ? '-' : ''
  const digits = (value < 0n ? -value : value).toString().padStart(scale + 1, '0')
  return scale ? `${sign}${digits.slice(0, -scale)}.${digits.slice(-scale)}` : sign + digits
}

export function unique<T>(items: readonly T[], key: (item: T) => string): T[] {
  const seen = new Set<string>()
  return items.map((item) => {
    const id = key(item)
    if (seen.has(id)) throw new InputError('duplicate', `duplicate identity ${id}`)
    seen.add(id)
    return item
  })
}
