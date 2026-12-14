# 代码裁剪与复用准备

## 当前状态

- 开发分支：`dev`
- 主分支：不修改
- 远端：不推送
- 质量基线：单测 138，e2e 106，`tsc` / `build` 通过
- 默认内容校验：`yarn test:content` 通过

## 已完成的第一批复用\n\n- 条目统计读写已提取到 src/core/practice/entry-stats.ts。\n- 面板与 Word 完成回写已改用 ntryStatsToDbPatch。\n- 自动熟练度保护已下沉到 level.ts。\n- 围栏代码块识别已提取到 src/core/markdown/fences.ts，parser / Word / ReadingPanel 共用。\n- @phrase 默认 eadMode='first' 已下沉到 parser，默认词库删除 134 条重复 @read first。\n- 输入错误提示、阅读代码块、Word 朗读模式解析已抽成小组件/纯函数。\n- 自动完成统计决策已提取为 esolveAutoEntryStats。\n- @read 指令解析已移到 src/core/markdown/directives.ts，parser 保留兼容 re-export。\n\n## 已存在的复用点

| 能力 | 当前位置 | 可复用方式 |
|---|---|---|
| 条目统计类型 | `WordPracticeStats` | `WordWithIndex.entryStats`、store payload、面板统一使用该类型 |
| 模式读取 | `getItemStats(item, mode)` | 打字/默写统计统一从这里读取 |
| 手动改级 | `applyManualLevel` | 面板的 +、3、4、永久掌握共用 |
| 等级计算 | `applyCleanCompletion` / `applyError` | 自动熟练度开启时统一调用，关闭时函数内部直接返回 |
| 朗读范围 | `MdReadMode` / `resolveMdReadMode` | parser、Typing、markdown-list 统一使用 |
| 分句 | `splitSentences` | Markdown 朗读、文本练习、阅读共用 |
| 错误判定 | `typing-error.ts`、`chunk.ts` | 普通输入、MD 输入、文本练习共用 |
| 列表章节 | `buildListChapters` / `shouldIncludeWord` | 普通词单、Markdown、复习模式共用 |

## 下一批可提取模块

### 1. `core/practice/entry-stats.ts`

目标：统一条目统计读写，删除面板和 Word 组件里的字段映射。

建议导出：

```ts
export type EntryStats = WordPracticeStats
export type EntryStatsPatch = Pick<...>

export function readEntryStats(item, mode): EntryStats
export function statsToDbPatch(stats, mode): Partial<IWordListItem>
export function statsFromPayload(payload): EntryStats
```

涉及：

- `TypingQuickLevelPanel`
- `Word/index.tsx`
- `store/index.ts`
- `useWordList.ts`
- `list-words.ts`

### 2. `core/markdown/fences.ts`

目标：统一围栏代码块识别，避免 parser、ReadingPanel 各写一套。

建议导出：

```ts
export function stripFencedCodeBlocks(source: string): string
export function codeBlockRanges(source: string): Array<{ start: number; end: number }>
export function hasPhraseBlock(source: string): boolean
```

当前问题：

- parser 用正则移除代码块；
- ReadingPanel 用行扫描标记代码段；
- Word 用 `unitSource.includes('```@phrase')` 判断类型。

### 3. `core/markdown/directives.ts`

目标：把 `@read`、`@tipa`、`@phrase` 的约定从 486 行 parser 中拆出。

并考虑：

- `@phrase` 默认 `readMode = 'first'`；
- 删除默认词库中 128 条重复的 `<!-- @read first -->`；
- 保留显式 `@read all/current` 覆盖。

### 4. 组件拆分

`Word/index.tsx` 当前 1075 行，建议按职责拆：

```text
useWordInput
useWordStats
useWordSpeech
useWordLookup
useWordDictation
```

`ReadingPanel.tsx` 当前 902 行，建议拆：

```text
useReadingDocument
useReadingSelection
useReadingSearch
ReadingCodeBlock
```

### 5. 数据库文件拆分

`utils/db/word-list.ts` 当前 647 行，按职责拆：

```text
word-list/crud.ts
word-list/stats.ts
word-list/markdown.ts
word-list/import-export.ts
```

## 默认内容复用

`utils/default-content.ts` 和 `scripts/check-default-content.mjs` 使用了两套解析规则：

- 运行时用 app parser；
- 校验脚本用独立正则。

建议：

1. 让校验器复用 `extractPracticeWords` 的统计，或至少复用 `@phrase/@tipa` 计数规则；
2. manifest `version` 要真正落库为 `builtinVersion` 或内容 hash；
3. 已有默认列表提供显式「更新内容」而不是静默跳过。

## 推荐顺序

1. 修完质量基线：内容校验、lint、未使用变量。
2. 提取 `entry-stats` 与 stats patch，删除重复字段映射。
3. 提取围栏工具，统一 parser / ReadingPanel / Word。
4. 把 `@phrase` 默认 readMode 下沉，删除数据注释。
5. 拆 `Word` 和 `ReadingPanel`。
6. 最后拆 DB 文件与默认内容生成。

## 不做的事

- 不删除用户功能来换代码量。
- 不为了抽象而抽象，只提取有至少两处真实调用点的逻辑。
- 不在 `master` 上直接改。