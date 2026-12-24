type Row = Record<string, unknown>
type TableRows = { tableName: string; rows: Row[] }

/** `~` and `.` are escaped in the path of a value. */
const toKeys = (path: string) => path.split('.').map((key) => key.replace(/~1/g, '.').replace(/~0/g, '~'))

const getValue = (row: Row, keys: string[]) => keys.reduce<unknown>((value, key) => (value as Row | undefined)?.[key], row)

/** The values that JSON does not have. The export library writes something else, and notes the type beside it. */
const SPECIAL_VALUES: Record<string, unknown> = {
  undef: undefined,
  sparseUndefined: undefined,
  nan: NaN,
  infinity: Infinity,
  negativeInfinity: -Infinity,
}
/** Notes about values that JSON has as they are. */
const PLAIN_TYPES = ['userObject', 'arrayNonindexKeys']

function restoreRow(row: unknown): Row {
  if (typeof row !== 'object' || row === null || Array.isArray(row)) throw new Error('The backup has a broken record')
  const { $types: types = {}, ...restored } = row as Row
  if (typeof types !== 'object' || types === null) throw new Error('The backup has a broken record')

  Object.entries(types).forEach(([path, type]) => {
    const names = [type].flat()
    if (names.every((name) => PLAIN_TYPES.includes(name))) return

    const keys = toKeys(path)
    const parent = getValue(restored, keys.slice(0, -1)) as Row | undefined
    const key = keys[keys.length - 1]
    const name = names[0]
    if (names.length !== 1 || typeof parent !== 'object' || parent === null) throw new Error('The backup has a broken record')

    // The same object a second time, such as a word that comes twice in a review.
    if (name === '#') parent[key] = getValue(restored, toKeys(String(parent[key]).slice(1)))
    else if (Object.prototype.hasOwnProperty.call(SPECIAL_VALUES, name)) parent[key] = SPECIAL_VALUES[name]
    else throw new Error(`The backup has a value of an unknown type: ${name}`)
  })
  return restored
}

/** The rows of each table as they were before the export. Throws when one of them is broken. */
export function readRows(tables: { tableName: string; inbound?: boolean; rows: unknown[] }[]): TableRows[] {
  return tables.map(({ tableName, inbound, rows }) => {
    if (inbound === false || !Array.isArray(rows)) throw new Error('The backup has a broken table')
    return { tableName, rows: rows.map(restoreRow) }
  })
}
