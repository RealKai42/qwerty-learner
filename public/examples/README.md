# 例句

每个文件对应 `public/dicts` 里的一本词典，按单词查找例句。文件地址写在 `src/resources/dictionary.ts` 的 `exampleUrl` 里。

| 字段      | 含义                                                          |
| --------- | ------------------------------------------------------------- |
| `en`      | 英文句子                                                      |
| `zh`      | 中文翻译                                                      |
| `form`    | 单词在句子里的写法（小写）。和单词本身一样时不写              |
| `tatoeba` | 句子的出处。没有这一项的句子由 AI 生成，页面上会标「AI 生成」 |

## 来源和许可

有 `tatoeba` 的句子来自 [Tatoeba](https://tatoeba.org)，按 [CC BY 2.0 FR](https://creativecommons.org/licenses/by/2.0/fr/) 使用。`id`、`author` 是英文句子的编号和作者，`zhId`、`zhAuthor` 是中文翻译的编号和作者，原句在 `https://tatoeba.org/sentences/show/编号`。标有 `edited` 的句子改动过，例如繁体转为简体、修改译文。

修改有出处的句子时，请保留 `tatoeba`，并加上 `"edited": true`。整句重写时，请删除 `tatoeba`。

改完后运行 `yarn check:dicts` 检查。
