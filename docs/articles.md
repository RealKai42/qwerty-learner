# 文章库

列表在 `src/resources/articles.ts`，从易到难；正文在 `public/article-texts/<id>.json`，打开文章时才下载。
列表最上面「练过的词，在这些文章里」用的单词，由 `scripts/articleWords.js` 在构建时从正文里取，加文章时不用另外准备。

正文是段落的列表，每段是几行 `{ "en", "zh" }`，一行就是一次打的量。英文只用键盘上能打的字符。单独的 `-` 是破折号，不用打，空格会带着它一起过去。中文由 AI 翻译，页面上有说明。唐诗、《论语》这样的中文名篇反过来：`zh` 是原文，英文由 AI 翻译，要写 `authorZh`，页面会写明英文由 AI 翻译。

## 修改

- `id` 和行数不能改：用户的进度和成绩按「哪一篇的第几行」保存。改字可以，要增减行数就换一个新的 `id`。
- 第一篇要短，句子不重复：新用户第一次打的就是它。
- 新作者请在 `src/resources/articleAuthors.ts` 里补上中文读者熟悉的叫法（中文译名、书名），列表的搜索靠它找到「王尔德」「伊索寓言」。作者名要和 `articles.ts` 里写的完全一样。
- 改完运行 `yarn check:dicts`。

## 能收什么

- 没有版权限制的文字：作者去世满 70 年并且 1931 年以前在美国发表的、美国总统的讲话、作者声明放弃版权的，以及声明 CC0 的政府文字。
- 英文要从写明出处的仓库里取，不要凭记忆写，公版文章的通行版本常和原文有出入。
- `source` 写原文所在的仓库。列表底部和成绩页会显示这个链接，请不要去掉。
- 按许可使用的文字也可以收，条件是许可允许转载和修改：MIT、CC BY、CC0，或者作者写明放进公有领域。这样的文章要写 `license`（许可的名称）和 `licenseUrl`（许可原文的链接），改动写进 `changes`。MIT 和 CC BY 要求署名：打字页的标题下面会显示作者和许可，成绩页会显示出处、许可和改动，请不要去掉。MIT 还要求带上版权声明和许可全文，放在 `public/article-licenses.txt`，新收一个来源时要补进去。

现在的文章来自 [Standard Ebooks](https://standardebooks.org)（对自己的整理放弃版权）、GITenberg 整理的公版书、[Leo Babauta](https://zenhabits.net/uncopyright/) 放弃版权的文章、[plainlanguage.gov](https://github.com/GSA/plainlanguage.gov)（CC0），以及几个仓库里收录的公版讲话。第二批加了《十二要素应用》（MIT）、Google 的代码评审指南和语义化版本（CC BY 3.0）、GitHub 的开源指南（CC BY 4.0）、美国数字服务手册和 18F 写作指南（CC0）、Python 的 PEP 8 和 PEP 20（公有领域）。第三批加了选许可证的说明（CC BY 3.0）、[Steve Pavlina](https://stevepavlina.com) 放弃版权的一篇，和 16 篇中文名篇（原文取自 chinese-poetry，MIT，已转成简体）。第四批加了安徒生、英国民间故事、希腊神话、纪实和科普，其中 4 篇出自 OpenStax 的物理教材、6 篇是 Pratham Books 的儿童故事（都是 CC BY 4.0），还有 40 篇中国寓言、古文和现代散文（作者去世满 70 年；原文取自 `source` 写的仓库）。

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
- 达摩克利斯之剑（damocles）：去掉了原书给生词和人名加的音节符号
- 布鲁斯和蜘蛛（bruce）：去掉了原书给生词和人名加的音节符号
- 盲人摸象（elephant）：去掉了原书给生词和人名加的音节符号
- 安德鲁克里斯和狮子（androclus）：去掉了原书给生词和人名加的音节符号
- 达蒙和皮西厄斯（damon）：去掉了原书给生词和人名加的音节符号
- 威廉·退尔的故事（tell）：去掉了原书给生词和人名加的音节符号
- 海边的克努特国王（canute）：去掉了原书给生词和人名加的音节符号
- 智者第欧根尼（diogenes）：去掉了原书给生词和人名加的音节符号
- 华盛顿和小斧头（hatchet）：去掉了原书给生词和人名加的音节符号
- 苏格拉底的小房子（socrates）：去掉了原书给生词和人名加的音节符号
- 拿破仑翻越阿尔卑斯山（napoleon）：去掉了原书给生词和人名加的音节符号
- 只有一个词的回信（laconic）：去掉了原书给生词和人名加的音节符号
- 自私的巨人（giant）：略去了告示牌上的字
- 飞鸟集（一）（birds1）：取第 1 到 11 首，去掉了编号
- 飞鸟集（二）（birds2）：取第 75 到 85 首，去掉了编号
- 论读书（studies）：篇首大写改回正常
- 你要舒适，还是要成长？（comfort）：去掉了链接和强调标记
- 每当我害怕（fears）：去掉了字母上的重音符号
- 菲利普·锡德尼爵士（sidney）：去掉了原书给生词和人名加的音节符号
- 尤利乌斯·恺撒（caesar）：去掉了生词里标音节的连字符，原文的 Cæsar 写成 Caesar，去掉了原书给生词和人名加的音节符号
- 忘恩负义的士兵（soldier）：去掉了原书给生词和人名加的音节符号
- 勇敢的三百人（threehundred）：去掉了原书给生词和人名加的音节符号
- 科涅莉亚的珠宝（cornelia）：去掉了原书给生词和人名加的音节符号
- 没完没了的故事（endless）：去掉了原书给生词和人名加的音节符号
- 等待和希望（waithope）：去掉了人名上的重音符号
- 杰克和豆茎（beanstalk）：只取开头
- 汉塞尔和格蕾特（hansel）：只取开头，去掉了人名上的重音符号
- 卖火柴的小女孩（match）：given here 改为 given her
- 一小时的故事（anhour）：where all aquiver 改为 were all aquiver，Richard 改为 Richards
- 放下你的水桶（buckets）：heading 改为 heeding
- 他死了吗？（columbo）：musn't 改为 mustn't
- 杜立德医生（dolittle）：去掉 called 后面多出的逗号
- 皇帝的新装（newsuit）、豌豆公主（pea）：书里没有写译者，页面上只写安徒生
- 新英格兰的天气（weather）：补上漏掉的破折号
- 你有什么特别？（special）：What's makes 改为 What makes
- 现在不行！（notnow）：补上漏掉的空格
- 守株待兔（shouzhu）、自相矛盾（maodun）、狐假虎威（hujia）、愚公移山（yugong）、画蛇添足（huashe）、孙子兵法·知彼知己（mougong）、湖心亭看雪（hulin）、匆匆（congcong）、百草园（baicao）、诫子书（jiezi）、木兰诗（mulan）、再别康桥（kangqiao）：按通行的版本改正仓库里的错字、标点和分行
- 技术类的文章都去掉了链接和强调标记，有的中间有省略，见 `src/resources/articles.ts` 里每篇的 `changes`
