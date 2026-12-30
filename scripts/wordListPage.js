// The page of a dictionary for people who search for its words. It has every word in its HTML and needs no script to be read,
// unlike the app, so it is written by a build and shares nothing with the app but the colors.
const fs = require('fs')
const path = require('path')
const { listDictionaries, loadSource, readJson, readWords } = require('./dictionaries')
const { LIBRARY, OTHER_MEANINGS, PHRASES, pickExample } = require('./examples')

const { stripPhoneticMarks } = loadSource('utils/phonetic.ts')

const root = path.join(__dirname, '..')
const SITE = 'https://qwerty.kaiyi.cool/'
/** The same as CHAPTER_LENGTH in src/constants. */
const CHAPTER_LENGTH = 20
/** The chapters with example sentences, where a list says nothing else. The rest are in the practice. */
const CHAPTERS_WITH_EXAMPLES = 5

/**
 * What a page says that is not in src/resources/dictionary.ts. The key is the address, below /wordlist/, and stays as it is once a
 * search engine knows it. `outline` is a dictionary of a syllabus, to say how many words are in both. `related` are the dictionaries
 * for the same exam. No textbooks and no word books that are sold.
 */
const WORD_LISTS = {
  cet4: {
    dict: 'cet4',
    exam: '四级',
    chaptersWithExamples: Infinity,
    title: '大学英语四级单词表（CET-4）',
    introduction: '四级常考词，顺序打乱，不含 the、school 这类基础词。',
    outline: 'cet4-outline',
    related: ['cet4-outline', 'cet4-common', 'cet4-sub', 'cet4-word-families'],
  },
  cet6: {
    dict: 'cet6',
    exam: '六级',
    chaptersWithExamples: Infinity,
    title: '大学英语六级单词表（CET-6）',
    introduction: '六级常考词，顺序打乱，近一半和四级单词表重复。',
    outline: 'cet6-outline',
    related: ['cet6-outline', 'cet6-common', 'cet6-sub', 'cet4'],
  },
  'cet-phrases': {
    dict: 'cet-phrases',
    exam: '四六级词组',
    heading: '四六级还有这几本',
    title: '四六级核心词组表',
    introduction: '四六级常考的词组和固定搭配，按字母排列。',
    isPhrases: true,
    related: ['cet4', 'cet6', 'cet4-outline', 'cet6-outline'],
  },
  kaoyan: {
    dict: 'kaoyan',
    exam: '考研',
    title: '考研英语单词表',
    introduction: '考研常考词，顺序打乱，不含基础词。',
    outline: 'kaoyan-outline',
    related: ['kaoyan-outline', 'kaoyan-common', 'kaoyan-phrases', 'kaoyan-rare-senses'],
  },
  'kaoyan-phrases': {
    dict: 'kaoyan-phrases',
    exam: '考研词组',
    heading: '考研还有这几本',
    title: '考研英语词组表',
    introduction: '考研常考的词组和固定搭配，按字母排列。',
    isPhrases: true,
    related: ['kaoyan', 'kaoyan-rare-senses', 'kaoyan-outline'],
  },
  'kaoyan-rare-senses': {
    dict: 'kaoyan-rare-senses',
    exam: '考研熟词僻义',
    heading: '考研还有这几本',
    title: '考研英语熟词僻义表',
    introduction: '词都认识，这里写的是它们在考研里常考的另一个意思，按字母排列。',
    // The sentences of the library are about the common meaning.
    chaptersWithExamples: 0,
    related: ['kaoyan', 'kaoyan-phrases', 'kaoyan-outline'],
  },
  tem4: {
    dict: 'level4',
    exam: '专四',
    title: '英语专业四级单词表（专四）',
    introduction: '英语专业四级词，顺序打乱，不含基础词。',
    outline: 'tem4-outline',
    related: ['tem4-outline', 'tem8-words'],
  },
  tem8: {
    dict: 'tem8-words',
    exam: '专八',
    title: '英语专业八级核心单词表（专八）',
    introduction: '专八的重点词。',
    related: ['level8', 'level4'],
  },
  gaokao: {
    dict: 'gaokao3500',
    exam: '高考',
    title: '高考英语单词表（3500 词）',
    introduction: '就是常说的「高考 3500 词」，含基础词，按字母排列。加上词组，所以比 3500 多一些。',
    related: ['gaokaozhentihexin', 'gaokao-yuedu-gaopin', 'zhongkaohexin'],
  },
  zhongkao: {
    dict: 'zhongkaohexin',
    exam: '中考',
    title: '中考英语核心单词表',
    introduction: '中考核心词，含基础词，顺序打乱。',
    related: ['gaokao3500', 'pets1'],
  },
  ielts: {
    dict: 'ielts',
    exam: '雅思',
    title: '雅思单词表（IELTS）',
    introduction: '雅思常考词，不含基础词，顺序打乱。',
    related: ['ielts-phrases', 'ielts_order', 'ielts-reading-topics'],
  },
  'ielts-phrases': {
    dict: 'ielts-phrases',
    exam: '雅思词组',
    heading: '雅思还有这几本',
    title: '雅思常用词组表（IELTS）',
    introduction: '雅思听说读写常用的词组和搭配，按字母排列。',
    isPhrases: true,
    related: ['ielts', 'ielts_order', 'ielts-reading-topics'],
  },
  toefl: {
    dict: 'toefl',
    exam: '托福',
    title: '托福单词表（TOEFL）',
    introduction: '托福常考词，顺序打乱。',
    related: ['toefl-order', 'toefl-writing', 'toeflad'],
  },
  gre: {
    dict: 'gre',
    exam: 'GRE',
    title: 'GRE 单词表',
    introduction: 'GRE 常考词，收词多，顺序打乱。',
    related: ['gre1500', 'GRE_equivalent', 'gmat'],
  },
  gmat: {
    dict: 'gmat',
    exam: 'GMAT',
    heading: '出国考试还有这几本',
    title: 'GMAT 单词表',
    introduction: 'GMAT 常考词，顺序打乱。',
    related: ['gre', 'toefl', 'ielts'],
  },
  sat: {
    dict: 'sat',
    exam: 'SAT',
    heading: 'SAT 和 ACT 还有这几本',
    title: 'SAT 单词表',
    introduction: 'SAT 常考词，顺序打乱。',
    related: ['sat-1700-2025-day-grouped', 'act-words', 'toefl'],
  },
  bec: {
    dict: 'bec3',
    exam: 'BEC',
    title: '剑桥商务英语单词表（BEC）',
    introduction: '商务英语考试常考词，顺序打乱。',
    related: ['bec-preliminary', 'bec-vantage', 'bec-higher'],
  },
  toeic: {
    dict: 'toeic-3500',
    exam: '托业',
    heading: '职场和商务英语还有这几本',
    title: '托业单词表（TOEIC）',
    introduction: '托业考试的词和少量短语，按字母排列。',
    related: ['bec3', 'bec-preliminary', 'bec-vantage'],
  },
  zhuanshengben: {
    dict: '3000_ClassRoom_English_Words',
    exam: '专升本',
    title: '专升本英语单词表',
    introduction: '专升本词汇，含 a、the 这类基础词，按字母排列。',
    related: ['adult self-study examination', 'zhuan-cha-ben-ying-yu', 'zhuan-sheng-ben-xue-shi'],
  },
  xuewei: {
    dict: 'adult-bachelor-english',
    exam: '学位英语',
    title: '成人学士学位英语单词表',
    introduction: '成人本科学士学位英语水平考试大纲词汇，含基础词和短语。',
    related: ['zhuan-sheng-ben-xue-shi', 'self-taught-english1', '3000_ClassRoom_English_Words'],
  },
  programmer: {
    dict: 'coder',
    exam: '程序员',
    title: '程序员常用英语单词表',
    introduction: '编程里常见的英文单词，从最常见的排起。',
    related: ['itVocabulary', 'algorithm-dsa-english', 'modern-dev-cli'],
  },
}

const addressOfDict = new Map(Object.entries(WORD_LISTS).map(([address, { dict }]) => [dict, address]))

/** A server may give the same page without the slash at the end, so a link goes up to the root of the site first. */
const toList = (address) => `../../wordlist/${address}/`

/** Reads what every page needs once. A server for development reads it again after a restart. */
let shared
const readShared = () =>
  (shared ??= {
    dictionaries: new Map(listDictionaries().map((dictionary) => [dictionary.id, dictionary])),
    examples: [LIBRARY, OTHER_MEANINGS, PHRASES].map(readJson),
    colors: readColors(),
  })

const escapeHtml = (text) =>
  String(text).replace(/[&<>"]/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[character])
/** The dictionaries have a space after some of the Chinese punctuation, which is wide already. */
const toMeaning = ({ trans }) => trans.map((text) => escapeHtml(text.replace(/([，；、。]) +/g, '$1'))).join('&emsp;')

/** The colors of the site, as they are in src/styles, without what only Tailwind understands. */
const readColors = () => {
  const read = (name) => fs.readFileSync(path.join(root, 'src/styles', name), 'utf-8')
  const palette = read('theme.css').match(/--color-(gray|indigo)-\d+: [^;]+;/g)
  const tokens = read('tokens.css').split('@theme')[0]
  return `:root{--color-white:#fff;${palette.join('')}}${tokens}`
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

const STYLE = `
*{box-sizing:border-box}
html{color-scheme:light;scroll-padding-top:72px;-webkit-text-size-adjust:100%}
html.dark{color-scheme:dark}
body{margin:0;background:var(--background);color:var(--foreground);font:16px/1.65 system-ui,-apple-system,"PingFang SC","Microsoft YaHei","Noto Sans SC",sans-serif}
a{color:var(--brand);text-underline-offset:3px;text-decoration-color:var(--brand-line)}
:focus-visible{outline:2px solid var(--ring);outline-offset:2px;border-radius:4px}
.wrap{max-width:960px;margin:0 auto;padding:0 20px}
header.wrap{display:flex;align-items:center;gap:24px;height:56px}
header a{white-space:nowrap;color:var(--muted-foreground);text-decoration:none;font-size:14px}
header a:hover{color:var(--foreground)}
header .brand{display:flex;align-items:center;gap:10px;margin-right:auto;color:var(--foreground);font-weight:600;font-size:15px;white-space:nowrap}
.crumbs{margin:28px 0 0;font-size:13px;color:var(--muted-foreground)}
.crumbs a{color:inherit;text-decoration:none}
.crumbs a:hover{color:var(--foreground)}
h1{margin:8px 0 0;font-size:34px;line-height:1.25;letter-spacing:-.01em;text-wrap:balance}
h2{margin:0;font-size:20px;line-height:1.4}
h1 span,.chapter i span{display:inline-block}
.lead{max-width:40em;margin:12px 0 0;color:var(--muted-foreground);text-wrap:pretty}
.actions{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:24px 0 0}
.actions button{display:none;height:40px;padding:0 14px;border:0;border-radius:8px;background:none;color:var(--secondary-foreground);font:inherit;font-size:15px;cursor:pointer}
.actions button:hover{background:var(--accent)}
.actions button:active{background:var(--accent-press)}
.js .actions button{display:block}
.go{display:inline-flex;align-items:center;height:40px;padding:0 20px;border-radius:8px;background:linear-gradient(to bottom,rgb(255 255 255/.1),transparent 60%) var(--primary);box-shadow:inset 0 1px 0 var(--key-light),inset 0 -2px 0 var(--key-shade),0 1px 2px var(--shadow-far);color:var(--primary-foreground);font-size:15px;font-weight:500;text-decoration:none}
.go:hover{background-color:var(--primary-hover)}
.go:active{translate:0 1px}
section{margin-top:48px}
.books{margin:12px 0 0;padding:0;list-style:none}
.books li{display:grid;grid-template-columns:13em 5em 1fr;gap:0 16px;padding:10px 0;border-top:1px solid var(--border);font-size:15px}
.books span{color:var(--muted-foreground);text-wrap:pretty}
.books .count{text-align:right;font-variant-numeric:tabular-nums}
.tools{position:sticky;top:0;z-index:1;margin-top:48px;background:var(--background);border-bottom:1px solid var(--border)}
.tools .wrap{display:flex;flex-wrap:wrap;align-items:center;gap:8px 20px;min-height:56px;padding-top:8px;padding-bottom:8px}
.cover{display:none;margin:0;padding:3px;border:0;border-radius:8px;background:var(--muted)}
.js .cover{display:flex}
.cover label{position:relative;padding:3px 12px;border-radius:6px;color:var(--muted-foreground);font-size:14px;cursor:pointer}
.cover label:has(:checked){background:var(--segment);color:var(--foreground);box-shadow:0 1px 2px var(--shadow-far)}
.cover label:has(:focus-visible){outline:2px solid var(--ring)}
.cover input{position:absolute;opacity:0}
.jump{margin-left:auto;font-size:14px;color:var(--muted-foreground)}
.jump select{height:32px;margin-left:8px;padding:0 8px;border:1px solid var(--input);border-radius:8px;background:var(--popover);color:var(--foreground);font:inherit}
html:not(.js) .jump{display:none}
.chapter{margin-top:40px;content-visibility:auto;contain-intrinsic-size:auto 960px}
.chapter ol{margin:8px 0 0;padding:0;list-style:none}
.chapter li{display:grid;grid-template-columns:12em 15em 1fr;gap:0 16px;padding:9px 0;border-top:1px solid var(--border)}
.chapter b{font-weight:600}
.chapter b,.chapter .m{overflow-wrap:anywhere}
.chapter i{color:var(--muted-foreground);font-style:normal;font-size:14px;line-height:26px}
.chapter p{margin:4px 0 0;grid-column:3;font-size:14px;color:var(--muted-foreground)}
.chapter p span{display:block}
.cover-meaning .m,.cover-word .w{border-radius:4px;background:var(--muted);color:transparent;cursor:pointer;-webkit-user-select:none;user-select:none}
.cover-meaning .m.on,.cover-word .w.on{background:none;color:inherit;-webkit-user-select:auto;user-select:auto}
.others{display:flex;flex-wrap:wrap;gap:8px 20px;margin:12px 0 0;font-size:15px}
.top{margin-top:44px}
.top+.lead{max-width:none}
.cards{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin-top:14px}
.card{display:grid;grid-template:auto 1fr auto/1fr auto;gap:4px 12px;padding:16px 18px;border:1px solid var(--border);border-radius:12px;color:inherit;text-decoration:none;transition:background-color .15s,border-color .15s}
.card:hover{border-color:var(--input);background:var(--accent)}
.card:active{background:var(--accent-press)}
.card:focus-visible{border-radius:12px}
.card b{font-size:17px;font-weight:600}
.card .count{color:var(--muted-foreground);font-size:14px;line-height:28px;font-variant-numeric:tabular-nums}
.card .about{grid-column:1/-1;text-wrap:pretty;font-size:14px;color:var(--muted-foreground)}
.note{margin:24px 0 0;font-size:13px;color:var(--muted-foreground)}
details{margin-top:12px;font-size:13px;color:var(--muted-foreground)}
details ul{padding-left:1.4em}
footer{margin-top:72px;border-top:1px solid var(--border);font-size:13px;color:var(--muted-foreground)}
footer .wrap{display:flex;flex-wrap:wrap;gap:8px 20px;padding-top:24px;padding-bottom:40px}
footer a{color:inherit}
@media screen and (min-width:761px){
.chapter li{grid-template-rows:auto 1fr}
.chapter .m{grid-area:1/3}
.chapter b{grid-area:1/1}
.chapter i{grid-area:1/2/3}
}
@media (max-width:760px){
.top{margin-top:28px}
.cards{grid-template-columns:1fr;gap:8px}
h1{font-size:27px}
header.wrap{gap:18px}
.go,.actions button{height:44px}
.books li{grid-template-columns:1fr auto}
.books .about{grid-column:1/-1}
.tools .wrap{justify-content:space-between;gap:8px}
.cover label{padding:6px 8px}
.jump{margin-left:0}
.jump select{width:88px;height:40px;font-size:16px;margin-left:0}
.jump span{position:absolute;clip-path:inset(50%)}
.chapter li{grid-template-columns:auto 1fr;gap:0 12px}
.chapter .m,.chapter p{grid-column:1/-1}
}
@media (max-width:359px){
header.wrap{gap:12px}
header .brand{gap:6px}
.actions{gap:4px}
.go{padding:0 14px}
.actions button{padding:0 9px}
}
@page{margin:14mm 12mm}
@media print{
header,.tools,.actions,.lead,footer,.crumbs,section:not(.chapter),details,.note{display:none!important}
body{font-size:9.5pt;line-height:1.4}
.wrap{max-width:none;padding:0}
h1{font-size:18pt}
#words{columns:2;column-gap:8mm;margin-top:10pt}
.chapter{margin:0 0 8pt;content-visibility:visible}
.chapter h2{font-size:11pt;break-after:avoid}
.chapter ol{margin-top:2pt}
.chapter li{display:block;padding:2.5pt 0;break-inside:avoid}
.chapter i{margin:0 5pt;font-size:8pt;line-height:inherit}
.chapter p{display:none}
.cover-meaning .m,.cover-word .w{background:none}
.cover-word .chapter li{display:grid;grid-template-columns:9em 1fr;gap:0 8pt}
.cover-word .chapter li>*{grid-column:2;margin:0}
.cover-word .chapter li>.w{grid-column:1;grid-row:1/3;border-bottom:1px solid #999;border-radius:0}
.cover-meaning .chapter li{border-top:0}
.cover-meaning .m{display:block;border-bottom:1px solid #999;border-radius:0}
}
`

/** Covers one side of the list, and leads to a chapter. The page is complete without it. */
const SCRIPT = `
(function(d){
var root=d.documentElement
var list=d.getElementById('words')
d.querySelector('.cover').addEventListener('change',function(event){
root.classList.remove('cover-meaning','cover-word')
if(event.target.value)root.classList.add('cover-'+event.target.value)
list.querySelectorAll('.on').forEach(function(shown){shown.classList.remove('on')})
})
list.addEventListener('click',function(event){
var item=event.target.closest('li')
var covered=root.classList.contains('cover-word')?'.w':root.classList.contains('cover-meaning')?'.m':''
if(item&&covered&&event.target.closest(covered))item.querySelectorAll(covered).forEach(function(part){part.classList.toggle('on')})
})
d.querySelector('.jump select').addEventListener('change',function(event){
if(event.target.value)location.hash='chapter-'+event.target.value
})
d.getElementById('print').addEventListener('click',function(){print()})
var wasDark=false
addEventListener('beforeprint',function(){wasDark=root.classList.contains('dark');root.classList.remove('dark')})
addEventListener('afterprint',function(){if(wasDark)root.classList.add('dark')})
d.getElementById('download').addEventListener('click',function(){
var rows=[['章','单词','音标','释义','例句','例句翻译','例句来源']]
var sources={}
d.querySelectorAll('.credits li').forEach(function(credit){
var text=''
credit.childNodes.forEach(function(part){text+=part.textContent+(part.href?'（'+part.href+'）':'')})
var end=text.indexOf('：')
sources[' '+text.slice(0,end)]='Tatoeba，'+text.slice(end+1)+'，CC BY 2.0 FR'
})
list.querySelectorAll('.chapter').forEach(function(chapter,index){
chapter.querySelectorAll('li').forEach(function(item){
var row=[index+1].concat(['b','i','li>.m','p .w','p .m'].map(function(part){
var found=item.querySelector(part)
return found?found.textContent.replace(/\\s+/g,' ').trim():''
}))
row.push(row[4]?sources[' '+row[1]]||'AI 生成':'')
rows.push(row)
})
})
var used=rows[0].map(function(_,column){return rows.slice(1).some(function(row){return row[column]})})
var text=rows.map(function(row){
return row.filter(function(_,column){return used[column]}).map(function(value){
value=String(value)
if(/^[=+@-]/.test(value))value=' '+value
return '"'+value.replace(/"/g,'""')+'"'
}).join(',')
}).join('\\r\\n')
var link=d.createElement('a')
link.href=URL.createObjectURL(new Blob(['\\ufeff'+text],{type:'text/csv;charset=utf-8'}))
link.download=d.querySelector('h1').textContent+'.csv'
link.click()
setTimeout(function(){URL.revokeObjectURL(link.href)},60000)
})
})(document)
`

const DARK_MODE = `
(function(){
var saved=null
try{saved=localStorage.getItem('isOpenDarkModeAtom')}catch(error){}
var root=document.documentElement
root.classList.add('js')
if(saved==='true'||(saved!=='false'&&matchMedia('(prefers-color-scheme: dark)').matches))root.classList.add('dark')
})()
`

const toPhonetic = (word) => {
  const [usphone, ukphone] = [word.usphone, word.ukphone].map(stripPhoneticMarks)
  const phones =
    usphone && ukphone && usphone !== ukphone
      ? [`美 /${usphone}/`, `英 /${ukphone}/`]
      : [usphone || ukphone].filter(Boolean).map((phone) => `/${phone}/`)
  return phones.map((phone) => `<span>${escapeHtml(phone)}</span>`).join(' ')
}

/** A page with the head, the links and the colors that all of them have. `up` leads to the root of the site. */
const renderPage = ({ title, name, description, url, up, data, main, script = '' }) => `<!doctype html>
<html lang="zh-Hans">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${escapeHtml(title)} · Qwerty Learner</title>
<meta name="description" content="${escapeHtml(description)}" />
<link rel="canonical" href="${url}" />
<meta property="og:type" content="website" />
<meta property="og:url" content="${url}" />
<meta property="og:title" content="${escapeHtml(name)}" />
<meta property="og:description" content="${escapeHtml(description)}" />
<meta property="og:image" content="${SITE}og-image.png" />
<meta property="og:site_name" content="Qwerty Learner" />
<meta property="og:locale" content="zh_CN" />
<meta name="format-detection" content="telephone=no" />
<link rel="icon" href="${up}favicon.ico" />
<script async src="https://www.googletagmanager.com/gtag/js?id=G-3FTEQXFKNF"></script>
<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());gtag('config','G-3FTEQXFKNF')</script>
<script>${DARK_MODE}</script>
<script type="application/ld+json">${JSON.stringify(data)}</script>
<style>${readShared().colors}${STYLE}</style>
</head>
<body>
<header class="wrap">
<a class="brand" href="${up}"><img src="${up}about/logo.svg" width="28" height="28" alt="" />Qwerty Learner</a>
<a href="${up}gallery">词库</a>
<a href="${up}articles">文章</a>
<a href="${up}about/">介绍</a>
</header>
${main}
<footer><div class="wrap">
<a href="${up}">Qwerty Learner</a>
<a href="${up}changelog/">更新日志</a>
<a href="https://github.com/RealKai42/qwerty-learner">GitHub</a>
<a href="https://beian.miit.gov.cn">鲁ICP备2022030649号</a>
</div></footer>
${script && `<script>${script}</script>`}
</body>
</html>
`

const createBreadcrumbs = (steps) => ({
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: [['Qwerty Learner', SITE], ...steps].map(([name, item], index) => ({
    '@type': 'ListItem',
    position: index + 1,
    name,
    item,
  })),
})

const createWordListPage = (address) => {
  const {
    dict: dictId,
    exam,
    heading,
    title,
    introduction,
    outline,
    related,
    isPhrases = false,
    chaptersWithExamples = CHAPTERS_WITH_EXAMPLES,
  } = WORD_LISTS[address]
  const { dictionaries, examples } = readShared()
  const getDictionary = (id) => {
    const dictionary = dictionaries.get(id)
    if (!dictionary) throw new Error(`The page /wordlist/${address}/ needs the dictionary ${id}, which does not exist`)
    return dictionary
  }
  const dict = getDictionary(dictId)
  const words = readWords(dict.url)
  const chapterCount = Math.ceil(words.length / CHAPTER_LENGTH)
  const url = `${SITE}wordlist/${address}/`
  const practice = (id) => `../../gallery?dict=${encodeURIComponent(id)}`

  const [count, item] = isPhrases ? [`${words.length} 个词组`, '词组'] : [`${words.length} 个词`, '单词']
  const missing = words.filter((word) => !toPhonetic(word)).length
  /** Most phrases have no phonetics. */
  const hasPhonetics = missing < words.length / 4
  const sources = []
  let exampleCount = 0
  const renderExample = (word) => {
    const example = pickExample(...examples, word)
    if (!example?.zh) return ''
    exampleCount += 1
    if (example.tatoeba) sources.push({ word: word.name, ...example.tatoeba })
    return `<p><span lang="en" class="w">${escapeHtml(example.en)}</span><span class="m">${escapeHtml(example.zh)}</span></p>`
  }
  const renderWord = (word, hasExample) =>
    `<li><b lang="en" class="w">${escapeHtml(word.name)}</b><i>${toPhonetic(word)}</i><span class="m">${toMeaning(word)}</span>${hasExample ? renderExample(word) : ''}</li>`
  const chapters = Array.from({ length: chapterCount }, (_, index) => {
    const items = words.slice(index * CHAPTER_LENGTH, (index + 1) * CHAPTER_LENGTH)
    return `<section class="chapter" id="chapter-${index + 1}"><h2>第 ${index + 1} 章</h2><ol>
${items.map((word) => renderWord(word, index < chaptersWithExamples)).join('\n')}
</ol></section>`
  })

  const hasAllExamples = exampleCount === words.length
  const parts = [hasPhonetics && '音标', '中文释义', hasAllExamples && '例句'].filter(Boolean)
  const content = parts.length > 1 ? `${parts.slice(0, -1).join('、')}和${parts.at(-1)}` : parts[0]
  const description = `${title}：${count}，附${content}，分成 ${chapterCount} 章，可以遮住释义或${item}自测、打印、下载，也可以直接打字练习。免费，不用注册。`
  const createLead = () => {
    const text = `一共 ${count}，${missing ? '附' : '每个都有'}${content}，分成 ${chapterCount} 章。${escapeHtml(introduction)}`
    if (!outline) return text
    const outlineWords = new Set(readWords(getDictionary(outline).url).map(({ name }) => name))
    const inOutline = words.filter(({ name }) => outlineWords.has(name)).length
    return `${text}其中 ${inOutline} 个也在<a href="${practice(outline)}">${escapeHtml(getDictionary(outline).name)}</a>里。`
  }

  const books = related.map((id) => {
    const { name, length, description } = getDictionary(id)
    const href = addressOfDict.has(id) ? toList(addressOfDict.get(id)) : practice(id)
    return `<li><a href="${href}">${escapeHtml(name)}</a><span class="count">${length} 词</span><span class="about">${escapeHtml(description)}</span></li>`
  })
  const others = Object.entries(WORD_LISTS)
    .filter(([other]) => other !== address)
    .map(([other, list]) => `<a href="${toList(other)}">${escapeHtml(list.exam)}</a>`)
  const link = (id, text) => `<a href="https://tatoeba.org/zh-cn/sentences/show/${id}">${escapeHtml(text)}</a>`
  const credits = sources.map(
    ({ word, id, author, zhId, zhAuthor, edited }) =>
      `<li>${escapeHtml(word)}：英文 ${link(id, author)}，中文 ${zhId ? link(zhId, zhAuthor) : escapeHtml(zhAuthor)}${
        edited ? '，有修改' : ''
      }</li>`,
  )
  const place = hasAllExamples || chaptersWithExamples === Infinity ? '' : `前 ${chaptersWithExamples} 章的`
  const examplesNote = sources.length
    ? `<details><summary>例句来源</summary>
<p>${place}例句，下面列出的来自 Tatoeba（CC BY 2.0 FR），其余由 AI 生成。</p>
<ul class="credits">
${credits.join('\n')}
</ul>
</details>`
    : exampleCount
      ? `<p class="note">${place}例句由 AI 生成。</p>`
      : ''
  const breadcrumbs = createBreadcrumbs([['单词表', `${SITE}wordlist/`], [title]])

  return renderPage({
    title: `${title}可打印下载：${count}，带${content.replace('中文', '')}`,
    name: title,
    description,
    url,
    up: '../../',
    data: breadcrumbs,
    script: SCRIPT,
    main: `<main>
<div class="wrap">
<nav class="crumbs" aria-label="当前位置"><a href="../../wordlist/">单词表</a> / ${escapeHtml(exam)}</nav>
<h1>${title.replace(/（.*）$|单词表|词组表|熟词僻义表/g, '<span>$&</span>')}</h1>
<p class="lead">${createLead()}</p>
<p class="actions"><a class="go" href="${practice(dictId)}">打字练这本词典</a><button type="button" id="print">打印</button><button type="button" id="download">下载表格</button></p>
<section>
<h2>${escapeHtml(heading ?? `${exam}还有这几本`)}</h2>
<ul class="books">
${books.join('\n')}
</ul>
</section>
</div>
<div class="tools"><div class="wrap">
<fieldset class="cover" aria-label="自测">
<label><input type="radio" name="cover" value="" checked autocomplete="off" />全部显示</label>
<label><input type="radio" name="cover" value="meaning" autocomplete="off" />遮住释义</label>
<label><input type="radio" name="cover" value="word" autocomplete="off" />遮住${item}</label>
</fieldset>
<label class="jump"><span>跳到</span><select autocomplete="off"><option value="">选一章</option>${chapters
      .map((_, index) => `<option value="${index + 1}">第 ${index + 1} 章</option>`)
      .join('')}</select></label>
</div></div>
<div class="wrap" id="words">
${chapters.join('\n')}
${examplesNote}
<section>
<h2>其他单词表</h2>
<p class="others">${others.join('\n')}</p>
</section>
</div>
</main>`,
  })
}

/** The way to all word lists, for people and for search engines. */
const GROUPS = [
  ['四六级和考研', ['cet4', 'cet6', 'cet-phrases', 'kaoyan', 'kaoyan-phrases', 'kaoyan-rare-senses']],
  ['升学和英语专业', ['zhongkao', 'gaokao', 'zhuanshengben', 'xuewei', 'tem4', 'tem8']],
  ['出国', ['ielts', 'ielts-phrases', 'toefl', 'sat', 'gre', 'gmat']],
  ['工作', ['bec', 'toeic', 'programmer']],
]

const createWordListIndex = () => {
  const { dictionaries } = readShared()
  const missing = Object.keys(WORD_LISTS).filter((address) => !GROUPS.some(([, addresses]) => addresses.includes(address)))
  if (missing.length) throw new Error(`The page /wordlist/ does not lead to ${missing}`)
  const total = Object.keys(WORD_LISTS).length
  const url = `${SITE}wordlist/`
  const renderCard = (address) => {
    const { dict, exam, introduction, isPhrases } = WORD_LISTS[address]
    const { length } = dictionaries.get(dict)
    return `<a class="card" href="../wordlist/${address}/"><b>${escapeHtml(exam)}</b><span class="count">${length} ${isPhrases ? '个' : '词'}</span><span class="about">${escapeHtml(introduction)}</span></a>`
  }
  return renderPage({
    title: `英语单词表：四六级、考研、雅思等 ${total} 份，可打印下载`,
    name: '英语单词表',
    description: `${total} 份英语单词表：四级、六级、考研、专四、专八、中考、高考、雅思、托福、GRE、商务英语、程序员英语。每个词都有中文释义，可以遮住自测、打印、下载，也可以直接打字练习。免费，不用注册。`,
    url,
    up: '../',
    data: createBreadcrumbs([['单词表']]),
    main: `<main class="wrap">
<h1 class="top">英语单词表</h1>
<p class="lead">每个词都有中文释义，可以遮住一边自测、打印，或者下载成表格。想练的时候，点一下就能打字。</p>
${GROUPS.map(([name, addresses]) => `<section>\n<h2>${name}</h2>\n<div class="cards">\n${addresses.map(renderCard).join('\n')}\n</div>\n</section>`).join('\n')}
</main>`,
  })
}

module.exports = { DARK_MODE, SITE, WORD_LISTS, createBreadcrumbs, createWordListIndex, createWordListPage, escapeHtml }
