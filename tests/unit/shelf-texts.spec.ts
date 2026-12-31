import english from '../../src/locales/en/dictionaries.json'
import { dictionaryTabs } from '../../src/resources/dictionaryShelves'
import { expect, test } from '@playwright/test'

test('what is said about the dictionaries to begin with has an English text', () => {
  const texts: Record<string, string | undefined> = english.shelves
  const notes = dictionaryTabs.flatMap(({ startWith = [], shelves }) => [
    ...startWith,
    ...shelves.flatMap((shelf) => shelf.startWith ?? []),
  ])
  expect(notes.length).toBeGreaterThan(9)
  // The numbers are {n} in the translation, see `getShelfText`.
  notes.forEach(({ note }) => expect(texts[note.replace(/\d+/g, '{n}')], note).toBeTruthy())
})

test('the dictionaries for the same exam are on the shelf', () => {
  dictionaryTabs.forEach(({ shelves }) =>
    shelves.forEach(({ startWith = [], items }) =>
      startWith.forEach(({ sameExam = [] }) => sameExam.forEach((id) => expect(items, id).toContain(id))),
    ),
  )
})
