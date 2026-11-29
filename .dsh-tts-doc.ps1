$ErrorActionPreference = 'Stop'

function Set-Once([string]$path, [string]$old, [string]$new) {
  $full = (Resolve-Path $path).ProviderPath
  $text = [IO.File]::ReadAllText($full)
  $old = $old.TrimEnd("`r", "`n")
  $new = $new.TrimEnd("`r", "`n")
  $count = ([regex]::Matches($text, [regex]::Escape($old))).Count
  if ($count -ne 1) { throw "expected 1 match, got $count" }
  [IO.File]::WriteAllText($full, $text.Replace($old, $new))
  Write-Output "OK"
}

$doc = 'docs\v2\phase2-guide.zh-CN.md'

# 版本
Set-Once $doc '# Qwerty Learner 使用与开发手册（v2.1）' '# Qwerty Learner 使用与开发手册（v2.2）'
Set-Once $doc '> 版本：**v2.1**（2026-11-29）' '> 版本：**v2.2**（2026-11-29）'

# 5.2 表格加朗读/音效
Set-Once $doc @'
| **Ctrl + T**    | 显示 / 隐藏当前句的译文                         |
| **点击单词**    | 用 Bing 词典查词（新标签页打开）                |
'@ @'
| **Ctrl + T**    | 显示 / 隐藏当前句的译文                         |
| **Alt + R**     | 朗读当前句（按块停顿、当前块高亮，再按停止）    |
| **点击单词**    | 用 Bing 词典查词（新标签页打开）                |
'@

Set-Once $doc @'
句子打完后会**自动进入下一句**；全部完成后显示「共 N 句 · 错误 M 次」，可「再练一次 / 换一篇」。
'@ @'
句子打完后会**自动进入下一句**；全部完成后显示「共 N 句 · 错误 M 次」，可「再练一次 / 换一篇」。

**朗读**：点「朗读」或按 `Alt + R`，会把当前句按标点/连词切成不超过 7 词的块，逐块朗读，
块间停顿约 260ms，正在读的块会高亮；再按一次停止。语音跟随「发音」设置（美音 → `en-US`，英音 → `en-GB`），
浏览器不支持语音时按钮会禁用。

**音效**：打字正确、打错、句子完成都有音效，沿用「设置 → 音效设置」里的开关与音量。
'@

# FAQ
Set-Once $doc @'
**Q17：为什么点单词会打开 Bing？**
'@ @'
**Q17：为什么点单词会打开 Bing？**
'@

Set-Once $doc @'
**Q17：为什么点单词会打开 Bing？**
长文本模式内置了「点击查词」：点击句子里的任意单词，会在新标签页打开 `cn.bing.com/dict/search?q=单词`。
用 Bing 是因为它广告少、对国内网络更友好；不想查词时忽略即可，不会影响打字。
'@ @'
**Q17：为什么点单词会打开 Bing？**
长文本模式内置了「点击查词」：点击句子里的任意单词，会在新标签页打开 `cn.bing.com/dict/search?q=单词`。
用 Bing 是因为它广告少、对国内网络更友好；不想查词时忽略即可，不会影响打字。

**Q18：朗读为什么一块一块停？**
为了跟读：每块不超过 7 个词，块间有停顿；只读当前句，切到下一句会自动停止。

**Q19：朗读没有声音？**
朗读用的是浏览器内置的语音引擎（不是有道音频）。确认系统里装了英文语音；不支持时「朗读」按钮会禁用。
'@

# 变更记录
Set-Once $doc @'
### v2.0（2026-11-26）
'@ @'
### v2.2（2026-11-29）

- 长文本恢复**按键音效**（正确 / 错误 / 句子完成，沿用音效设置）；
- 新增**按块朗读**：标点/连词/代词切块、块间停顿、当前块高亮，快捷键 `Alt + R`；
- 新增纯函数分块器 `splitIntoChunks` 与调参工具 `scripts/chunk-preview.mjs`。

### v2.0（2026-11-26）
'@

# 接口速查
Set-Once $doc @'
| `parseSourceText`         | `(raw: string) => { ok, value } \| { ok: false, message }` | 解析长文本的 `//` 译文约定                                   |
'@ @'
| `parseSourceText`         | `(raw: string) => { ok, value } \| { ok: false, message }` | 解析长文本的 `//` 译文约定                                   |
| `splitIntoChunks`         | `(sentence, { minWords?, maxWords? }) => Chunk[]`          | 长句分块（标点/连词/代词边界 + 长度上限）                     |
'@

Write-Output 'docs patched'
