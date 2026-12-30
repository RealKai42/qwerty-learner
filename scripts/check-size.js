/* eslint-env node */
const { appendFileSync, readdirSync, statSync } = require('node:fs')
const { join } = require('node:path')

/** GitHub Pages does not publish a site of more than 1 GB. The rest is room for the time that a change takes. In MB. */
const WARN_AT = 800
const FAIL_AT = 900

const measure = (path) =>
  statSync(path).isDirectory() ? readdirSync(path).reduce((sum, name) => sum + measure(join(path, name)), 0) : statSync(path).size
const toMB = (bytes) => Math.round(bytes / 1e6)

/** The size of the site, with its largest folders first. */
function measureSite(site) {
  const folders = readdirSync(site)
    .map((name) => ({ name, size: measure(join(site, name)) }))
    .sort((a, b) => b.size - a.size)
  return { size: folders.reduce((sum, { size }) => sum + size, 0), folders }
}

/** What GitHub shows at the top of a run, or nothing when there is enough room. */
function report({ size, folders }) {
  const total = toMB(size)
  if (total < WARN_AT) return { isTooLarge: false, message: '' }
  const isTooLarge = total >= FAIL_AT
  const largest = folders
    .slice(0, 5)
    .map(({ name, size }) => `${name} ${toMB(size)}`)
    .join('、')
  const message = `备用网站有 ${total} MB，GitHub Pages 最多 1,000 MB。最大的几个文件夹（MB）：${largest}`
  return { isTooLarge, message: `::${isTooLarge ? 'error' : 'warning'} title=网站太大::${message}` }
}

module.exports = { WARN_AT, FAIL_AT, measureSite, report }

if (require.main === module) {
  const site = measureSite(process.argv[2] ?? 'build')
  const { isTooLarge, message } = report(site)
  const lines = [`网站大小：${toMB(site.size)} MB`, ...site.folders.slice(0, 8).map(({ name, size }) => `${name}: ${toMB(size)} MB`)]
  console.log(lines.join('\n'))
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${lines.map((line) => `- ${line}`).join('\n')}\n`)
  if (message) console.log(message)
  if (isTooLarge) process.exitCode = 1
}
