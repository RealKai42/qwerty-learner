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

test('each Korean dictionary has its own sentence for a word that they share', async ({ page }) => {
  await open(page, 'korean-doctor', 'Korean_Doctor', '피지')
  await expect(example(page)).toContainText('코 주변에 피지가 많이 쌓였어요.')

  await open(page, 'korean-shopping', 'Korean_Shopping', '피지')
  await expect(example(page)).toContainText('여름에는 피지가 더 많이 나와요.')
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

test('French and Spanish sentences show their word without its article, and dictation takes it out', async ({ page }) => {
  await open(page, 'french-gaozhong', 'French_Gaozhong', "l'oignon")
  await expect(example(page)).toContainText('Je pleure quand je coupe des oignons.')
  await expect(example(page).locator('strong')).toHaveText('oignons')

  await open(page, 'spanish-gaozhong', 'Spanish_Gaozhong', 'el asiento')
  await expect(example(page).locator('strong')).toHaveText('asiento')
  await expect(example(page).getByText('AI 生成', { exact: true })).toBeVisible()

  await open(page, 'french-gaozhong', 'French_Gaozhong', 'la vitesse', true)
  await expect(example(page)).toContainText('est limitée à cinquante')
  await expect(example(page)).not.toContainText('vitesse')
})

test('Italian and Portuguese sentences show their word without its article, and dictation takes it out', async ({ page }) => {
  await open(page, 'italian-basic', 'Italian_Basic', "l'amico")
  await expect(example(page).locator('strong')).toHaveText('amico')
  await expect(example(page).getByText('AI 生成', { exact: true })).toBeVisible()

  await open(page, 'portuguese-basic', 'Portuguese_Basic', 'o comboio')
  await expect(example(page).locator('strong')).toHaveText('comboio')

  await open(page, 'italian-basic', 'Italian_Basic', 'il biglietto', true)
  await expect(example(page)).toBeVisible()
  await expect(example(page)).not.toContainText('biglietto')
})

test('an Indonesian word has the sentence of its own dictionary', async ({ page }) => {
  await open(page, 'indonesian-basic', 'Indonesian_Basic', 'dan')
  await expect(example(page)).toContainText('Saya dan Ani berteman.')

  await open(page, 'indonesian_highFrequency_3043', 'Indonesian', 'dan')
  await expect(example(page)).toBeVisible()
  await expect(example(page)).not.toContainText('Saya dan Ani berteman.')
})

test('an Indonesian word with two meanings has the sentence of the meaning in its dictionary', async ({ page }) => {
  await open(page, 'indonesian-construction', 'Indonesian_Construction', 'sok')
  await expect(example(page)).toContainText('Dua pipa ini disambung pakai sok.')

  await open(page, 'indonesian-b1', 'Indonesian_B1', 'sok')
  await expect(example(page)).toContainText('Dia suka sok tahu.')
})

test('the details of a French word read its sentence with a French voice', async ({ page }) => {
  await page.addInitScript(() => {
    const spoken: string[] = []
    Object.assign(window, { __spoken: spoken })
    const synth: SpeechSynthesis = Object.getPrototypeOf(window.speechSynthesis)
    synth.getVoices = () =>
      ['en-US', 'fr-FR'].map((lang) => ({ name: lang, lang, voiceURI: lang, localService: true, default: lang === 'en-US' }))
    Object.defineProperty(SpeechSynthesisUtterance.prototype, 'voice', { writable: true, value: null })
    synth.speak = (utterance) => {
      if (utterance.text.trim()) spoken.push(`${utterance.voice?.lang} ${utterance.text}`)
      setTimeout(() => utterance.onend?.({} as SpeechSynthesisEvent), 60)
    }
  })
  await open(page, 'french-gaozhong', 'French_Gaozhong', "l'oignon")
  await expect(example(page)).toBeVisible()
  await page.keyboard.press('Enter')
  await page.getByRole('button', { name: '加入生词本' }).click()
  await expect(page.getByRole('button', { name: '移出生词本' })).toBeVisible()
  await page.goto('/word-book')
  await page.getByText("l'oignon", { exact: true }).first().click()
  await page.getByRole('button', { name: '朗读例句' }).click()
  await expect
    .poll(() => page.evaluate(() => (window as Window & { __spoken?: string[] }).__spoken))
    .toContain('fr-FR Je pleure quand je coupe des oignons.')
})
