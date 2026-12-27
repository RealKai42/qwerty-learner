import { PHONE_OPTIONS, emulatePhone, expectToFitPhone, setBefore } from './phone-helpers'
import { expect, readWord, test } from './setup'

test('lazily loads notes on hover with AI attribution, hides them in dictation, and displays them in ErrorBook', async ({ page }) => {
  const noteRequests: string[] = []
  page.on('request', (request) => {
    if (request.url().includes('/notes/')) noteRequests.push(request.url())
  })

  await page.goto('/')
  await expect.poll(() => readWord(page)).toBe('cancel')
  await page.keyboard.press('Enter')
  await expect(page.getByText(/按任意键/)).toBeHidden()

  const exampleBox = page.getByTestId('example')
  const notesBadge = exampleBox.getByText('用法', { exact: true })
  await expect(notesBadge).toBeVisible()
  // Notes file is NOT downloaded until the user hovers or opens it.
  expect(noteRequests).toEqual([])

  await notesBadge.hover()
  const notes = page.getByTestId('notes')
  await expect(notes).toContainText('cancel an order')
  await expect(notes).toContainText('AI 生成')
  expect(noteRequests.length).toBe(1)
  await page.mouse.move(0, 0)
  await expect(notes).toBeHidden()

  // The key shows them for as long as it is held, and typing goes on after it.
  await page.keyboard.down('Tab')
  await expect(notes).toContainText('cancel an order')
  await page.keyboard.up('Tab')
  await expect(notes).toBeHidden()

  // Mistype once, then finish the word so it enters ErrorBook
  await page.keyboard.type('x')
  await page.waitForTimeout(350)
  await page.keyboard.type('cancel')
  await expect.poll(() => readWord(page)).toBe('explosive')

  // Dictation hides the notes badge so collocations never leak the word
  await page.keyboard.press('Control+v')
  await expect(exampleBox.getByText('用法', { exact: true })).toHaveCount(0)
  // To hold the key is to look at the answer, so the notes come with it.
  await expect(notes).toBeHidden()
  await page.keyboard.down('Tab')
  await expect(notes).toContainText('explosive growth')
  await page.keyboard.up('Tab')
  await expect(notes).toBeHidden()
  await page.keyboard.press('Control+v')

  // Open ErrorBook and verify the detail dialog displays the example sentence + collocations + memory tip + AI label
  await page.goto('/error-book')
  await page.getByText('cancel', { exact: true }).first().click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toBeVisible()
  await expect(dialog).toContainText('I had to cancel the order')
  await expect(dialog).toContainText('cancel an order')
  await expect(dialog).toContainText('美式 canceled，英式 cancelled')
  await expect(dialog).toContainText('搭配和提示由 AI 生成，可能有错')
})

test('dictionaries without example sentences still display lazy AI notes', async ({ page }) => {
  const noteRequests: string[] = []
  page.on('request', (request) => {
    if (request.url().includes('/notes/')) noteRequests.push(request.url())
  })

  await page.addInitScript(() => {
    localStorage.setItem('currentDict', JSON.stringify('suffix word'))
    localStorage.setItem('currentChapter', '0')
  })
  await page.goto('/')
  const notesBadge = page.getByText('用法', { exact: true })
  await expect(notesBadge).toBeVisible()
  await expect(page.getByTestId('example')).toHaveCount(0)
  await page.keyboard.press('Enter')
  await expect(page.getByText(/按任意键/)).toBeHidden()
  expect(noteRequests).toEqual([])

  await notesBadge.hover()
  await expect(page.getByText('a portable charger')).toBeVisible()
  await expect(page.getByTestId('notes')).toContainText('AI 生成')
  expect(noteRequests.length).toBe(1)
})

test('phrase dictionaries highlight and mask inflected and split phrases in dictation without entering Sentence mode', async ({ page }) => {
  await page.addInitScript(() => {
    const words = [
      {
        name: 'put off',
        trans: ['推迟', '拖延'],
        usphone: '',
        ukphone: '',
        language: 'en',
        languageCategory: 'en',
        dict: 'phrasal-verbs-core',
      },
      {
        name: 'keep someone posted',
        trans: ['让某人随时了解最新情况'],
        usphone: '',
        ukphone: '',
        language: 'en',
        languageCategory: 'en',
        dict: 'golden-collocations',
      },
      {
        name: 'work out',
        trans: ['制定出', '计算出', '进展顺利'],
        usphone: '',
        ukphone: '',
        language: 'en',
        languageCategory: 'en',
        dict: 'phrasal-verbs-core',
      },
      {
        name: 'work out',
        trans: ['锻炼', '健身'],
        usphone: '',
        ukphone: '',
        language: 'en',
        languageCategory: 'en',
        dict: 'golden-collocations',
      },
    ]
    localStorage.setItem('wordBookPractice', JSON.stringify({ words }))
    localStorage.setItem('currentDict', JSON.stringify('word-book'))
  })
  await page.goto('/')
  const exampleBox = page.getByTestId('example')

  // 1. Inflected contiguous phrase ("put off" -> "putting off")
  await expect(exampleBox.locator('strong')).toHaveText('putting off')
  await expect(exampleBox.getByText('AI 生成', { exact: true })).toBeVisible()
  await page.keyboard.press('Enter')
  await expect(page.getByText(/按任意键/)).toBeHidden()

  // Dictation must mask the inflected phrase completely
  await page.keyboard.press('Control+v')
  await expect(exampleBox).not.toContainText(/putting/i)
  await expect(exampleBox).not.toContainText(/\boff\b/i)
  await expect(exampleBox).toContainText('dentist visit')
  await page.keyboard.press('Control+v')

  // 2. Split phrase ("keep someone posted" -> ["keep", "posted"])
  await page.keyboard.press('Control+Shift+ArrowRight')
  await expect(exampleBox.locator('strong')).toHaveText(['keep', 'posted'])
  await page.keyboard.press('Control+v')
  await expect(exampleBox).not.toContainText(/\bkeep\b/i)
  await expect(exampleBox).not.toContainText(/\bposted\b/i)
  await expect(exampleBox).toContainText('recovery')
  await page.keyboard.press('Control+v')

  // 3. Meaning-aware phrase override ("work out": plan vs exercise)
  await page.keyboard.press('Control+Shift+ArrowRight')
  await expect(exampleBox).toContainText('work out a plan')
  await page.keyboard.press('Control+Shift+ArrowRight')
  await expect(exampleBox).toContainText('works out at the gym')
})

test('phrase-only dictionaries stay excluded from Sentence mode', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('currentDict', JSON.stringify('phrasal-verbs-core'))
  })
  await page.goto('/sentences')
  await expect(page.getByText('这本词典还没有例句')).toBeVisible()
})

test('Japanese homophones show distinct examples keyed by romaji + notation', async ({ page }) => {
  await page.addInitScript(() => {
    const words = [
      {
        name: 'hashi',
        notation: '橋(はし)',
        trans: ['n. 桥'],
        usphone: '',
        ukphone: '',
        language: 'romaji',
        languageCategory: 'ja',
        dict: 'japanese002-zh',
      },
      {
        name: 'hashi',
        notation: '箸(はし)',
        trans: ['n. 筷子'],
        usphone: '',
        ukphone: '',
        language: 'romaji',
        languageCategory: 'ja',
        dict: 'japanese002-zh',
      },
    ]
    localStorage.setItem('wordBookPractice', JSON.stringify({ words }))
    localStorage.setItem('currentDict', JSON.stringify('word-book'))
  })
  await page.goto('/')
  const exampleBox = page.getByTestId('example')
  await expect(exampleBox).toContainText('橋')
  await expect(exampleBox).not.toContainText('箸')
  await expect(exampleBox.getByText('AI 生成', { exact: true })).toBeVisible()

  await page.keyboard.press('Enter')
  await page.keyboard.type('hashi', { delay: 30 })
  await expect(exampleBox).toContainText('箸')
  await expect(exampleBox).not.toContainText('橋')
})

test('gallery search finds the new curated developer and English dictionaries', async ({ page }) => {
  await page.goto('/gallery')
  const search = page.getByRole('searchbox')
  await search.fill('LLM')
  await expect(page.getByRole('button', { name: /AI \/ LLM & Agent 前沿词库/ }).first()).toBeVisible()

  await search.fill('易混词')
  await expect(page.getByRole('button', { name: /英语高频形近易混词精辨/ }).first()).toBeVisible()
})

test.describe('mobile phone experience', () => {
  test.use(PHONE_OPTIONS)

  test('opens AI study notes in a bottom sheet without overflowing screen or covering keyboard', async ({ page }) => {
    const noteRequests: string[] = []
    page.on('request', (request) => {
      if (request.url().includes('/notes/')) noteRequests.push(request.url())
    })

    await emulatePhone(page)
    await setBefore(page, { hasStartedOnPhone: true, currentDict: 'cet4', currentChapter: 0 })
    await page.goto('/')

    const notesBtn = page.getByTestId('example').getByRole('button', { name: '用法' })
    await expect(notesBtn).toBeVisible()
    await expectToFitPhone(page)
    expect(noteRequests).toEqual([])

    await notesBtn.click()
    const sheet = page.getByRole('dialog')
    const heading = sheet.getByRole('heading', { name: 'cancel' })
    await expect(heading).toBeVisible()
    await expect(sheet.getByText('cancel an order')).toBeVisible()
    await expect(sheet.getByText('搭配和提示由 AI 生成，可能有错')).toBeVisible()
    expect(noteRequests.length).toBe(1)

    // Bottom sheet stays strictly within the phone viewport horizontally and meets touch-target checks
    await expectToFitPhone(page)
    const aiLabelBox = await sheet.getByText('搭配和提示由 AI 生成，可能有错').boundingBox()
    const viewport = page.viewportSize()
    expect(aiLabelBox?.x ?? -1).toBeGreaterThanOrEqual(0)
    expect((aiLabelBox?.x ?? Infinity) + (aiLabelBox?.width ?? 0)).toBeLessThanOrEqual((viewport?.width ?? 0) + 1)

    await sheet.getByRole('button', { name: '关闭' }).click()
    await expect(heading).toBeHidden()
  })

  test('hides Japanese example sentences during phone dictation so the answer never leaks', async ({ page }) => {
    await emulatePhone(page)
    await setBefore(page, { hasStartedOnPhone: true, currentDict: 'japanese002-zh', currentChapter: 0 })
    await page.goto('/')

    const exampleBox = page.getByTestId('example')
    await expect(exampleBox).toBeVisible()

    // Turn on dictation on phone: Japanese example must disappear completely
    await page.getByRole('button', { name: '默写', exact: true }).click()
    await expect(exampleBox).toHaveCount(0)

    // Turn dictation back off: Japanese example returns
    await page.getByRole('button', { name: '默写', exact: true }).click()
    await expect(exampleBox).toBeVisible()
  })

  test('displays phrase examples on phone and masks inflected phrases in dictation', async ({ page }) => {
    await emulatePhone(page)
    await setBefore(page, { hasStartedOnPhone: true, currentDict: 'phrasal-verbs-core', currentChapter: 0 })
    await page.goto('/')

    const exampleBox = page.getByTestId('example')
    await expect(exampleBox).toBeVisible()
    await expect(exampleBox.locator('strong')).toHaveText(/carry out/i)
    await expectToFitPhone(page)

    await page.getByRole('button', { name: '默写', exact: true }).click()
    await expect(exampleBox).toBeVisible()
    await expect(exampleBox).not.toContainText(/carry out/i)
  })
})
