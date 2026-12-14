# Phase 6.1：列表成为唯一练习数据源（模型与迁移）

> 状态：方案已确认，待实现。
> 基线：`master` = `f8642b9`；tag `v5` 指向 `96f1af9`。
> 后续：6.2 章节/周期/进度；6.3 列表中心管理/覆盖/AI；6.4 TIPA。

---

## 1. 已确认的决策

| 项       | 决策                                                                 |
| -------- | -------------------------------------------------------------------- |
| MD 数据  | MD 不再维护 `markdownUnits` / `markdownPractice`；unit 变成列表条目  |
| 底层主键 | **item.id**，不是拼接串                                              |
| token    | `tokens: string[]` 存真实 token                                      |
| 显示名   | `word = tokens.join('&')`，只用于总览/搜索/AI 展示                   |
| 旧数据   | 词单旧条目迁移到 id；MD 单元生成新 id                                |
| lv       | unit 级；MD 一个 unit 一个 lv                                        |
| 章节长度 | 全局设置，默认 20；生成时按未忽略条目凑满 20                         |
| 周期忽略 | 复用 `LEVEL_CYCLES` / `shouldIncludeWord(stats, completedPractices)` |
| 进度     | 按 **列表 + 章节** 持久化，不存当前条目                              |
| 清空     | 只清条目，保留列表；二次确认                                         |
| 覆盖追加 | 列表中心；任意列表；只覆盖 `content/data`；保留 level                |
| 覆盖匹配 | 词单按 word 精确、大小写敏感；MD 按 tokens（后续）                   |
| AI 输出  | MD；一个提示词                                                       |
| TIPA     | 后置；用 87 行 Unicode 表，token 只打 Input B                        |

---

## 2. 统一模型

### 2.1 列表 `wordLists`

- `id`、`name`、`kind`（`word` / `markdown`）、`createdAt`；
- 章节长度、周期、进度等练习配置不写死在列表里：章节长度全局，进度按列表+章节持久化。

### 2.2 条目 `wordListItems`

| 字段                              | 含义                                                                                  |
| --------------------------------- | ------------------------------------------------------------------------------------- |
| `id`                              | 稳定主键（旧词单保留原 id；MD 单元生成新 id）                                         |
| `listId`                          | 所属列表                                                                              |
| `word`                            | 显示名；MD = `tokens.join('&')`，词单 = 单词                                          |
| `tokens`                          | 真实 token 数组；词单 `[word]`，MD = 单元加粗词                                       |
| `content`                         | 上下文；词单 = 例句；MD = 完整 `source`                                               |
| `data`                            | 词单 = `trans/phonetic`；MD = 解析后的 `translation/redirects`（source 仍在 content） |
| `kind`                            | `word` / `text` / `markdown`                                                          |
| `order`                           | 列表内顺序（章节按它切）                                                              |
| `level/streak/correctCount/rusty` | 熟练度与周期状态（unit 级）                                                           |
| `createTime`                      | 创建时间                                                                              |
| `mistake`                         | 手动加入/错题的来源信息（保留）                                                       |

### 2.3 词单条目的迁移

- 旧 `wordListItems` 已有 `id`，保留；
- `tokens = [word]`；
- `content` / `data` / `kind` / `level` 等原样保留；
- 删除/等级/覆盖逐步从「按 word」改为「按 id」，word 仍保留给显示/搜索/AI。

### 2.4 MD 条目的生成

- `tokens = extractPracticeWords(source).words`；
- `word = tokens.join('&')`；
- `content = source`（完整保留 MD 原文、bold、代码块、`//` 译文、`@` 规则）；
- `data = parseUnitTranslation(source)` 的 `translation + redirects`（可重新从 content 推导；存一份便于列表总览/覆盖）；
- `kind = 'markdown'`；
- `order` = 原 unit 的 `index`；
- `level/streak/...` 默认 0 / 0 / false；
- `id` = 新生成，迁移后保持不变。

---

## 3. 迁移

### 3.1 备份

- Dexie 升级前导出旧表：`wordLists`、`wordListItems`、`markdownLists`、`markdownUnits`；
- 写入一个 `migrationBackup` 表或用户可下载的 JSON，迁移失败可回滚；
- 备份保留最近一次，不无限增长。

### 3.2 映射

```text
markdownLists ──> wordLists (kind='markdown')
markdownUnits ──> wordListItems (kind='markdown', content=source, tokens=..., word=tokens.join('&'))
```

- 保留原列表名称、创建时间；
- 保留原 unit 顺序；
- 保留 `mdPageMemory` 里的当前章节，迁移到「列表+章节」进度；
- 保留 `markdownPractice` 当前列表/章节的等价状态；
- 旧表暂时保留只读，确认无回归后再删除。

### 3.3 进度迁移

- `mdPageMemory[listId]` → 新进度表的当前章节；
- 词单的 `currentChapter` 同理；
- 章节长度用全局 20（迁移时不重排旧章节，保留原 currentChapter）。

---

## 4. 练习读取

### 4.1 词单练习

- 仍读 `wordListItems`；章节按 `order` + 章节长度切；
- 条目 id/level/rusty 不变；`tokens=[word]`。

### 4.2 MD 练习

- MD 列表 = `kind='markdown'` 的 `wordLists`；
- 章节内的条目 = 单元；`source` → `buildMarkdownWords`；
- `parseUnitTranslation` 仍从 `content` 解析译文/规则；
- 翻译行、`@`、大词、音标、查词、拖选、等句、面板、默写全部复用现有逻辑；
- `mdPageMemory` 由新进度替代。

### 4.3 列表管理总览

- MD 条目：`word`（如 `quick · fox`）+ 译文/上下文副标题 + Lv + 生疏标记；
- 词单条目：word + 释义/例句；
- 删除/等级按 `id`；
- 旧的按 word 去重/删除保留兼容，但优先 id。

---

## 5. 章节 / 周期 / 进度（6.2 预留接口）

- 章节长度全局设置，默认 20；
- 生成章节：按 `order` 扫描条目 → `shouldIncludeWord(entry, list.completedPractices)` 过滤 → 取前 N 个；
- 不足 N 时就是最后一章，不跨列表借词；
- 进度按 `listId + chapter` 持久化；重新进入从该章开头开始；
- 清空列表保留 `completedPractices`，当前章节归零（待确认）。

---

## 6. 列表中心 / 覆盖 / AI（6.3 预留接口）

- lv 编辑、删除当前条目并自动下一个、加入新列表、清空列表、覆盖追加；
- 删除/等级/覆盖按 id；词单覆盖按 word（大小写敏感）；MD 覆盖按 tokens；
- 只覆盖 `content/data`，保留 `level/streak/rusty`；
- 一个 AI 提示词，输出 MD；导入后按上述规则覆盖；
- 多标签页提示刷新。

---

## 7. 测试

- 迁移：词单旧 id 保留、MD 单元生成 id、source/tokens/word/data 正确、进度迁移；
- MD 练习：翻译/`@`/代码块/查词/拖选/等句/面板/默写不回归；
- 列表总览：MD 条目显示 `quick · fox`、删除/等级按 id；
- 章节/周期/进度（6.2）；
- 列表中心/覆盖（6.3）；
- TIPA（6.4）。

---

## 8. 实施顺序

1. 扩展 `IWordListItem`：`tokens` / `order` / 进度所需字段；
2. `wordLists` 增加 `kind`；
3. Dexie 升级 + 迁移 + 备份；
4. MD 列表读路径改为列表条目；
5. 列表管理总览显示 MD 条目；
6. 单测 + e2e；
7. 6.2 / 6.3 / 6.4。

---

## 9. 已确认结论（2026-12-05）

1. 清空列表保留 `practiceCount`（原 `completedPractices`），当前章节归零；
2. 是：MD 的 `data` 只存 `translation + redirects`，源码只放 `content`；
3. 是：`shouldIncludeWord` 的 `completedPractices` 是列表级，每完成一次列表练习 +1；
4. 旧 `markdownUnits` / `markdownLists` 迁移后保留只读，下个大版本删除。

## 10. 实现状态

- v8 迁移已实现，迁移 e2e 通过（Dexie v7 对应 IndexedDB 版本 **70**，种子库必须用 70 + 完整 v7 schema，否则 Dexie 会重建数据库）；
- 详细提交统计、污染期复核与已知限制见 [phase6-implementation-status](./phase6-implementation-status.zh-CN.md)。
