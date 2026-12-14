# 原版词典空释义修补报告

## 结果

- 修补文件：20 个
- 原字符串 `trans` 转数组：9,112 条
- 代码块内已有但应用未识别的释义：已恢复
- 原空释义通过文件级覆盖补全：79 条
- 原空释义通过跨词典同名兜底：55 条
- 修补后仍为空：652 条
- 原始空释义：9,898 条

审计命令：

```bash
node scripts/audit-dictionaries.mjs
```

修补命令：

```bash
node scripts/repair-dictionaries.mjs --apply
```

## 使用的来源

1. `public/dicts/translation-overrides.json`
   - 之前维护的词典覆盖表；
   - 只填充空释义，不覆盖已有释义。
2. 全部原版词典的跨词典同名索引
   - 只做精确同名兜底；
   - 不跨词形、不猜词义。

当前环境没有可用的 ECDICT 原始 CSV，外网 raw.githubusercontent.com 不可达，因此本轮没有引入新的外部词典文件。

## 剩余 652 条

主要不是遗漏的普通英语词，而是：

- `JapaneseKatakana.json`：280 条假名练习串；
- `JapaneseHiragana.json`：280 条假名练习串；
- `TOEIC.json`：44 条拼写异常/重复条目；
- `Oxford5000.json`：39 条带序号或异常的 headword；
- 其余零散的多词、带函数括号、拼写变体条目。

这些条目没有可靠的中文词典释义，未用占位符或机器翻译强行填充。

## 数据安全

修改前备份：

```text
/root/11111111/dicts-backup/public-dicts-before-repair-20261210.tar.gz
```

本轮只修改 `public/dicts/*.json`，没有修改 `translation-overrides.json`。

## 验证

- `tsc` 0
- `build` 成功
- 词典加载 / smoke e2e 12/12