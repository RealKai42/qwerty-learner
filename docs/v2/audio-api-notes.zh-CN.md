# 在线发音 API 验证记录（2026-12-03）

## 验证器

- 浏览器页面：`/audio-validator.html`（Vite dev server 下打开，例如 `http://localhost:5173/audio-validator.html`）
  - 同时测 `fetch`（受 CORS 限制）与 `<audio>`（不受 CORS 限制）
  - 显示 HTTP 状态、Content-Type、大小、音频时长、是否可播放
  - 支持有道美/英音、百度、Google、自定义 URL、批量样本
- 批量脚本：`node scripts/validate-audio.mjs`
  - 输出 `tmp/audio-validation/report.html`（带试听播放器）与 `results.json`
  - 音频文件保存在同目录

## 有道 `dictvoice` 实验

| 样本                                                        | 字符数 | HTTP | Content-Type     |    大小 | 时长(US) | 结论                  |
| ----------------------------------------------------------- | ------ | ---: | ---------------- | ------: | -------: | --------------------- |
| abandon                                                     | 7      |  200 | audio/mpeg       | 11.8 KB |     1.4s | 单词正常              |
| as well as                                                  | 10     |  200 | audio/mpeg       | 34.2 KB |     2.1s | 短语正常              |
| as tall as                                                  | 10     |  200 | audio/mpeg       | 36.5 KB |     1.8s | 短语正常              |
| The quick brown fox jumps over the lazy dog.                | 44     |  200 | audio/mpeg       | 63.8 KB |     3.2s | 常见例句/短句可读     |
| She went to the market yesterday.                           | 33     |  500 | application/json |   120 B |        — | `returned null audio` |
| This is a simple test sentence.                             | 31     |  500 | application/json |   120 B |        — | 同上                  |
| I bought a new computer yesterday.                          | 34     |  500 | application/json |   120 B |        — | 同上                  |
| When the meeting finally ended, everyone went home quickly. | 63     |  500 | application/json |   120 B |        — | 同上                  |

补充观察：

- 部分常见句子能返回音频，例如 `I love learning English.`、`Please open the window.`、`The children are playing in the garden.`；
- 任意句子经常直接 500：`{"error":"Internal Server Error","msg":"returned null audio"}`；
- 把 `dog` 换成 `cat`、或加 `again` 就会失败；重复标点会被规范化并返回同一段音频；
- 因此 `dictvoice` **不是通用句子 TTS**，更像「词典词条/短语 + 常见例句的音频库」，不能用于任意目标句；
- 响应**没有 `Access-Control-Allow-Origin`**：`fetch`/Web Audio 会被 CORS 拦截，`<audio>` / Howler `html5: true` 可正常播放；
- US/UK（type=2/1）部分词有差异，部分短语返回同一文件。

## 百度 `gettts` 实验

- 所有样本（词、短语、任意句、长句）均 200，返回 audio/mpeg，时长随文本增长（词 1.1s，长句 5.2s），看起来是**通用 TTS**；
- 同样没有 CORS 头，`<audio>` 可播放；
- 这是未公开文档的网页接口，**ToS、限流、稳定性都不保证**，不建议直接作为产品默认音源。

## Google 翻译 TTS

- 本环境网络不可达（fetch failed）；该接口也是未公开的网页接口，且国内访问不稳定，不作为候选。

## 词典 API 对比

| 服务                       | 词/短语音频                | 任意句子        | 认证         | 备注                                               |
| -------------------------- | -------------------------- | --------------- | ------------ | -------------------------------------------------- |
| Free Dictionary API        | ✅ 词（phonetics[].audio） | ❌              | 无需 key     | 免费；音频来自 gstatic；词级                       |
| Merriam-Webster Collegiate | ✅ 11.1 万条发音           | ❌              | API key      | 词级；定义/例句数据丰富                            |
| Forvo                      | ✅ 真人词发音              | ❌              | API key/套餐 | 词级；多语言真人录音                               |
| Oxford / Cambridge         | 网页音频                   | ❌              | 无公开 API   | 以网页/抓取为主，需遵守 ToS                        |
| 有道 `dictvoice`           | ✅ 词/短语/部分例句        | ⚠️ 仅少量常见句 | 无公开文档   | 任意句常 500；无 CORS                              |
| 百度 `gettts`              | ✅                         | ✅（实测）      | 无公开文档   | 未公开接口；ToS/限流风险                           |
| Azure AI Speech            | ✅                         | ✅              | key + region | 官方 TTS；SSML；REST/SDK；按量计费                 |
| Amazon Polly               | ✅                         | ✅              | AWS key      | 官方 TTS；`SynthesizeSpeech`，最长 6000 字符       |
| Google Cloud TTS           | ✅                         | ✅              | key          | 官方 TTS；按量计费                                 |
| Web Speech API             | ✅                         | ✅              | 无           | 浏览器本地语音；免费；音色取决于系统；当前句子方案 |

参考文档：

- Free Dictionary API：<https://dictionaryapi.dev/>
- Merriam-Webster：<https://dictionaryapi.com/products/api-collegiate-dictionary>
- Forvo：<https://api.forvo.com/documentation/>
- Azure Speech REST TTS：<https://learn.microsoft.com/en-us/azure/ai-services/speech-service/rest-text-to-speech>
- Amazon Polly SynthesizeSpeech：<https://docs.aws.amazon.com/polly/latest/dg/API_SynthesizeSpeech.html>
- Web Speech API：<https://developer.mozilla.org/en-US/docs/Web/API/SpeechSynthesis>
- 有道智云 TTS：<https://ai.youdao.com/product-tts.s>
- 百度语音合成：<https://ai.baidu.com/tech/speech/tts>

## 结论与建议

1. **单词/短语继续走有道**：稳定、有英美音、`<audio>` 可播；
2. **句子不要走有道**：任意目标句大概率 500，只有词典常见例句可用；
3. **句子继续用 Web Speech**：免费、任意句、可换音色；已接入长文本的 voice/rate/volume 设置；
4. 如果对系统音色不满意：
   - 优先在「朗读设置」里换系统语音（Edge/Windows 的 Natural voices、macOS 的 Samantha 等）；
   - 想要更稳定的高质量句子音色，需要官方 TTS（Azure/Google/AWS/有道/百度官方）并加后端代理/key，成本与工程复杂度更高；
   - 百度的未公开 `gettts` 可以继续用验证器观察，但不建议直接作为产品依赖。

## 验证器使用

1. 把 `public/audio-validator.html` 通过 dev server 打开；
2. 输入文本/选音源，点「检测」看 CORS、状态、时长；点「播放」试听；
3. 点「批量验证当前源」一次跑内置样本；
4. 需要保存证据时运行 `node scripts/validate-audio.mjs`，打开 `tmp/audio-validation/report.html` 逐条试听。
