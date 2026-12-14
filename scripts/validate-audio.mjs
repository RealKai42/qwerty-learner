import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'

const samples = [
  { id: 'word', text: 'abandon' },
  { id: 'phrase', text: 'as well as' },
  { id: 'phrase2', text: 'as tall as' },
  { id: 'pangram', text: 'The quick brown fox jumps over the lazy dog.' },
  { id: 'arbitrary', text: 'She went to the market yesterday.' },
  { id: 'long', text: 'When the meeting finally ended, everyone went home quickly.' },
]

const sources = [
  { id: 'youdao-us', url: (text) => 'https://dict.youdao.com/dictvoice?audio=' + encodeURIComponent(text) + '&type=2' },
  { id: 'youdao-uk', url: (text) => 'https://dict.youdao.com/dictvoice?audio=' + encodeURIComponent(text) + '&type=1' },
  { id: 'baidu', url: (text) => 'https://fanyi.baidu.com/gettts?lan=en&text=' + encodeURIComponent(text) + '&spd=3&source=web' },
  {
    id: 'google',
    url: (text) => 'https://translate.google.com/translate_tts?ie=UTF-8&q=' + encodeURIComponent(text) + '&tl=en&client=tw-ob',
  },
]

const outDir = path.resolve('tmp/audio-validation')
await mkdir(outDir, { recursive: true })

const results = []
for (const source of sources) {
  for (const sample of samples) {
    const url = source.url(sample.text)
    const row = {
      source: source.id,
      sample: sample.id,
      text: sample.text,
      url,
      status: null,
      type: '',
      size: null,
      acao: null,
      file: '',
      body: '',
    }
    try {
      const response = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' } })
      row.status = response.status
      row.type = response.headers.get('content-type') || ''
      row.acao = response.headers.get('access-control-allow-origin')
      const buffer = Buffer.from(await response.arrayBuffer())
      row.size = buffer.byteLength
      if (row.type.includes('mpeg') || row.type.includes('audio')) {
        row.file = source.id + '-' + sample.id + '.mp3'
        await writeFile(path.join(outDir, row.file), buffer)
      } else {
        row.body = buffer.toString().slice(0, 240)
      }
    } catch (error) {
      row.body = 'FETCH ERROR: ' + (error instanceof Error ? error.message : String(error))
    }
    results.push(row)
    console.log(
      row.source.padEnd(10),
      row.sample.padEnd(9),
      String(row.status ?? '-').padEnd(4),
      String(row.size ?? '-').padEnd(7),
      row.type.padEnd(16),
      row.acao ? 'ACAO=' + row.acao : 'no CORS',
      row.body ? row.body.slice(0, 60) : row.file,
    )
    await new Promise((resolve) => setTimeout(resolve, 600))
  }
}

const rows = results
  .map((row) => {
    const audio = row.file ? `<audio controls src="${row.file}"></audio>` : '<span class="muted">无音频</span>'
    const size = row.size === null ? '—' : (row.size / 1024).toFixed(1) + ' KB'
    const status = row.status === 200 ? `<span class="ok">${row.status}</span>` : `<span class="bad">${row.status ?? '—'}</span>`
    return `<tr><td>${row.source}</td><td>${row.sample}</td><td class="mono">${row.text}</td><td>${status}</td><td>${
      row.type
    }</td><td>${size}</td><td>${row.acao ?? '无'}</td><td>${audio}</td><td class="mono">${row.body.replace(/</g, '&lt;')}</td></tr>`
  })
  .join('\n')

const html = `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><title>在线发音验证报告</title>
<style>
body{font-family:system-ui,sans-serif;padding:24px;background:#f7f7f8;color:#222;font-size:13px}
h1{font-size:18px}.muted{color:#888}.ok{color:#15803d}.bad{color:#b91c1c}
table{border-collapse:collapse;width:100%;background:#fff}th,td{border:1px solid #e5e5e7;padding:6px 8px;text-align:left;vertical-align:top}
th{background:#fafafa}.mono{font-family:ui-monospace,monospace;font-size:11px;word-break:break-all}audio{height:28px;max-width:200px}
</style></head><body>
<h1>在线发音验证报告</h1>
<p class="muted">生成时间：${new Date().toISOString()}；音频保存在同目录。注意：fetch 成功不代表 CORS 允许（需 ACAO 头）；音频元素播放不需要 CORS。</p>
<table><thead><tr><th>源</th><th>样本</th><th>文本</th><th>HTTP</th><th>Content-Type</th><th>大小</th><th>ACAO</th><th>试听</th><th>错误/说明</th></tr></thead><tbody>
${rows}
</tbody></table></body></html>`

await writeFile(path.join(outDir, 'report.html'), html)
await writeFile(path.join(outDir, 'results.json'), JSON.stringify(results, null, 2))
console.log('\n报告：', path.join(outDir, 'report.html'))
