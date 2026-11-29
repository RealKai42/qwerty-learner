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

Set-Once $doc '# Qwerty Learner 使用与开发手册（v2.4）' '# Qwerty Learner 使用与开发手册（v2.5）'
Set-Once $doc '> 版本：**v2.4**（2026-11-29）' '> 版本：**v2.5**（2026-11-29）'

Set-Once $doc @'
| 项 | 说明 |
|---|---|
| 语音 | 列出浏览器提供的**全部英文语音**（`speechSynthesis.getVoices()`），可选具体音色 |
| 语速 | 0.6 – 1.4 |
| 音量 | 0 – 1（部分浏览器引擎会忽略，见下） |
| 跟随输入 | 与标题栏的快捷开关是同一个设置 |
| 试听 | 用当前语音/语速/音量读一句示例 |
'@ @'
| 项 | 说明 |
|---|---|
| 自动朗读 | 进入新句子时自动读第一块（默认开启）；之后按「跟随输入」的规则继续 |
| 语音 | 列出浏览器提供的**全部英文语音**（`speechSynthesis.getVoices()`），可选具体音色 |
| 语速 | 0.6 – 1.4 |
| 音量 | 0 – 1（部分浏览器引擎会忽略，见下） |
| 跟随输入 | 与标题栏的快捷开关是同一个设置 |
| 试听 | 用当前语音/语速/音量读一句示例 |

开启「自动朗读」后，开始练习、切到下一句/上一句都会**自动读第一块**，不需要先点「朗读」；
把这一块打完，下一块才会继续（跟随输入）。关掉「自动朗读」就回到「点一次读一次」。
'@

Set-Once $doc @'
### v2.4（2026-11-29）
'@ @'
### v2.5（2026-11-29）

- 新增**自动朗读**（默认开启）：进入新句子自动读第一块，之后按「跟随输入」继续；
- 自动朗读可在「朗读设置」里关闭，配置随 `readingConfig` 持久化。

### v2.4（2026-11-29）
'@

Write-Output 'docs patched'
