# 更新日志

网页是 `/changelog/`（中文）和 `/changelog/en/`（英文），构建时由 `scripts/changelogPage.js` 从这个文件夹生成。

## 加一条更新

上线用户看得到的改动时，在 `entries.json` 的最上面加一行：

```json
{"date": "2026-12-30", "level": "major", "zh": ["标题", "一两句说明"], "en": ["Title", "One or two sentences"], "refs": [1288], "by": ["GitHub 账号"], "dictionaries": 37},
```

- `date`：合并到 master 的那一天，按北京时间。新的在上面。
- `level`：很大的更新写 `milestone`，一般的功能和一批词典写 `major`，小改动不写。
- `refs`：PR 编号；没有 PR 就写提交号的前 8 位。
- `by`：作者以外的贡献者。没有就不写。第一次出现的人，也加到 `years.json` 那一年的 `people` 里。
- `dictionaries`：这一条新增了几本词典。词库页底部的「最近新增」用的是最近一个有它的条目，同一个 PR 的几条会加在一起。
- 只写用户感觉得到的变化，不写内部改动。

写错了格式，构建会停下来，说明是哪一条。

## 新的一年

`years.json` 里的 `years` 是每年的介绍、截图和新加入的人，没写也能显示。`screens` 是开场的旧页面，截图放在 `public/changelog/`，大小是 1600×1000。

开场用的衬线字体只含 `serif-letters.txt` 里的字。加了别的字，要重新裁剪 `public/changelog/` 里的三个字体文件（Newsreader 和 Noto Serif SC），再更新这个清单。
