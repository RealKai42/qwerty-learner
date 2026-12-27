<div align="center">
  <img src="src/assets/logo.svg" width="84" alt="Qwerty Learner Logo" />
  <h1>Qwerty Learner</h1>
  <p>为键盘工作者设计的单词记忆与英语肌肉记忆锻炼软件</p>
  <p>免费、开源、无需注册，电脑与手机打开即用</p>
  <p>
    <strong>简体中文</strong> ·
    <a href="./docs/README_EN.md">English</a> ·
    <a href="./docs/README_JP.md">日本語</a>
  </p>
  <p>
    <a href="./LICENSE"><img src="https://img.shields.io/github/license/RealKai42/qwerty-learner" alt="License" /></a>
    <a href="./docs/CONTRIBUTING.md"><img src="https://img.shields.io/badge/PRs-welcome-brightgreen.svg" alt="PRs Welcome" /></a>
    <img src="https://img.shields.io/badge/Powered%20by-React%20%2B%20Vite-blue" alt="Powered by React + Vite" />
    <a href="https://github.com/RealKai42/qwerty-learner/stargazers"><img src="https://img.shields.io/github/stars/RealKai42/qwerty-learner" alt="GitHub Stars" /></a>
    <a href="https://github.com/RealKai42/qwerty-learner/network/members"><img src="https://img.shields.io/github/forks/RealKai42/qwerty-learner" alt="GitHub Forks" /></a>
  </p>
  <p>
    <a href="https://trendshift.io/repositories/3239" target="_blank" rel="noreferrer">
      <img src="https://trendshift.io/api/badge/repositories/3239" alt="RealKai42/qwerty-learner | Trendshift" width="250" height="55" />
    </a>
  </p>
</div>

<div align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/Screenshot-dark.png" />
    <img src="docs/Screenshot.png" alt="Qwerty Learner 桌面练习界面" width="100%" />
  </picture>
</div>

## 📸 在线访问

- **首选网站**：<https://qwerty.kaiyi.cool/>（支持桌面端与手机端）
- **GitHub Pages**：<https://realkai42.github.io/qwerty-learner/>
- **VS Code 插件**：[VS Code 插件市场](https://marketplace.visualstudio.com/items?itemName=Kaiyi.qwerty-learner) · [插件仓库](https://github.com/RealKai42/qwerty-learner-vscode)（安装量 5 万+，写代码间隙一键开练）
- **国内镜像仓库**：[GitCode](https://gitcode.com/RealKai42/qwerty-learner/overview) · [Gitee](https://gitee.com/KaiyiWing/qwerty-learner)

## ✨ 设计思想

Qwerty Learner 面向日常用键盘工作或学习的非英语母语者。长期的母语输入造就了牢固的肌肉记忆，而英语输入往往相对生疏，容易在写邮件、写文档或机考时「提笔忘字」。

本软件将**词汇记忆**与**英语键盘肌肉记忆训练**结合起来：看着词义听着发音逐字母敲出单词，同时强化拼写、读音与指法。为避免形成错误的肌肉记忆，默认在输错字母时重置当前单词重新输入（也可在设置中调整为保留输入）。

如今它已进一步延伸为**单词 → 句子 → 文章**的完整练习闭环，并配合间隔重复复习，兼顾学生备考、职场英语、机考训练与程序员常用词汇及 API 练习。

## 🛠 核心功能

### 单词练习与复习闭环

- **发音、音标与例句**：支持美音、英音及多语种发音与语速调节；超过 90% 的英语词条及主流日语词库配有双语例句、词性标注，以及按需展开的常用搭配与助记提示。
- **多种默写模式**：支持全部隐藏、隐藏元音、隐藏辅音、随机隐藏 4 种默写方式，可控制默写时是否自动朗读，章末可一键「只再练没记住的词」。
- **间隔重复每日复习**：自动按 1、2、4、7 天等递增间隔安排到期单词复习，不用手动制定计划。
- **词本与进度管理**：内置**错题本**（记录错次、支持导出 Excel 与直接重练）、**生词本**（随时收藏、导出与单独练）、**熟词本**（标熟后在所有词典中跳过），每本词典独立保存进度。

### 600+ 内置词库 & 导入自定义词库

全新词库页按学习用途分架整理，支持中文别名搜索（如「红宝书」「雅思」「人教版三年级」），成套教材练完当前册自动衔接下一册；同时也支持粘贴文本或拖拽 `.xlsx` / `.xls` / `.csv` / `.tsv` / `.txt` / `.md` 文件，本地快速导入自己的专属词库。

| 分类              | 收录范围（共 600+ 本词典、64 万+ 词条）                                                                                 |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------- |
| **中小学**        | 人教版、外研版、译林版、沪教版、北师大版、冀教版、仁爱版、湘少版、闽教版等新旧课本成套词汇，中考 / 高考核心词与短语     |
| **四六级 · 考研** | CET-4 / CET-6、考研大纲 / 红宝书 / 闪过、专四 / 专八、专升本 / 自考、PETS 及主流大学英语教材                            |
| **雅思 · 托福**   | IELTS（真经、王陆听力语料库等）、TOEFL、GRE、GMAT、SAT / ACT、PTE、KET / PET / FCE、CEFR C1/C2、BEC / TOEIC、多邻国     |
| **日常与专业**    | 常用高频词（COCA / Oxford / NGSL 等）、新概念英语（含青少版）、RAZ / EF 分级阅读、词根词缀、医学 / 航空 / IT 等专业词汇 |
| **编程与 API**    | 程序员常用词、Linux 命令、OI / XCPC、JavaScript / Python / Java / Rust / C# / Go / SQL 常用 API 与关键字、AI 词汇       |
| **其他语言**      | 日语（五十音、N1–N5、高频词，支持平文式与训令式罗马音）、德语、哈萨克语（[哈拼](https://ha-pin.js.org)）、印尼语        |

<div align="center">
  <img src="docs/gallery.png" alt="Qwerty Learner 词库书架页" width="100%" />
</div>

### 句子与文章练习

- **句子练习**：直接取自正在学习的词典例句，10 句为一组，按「看着打 → 挖空再打 → 次日只看中文复习」三步推进，支持整句或逐词朗读。
- **文章练习**：内置 **300+ 篇**公版与开源文章（寓言、名著选段、演讲、诗歌、中国古诗文与现代散文、技术与工程指南等），支持搜索、根据已练过的单词智能推荐，也支持**粘贴自己的英文文章**预览整理后直接开练。

<div align="center">
  <img src="docs/articles.png" alt="Qwerty Learner 文章练习界面" width="100%" />
</div>

### 数据统计与分享

全新数据统计页以每个单词的记忆状态为核心，直观展示「待巩固 / 在记 / 记牢」分布、句子与文章累计记录、每日练习热力图、打字速度趋势以及易错按键与手指分析；支持生成章节成绩与统计分享图，并在年末提供年度回顾。

<div align="center">
  <img src="docs/analysis.png" alt="Qwerty Learner 数据统计页" width="100%" />
</div>

### 手机端、本地备份与顺手细节

- **完整手机版**：自带面向触屏优化的内置键盘，手机打开即可练习单词、句子与文章；平板外接键盘同样适用。
- **隐私优先与防丢备份**：零注册、全本地 IndexedDB 存储；支持**自动备份到本地文件夹**（清空浏览器也能找回），以及跨设备备份文件的**合并导入与一键撤销**。
- **个性化体验**：支持中/英双语界面、深色模式、14 种机械键盘音效、单词循环、乱序练习、标准指法图示、自定义快捷键与可调字号。

<div align="center">
  <img src="docs/mobile.png" alt="Qwerty Learner 手机版界面展示" width="100%" />
</div>

## 🏆 荣誉

- GitHub 打字练习类开源项目 Star 数第一（24,000+ Stars）
- GitHub 全球趋势榜（Trending）第一
- Gitee 最有价值开源项目（[GVP](https://gitee.com/gvp)）
- Gitee 全站推荐项目
- GitCode 开源摘星计划-毕业项目（[G-Star 计划](https://gitcode.com/g-star)）
- V2EX 全站热搜项目
- [少数派首页推荐](https://sspai.com/post/67535)
- 阮一峰《科技爱好者周刊》推荐
- 《HelloGitHub》月刊推荐
- VS Code 插件市场安装量 5 万+

## 🚀 运行与部署

### Vercel 一键部署

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2FRealKai42%2Fqwerty-learner)

部署时请将 `Vercel Build & Development Settings` 中的 `Output Directory` 设置为 `build`，然后点击 Deploy 即可。

### Docker 部署

```sh
git clone https://github.com/RealKai42/qwerty-learner.git
cd qwerty-learner
docker compose up -d
```

启动后访问 `http://localhost:8990/`（容器内 Nginx 监听 `5173` 端口，可在 [docker-compose.yaml](./docker-compose.yaml) 中调整映射端口）。

### 本地开发

本项目基于 React 18、TypeScript、Vite 与 Tailwind CSS 构建，本地运行需要 **Node.js 20+**、**Git** 与 **Yarn**。

```sh
git clone https://github.com/RealKai42/qwerty-learner.git
cd qwerty-learner
yarn install
yarn dev
```

启动后在浏览器访问 `http://localhost:5173/`。

常用检查与测试命令：

```sh
yarn check:dicts   # 校验词典、书架与文章/例句数据完整性
yarn type-check    # TypeScript 类型检查
yarn lint:src      # ESLint 检查
yarn test:unit     # 单元测试
yarn build         # 生产环境构建（输出至 build/）
```

<details>
<summary>使用脚本一键检查环境或安装启动（Windows / macOS）</summary>

**环境检查脚本**：

- Windows：执行 [scripts/pre-check.ps1](./scripts/pre-check.ps1)
- macOS：执行 [scripts/pre-check.sh](./scripts/pre-check.sh)

**一键安装并启动脚本**：

- Windows（需要 Windows 10 1709+ 及 `winget`）：在 `scripts` 目录执行 `.\install.ps1`
- macOS（需要 `homebrew`）：在项目根目录执行 `scripts/install.sh`

</details>

## 🤝 如何贡献

非常欢迎任何形式的反馈与贡献：

- **贡献代码**：请先阅读[开源代码贡献准则](./docs/CONTRIBUTING.md)，欢迎在 Issue 区认领标有 `Help Wanted` 的任务，或直接提交 Draft PR 一起讨论。
- **贡献词库**：请参考[如何导入新的词典](./docs/toBuildDict.md)，添加完成后运行 `yarn check:dicts` 校验。
- **贡献文章与例句**：请分别参考[文章库说明](./docs/articles.md)与[例句库说明](./examples/README.md)。

如果你需要某本词典或有功能建议，也欢迎直接在 [Issues](https://github.com/RealKai42/qwerty-learner/issues) 中提出。

## ☕️ 支持我们

Qwerty Learner 自 2021 年 1 月开源至今，所有功能一直免费、无会员、无广告。项目由开发者利用业余时间维护，服务器与域名费用由个人承担。

如果它帮到了你，欢迎在[网站支持页](https://qwerty.kaiyi.cool/about?support)或扫描下方二维码自愿支持，一起分担服务器与日常维护成本，让下一个来练单词的人也不用花钱（不支持同样可以使用全部功能）。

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

## 🎁 致谢与数据许可

### 灵感来源

- **[Keybr](https://www.keybr.com/)**：以算法著称、功能非常完善的打字网站，通过生成「伪英语」帮助用户锻炼输入较慢的字母。它也是本项目的核心灵感来源——针对非母语者，我希望把单字母打字训练延伸到真实单词记忆中，于是有了 Qwerty Learner。
- **[Typing Academy](https://www.typing.academy)**：优秀的打字练习网站，其克制的 UI 风格与速度/正确率展示极大地影响了本项目的早期设计。
- **[react-code-game](https://github.com/webzhd/react-code-game)**：很酷的 TypeScript 开源项目，项目中加入编程语言 API 词库的想法即源于此。

### 数据与内容许可

- **例句**：有出处的例句来自 [Tatoeba](https://tatoeba.org) 的贡献者，按 [CC BY 2.0 FR](https://creativecommons.org/licenses/by/2.0/fr/) 使用，其余由 AI 生成。每句的来源和改动见 [examples/README.md](./examples/README.md)。
- **CEFR C1、C2 词典**：词汇选自 Octanove Learning Inc. 的 [Octanove Vocabulary Profile C1/C2 1.0](https://github.com/openlanguageprofiles/olp-en-cefrj)，按 [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) 使用：去掉了一部分词，改了几处拼写，释义和音标是另外配的。这两本词典也按同样的协议提供。
- **文章库**：收录公版作品及按 MIT / CC BY / CC0 等许可发布的开源文章，详细来源、许可协议与改动说明见 [docs/articles.md](./docs/articles.md) 及 [public/article-licenses.txt](./public/article-licenses.txt)。
- **词典与发音基础来源**：早期词典数据来自 [kajweb/dict](https://github.com/kajweb/dict)，JS API 数据参考自 [react-code-game](https://github.com/webzhd/react-code-game)，单词语音数据来自[有道词典](https://www.youdao.com/)开放 API，机械键盘音效来自 [kbsim](https://github.com/tplai/kbsim)。同时特别感谢所有社区词库贡献者与[哈拼](https://ha-pin.js.org)技术支持。

### 开源项目

感谢 [React](https://github.com/facebook/react)、[Vite](https://github.com/vitejs/vite)（以及早期起步阶段给予巨大帮助的 [Create React App](https://github.com/facebook/create-react-app)）和 [Tailwind CSS](https://tailwindcss.com/) 等优秀开源项目为 Qwerty Learner 奠定的基础。

### 项目 Icon 与感谢支持

- 感谢 [libregd](https://github.com/libregd) 提供项目图标设计，并在项目推进中提供了诸多设计建议与规划支持。
- 感谢 [云谦](https://github.com/sorrycc)、[大圣](https://github.com/shengxinjing) 在项目只有十几个 Star 时关注并鼓励了项目。
- 感谢在项目初期讨论 idea、提供建议并不时推动项目落地的朋友们：[Pear Mini](https://github.com/pearmini)（[Gossip](https://github.com/gossip-ink/gossip)）、[AZ](https://github.com/sailist)（[ASRFrame](https://github.com/sailist/ASRFrame)）以及 [Luyu Cheng](https://github.com/chengluyu) 在技术选型、功能实现与前端开发上的无私帮助。

## 🌟 Stargazers over time

[![Stargazers over time](https://starchart.cc/RealKai42/qwerty-learner.svg)](https://starchart.cc/RealKai42/qwerty-learner)

## 📄 License

本项目基于 [GNU General Public License v3.0](./LICENSE) 开源。
