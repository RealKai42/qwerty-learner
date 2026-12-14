# MD 练习 Phase A/B 开发文档（v4 之后）

> 状态：**Phase A / Phase B 均已实现**（2026-12-03）。
> 代码基线：tag `v4`（`48be009`）；Phase A 的实现在其后的提交。
> 目标：在不改坏现有 MD 打字/朗读/错题流程的前提下，补齐分页、查词、拖选、预启动、等句，并把 MD 版式调整回原版 typing 的纵向节奏。

---

## 1. 范围

### Phase A（先做）

1. MD 分页（按 unit，默认 20，记住每页进度，可跳章）；
2. MD 普通正文点击查词；
3. MD 拖选短语加入列表错题本（并追加本次练习副本）；
4. 句子 Web Speech 预启动（用户可调提前量，默认 300ms）；
5. 「等整句读完再继续」+ `\` 立即跳到下一个词。

### Phase B（Phase A 稳定后）

6. MD 大词 + MD 框 + sticky 译文 + Speed 下沉的版式调整。

---

## 2. 已确认决策

| 项         | 决策                                                                                          |
| ---------- | --------------------------------------------------------------------------------------------- |
| 分页单位   | unit（一屏一个单元），默认 **20 units/页**                                                    |
| 分页进度   | **融入原版章节功能**：MD 每页 = 一章，`currentChapter` = 当前页；按列表记住当前章，不记页内词 |
| 跳章入口   | 原版 `DictChapterButton`（顶栏章节切换）；结果页复用同一章切换，不新增 MD 专用跳页器          |
| 点击查词   | 只给**普通正文单词**加；当前加粗词已有，不破坏                                                |
| 拖选目标   | MD 面板当前选中的列表（默认 0 → 错题本）                                                      |
| 拖选附加   | **自动追加一个练习副本到本次队列末尾**；只练，不写 wordRecords/统计                           |
| 预启动     | 用户可调 lead，**默认 300ms**，范围 0–2000ms，步进 50ms                                       |
| 预启动位置 | MD「朗读设置」                                                                                |
| 等句模式   | 正常练习完成词后等目标句读完；**默认开启，atomWithStorage 本地持久化**（设置可关）            |
| 验证       | **不等待**（验证前已听过）                                                                    |
| `\`        | 仅在等待推进时生效；取消朗读并立即 `onFinish`                                                 |
| 版式       | 大词中心从 **3/8** 起；MD 框顶 **50%**（可微调 47–48%）                                       |
| 大词内容   | 只显示单词 + 发音图标；**无词典释义、无音标**                                                 |
| 全局滚动   | **不要**；MD 框内部滚动，Speed 可出屏                                                         |
| 译文       | **sticky footer**，始终可见，不随内容滚走                                                     |
| 音标       | 后续考虑放右侧，不在本轮                                                                      |

---

## 3. Phase A 详细设计

### 3.1 分页（复用原版章节功能）

**目标**：MD 不引入独立的「分页/跳页」组件；MD 的每一页就是一章，直接复用原版的
`DictChapterButton`、`currentChapterAtom`、章节切换与章节记忆。

- 状态/数据：
  - `currentChapterAtom` 在 MD 下表示**页索引**（0-based），不再固定为 -1；
  - `isMarkdownPracticeAtom` 改为 `markdownPractice !== null && !isReviewMode`（不再要求 `currentChapter < 0`）；
  - `useWordList` MD 分支：
    ```ts
    const pageSize = 20
    const pageUnits = markdownUnits.slice(currentChapter * pageSize, (currentChapter + 1) * pageSize)
    return buildMarkdownWords(pageUnits)
    ```
  - `unitIndex` 保留原始 index（错题详情/列表引用不受影响）；
  - 新增 `markdownChapterCountAtom`（由 `markdownUnits.length` 派生），供 `DictChapterButton` 显示 MD 页数。
- 章节按钮（`DictChapterButton`）：
  - `isMarkdownPractice` 时：
    - 章节数 = `Math.ceil(units.length / 20)`；
    - 章节选项 = MD 的页，标签沿用「第 N 章」；
    - 复用原 Listbox/键盘行为，不新增组件；
    - 词典位置建议显示 MD 列表名（返回 `/markdown`），而不是当前词典名——待确认；
  - 非 MD 时完全保持现状。
- 进度记忆：
  - 原版 `currentChapterAtom` 已持久化；
  - MD 额外用 `mdPageMemoryAtom`（`atomWithStorage<Record<listId, chapter>>`）按列表记住当前章；
  - 启动 MD 列表时用记忆值初始化 `currentChapter`；切章时更新记忆；
  - 不记页内词，下次从该页开头。
- 结果页：
  - 「下一页」= `setCurrentChapter(currentChapter + 1)`；
  - 跳章直接使用顶栏章节按钮；
  - 不再新增 MD 专用页码选择器。
- 章节记录/统计：
  - MD 页不是词典章节；`saveChapterRecord` / `chapterLogUploader` 在 MD 下跳过，或写入独立 key，避免污染原版词典章节统计与历史（是否保留 MD 页统计待确认）。
- 边界：
  - 空列表/页码越界回到 0；
  - 重新导入导致页数变化时，当前章 clamp 到有效范围；
  - 章节按钮在 `isReviewMode` 下的现有隐藏逻辑不变。
- 测试：
  - e2e：MD 顶栏章节按钮显示 MD 页数；选择第 2 章 → 该页 unit；下一页；离开再进入记住该列表的章；非 MD 章节不受影响。

### 3.2 普通正文点击查词

- `MarkdownRenderer` 新增可选 `onWordClick?: (word: string) => void`；
- 新增 rehype 插件：在 `mark` 之外，把普通文本节点按「单词」包成 `<span data-word>`（跳过 `code/pre/mark`，避免破坏代码块/练习词）；
- `components.span`：有 `data-word` 时渲染可点击 span：
  - `onMouseDown` 记录起点；
  - `onClick`：当前选区非折叠则忽略，否则 `onWordClick(word)`；
- `MarkdownUnit` 传入 `openDictLookup`；
- 当前加粗词保持原行为（非当前加粗词已有 lookup；当前加粗词在新版式中是高亮 token，也保留 lookup）；
- 测试：e2e 点击普通词打开 Bing；拖选时不误触。

### 3.3 拖选加入列表错题本

- 容器 `onMouseUp`（MD 卡片内容区）：
  1. `selection` 非折叠、在容器内；
  2. `Range` 计算选区在容器可见文本中的 `startOffset`；
  3. 去首尾空格/标点，长度 ≤ 160；
  4. `captureMistake({ listId, word: phrase, sentence, start, end, source: markdownPractice.name, documentId: String(listId) })`；
  5. 提示「已记入「列表名」」，`clearTextSelection()`；
- 目标列表：`mdMistakeTargetListAtom`；0 → 创建/获取「错题本」；
- 练习副本：
  - 新增 action `APPEND_PRACTICE_WORD`（`{ word: string }`）：
    - 在 `chapterData.words` 末尾追加一个 `WordWithIndex`（`name = phrase`, `trans: []`, `usphone/ukphone: ''`, 无 `markdown`）；
    - 不写 `wordRecords`，不计入统计；
    - 该词在 MD 练习里走普通单词卡，用户可在队尾重打；
  - 追加只在当前练习内有效；持久化目标仍是列表条目；
- 边界：短语含空格/标点；选区跨加粗 token；列表重复词只累加 count（现有 dedupe）。

### 3.4 预启动（Web Speech）

- 设置：MD 朗读设置里新增「句子提前量（ms）」：
  - 0 = 单词结束后再读；
  - 0–2000ms，步进 50ms，默认 **300ms**；
  - 提示：根据网络/TTS 延迟调整，可大于单词时长。
- 实现：
  - `usePronunciationSound`/`WordPronunciationIcon` 的 `onStart` 回调带上单词音频时长（Howler `sound.duration()`）；
  - `sleepStart = max(0, durationMs - leadMs)`；
  - 在 `onStart` 时设置定时器，到点调用 `speakChunks([sentence], readingConfig...)`；
  - 单词正常结束（`onEnd`）时，如果句子还没启动，立即启动；
  - 单词加载失败/无时长：走现有 2.5s/3s 兜底；
  - 切换/暂停/`\`/卸载：清除定时器并取消句子；
  - 句子朗读失败/不支持：不阻塞推进。
- 注意：lead 大于单词时长时，请求在单词开始时发出；实际开口取决于 TTS 延迟；允许轻微重叠，用户自行调。

### 3.5 等句（跳过热键待定）

- 设置：`mdWaitSentenceAtom = atomWithStorage('mdWaitSentence', true)`（默认开启，本地持久化；MD 朗读设置里可关）；
- 预启动设置：`mdLeadMsAtom = atomWithStorage('mdLeadMs', 300)`（本地持久化）；
- 完成词时：
  - 若 `mdWaitSentence && pronunciationIsOpen && 目标句存在`：
    - 记录 `pendingFinish`；
    - 等单词音频 → 句子朗读结束 → `onFinish()`；
    - 若没有句子/不支持语音 → 立即 `onFinish()`；
  - 否则维持现状；
- `useChunkedSpeech` 增加 `onEnd`（最后一块结束/取消）或 `speakTargetSentence` 返回 Promise；
- 等待期间不提供跳过提示；跳过热键待定，保留 10s 超时兜底；
- `\`：
  - `event.code === 'Backslash'` / `key === '\\'`；
  - 仅在 `pendingFinish` 时生效，`preventDefault()`；
  - 取消单词音频 + 句子朗读，立即 `onFinish()`；
- 验证流程：**不等待**，直接删/保留并返回；
- 兜底：10s 未结束自动推进；
- 测试：e2e stub speech，断言句子结束前不出现下一词；按 `\` 立即出现下一词。

### 3.6 验证不等待

- 现有验证分支（删除/保留 + `GO_TO_WORD(previousIndex)`）保持不变，不接入等句逻辑；
- 验证句仍会朗读，但不会阻塞结果。

---

## 4. Phase B 版式

### 4.1 线框

```text
0%        Header
          ┌──────────────────────────────────────┐
          │            留白                      │
 3/8      │          BIG WORD 中心               │  ← 大词，紧凑、偏上
          │          （无释义、无音标）          │
 47~50%   ├──────────────────────────────────────┤  ← MD 框顶：中轴或略往上
          │  MD 内容区（内部滚动）               │
          │  - 句子 / 代码块                     │
          │  - 当前 token 高亮                    │
          ├──────────────────────────────────────┤
          │  // 译文（sticky footer，始终可见）   │
          ├──────────────────────────────────────┤
          │  Progress                             │
          │  Speed（可被挤出屏幕）                │
          └──────────────────────────────────────┘
```

### 4.2 布局规则

- 练习区固定高度、`overflow-hidden`，**无全局滚动**；
- 上半区（大词）约 50%：
  - 大词底部对齐上半区底部，留 2–3% 间隙；大词高度约 15–20% 时中心落在 3/8；
  - CSS 变量 `--md-big-word-center: 37.5%`、`--md-card-top: 50%`，后续美工精调；
- MD 卡片 `flex: 1 1 auto; min-height: 0`：
  - 内部内容区 `overflow-y-auto`；
  - 译文 footer `shrink-0`，固定在卡片底部；
  - 代码块/长句只滚动内容区；
- Progress 固定在 MD 卡片下方，保持可见；
- Speed 在 Progress 下方，允许被挤出屏幕（不全局滚动、不裁掉 MD 卡片/译文）；
- 大词是唯一输入组件；MD 当前 token 只做高亮（可点击查词）；
- 大词卡不渲染 `Translation`/`Phonetic`；MD 译文只来自最后一行 `//`，`Ctrl+Shift+V` 控制。

### 4.3 组件改动

- `WordPanel` MD 分支：大词 `WordComponent`（block）+ `MarkdownUnit`；
- `MarkdownUnit`：
  - `renderToken(activeIndex)` 返回高亮 `<strong>`（带 lookup），不再返回 `WordComponent`；
  - 卡片结构：滚动内容 + sticky 译文 footer；
  - 选区/点击/查词逻辑；
- `WordPanel` 外层：`h-full overflow-hidden`；大词区 + MD 卡片 + Progress + Speed；
- `MarkdownRenderer`：新增 `onWordClick` + 普通词包裹；
- 删除 MD 大词的词典释义行（原本在非 MD 分支的 `Translation` 不渲染）；
- 音标后续放右侧，本轮不显示。

### 4.4 验收

- 1080p/768p 截图：大词中心约 3/8、MD 顶约 50%、译文始终可见；
- 长代码块单元：内容区滚动、译文 footer 固定、Progress 可见、Speed 可出屏；
- 无全局页面滚动；
- 大词输入焦点正常，MD 当前 token 高亮可查词；
- `Ctrl+Shift+V` 隐藏/显示译文 footer；
- 分页/拖选/预启动/等句功能不受版式影响。

---

## 5. 文件清单（预计）

| 文件                                                                      | 改动                                                                                 |
| ------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| `src/store/index.ts`                                                      | `mdPageMemoryAtom`、`mdWaitSentenceAtom`、`mdLeadMsAtom`、`markdownChapterCountAtom` |
| `src/pages/Typing/hooks/useWordList.ts`                                   | MD 按 `currentChapter` 分页 slice                                                    |
| `src/pages/Typing/components/DictChapterButton/index.tsx`                 | MD 时章节数/列表名/页切换（复用原章节组件）                                          |
| `src/pages/Typing/components/ResultScreen/index.tsx`                      | MD 下一页 = 下一章                                                                   |
| `src/pages/markdown`（列表页）                                            | 启动时恢复该列表的当前章                                                             |
| `src/pages/Typing/index.tsx`                                              | MD 章节记录跳过/独立、章节数同步                                                     |
| `src/pages/Typing/components/WordPanel/index.tsx`                         | 大词 + MD 卡片 + 布局                                                                |
| `src/pages/Typing/components/WordPanel/components/MarkdownUnit/index.tsx` | 高亮 token、sticky 译文、选区                                                        |
| `src/components/MarkdownRenderer/index.tsx`                               | 普通词包裹/onWordClick                                                               |
| `src/pages/Typing/components/WordPanel/components/Word/index.tsx`         | 预启动、等句、`\`、pendingFinish                                                     |
| `src/hooks/usePronunciation.ts`                                           | onStart 带时长                                                                       |
| `src/pages/Center/hooks/useChunkedSpeech.ts`                              | onEnd/预启动支持                                                                     |
| `src/pages/Center/components/ReadingSettings.tsx`                         | MD 提前量、等句开关                                                                  |
| `src/pages/Typing/store/index.ts`                                         | `APPEND_PRACTICE_WORD`、分页相关                                                     |
| tests                                                                     | 单测 + e2e                                                                           |

---

## 6. 测试与验收

### 单测

- 分页 slice/页码归一；
- 选区偏移/清理；
- `buildTargetSentenceSpeech`（已有）；
- 预启动调度（fake timers）；
- 等待/`\` 状态机。

### e2e

- 分页：完成第 1 页 → 下一页 → 跳章 → 回来记住页；
- 点击普通词查词；
- 拖选短语 → 列表条目 + 练习队尾副本；
- 预启动：stub speech 带延迟，断言句子在单词结束前/后启动；
- 等句：句子结束前下一词不出现；跳过热键待定；
- 版式：长代码块滚动、译文可见、无全局滚动（截图）。

### 验收门槛

- 全量 `tsc`/build/unit/e2e/eslint；
- 手测 Windows/Mac Edge；
- 1080p/768p 截图。

---

## 7. 风险

| 风险                           | 处理                                                                                        |
| ------------------------------ | ------------------------------------------------------------------------------------------- |
| `speechSynthesis.pause` 不可靠 | 本方案不用暂停，用提前量                                                                    |
| TTS 延迟波动大                 | 用户可调 lead；0 可关闭                                                                     |
| 等句卡住                       | 10s 超时                                                                                    |
| 普通词包裹破坏 Markdown        | 跳过 code/pre/mark；截图回归                                                                |
| 选区偏移受 Markdown 语法影响   | 用容器可见文本偏移；e2e 覆盖                                                                |
| Speed 被挤出屏幕               | 接受；Progress/译文保持可见                                                                 |
| 分页后错题/统计                | 每页独立结算；错题实时进列表                                                                |
| MD 章节与词典章节冲突          | MD 跳过 `saveChapterRecord`/`chapterLogUploader`，或用独立 key 存储；避免污染词典章节历史   |
| `isMarkdownPracticeAtom` 改动  | 原来依赖 `currentChapter < 0`；改为只判断 `markdownPractice && !review`，需回归所有 MD 分支 |
| MD 章节数动态变化              | 重新导入后页数变化，`currentChapter` clamp 到有效范围                                       |
| 章节按钮的词典位置             | MD 时显示列表名（返回 `/markdown`）还是保持词典名，待确认                                   |

---

## 8. 实施顺序

> 2026-12-03 更新：Phase A / Phase B 均已完成；以下为原始顺序记录。

**Phase A（已完成）**：

- 分页复用 `currentChapter` / `DictChapterButton`，每页 20 units，按列表记忆，结果页下一章；
- 普通正文单词查词（`MarkdownRenderer` 包裹 + `onWordClick`）；
- 拖选加入选中列表 + `APPEND_PRACTICE_WORD` 队尾副本；
- 预启动 `computeSentenceStartDelay(duration, lead)`，默认 300ms；
- 等句（`mdWaitSentence` 默认开启、atomWithStorage）；跳过热键待定；验证不等待；
- 单测 72 / e2e 56 全绿。

**Phase B（已完成）**：

- 大词在顶部约 3/8（`pb` 微调），MD 卡片从约中轴线起；
- 大词是唯一输入组件，MD 当前 token 高亮；
- MD 卡片内容区独立滚动，译文 sticky footer；
- 无全局滚动；Speed 可被挤出屏幕；大词无释义/无音标；
- 新增 `md-layout` e2e；全量 e2e 57 全绿。

1. 分页（章节复用：`currentChapter` = 页、DictChapterButton、记忆、结果页）；
2. 点击查词（MarkdownRenderer）；
3. 拖选 + 队尾副本（MarkdownUnit + store action）；
4. 预启动（lead 设置 + 调度）；
5. 等句（onEnd/pendingFinish；跳过热键待定）；
6. Phase B 版式（大词 + sticky 译文 + Speed 下沉）；
7. 全量回归 + 截图验收。

---

## 9. 未决/后续

- 美工精调（3/8 vs 1/3、MD 顶 50 vs 47、间距/字号）；
- 音标改右侧；
- 是否给「大词/行内」切换（当前决定固定大词）；
- 分页页大小是否可调（当前固定 20）；
- 拖选短语是否也出现在「最近错题」面板（当前不出现，只进列表）；
- MD 章节按钮的词典位置显示列表名还是保持词典名；
- MD 页是否保留独立的章节统计/历史（当前建议跳过，避免污染）。

---

## 10. 高缩放/窄屏补充（2026-12-03）

- 视为**桌面端响应式**，不做独立移动端布局；平板建议使用桌面模式；
- Header/练习容器使用 `w-full max-w-[1536px]`，避免 Tailwind `container` 在 1000px 卡在 768；
- <1360px 隐藏品牌文字，Header 保持一行；高度 ≤700px 隐藏 Speed 统计，让位 MD 卡片；
- Progress 补 `items-center` 修复居中；新增 1000×669 e2e。
