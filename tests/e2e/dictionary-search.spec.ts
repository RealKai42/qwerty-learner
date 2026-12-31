import { listDictionaries } from '../../scripts/dictionaries'
import { type Page, expect, test } from './setup'

const searchBox = (page: Page) => page.getByRole('searchbox', { name: '搜索词典' })
const cards = (page: Page) => page.getByRole('main').getByRole('button').filter({ hasText: / 词/ })
const count = (page: Page) => page.getByRole('status')

test.beforeEach(async ({ page }) => {
  await page.goto('/gallery')
  await expect(searchBox(page)).toBeFocused()
})

/** Closes the dictionary with Escape. In WebKit, the dialog ignores the key for some milliseconds after it gets the focus. */
async function closeDialog(page: Page) {
  await expect(page.locator('[role="dialog"] :focus, [role="dialog"]:focus')).toHaveCount(1)
  await page.waitForTimeout(300)
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toBeHidden()
}

const searches: [query: string, first: string, total?: number][] = [
  ['红宝书', '考研 hongbaoshu 2026', 4],
  ['考研红宝书 2026', '考研 hongbaoshu 2026', 1],
  ['雅思', 'IELTS'],
  ['四级', 'CET-4'],
  ['CET4', 'CET-4'],
  ['六级单词', 'CET-6'],
  ['四级 单词', 'CET-4'],
  ['四级大纲', '四级大纲词汇', 4],
  ['四级高频', '四级常用词（大纲精选）', 1],
  ['四级高频词', '四级常用词（大纲精选）', 1],
  ['六级高频词', 'CET-6 高频词', 2],
  ['考研高频词', '考研常用词（大纲补充）', 3],
  ['作文', '高中作文主题词', 4],
  ['雅思写作', '雅思写作话题词'],
  ['雅思口语', '雅思口语话题词'],
  ['读后续写', '高考读后续写描写词', 1],
  ['考研作文', '四六级考研写作词组', 1],
  ['复试', '考研复试英语', 1],
  ['教资', '教师资格证 英语学科术语', 1],
  ['护理', '护理英语', 2],
  ['航海', '航海英语', 1],
  ['法律英语', '法律英语'],
  ['ACCA', '会计与审计英语', 1],
  ['施工', '工程施工英语', 1],
  ['TCF', '法语常用词', 7],
  ['DELE', '西班牙语常用词', 6],
  ['TCF Canada', '加拿大法语：移民和生活', 1],
  ['菜单', '食材、做饭和点餐英语', 4],
  ['俚语', '网络用语和口语俚语', 1],
  ['AP 心理', 'AP 心理学词汇', 1],
  ['CEFR', 'CEFR 词汇 C1', 5],
  ['上教版', '上教版 新教材 必修 1'],
  ['恋词', '考研真题词汇', 1],
  ['AWL', 'AWL 学术词汇', 1],
  ['公共英语二级', 'PETS 二级', 1],
  ['考博', '考博英语词汇', 1],
  ['同等学力', '同等学力申硕词汇', 1],
  ['专四', '专四'],
  ['新视野2', '新视野 读写教程 第二册', 2],
  ['高级英语', '英语专业 高级英语 第一册', 5],
  ['21世纪', '21 世纪大学英语 第一册', 4],
  ['新世纪大学英语', '新世纪大学英语 第一册', 10],
  ['二十一世纪', '21 世纪大学英语 第一册', 4],
  ['大学英语精读', '大学英语 精读 第一册', 6],
  ['Ogden', 'Basic English 850', 1],
  ['托业', 'TOEIC 词汇', 2],
  ['词组', '四六级核心词组'],
  ['考研词组', '考研词组'],
  ['熟词生义', '考研熟词僻义', 1],
  ['雅思词组', '雅思词组'],
  ['医学', '医学英语词汇'],
  ['AB级', '英语应用能力 A、B 级', 1],
  ['托福', 'TOEFL'],
  ['人教版三年级', '人教版 新教材 三上', 8],
  // The whole name of a textbook finds the edition of today first, as its short name does.
  ['人教版四年级上册', '人教版 新教材 四上'],
  ['人教版三年级上册', '人教版 新教材 三上'],
  ['人教版七年级上册', '人教版 新教材 七上'],
  ['外研版七年级上册', '外研版 新教材 七上'],
  ['外研七年级上册', '外研版 新教材 七上'],
  ['译林版四年级下册', '译林版 新教材 四下'],
  ['人教版七年级英语上册', '人教版 新教材 七上'],
  ['人教版 七年级 上册', '人教版 新教材 七上'],
  ['初一上册', '人教版 新教材 七上'],
  ['新世纪大学英语综合教程第一册，第二版', '新世纪大学英语 第一册'],
  ['七年级上', '人教版 新教材 七上'],
  ['人教版五年级下册', '人教版 旧版 五下'],
  ['人教精通三上', '人教精通版 新教材 三上', 1],
  ['湘少版', '湘少版 新教材 三上', 6],
  ['闽教版五年级', '闽教版 新教材 五上', 1],
  ['人教版七下', '人教版 新教材 七下', 2],
  ['七下新教材', '人教版 新教材 七下', 9],
  ['仁爱九上', '仁爱版 新教材 九上', 1],
  ['冀教版八下', '冀教版 新教材 八下', 2],
  ['北师大七上', '北师大版 新教材 七上', 1],
  ['旧版 三上', '人教版 旧版 三上'],
  ['外研初一', '外研版 新教材 七上'],
  ['高二', '人教版 新教材 选必 1'],
  ['高三', '高考 3500 词'],
  ['动词', 'Top words 动词'],
  ['新概念2', '新概念英语 新版 第二册', 4],
  ['新概念青少年版 3A', '新概念英语 青少版 3A', 1],
  ['高一', '人教版 新教材 必修 1', 25],
  ['选必1', '人教版 新教材 选必 1', 7],
  ['学位英语', '成人学士学位英语', 3],
  ['日语 N2', '日语单词 N2', 4],
  // The English words with German translations come after those for learning German.
  ['德语', '新一代大学德语 1'],
  ['高中德语', '高中德语（课标词汇）'],
  ['德语高考', '高中德语（课标词汇）', 1],
  ['TOPIK', 'TOPIK 初级（1–2 级）', 3],
  ['TOPIK 中级', 'TOPIK 中级（3–4 级）'],
  ['TOPIK II', 'TOPIK 中级（3–4 级）'],
  ['韩语中级', 'TOPIK 中级（3–4 级）'],
  ['TOPIK 高级', 'TOPIK 高级（5–6 级）'],
  ['韩语高级', 'TOPIK 高级（5–6 级）'],
  ['韩语看病', '韩语看病和皮肤科'],
  ['韩语外来语', '韩语外来语'],
  ['韩语职场', '职场韩语'],
  ['韩语能力考', 'TOPIK 初级（1–2 级）'],
  ['日语入门', '五十音 平假名', 4],
  ['零基础日语', '五十音 平假名', 4],
  ['韩语入门', '延世韩国语 1', 2],
  ['零基础学韩语', '延世韩国语 1', 2],
  ['德语入门', '歌德 A1', 1],
  ['德语零基础', '歌德 A1', 1],
  ['零基础法语', '法语常用词', 1],
  ['零基础西班牙语', '西班牙语常用词', 1],
  ['零基础俄语', '初中俄语（课标词汇）', 2],
  ['零基础葡萄牙语', '葡萄牙语入门常用词', 2],
  ['巴葡入门', '巴西日常葡萄牙语', 1],
  ['零基础意大利语', '意大利语入门常用词', 1],
  ['零基础印尼语', '印尼语入门常用词', 1],
  ['标日', '标准日本语 初级上', 4],
  ['标日初级', '标准日本语 初级上'],
  ['标准日本语中级', '标准日本语 中级上'],
  ['大家的日语', '大家的日语 初级 1', 2],
  ['高考日语', '高考日语 基础词', 2],
  ['日语量词', '日语数字、日期和量词', 1],
  ['日语打工', '日语打工和接客', 1],
  ['日本生活', '日语在日生活', 2],
  ['外来语', '日语外来语', 3],
  ['熟字训', '日语汉字特殊读法', 1],
  ['同形词', '日语里和中文同形不同义的词', 1],
  ['四字熟语', '日语四字熟语', 1],
  ['自他动词', '日语自动词和他动词', 1],
  ['轻小说', '日语动漫和轻小说', 1],
  ['日语新闻', '新闻日语', 2],
  ['留考', '日语留考 数学和理科', 2],
  ['Ｃ＃', 'C# 关键字', 3],
  ['java', '现代 Java 8–21 与 Spring Boot 3 核心 API'],
]

test('finds dictionaries of every language by their common names', async ({ page }) => {
  for (const [query, first, total] of searches) {
    await test.step(query, async () => {
      await searchBox(page).fill(query)
      await expect(cards(page).first().locator('span').first()).toHaveText(first)
      if (total) await expect(count(page)).toHaveText(`${total} 本词典`)
      await expect(count(page)).toHaveText(`${await cards(page).count()} 本词典`)
    })
  }
})

test('tells the publisher of dictionaries with the same name', async ({ page }) => {
  await searchBox(page).fill('高中必修1')
  for (const publisher of ['人教版 旧版', '译林版 新教材', '北师大版 旧版']) {
    await expect(cards(page).filter({ hasText: `${publisher} 必修 1` })).toHaveCount(1)
  }
})

test('hides the categories during a search, and keeps the chosen category', async ({ page }) => {
  const category = page.getByRole('radio', { name: '考研', exact: true })
  await category.click()
  await searchBox(page).fill('python')
  await expect(page.getByRole('radio')).toHaveCount(0)
  await page.getByRole('button', { name: 'Esc 清空' }).click()
  await expect(searchBox(page)).toHaveValue('')
  await expect(searchBox(page)).toBeFocused()
  await expect(category).toBeChecked()
})

test('works with the keyboard from the search to the practice', async ({ page }) => {
  await searchBox(page).fill('红宝书')
  await page.keyboard.press('ArrowDown')
  await expect(cards(page).nth(0)).toBeFocused()
  await page.keyboard.press('ArrowRight')
  await expect(cards(page).nth(1)).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await expect(cards(page).nth(3)).toBeFocused()
  await page.keyboard.press('ArrowUp')
  await page.keyboard.press('ArrowUp')
  await expect(searchBox(page)).toBeFocused()

  // Enter in the search box opens the first result.
  await page.keyboard.press('Enter')
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByRole('heading', { name: '考研 hongbaoshu 2026' })).toBeVisible()
  await closeDialog(page)
  await expect(cards(page).first()).toBeFocused()

  // Typing on a card goes on with the search.
  await page.keyboard.press('End')
  await page.keyboard.type('2025')
  await expect(searchBox(page)).toHaveValue('红宝书2025')
  await expect(count(page)).toHaveText('1 本词典')
  await page.keyboard.press('Enter')
  await dialog.getByRole('button', { name: /^第 1 章/ }).click()
  await expect(page.getByRole('link', { name: '考研 hongbaoshu 2025' })).toBeVisible()
})

test('Enter and Backspace still belong to the search after a click beside the results', async ({ page }) => {
  await searchBox(page).fill('红宝书2')
  await count(page).click()
  await expect(searchBox(page)).not.toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog')).toBeVisible()
  await closeDialog(page)

  await expect(cards(page).first()).toBeFocused()
  await page.keyboard.press('Backspace')
  await expect(searchBox(page)).toBeFocused()
  await expect(searchBox(page)).toHaveValue('红宝书')
})

test('Escape clears the search first, then goes back', async ({ page }) => {
  await searchBox(page).fill('雅思')
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Escape')
  await expect(searchBox(page)).toHaveValue('')
  await expect(searchBox(page)).toBeFocused()
  await expect(page).toHaveURL(/gallery/)
  await page.keyboard.press('Escape')
  await expect(page).not.toHaveURL(/gallery/)
})

test('suggests names that have results', async ({ page }) => {
  await searchBox(page).fill('剑桥雅思真题 19')
  await expect(page.getByText('没有找到「剑桥雅思真题 19」')).toBeVisible()
  await page.getByRole('button', { name: '雅思', exact: true }).click()
  await expect(searchBox(page)).toHaveValue('雅思')
  await expect(cards(page).first()).toContainText('IELTS')

  await searchBox(page).fill('qqqq')
  await expect(page.getByRole('button', { name: '红宝书', exact: true })).toBeVisible()
  // Spaces and punctuation are not a search.
  await searchBox(page).fill(' ，')
  await expect(page.getByRole('radio', { name: '四六级', exact: true })).toBeVisible()
})

test('waits for the input method before it searches', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Only Chromium can simulate an input method')
  const client = await page.context().newCDPSession(page)
  const japanese = listDictionaries().filter(({ languageCategory }) => languageCategory === 'ja').length
  await searchBox(page).fill('日语')
  await expect(count(page)).toHaveText(`${japanese} 本词典`)
  await page.keyboard.press('ControlOrMeta+a')

  await client.send('Input.imeSetComposition', { text: "hong'bao'shu", selectionStart: 12, selectionEnd: 12 })
  await expect(searchBox(page)).toHaveValue("hong'bao'shu")
  // The keys that choose a word belong to the input method.
  for (const key of ['Enter', 'Escape', 'ArrowDown']) {
    await client.send('Input.dispatchKeyEvent', { type: 'keyDown', key, windowsVirtualKeyCode: 229 })
  }
  await expect(searchBox(page)).toBeFocused()
  await expect(searchBox(page)).toHaveValue("hong'bao'shu")
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(count(page)).toHaveText(`${japanese} 本词典`)

  await client.send('Input.insertText', { text: '红宝书' })
  await expect(count(page)).toHaveText('4 本词典')
})
