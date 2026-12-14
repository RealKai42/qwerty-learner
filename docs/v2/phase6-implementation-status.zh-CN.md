# Phase 6 实现状态与提交统计（2026-12-05）

> 基线：tag `v5` = `96f1af9`；当前 `master` = `e3a55fc`。
> 本文档只记录**实际提交与已验证行为**，不依赖对话记忆。

## 1. 提交统计（25 条）

| 提交 | 实际内容 | 验证 |
|---|---|---|
| `f8642b9` | MD 翻译回归：大词音标+翻译同行、官方第一项、`@` 规则、代码块警告、移除 `\` 跳过 | 88 单测 + MD e2e |
| `6f3a175` | Phase 6.1 方案文档 | — |
| `b1472d9` | 列表统一模型：`tokens/order/kind/markdown`；Dexie v8 + 迁移 + 备份；阅读捕获改新表；列表管理副标题 | tsc/build/单测 |
| `f32a3e0` | MD 练习/列表管理切到新列表条目；`sourceId` 兼容旧进度 | MD e2e |
| `9df1997` | `buildListChapters`、`chapterLengthAtom`、`listPageMemory`、`DictChapterButton` 列表章节 | 91 单测 |
| `89d8c47` | 阅读拖选按完整单词边界加入队列 | 94 单测 |
| `4c7080e` | 全量重练按钮（`ignoreProficiency`） | 95 单测 |
| `861ed0c` | **声称**修全量重练可见性 + 阅读选择器；实际只改了阅读 import，按钮可见性未生效 | 见 §4 |
| `34a0daf` | 开始页首版（3 固定卡 + 槽位 + 继续上次），首版只渲染 1 个槽位 | e2e 4/5 |
| `2108da8` | 开始页 e2e 选择器修正 | e2e |
| `98bd2b8` | 开始页 5 槽位、槽位当前章、删除清理、最近练习记录 | e2e 5/5 |
| `da4094c` | 继续上次接真实最近练习 | e2e |
| `69d6229` | 列表清空/复制到新列表/覆盖追加 API | tsc |
| `4d32983` | 列表管理 UI：清空、加入新列表、覆盖追加入口 | 98 单测 |
| `84c6d8b` | 列表管理覆盖追加/复制/清空 e2e | e2e |
| `ada786e` | 列表管理接入章节长度设置 | 98 单测 |
| `9c5534b` | 覆盖追加内置 AI 提示词；公共 `copyText` | 99 单测 |
| `968b0e3` | **修复 v7→v8 迁移 e2e**：Dexie v7 对应 IndexedDB 版本 70；补全 v7 schema；移除 fixme | 迁移 e2e 通过 |
| `94b4c8d` | TIPA 短输入→Unicode 渲染；87 条映射；接入 `MarkdownRenderer` | 104 单测 |
| `b04e8c4` | 全量重练不计入 `practiceCount` | 104 单测 |
| `6c0075c` | `@tipa` 代码块作为练习 token；代码块渲染 Unicode+源码；`word` 改 ` · ` 分隔 | 107 单测 + TIPA e2e |
| `254367e` | TIPA 输入层：大小写敏感、跳过朗读 | 108 单测 + e2e |
| `c5f9012` | `@tipa` 块任意非 `#` 行作 token；`MarkdownWordMeta.isTipa` 来源标记；`\textipa{}` 外壳渲染；AI 提示禁止已渲染串 | 109 单测 + 2 TIPA e2e |
| `70ebe46` | 列表管理操作收进「更多操作」菜单 | 109 单测 + e2e |
| `e3a55fc` | **修复**全量重练按钮仅在列表/MD 显示；新增可见性 e2e | 109 单测 + e2e |

## 2. 功能清单

### 6.0 翻译与 `\`

- 大词翻译与音标同行；官方释义只取第一项；
- `@word:sense;` 规则：unit 级、大小写不敏感、`\@` 转义、空译文/仅规则；
- 代码块 fence-aware，代码块含 `//` 但缺末尾 `//` 时导入警告但继续；
- 移除 `\` 跳过语音，保留 10s 兜底。

### 6.1 列表统一模型

- `wordLists.kind/sourceId`；`wordListItems.tokens/order/kind/markdown`；
- Dexie v8：`migrationBackups`；旧词单补 `tokens/order/kind`；旧 MD 列表/单元复制为新列表/条目；
- 迁移 e2e 已通过（v7=70 → v8=80，备份包含旧数据）；
- 阅读捕获写新列表/条目。

### 6.2 章节、周期、进度

- `buildListChapters(items, chapterLength, completedPractices, ignoreProficiency)`；
- 过滤 `shouldIncludeWord` 后按长度切章，保证每章尽量满 N；
- `chapterLengthAtom` 默认 20，列表管理可调；
- `listPageMemory` / `mdPageMemory` 按列表记当前章；
- `DictChapterButton` 显示列表/MD 章节；
- 全量重练：无视熟练度重生成，不计入 `practiceCount`，仅列表/MD 显示。

### 6.3 开始页与列表管理

- 开始页：3 固定卡（从 Markdown 开始 / 长文本 / 阅读）+ 5 列表槽位 + 独立「继续上次」；
- 槽位绑定/解绑/多槽同列表/列表删除自动清理/槽位显示当前章；
- 列表管理：清空（保留列表与次数）、复制到新列表、覆盖追加（MD/JSON、大小写敏感、只覆盖 `content/data/markdown`、保留 level）、章节长度、更多菜单。

### 6.4 TIPA

- `@tipa`/`tipa` 代码块：每行一个 token，忽略空行/`#`；`tipaIndexes` 标记来源；
- 代码块渲染：含 `\textipa{}` 用 `renderTipa`，裸短输入用 `convertTipaInner`；显示 Unicode + 源码；
- 输入层：`MarkdownWordMeta.isTipa` 来源标记；大小写敏感（`N`/`n` 不同）；跳过朗读；
- 单字母 `N`/`T`/`S` 也能被正确标记；
- AI 提示要求输出未渲染 TIPA 源，不输出已渲染 Unicode。

## 3. 污染期复核（重点）

对话中有一段低熵重复，产生过重复/不准确的回答。逐条复核提交后，结论如下：

1. `861ed0c` 的提交信息与内容不符：只提交了 `ReadingPanel` 的 import 改动，**全量重练按钮可见性并未修复**；已在 `e3a55fc` 修复并补 e2e。
2. `34a0daf` 首版 `StartPanel` 只渲染 1 个槽位（`SLOT_IDS.slice(0,1)`）；`98bd2b8` 已改为 `SLOT_IDS.map`，当前确认 5 个槽位。
3. `b1472d9` 夹带 `src/resources/dictionary.ts` 的缩进修正（1 行，无功能影响），可保留。
4. 迁移 e2e 之前长期 `fixme` 的根因是**版本号**：Dexie `version(7)` 对应 IndexedDB `70`，种子库用 `7` 会被 Dexie 判定为不兼容并重建，旧表变空；`968b0e3` 改为 `70` + 完整 v7 schema 后通过。
5. `94b4c8d` 的 `renderTipa` 只处理 `\textipa{}` 外壳，代码块裸短输入不会转换；`6c0075c` 拆出 `convertTipaInner` 修复。
6. `254367e` 的 `isTipaToken` 用“含 `\`”判断，单字母 `N`/`T` 会漏判；`c5f9012` 改为 `MarkdownWordMeta.isTipa` 来源标记修复。
7. 本统计只以提交和测试为准，不采用污染期的口头描述。

## 4. 测试与验证

- `tsc`：0
- 单测：**109/109**
- `yarn build`：通过
- 已跑相关 e2e：
  - `tipa-practice` 2/2
  - `list-practice-visibility` 1/1
  - `list-management` 1/1
  - `md-list-migration` 1/1
  - `markdown-practice` 5/5
- 全量 e2e 尚未在本次收尾中完整跑完。

## 5. 已知限制 / 待办

1. 旧 `markdownLists` / `markdownUnits` 保留只读，下个大版本删除；
2. 词库（词典）章节长度仍用 `CHAPTER_LENGTH` 20，全局章节长度目前只对列表/MD 生效；
3. 开始页左侧仍是原功能 Tab（开始/长文本/列表管理/提示词/阅读），未按最终设计拆成独立子页；
4. 删除当前条目后自动定位下一条未做（“当前条目”语义未定）；
5. TIPA 的 per-token 释义不做，统一走单元末尾 `//`；`@` 规则对含 `:` 的 token 不适用；
6. `@tipa` 仍是显式语言名，不放开到所有代码块；
7. 覆盖追加只匹配新格式 `word`（` · ` 分隔）；旧 `&` 数据不参与匹配；
8. 全量 e2e/回归测试需要补跑。

## 6. 下一步

1. 更新手册 v2.38 与变更记录；
2. 全量 e2e 回归；
3. 列表中心最终 UI 拆分（左侧栏）；
4. 词库章节长度统一；
5. 删除当前条目自动定位；
6. TIPA 文档/示例。
