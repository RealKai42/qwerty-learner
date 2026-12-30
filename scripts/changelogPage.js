// The page of all updates since 2021, in Chinese and in English. It has everything in its HTML, like the word lists, and a build
// writes it from the files in /changelog. See changelog/README.md for how to add an update.
const fs = require('fs')
const path = require('path')
const { readJson } = require('./dictionaries')
const { DARK_MODE, SITE, createBreadcrumbs, escapeHtml } = require('./wordListPage')

const root = path.join(__dirname, '..')
const REPOSITORY = 'https://github.com/RealKai42/qwerty-learner'
const FIRST_DAY = '2021-01-23'
/** The day this page went online, not that of the first update in it. */
const PUBLISHED = '2026-12-30'
/** The day the site was first online. The donation dialog and the introduction count from it too (PROJECT_START in src/constants). */
const PROJECT_START = '2021-01-21'
/** More small changes than this in a month are folded, when the month also has bigger ones. */
const MOST_SMALL_CHANGES = 6
/** Accounts that GitHub does not have any more. */
const GONE = new Set(['Dalufishe'])

/** The serif letters of the opening. The files in public/changelog have no others, so a new character needs new files. */
const SERIF_LETTERS = fs.readFileSync(path.join(root, 'changelog/serif-letters.txt'), 'utf-8')

const PAGES = {
  zh: { address: 'changelog/', up: '../', lang: 'zh-Hans', locale: 'zh_CN' },
  en: { address: 'changelog/en/', up: '../../', lang: 'en', locale: 'en_US' },
}

const formatDate = (date, language, options) =>
  new Intl.DateTimeFormat(language === 'zh' ? 'zh-CN' : 'en-GB', { timeZone: 'UTC', ...options }).format(new Date(`${date}T00:00Z`))
const toNumbers = (date) => date.split('-').map(Number)
const countDays = (date) => Math.round((Date.parse(date) - Date.parse(PROJECT_START)) / 864e5)

const CHINESE_NUMBERS = '零一二三四五六七八九十'
const ENGLISH_NUMBERS = 'zero one two three four five six seven eight nine ten'.split(' ')
/** How long the project has been there: nearly six years, six years, or over six years. */
const describeAge = (date, language) => {
  const years = countDays(date) / 365.25
  const isNearly = years % 1 > 0.8
  const count = isNearly ? Math.ceil(years) : Math.floor(years)
  if (language === 'zh') return `${isNearly ? '近' : ''}${CHINESE_NUMBERS[count] ?? count}年${isNearly ? '' : '多'}`
  return `${isNearly ? 'nearly' : 'over'} ${ENGLISH_NUMBERS[count] ?? count} years`
}

const TEXTS = {
  zh: {
    name: '更新日志',
    title: (count) => `更新日志：2021 年以来的 ${count} 项更新`,
    description: (count) =>
      `Qwerty Learner 从 2021 年 1 月 23 日的第一个提交到今天，一共 ${count} 项更新：词典、发音、默写、错题本、例句、文章、手机版。每一项都写明日期、改了什么、是谁做的。`,
    back: '返回练习',
    otherLanguage: 'EN',
    headline: (age) => [`${age}，`, '第一个单词', '一直是 cancel'],
    lead: (count) => `变的是它周围的一切。下面${CHINESE_NUMBERS[count] ?? count}张图，用当年的代码重新跑起来截的。`,
    fullDate: (date) => '$1 年 $2 月 $3 日'.replace(/\$(\d)/g, (_, index) => toNumbers(date)[index - 1]),
    shortDate: (date) => `${toNumbers(date)[1]} 月 ${toNumbers(date)[2]} 日`,
    month: (date) => `${toNumbers(date)[1]} 月`,
    screen: (date, dictionaries) => [`${TEXTS.zh.fullDate(date)}，`, `第 ${countDays(date)} 天，${dictionaries} 本词典`],
    caption: (name, date) => `${name}，${TEXTS.zh.fullDate(date)}。用当时的代码重新运行后截图`,
    practice: '练习页',
    years: '年份',
    screens: '各年的练习页',
    all: '全部',
    highlights: '要点',
    more: (count) => `还有 ${count} 项小改动`,
    people: '新加入的人',
    firstCommit: '凌晨 1 点 05 分，第一个提交',
    links: [
      ['', '练习'],
      ['gallery', '词库'],
      ['articles', '文章'],
      ['wordlist/', '单词表'],
      ['about/', '介绍'],
    ],
  },
  en: {
    name: 'Changelog',
    title: (count) => `Changelog: ${count} updates since 2021`,
    description: (count) =>
      `All ${count} updates of Qwerty Learner since its first commit on 23 January 2021: dictionaries, pronunciation, dictation, the error book, examples, articles and the phone version. Each has its date and the people who made it.`,
    back: 'Practice',
    otherLanguage: '中文',
    headline: (age) => [`For ${age}, the first word has been “cancel”`],
    lead: (count) =>
      `Everything around it has changed. These ${ENGLISH_NUMBERS[count] ?? count} screens come from running each year’s code again.`,
    fullDate: (date) => formatDate(date, 'en', { year: 'numeric', month: 'long', day: 'numeric' }),
    shortDate: (date) => formatDate(date, 'en', { month: 'short', day: 'numeric' }),
    month: (date) => formatDate(date, 'en', { month: 'long' }),
    screen: (date, dictionaries) => [`${TEXTS.en.fullDate(date)}, `, `day ${countDays(date)}, ${dictionaries} dictionaries`],
    caption: (name, date) => `${name}, ${TEXTS.en.fullDate(date)}, from running that day’s code`,
    practice: 'The practice page',
    years: 'Years',
    screens: 'The practice page of each year',
    all: 'All',
    highlights: 'Highlights',
    more: (count) => `${count} smaller changes`,
    people: 'New people',
    firstCommit: '1:05 am, the first commit',
    links: [
      ['', 'Practice'],
      ['gallery', 'Dictionaries'],
      ['articles', 'Articles'],
      ['about/', 'About'],
    ],
  },
}

/** Reads the updates, and says what is wrong with them, because people write them by hand. */
const readChangelog = () => {
  const entries = readJson('changelog/entries.json')
  const { screens, years } = readJson('changelog/years.json')
  const places = {}
  entries.forEach((entry, index) => {
    const fail = (problem) => {
      throw new Error(`changelog/entries.json, ${entry.date} ${entry.zh?.[0]}: ${problem}`)
    }
    if (!/^\d{4}-\d\d-\d\d$/.test(entry.date) || Number.isNaN(Date.parse(entry.date))) fail('the date is not like 2026-12-30')
    if (index && entry.date > entries[index - 1].date) fail('it is newer than the one above it')
    if (entry.level && !['milestone', 'major'].includes(entry.level)) fail('the level is milestone, major or nothing')
    for (const language of ['zh', 'en']) if (entry[language]?.filter(Boolean).length !== 2) fail(`${language} needs a title and a text`)
    if (!entry.refs?.length) fail('it needs a pull request or a commit in refs')
    // An address below the page for each update, from its first reference, which several updates can share.
    const place = `update-${entry.refs[0]}`
    places[place] = (places[place] ?? 0) + 1
    entry.place = places[place] > 1 ? `${place}-${places[place]}` : place
  })
  return { entries, screens, years }
}

const createChangelogPage = (language) => {
  const { entries, screens, years } = readChangelog()
  const { address, up, lang, locale } = PAGES[language]
  const texts = TEXTS[language]
  const other = language === 'zh' ? 'en' : 'zh'
  const url = SITE + address
  const latest = entries[0].date

  const link = (href, text) => `<a href="${href}">${escapeHtml(text)}</a>`
  const toReference = (ref) =>
    typeof ref === 'number' ? link(`${REPOSITORY}/pull/${ref}`, `#${ref}`) : link(`${REPOSITORY}/commit/${ref}`, ref)
  const toPerson = (name, text = name) => (GONE.has(name) ? `<span>${escapeHtml(text)}</span>` : link(`https://github.com/${name}`, text))
  const renderImage = (file, alt, isLate = true) =>
    `<img src="${up}changelog/${file}.webp" alt="${escapeHtml(alt)}" width="1600" height="1000"${isLate ? ' loading="lazy"' : ''} />`
  const renderFigure = (file, caption) =>
    `<figure><div class="frame">${renderImage(file, caption)}</div><figcaption>${escapeHtml(caption)}</figcaption></figure>`

  // The oldest screen is at the back, and a script walks through them. Without one, the newest is in front.
  const renderScreen = ({ file, date }, index) =>
    `<div class="frame${index === screens.length - 1 ? ' on' : ''}" style="--behind:${screens.length - 1 - index}">${renderImage(file, `${texts.practice}${language === 'zh' ? '，' : ', '}${texts.fullDate(date)}`, false)}</div>`
  const renderScreenText = (screen, index) =>
    `<p${index === screens.length - 1 ? ' class="on"' : ''}><b>${texts
      .screen(screen.date, screen.dictionaries)
      .map((part) => `<span>${part}</span>`)
      .join('')}</b>${escapeHtml(screen[language])}</p>`
  const renderScreenButton = ({ date }, index) => {
    const [year, month] = toNumbers(date)
    const isSecond = screens.some((screen, place) => place !== index && toNumbers(screen.date)[0] === year) && index === 0
    return `<button type="button" aria-label="${texts.fullDate(date)}" aria-pressed="${index === screens.length - 1}">${year}${isSecond ? `.${month}` : ''}</button>`
  }
  const headline = texts.headline(describeAge(screens.at(-1).date, language))
  const opening = `<section class="opening">
<div class="wrap">
<h2>${headline.map((part) => `<span>${part}</span>`).join('')}</h2>
<p class="lead">${texts.lead(screens.length)}</p>
<div class="stack">${screens.map(renderScreen).join('')}</div>
<div class="screen-texts">${screens.map(renderScreenText).join('')}</div>
<div class="ticks" role="group" aria-label="${texts.screens}">${screens.map(renderScreenButton).join('')}</div>
</div>
</section>`
  const letters = `${opening.replace(/<[^>]+>/g, '')}`
  const missing = [...new Set(letters)].filter((letter) => letter.trim() && !SERIF_LETTERS.includes(letter))
  if (missing.length) throw new Error(`The serif letters in public/changelog lack ${missing.join('')}, see changelog/README.md`)

  const renderFacts = ({ date, refs, by }) =>
    `<div class="facts"><time datetime="${date}">${texts.shortDate(date)}</time>${refs.map(toReference).join('')}${
      by ? `<span class="who">${by.map((name) => toPerson(name, `@${name}`)).join('')}</span>` : ''
    }</div>`
  const renderBig = (entry) =>
    `<article id="${entry.place}"${entry.level === 'milestone' ? ' class="milestone"' : ''}><div><h4>${escapeHtml(entry[language][0])}</h4><p>${escapeHtml(entry[language][1])}</p></div>${renderFacts(entry)}</article>`
  const renderSmall = (entry) =>
    `<li id="${entry.place}"><div><b>${escapeHtml(entry[language][0])}</b> ${escapeHtml(entry[language][1])}</div>${renderFacts(entry)}</li>`

  const renderMonth = (month) => {
    const ofMonth = entries.filter(({ date }) => date.startsWith(month))
    // The first commit ends the page.
    const first = ofMonth.filter((entry) => entry === entries.at(-1))
    const big = ofMonth.filter((entry) => entry.level && !first.includes(entry))
    const small = ofMonth.filter((entry) => !entry.level && !first.includes(entry))
    const list = `<ul>\n${small.map(renderSmall).join('\n')}\n</ul>`
    const smallList = big.length && small.length > MOST_SMALL_CHANGES
    return `<section class="month" id="${month}">
<h3>${texts.month(`${month}-01`)}</h3>
<div>
${[
  ...big.map(renderBig),
  small.length && (smallList ? `<details><summary>${texts.more(small.length)}</summary>\n${list}\n</details>` : list),
  ...first.map(renderBig),
]
  .filter(Boolean)
  .join('\n')}
</div>
</section>`
  }

  const allYears = [...new Set(entries.map(({ date }) => date.slice(0, 4)))]
  const renderYear = (year) => {
    // A new year has updates before anybody has written about it.
    const about = years[year]
    const months = [...new Set(entries.filter(({ date }) => date.startsWith(year)).map(({ date }) => date.slice(0, 7)))]
    return `<section class="year" id="${year}">
<div class="wrap">
<header><div><h2>${year}</h2>${about?.[language] ? `<p>${escapeHtml(about[language])}</p>` : ''}</div>${
      about?.picture ? renderFigure(about.picture.file, texts.caption(about.picture[language], about.picture.date)) : ''
    }</header>
${months.map(renderMonth).join('\n')}
${about?.people?.length ? `<section class="month people"><h3>${texts.people}</h3><p>${about.people.map((name) => toPerson(name)).join('\n')}</p></section>` : ''}
</div>
</section>`
  }

  const title = `${texts.title(entries.length)} · Qwerty Learner`
  const description = texts.description(entries.length)
  const data = [
    createBreadcrumbs([[texts.name]]),
    {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      name: `Qwerty Learner ${texts.name}`,
      description,
      url,
      inLanguage: lang,
      datePublished: PUBLISHED,
      dateModified: latest,
    },
  ]
  const read = (file) => fs.readFileSync(path.join(root, 'changelog', file), 'utf-8')

  return `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
<title>${title}</title>
<meta name="description" content="${escapeHtml(description)}" />
<link rel="canonical" href="${url}" />
<link rel="alternate" hreflang="zh-Hans" href="${SITE}${PAGES.zh.address}" />
<link rel="alternate" hreflang="en" href="${SITE}${PAGES.en.address}" />
<link rel="alternate" hreflang="x-default" href="${SITE}${PAGES.zh.address}" />
<meta property="og:type" content="website" />
<meta property="og:url" content="${url}" />
<meta property="og:title" content="${title}" />
<meta property="og:description" content="${escapeHtml(description)}" />
<meta property="og:image" content="${SITE}og-image.png" />
<meta property="og:site_name" content="Qwerty Learner" />
<meta property="og:locale" content="${locale}" />
<meta name="twitter:card" content="summary_large_image" />
<meta name="format-detection" content="telephone=no" />
<link rel="icon" href="${up}favicon.ico" />
<script async src="https://www.googletagmanager.com/gtag/js?id=G-3FTEQXFKNF"></script>
<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());gtag('config','G-3FTEQXFKNF')</script>
<script>${DARK_MODE}</script>
<script type="application/ld+json">${JSON.stringify(data)}</script>
<style>${read('page.css').replaceAll('url(', `url(${up}changelog/`)}</style>
</head>
<body>
<header class="top wrap">
<a class="brand" href="${up}"><img src="${up}about/logo.svg" width="30" height="30" alt="" /><span>Qwerty Learner</span></a>
<h1>${texts.name}</h1>
<a href="${up}${PAGES[other].address}" lang="${PAGES[other].lang}" hreflang="${PAGES[other].lang}">${texts.otherLanguage}</a>
<a href="${up}">${texts.back}</a>
</header>
<main>
${opening}
<script>${read('opening.js')}</script>
<nav class="years" aria-label="${texts.years}"><div class="wrap">${allYears.map((year) => link(`#${year}`, year)).join('')}<button type="button" data-other="${texts.highlights}">${texts.all}</button></div></nav>
${allYears.map(renderYear).join('\n')}
<section class="first wrap">
<div><time datetime="${FIRST_DAY}T01:05:02+08:00">${texts.fullDate(FIRST_DAY)}</time><p>${texts.firstCommit}</p>${toReference(entries.at(-1).refs[0])}</div>
${renderFigure(screens[0].file, texts.caption(texts.practice, screens[0].date))}
</section>
</main>
<footer><div class="wrap">
${texts.links.map(([page, text]) => link(up + page, text)).join('\n')}
${link(REPOSITORY, 'GitHub')}
${link('https://beian.miit.gov.cn', '鲁ICP备2022030649号')}
</div></footer>
<script>${read('page.js')}</script>
</body>
</html>
`
}

/** The last update with new dictionaries, for the page of the dictionaries. One update can have several entries. */
const readNewDictionaries = () => {
  const { entries } = readChangelog()
  const { refs, place } = entries.find((entry) => entry.dictionaries)
  const together = entries.filter((entry) => entry.refs[0] === refs[0])
  return { count: together.reduce((sum, { dictionaries = 0 }) => sum + dictionaries, 0), place }
}

/** The latest of the bigger updates, for the introduction. */
const readLatestUpdates = () => {
  const { entries } = readChangelog()
  return entries
    .filter(({ level }) => level)
    .slice(0, 3)
    .map(({ date, place, zh, en }) => ({ date, place, zh, en }))
}

module.exports = { CHANGELOG_PAGES: PAGES, createChangelogPage, readChangelog, readLatestUpdates, readNewDictionaries }
