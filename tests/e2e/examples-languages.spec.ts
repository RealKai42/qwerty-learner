import { type Page, expect, test } from './setup'

// Under a Korean word, there is a keyboard, and the sentence stays out when it has no room.
test.use({ viewport: { width: 1280, height: 900 } })

const example = (page: Page) => page.getByTestId('example')

/** Opens the chapter that has the word, at the word. */
async function open(page: Page, dict: string, file: string, name: string, isFromMemory = false) {
  // Only this word, so that it is the first one.
  await page.route(`**/dicts/${file}.json*`, async (route) => {
    const words: { name: string }[] = await (await route.fetch()).json()
    await route.fulfill({ json: words.filter((word) => word.name === name) })
  })
  await page.addInitScript(
    ([dict, isOpen]) => {
      localStorage.setItem('currentDict', JSON.stringify(dict))
      localStorage.setItem('wordDictationConfig', JSON.stringify({ isOpen, type: 'hideAll', openBy: 'user' }))
    },
    [dict, isFromMemory] as const,
  )
  await page.goto('/')
}

test('a Korean sentence names the dictionary it comes from, and says when it was changed', async ({ page }) => {
  await open(page, 'topik-1', 'Topik1', '국적')
  await expect(example(page)).toContainText('먼저 성함과 국적을 말씀해 주시겠어요?')
  await expect(example(page).locator('strong')).toHaveText('국적을')
  await expect(example(page).getByRole('link', { name: '《韩国语基础词典》', exact: true })).toHaveAttribute('href', /ParaWordNo=24524$/)

  await open(page, 'topik-1', 'Topik1', '어깨')
  await expect(example(page).getByRole('link', { name: '《韩国语基础词典》，有改动' })).toBeVisible()

  await open(page, 'topik-1', 'Topik1', '성함')
  await expect(example(page).getByText('AI 生成', { exact: true })).toBeVisible()
  await expect(example(page).getByRole('link')).toHaveCount(0)
})

test('a Korean word with another meaning in another dictionary has the sentence of that meaning', async ({ page }) => {
  await open(page, 'topik-1', 'Topik1', '밤')
  await expect(example(page)).toContainText('밤에는 커피를 안 마셔요.')

  await open(page, 'topik-2', 'Topik2', '밤')
  await expect(example(page)).toContainText('가을에는 밤이 정말 맛있어요.')
  await expect(example(page).locator('strong')).toHaveText('밤이')
})

test('dictation takes the word out of Korean and German sentences', async ({ page }) => {
  await open(page, 'topik-1', 'Topik1', '국적', true)
  await expect(example(page)).toContainText('말씀해 주시겠어요?')
  await expect(example(page)).not.toContainText('국적')

  // Both parts of a verb that comes apart.
  await open(page, 'goethe-a2', 'GoetheA2', 'eintragen', true)
  await expect(example(page)).toContainText('Ihren Namen in die Liste')
  await expect(example(page)).not.toContainText(/tragen|ein\./)
})

test('the same German word has an easier sentence in the easier dictionary', async ({ page }) => {
  await open(page, 'goethe-a2', 'GoetheA2', 'die Tür')
  await expect(example(page)).toContainText('Mach bitte die Tür zu!')
  await expect(example(page).locator('strong')).toHaveText('Tür')
})

test('the German dictionary for high schools has a sentence for each word', async ({ page }) => {
  await open(page, 'german-gaozhong', 'German_Gaozhong', 'einmalig')
  await expect(example(page)).toContainText('So eine einmalige Chance bekommst du nie wieder.')
  await expect(example(page).locator('strong')).toHaveText('einmalige')
})
