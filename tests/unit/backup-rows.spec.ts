import { readRows } from '@/utils/db/backup-rows'
import { expect, test } from '@playwright/test'

const read = (row: unknown) => readRows([{ tableName: 'wordRecords', inbound: true, rows: [row] }])[0].rows[0]

test('a plain record comes back as it is, without the notes of the export', () => {
  const record = { id: 3, word: 'cancel', timing: [120, 80], mistakes: { 1: ['x'] } }
  expect(read({ ...record, $types: { mistakes: 'userObject', timing: 'arrayNonindexKeys' } })).toEqual(record)
  expect(read(record)).toEqual(record)
})

test('the values that JSON does not have are put back', () => {
  const row = read({
    id: 1,
    chapter: null,
    time: null,
    best: null,
    worst: null,
    $types: { chapter: 'undef', time: 'nan', best: 'infinity', worst: 'negativeInfinity' },
  })
  expect(row).toEqual({ id: 1, chapter: undefined, time: NaN, best: Infinity, worst: -Infinity })
  expect('chapter' in row).toBe(true)
})

test('a value inside another one is found by its path, also with a dot or a tilde in its name', () => {
  const row = read({
    id: 1,
    mistakes: { 'a.b': null, 'c~d': null, plain: { deep: null } },
    $types: { 'mistakes.a~1b': 'undef', 'mistakes.c~0d': 'nan', 'mistakes.plain.deep': 'infinity' },
  })
  expect(row.mistakes).toEqual({ 'a.b': undefined, 'c~d': NaN, plain: { deep: Infinity } })
})

test('a word that comes twice in a review is the same word both times', () => {
  const word = { name: 'cancel', trans: ['取消'] }
  const row = read({ id: 1, words: [word, '$words.0'], $types: { 'words.1': '#' } })
  expect(row.words).toEqual([word, word])
})

for (const [title, row] of Object.entries({
  'a record that is not an object': 'cancel',
  'a list instead of a record': [1, 2],
  'no record': null,
  'a type that this site does not know': { id: 1, at: '2026-01-01', $types: { at: 'date' } },
  'a note about a value that is not there': { id: 1, $types: { 'mistakes.0': 'undef' } },
  'two types for one value': { id: 1, time: null, $types: { time: ['undef', 'nan'] } },
  'broken notes': { id: 1, $types: null },
})) {
  test(`${title} stops the import, so that nothing is taken over half`, () => {
    expect(() => read(row)).toThrow()
  })
}

test('a table that keeps its keys beside the records is not read', () => {
  expect(() => readRows([{ tableName: 'wordRecords', inbound: false, rows: [] }])).toThrow()
  expect(() => readRows([{ tableName: 'wordRecords', rows: 'none' as unknown as unknown[] }])).toThrow()
})
