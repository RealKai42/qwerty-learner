export type PromptItem = {
  id: string
  title: string
  description: string
  tags: string[]
  /** 完整提示词，里面的【...】是给用户的占位符 */
  prompt: string
}

const WORD_LIST_TO_MD = `你是英语学习助手。我会给你一份单词表（可能带释义）。请把每个单词做成一个 Markdown 练习单元，严格遵守下面的格式，不要输出任何解释，也不要用代码块包裹：

---
**word** — 释义
---

要求：
1. 每个单词一个单元，单元之间用单独一行 --- 分隔；
2. 单词必须用 ** 包裹，并且只包裹单词本身；
3. 释义放在破折号后面，作为上下文（不会被输入）；
4. 如果单词有多个词性，只保留最常用的 1-2 个中文释义；
5. 保持我提供的顺序，不要增删单词。

我的单词表：
【在这里粘贴单词表，每行一个】`

const ARTICLE_TO_MD = `你是英语学习助手。我会给你一段英文文章。请把它转换成适合打字练习的 Markdown，严格遵守：

1. 按句切分，每句一个单元，单元之间用单独一行 --- 分隔；
2. 每行只放一句英文原文；不要改动拼写和标点；
3. 挑出 3-8 个值得练习的生词或表达，用 ** 包裹（只包住词本身，不要包整句）；
4. 每个单元下面加一行以 // 开头的译文；
5. 不要加标题、列表、代码块或额外解释。

输出示例：
---
The quick brown fox **jumps** over the lazy dog.
// 敏捷的棕色狐狸跃过那只懒狗。
---

我的文章：
【在这里粘贴文章】`

const MISTAKES_PROJECTION = `你是英语学习助手。我会给你两份材料：
A. 我的错词表（每行一个单词）；
B. 一篇英文文章（或一个文章主题）。

请写一篇 150-250 词的英文短文（如果给了文章，就改写成难度相近的版本），必须自然包含 A 中的每一个单词，并遵守：

1. 每个错词都用 ** 包裹（只包单词本身）；
2. 每句一行，每句下面加一行以 // 开头的中文译文；
3. 句子长度控制在 8-20 词，难度接近 B；
4. 最后单独加一行「覆盖检查：」，逐一确认 A 中每个单词是否出现，没有出现的请补写一句；
5. 不要输出代码块或多余解释。

错词表：
【粘贴从列表导出的单词，每行一个】

文章 / 主题：
【粘贴文章，或写一个主题，例如：a business meeting】`

const TEXT_WITH_TRANSLATION = `请把下面这段英文按句拆开，输出格式：

- 每行一句英文原文；
- 下一行是该句的中文翻译，以 // 开头；
- 不要改动英文原文的拼写和标点；
- 不要输出任何解释，也不要用代码块包裹。

原文：
【粘贴要练习的英文文本】`

const MISTAKES_SENTENCES = `你是英语学习助手。请用下面这些单词，每个词写一个 10-15 词的英文例句，并附中文翻译：

- 单词用 ** 包裹；
- 每句一行，译文写在下一行，以 // 开头；
- 例句难度保持接近四六级；
- 不要输出解释或代码块。

单词：
【粘贴单词，每行一个】`

export const PROMPTS: PromptItem[] = [
  {
    id: 'word-list-md',
    title: '单词表 → Markdown 单元练习',
    description: '把单词表变成可直接导入的 md 单元，每词一个单元并附释义。',
    tags: ['Markdown', '单词表'],
    prompt: WORD_LIST_TO_MD,
  },
  {
    id: 'article-md',
    title: '文章 → Markdown 单元练习（带译文）',
    description: '按句拆分文章，标出重点词，并附逐句译文。',
    tags: ['Markdown', '文章', '译文'],
    prompt: ARTICLE_TO_MD,
  },
  {
    id: 'mistakes-projection',
    title: '错题本 → 投影到指定文章',
    description: '把导出的错词全部自然融进一篇（或改写后的）文章，并检查覆盖。',
    tags: ['错题本', '文章'],
    prompt: MISTAKES_PROJECTION,
  },
  {
    id: 'text-translation',
    title: '任意文本 → 长文本 + 逐句译文',
    description: '输出「每行一句 + // 译文」的格式，直接粘贴进长文本练习。',
    tags: ['长文本', '译文'],
    prompt: TEXT_WITH_TRANSLATION,
  },
  {
    id: 'mistakes-sentences',
    title: '错词 → 例句 + 译文',
    description: '每个错词写一个例句并附译文，适合做句子级练习。',
    tags: ['错题本', '例句'],
    prompt: MISTAKES_SENTENCES,
  },
]
