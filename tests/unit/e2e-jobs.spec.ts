import { ALL, FOR_DICTIONARIES, listChosenJobs, listJobs } from '../../scripts/e2e-jobs'
import { expect, test } from '@playwright/test'
import { existsSync } from 'node:fs'

test('a change of the code runs all browsers, also next to a new dictionary', () => {
  for (const file of [
    'src/pages/Typing/index.tsx',
    'src/resources/articles.ts',
    'src/resources/dictionaryNew.ts',
    'src/locales/en/typing.json',
    'public/article-texts/fox.json',
    'public/about/index.md',
    'tests/e2e/setup.ts',
    'tests/e2e/gallery.spec.ts',
    'index.html',
    'yarn.lock',
    'playwright.config.ts',
    '.github/workflows/e2e.yml',
    'scripts/e2e-jobs.js',
  ]) {
    expect(listJobs([file]), file).toBe(ALL)
    expect(listJobs(['public/dicts/New.json', 'README.md', file]), file).toBe(ALL)
  }
})

test('without a list of files, all browsers run', () => {
  expect(listJobs([])).toBe(ALL)
})

test('all three browsers run every test', () => {
  for (const browser of ['chromium', 'firefox', 'webkit']) {
    const shards = ALL.filter(({ args }) => args.includes(`--project=${browser} `)).map(({ args }) => /--shard=(\S+)$/.exec(args)?.[1])
    expect(shards).toEqual(shards.map((_, index) => `${index + 1}/${shards.length}`))
    expect(shards.length).toBeGreaterThan(0)
  }
})

test('new dictionaries run all of Chromium, and the pages of the dictionaries in the others', () => {
  const files = [
    'public/dicts/Finance.json',
    'examples/en.json',
    'src/resources/dictionary.ts',
    'src/resources/dictionaryAliases.ts',
    'src/resources/dictionaryShelves.ts',
    'src/locales/en/dictionaries.json',
    'scripts/examples.js',
    'docs/toBuildDict.md',
  ]
  expect(listJobs(files)).toBe(FOR_DICTIONARIES)
  // A file that was renamed would run nothing, and nobody would notice.
  const names = FOR_DICTIONARIES.flatMap(({ args }) => args.match(/e2e\/\S+/g) ?? [])
  expect(names.length).toBeGreaterThan(0)
  for (const name of names) expect(existsSync(`tests/${name}.spec.ts`), name).toBe(true)
})

test('documents run no browser', () => {
  expect(listJobs(['README.md', 'docs/Screenshot.png', '.github/stale.yml', 'examples/README.md'])).toEqual([])
})

test('a run by hand can have only some tests, on one machine for each browser', () => {
  expect(listChosenJobs({ tests: 'e2e/phone  e2e/gallery.spec.ts:58' })).toEqual(
    ['chromium', 'firefox', 'webkit'].map((name) => ({
      name: `${name}, chosen`,
      args: `--project=${name} e2e/phone e2e/gallery.spec.ts:58`,
    })),
  )
  expect(listChosenJobs({ tests: 'e2e/phone', browsers: 'webkit', repeat: '50' })).toEqual([
    { name: 'webkit, chosen', args: '--project=webkit --repeat-each=50 --retries=0 e2e/phone' },
  ])
})

test('nothing but tests gets into the command', () => {
  for (const tests of [' ', 'phone', 'e2e/phone; ls', 'e2e/$(ls)', '--retries=9', 'e2e/../unit/x', 'e2e/phone.spec.ts:1`ls`'])
    expect(() => listChosenJobs({ tests }), tests).toThrow(/Not a test/)
  expect(() => listChosenJobs({ browsers: 'webkit' })).toThrow(/Not a test/)
  expect(() => listChosenJobs({ tests: 'e2e/phone', browsers: 'webkit;ls' })).toThrow(/Not a browser/)
  for (const repeat of ['0', '-1', '1.5', '2;ls', 'x'])
    expect(() => listChosenJobs({ tests: 'e2e/phone', repeat }), repeat).toThrow(/Not a number/)
})
