# 默认列表数据来源

## CET4 例句与翻译（`public/defaults/cet4.md`）

- 单词与中文释义：来自原版 `public/dicts/CET4_T.json`；
- 英文例句与中文翻译：优先使用 Tatoeba 中英句对；
- 部分缺失例句：使用项目现有 `4000_Essential_English_Words-sentence.json`，中文由 MyMemory 免费翻译接口补充；
- 仍缺少例句的词：使用 ECDICT 的英文释义作为说明性文本，中文使用 CET4 原释义；
- 少量词使用人工补充例句。

## 第三方数据

### Tatoeba

- 句对来自 Tatoeba；
- 使用 Tatoeba 句子需遵守其许可证与署名要求；
- 本项目使用的数据版本为 Tatoeba 中英句对导出（`tatoeba-sentence-pairs-in-mandarin-chinese-english`）。

### ECDICT

- ECDICT 词典数据采用 MIT License；
- 本项目仅使用其英文释义作为少量缺失例句的补充；
- 需要保留 ECDICT 的版权与 MIT 许可声明。

### MyMemory

- 部分例句中文由 MyMemory 免费翻译 API 生成；
- 机器翻译结果仅作为默认内容辅助，可能存在误差；
- 使用者应遵守 MyMemory 的服务条款。

### 4000 Essential English Words

- 部分英文例句来自项目现有 `public/dicts/4000_Essential_English_Words-sentence.json`；
- 上游数据的许可证需在再分发前自行核对。

## 使用建议

这些内容用于默认练习列表，不作为权威词典数据。  
如果再次分发或商用，请保留来源说明，并核对各上游数据集的许可证。
## 朗读格式

CET4 默认列表不使用「独立目标词行 + 例句」的结构，避免朗读时先读目标词、再读一遍例句中的同一个词。

- 例句包含目标词时，目标词直接内联加粗；
- 例句不包含目标词时，使用 `**word**: example` 形式；
- 每个单元只出现一个练习 token，朗读不会重复目标词。
## CET4 难度控制

- Tatoeba 例句按「CET4 词表 + common5000 + 基础功能词」覆盖率过滤，覆盖率低于 75% 的句子不采用；
- 优先选择短句；
- 缺少合适例句时使用 `4000 Essential English Words` 的简单句；
- 仍缺少的词使用简单模板句，保证不超过 CET4 阅读难度。
