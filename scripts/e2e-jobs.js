// Says which machines run the tests of the pages, for .github/workflows/e2e.yml.
// The changed files come from standard input, one in a line. Without any, everything runs.

/** Nothing here reaches the site or its tests. */
const DOCUMENTS = [
  /^(?!public\/|src\/|tests\/).*\.md$/,
  /^docs\//,
  /^\.github\/(?!workflows\/)/,
  /^(LICENSE|Dockerfile|docker-compose\.yaml|\.dockerignore)$/,
]

/** What a pull request with new or corrected dictionaries changes. Anything else, and a code file above all, needs all tests. */
const DICTIONARIES = [
  /^public\/dicts\/[^/]+\.json$/,
  /^examples\/[^/]+\.json$/,
  /^src\/resources\/dictionary(Aliases|Shelves)?\.ts$/,
  /^src\/locales\/\w+\/dictionaries\.json$/,
  /^scripts\/(check-dicts|examples)\.js$/,
]

/** Splits the tests of a browser over several machines, which run at the same time. */
const split = (browser, count) =>
  Array.from({ length: count }, (_, index) => ({
    name: `${browser} ${index + 1}`,
    args: `--project=${browser} --shard=${index + 1}/${count}`,
  }))

const CHROMIUM = split('chromium', 4)

/** All browsers run before the merge. Before 2026-12-25 only Chromium did, and releases failed in the others afterwards. */
// WebKit is the slowest. With one machine more, all end at about the same time.
const ALL = [...CHROMIUM, ...split('firefox', 4), ...split('webkit', 5)]

/** Words are the same in every browser, so the others open only the pages that show what is new. After the merge, master runs all. */
const FOR_DICTIONARIES = [
  ...CHROMIUM,
  {
    name: 'firefox and webkit, dictionaries',
    args: '--project=firefox --project=webkit e2e/gallery e2e/dictionary e2e/dict-places e2e/examples e2e/page-translation e2e/mainline',
  },
]

function listJobs(files) {
  const isOneOf = (patterns) => (file) => patterns.some((pattern) => pattern.test(file))
  if (files.length === 0) return ALL
  if (files.every(isOneOf(DOCUMENTS))) return []
  if (files.every(isOneOf([...DOCUMENTS, ...DICTIONARIES]))) return FOR_DICTIONARIES
  return ALL
}

const BROWSERS = ['chromium', 'firefox', 'webkit']

/**
 * Only some tests, for a run that somebody starts by hand: one machine for each browser. `tests` are places such as
 * `e2e/phone.spec.ts e2e/gallery.spec.ts:58`; `e2e/phone` is every file that begins like this. They end up in a command, so nothing else may be in them.
 */
function listChosenJobs({ tests = '', browsers = '', repeat = '' }) {
  const places = tests.split(/\s+/).filter(Boolean)
  const wrong = places.find((place) => !/^e2e\/[a-z0-9-]+(\.spec\.ts(:\d+)?)?$/.test(place))
  if (places.length === 0 || wrong) throw new Error(`Not a test: ${wrong ?? 'nothing'}. Write it as e2e/phone or e2e/phone.spec.ts:58`)
  const names = browsers.split(/\s+/).filter(Boolean)
  const unknown = names.find((name) => !BROWSERS.includes(name))
  if (unknown) throw new Error(`Not a browser: ${unknown}`)
  const count = Number(repeat || 1)
  if (!Number.isInteger(count) || count < 1) throw new Error(`Not a number of times: ${repeat}`)
  // Whoever repeats a test wants to know how often it fails.
  const times = count > 1 ? ` --repeat-each=${count} --retries=0` : ''
  return (names.length > 0 ? names : BROWSERS).map((name) => ({
    name: `${name}, chosen`,
    args: `--project=${name}${times} ${places.join(' ')}`,
  }))
}

module.exports = { listJobs, listChosenJobs, ALL, FOR_DICTIONARIES }

if (require.main === module) {
  const { TESTS, BROWSERS: browsers, REPEAT: repeat } = process.env
  // Without tests, the other two are a mistake. It should not run everything.
  if (TESTS || browsers || repeat) {
    console.log(JSON.stringify(listChosenJobs({ tests: TESTS, browsers, repeat })))
    process.exit()
  }
  const files = require('fs').readFileSync(0, 'utf-8').split('\n').filter(Boolean)
  console.log(JSON.stringify(listJobs(files)))
}
