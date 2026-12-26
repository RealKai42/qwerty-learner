# 分享图的字体

分享图画在画布上，为了让每个浏览器、每种系统存出来的图一样，图上固定出现的字用这里的字体。每个文件只包含用得到的字，一共约 130 KB，打开分享弹窗时才下载。

| CSS 里的名字 | 文件                  | 来源                   | 包含                                                           | 用在                                 |
| ------------ | --------------------- | ---------------------- | -------------------------------------------------------------- | ------------------------------------ |
| QshareNumber | share-number.woff2    | Gabarito               | 英文、数字                                                     | 成绩数字、Qwerty Learner、网址       |
| QshareSans   | share-sans-400.woff2  | 思源黑体 Noto Sans SC  | 英文、「正确率」「用时」、口号、成语的解释、统计页分享图的小字 | 小字                                 |
| QshareSans   | share-sans-700.woff2  | 思源黑体 Noto Sans SC  | 英文、成语的字、统计页分享图的大字                             | 键帽上的字，统计页分享图的标题       |
| QshareName   | share-name-500.woff2  | 思源黑体 Noto Sans SC  | 英文、数字                                                     | 顶上一行（词典名里的中文用系统字体） |
| QshareSerif  | share-serif-500.woff2 | 思源宋体 Noto Serif SC | 英文                                                           | 文章的引文                           |
| QshareSerif  | share-serif-700.woff2 | 思源宋体 Noto Serif SC | 英文、「连续第天」                                             | 天数、文章标题                       |
| QshareMono   | share-mono-400.woff2  | JetBrains Mono         | 英文                                                           | 这一章的单词                         |

许可证都是 SIL OFL 1.1，原文在本文件夹。字体内部名称已改成 QwertyShare，避免用到保留名称。

## 改了图上的文字

`coverage.json` 记着三个中文字体里有哪些字。改了下面这些文字后，要重新裁字体，否则缺的字会用系统字体画，一行里混两种字体：

- `share.slogans`（成语和解释）
- `share.card.streak`、`share.card.day`
- `result.accuracy`、`result.time`
- `about.slogan`
- `analysis.share` 里印在图上的字（统计页的分享图）
- `yearReview.pictures`、`yearReview.summary`（年度回顾的图）

`tests/unit/share-card.spec.ts` 和 `tests/unit/stats-posters.spec.ts` 会检查这些文字里的字都在 `coverage.json` 里。

重新裁字体：装好 fonttools 和 brotli，从 npm 取 `@fontsource/noto-sans-sc`、`@fontsource/noto-serif-sc`、`@fontsource/jetbrains-mono`、`@fontsource-variable/gabarito`，用 pyftsubset 按上表的字裁出 woff2，并更新 `coverage.json`。
