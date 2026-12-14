# Phase 5：撤销面板键盘化、最近正确 → 列表、提示词动态化

> 状态：**已实现**（2026-12-04）。
> 基线：`master` = `5357b3f`（tag `v4` 之后的 Phase A/B + 响应式修复）。
> 本轮只做 MD；typing 的同类能力后续再整理。

---

## 1. 已确认的决策

| 项           | 决策                                                                              |
| ------------ | --------------------------------------------------------------------------------- |
| 撤销确认     | **沿用验证后删除**：跳到该词验证，答对删除、答错保留                              |
| 本轮范围     | **MD only**；typing 后续                                                          |
| 最近正确     | **最近 5 个零错误完成**的词                                                       |
| 最近正确位置 | **同一个面板的第二个区域**，不新开浮层                                            |
| 正确词目标   | `list add` 可选列表，默认与错题本一致                                             |
| 错题本目标   | `list rm` = 唯一错题本 `list errbook`（现有 `mdMistakeTargetListAtom`）           |
| 切换错题本   | **清空 errbook_rm 候选队列**（避免删除到旧/新错题本的不确定情况）                 |
| 提示词存储   | **动态加载**：`public/prompts/*.txt` + `index.json`，运行时 fetch，不需要重新构建 |
| 提示词格式   | 每个 txt 自带 frontmatter，index 只列文件                                         |
| 键盘确认     | `Enter` 与方向键确认等价                                                          |

---

## 2. 面板布局

```text
┌──────────────────────────────┐
│ quick            加入         │  ← 最近正确（最多 5；越靠下越新）
│ fox              加入         │
│ …                            │
├──────────────────────────────┤  ← 分隔线 = 键盘焦点起点
│ abandoned        撤销         │  ← 最近错题（最多 5；越靠上越新）
│ contributed      撤销         │
│ …                            │
├──────────────────────────────┤
│ [蓝色：加入目标] [红色：错题本] │
└──────────────────────────────┘
```

- **加入区**：显示最近 5 个零错误完成词，**最新在最下面**（紧贴分隔线）；
- **撤销区**：显示最近 5 个错题，**最新在最上面**（紧贴分隔线）；
- **分隔线是起点**：两个区域都从最靠近分隔线的一条开始选；
- 底部两个**彩色选择框**（不显示文字标签，更小更窄）：
  - 蓝色 = 正确词「加入」的目标列表；默认跟随红色（错题本），用户可改；
  - 红色 = 错题本目标；新错题写这里。
- 面板固定右下角；内容超高时面板内部滚动，分隔线和底部选择保持可见。

---

## 3. 键盘状态机

### 3.1 选中顺序

- 无选中时：
  - `↑` → 进入**加入区**，选中**最靠下**的一条（最近正确）；
  - `↓` → 进入**撤销区**，选中**最靠上**的一条（最近错题）。
- 加入区选中：
  - `↑` → 上移一条；已经在最上面再按 → **关闭焦点**；
  - 关闭后再按 `↑` → 重新进入加入区，选最靠下；
  - `↓` / `Enter` → **确认加入**当前词。
- 撤销区选中：
  - `↓` → 下移一条；已经在最下面再按 → **关闭焦点**；
  - 关闭后再按 `↓` → 重新进入撤销区，选最靠上；
  - `↑` / `Enter` → **确认撤销**当前词。

> 对应「第六下关闭、第七下展开」：候选最多 5 条，第 6 次同方向越界关闭，第 7 次重新展开。

### 3.2 其他规则

- 输入其他字符 / 鼠标点击 → 关闭焦点，继续正常打字；
- 验证中禁用键盘选择；
- `Ctrl+Shift+Arrow` 的上一词/下一词不受影响；
- 无选中时 `Enter` 保持原有「开始/暂停」；有选中时 `Enter` 只做确认，不触发暂停；
- 键盘事件用捕获阶段，选中/展开时对方向键和 Enter `preventDefault`，避免页面滚动；
- 面板高亮当前行，底部提示 `↑/↓ 选择 · Enter 确认`；
- 某个区为空时，对应方向键不进入（不产生空选中）。

---

## 4. 动作

### 4.1 加入（正确词 → 列表）

- 数据：`mdRecentCorrectAtom`，最多 5 条：`{ word, index, unitSource, boldIndex, time }`；
- 记录时机：MD 词 `isFinished` 且 `wrongCount === 0` 且存在 `markdown` meta（验证分支不记录）；
- 内容：`buildSinglePracticeWordSource(unitSource, boldIndex)` → 单元上下文、目标词加粗；
- 写入：`captureMistakeContent({ listId: addTarget, word, content, source: '最近正确', documentId: mdPractice.listId })`；
  - `addTarget = mdCorrectTargetListAtom ?? mdMistakeTargetListAtom`（0 → 错题本）；
  - 条目在列表里标记为「最近正确」，默认按错题处理；
  - 不写 wordRecords、不计活跃等级；
- 加入成功后从 `mdRecentCorrectAtom` 移除该条，关闭焦点，提示「已加入…」。

### 4.2 撤销（错题 → 验证删除）

- 候选：`mdRecentMistakesAtom`（现有）；
- 确认：调用现有 `startVerify(item)`（跳词 + `mdVerifyNonce` 重置 + 验证）；
- 答对删除该条；答错保留并回原位；
- 关闭键盘焦点。

### 4.3 切换错题本

- `list rm` 改变时：
  - 更新 `mdMistakeTargetListAtom`；
  - **清空 `mdRecentMistakesAtom`**（errbook_rm 候选队列）；
  - 关闭键盘焦点（避免继续操作旧候选）；
- `list add` 改变时：不清空正确候选；只影响后续加入的目标；
- `mdCorrectTargetListAtom` 用 `null` 表示「跟随错题本」；选择「默认（同错题本）」时恢复跟随。

---

## 5. 数据与文件

| 文件                                                              | 改动                                                      |
| ----------------------------------------------------------------- | --------------------------------------------------------- | ------- |
| `src/store/index.ts`                                              | `mdRecentCorrectAtom`、`mdCorrectTargetListAtom`（`number | null`） |
| `src/pages/Typing/components/MdMistakePanel/index.tsx`            | 双区域布局、list add/rm、键盘状态机、加入/撤销            |
| `src/pages/Typing/components/WordPanel/components/Word/index.tsx` | 零错误完成时写入最近正确队列                              |
| `src/utils/db/word-list.ts`                                       | 复用 `captureMistakeContent`，来源「最近正确」            |
| `src/pages/Center/prompts.ts`                                     | 改为动态 loader/parser                                    |
| `src/pages/Center/components/PromptLibraryPanel.tsx`              | `usePrompts` 加载状态/错误态                              |
| `public/prompts/*.txt`                                            | 每个提示词一个 txt（frontmatter + 正文）                  |
| `public/prompts/index.json`                                       | 文件清单（只列文件名）                                    |
| `scripts/update-prompt-index.mjs`（可选）                         | 扫描目录生成 index.json                                   |
| tests                                                             | 键盘状态机单测 + MD 双区域 e2e + 提示词动态加载 e2e       |

---

## 6. 提示词动态化

### 6.1 目录/格式

`public/prompts/`：

```text
public/prompts/
  index.json
  word-list-md.txt
  article-md.txt
  ...
```

每个 txt：

```txt
---
title: 单词表 → Markdown 单元练习
description: 把单词表变成可直接导入的 md 单元。
tags: Markdown, 单词表
order: 10
---
你是一位英语学习助手……
【在这里粘贴单词表】
```

`index.json`：

```json
{ "prompts": ["word-list-md.txt", "article-md.txt"] }
```

### 6.2 运行时加载

- `PromptLibraryPanel` 挂载时 fetch `${import.meta.env.BASE_URL}prompts/index.json`；
- 按 index 逐个 fetch txt，解析 frontmatter；
- 按 `order`（缺失时按文件名）排序；
- 任一文件失败：显示错误提示，保留已加载的提示词；不阻塞其他提示词；
- 复制逻辑不变。

### 6.3 增删提示词

- 新增：加 txt + 在 index.json 加一行文件名（或运行 `scripts/update-prompt-index.mjs`）；
- 删除：删 txt + 从 index.json 删一行；
- **不需要改代码、不需要重新构建**（生产环境把 public/prompts 一起部署；改静态文件即可生效）。

### 6.4 测试

- 单测：用 Node 读取 `public/prompts/index.json` 与各 txt，校验 frontmatter、标题、正文、【占位符】与格式标记（`**`、`//`、`---`）；
- e2e：提示词库显示、复制；新增一个临时 txt/index 条目？不修改仓库数据，改为校验现有条目；动态加载失败态可选。

---

## 7. 实施顺序

1. 数据/atom + 最近正确记录；
2. 面板双区域 UI + list add/rm + 切换清空；
3. 键盘状态机（纯函数 + hook）+ 面板接入；
4. 加入/撤销动作 + 测试；
5. 提示词 txt 迁移 + 动态 loader + 单测/e2e；
6. 全量回归。

## 8. 验收

- MD 面板：`↑/↓/Enter` 按状态机工作；第 6 次越界关闭、第 7 次展开；
- 加入区从最靠下开始、撤销区从最靠上开始；
- 切换 `list rm` 清空撤销候选；`list add` 默认跟随错题本；
- 正确词加入不写 wordRecords、不改等级；
- 提示词新增/删除只动 `public/prompts`；
- `tsc`/build/unit/e2e/eslint 全绿。

---

## 9. 实现记录（2026-12-04）

- 面板：`MdMistakePanel` 双区域 + `list add` / `list rm`；键盘状态机抽成 `keyboard.ts` 纯函数，单测覆盖 `tests/unit/panel-keyboard.spec.ts`；
- 最近正确：`mdRecentCorrectAtom`；Word 零错误完成时写入；
- `mdCorrectTargetListAtom` 的 `null` = 跟随错题本；`list rm` 切换清空 `mdRecentMistakesAtom`；
- 提示词：`public/prompts/*.txt` + `public/prompts/index.json`；`prompt-loader.ts` 运行时 fetch；`prompts.ts` 只保留 parser；单测读文件校验；
- e2e：`md-panel-keyboard.spec.ts`（加入/撤销/切换清空），提示词 e2e 保持；
- 结果：tsc 0、build 通过、单测 77、e2e 60、eslint 0 error。
