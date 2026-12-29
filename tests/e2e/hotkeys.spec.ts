import { type Page, expect, readWord, test } from './setup'

async function openHotkeySettings(page: Page) {
  await page.goto('/')
  await page.getByRole('button', { name: '打开设置对话框' }).click()
  await page.getByRole('tab', { name: '快捷键' }).click()
}

const recorder = (page: Page, name: string) => page.getByRole('button', { name: `修改快捷键：${name}` })
const hiddenWord = /^_+$/

test('changes a hotkey, and the old one stops working', async ({ page }) => {
  await openHotkeySettings(page)
  await recorder(page, '开关默写模式').click()
  await page.keyboard.press('Alt+d')
  await expect(recorder(page, '开关默写模式')).toHaveAccessibleName(/当前为 (Alt|Option) \+ D$/)
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)

  await page.keyboard.press('Control+v')
  await page.waitForTimeout(300)
  expect(await readWord(page)).toBe('cancel')
  await page.keyboard.press('Alt+d')
  await expect.poll(() => readWord(page)).toMatch(hiddenWord)
})

test('rejects a plain letter and a hotkey in use, and Esc keeps the dialog open', async ({ page }) => {
  await openHotkeySettings(page)
  await recorder(page, '播放发音').click()
  await page.keyboard.press('a')
  await expect(page.getByRole('alert')).toContainText('需要搭配')
  await page.keyboard.press('Control+v')
  await expect(page.getByRole('alert')).toContainText('已用于「开关默写模式」')
  await page.keyboard.press('Control+w')
  await expect(page.getByRole('alert')).toContainText('由浏览器使用')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('alert')).toHaveCount(0)
  await expect(recorder(page, '播放发音')).toHaveAccessibleName(/ \+ J$/)
})

test('clears a hotkey and restores the defaults', async ({ page }) => {
  await openHotkeySettings(page)
  await page.getByRole('button', { name: '清除快捷键：上一个单词' }).click()
  await expect(recorder(page, '上一个单词')).toHaveText('未设置')
  await page.getByRole('button', { name: '恢复默认快捷键' }).click()
  await expect(recorder(page, '上一个单词')).toHaveAccessibleName(/Shift \+ ←$/)
})

test('shows the hidden word only while the hotkey is held', async ({ page }) => {
  await page.goto('/')
  await expect.poll(() => readWord(page)).toBe('cancel')
  await page.keyboard.press('Control+v')
  await expect.poll(() => readWord(page)).toMatch(hiddenWord)
  await page.keyboard.down('Tab')
  await expect.poll(() => readWord(page)).toBe('cancel')
  await page.keyboard.up('Tab')
  await expect.poll(() => readWord(page)).toMatch(hiddenWord)
})

test('leaves the keyboard to an open dialog', async ({ page }) => {
  await openHotkeySettings(page)
  await page.getByRole('tab', { name: '练习' }).click()
  const pauseSwitch = page.getByRole('switch', { name: '完成单词后停顿' })
  await pauseSwitch.focus()
  await page.keyboard.press('Space')
  await expect(pauseSwitch).toBeChecked()
  await page.keyboard.press('Tab')
  await expect(pauseSwitch).not.toBeFocused()
  await page.keyboard.press('Control+v')
  await page.keyboard.press('Control+Shift+ArrowRight')
  await page.keyboard.press('a')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByText(/按任意键/)).toBeVisible()
  expect(await readWord(page)).toBe('cancel')
})
