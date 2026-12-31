<div align="center">
  <img src="src/assets/logo.svg" width="84" alt="Qwerty Learner Logo" />
</div>

<h1 align="center">
  Qwerty Learner
</h1>

<p align="center">
  <strong>简体中文</strong> ·
  <a href="./docs/README_EN.md">English</a> ·
  <a href="./docs/README_JP.md">日本語</a>
</p>

<p align="center">
  为键盘工作者设计的单词记忆与英语肌肉记忆锻炼软件
</p>

<p align="center">
  也能练日、韩、德、法等 9 种外语
</p>

<p align="center">
  免费、开源、无需注册，电脑与手机打开即用
</p>

<p align="center">
  <a href="./LICENSE"><img src="https://img.shields.io/github/license/RealKai42/qwerty-learner" alt="License" /></a>
  <a href="./docs/CONTRIBUTING.md"><img src="https://img.shields.io/badge/PRs-welcome-brightgreen.svg" alt="PRs Welcome" /></a>
  <img src="https://img.shields.io/badge/Powered%20by-React%20%2B%20Vite-blue" alt="Powered by React + Vite" />
  <a href="https://github.com/RealKai42/qwerty-learner/stargazers"><img src="https://img.shields.io/github/stars/RealKai42/qwerty-learner" alt="GitHub Stars" /></a>
  <a href="https://github.com/RealKai42/qwerty-learner/network/members"><img src="https://img.shields.io/github/forks/RealKai42/qwerty-learner" alt="GitHub Forks" /></a>
</p>

<div align="center">
  <a href="https://trendshift.io/repositories/3239" target="_blank" rel="noreferrer">
    <img src="https://trendshift.io/api/badge/repositories/3239" alt="RealKai42/qwerty-learner | Trendshift" width="250" height="55" />
  </a>
</div>

<div align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/Screenshot-dark.png" />
    <img src="docs/Screenshot.png" alt="Qwerty Learner 桌面练习界面" width="100%" />
  </picture>
</div>

## 📸 在线访问

- **首选部署**：<https://qwerty.kaiyi.cool/>（支持桌面端与手机端）
- **GitHub Pages**：<https://realkai42.github.io/qwerty-learner/>
- **镜像仓库**：[GitCode: RealKai42/qwerty-learner](https://gitcode.com/RealKai42/qwerty-learner/overview) · [Gitee: KaiyiWing/qwerty-learner](https://gitee.com/KaiyiWing/qwerty-learner)

项目已发布 VS Code 插件版（安装量 5 万+），一键启动、随时开始练习：
[VSCode Plugin Market](https://marketplace.visualstudio.com/items?itemName=Kaiyi.qwerty-learner) · [GitHub](https://github.com/RealKai42/qwerty-learner-vscode)

## ✨ 设计思想

软件设计的目标群体为以英语作为主要工作语言的键盘工作者。部分人会出现输入母语时的打字速度快于英语的情况，因为多年的母语输入练就了非常坚固的肌肉记忆 💪，而英语输入的肌肉记忆相对较弱，易出现输入英语时“提笔忘字”的现象。

同时为了巩固英语技能，也需要持续的背诵单词 📕，本软件将英语单词的记忆与英语键盘输入的肌肉记忆的锻炼相结合，可以在背诵单词的同时巩固肌肉记忆。

为了避免造成错误的肌肉记忆，设计上如果用户单词输入错误则需要重新输入单词，尽可能确保用户维持正确的肌肉记忆（也可在设置中按需切换为保留输入）。

软件也对需要机考英语的人群有一定的帮助。现在除了单词，还可以练句子和文章，打过的词也会自动安排复习。

**For Coder**：

内置了程序员工作常用单词的词库，方便练习工作中常用的单词、提高输入速度。也内置了诸多语言的 API 的练习，帮助程序员快速熟悉常用的 API，更多语言的 API 正在逐步添加中...

<div align="center">
  <img src="docs/coder.png" alt="For Coder API 练习界面" width="100%" />
</div>

## 🛠 功能列表

选一本词典，一章一章打下去就行：打完一章，可以接着打一篇用到这些词的短文；打过的词，到时候会自己回来复习。其他功能都是可选的，不设置也能学。

### 打单词

**音标显示、发音与例句**：方便用户在记忆单词时，同时记忆读音与音标。支持美音、英音和语速调节，超过 90% 的英语词条配有双语例句，按住 `Tab` 可以看常用搭配和提示。

**默写模式**：在用户完成一个章节的练习后，会弹出选项是否默写本章，方便用户巩固本章学习的单词。练习中也可以随时切换，隐藏全部、元音、辅音或随机几个字母，还可以连字母个数也不显示。

**听写**：只听读音，把单词拼出来，拼完再看释义。

**键盘提示**：单词下面多一个键盘，标出下一个键在哪、该用哪根手指。默认关闭，需要时在「…」菜单里打开。

### 记住单词

- **自动复习**：每章后面接着复习几个以前打过的词，看中文打出来。记得越牢，隔得越久再来；没想起来的，明天再来。第一次使用时默认打开，随时可以关掉。
- **记单词**：翻卡片背单词。先看英文想意思，再翻开对答案，熟了以后把词拼出来。每天学多少新词由你定，什么时候复习由 [FSRS](https://github.com/open-spaced-repetition/ts-fsrs) 算法安排。有几个常用意思的词，每个意思配一句例句；考过的词排成一张表，能看到每个词下次什么时候复习。目前支持英语词典。
- **错题本、生词本、熟词**：打错的词自动记下来，想记的词一键收藏，都可以单独练习和导出；认识的词标为熟词，所有词典都会跳过。

<div align="center">
  <img src="docs/memorize.png" alt="Qwerty Learner 记单词页面" width="100%" />
</div>

### 用起来：短文、句子和文章

- **每章短文**：打完一章，接着打一篇用到这些词的小故事或小介绍，刚学的词会加粗，也可以挖空再打一遍。共 **3,500+ 篇**，四级、六级、考研、高考、雅思、托福、GRE、PTE、专四、专八、KET、PET、剑桥少儿英语、新概念英语和多套初高中新课本都有，韩语、德语、法语、西班牙语也有一部分。短文和中文都由 AI 写，每篇都另外检查、修改过，仍可能有错。
- **句子**：练正在学的词典里的例句，第一遍看着打，第二遍挖空，第二天只看中文。目前支持英语词典。
- **文章**：内置 **300+ 篇**文章，有寓言、名著选段、演讲、诗歌，也有技术文章，都配有中文；也可以粘贴自己的英文文章来练。
- **每日五词**：每天五个词，看搭配猜单词，有三档难度。

<div align="center">
  <img src="docs/chapter-text.png" alt="Qwerty Learner 每章短文" width="100%" />
</div>

### 其他语言

日语、韩语、德语、法语、西班牙语、俄语、葡萄牙语、意大利语、印尼语，每种都有 **20 本以上**词典，大多配有中文释义、例句和读音。用现在的键盘就能打：

- **韩语、俄语**：屏幕上有韩文、俄文键盘，照着亮起的键打，不用切换输入法，手机上也可以。俄语单词都标了重音。
- **日语**：打罗马音，平文式和训令式都可以。
- **德语、法语、西班牙语等**：é 打 e、ñ 打 n、ß 打 ss 就行，不用找特殊字母。

这些语言的释义和例句多由 AI 写成，没有请母语者逐条审过。发现错误，请在 [Issues](https://github.com/RealKai42/qwerty-learner/issues) 告诉我们。

<div align="center">
  <img src="docs/languages.png" alt="Qwerty Learner 韩语练习界面" width="100%" />
</div>

### 词库 & 导入自定义词库

内置 **960+ 本词典、82 万+ 词条**，从中小学课本、四六级、考研到雅思、托福、GRE，也有各行各业的词汇、程序员常用词、编程语言 API 和 9 种其他外语，[完整范围见下方](#-词库概览与-api-词库)。搜「红宝书」「人教版三年级」这样的叫法也能找到。

没有你要的词典，可以粘贴文字，或拖入 Excel、CSV、TXT、Markdown 文件，导入自己的词库，也非常欢迎社区贡献更多的词库。

四级、六级、考研、雅思等 21 本词典还有[单词表网页](https://qwerty.kaiyi.cool/wordlist/)，可以遮住释义自测、打印，或下载成表格。

<div align="center">
  <img src="docs/gallery.png" alt="Qwerty Learner 词库页" width="100%" />
</div>

### 速度、正确率与数据统计

量化用户输入的速度和输入的正确率，让用户有感知的了解自己技能的提升。

数据统计页可以看到练过的每个单词记得怎么样，每天练了多少，速度有没有变快，哪些键、哪根手指容易按错，还可以生成分享图。

<div align="center">
  <img src="docs/analysis.png" alt="Qwerty Learner 数据统计页" width="100%" />
</div>

### 手机版

手机版自带键盘，打开网站就能练单词、短文、句子和文章；平板外接键盘也可以用。

<div align="center">
  <img src="docs/mobile.png" alt="Qwerty Learner 手机版界面" width="100%" />
</div>

### 练习记录与个性化

- **记录在你手里**：练习记录存在你自己的浏览器里，不需要注册。在电脑版 Chrome、Edge 里打开自动保存后，会存到你选的文件夹，清空浏览器也能找回；换设备时导入备份，两边的记录会合在一起。
- **个性化**：深色模式、14 种键盘声、单词循环、乱序练习、自定义快捷键、字号调节，界面有中文和英文。

## 🤝 如何贡献

### 贡献代码

- [Call for Contributor](https://github.com/RealKai42/qwerty-learner/issues/390)
- [贡献准则](./docs/CONTRIBUTING.md)

### 贡献词库

- [导入词典](./docs/toBuildDict.md)（添加后运行 `yarn check:dicts` 校验）

### 贡献文章与例句

- [文章库说明](./docs/articles.md)
- [例句库说明](./examples/README.md)

## 💻 运行项目

本项目基于 `React`、`TypeScript` 与 `Vite` 开发，需要 Node.js（推荐 20+）环境来运行。

### 环境准备

1. NodeJS（推荐 20+）
2. Git
3. Yarn

> **验证是否已经拥有相关环境**
>
> 1. 手动验证
>    请在命令行下执行以下命令，查看是否有对应版本输出
>
>    ```sh
>    node --version
>    git --version
>    yarn --version
>    ```
>
> 2. 脚本验证
>    使用我们提供的脚本对所需环境进行验证，如果缺失依赖项会自动安装
>    - Windows 用户可以直接执行 [pre-check.ps1](scripts/pre-check.ps1) 脚本
>    - macOS 用户可以直接执行 [pre-check.sh](scripts/pre-check.sh) 脚本

如果有对应环境缺失，可以参考下列官方文档进行安装：

> - [NodeJS](https://nodejs.org/en/download)
> - [Git](https://git-scm.com/downloads)
> - [yarn](https://classic.yarnpkg.com/lang/en/docs/install)

### 手动安装

1. 在命令行中执行 `git clone https://github.com/RealKai42/qwerty-learner.git` 将项目拉取到本地，如果不使用 git 可能因为缺少依赖而无法运行
2. 在命令行中执行 `cd qwerty-learner`，进入项目根目录，执行 `yarn install` 来下载依赖
3. 执行 `yarn start`（或 `yarn dev`）来启动项目，项目默认地址为 `http://localhost:5173/`
4. 在浏览器中打开 `http://localhost:5173/` 来访问项目

常用校验与测试命令：

```sh
yarn check:dicts   # 校验词典、书架与文章/例句数据完整性
yarn type-check    # TypeScript 类型检查
yarn lint:src      # ESLint 检查
yarn test:unit     # 单元测试
yarn build         # 生产环境构建（输出至 build/）
```

### 脚本执行

对于 Windows 用户，可以直接执行 [install.ps1](scripts/install.ps1) 脚本，来一键安装依赖并启动项目。

1. 打开 PowerShell，定位到项目根目录中的 `scripts` 目录
2. 在命令行中，执行 `.\install.ps1`
3. 等待脚本完成

> 备注：脚本依赖 `winget` 来安装 node，仅在 Windows 10 1709（版本 16299）或更高版本上受支持！

对于 macOS 用户，可以直接执行 [install.sh](scripts/install.sh) 脚本来一键安装依赖并启动项目。

1. 打开终端，并进入此项目文件夹
2. 在命令行中执行 `scripts/install.sh`
3. 等待脚本完成

> 备注：此脚本依赖于 `homebrew`，请确保自己电脑上可以执行 `brew` 命令。

## 🚀 快速部署

### Vercel

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2FRealKai42%2Fqwerty-learner)

#### 部署步骤

1. 更新 `Vercel Build & Development Settings` -> `Output Directory`：`build`
2. 点击 Deploy Button

### Docker

```sh
git clone https://github.com/RealKai42/qwerty-learner.git
cd qwerty-learner
docker compose up -d
```

启动后访问 `http://localhost:8990/`（容器内 Nginx 监听 `5173` 端口，可在 [docker-compose.yaml](./docker-compose.yaml) 中调整映射端口）。

## 📜 更新日志

从 2021 年 1 月的第一个提交到今天，每一年更新了什么、是谁做的，都在[更新日志](https://qwerty.kaiyi.cool/changelog/)里。

## 🏆 荣誉

- GitHub 打字练习类开源项目 Star 数第一（24,000+ Stars）
- GitHub 全球趋势榜（Trending）第一
- V2EX 全站热搜项目
- Gitee 全站推荐项目
- [少数派首页推荐](https://sspai.com/post/67535)
- GitCode 开源摘星计划-毕业项目（[G-Star 计划](https://gitcode.com/g-star)）
- Gitee 最有价值开源项目（[GVP](https://gitee.com/gvp)）
- 阮一峰《科技爱好者周刊》推荐
- 《HelloGitHub》月刊推荐
- VS Code 插件市场安装量 5 万+

## 📕 词库概览与 API 词库

目前内置 **960+ 本词典、82 万+ 词条**，完整列表可在网站「词库」页按分类浏览与搜索：

| 分类              | 收录范围                                                                                                                                                                                                                                                                                     |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **中小学**        | 人教版、外研版、译林版、沪教版、北师大版、冀教版、仁爱版、湘少版、闽教版、北京版、教科版（广州）、五四学制等新旧课本成套词汇，中考 / 高考核心词与短语                                                                                                                                        |
| **四六级 · 考研** | CET-4 / CET-6、考研大纲 / 红宝书 / 闪过、专四 / 专八、专升本 / 自考、PETS、写作和复试、教师资格证及主流大学英语教材                                                                                                                                                                          |
| **雅思 · 托福**   | IELTS（真经、王陆听力语料库等）、TOEFL、GRE、GMAT、SAT / ACT、PTE、KET / PET / FCE、CEFR C1/C2、BEC / TOEIC、多邻国                                                                                                                                                                          |
| **日常与专业**    | 常用高频词（COCA / Oxford / NGSL 等）、新概念英语（含青少版）、RAZ / EF 分级阅读、词根词缀、国际课程（数理化生、经济、商务、计算机、地理、AP 心理学）、做饭点餐、护肤网购、网络俚语、游戏英语、时政翻译、医学 / 护理 / 航空 / 航海 / 法律 / 外贸 / 会计 / 酒店 / 电气 / 施工 / IT 等专业词汇 |
| **编程与 API**    | 程序员常用词、Linux 命令、OI / XCPC、JavaScript / Python / Java / Rust / C# / Go / SQL 常用 API 与关键字、AI 词汇                                                                                                                                                                            |

其他语言（9 种外语各有 20 本以上，另有哈萨克语 2 本）：

| 语言         | 词典 | 收录范围                                                                                                                   |
| ------------ | ---- | -------------------------------------------------------------------------------------------------------------------------- |
| **日语**     | 44   | 五十音、N1–N5 和高频词、标准日本语、大家的日语、高考日语、日本留考、外来语、四字熟语、自他动词、打工接客、动漫轻小说、新闻 |
| **德语**     | 25   | 歌德 A1–B1、B2、德福和学术德语、高中德语、大学德语、不规则动词、介词搭配、惯用语、办事、看病、驾照、求职、护理、机械       |
| **印尼语**   | 21   | 入门到 B2、词缀和词族、口语、新闻、旅行、点菜、租房、工厂、矿山、工地、安全生产、商务、人事税务、外贸                      |
| **韩语**     | 20   | TOPIK 初级到高级、延世韩国语、留学租房、点餐、购物、看病、追剧、论文、职场、惯用语、外来语、汉字词                         |
| **法语**     | 20   | 常用词和进阶词、高中法语、动词变位、介词搭配、阴阳性、口语、旅行、留学、看病、求职、加拿大法语                             |
| **西班牙语** | 20   | 常用词和进阶词、高中西班牙语、动词变位、前置词搭配、口语、旅行、留学、看病、外贸、拉美西班牙语                             |
| **俄语**     | 20   | 初高中课标、考级 A1–B1、大学俄语、动词的体和运动动词、接格、成语、旅行、留学、理工预科、商务、工程、国情                   |
| **葡萄牙语** | 20   | 入门到 C1、动词变位、俗语、新闻、租房办事、看病、外贸、开店、工程和矿山、澳门法律行政、巴西葡萄牙语                        |
| **意大利语** | 20   | 入门到 B2、动词变化、驾照理论、餐馆、看病、租房、旅行看展、美术设计、外贸、乐谱、歌剧                                      |
| **哈萨克语** | 2    | 基础 3000 词，[哈拼](https://ha-pin.js.org)支持                                                                            |

特别感谢早期及持续参与词库与 API 词库建设的社区贡献者（完整贡献记录见仓库提交历史）：

- 王陆雅思王听力语料库 [@Saigyouji_WKKun](https://github.com/ggehuliang)
- 日语常见词、N1 ～ N5 [@xiaojia](https://github.com/wetery)
- 标准日本语的单词和课序参考 [smartsl/biaori](https://github.com/smartsl/biaori)（MIT）；高考日语的单词来自教育部《普通高中日语课程标准（2017 年版）》和《义务教育日语课程标准（2022 年版）》的附录
- 游戏英语（农场经营、方块建造）的单词由项目自己整理，不是任何游戏的官方词表；时政翻译词典的译名参照政府工作报告和外交新闻的官方英文版
- 哈萨克语基础 3000 词(哈拼版) 来源于 [@Elgar](https://github.com/Elgar17) 由 [@Herbert He](https://github.com/HerbertHe) 通过 [哈拼](https://ha-pin.js.org) 技术支持
- JavaScript API [@sdu-gyf](https://github.com/sdu-gyf)
- Node.js API [@chrysalis1215](https://github.com/chrysalis1215)
- Java API [@darkSheep](https://github.com/darkSheep404)
- Linux Command [@归谜](https://github.com/vhxubo)
- C#: List API [@nidbCN](https://github.com/nidbCN)

如果您需要背诵其他词库，可以直接在站内「词库 → 导入词库」导入个人词表，也欢迎在 Issue 中提出或参考[导入词典](./docs/toBuildDict.md)提交 PR。

## 🎙 功能与建议

项目仍在持续迭代中，新功能不断添加，如果你对软件有任何功能与建议，欢迎在 [Issues](https://github.com/RealKai42/qwerty-learner/issues) 中提出。

如果你也喜欢本软件的设计思想，欢迎提交 PR，非常感谢你对我们的支持！

## 🏄‍♂️ 贡献指南

如果您对本项目感兴趣，我们非常欢迎参与到项目的贡献中，我们会尽可能地提供帮助。

在贡献前，欢迎阅读[贡献准则](./docs/CONTRIBUTING.md)，我们希望您能参与到 Issue 区 Label 为 "Help Wanted" 的工作，我们也非常欢迎您实现自己的想法。

如果您确定了想要参与的工作，希望在有基本进展后提交 draft PR，我们可以在 draft PR 上进行讨论，也有利于听取其他 collaborator 的意见。

再次感谢您对项目的贡献！🎉

## ☕️ Buy us a coffee

非常感谢大家使用 Qwerty Learner！自 2021 年 1 月开源至今，所有功能一直免费、无会员、无广告。项目由开发者利用业余时间维护，服务器与域名费用由个人承担。

如果它帮到了你，欢迎在[网站支持页](https://qwerty.kaiyi.cool/about?support)或扫描下方微信 / 支付宝二维码自愿支持，一起分担服务器与日常维护成本，非常感谢您对我们的支持！（不支持同样可以使用全部功能）

<div align="center">
  <table>
    <tr>
      <td align="center">
        <img src="src/assets/weChat.jpg" width="180" alt="微信赞赏码" /><br />
        <sub>微信</sub>
      </td>
      <td align="center">
        <img src="src/assets/alipay.jpg" width="180" alt="支付宝收款码" /><br />
        <sub>支付宝</sub>
      </td>
    </tr>
  </table>
</div>

## 👨‍💻 Contributors

<a href="https://github.com/RealKai42/qwerty-learner/graphs/contributors">
  <img src="https://contrib.rocks/image?repo=RealKai42/qwerty-learner" alt="Contributors" />
</a>

## 🎁 大感谢

### 灵感来源

[Keybr](https://www.keybr.com/)
以算法著称，功能非常完善的打字网站，根据用户输入每个字母的正确率与速度生成“伪英语”来帮助用户集中锻炼个别输入较慢的字母。并可以根据用户的输入记录生成完整的分析报告。

也是本项目的核心灵感来源，Keybr 更多针对英语为母语的用户。在我使用 Keybr 练习打字时，觉得虽然生成的伪英语能够练习输入不顺畅的个别字母，但并不能提升非母语用户对单词的掌握，于是有了本项目。

[Typing Academy](https://www.typing.academy)
非常优秀的打字练习网站
其优秀的 UI 风格，以及对速度、正确率的展示极大的影响了本项目的 UI 设计

[react-code-game](https://github.com/webzhd/react-code-game)
一个非常酷的开源项目，使用 ts 实现，可以在练习打字的同时练习 js 内置 api，项目中添加代码 api 的想法便来源自此项目。

### 例句与内容许可

有出处的例句来自 [Tatoeba](https://tatoeba.org) 的贡献者，按 [CC BY 2.0 FR](https://creativecommons.org/licenses/by/2.0/fr/) 使用，其余由 AI 生成。每句的来源和改动见 [examples](./examples/README.md)。

CEFR C1、C2 词汇选自 Octanove Learning Inc. 的 [Octanove Vocabulary Profile C1/C2 1.0](https://github.com/openlanguageprofiles/olp-en-cefrj)，按 [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) 使用：去掉了一部分词，改了几处拼写，释义和音标是另外配的。这两本词典也按同样的协议提供。

「延世韩国语」六本词典的单词和词性来自 Open Yonsei Korean Vocabulary contributors 的 [Open Yonsei Korean Vocabulary dataset 0.1.0](https://github.com/Amulopapa67/open-yonsei-korean-vocabulary)，按 [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) 使用：去掉了单词里的标记，合并了同一册里重复的词，拆开了写在一起的词，改了一些错字和词性。原数据的词性参考过韩国国立国语院《韩国语基础词典》。中文释义是我们自己写的，没有照搬原数据的释义，写完后只和它比对过，用来找错误。这些词典与延世大学无关。这六本词典也按同样的协议提供。

「TOPIK 初级」「TOPIK 中级」「TOPIK 高级」词典的单词，以及标了《韩国语基础词典》的韩语例句，来自韩国国立国语院的[《韩国语基础词典》](https://krdict.korean.go.kr)，按 [CC BY-SA 2.0 KR](https://creativecommons.org/licenses/by-sa/2.0/kr/) 使用，改动过的例句标了「有改动」。中文由 AI 翻译，标了出处的例句和它们的中文按同样的协议提供。「歌德 A1」「歌德 A2」「歌德 B1」和三本 TOPIK 词典与歌德学院、TOPIK 主办方无关。

其余 11 本韩语词典（留学生活、点餐、购物、看病、追剧、论文、职场、惯用语、外来语、汉字词、不规则变化）的写法、分写、词性和汉字，按《韩国语基础词典》和韩国国立国语院的[《우리말샘》](https://opendict.korean.go.kr)核对，两部词典都按 [CC BY-SA 2.0 KR](https://creativecommons.org/licenses/by-sa/2.0/kr/) 使用，惯用语和俗语也选自《韩国语基础词典》。中文释义和例句由 AI 写成。

「法语常用词」和「法语进阶词」的选词和顺序参考 Boris New 和 Christophe Pallier 的 [Lexique 3.83](http://www.lexique.org) 词频，按 [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) 使用；「西班牙语常用词」和「西班牙语进阶词」参考 [spanish_data](https://github.com/doozan/spanish_data) 的词频表，它由 [FrequencyWords](https://github.com/hermitdave/FrequencyWords) 整理而来，按 [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) 使用。我们去掉了人名、字母和粗话，补了一些词，顺序围着短文调整过；中文释义和例句是另外写的。这六本词典也按同样的协议提供。

「印尼语进阶词汇 A2、B1、B2」按印尼教育和文化部 2017 年第 27 号令里对外印尼语课程第二到第四级的话题选词。印尼没有公布过分级词表，这三本不是官方词表。

意大利语、葡萄牙语、印尼语的词典（「印尼语高频词汇」除外）按日常场景和难度选词，不是官方考试词表，每个词都有例句。「意大利语驾照理论」的用词对照过公开的练习题。「意大利语歌剧唱词」的例句多取自已进入公版的歌剧剧本，并注明出处。「意大利语口语、习语和手势」里的粗话有标注。葡萄牙语按葡萄牙的写法和读音，巴西的不同说法写在释义里。

葡萄牙语另有几点：

- 「巴西日常」「巴西外贸和商务」「巴西电力和汽车厂」三本用巴西的写法、说法和口音，葡萄牙的不同说法写在释义里。
- A2、B1、B2、C1 可以用来准备 CIPLE、DEPLE、DIPLE、DAPLE，但考试机构没有公布单词表，选词依据是难度、场景和词频。
- 「澳门法律和行政」的中文用澳门法律和公报里的译法。澳门的公文至今用旧写法（acção、direcção），词典用新写法，不同的地方写在释义里。
- 中国时政词的译法对照过葡语新闻稿和澳门的双语新闻。
- 「不规则动词变位」里的时态：

  | 释义里的名字 | 葡萄牙语                   | 什么时候用                                 |
  | ------------ | -------------------------- | ------------------------------------------ |
  | 现在时       | presente                   | 现在、经常、马上要做的事                   |
  | 简单过去时   | pretérito perfeito simples | 已经做完的事                               |
  | 过去未完成时 | pretérito imperfeito       | 过去的习惯、当时的情况，也用来客气地提要求 |
  | 条件式       | condicional                | 「会……」，假设或客气                       |
  | 虚拟式现在时 | presente do conjuntivo     | 希望、要求、怀疑，也用来请您做、叫人别做   |
  | 虚拟式过去时 | imperfeito do conjuntivo   | 「要是……就」                               |
  | 虚拟式将来时 | futuro do conjuntivo       | 「等……的时候」「如果将来……」               |

  巴西人说「你」常用 você，动词用「他、她、您」那一种。

部分德语单词的读音（`public/sounds/de`）是预先合成的：用 [Piper](https://github.com/OHF-Voice/piper1-gpl) 的 [Thorsten](https://github.com/thorstenMueller/Thorsten-Voice) 音色生成，录音由 Thorsten Müller 以 [CC0](https://creativecommons.org/publicdomain/zero/1.0/) 发布。部分西班牙语、法语单词的读音（`public/sounds/es`、`public/sounds/fr`）也这样合成：西班牙语用 [davefx](https://github.com/OHF-Voice/voice-datasets) 音色（[CC0](https://creativecommons.org/publicdomain/zero/1.0/)），法语用以 [SIWIS](https://datashare.is.ed.ac.uk/handle/10283/2353) 录音训练的音色（[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)）。意大利语、葡萄牙语、印尼语里在线词典没有的单词（`public/sounds/it`、`public/sounds/pt`、`public/sounds/id`）用 [Supertonic 3](https://huggingface.co/Supertone/supertonic-3) 合成，模型按 [OpenRAIL-M](https://huggingface.co/Supertone/supertonic-3/blob/main/LICENSE) 发布。部分俄语单词的读音（`public/sounds/ru`）用 Piper 的 [dmitri](https://huggingface.co/rhasspy/piper-voices/tree/main/ru/ru_RU/dmitri/medium) 和 [denis](https://huggingface.co/rhasspy/piper-voices/tree/main/ru/ru_RU/denis/medium) 音色合成（CC0）。巴西那三本词典的读音（`public/sounds/pt-br`）用 Piper 的 [cadu](https://github.com/OHF-Voice/voice-datasets) 音色合成，录音按 [CC0](https://creativecommons.org/publicdomain/zero/1.0/) 发布。雅思听力填空那本词典的读音（`public/sounds/en`）用 [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M) 合成，模型按 [Apache-2.0](https://www.apache.org/licenses/LICENSE-2.0) 发布。

俄语单词的重音按[维基词典](https://en.wiktionary.org)的俄语词条标注（[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)）。

「每日五词」的题目由 AI 编写、另由 AI 审过，单词的难度级别来自 CEFR-J Wordlist 1.5（东京外国语大学投野由纪夫研究室编制，可免费用于研究和商业用途，需注明出处），说明见 [src/resources/clueGuess](./src/resources/clueGuess/README.md)。

文章库收录公版作品及按 MIT / CC BY / CC0 等许可发布的开源文章，详细来源、许可协议与改动说明见 [docs/articles.md](./docs/articles.md) 及 [public/article-licenses.txt](./public/article-licenses.txt)。

### 开源项目

[React](https://github.com/facebook/react) & [CRA](https://github.com/facebook/create-react-app) / [Vite](https://github.com/vitejs/vite)
完整和详细的文档对初学者非常友好，React 系的文档是我目前自学过程中读过最棒的文档，几乎解决使用中大部分问题。非常感谢 React 对开源世界的贡献，为我们搭建了很好的基础，让初学者也能构建非常棒的软件。（项目后期已从 CRA 迁移至 Vite，进一步提升了开发与构建体验。）

[Tailwindcss](https://tailwindcss.com/docs)
如果没有 tailwind，这个项目还有再拖一阵子，tailwind 的设计思路解决了 css 入门选手对写复杂 css 的恐惧，让新手以一个非常舒适的方式去设计 UI。

### 数据来源

字典数据来自于 [kajweb](https://github.com/kajweb/dict)，项目爬取了常见的字典，也是这个项目让我看到了实现本项目的希望。

语音数据来源于[有道词典](https://www.youdao.com/)开放 API，感谢有道的贡献让我们这种小项目也可以用上非常专业的发音资源，感谢有道团队以及考神团队为中国教育与中外交流做出的重要贡献。

JS API 来自于 [react-code-game](https://github.com/webzhd/react-code-game)，感谢项目对 JS API 的爬取与预处理。

机械键盘打字音效来源于 [kbsim](https://github.com/tplai/kbsim)。

### 项目 Icon

感谢 [libregd](https://github.com/libregd) 提供图标设计，给项目贡献了多个好看的图标设计方案，同时也在项目的进行中提供了设计、建议、未来规划等诸多支持。

### 感谢支持

感谢[云谦](https://github.com/sorrycc)、[大圣](https://github.com/shengxinjing) 在项目只有十几个 star 时关注了项目，给项目推进下去的动力。

也感谢在项目初期跟我讨论 idea、提供建议并时不时 Push 一下我的朋友们，没有你们这个 idea 可能还得再拖一年（🐶

感谢 [Pear Mini](https://github.com/pearmini)，最开始跟我讨论 idea 给我项目支持，也是他的项目让我相信即使是一个学生的 idea 实现出来也可以很酷。他的 [Gossip](https://github.com/gossip-ink/gossip) 项目完全是 Next Generation Slides 级别的创意！

感谢 [AZ](https://github.com/sailist)，鼓励我把 idea 实现出来（虽然我还是拖了很久），他无与伦比的行动力影响了我。他是一个非常酷的 lib maker，写了很多非常棒的 python 库，例如中文语音识别的框架 [ASRFrame](https://github.com/sailist/ASRFrame)。

感谢 [Luyu Cheng](https://github.com/chengluyu)，我认识的最酷的前端大佬，给项目与我的前端自学提供了无尽的帮助。在项目初期帮助我进行技术选型，在开发阶段帮我解决技术问题，为我不知道如何实现的 feature 提供技术思路，也为项目贡献了很多非常受欢迎的 feature。

## 🌟 Star History

<a href="https://star-history.com/#RealKai42/qwerty-learner&Date">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://api.star-history.com/svg?repos=realkai42/qwerty-learner&type=Date&theme=dark" />
    <source media="(prefers-color-scheme: light)" srcset="https://api.star-history.com/svg?repos=realkai42/qwerty-learner&type=Date" />
    <img alt="Star History Chart" src="https://api.star-history.com/svg?repos=realkai42/qwerty-learner&type=Date" />
  </picture>
</a>

## 📄 License

本项目基于 [GNU General Public License v3.0](./LICENSE) 开源。
