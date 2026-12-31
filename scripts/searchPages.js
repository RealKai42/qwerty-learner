// What search engines need besides the app: the list pages with a title and an address of their own, the pages of the
// dictionaries, the changelog, and the sitemap. See wordListPage.js for the dictionaries and changelogPage.js for the changelog.
const fs = require('fs')
const path = require('path')
const { CHANGELOG_PAGES, createChangelogPage, readChangelog } = require('./changelogPage')
const { readJson } = require('./dictionaries')
const { SITE, WORD_LISTS, createWordListIndex, createWordListPage } = require('./wordListPage')

const texts = readJson('src/locales/zh/translation.json')

/**
 * Pages of the app that get their own HTML file, which is index.html with another head. The file is beside index.html and not in
 * a folder, so that the address has no slash at the end and the relative paths in it stay right. vercel.json leads to the files.
 * The titles are those that the pages have in the app, see `useDocumentTitle`.
 */
const APP_PAGES = {
  gallery: {
    title: `${texts.gallery.tabTitle} · Qwerty Learner`,
    description:
      '960 多本词典，免费：四级、六级、考研、专四专八、雅思、托福、GRE，中小学课本，程序员和各行业词汇，还有日语、韩语、德语、法语等 9 种外语。选一本就能打字练习，带音标、发音和例句，也可以导入自己的词库。',
  },
  articles: {
    title: `${texts.article.tabTitle} · Qwerty Learner`,
    description: '300 多篇中英对照的英语文章，可以按题材和难度挑选，照着打字练习，也可以粘贴自己的文章。免费，不用注册。',
  },
}

const escapeAttribute = (text) => text.replace(/&/g, '&amp;').replace(/"/g, '&quot;')

/** The first screen of a phone belongs to the address / only. */
const removeWelcome = (indexHtml) => {
  const html = indexHtml.replace(/<!-- welcome:[\s\S]*<!-- \/welcome -->/, '')
  if (html === indexHtml) throw new Error('index.html has no first screen of a phone')
  return html
}

const createAppPage = (indexHtml, name) => {
  const { title, description } = APP_PAGES[name]
  const replace = (html, pattern, value) => {
    if (!pattern.test(html)) throw new Error(`index.html has nothing like ${pattern}`)
    return html.replace(pattern, (_match, before, after) => before + escapeAttribute(value) + after)
  }
  const url = SITE + name
  return [
    [/(<title>)[^<]*(<\/title>)/, title],
    [/(<meta\s+name="description"\s+content=")[^"]*(")/, description],
    [/(<link rel="canonical" href=")[^"]*(")/, url],
    ...['og', 'twitter'].flatMap((prefix) => [
      [new RegExp(`(<meta\\s+property="${prefix}:url"\\s+content=")[^"]*(")`), url],
      [new RegExp(`(<meta\\s+property="${prefix}:title"\\s+content=")[^"]*(")`), title],
      [new RegExp(`(<meta\\s+property="${prefix}:description"\\s+content=")[^"]*(")`), description],
    ]),
  ].reduce((html, [pattern, value]) => replace(html, pattern, value), removeWelcome(indexHtml))
}

const createSitemap = () => {
  const addresses = [
    '',
    'about/',
    ...Object.keys(APP_PAGES),
    'wordlist/',
    ...Object.keys(WORD_LISTS).map((address) => `wordlist/${address}/`),
  ]
  const latest = readChangelog().entries[0].date
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${addresses.map((address) => `  <url><loc>${SITE}${address}</loc></url>`).join('\n')}
${Object.values(CHANGELOG_PAGES)
  .map(({ address }) => `  <url><loc>${SITE}${address}</loc><lastmod>${latest}</lastmod></url>`)
  .join('\n')}
</urlset>
`
}

const searchPagesPlugin = () => {
  let outDir
  return {
    name: 'search-pages',
    configResolved: (config) => {
      outDir = path.resolve(config.root, config.build.outDir)
    },
    configureServer: ({ middlewares }) => {
      middlewares.use((request, response, next) => {
        const changelog = Object.keys(CHANGELOG_PAGES).find(
          (language) => request.url.split('?')[0] === `/${CHANGELOG_PAGES[language].address}`,
        )
        if (changelog) {
          response.setHeader('Content-Type', 'text/html; charset=utf-8')
          return response.end(createChangelogPage(changelog))
        }
        const match = request.url.match(/^\/wordlist\/(?:([^/?]+)\/)?(?=$|\?)/)
        if (!match || (match[1] && !Object.hasOwn(WORD_LISTS, match[1]))) return next()
        response.setHeader('Content-Type', 'text/html; charset=utf-8')
        response.end(match[1] ? createWordListPage(match[1]) : createWordListIndex())
      })
    },
    writeBundle: () => {
      const write = (file, text) => {
        fs.mkdirSync(path.dirname(path.join(outDir, file)), { recursive: true })
        fs.writeFileSync(path.join(outDir, file), text)
      }
      const indexHtml = fs.readFileSync(path.join(outDir, 'index.html'), 'utf-8')
      Object.keys(APP_PAGES).forEach((name) => write(`${name}.html`, createAppPage(indexHtml, name)))
      Object.keys(WORD_LISTS).forEach((address) => write(`wordlist/${address}/index.html`, createWordListPage(address)))
      write('wordlist/index.html', createWordListIndex())
      Object.entries(CHANGELOG_PAGES).forEach(([language, { address }]) => write(`${address}index.html`, createChangelogPage(language)))
      write('sitemap.xml', createSitemap())
    },
  }
}

module.exports = { APP_PAGES, createAppPage, createSitemap, searchPagesPlugin }
