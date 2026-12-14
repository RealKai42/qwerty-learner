# 第三阶段 · 阅读模式接口契约（v1.0）

> 状态：**v1.0 · 已确认（2026-12-01）**——实现以本文为准
> 范围：功能中心新增 **阅读模式**（导入文章 → 阅读 → 点词捕获到 Markdown 列表）
> 前置：`docs/v2/phase2-interface-contract.zh-CN.md`（v1.0 冻结）、`docs/archive/markdown-wordlist-v1.0.frozen.zh-CN.md`
> 与长文本练习的关系：**互不影响**。阅读模式只读，不统计、不朗读、不捕获错题。

---

## 1. 术语

| 术语                           | 含义                                                                   |
| ------------------------------ | ---------------------------------------------------------------------- |
| **阅读文档 / ReadingDocument** | 用户导入的文章：标题 + 原文，落库后带 `id`                             |
| **句子 / Sentence**            | 按句末标点切出的片段；上下文捕获的最小单位                             |
| **捕获 / Capture**             | 把「单词 + 所在句子上下文」写进 Markdown 列表的一条单元                |
| **上下文窗口**                 | 以目标词所在句为中心，向前后各扩若干句，总长受上限约束                 |
| **捕获单元 / CapturedUnit**    | `markdownUnits` 的一行：`source` 是带 `**词**` 的上下文，`meta` 是索引 |
| **MD 列表**                    | `markdownLists` 中的列表；捕获默认写入「阅读生词」或用户选择的列表     |

---

## 2. 数据模型（Dexie v7）

### 2.1 新增表

```ts
// 阅读文档：导入即落库，保证捕获单元的索引稳定
readingDocuments: '++id,createTime'

export interface IReadingDocument {
  id?: number
  title: string
  text: string
  createTime: number
  updateTime: number
  lastReadTime?: number
}
```

### 2.2 扩展 `markdownUnits`（不新增索引）

```ts
// 非索引字段，Dexie 无需改索引；旧单元 meta 为 undefined
export interface ICapturedWordMeta {
  documentId: number
  documentTitle: string
  word: string // 原形，按点击时的原文保留（不做词形还原、不改大小写）
  paragraphIndex: number // 段落下标（0 起）
  sentenceIndex: number // 段落内句子下标（0 起）
  occurrence: number // 该词在本句中的第几次出现（0 起）
  sentence: string // 捕获时的整句（便于展示/校验）
}

export interface IMarkdownUnit {
  // ...现有字段
  meta?: ICapturedWordMeta
}
```

### 2.3 迁移

- `RecordDB` 版本 **6 → 7**，只新增 `readingDocuments` 表，其余表原样保留；
- 旧数据（词单、MD 列表、长文本、错题）**不做任何转换**；
- 新增字段都是可选的，读取时按 `undefined` 兜底。

---

## 3. 文本与句子契约

### 3.1 输入

- 任意纯文本（OCR、网页复制、手写笔记均可）；
- **原样保存**，不做 Markdown 解析、不剥离任何字符（v1 阅读视图按纯文本渲染，`white-space: pre-wrap`）；
- 段落：以**空行**分隔；段内保留换行。

### 3.2 句子边界

- 句末标点：`.` `!` `?` `;` 及中文 `。` `！` `？` `；`；
- 换行也视为句子边界；
- 复用 `src/core/practice/sentence.ts` 的 `splitSentences`，保证与长文本练习一致；
- 句子切分时**保留标点**在句尾。

### 3.3 上下文窗口

以目标词所在句为中心向外扩展：

1. 必含当前句；
2. 依次尝试加入「前一句」「后一句」「前两句」「后两句」……；
3. 每次加入后，若**窗口总长（以字符计）≤ 600** 则保留，否则停止；
4. 单句本身就超过 600 时，只保留当前句（不截断句子内容）。

> 目的：复习时能看到自然语境；同时避免一条单元过长、难以阅读。

### 3.4 高亮词与转义

- 只把**被点击的那一次出现**用 `**...**` 包裹（`occurrence` 决定第几次）；
- 上下文里的 `*` 一律替换为 `∗`（U+2217），避免被 MD 解析器误判成额外的练习词；
- 单词按原文保留（含 `'` `’` `-`），不改大小写、不做词形还原。

### 3.5 索引（必须）

每条捕获单元写入 `meta`：

- `documentId` / `documentTitle`：可跳回文章、可在列表里显示来源；
- `paragraphIndex` / `sentenceIndex`：段落、句子定位；
- `occurrence`：句内第几次出现；
- `sentence`：捕获时的整句快照（文章被改/删后仍可复习）。

---

## 4. 捕获契约

### 4.1 目标列表

- 捕获写入 **Markdown 列表**（`markdownLists`），不是词单；
- 默认列表名：`阅读生词`（不存在时自动创建）；
- 用户可在浮层里改选其他 MD 列表或新建；
- 记住上次选择（`localStorage` 持久化），下次默认选中。

### 4.2 去重

同一列表内，满足以下**全部**条件视为已捕获，不重复写入：

```
documentId + paragraphIndex + sentenceIndex + occurrence + word
```

- 重复点同一个词：浮层显示「已在《列表名》」，不写入；
- 同一词在文中不同位置出现：算不同的捕获（各有一条单元）。

### 4.3 写入

```ts
// 伪代码
const listId = targetListId ?? ensureList('阅读生词')
const unit: IMarkdownUnit = {
  listId,
  index: (await maxIndexInList(listId)) + 1,
  source: buildContextSource(sentences, wordRange), // 带 **词**
  meta: { documentId, documentTitle, word, paragraphIndex, sentenceIndex, occurrence, sentence },
}
await db.markdownUnits.add(unit)
```

- `source` 直接作为 Markdown 单元练习的内容；
- 练习时只打高亮的词，上下文作为背景展示（与现有 MD 练习一致）；
- 加入成功后：浮层提示「已加入《列表名》」，正文里该词出现**淡下划线**标记。

### 4.4 已捕获标记

- 阅读视图中，已捕获的词（按 `documentId + 词 + 句子索引`）显示淡下划线；
- 标记只依赖已加载的捕获单元，不额外建表。

---

## 5. UI 契约

### 5.1 Tab

- `/center` 左侧第 5 个 Tab：**阅读模式**（图标 `BookOpen`）；
- 进入后默认显示文章库 + 最近一篇文章（若有）；
- 不加入「总览」四张卡片（避免与练习入口混淆）。

### 5.2 导入

- 按钮「导入文章」→ 弹窗：
  - **标题**（必填，默认取正文首行前 30 字）；
  - **正文**（textarea，粘贴任意纯文本）；
  - 可选「选择 .txt 文件」；
- 导入后写入 `readingDocuments` 并打开阅读视图；
- 空正文 / 空标题给出内联错误。

### 5.3 阅读视图

- 左栏：文章列表（标题、字数、更新时间、删除/重命名）；
- 右栏：标题 + 元信息（字数、导入时间）+ 正文；
- 正文：最大宽度约 46rem，行高 1.8，字号沿用应用默认（深色模式跟随主题）；
- 段落按空行拆分；点击英文单词（`[A-Za-z][A-Za-z'’-]*`）弹出浮层；
- 非英文/无法分词的内容按纯文本展示，不拦截点击（多语言 v2）。

### 5.4 单词浮层

- 显示：单词、上下文预览（带 `**词**` 的高亮效果）；
- 操作：
  - **加入列表**（MD 列表选择器 + 新建）；
  - **Bing 查词**（复用 `openDictLookup`）；
- **拖拽选中短语**：选中一段文本后弹出同一浮层，按**整段选中内容**查词；
  同一句内的短语同样可以加入列表（单元 source 形如 `**take off**`，练习时包含空格）；跨句选中只能查词；
- 单字点击与拖选互不冲突：拖选后不会再触发单词浮层；
- 已捕获时按钮变为「已加入」；
- 点击浮层外部关闭。

### 5.5 文章库操作

- 重命名（标题，最长 80 字）；
- 删除（二次确认，不删除已捕获的单元——单元自带句子快照）。

---

## 6. 非目标（v1）

- 阅读进度 / 阅读时长 / 阅读统计；
- 文章内搜索、标注、高亮；
- Markdown 渲染（v1 纯文本；后续可加「按 Markdown 渲染」开关）；
- 一键把文章/片段送进长文本练习（v2，且以**片段**为单位，不是整篇）；
- 多语言分词（v2）；
- 阅读设置（字号/行距/衬线）持久化（v1 用固定默认值）。

---

## 7. 验收

### 7.1 单测（`tests/unit`）

- `splitSentences` 对 `. ! ? ;`、中文标点、换行的切分；
- 上下文窗口：前/后句纳入、600 字上限、单句超长时只保留当前句；
- 高亮：只包裹目标出现；`*` 转义为 `∗`；
- `meta` 的段/句/出现次序计算正确。

### 7.2 e2e（`tests/e2e`，E2E_LOCAL）

1. 导入文章 → 文章出现在列表 → 阅读视图显示正文；
2. 点击单词 → 浮层 → 加入「阅读生词」；
3. 打开 `/markdown`，列表里出现一条单元，`source` 含上下文与 `**word**`；
4. 练习该单元，只需打高亮词即可完成；
5. 重复点击同一词 → 提示「已加入」，不新增单元。

### 7.3 回归

`tsc` 0 错误、`yarn build` 成功、unit 全绿、本地 e2e 全绿、`eslint` 0 error。

---

## 8. 已确认决策

| #    | 决策                                                                              |
| ---- | --------------------------------------------------------------------------------- |
| 1    | 文章**入库**（`readingDocuments`），可重开                                        |
| 2    | 上下文 = 上下各一句或更多，**受 600 字上限约束**；索引必须                        |
| 5    | 捕获直接写入 **MD 列表**（`markdownLists` + `markdownUnits`），这是 MD 的设计理念 |
| 6    | 任意**纯文本**入库；句子边界按句末标点 + 换行；先不渲染 Markdown                  |
| 8    | 练习以**片段**为单位，v2 再做「从阅读片段开始长文本练习」                         |
| 9    | **保留原形**，不做词形还原、不改大小写                                            |
| 10   | 多语言 v2，v1 英文优先                                                            |
| 默认 | 文章库、列表选择器（记住上次）、单击浮层、纯文本渲染、v1 固定阅读样式             |
---

## 捕获格式更新（2026-12-09）

阅读模式捕获的 Markdown 单元改为：

````markdown
**Target** sentence.

```txt
Previous sentence.
Next sentence.
```

// 可选译文
````

约定：

- 目标句在最上方，只包含一个目标 token 的加粗；
- 完整上下文窗口（包括目标句）放入 `txt` 代码块；
- 代码块不参与练习、不参与朗读；
- 可选译文放在最后一行 `//`；
- 代码块没有上下文时省略；
- 朗读只读目标句；
- 手动修改译文或 AI 导出/导回时沿用现有 MD 解析；
- 所有 Markdown 代码块按容器宽度自动换行，不出现横向滚动。
## 选中翻译来源（第一版）

阅读弹窗支持切换翻译来源，用户选择保存在 `readingTranslationSource`：

- `local`：本地词典（当前词典 + `common5000.json`）；
- `free-dictionary`：Free Dictionary API，英文多义项；
- `mymemory`：MyMemory 免费翻译，中文单结果；
- `browser`：浏览器内置 Translator API，本机翻译。

展示规则：

- 默认使用 `local`，不自动把文章内容发送到外部；
- `free-dictionary`、`mymemory` 需要用户主动切换；
- 本地词典没有结果时提示切换来源；
- 结果带来源标识，机器翻译不冒充词典释义。
