# 开发工作树与端口约定

> 2026-12-06 起，Phase 7 及后续改动在独立工作树进行，主分支保持冻结。

## 目录

| 用途 | 路径 | 分支 | 端口 |
| --- | --- | --- | --- |
| 主分支（冻结） | `/root/11111111/qwerty-learner-master` | `master` | 5173 |
| 开发分支 | `/root/11111111/qwerty-learner-dev` | `dev` | 5174 |

两个工作树各自有独立的 `node_modules`，源码不共用；Vite 的 HMR 只监听各自目录。

## 启动

```bash
# 主分支（已运行）
cd /root/11111111/qwerty-learner-master
yarn dev --port 5173 --strictPort

# 开发分支
cd /root/11111111/qwerty-learner-dev
yarn dev --port 5174 --strictPort
```

## 测试

```bash
cd /root/11111111/qwerty-learner-dev
E2E_LOCAL=1 E2E_BASE_URL=http://127.0.0.1:5174 ./node_modules/.bin/playwright test tests/e2e --project=chromium --reporter=list --workers=1
```

## 合并

正式敲定后，在 master 工作树合并：

```bash
cd /root/11111111/qwerty-learner-master
git checkout master
git merge --no-ff dev
```