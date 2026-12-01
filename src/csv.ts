export type Cell = string | number | bigint | boolean | null

function encode(value: Cell): string {
  let cell = value === null ? '' : String(value)
  if (typeof value === 'string' && (/^[\t\r\n]/.test(cell) || /^[\p{White_Space}\p{Cc}\p{Cf}]*[=+\-@]/u.test(cell))) cell = "'" + cell
  return '"' + cell.replaceAll('"', '""') + '"'
}

export function csv(headers: readonly string[], rows: readonly (readonly Cell[])[]): string {
  if (headers.length === 0 || rows.some((row) => row.length !== headers.length)) throw new Error('CSV column count mismatch')
  return [headers, ...rows].map((row) => row.map(encode).join(',')).join('\r\n') + '\r\n'
}
