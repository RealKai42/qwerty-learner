# 文章库

列表在 `src/resources/articles.ts`，从易到难；正文在 `public/article-texts/<id>.json`，打开文章时才下载。

正文是段落的列表，每段是几行 `{ "en", "zh" }`，一行就是一次打的量。英文只用键盘上能打的字符。单独的 `-` 是破折号，不用打，空格会带着它一起过去。中文由 AI 翻译，页面上有说明。

## 修改

- `id` 和行数不能改：用户的进度和成绩按「哪一篇的第几行」保存。改字可以，要增减行数就换一个新的 `id`。
- 第一篇要短，句子不重复：新用户第一次打的就是它。
- 改完运行 `yarn check:dicts`。

## 能收什么

- 没有版权限制的文字：作者去世满 70 年并且 1931 年以前在美国发表的、美国总统的讲话、作者声明放弃版权的，以及声明 CC0 的政府文字。
- 英文要从写明出处的仓库里取，不要凭记忆写，公版文章的通行版本常和原文有出入。
- `source` 写原文所在的仓库。列表底部和成绩页会显示这个链接，请不要去掉。

现在的文章来自 [Standard Ebooks](https://standardebooks.org)（对自己的整理放弃版权）、GITenberg 整理的公版书、[Leo Babauta](https://zenhabits.net/uncopyright/) 放弃版权的文章、[plainlanguage.gov](https://github.com/GSA/plainlanguage.gov)（CC0），以及几个仓库里收录的公版讲话。

## 和原文不同的地方

- 走出停滞（whatif）：删去一句
- 蚂蚁和蚱蜢（ant）：补上漏掉的引号
- 三人同舟（invalid）：中间有省略
- 狐狸和乌鸦（cheese）：标点排错，寓意单独成段
- 波希米亚丑闻（sherlock）：选段在话中间结束，补上引号
- 思想的花园（garden）：章首大写改回正常
- 葛底斯堡演说（gettysburg）：按布利斯本把 Civil War 改回 civil war、this earth 改回 the earth
- 麦琪的礼物（magi）：中间有省略
- 散步（walking）：中间有省略
- 富兰克林的美德清单（virtues）：去掉了条目序号，只取前十一条
