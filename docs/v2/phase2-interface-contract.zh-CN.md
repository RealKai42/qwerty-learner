# 第二阶段 · 接口契约（v1.0 · Frozen）

> 状态：**v1.0 · 已冻结（2026-11-26）**——实现以本文为准；后续变更请新开 v1.1 并保留历史版本
> 范围：**P1 长文本练习** + **P2 自定义错题本 / 列表管理**
> P3「脚本工具」本期不实现，只定义扩展点（见 §7）
> 前置文档：`docs/archive/markdown-wordlist-v1.0.frozen.zh-CN.md`（v1，已冻结）

---

## 1. 术语

| 术语                     | 含义                                                          |
| ------------------------ | ------------------------------------------------------------- |
| **文档 / TextDocument**  | 一段用于长文本练习的原始字符串 + 标题，落库后有 `id`          |
| **句子 / Sentence**      | 文档按句末标点/换行切出来的片段，**一个句子就是一次练习单元** |
| **词 / Word**            | 句子内按空格切分的 token（标点跟在词上，需要打出来）          |
| **光标 / Cursor**        | `{ sentenceIndex, wordIndex, charIndex }`，三层定位           |
| **错题本 / MistakeBook** | 用户指定的一个**词单**（复用 `wordLists`），用于追加点错的词  |
| **能力 / Capability**    | 对外暴露、后续脚本工具可直接调用的接口（§5）                  |
| **Tab**                  | 功能中心里的一个页签；内置功能与将来的用户脚本功能同构（§7）  |

---

## 2. 数据模型（Dexie v6）

### 2.1 新增表

```ts
// 长文本文档：开始练习时总是落库，保证错题条目有稳定的 documentId
textDocuments: '++id, createTime, title'
interface ITextDocument {
  id?: number
  title: string // 显示名；为空时用正文前 N 字兜底
  text: string // 原始文本（未切分）
  sentenceCount: number
  createTime: number
  updateTime: number
}
```

### 2.2 扩展现有表（不新建错题表）

错题条目**直接进入用户指定的词单**，复用 `wordListItems` 的去重索引 `[listId + word]`：

```ts
// src/utils/db/word-list.ts
interface IMistakeMeta {
  /** 来源名，例如「长文本」或文档标题 */
  source: string
  /** 文档 id（ITextDocument.id 的字符串形式） */
  documentId: string
  /** 出问题的那句话（原样，含句末标点） */
  sentence: string
  /** 被记录的次数（同一词单内按 word 去重后累加） */
  count: number
}

interface IWordListItem {
  // ...v1 已有字段：id / listId / word / data / dict / createTime
  mistake?: IMistakeMeta // 仅从练习中捕获的条目才有
}
```

**写入规则**

- 以 `[listId + word]` 去重：已存在 → `count += 1`，并刷新 `sentence` / `documentId` / `source` / 词单 `updateTime`；
- 不存在 → 新建条目，`data` 用最小快照 `{ name: word, trans: [], usphone: '', ukphone: '' }`，`dict: ''`；
- **不改动、不写入**原版 `wordRecords` / `chapterRecords` / `reviewRecords`。

### 2.3 练习设置（localStorage）

```ts
// 长文本练习的目标错题本；undefined 表示未指定（此时 Enter 只提示，不写库）
mistakeBookTargetAtom: number | undefined // 存 localStorage: 'mistakeBookTargetListId'
```

---

## 3. 长文本解析契约

### 3.1 输入

- 一个字符串（粘贴为主；文件导入后续接上，不影响契约）；
- 统一换行：`\r\n` / `\r` → `\n`，连续空白压缩为单个空格（换行除外）。

### 3.2 切分

1. **句子**：以「换行」或句末标点切分，标点**保留在句子末尾**（需要打出来）：
   - 英文：`.` `;` `!` `?`
   - 中文：`。` `；` `！` `？`
2. 句子 `trim` 后为空 → 丢弃；
3. **词**：句子内按空格切分，标点归属前一个词；词内允许包含撇号、连字符等任意非空格字符。

### 3.3 显示

- 每次只显示**当前句子**，水平居中、垂直居中；
- 句子超过容器宽度时**自动换行**（不截断、不横向滚动）；
- 光标所在词高亮；已打完的部分显示为已完成色；
- 长句子需要滚动时，保证当前词始终在可视区内（`scrollIntoView({ block: 'nearest' })`）。

### 3.4 输入与判定

| 行为     | 规则                                                                                                 |
| -------- | ---------------------------------------------------------------------------------------------------- |
| 大小写   | **忽略**（沿用全局 `isIgnoreCase` 设置，默认开启）                                                   |
| 标点     | **需要打**，按字符精确匹配                                                                           |
| 空格     | **需要打**（英文词间分隔），按字符匹配                                                               |
| 换行     | **不需要打**（只作为句子边界）                                                                       |
| 错误     | 任意字符不匹配 → 记 1 次错误 → **回滚到当前词开头**，该词已输入的字符全部清空                        |
| 回滚范围 | 只回滚当前词；句中已完成的词**不回退**；不会回到句首/文首                                            |
| 退格     | 允许，**以词为单位**：一次删除当前词已输入内容（光标回到该词开头）；当前词为空时再按一次删除上一个词 |
| 句子完成 | 最后一个字符打对 → 自动进入下一句，错误计数持续累计                                                  |
| 全文完成 | 进入结果态（本期只展示错误次数，不做 WPM/正确率）                                                    |
| 跳过     | 预留（本期不做）                                                                                     |

### 3.5 错题捕获（热键）

- **热键：`Enter`**（长文本中换行不需要打，故暂时占用；后续可改配置）；
- 触发时机：练习进行中；
- 记录对象：**光标所在词**（不论是否出错，用户主动按下才记）；
- 记录内容：`word` + `source` + `documentId` + `sentence`；
- 目标列表：练习开始前指定的「错题本」词单；
  - 未指定 → 不写库，弹一次提示「请先选择错题本」；
  - 写入结果 → 轻提示「已记入 <列表名>（第 N 次）」；
- 与其它 Enter 语义隔离：结果页、开始提示等场景仍走原逻辑（进入长文本练习后才会挂载该热键）。

### 3.6 统计口径

- **不做** WPM、正确率、章节记录、`wordRecords` 写入；
- 仅维护本次练习的错误次数（可供 UI 显示与后续接口读取）。

---

## 4. 模块划分（目录即边界）

```
src/core/practice/              # 纯逻辑，无 React、无 Dexie
  sentence.ts                   # 切句 / 切词
  session.ts                    # SentencePracticeSession（§5.2）
  types.ts

src/features/text-practice/     # P1 UI
  components/…                  # 句子展示、光标、错误反馈
  hooks/useTextPractice.ts      # 把 session 接到 React
  store.ts                      # 本次练习的上下文（文档 id、目标列表）

src/features/mistake-book/      # P2 捕获逻辑
  capture.ts                    # 写词单（去重 + count）
  types.ts

src/features/list-manager/      # P2 列表管理 Tab
  components/…

src/core/capabilities/          # 对外门面（§5.1），脚本工具只依赖这里
  index.ts
```

**约束**：`src/core/**` 不允许 import React / Dexie / jotai；UI 层不允许直接写 `db.*`。

---

## 5. 对外接口（P3 脚本工具将依赖这层）

### 5.1 门面

```ts
export interface CapabilityAPI {
  /** 长文本练习 */
  textPractice: {
    /** 创建/覆盖文档并发起练习；返回会话句柄 */
    start(input: { title?: string; text: string }): Promise<TextPracticeHandle>
    /** 当前是否有进行中的长文本练习 */
    current(): TextPracticeHandle | undefined
  }

  /** 错题本 */
  mistakeBook: {
    /** 指定目标词单（null 表示取消） */
    setTarget(listId: number | null): void
    getTarget(): number | undefined
    /** 手动记录一条（等价于练习中按 Enter） */
    capture(entry: MistakeCaptureInput): Promise<'created' | 'incremented'>
    /** 读取某个词单里的错题条目 */
    list(listId: number): Promise<MistakeMeta[]>
  }

  /** 词单（复用 v1 能力） */
  lists: {
    all(): Promise<{ id: number; name: string; count: number }[]>
    create(name: string): Promise<number>
    rename(listId: number, name: string): Promise<void>
    remove(listId: number): Promise<void>
  }

  /** 功能中心 Tab 注册（P3 用；P1/P2 只注册内置 Tab） */
  tabs: {
    register(tab: FeatureTab): void
    all(): FeatureTab[]
  }
}
```

### 5.2 练习会话（可被 UI 与脚本共用）

```ts
export interface TextPracticeHandle {
  readonly documentId: number
  readonly title: string
  readonly sentences: Sentence[]

  /** 喂一个字符；返回是否命中 */
  input(char: string): InputResult
  /** 退格（按词） */
  backspace(): void
  /** 跳到下一句（内部在句子完成时自动调用） */
  next(): void

  getState(): {
    sentenceIndex: number
    wordIndex: number
    charIndex: number
    errors: number
    finished: boolean
  }

  /** 读取光标所在词（供 Enter 捕获使用） */
  getCurrentWord(): { word: string; sentence: string } | undefined
}

export type InputResult = { ok: true; finishedSentence: boolean; finishedAll: boolean } | { ok: false; error: PracticeError }

export interface PracticeError {
  sentenceIndex: number
  wordIndex: number
  charIndex: number
  expected: string
  actual: string
  word: string
  sentence: string
}
```

### 5.3 错题捕获输入

```ts
export interface MistakeCaptureInput {
  word: string
  source: string
  documentId: string
  sentence: string
}
```

---

## 6. 功能中心演进（P1/P2 落地）

现状：弹窗 + 4 张卡片。
目标：**独立页面 `/center`**（暂定路由），页面内用左侧竖向 Tab 来容纳「大量选项卡」（含将来的脚本 Tab）：

```
┌ 学习工具 ────────────────────────────────────────────────┐
│ 总览         │  总览：4 张卡片（保留现有四张）              │
│ 列表管理     │  列表管理：查看/新建/重命名/删除/条目预览     │
│ 长文本练习   │  长文本练习：粘贴文本、选错题本、开始          │
│ （未来的脚本 Tab…）                                        │
└──────────────────────────────────────────────────────────┘
```

- 顶栏宫格按钮从「打开弹窗」改为「跳转 `/center`」；
- 单词列表弹窗保持现状，从「总览」卡片打开；
- Tab 走 §5.1 的 `tabs.register`，内置与脚本 Tab 同构，P3 不需要再改容器；
- 长文本练习点击「开始」→ 在 Tab 内进入练习视图（**不跳转**：长文本不做统计，避免离开页面导致章节重置）。

> 实施说明（2026-11-26）：练习视图放在了「长文本练习」Tab 内，页面路由仍是 `/center`。

> ⚠️ 副作用：练习页是路由 `/`，跳到 `/center` 会卸载练习组件，回来后当前章节会从头开始。
> **已确认**：接受重置，不做进度持久化；用户可通过「跳到指定单元」自行定位。

---

## 7. P3 脚本工具（本期只留扩展点）

已确认的原则（本次不实现，仅约束接口形状）：

- 脚本以 **Tab** 的形式出现在功能中心；
- 面向「有一定代码能力」的用户，文档目标：**2~3 分钟能上手写简单脚本**；
- 可模拟用户侧输入输出、可调用其它脚本、可做浏览器内的持久化；
- **不可**修改设置、**不可**直接与服务器通信；
- 需要导出/分享，不需要二次确认；
- 编辑器本期只做字符串解析（无高亮/可视化）。

因此 P1/P2 必须满足：

1. 所有能力都通过 §5.1 门面暴露（UI 与脚本走同一套接口）；
2. 练习会话 (§5.2) 是纯逻辑类，可脱离 React 运行；
3. Tab 注册表 (§5.1 `tabs`) 先支持内置 Tab，字段预留 `source: 'builtin' | 'script'`。

---

## 8. 里程碑与验收

| 里程碑 | 内容                                                          | 验收                                        |
| ------ | ------------------------------------------------------------- | ------------------------------------------- |
| M0     | 本文档确认并冻结为 v1.0                                       | 你确认                                      |
| M1     | `src/core/practice` 切句/切词 + 会话内核（纯逻辑）            | 单测 + `tsc`                                |
| M2     | 长文本练习 UI（功能中心 Tab + 句子展示 + 光标 + 回滚 + 退格） | e2e                                         |
| M3     | 错题捕获（Enter）+ 写词单（去重 + count）                     | e2e                                         |
| M4     | 列表管理 Tab                                                  | e2e                                         |
| M5     | 文档 + 全量回归                                               | `tsc` 0 错误、`yarn build`、`yarn test:e2e` |

每个里程碑都满足：**`tsc --noEmit` 0 错误 + `yarn build` 成功 + 新增 e2e 用例**。数据表升级到 **v6**。

---

## 9. 已确认

### 9.1 已确认

1. **问号** `?` / `？` 纳入句子分隔符（与 `.` `;` `!` 及中文标点同等）；
2. **空格**需要打出来（与 v1 的词组输入一致，按字符匹配）；
3. 功能中心先做**独立页面**（`/center`），后续再考虑暴露少量选项；
4. 错题本在**练习开始前**指定；练习中切换本期不做。

### 9.2 已确认（续）

5. 混合存储：**方案 A**；
6. 统一 `content` 模型：条目以 Markdown 源作为唯一渲染来源（见 §10）；
7. 列表条目**单 token**；多 token 交给 Markdown 词单；
8. 去重键 `word`；文本条目练习时显示整句、不显示来源名；
9. 长文本文档保持**纯文本**存储，只有错题条目转成 md；
10. 练习进度不做持久化（用户通过「跳到指定单元」自行定位）。

---

## 10. 混合存储与统一 content 模型（已定）

### 10.1 条目模型

```ts
type ListItemKind = 'word' | 'text'

/** 领域模型：归属由列表维护，条目自身不持有 listId */
interface IListItem {
  id?: number
  createTime: number
  /** 统一练习内容（Markdown 源）：单词条目为 `**word**`，文本条目为整句 */
  content: string
  /** 单 token 文本：去重键 + 展示 */
  word: string
  kind: ListItemKind
  /** 仅单词条目：词典快照（释义 / 音标） */
  data?: Word
  dict?: string
  /** 仅文本条目：错误上下文 */
  mistake?: { source: string; documentId: string; count: number }
}
```

- **持久化**：Dexie 行 = `IListItem & { listId }`；`listId` 只作为索引字段存在于存储层（`[listId+word]` 复合索引不变），**不进入领域模型**。
- **兼容 v1**：读取旧行时 `content ?? '**' + word + '**'`、`kind ?? 'word'`，不做迁移写入。

### 10.2 渲染与练习分发

```
content 是纯词（只有一个加粗 token，且没有其它可见正文）
  → 产出普通 Word（不带 markdown 元数据）→ WordPanel 走大字卡
否则
  → 产出带 markdown 元数据的 Word → MarkdownUnit 渲染句子 + 内联打字
```

- 纯词判定：`^\s*\*\*[^*]+\*\*\s*$`（`***x***` 同样视为纯词）。
- 句子条目练习时**不显示来源名**，只显示句子与当前词。
- 管理页展示：「词 + 句子（剥离 `**` 后截断）+ 来源」。

> 实施说明（2026-11-26）：词单练习通过 uildListPracticeWords 分发——纯词走大字卡，句子走 MarkdownUnit（整句渲染 + 仅当前 token 可输入）。

### 10.3 去重与写入

- 键：`[listId + word]`；命中 → `count += 1`，`content` 更新为**最近一次**；
- 新增 → `kind` 由来源决定（单词模式 `word` / 文本模式 `text`）；
- 文本条目的 `content` 用**字符偏移**拼 `**`，不用 `String.replace`（避免同句重复词替换错位置）。

### 10.4 关于「让渲染器拿到剥离 `**` 的内容」

**渲染器内部已经这么做了**：`extractPracticeWords` 先把 `**词**` 换成占位符，再交给 `react-markdown`，`**` 不会进入 Markdown 解析——句子里的斜体、代码、链接、列表都保持原生渲染。

因此不需要额外的「剥离」步骤，保留 `**` 作为唯一约定：

1. 目标词位置由占位符锚定，稳定，不依赖 DOM 偏移；
2. 目标词最终被我们的打字组件覆盖，「它原本的粗体渲染」不影响观感；
3. 若改成「结构化 target + 偏移切片」，需要把 Markdown 源偏移映射进渲染树（转义、软换行都会让偏移漂移），复杂度高、收益低。

**代价与约定**：正文里原生 `**粗体**` 会被当成练习词；练习材料里请改用 `__粗体__`。
