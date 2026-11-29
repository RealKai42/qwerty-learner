$ErrorActionPreference = 'Stop'

function Set-Once([string]$path, [string]$old, [string]$new) {
  $full = (Resolve-Path $path).ProviderPath
  $text = [IO.File]::ReadAllText($full)
  $old = $old.TrimEnd("`r", "`n")
  $new = $new.TrimEnd("`r", "`n")
  $count = ([regex]::Matches($text, [regex]::Escape($old))).Count
  if ($count -ne 1) { throw "expected 1 match, got $count in $path" }
  [IO.File]::WriteAllText($full, $text.Replace($old, $new))
  Write-Output "OK $path"
}

# 单测
$unit = 'tests\unit\practice-kernel.spec.ts'
Set-Once $unit @'
  buildListPracticeWords,
} from '../../src/core/practice'
'@ @'
  buildListPracticeWords,
  parseSourceText,
} from '../../src/core/practice'
'@

Set-Once $unit @'
test.describe('buildListPracticeWords', () => {
'@ @'
test.describe('parseSourceText', () => {
  test('普通文本保持原样', () => {
    const result = parseSourceText('Hello world.\n\nSecond one.')
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.value.hasTranslations).toBe(false)
    expect(result.value.text).toBe('Hello world.\n\nSecond one.')
    expect(result.value.translations).toEqual([])
  })

  test('识别 // 译文行并按句对齐', () => {
    const raw = 'Hello world.\n// 你好，世界。\nSecond one.\n// 第二句。'
    const result = parseSourceText(raw)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.value.text).toBe('Hello world.\nSecond one.')
    expect(result.value.translations).toEqual(['你好，世界。', '第二句。'])
    expect(result.value.hasTranslations).toBe(true)
  })

  test('允许部分句子没有译文', () => {
    const result = parseSourceText('Hello world.\n// 你好。\nSecond one.')
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.value.translations).toEqual(['你好。', ''])
  })

  test('译文行没有对应原文时报错', () => {
    expect(parseSourceText('// 你好。\nHello world.').ok).toBe(false)
  })

  test('同一句重复译文时报错', () => {
    expect(parseSourceText('Hello world.\n// 一。\n// 二。').ok).toBe(false)
  })

  test('一行多句时报错', () => {
    expect(parseSourceText('Hello world. Second one.\n// 一。').ok).toBe(false)
  })
})

test.describe('buildListPracticeWords', () => {
'@

# e2e
$e2e = 'tests\e2e\text-practice.spec.ts'
Set-Once $e2e @'
  test('列表管理：新建 / 重命名 / 删除', async ({ page }) => {
'@ @'
  test('译文约定：// 行识别、Ctrl+T 切换、点击单词用 Bing 查词', async ({ page }) => {
    await page.addInitScript(() => {
      ;(window as any).__openedUrl = ''
      window.open = ((url: string) => {
        ;(window as any).__openedUrl = String(url)
        return null
      }) as typeof window.open
    })

    await page.goto('/center')
    await page.getByRole('button', { name: '长文本练习' }).click()
    await page
      .getByPlaceholder('粘贴要练习的英文长文本…')
      .fill('Hi there.\n// 你好。\nBye now.\n// 再见。')
    await expect(page.getByText('2 句 · 2 句有译文')).toBeVisible()

    await page.getByRole('button', { name: '开始练习' }).click()
    await expect(page.getByText('第 1 / 2 句')).toBeVisible()

    // 默认隐藏译文
    await expect(page.getByText('你好。')).toHaveCount(0)

    // Ctrl+T 显示译文
    await page.keyboard.press('Control+t')
    await expect(page.getByText('你好。')).toBeVisible()

    // 点击单词 → Bing 词典
    await page.getByTitle('查词：Hi').first().click()
    const opened = await page.evaluate(() => (window as any).__openedUrl)
    expect(opened).toContain('cn.bing.com/dict/search?q=Hi')
  })

  test('列表管理：新建 / 重命名 / 删除', async ({ page }) => {
'@

Write-Output 'tests patched'
