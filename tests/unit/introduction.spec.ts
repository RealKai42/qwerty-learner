import { listDictionaries } from '../../scripts/dictionaries'
import { buildDictionaries } from '../../scripts/introduction'
import { expect, test } from '@playwright/test'
import { mkdtempSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import path from 'path'

test('the introduction gets every dictionary, finds it by its name, and knows its shelf', async () => {
  const file = path.join(mkdtempSync(path.join(tmpdir(), 'introduction-')), 'dictionaries.mjs')
  writeFileSync(file, await buildDictionaries())
  const { books, getName, search } = await import(file)
  const placeOf = new Map(books.map(({ id }: { id: string }, place: number) => [id, place]))
  const registered = listDictionaries()
  expect(books).toHaveLength(registered.length)
  registered.forEach(({ id, name, length }) => {
    const place = placeOf.get(id) as number
    expect(books[place].length, id).toBe(length)
    expect(search(name), name).toContain(place)
    expect(getName(place, 'zh')).toBeTruthy()
    expect(getName(place, 'en')).toBeTruthy()
  })
  // The names of its groups are in public/about, which puts an unknown shelf into the last one.
  const shelves = new Set(books.map(({ shelf }: { shelf: string }) => shelf))
  expect([...shelves].sort()).toEqual(['abroad', 'code', 'college', 'daily', 'ja', 'other', 'school'])
})
