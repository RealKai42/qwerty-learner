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
const ALL = [
  ...[1, 2, 3, 4, 5, 6, 7, 8].map((n) => ({
    name: `webkit ${n} ${n % 2 ? 'old' : 'new'}`,
    args: `--version ${n % 2 ? '&& git config --global --add safe.directory "*" && git fetch --depth 1 origin master && git checkout FETCH_HEAD -- src' : ''} && yarn test:e2e e2e/missed-practice.spec.ts e2e/known-words.spec.ts --project=webkit --workers=5 --repeat-each=40 --retries=0 -g "a.change.of.the.words.keeps|can.be.taken.back.at.once"`,
  })),
]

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

module.exports = { listJobs, ALL, FOR_DICTIONARIES }

if (require.main === module) {
  const files = require('fs').readFileSync(0, 'utf-8').split('\n').filter(Boolean)
  console.log(JSON.stringify(listJobs(files)))
}
