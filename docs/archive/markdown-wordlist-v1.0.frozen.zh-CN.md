> 🧊 **已冻结（Frozen）· v1.0**
>
> 本文档描述 v1 阶段（单词列表中心 + Markdown 单元练习）的实现，**自 2026-11-26 起停止更新**。
> 项目已进入高速变更阶段，新能力请以新阶段文档为准；本文仅作历史参考，接口与文件结构可能已经变化。
>
> 归档路径：`docs/archive/markdown-wordlist-v1.0.frozen.zh-CN.md`

# 单词列表 & Markdown 单元练习 · 说明文档

> 适用代码：本仓库当前分支
> 数据结构版本：IndexedDB（Dexie）**v5**
> 本文覆盖两个新增功能：**单词列表中心**（弹窗）与 **Markdown 单元练习**（独立页面）
> 文档分两部分：**用户侧**（怎么用）与**开发侧**（怎么改 / 怎么调 API）

---

## 目录

- [第一部分：用户侧说明](#第一部分用户侧说明)
  - [1. 单词列表中心](#1-单词列表中心)
  - [2. Markdown 单元练习](#2-markdown-单元练习)
  - [3. 数据与隐私](#3-数据与隐私)
  - [4. 常见问题](#4-常见问题)
- [第二部分：开发侧说明](#第二部分开发侧说明)
  - [5. 架构与数据流](#5-架构与数据流)
  - [6. 文件清单](#6-文件清单)
  - [7. 数据模型](#7-数据模型)
  - [8. 全局状态](#8-全局状态)
  - [9. 函数与组件调用规范](#9-函数与组件调用规范)
  - [10. 一次 Markdown 练习的完整时序](#10-一次-markdown-练习的完整时序)
  - [11. 扩展指南](#11-扩展指南)
  - [12. 测试与验证](#12-测试与验证)
  - [13. 已知限制与后续建议](#13-已知限制与后续建议)
  - [14. 本次一并修复的问题](#14-本次一并修复的问题)

---

# 第一部分：用户侧说明

## 1. 单词列表中心

### 1.1 入口

练习页顶栏（「错题本」「数据统计」所在的工具区）新增一个**宫格图标**按钮，打开「**学习工具**」弹窗（功能中心）。
弹窗里的四张卡片就是本次新增功能的全部入口：

| 卡片                  | 点击后                 | 进入哪里                        |
| --------------------- | ---------------------- | ------------------------------- |
| **词库单词**          | 关闭卡片弹窗、打开列表 | 「单词列表」弹窗 · 词库单词 Tab |
| **生词本**            | 关闭卡片弹窗、打开列表 | 「单词列表」弹窗 · 生词本 Tab   |
| **我的词单**          | 关闭卡片弹窗、打开列表 | 「单词列表」弹窗 · 我的词单 Tab |
| **Markdown 单元练习** | 关闭卡片弹窗并跳转     | `/markdown` 页面                |

> 打开功能中心会**暂停当前练习**，关闭后按任意键继续，不会丢进度。
> 原先临时的书签按钮已经移除。

### 1.2 三个列表

| Tab          | 内容                                 | 你可以做什么                                                                                                                                      |
| ------------ | ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| **词库单词** | 当前词库的全部单词（每 20 词为一章） | 搜索单词/释义、按章节筛选、按状态筛选（全部 / 未练习 / 已练习 / 曾出错）、翻页；查看「练 N 次 · 错 M 次」；点喇叭发音；点 `+` 加入词单            |
| **生词本**   | 当前词库所有出错的单词               | 按「错误最多 / 最近出错」排序、搜索；查看错误次数、常错字母、最近出错时间；单个加入词单；**「全部加入词单」**会自动创建/复用 `错词 · 词库名` 词单 |
| **我的词单** | 你自建的词单                         | 新建、重命名、删除词单；查看/移出单词；**「练习这个词单」**直接开始练习                                                                           |

### 1.3 加入词单

在「词库单词」或「生词本」里点某一行的 `+`，会浮出词单选择框：

- 已加入的词单显示 `✓`，再点一次即移出；
- 也可以在底部输入框**新建词单并直接加入**。

### 1.4 练习词单

在「我的词单」里点「练习这个词单」会：

1. 关闭弹窗并进入练习页；
2. 以**复习模式**依次练习词单里的单词（进度保存在本地，刷新可继续）；
3. 完成后结果页按「复习」口径展示（标题为 `词库名 错题复习`，按钮为「练习其他章节」）——因为词单练习复用了错题复习的通道。

> 词单可能跨多个词库，练习时会按其中**占比最高**的词库来决定语言与发音设置。

---

## 2. Markdown 单元练习

### 2.1 访问方式

从练习页顶栏的「功能中心 → Markdown 单元练习」卡片进入；也可以直接访问地址：

```
http://<你的地址>/markdown
```

本地开发时是 `http://localhost:5173/markdown`。从词库画廊等其它页面直接输 URL 也仍然可用。

### 2.2 Markdown 写法约定

把一整段 Markdown 粘贴进来，程序会按下面的规则解析：

| 规则         | 说明                                                                         |
| ------------ | ---------------------------------------------------------------------------- |
| **单元边界** | 独占一行的分割线：`---`、`***`、`___`（3 个及以上，前后可有空格）            |
| **练习词**   | 用 `**双星号**` 包住的内容；**内容会原样作为打字目标**（含空格、标点、撇号） |
| **加粗斜体** | `***词***` 整体也视作练习词                                                  |
| **不生效**   | 代码块（`` ）内、行内代码（` `  ``）里的 `\*\*` 不会变成练习词               |
| **忽略**     | 空加粗 `****`、跨行的加粗、**完全没有加粗的单元**（导入时会提示跳过数量）    |
| **不参与**   | `__下划线加粗__` 只按普通加粗渲染，不变成练习词                              |

> ⚠️ 因为 `---` 被当作分割线，**setext 标题**（文字下一行写 `---`）会被切断，标题请用 `#` 语法。

一个可用的示例：

```md
## Unit 1

She **abandoned** the plan without a word.

- They **contributed** a lot.
- We should **acknowledge** the difficulty.

---

## Unit 2

The **consequence** was severe.
```

### 2.3 导入流程

1. 打开 `/markdown`；
2. 粘贴 Markdown，或点「选择 .md 文件」；
3. 页面上方实时显示「N 个可练习单元 · M 个练习词」（以及被跳过的无加粗单元数）；
4. 下方按 Markdown 渲染出**前 2 个单元预览**，黄色底纹就是练习词；
5. 填词单名称（可留空，默认「Markdown 练习」），点「导入并保存」；
6. 在「已导入的词单」里点「开始练习」。

### 2.4 练习时的表现

- 整个单元按 Markdown 渲染（标题、列表、引用、代码块、表格、链接都会正常显示）；
- 只有**当前这个加粗词**变成打字区域（带浅色底），其余加粗词保持加粗文本；
- **逐个打**：按出现顺序打完全部加粗词才进入下一个单元；
- **打错只重打当前这个词**（从它的第一个字母开始），不会退回本单元第 1 个加粗词；已完成的加粗词保持绿色；
- 已完成的词变绿，被「跳过」的词会**加删除线**；
- 顶栏仍显示计时 / WPM / 正确率，「跳过」按钮在累计错 4 次后出现（跳过当前加粗词）；
- 单词循环次数设置（1/3/5/8）对每个加粗词分别生效；
- 全部打完后进入结果页：正确率、耗时、WPM、错词 chips，按钮为「再练一次 / 返回 Markdown 页」。

### 2.5 结果页与记录

- 结果页标题显示**词单名**；
- 不显示「默写本章节 / 下一章节」；
- 练习记录按「复习」口径入库：`chapter = -1`、`dict = 当前词库`。

---

## 3. 数据与隐私

所有数据都保存在**浏览器本地**，不上传服务器：

| 数据                 | 位置                                                     | 说明                                                     |
| -------------------- | -------------------------------------------------------- | -------------------------------------------------------- |
| 自建词单 / 词单内容  | IndexedDB `RecordDB` → `wordLists` / `wordListItems`     | 收藏的单词会存一份快照（释义、音标），词库更新后仍可练习 |
| Markdown 词单 / 单元 | IndexedDB `RecordDB` → `markdownLists` / `markdownUnits` | 保存原始 Markdown 源码 + 解析出的练习词                  |
| 当前 Markdown 练习   | localStorage `markdownPracticeInfo`                      | 只存 `{ listId, name }`，刷新后可继续                    |
| 练习记录             | IndexedDB `wordRecords` / `chapterRecords`               | 与其他练习共用                                           |

- 「设置 → 数据设置 → 导出」会把**新增的两张表一起导出**，导入同理；
- 导入**旧版本备份**时，因为导入策略是「先清空再写入」，词单数据会被清空（与现有导入语义一致）；
- 想彻底清空：浏览器开发者工具 → Application → 清除该站点的 IndexedDB 与 Local Storage。

---

## 4. 常见问题

**Q：为什么刷新后还在 Markdown 练习里？**
A：练习模式记在 localStorage（`markdownPracticeInfo`），刷新会恢复到该词单。想退出就点结果页/练习页的返回，或选择一个普通章节（选章后自动退出 Markdown 模式）。

**Q：为什么生词本里看不到 Markdown 里打错的词？**
A：生词本按「当前词库的词表」过滤，Markdown 的加粗词通常不在词库里，所以不会出现在生词本/错题统计中；但**单词记录本身已经入库**（可在数据导出里看到）。

**Q：为什么 `**词**` 跨行就失效了？**
A：练习词必须是单行的，跨行会让「要打的内容」变得不可预期，因此直接忽略。

**Q：为什么我写的 `---` 把标题切掉了？**
A：`---` 在这里被定义为单元分割线（和 Markdown 的 setext 标题冲突）。标题请用 `#` / `##`。

**Q：能编辑已经导入的 Markdown 吗？**
A：当前版本只支持查看/删除词单、重新导入覆盖；没有在线编辑器。

**Q：`/markdown` 的入口在哪？**
A：练习页顶栏的宫格按钮 →「学习工具」弹窗 →「Markdown 单元练习」卡片；也可以直接访问 URL。

---

# 第二部分：开发侧说明

## 5. 架构与数据流

### 5.1 两个功能的边界

```
┌─────────────────────────────── 功能中心 ─────────────────────────────────┐
│  Switcher(顶栏) → <FeatureCenter />：学习工具弹窗                         │
│    ├ 词库单词 / 生词本 / 我的词单 → <WordListCenter /> 弹窗（三个 Tab）     │
│        ├ DictWordsPanel   ← useSWR(词库) + useDictWordStats(练习记录)      │
│        ├ ErrorWordsPanel  ← useErrorWordData(错词聚合)                     │
│        └ MyWordListsPanel ← useWordLists / useWordListItems（IndexedDB）   │
│  加词：ChooseWordListDialog → db/word-list 的 CRUD                        │
│  开练：useStartWordListPractice → 复习模式（chapter = -1）→ navigate('/')  │
└──────────────────────────────────────────────────────────────────────────┘

┌────────────────────────── Markdown 单元练习 ─────────────────────────────┐
│  /markdown → MarkdownPage                                                │
│    ├ parseMarkdownUnits(text)            ← 纯函数解析                     │
│    ├ MarkdownRenderer（预览）                                              │
│    └ createMarkdownList → IndexedDB(markdownLists/markdownUnits)           │
│  开练：setMarkdownPractice({listId,name}) + currentChapter = -1 → '/'      │
│                                                                          │
│  练习页：                                                                 │
│    useWordList() ──isMarkdownPractice──► 拍平后的加粗词（带 markdown 元数据）│
│    Typing(SETUP_CHAPTER) → WordPanel → MarkdownUnit                       │
│        └ MarkdownRenderer(source, renderKey, renderToken)                 │
│              └ 当前词：<WordComponent variant="inline" />                  │
│  记录：useSaveWordRecord / useSaveChapterRecord（chapter = -1）            │
└──────────────────────────────────────────────────────────────────────────┘
```

### 5.2 核心设计取舍

1. **不另造状态机**：Markdown 练习把每个加粗词拍平成 `chapterData.words`，复用计时、进度、WPM、Skip、循环、结果页、记录等现有逻辑。
2. **词单与 Markdown 词单分表**：`wordLists` 存「词 → 快照」，`markdownLists/markdownUnits` 存「单元 → 源码」；两种列表的编辑/展示模型差异大，分开更好维护。
3. **渲染与打字解耦**：`MarkdownRenderer` 只负责把 Markdown 渲染成 React 树，并把每个加粗词交给 `renderToken(index)`；`MarkdownUnit` 决定第几个词是「可打字的」。
4. **组件身份稳定**：`components.mark` 必须按 `renderKey` 记忆化，否则每次按键都会重建内联打字组件、清空输入（见 [第 14 节](#14-本次一并修复的问题)）。

---

## 6. 文件清单

### 6.1 新增

| 文件                                                                      | 职责                                                                   |
| ------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| `src/utils/markdown/parser.ts`                                            | 纯函数：按分割线切单元、提取 `**加粗**` 练习词、生成带占位符的渲染源码 |
| `src/utils/db/word-list.ts`                                               | 自建词单表结构、CRUD、`useLiveQuery` 响应式 hooks                      |
| `src/utils/db/markdown-list.ts`                                           | Markdown 词单表结构、导入/删除、响应式 hooks                           |
| `src/components/MarkdownRenderer/index.tsx`                               | 渲染单个 Markdown 单元，把练习词映射成自定义组件                       |
| `src/components/WordListCenter/index.tsx`                                 | 单词列表弹窗：三个 Tab（入口由「功能中心」提供）                       |
| `src/components/FeatureCenter/index.tsx`                                  | 功能中心：顶栏入口 + 类页面弹窗，四张功能卡片                          |
| `src/components/WordListCenter/components/DictWordsPanel.tsx`             | 「词库单词」面板                                                       |
| `src/components/WordListCenter/components/ErrorWordsPanel.tsx`            | 「生词本」面板                                                         |
| `src/components/WordListCenter/components/MyWordListsPanel.tsx`           | 「我的词单」面板                                                       |
| `src/components/WordListCenter/components/ChooseWordListDialog.tsx`       | 「加入词单」浮层                                                       |
| `src/components/WordListCenter/components/WordListRow.tsx`                | 列表行（单词 + 音标 + 释义 + 操作）                                    |
| `src/components/WordListCenter/hooks/useDictWordStats.ts`                 | 聚合「练过几次 / 错几次」                                              |
| `src/components/WordListCenter/hooks/useQuickPronunciation.ts`            | 列表里的轻量发音                                                       |
| `src/components/WordListCenter/hooks/useStartWordListPractice.ts`         | 用词单进入练习                                                         |
| `src/components/WordListCenter/trans.ts`                                  | `trans` 字段兜底（部分词库不是数组）                                   |
| `src/pages/Typing/components/WordPanel/components/MarkdownUnit/index.tsx` | 练习时的「单元渲染 + 当前词内联打字」                                  |
| `src/pages/Markdown/index.tsx`                                            | `/markdown` 页面：导入、预览、词单列表、开始练习                       |
| `tests/e2e/markdown-practice.spec.ts`                                     | 端到端用例（默认跳过，见 [第 12 节](#12-测试与验证)）                  |

### 6.2 修改

| 文件                                                                      | 改动                                                                                      |
| ------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| `src/utils/db/index.ts`                                                   | Dexie 升到 **v5**，新增两张表                                                             |
| `src/typings/index.ts`                                                    | 新增 `MarkdownWordMeta`、`MarkdownPracticeInfo`；`WordWithIndex` 增加可选 `markdown` 字段 |
| `src/store/index.ts`                                                      | 新增 `markdownPracticeAtom`、`isMarkdownPracticeAtom`、`isWordListCenterOpenAtom`         |
| `src/pages/Typing/hooks/useWordList.ts`                                   | 增加 Markdown 练习分支（拍平加粗词 + 元数据）                                             |
| `src/pages/Typing/components/WordPanel/index.tsx`                         | 有 `markdown` 元数据时改渲染 `MarkdownUnit`；隐藏音标/释义；屏蔽发音预取                  |
| `src/pages/Typing/components/WordPanel/components/Word/index.tsx`         | 新增 `variant="inline"` 形态                                                              |
| `src/pages/Typing/components/WordPanel/components/Word/Letter.tsx`        | 新增 `inheritFontSize`                                                                    |
| `src/pages/Typing/components/WordPanel/components/InputHandler/index.tsx` | 新增 `force` 指定输入方式                                                                 |
| `src/pages/Typing/components/ResultScreen/index.tsx`                      | Markdown 分支：标题、按钮、退出逻辑                                                       |
| `src/pages/Typing/index.tsx`                                              | 弹窗打开/输入框内按键不触发「按键开始」；Markdown 练习不回报 mixpanel                     |
| `src/pages/Typing/components/Switcher/index.tsx`                          | 顶栏入口改为「功能中心」                                                                  |
| `src/pages/Typing/components/WordList/index.tsx`                          | 底部单词抽屉标题支持 Markdown 词单名                                                      |
| `src/index.tsx`                                                           | 新增 `/markdown` 路由                                                                     |
| `src/index.css`                                                           | 新增 `.markdown-body` 排版样式                                                            |
| `vite.config.ts`                                                          | 修复无 `.git` 时启动挂起（见 [第 14 节](#14-本次一并修复的问题)）                         |
| `package.json` / `yarn.lock`                                              | 新增 `react-markdown@^9`、`remark-gfm@^4`                                                 |

---

## 7. 数据模型

### 7.1 Dexie 版本演进

```ts
// src/utils/db/index.ts
this.version(1) // wordRecords / chapterRecords
this.version(2) // wordRecords 增加 wrongCount 索引
this.version(3) // + reviewRecords
this.version(4) // + wordLists / wordListItems        ← 自建词单
this.version(5) // + markdownLists / markdownUnits    ← Markdown 单元练习
```

> 每次升级都重写了全部表结构（含旧表），旧表 schema 与上一版完全一致，Dexie 只会新建表，不会动已有数据。

### 7.2 新增表结构

```ts
wordLists: '++id,name,createTime'
wordListItems: '++id,listId,word,dict,createTime,[listId+word]'
markdownLists: '++id,name,createTime'
markdownUnits: '++id,listId,index,[listId+index]'
```

### 7.3 类型定义

```ts
// src/utils/db/word-list.ts
interface IWordList {
  id?: number
  name: string
  createTime: number // 秒级时间戳
  updateTime: number
}

interface IWordListItem {
  id?: number
  listId: number
  word: string // 单词名，去重 + 索引字段
  data: Word // 单词快照（name/trans/usphone/ukphone/notation）
  dict: string // 来源词库 id，练习时决定语言/发音
  createTime: number
}

// src/utils/db/markdown-list.ts
interface IMarkdownList {
  id?: number
  name: string
  createTime: number
  updateTime: number
  unitCount: number // 有练习词的单元数
  wordCount: number // 练习词总数
}

interface IMarkdownUnit {
  id?: number
  listId: number
  index: number // 单元在词单内的顺序，从 0 开始
  source: string // 单元原始 Markdown 源码
  words: string[] // 该单元的练习词（加粗内容）
}
```

```ts
// src/typings/index.ts
type MarkdownWordMeta = {
  unitIndex: number // 单元序号（= IMarkdownUnit.index）
  boldIndex: number // 当前词在单元内的序号
  boldCount: number // 单元内练习词总数
  unitSource: string // 单元源码（渲染用）
  unitWords: string[] // 单元内全部练习词（渲染已完成/待练词）
}

type WordWithIndex = Word & {
  index: number
  markdown?: MarkdownWordMeta // 普通词库练习时为 undefined
}

type MarkdownPracticeInfo = { listId: number; name: string }
```

---

## 8. 全局状态

```ts
// src/store/index.ts

/** Markdown 练习上下文；null 表示未处于 Markdown 练习。持久化到 localStorage 的 markdownPracticeInfo */
export const markdownPracticeAtom = atomWithStorage<MarkdownPracticeInfo | null>('markdownPracticeInfo', null)

/** 是否真正处于 Markdown 练习：有词单 && 非错题复习 && 章节号为 -1（复习态） */
export const isMarkdownPracticeAtom = atom(
  (get) => get(markdownPracticeAtom) !== null && !get(isReviewModeAtom) && get(currentChapterAtom) < 0,
)

/** 单词列表弹窗是否打开；用于屏蔽练习页的全局快捷键与「按键开始」 */
export const isWordListCenterOpenAtom = atom(false)

/** 单词列表弹窗打开时要定位的 Tab：0 词库单词 / 1 生词本 / 2 我的词单 */
export const wordListCenterTabAtom = atom(0)
```

**为什么要 `currentChapter < 0`？**
Markdown 练习和错题复习都借用 `chapter = -1`。用户如果点了具体章节（`chapter >= 0`），`useWordList` 会自动回到普通章节，`isMarkdownPracticeAtom` 也随之变 false，避免「残留的练习上下文」污染结果页与统计。

---

## 9. 函数与组件调用规范

> 每个条目统一按 **签名 → 参数 → 返回 → 副作用 → 期望上下文** 描述。
> 「期望上下文」= 调用它时必须满足的前置条件、所在组件层级、依赖的全局状态/时序。

### 9.1 Markdown 解析（`src/utils/markdown/parser.ts`）

纯函数、无依赖、无副作用，可在任何地方调用（含 Node/测试环境）。

#### `splitMarkdownUnits(input)`

- **签名**：`splitMarkdownUnits(input: string): string[]`
- **参数**：`input` 整段 Markdown 文本（支持 `\r\n`）
- **返回**：按分割线切开并 `trim` 后的非空单元数组
- **副作用**：无
- **期望上下文**：任何字符串处理场景。代码块（``` / ~~~）内的分割线会被忽略；**setext 标题会被误判为分割线**。

#### `extractPracticeWords(source)`

- **签名**：`extractPracticeWords(source: string): { words: string[]; renderSource: string }`
- **参数**：`source` 单个单元的 Markdown
- **返回**：
  - `words`：按出现顺序提取的练习词（`**x**` / `***x***` 的内容，原样）
  - `renderSource`：把每个练习词替换成占位符后的源码，交给 `react-markdown` 渲染
- **副作用**：无
- **期望上下文**：
  - 必须与渲染使用同一份 `source`（`MarkdownRenderer` 内部会再调一次），保证 `words` 下标与 `renderSource` 占位符下标一一对应；
  - 代码块、行内代码里的 `**` 不会被提取；跨行加粗、空加粗会被忽略；
  - 占位符使用私有区字符 `\uE000` / `\uE001`，**不要在自己的渲染链路里对文本做 trim/转义**，否则会破坏占位符。

#### `parseMarkdownUnits(input)`

- **签名**：`parseMarkdownUnits(input: string): ParsedMarkdownUnit[]`
- **返回**：`{ source, renderSource, words }[]`（**包含**没有练习词的单元）
- **期望上下文**：导入页做实时预览 / 统计时调用（每次输入都会调用，函数是纯的，可直接放在 `useMemo` 里）。是否丢弃空单元由调用方决定（导入时用 `unit.words.length > 0` 过滤）。

#### `flattenPracticeWords(units)`

- **签名**：`flattenPracticeWords(units: ParsedMarkdownUnit[]): MarkdownPracticeWord[]`
- **返回**：`{ text, unitIndex, boldIndex }[]`，按单元顺序拍平
- **期望上下文**：需要「全局第几个词 + 属于哪个单元」时使用；当前练习链路没直接用它（`useWordList` 自己拍平并附加元数据）。

#### `placeholderOf(index)` / `createPlaceholderRegExp()`

- **签名**：`placeholderOf(index: number): string`、`createPlaceholderRegExp(): RegExp`
- **返回**：占位符字符串 / **每次新建**的带 `g` 标志正则
- **期望上下文**：只在「生成占位符」与「解析占位符」两处成对使用。正则每次新建，避免 `lastIndex` 状态串用；不要把它提升成模块级单例正则。

#### 常量

- `PLACEHOLDER_START = '\uE000'`、`PLACEHOLDER_END = '\uE001'`：占位符包裹符，渲染侧用它判断文本节点是否包含练习词。

---

### 9.2 自建词单数据层（`src/utils/db/word-list.ts`）

> 所有写操作都依赖 `src/utils/db/index.ts` 里的 Dexie 单例 `db`（v4 起的表）。**不能在 SSR 环境调用**（依赖 IndexedDB）。

#### `createWordList(name)`

- **签名**：`createWordList(name: string): Promise<number>`
- **参数**：`name` 词单名；空串会回落为「我的词单」，超过 40 字会被截断
- **返回**：新词单 `id`
- **副作用**：写入 `wordLists`
- **期望上下文**：任意事件回调/异步函数；**不检查重名**（需要复用请用 `getOrCreateWordListByName`）。

#### `getOrCreateWordListByName(name)`

- **签名**：`getOrCreateWordListByName(name: string): Promise<number>`
- **返回**：已存在词单的 id，否则新建
- **副作用**：可能写入 `wordLists`
- **期望上下文**：「批量建单」这类需要幂等的场景（如生词本的一键建单）。

#### `renameWordList(listId, name)`

- **签名**：`renameWordList(listId: number, name: string): Promise<void>`
- **副作用**：更新 `wordLists.name` / `updateTime`
- **期望上下文**：空名字直接返回（不会清空名称）；调用方需要自己处理「重命名为重复名称」的情况。

#### `deleteWordList(listId)`

- **签名**：`deleteWordList(listId: number): Promise<void>`
- **副作用**：事务内先删 `wordListItems`（`listId` 索引）再删 `wordLists`
- **期望上下文**：UI 层应先 `window.confirm`；删除不可恢复。

#### `addWordToWordList(listId, word, dict)`

- **签名**：`addWordToWordList(listId: number, word: Word, dict: string): Promise<boolean>`
- **参数**：`word` 会通过 `snapshotWord` 存快照；`dict` 是来源词库 id
- **返回**：`true` 新增 / `false` 已存在（幂等）
- **副作用**：写 `wordListItems`，并刷新词单 `updateTime`
- **期望上下文**：
  - `listId` 必须真实存在；
  - **同一个词单内按 `word.name` 去重**（复合索引 `[listId+word]`）；
  - 只能在浏览器环境调用。

#### `addWordsToWordList(listId, entries)`

- **签名**：`addWordsToWordList(listId: number, entries: Array<{ word: Word; dict: string }>): Promise<number>`
- **返回**：真正新增的条数（已存在的自动跳过）
- **副作用**：单事务批量写入
- **期望上下文**：生词本「全部加入词单」等批量场景；`entries` 可以包含重复项，内部会跳过。

#### `removeWordFromWordList(listId, wordName)`

- **签名**：`removeWordFromWordList(listId: number, wordName: string): Promise<void>`
- **副作用**：删除复合索引命中的行，并刷新 `updateTime`
- **期望上下文**：列表「移出」按钮、加入浮层的取消勾选。

#### `useWordLists()`

- **签名**：`useWordLists(): IWordList[]`
- **返回**：按 `createTime` 升序的词单数组（首次渲染可能返回空数组）
- **副作用**：无（订阅 Dexie liveQuery，数据变化自动重渲染）
- **期望上下文**：**React 函数组件 / 自定义 Hook 内**调用；依赖 `wordLists` 表存在；不要在事件回调里调用。

#### `useWordListItems(listId)`

- **签名**：`useWordListItems(listId: number | undefined): IWordListItem[]`
- **参数**：`listId` 传 `undefined` 表示「未选中」，返回空数组
- **返回**：该词单的条目数组
- **期望上下文**：组件内；选中态变化会自动重新查询。

#### `useWordListCounts()`

- **签名**：`useWordListCounts(): Record<number, number>`
- **返回**：`{ [listId]: 条目数 }`
- **期望上下文**：左侧词单列表展示数量；会读取整张 `wordListItems`，词单非常多时注意性能。

#### `useWordListIdsContaining(wordName)`

- **签名**：`useWordListIdsContaining(wordName: string | undefined): number[]`
- **返回**：包含该词的词单 id 列表（用于勾选态）
- **期望上下文**：组件内；`wordName` 变化会重新查询，`undefined` 返回空数组。

---

### 9.3 Markdown 词单数据层（`src/utils/db/markdown-list.ts`）

#### `createMarkdownList(name, units)`

- **签名**：`createMarkdownList(name: string, units: ParsedMarkdownUnit[]): Promise<number>`
- **参数**：`units` 直接传 `parseMarkdownUnits` 的结果；内部会过滤掉没有练习词的单元
- **返回**：新词单 id
- **副作用**：事务内写 `markdownLists` + 批量写 `markdownUnits`
- **异常**：没有任何可练习单元时 **throw**（UI 需要 catch 并提示）
- **期望上下文**：只在导入页的「导入并保存」里调用；调用前先确认 `units.some(u => u.words.length > 0)`。

#### `renameMarkdownList(listId, name)`

- **签名**：`renameMarkdownList(listId: number, name: string): Promise<void>`
- **副作用**：更新名称与 `updateTime`
- **期望上下文**：当前页面暂未使用（保留给后续编辑能力）。

#### `deleteMarkdownList(listId)`

- **签名**：`deleteMarkdownList(listId: number): Promise<void>`
- **副作用**：事务内删除该词单全部单元 + 词单本身
- **期望上下文**：UI 层需要二次确认。

#### `useMarkdownLists()`

- **签名**：`useMarkdownLists(): IMarkdownList[]`
- **返回**：按 `createTime` **倒序**（新的在前）
- **期望上下文**：React 组件内；空库返回 `[]`。

#### `useMarkdownUnits(listId)`

- **签名**：`useMarkdownUnits(listId: number | undefined): IMarkdownUnit[]`
- **返回**：按 `index` 升序的单元数组
- **期望上下文**：组件内；当前练习链路没有用它（`useWordList` 内部按 `listId` 查询），可用于后续的「编辑单元」页面。

---

### 9.4 Markdown 渲染（`src/components/MarkdownRenderer/index.tsx`）

#### `<MarkdownRenderer />`

```ts
type MarkdownRendererProps = {
  source: string // 单元原始 Markdown
  renderToken: (index: number) => ReactNode // 第 index 个练习词渲染成什么
  renderKey?: string | number // 渲染上下文标识（关键）
}
```

- **返回**：`<div className="markdown-body">` 包裹的渲染结果
- **副作用**：无（内部用 `rehype` 插件把占位符换成 `<mark data-index>`，再通过 `components.mark` 交给 `renderToken`）
- **期望上下文**：

  - **必须在 React 组件树内渲染**；`react-markdown@9` + `remark-gfm@4` 已安装；
  - `renderToken` 每个渲染周期都可以是新的（内部用 ref 读取最新值）；
  - **`renderKey` 必须在「当前练习词发生变化」时改变，同一个词内保持稳定**。原因：`components` 以 `renderKey` 为依赖做 `useMemo`，`mark` 组件身份变化会让 React **卸载重建**内部组件；如果每次按键都变，内联打字组件会被重置，输入永远打不完。
  - 预览场景（不可交互）可以不传 `renderKey`。

- **样式**：渲染结果依赖 `src/index.css` 里的 `.markdown-body ...` 规则（Tailwind preflight 会清掉标题/列表的默认样式）。如果样式丢失，检查该段 CSS 是否被移除。

---

### 9.5 练习单元（`src/pages/Typing/components/WordPanel/components/MarkdownUnit/index.tsx`）

#### `<MarkdownUnit />`

```ts
type MarkdownUnitProps = {
  word: WordWithIndex // 当前练习词，必须带 markdown 元数据
  onFinish: () => void // 当前词打完的回调（复用 WordPanel 的推进逻辑）
  wordComponentKey: number // 循环练习时的重建 key
}
```

- **副作用**：无；内部渲染 `MarkdownRenderer` + 内联 `WordComponent`
- **期望上下文**：
  - **必须渲染在 `TypingContext.Provider` 内**（内部用 `useContext` 读取 `chapterData.userInputLogs` 判断「已完成 / 被跳过」）；
  - 同一时刻**只能挂一个** `MarkdownUnit`（否则会有多个 `KeyEventHandler` 同时接收按键）；
  - `word.markdown` 为空时不应渲染它（`WordPanel` 用 `currentWord.markdown` 判断）。

显示规则：

- `index === boldIndex` → 内联打字组件（带 `bg-indigo-100` 底）；
- `index < boldIndex` → 该词曾有正确输入则绿色，否则灰色删除线（被跳过）；
- `index > boldIndex` → 普通加粗文本。

---

### 9.6 单词列表中心（`src/components/WordListCenter/*`）

#### `<WordListCenter />`（默认导出）

- **签名**：无 props
- **副作用**：弹窗打开时 `dispatch(SET_IS_TYPING, false)` 暂停练习；读写 `isWordListCenterOpenAtom` 与 `wordListCenterTabAtom`
- **期望上下文**：
  - 现在**只负责弹窗**，不再渲染入口按钮；必须由页面挂载（当前由 `FeatureCenter` 挂载），否则弹窗不会出现；
  - Tab 是受控的：打开前设置 `wordListCenterTabAtom` 即可定位到指定 Tab；
  - 应放在**可以拿到 `TypingContext`** 的位置（当前在 `Switcher → FeatureCenter` 内）；在 Provider 外也能渲染（`useContext` 返回 null 时会跳过暂停逻辑）；
  - 内部包含 `Dialog`（portal 到 body），不受父级 `overflow` 影响。

#### `<FeatureCenter />`（功能中心）

- **签名**：无 props
- **副作用**：
  - 打开时 `dispatch(SET_IS_TYPING, false)` 暂停练习；
  - 单词列表类卡片：`setWordListTab(n)` + `setIsWordListCenterOpen(true)`（先关自身再开列表）；
  - Markdown 卡片：`navigate('/markdown')`。
- **期望上下文**：
  - 必须渲染在 `BrowserRouter` 内（使用 `useNavigate`）；
  - 内部挂载了 `<WordListCenter />`，是「入口 + 弹窗」的组合体；**把它从 `Switcher` 移除会同时失去单词列表弹窗**；
  - 四张卡片按钮都带 `aria-label`（`词库单词` / `生词本` / `我的词单` / `Markdown 单元练习`），E2E 用例依赖这些名称。

#### `<WordListRow />`

```ts
{ word: Word; meta?: ReactNode; actions?: ReactNode }
```

- **期望上下文**：任意列表容器内；行本身不带点击行为，交互由 `actions` 提供。

#### `<DictWordsPanel />` / `<ErrorWordsPanel />`

```ts
{ onAddWord: (word: Word, dict: string) => void }
```

- **期望上下文**：必须渲染在 `WordListCenter` 的 Tab 内（依赖 `currentDictInfoAtom`）；`onAddWord` 由父组件接到 `ChooseWordListDialog`。
- `DictWordsPanel` 内部用 `useSWR(currentDictInfo.url)`，与练习页共享同一份缓存；`ErrorWordsPanel` 复用 `@/pages/Gallery-N/hooks/useErrorWords`。

#### `<MyWordListsPanel />`

```ts
{ onPractice: (items: IWordListItem[]) => void }
```

- **期望上下文**：Tab 内；点击「练习这个词单」时先由父组件关闭弹窗，再调用 `useStartWordListPractice`。

#### `<ChooseWordListDialog />`

```ts
{ word: Word | null; dict: string; onClose: () => void }
```

- **期望上下文**：
  - `word === null` 时不渲染（内部提前 return）；
  - 必须渲染在 `WordListCenter` 的 `Dialog.Panel` **内部**——HeadlessUI 的「点击面板外关闭」会把浮层当成外部点击，放在 Panel 外会导致父弹窗被关掉；
  - z-index 用 `z-[60]`，高于主弹窗的 `z-50`。

---

### 9.7 自定义 Hooks（`src/components/WordListCenter/hooks/*`）

#### `useDictWordStats(dictId)`

- **签名**：`useDictWordStats(dictId: string): { stats: Map<string, WordPracticeStat>; isLoading: boolean }`
- **返回**：`word → { practiceCount, wrongCount, lastTime }`
- **副作用**：只读查询 `wordRecords`（按 `dict` 索引）
- **期望上下文**：React 组件内；`dictId` 变化会重新查询。数据量大时（上万条记录）首次查询会有几十毫秒。

#### `useQuickPronunciation()`

- **签名**：`useQuickPronunciation(): (word: string) => void`
- **返回**：播放函数；内部按 `pronunciationConfigAtom`（音源/音量/语速）拼有道发音 URL，用临时 `Audio` 播放
- **期望上下文**：React 组件内；用于列表里的逐行发音。**练习页的主发音仍用 `usePronunciation`（Howl）**，不要混用。

#### `useStartWordListPractice()`

- **签名**：`useStartWordListPractice(): (items: IWordListItem[]) => void`
- **副作用**：
  1. 按词单里各词库占比选出主词库，`setCurrentDictId`；
  2. `setCurrentChapter(-1)`（复习态）；
  3. `setReviewModeInfo({ isReviewMode: true, reviewRecord: new ReviewRecord(dictId, words) })`；
  4. `navigate('/')`。
- **期望上下文**：
  - **必须在 `BrowserRouter` 内**（依赖 `useNavigate`）；
  - 调用前建议把 `reviewModeInfo` 复位（Markdown 页面里是 `setReviewModeInfo({ isReviewMode: false, ... })`），避免和上一次复习状态混用；
  - 词单为空时直接返回，不做任何跳转。

---

### 9.8 对既有模块的改造（对外表现 / 调用约束）

#### `useWordList()`（`src/pages/Typing/hooks/useWordList.ts`）

- **签名不变**：`useWordList(): { words: WordWithIndex[]; isLoading: boolean; error }`
- **新增分支**：当 `isMarkdownPractice` 为真时，从 `markdownUnits` 读取单元 → 用 `extractPracticeWords` 拍平 → 每个词带 `markdown` 元数据（`unitIndex/boldIndex/boldCount/unitSource/unitWords`）。
- **期望上下文**：仍在练习页顶层调用一次；Markdown 模式下 `words` 由 liveQuery 驱动，练习过程中不应修改 `markdownUnits`（否则会触发 `SETUP_CHAPTER` 重置进度）。

#### `WordComponent`（`variant`）

```ts
{ word: Word; onFinish: () => void; variant?: 'default' | 'inline' }
```

- `inline`：不渲染音标/释义/发音图标，字母继承正文字号，返回内联 `<span>`；输入方式按加粗内容自动选择（含 CJK 用 textarea，否则用键盘监听）。
- **期望上下文**：必须位于 `TypingContext` 内；**同一时刻只挂一个**（按键监听是全局的）。

#### `InputHandler`（`force`）

```ts
{ updateInput; onImeText?; force?: 'keyboard' | 'textarea' }
```

- `force` 优先于词库语言的默认选择。练习页普通模式不传；Markdown 内联模式由 `WordComponent` 传入。

#### `Letter`（`inheritFontSize`）

```ts
{ letter; state?; visible?; inheritFontSize?: boolean }
```

- `true` 时字号用 `inherit`，用于 Markdown 内联；默认仍用 `fontSizeConfig.foreignFont`。

#### `Typing` 页（`src/pages/Typing/index.tsx`）

- 弹窗打开（`isWordListCenterOpenAtom`）或按键来自 `input/textarea/contenteditable` 时，**不触发**「按键开始」；
- Markdown 练习结束时**跳过 mixpanel 章节日志**（`chapterLogUploader`），但章节记录照常入库。

#### `ResultScreen`

- `isMarkdownPractice` 为真时：标题显示词单名；隐藏「默写 / 重复 / 下一章节 / 分享 / 导出」；显示「再练一次 / 返回 Markdown 页」；X 按钮等同于返回。
- 退出时执行 `setMarkdownPractice(null)` + `setCurrentChapter(0)` + `navigate('/markdown')`。

---

## 10. 一次 Markdown 练习的完整时序

```
用户在 /markdown 点击「开始练习」
  → setReviewModeInfo({ isReviewMode:false })
  → setCurrentChapter(-1)
  → setMarkdownPractice({ listId, name })      // localStorage
  → navigate('/')

Typing 挂载
  → useWordList()
       isMarkdownPractice = true
       useLiveQuery(markdownUnits where listId)  // 异步
       → buildMarkdownWords() 拍平 + 附加元数据
  → useEffect([words]) → dispatch(SETUP_CHAPTER)
       chapterData.words = 全部加粗词

WordPanel
  → currentWord.markdown 存在 → 渲染 <MarkdownUnit>
       MarkdownRenderer(source=unitSource, renderKey=`unitIndex-boldIndex`)
       当前词 → <WordComponent variant="inline" onFinish={onFinish} />

用户按键
  → KeyEventHandler（force='keyboard'）→ WordComponent 判定
       对：字母变绿 → REPORT_CORRECT_WORD
       错：蜂鸣 + 整词重打（仅当前词）→ REPORT_WRONG_WORD
       词打完 → saveWordRecord + onFinish()

onFinish → NEXT_WORD（或循环/结束）
  → index+1 → 若仍在同一单元：renderKey 变化 → 下一个加粗词变成输入框
  → 若进入下一单元：MarkdownUnit 重新渲染新单元

全部打完 → FINISH_CHAPTER → ResultScreen（Markdown 分支）
  → saveChapterRecord（chapter=-1）→ 结果页
  → 「返回 Markdown 页」：清空 markdownPractice → navigate('/markdown')
```

---

## 11. 扩展指南

### 11.1 想支持 `__下划线加粗__` 也作为练习词

改 `extractPracticeWords`：在 `**` 分支旁增加 `__...__` 分支（注意跳过行内代码），并把占位符索引继续往后排。**同时**要保证 `MarkdownRenderer` 用的是同一份解析结果（它内部会重新解析，所以不需要额外改动）。

### 11.2 想新增一种「列表来源」（例如收藏句子）

1. `src/utils/db/xxx.ts`：新增表（Dexie 再升一版）+ CRUD + `useLiveQuery` hooks；
2. `src/components/WordListCenter/index.tsx`：加一个 Tab；
3. 面板组件只负责展示与把「开始练习」回调抛给父级；
4. 练习入口复用 `useStartWordListPractice` 的思路（设置章节态 + 练习上下文 + `navigate('/')`）。

### 11.3 想新增一种「输入形态」

1. 在 `WordComponent` 增加 `variant` 分支（复用现有判定逻辑，不要复制）；
2. 如需要新的输入源，在 `InputHandler` 的 `force` 里加一种枚举值；
3. 若是列表形态的渲染，用 `MarkdownRenderer` 的「`renderToken(index)`」模式：先决定「第几个 token 可交互」，再交给渲染器。

### 11.4 想调整「功能中心」的卡片

- 卡片定义在 `src/components/FeatureCenter/index.tsx` 的 `features` 数组里（`label` / `description` / `icon` / `onSelect`），加一项数组元素就是加一个入口；
- 打开单词列表并定位 Tab：调用 `openWordList(tabIndex)`；
- 跳到其它页面：在 `onSelect` 里 `navigate(...)` 即可；
- 若希望功能中心在别的页面也能打开，把 `<FeatureCenter />` 从 `Switcher` 挪到更外层（注意它内部挂载着单词列表弹窗）。

---

## 12. 测试与验证

### 12.1 本地启动

```bash
# WSL / Linux
cd qwerty-learner-master
yarn install
yarn dev --host 0.0.0.0 --port 5173
```

### 12.2 静态检查

```bash
./node_modules/.bin/tsc -p tsconfig.json --noEmit   # 类型检查，应 0 错误
yarn build                                          # 生产构建，应成功
./node_modules/.bin/eslint src                      # 代码规范
```

### 12.3 端到端用例

新增了 `tests/e2e/markdown-practice.spec.ts`，默认**跳过**（避免影响指向线上站点的既有用例），需要本地服务时显式开启：

```bash
# 首次需要安装浏览器
yarn playwright install --with-deps chromium

E2E_LOCAL=1 yarn playwright test tests/e2e/markdown-practice.spec.ts --project=chromium
```

覆盖内容：

1. 功能中心：顶栏入口能打开「学习工具」，四张卡片都在；
2. 从功能中心进入单词列表，并且定位到对应 Tab；
3. 从功能中心进入 Markdown 页面；
4. 粘贴 Markdown 后解析为 2 个单元 / 4 个练习词，预览中 `<mark>` 数量正确；
5. 逐词练习：第一个词打完变绿、自动切到下一个词、打错不回滚、跨单元推进、结果页属于 Markdown 分支、返回后数据仍在。

### 12.4 手工验收清单

- [ ] 顶栏宫格按钮能打开「学习工具」，四张卡片可进入对应功能
- [ ] `/markdown` 能打开，粘贴示例后统计为 `2 个可练习单元 · 4 个练习词`
- [ ] 预览里标题/列表正常渲染，练习词黄色高亮
- [ ] 导入后出现在「已导入的词单」，统计正确
- [ ] 开始练习后显示整个单元，只有当前加粗词是输入框
- [ ] 打对一个词变绿并自动切下一个；打错只重打当前词
- [ ] 打完一个单元自动进入下一个单元
- [ ] 结果页标题是词单名，按钮为「再练一次 / 返回 Markdown 页」
- [ ] 返回后刷新页面，词单仍在（IndexedDB）
- [ ] 普通章节练习不受影响（回归）

---

## 13. 已知限制与后续建议

| 限制                                | 说明                                                       | 建议                                                                                             |
| ----------------------------------- | ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| 功能中心入口较重                    | 要先打开弹窗再进，比直达多一步                             | 若使用频率高，可把常用卡片提到顶栏常驻                                                           |
| 加粗必须单行                        | 跨行 `**` 被忽略                                           | 需要支持时改 `extractPracticeWords` 的换行判断                                                   |
| setext 标题冲突                     | `文字` + `---` 会被当分割线                                | 文档提示用 `#`；或解析时判断上一行是否有文字                                                     |
| 长单元需手动滚动                    | 单元容器 `max-h-[54vh]` + 滚动，未自动滚到当前词           | 给当前词加 `ref` + `scrollIntoView({ block:'center' })`                                          |
| 不能编辑已导入单元                  | 只能删除词单/重新导入                                      | 复用 `useMarkdownUnits` 做一个编辑页                                                             |
| 生词本看不到 Markdown 词            | 生词本按当前词库词表过滤                                   | 若需要，给 `useErrorWords` 增加「不在词库中」的兜底                                              |
| 词单练习与错题复习共用 `chapter=-1` | 结果页标题会显示「错题复习」、统计里两者混在一起           | 若要区分，可给 `IChapterRecord` / `reviewModeInfo` 增加 `source` 字段                            |
| `tests/` 未被 eslint override 覆盖  | 既有问题：`tests/e2e/*.spec.ts` 会报 `sourceType` 解析错误 | 把 `.eslintrc.cjs` 的 `test/**` 扩成 `{test,tests}/**`（会同时暴露既有 spec 的 import 排序问题） |

---

## 14. 本次一并修复的问题

### 14.1 `vite.config.ts` 在无 `.git` 目录下启动挂起

```diff
- return getLastCommit((err, commit) => (err ? 'unknown' : resolve(commit.shortHash)))
+ return getLastCommit((err, commit) => resolve(err || !commit ? 'unknown' : commit.shortHash))
```

原写法在 `git-last-commit` 报错时**不 resolve**，Promise 永远挂起；ZIP 下载的源码没有 `.git`，`yarn dev` / `yarn build` 会静默退出（看起来像成功了，其实没启动）。

### 14.2 `MarkdownRenderer` 内联打字组件被反复卸载

`components={{ mark: ... }}` 如果每次渲染都创建新函数，React 会认为组件类型变化 → 卸载重建 → 输入状态清零（表现为「每敲一个字母就回到第一个字母」）。

修复方式：

```tsx
const renderTokenRef = useRef(renderToken)
renderTokenRef.current = renderToken

const components = useMemo<Components>(
  () => ({
    mark: ({ node }) => {
      const index = Number((node?.properties as Record<string, unknown> | undefined)?.dataIndex ?? 0)
      return <Fragment key={`${renderKey}-${index}`}>{renderTokenRef.current(index)}</Fragment>
    },
  }),
  [renderKey],
)
```

**给后续维护者的提醒**：任何「在渲染函数里生成组件」的写法都会踩这个坑；`renderKey` 必须只在「当前练习词」变化时改变。
