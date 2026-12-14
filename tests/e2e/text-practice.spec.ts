import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'

test.use({ baseURL: process.env.E2E_BASE_URL ?? 'http://127.0.0.1:5173' })

test.describe('学习工具页面', () => {
  test.skip(!process.env.E2E_LOCAL, '需要本地 dev server（E2E_LOCAL=1）')

  test('顶栏入口进入学习工具页面', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('button', { name: '打开学习工具' }).click()

    await expect(page).toHaveURL(/\/center$/)
    await expect(page.getByRole('heading', { name: '学习工具' })).toBeVisible()
  })
})

test.describe('长文本练习', () => {
  test.skip(!process.env.E2E_LOCAL, '需要本地 dev server（E2E_LOCAL=1）')

  test('逐句推进、打错回滚、完成后统计错误数', async ({ page }) => {
    await page.goto('/center')
    await page.getByRole('button', { name: '长文本练习', exact: true }).click()

    await page.getByPlaceholder('粘贴要练习的英文长文本…').fill('Hi there. Bye now.')
    await page.getByRole('button', { name: '开始练习' }).click()

    await expect(page.getByText('第 1 / 2 句')).toBeVisible()
    await expect(page.locator('p.font-mono')).toContainText('Hi there.')

    // 打错一个字符：错误 +1，回滚到当前词开头，仍停在本句
    await page.keyboard.press('x')
    await expect(page.getByText('错误 1')).toBeVisible()
    await expect(page.getByText('第 1 / 2 句')).toBeVisible()

    // 正确打完第一句 → 自动进入第二句
    await page.keyboard.type('Hi there.', { delay: 25 })
    await expect(page.getByText('第 2 / 2 句')).toBeVisible({ timeout: 5000 })

    // 第二句打完 → 完成页
    await page.keyboard.type('Bye now.', { delay: 25 })
    await expect(page.getByText('练习完成')).toBeVisible({ timeout: 5000 })
    await expect(page.getByText('共 2 句 · 错误 1 次')).toBeVisible()

    // 历史文本落库
    await page.getByRole('button', { name: '换一篇' }).click()
    await expect(page.locator('li').filter({ hasText: 'Hi there.' })).toBeVisible()
  })

  test('Enter 把光标所在词记入指定错题本', async ({ page }) => {
    await page.goto('/center')
    await page.getByRole('button', { name: '长文本练习', exact: true }).click()

    // 新建并选中一个错题本列表
    await page.getByRole('button', { name: '新建「错题本」' }).click()
    await expect(page.getByRole('combobox')).not.toHaveValue('')

    await page.getByPlaceholder('粘贴要练习的英文长文本…').fill('Alpha beta. Gamma delta.')
    await page.getByRole('button', { name: '开始练习' }).click()
    await expect(page.getByText('第 1 / 2 句')).toBeVisible()

    // 光标在第一个词上，按 Enter 记入；再按一次累加次数
    await page.keyboard.press('Enter')
    await expect(page.getByText('已记入「错题本」（第 1 次）')).toBeVisible()
    await page.keyboard.press('Enter')
    await expect(page.getByText('已记入「错题本」（第 2 次）')).toBeVisible()

    // 去「我的词单」确认条目已写入
    await page.getByRole('button', { name: '换一篇' }).click()
    await page.getByRole('navigation').getByRole('button', { name: '开始' }).click()
    await page.getByRole('button', { name: '单词列表' }).click()
    await page.getByRole('tab', { name: '我的词单' }).click()

    const dialog = page.getByRole('dialog')
    await expect(dialog.getByText('单词列表')).toBeVisible()
    await dialog
      .getByRole('button', { name: /错题本/ })
      .first()
      .click()
    await expect(dialog.getByText('Alpha')).toBeVisible()

    // 用这个词单开始练习：句子条目应渲染整句，而不是单词卡
    await dialog.getByRole('button', { name: '练习这个词单' }).click()
    await expect(page).toHaveURL(/\/$/)
    await expect(page.locator('.markdown-body')).toContainText('Alpha beta.')
    await expect(page.locator('.markdown-body [class*="bg-indigo-100"]')).toContainText('Alpha')
  })

  test('已有词单时，新建「错题本」会立即选中', async ({ page }) => {
    await page.goto('/center')
    await page.getByRole('button', { name: '列表管理' }).click()
    await page.getByPlaceholder('新建列表名称').fill('已有列表')
    await page.getByRole('button', { name: '新建列表' }).click()
    await expect(page.getByRole('button', { name: /已有列表/ })).toBeVisible()

    await page.getByRole('button', { name: '长文本练习', exact: true }).click()
    await page.getByRole('button', { name: '新建「错题本」' }).click()
    await expect(page.getByRole('combobox')).toHaveValue(/\d+/)
    await expect(page.getByRole('combobox')).toContainText('错题本')
  })

  test('译文约定：// 行识别、Ctrl+T 切换、点击单词用 Bing 查词', async ({ page }) => {
    await page.addInitScript(() => {
      const state = window as unknown as { __openedUrl: string }
      state.__openedUrl = ''
      window.open = ((url: string) => {
        state.__openedUrl = String(url)
        return null
      }) as typeof window.open
    })

    await page.goto('/center')
    await page.getByRole('button', { name: '长文本练习', exact: true }).click()
    await page.getByPlaceholder('粘贴要练习的英文长文本…').fill('Hi there.\n// 你好。\nBye now.\n// 再见。')
    await expect(page.getByText('2 句 · 2 句有译文')).toBeVisible()

    await page.getByRole('button', { name: '开始练习' }).click()
    await expect(page.getByText('第 1 / 2 句')).toBeVisible()

    await expect(page.getByText('你好。')).toHaveCount(0)

    await page.keyboard.press('Control+t')
    await expect(page.getByText('你好。')).toBeVisible()

    await page.getByTitle('查词：Hi').first().click()
    const opened = await page.evaluate(() => (window as unknown as { __openedUrl: string }).__openedUrl)
    expect(opened).toContain('cn.bing.com/dict/search?q=Hi')
  })

  const stubSpeechSynthesis = async (
    page: Page,
    voices: Array<{ voiceURI: string; name: string; lang: string; localService?: boolean }> = [],
  ) => {
    await page.addInitScript((voiceList) => {
      const w = window as unknown as {
        __spoken: string[]
        __last: Record<string, unknown> | null
        SpeechSynthesisUtterance: unknown
        speechSynthesis: unknown
      }
      w.__spoken = []
      w.__last = null

      class FakeUtterance {
        text: string
        lang = ''
        rate = 1
        volume = 1
        voice: { voiceURI: string; name: string; lang: string } | null = null
        onend: (() => void) | null = null
        onerror: (() => void) | null = null

        constructor(text: string) {
          this.text = text
        }
      }

      w.SpeechSynthesisUtterance = FakeUtterance
      // speechSynthesis 在 window 上是只读 getter，必须用 defineProperty 覆盖
      const stub = {
        speak(utterance: FakeUtterance) {
          w.__spoken.push(utterance.text)
          w.__last = {
            text: utterance.text,
            voiceURI: utterance.voice?.voiceURI ?? null,
            rate: utterance.rate,
            volume: utterance.volume,
          }
          setTimeout(() => utterance.onend?.(), 20)
        },
        cancel() {
          // noop
        },
        getVoices() {
          return voiceList
        },
        speaking: false,
        pending: false,
        addEventListener() {
          // noop
        },
        removeEventListener() {
          // noop
        },
      }
      Object.defineProperty(window, 'speechSynthesis', { value: stub, configurable: true })
    }, voices)
  }
  const openReadingPractice = async (page: Page, options: { autoRead?: boolean } = {}) => {
    await page.addInitScript((autoRead) => {
      localStorage.setItem('readingConfig', JSON.stringify({ followInput: true, voiceURI: '', rate: 0.95, volume: 1, autoRead }))
    }, options.autoRead ?? false)

    await page.goto('/center')
    await page.getByRole('button', { name: '长文本练习', exact: true }).click()
    await page.getByPlaceholder('粘贴要练习的英文长文本…').fill('When the meeting finally ended, everyone went home quickly.')
    await page.getByRole('button', { name: '开始练习' }).click()
    await expect(page.getByText('第 1 / 1 句')).toBeVisible()
  }

  const spokenTexts = (page: Page) => page.evaluate(() => (window as unknown as { __spoken: string[] }).__spoken)

  test('跟随输入：进入句子自动朗读，打完一块再读下一块', async ({ page }) => {
    await stubSpeechSynthesis(page)
    await openReadingPractice(page, { autoRead: true })

    // 进入练习即自动开始朗读，不需要点按钮
    await expect(page.getByRole('button', { name: '停止', exact: true })).toBeVisible()

    // 只读完第一块，然后等用户输入
    await expect.poll(() => spokenTexts(page).then((items) => items.length)).toBe(1)

    // 用户把第一块打完 → 自动读第二块
    await page.keyboard.type('When the meeting finally ended, ')
    await expect.poll(() => spokenTexts(page).then((items) => items.length)).toBe(2)

    expect(await spokenTexts(page)).toEqual(['When the meeting finally ended,', 'everyone went home quickly.'])
  })

  test('连续朗读：关闭跟随后自动读完', async ({ page }) => {
    await stubSpeechSynthesis(page)
    await openReadingPractice(page)

    await page.getByRole('button', { name: '跟随输入' }).click()
    await expect(page.getByRole('button', { name: '连续朗读' })).toBeVisible()

    // 关掉跟随后会取消自动朗读；清空记录再手动连续朗读
    await page.evaluate(() => {
      const w = window as unknown as { __spoken: string[] }
      w.__spoken.length = 0
    })

    await page.getByRole('button', { name: '朗读', exact: true }).click()
    await expect.poll(() => spokenTexts(page).then((items) => items.length)).toBe(2)

    expect(await spokenTexts(page)).toEqual(['When the meeting finally ended,', 'everyone went home quickly.'])
  })
  test('关闭自动朗读后不会自动开始', async ({ page }) => {
    await stubSpeechSynthesis(page)
    await openReadingPractice(page, { autoRead: false })

    await page.waitForTimeout(600)
    expect(await spokenTexts(page)).toEqual([])
  })
  test('朗读设置：选择语音、语速、音量并试听', async ({ page }) => {
    await stubSpeechSynthesis(page, [
      { voiceURI: 'alpha', name: 'Alpha', lang: 'en-US', localService: true },
      { voiceURI: 'beta', name: 'Beta', lang: 'en-US', localService: false },
    ])
    await openReadingPractice(page)

    await page.getByRole('button', { name: '朗读设置' }).click()
    await page.getByRole('combobox').selectOption('beta')

    const setRange = async (index: number, value: number) => {
      await page
        .locator('input[type="range"]')
        .nth(index)
        .evaluate((el, next) => {
          const input = el as HTMLInputElement
          const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')?.set
          setter?.call(input, String(next))
          input.dispatchEvent(new Event('input', { bubbles: true }))
        }, value)
    }

    await setRange(0, 1.2)
    await setRange(1, 0.4)

    await page.getByRole('button', { name: '试听' }).click()

    await expect
      .poll(() => page.evaluate(() => (window as unknown as { __last: { text: string } | null }).__last?.text ?? ''))
      .toBe('The quick brown fox jumps over the lazy dog.')

    const last = await page.evaluate(() => (window as unknown as { __last: Record<string, unknown> }).__last)
    expect(last.voiceURI).toBe('beta')
    expect(last.rate).toBeCloseTo(1.2, 2)
    expect(last.volume).toBeCloseTo(0.4, 2)
  })

  test('朗读设置持久化：刷新后跟随输入开关保持', async ({ page }) => {
    await page.goto('/center')
    await page.getByRole('button', { name: '长文本练习', exact: true }).click()
    await page.getByPlaceholder('粘贴要练习的英文长文本…').fill('Hi there. Bye now.')
    await page.getByRole('button', { name: '开始练习' }).click()
    await expect(page.getByText('第 1 / 2 句')).toBeVisible()

    await page.getByRole('button', { name: '跟随输入' }).click()
    await expect(page.getByRole('button', { name: '连续朗读' })).toBeVisible()

    await page.reload()
    await page.getByRole('button', { name: '长文本练习', exact: true }).click()
    await page.getByPlaceholder('粘贴要练习的英文长文本…').fill('Hi there. Bye now.')
    await page.getByRole('button', { name: '开始练习' }).click()
    await expect(page.getByRole('button', { name: '连续朗读' })).toBeVisible()
  })
  test('列表管理：新建 / 重命名 / 删除', async ({ page }) => {
    page.on('dialog', (dialog) => dialog.accept())

    await page.goto('/center')
    await page.getByRole('button', { name: '列表管理' }).click()

    await page.getByPlaceholder('新建列表名称').fill('测试列表')
    await page.getByRole('button', { name: '新建列表' }).click()
    await expect(page.getByRole('button', { name: /测试列表/ })).toBeVisible()

    await page.getByRole('button', { name: '重命名列表' }).click()
    await page.getByPlaceholder('列表名称', { exact: true }).fill('改名列表')
    await page.keyboard.press('Enter')
    await expect(page.getByRole('button', { name: /改名列表/ })).toBeVisible()

    await page.getByRole('button', { name: '删除列表' }).click()
    await expect(page.getByRole('button', { name: /改名列表/ })).toHaveCount(0)
  })

  test('朗读设置：空格不会重新打开设置浮层', async ({ page }) => {
    await openReadingPractice(page)

    await page.getByRole('button', { name: '朗读设置' }).click()
    await expect(page.getByText('自动朗读')).toBeVisible()

    await page.keyboard.press('Escape')
    await expect(page.getByText('自动朗读')).toHaveCount(0)

    await page.keyboard.press(' ')
    await page.waitForTimeout(300)
    await expect(page.getByText('自动朗读')).toHaveCount(0)
  })

  test('拖拽选中短语记入错题本', async ({ page }) => {
    await page.goto('/center')
    await page.getByRole('button', { name: '长文本练习', exact: true }).click()
    await page.getByRole('button', { name: '新建「错题本」' }).click()

    await page.getByPlaceholder('粘贴要练习的英文长文本…').fill('I want to take off the coat.')
    await page.getByRole('button', { name: '开始练习' }).click()
    await expect(page.getByText('第 1 / 1 句')).toBeVisible()

    await page.evaluate(() => {
      const p = document.querySelector('p.allow-select') as HTMLElement
      const full = p.textContent || ''
      const start = full.indexOf('take')
      const end = full.indexOf('off', start) + 3

      const walker = document.createTreeWalker(p, NodeFilter.SHOW_TEXT)
      const nodes: Text[] = []
      let node: Node | null = walker.nextNode()
      while (node) {
        nodes.push(node as Text)
        node = walker.nextNode()
      }

      const locate = (offset: number) => {
        let acc = 0
        for (const item of nodes) {
          if (offset <= acc + item.data.length) return { node: item, offset: offset - acc }
          acc += item.data.length
        }
        return { node: nodes[nodes.length - 1], offset: 0 }
      }

      const a = locate(start)
      const b = locate(end)
      const range = document.createRange()
      range.setStart(a.node, a.offset)
      range.setEnd(b.node, b.offset)
      const selection = window.getSelection() as Selection
      selection.removeAllRanges()
      selection.addRange(range)
      p.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }))
    })

    await expect(page.getByText('已记入「错题本」（第 1 次）')).toBeVisible()
    expect(await page.evaluate(() => window.getSelection()?.toString())).toBe('')

    await page.getByRole('button', { name: '换一篇' }).click()
    await page.getByRole('navigation').getByRole('button', { name: '开始' }).click()
    await page.getByRole('button', { name: '单词列表' }).click()
    await page.getByRole('tab', { name: '我的词单' }).click()
    const dialog = page.getByRole('dialog')
    await dialog
      .getByRole('button', { name: /错题本/ })
      .first()
      .click()
    await expect(dialog.getByText('take off')).toBeVisible()
  })
})
