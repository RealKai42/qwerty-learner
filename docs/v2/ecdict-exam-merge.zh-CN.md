# ECDICT 考试标签词合并

## 数据版本

- 来源：`skywind3000/ECDICT` master
- commit：`39cfb9672c0906b63569e0453c2e6abfb9ab182a`
- commit 日期：2026-11-02
- 下载日期：2026-12-10 UTC
- 文件：`/root/11111111/ecdict.csv`
- 大小：66,009,548 bytes
- 数据行：770,611
- SHA-256：`d1ecbdf9ee2b920afb6f430ca6b6bb9f559588cf0dff86e04bd255f9390843cc`
- License：MIT

下载方式：

```text
https://ghfast.top/https://raw.githubusercontent.com/skywind3000/ECDICT/master/ecdict.csv
```

## 合并范围

只合入带考试标签且有中文 `translation` 的词：

```text
zk gk cet4 cet6 ky ielts toefl gre
```

使用字段：

```text
translation
```

不使用英文 `definition` 作为中文释义。

## 结果

```text
ECDICT 数据行：770,611
带考试标签行：14,942
其中已有全局词条：14,635
实际新增：307
合并后全局词条：62,773
```

## 处理规则

- headword 统一小写；
- 仅补充全局词典中不存在的词；
- 不覆盖已有中文释义；
- `translation` 中的 `\n` 字面量和真实换行统一拆成多行；
- 过滤没有中文的行。

## 复现

```bash
node scripts/merge-ecdict-exam-words.mjs
node scripts/merge-ecdict-exam-words.mjs --apply
```

## 当前全局词典

```text
public/dicts/global-dictionary.json
62,773 条中文词条
```

## 后续

优先考虑：

1. `frq > 0` 的通用词；
2. `collins` / `oxford` 词；
3. 排除词缀、古语、非英文 headword 后再扩大范围；
4. 不要把 734k 低筛选 ECDICT 词直接塞入主词典。