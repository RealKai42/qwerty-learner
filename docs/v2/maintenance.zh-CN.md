# Qwerty Learner 维护手册（v1.6）

> 面向：负责启动、停止、构建、备份、排障这套本地环境的人
> 更新时间：2026-12-01
> 相关文档：[使用与开发手册](./phase2-guide.zh-CN.md) · [接口契约](./phase2-interface-contract.zh-CN.md)

---

## 0. 环境基线

| 项               | 值                                                                 |
| ---------------- | ------------------------------------------------------------------ |
| 操作系统         | WSL2 · Ubuntu 24.04（root 用户）                                   |
| 项目目录         | `/root/11111111/qwerty-learner-master`                             |
| Windows 访问路径 | `\\wsl.localhost\Ubuntu-24.04\root\11111111\qwerty-learner-master` |
| Node             | v20.20.2（`/usr/local/node`）                                      |
| 包管理器         | Yarn 1.22.22（`yarn.lock` 管理）                                   |
| 开发服务器       | Vite，端口 **5173**，`--host 0.0.0.0 --strictPort`                 |
| 浏览器访问       | Windows 侧 `http://localhost:5173`；WSL 内 `http://127.0.0.1:5173` |
| 构建产物         | `build/`（`vite build --base=./`）                                 |
| 依赖体积         | `node_modules` ≈ 900 MB                                            |
| 版本标识         | 仓库**没有 `.git`**，页面右下角显示 `Build unknown (dev)`，属正常  |

---

## 1. 一页速查

| 操作         | 命令                                                                                                               |
| ------------ | ------------------------------------------------------------------------------------------------------------------ |
| 启动（后台） | `cd /root/11111111/qwerty-learner-master && ./scripts/dev-server.sh start`                                         |
| 停止         | `./scripts/dev-server.sh stop`                                                                                     |
| 重启         | `./scripts/dev-server.sh restart`                                                                                  |
| 状态         | `./scripts/dev-server.sh status`                                                                                   |
| 健康检查     | `curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:5173`                                                   |
| 日志         | `tail -f /tmp/qwerty-dev-5173.log`                                                                                 |
| 局域网访问   | Windows 侧：`pwsh -File .\scripts\windows-lan-proxy.ps1 start`（免管理员，见 3.7）                                 |
| 生产构建     | `yarn build` → `build/`                                                                                            |
| 本地预览构建 | `./node_modules/.bin/vite preview --port 4173`                                                                     |
| 单测         | `yarn test:unit`                                                                                                   |
| e2e          | `E2E_LOCAL=1 yarn playwright test tests/e2e/*.spec.ts --project=chromium`                                          |
| 类型检查     | `./node_modules/.bin/tsc -p tsconfig.json --noEmit`                                                                |
| 备份项目     | `tar --exclude=node_modules --exclude=build -czf ~/qwerty-$(date +%F).tgz -C /root/11111111 qwerty-learner-master` |

---

## 2. 目录速览

```
qwerty-learner-master/
├─ src/                    源码（core/practice、pages、components、utils/db、store）
├─ docs/                   文档
│  ├─ archive/             v1 冻结文档
│  └─ v2/                  手册、契约、维护手册、assets/（截图）
├─ tests/
│  ├─ unit/                纯逻辑单测
│  └─ e2e/                 端到端用例
├─ scripts/dev-server.sh   启停脚本（本手册配套）
├─ build/                  构建产物（可删，勿提交）
├─ node_modules/           依赖（可重装）
├─ playwright.config.ts    主 e2e 配置（baseURL 指向线上）
├─ playwright.unit.config.ts  单测配置（不启动浏览器）
└─ vite.config.ts          Vite 配置（端口未写死，用命令行参数）
```

---

## 3. 启动 / 停止

### 3.1 推荐：用脚本

```bash
cd /root/11111111/qwerty-learner-master
./scripts/dev-server.sh start     # 后台启动，写 pid 到 /tmp/qwerty-dev-5173.pid
./scripts/dev-server.sh status    # 是否运行 + 端口占用
./scripts/dev-server.sh stop      # 停止（先 TERM，6 秒不退再 KILL）
./scripts/dev-server.sh restart
```

脚本默认：

- 监听 `0.0.0.0:5173`（Windows 可直接访问 `localhost:5173`）；
- 日志 `/tmp/qwerty-dev-5173.log`；
- 若 5173 已被别的进程占用，会**拒绝启动**并提示。

换端口/地址：

```bash
PORT=5174 ./scripts/dev-server.sh start
HOST=127.0.0.1 PORT=5173 ./scripts/dev-server.sh start   # 只允许本机访问
```

### 3.2 前台启动（调试用，Ctrl+C 停止）

```bash
cd /root/11111111/qwerty-learner-master
./node_modules/.bin/vite --host 0.0.0.0 --port 5173 --strictPort
```

### 3.3 手动后台启动（不用脚本时）

```bash
cd /root/11111111/qwerty-learner-master
nohup ./node_modules/.bin/vite --host 0.0.0.0 --port 5173 --strictPort \
  > /tmp/qwerty-dev-5173.log 2>&1 &
echo $! > /tmp/qwerty-dev-5173.pid
```

> 直接调用 `node_modules/.bin/vite` 而不是 `yarn dev`，这样 **pid 就是 vite 进程本身**，停止时不会残留子进程。

### 3.4 按端口停止（没有 pid 文件时）

```bash
# 有 lsof 时
lsof -ti:5173 | xargs -r kill

# 或者
fuser -k 5173/tcp
```

### 3.5 状态检查

```bash
curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:5173   # 期望 200
ss -ltnp | grep 5173                                             # 谁在监听
ps -p "$(cat /tmp/qwerty-dev-5173.pid)" -o pid,args              # 进程详情
tail -n 100 /tmp/qwerty-dev-5173.log                              # 最近日志
```

### 3.6 如果服务是自动化工具启动的

如果由外部工具（如 AI 助手的后台任务）启动，可能**没有 pid 文件**，此时：

- 优先在那个工具里停止对应任务；
- 或者按 3.4 的方式按端口停止；
- 不要同时用脚本再起一份（`--strictPort` 会直接报端口占用）。

---

### 3.7 从外部设备访问（局域网）

**为什么默认访问不到：** WSL2 是 NAT 网络。Windows 侧只有 `wslrelay` 监听 `127.0.0.1:5173`（把 localhost 转发进 WSL），
所以**本机**用 `http://localhost:5173` 可以，但**局域网里的手机/另一台电脑**访问 `192.168.x.x:5173` 会失败。

**前提：** WSL 内的服务必须监听 `0.0.0.0`。本项目已在 `vite.config.ts` 里默认配置：

```ts
server: { host: '0.0.0.0', port: 5173, strictPort: true }
```

因此 `yarn dev`、`./scripts/dev-server.sh start` 都会监听所有网卡。

#### 方案 A（推荐，不需要管理员、不会弹窗）

在 **Windows** 的 PowerShell 里运行（脚本在仓库里，通过 UNC 路径或映射盘访问）：

```powershell
pwsh -NoProfile -ExecutionPolicy Bypass -File .\scripts\windows-lan-proxy.ps1 start
pwsh -NoProfile -ExecutionPolicy Bypass -File .\scripts\windows-lan-proxy.ps1 status
pwsh -NoProfile -ExecutionPolicy Bypass -File .\scripts\windows-lan-proxy.ps1 stop
```

或直接运行包装脚本：`scripts\windows-lan-proxy.cmd start`

它做一件事：在**本机局域网 IP** 上监听 5173，把流量转发到 `127.0.0.1:5173`（即 WSL）。
因为监听的是具体 IP（不是 0.0.0.0），不会和 `wslrelay` 的 `127.0.0.1:5173` 冲突，也**不需要管理员权限**。

- 自动探测局域网 IP，也可指定：`-ListenAddress 192.168.1.10`
- 换端口：`-ListenPort 8080`（此时访问 `IP:8080`）
- 状态文件：`%TEMP%\qwerty-lan-proxy-5173.json`，日志：`%TEMP%\qwerty-lan-proxy-5173.log`
- 局域网 IP 变了（DHCP）→ `restart` 重新探测

> 实测：`http://192.168.71.5:5173/` 与 `/center` 均返回 200。

#### 方案 B（需要一次管理员权限，常驻端口代理）

在**管理员** PowerShell 里：

```powershell
$wslIp = (wsl -d Ubuntu-24.04 -- hostname -I).Trim().Split(' ')[0]
netsh interface portproxy add v4tov4 listenaddress=0.0.0.0 listenport=5173 connectaddress=$wslIp connectport=5173
New-NetFirewallRule -DisplayName "Qwerty Dev 5173" -Direction Inbound -Protocol TCP -LocalPort 5173 -Action Allow
```

清理：`netsh interface portproxy delete v4tov4 listenaddress=0.0.0.0 listenport=5173`

注意：`wsl --shutdown` 后 WSL 的 IP 会变，需要重新执行（或写成脚本定期刷新）。

#### 方案 C（Windows 11 22H2+：镜像网络，一劳永逸）

编辑 `%USERPROFILE%\.wslconfig`：

```ini
[wsl2]
networkingMode=mirrored
```

然后 `wsl --shutdown` 重启 WSL。之后 WSL 与 Windows 共享网络，局域网设备可直接访问
`http://<Windows 局域网 IP>:5173`，不再需要任何代理。

代价：重启 WSL 会中断正在运行的 dev server（重新启动即可）；个别环境还需要放行 Hyper-V 防火墙。

#### 防火墙说明

本机当前网络配置为 **Private 且防火墙关闭**，所以方案 A 无需放行规则。
如果网络变为 Public 或重新开启了防火墙，需要放行 TCP 5173（管理员）：

```powershell
New-NetFirewallRule -DisplayName "Qwerty Dev 5173" -Direction Inbound -Protocol TCP -LocalPort 5173 -Action Allow
```

#### 安全提醒

开发服务器只用于本机/局域网调试，**不要暴露到公网**；不用时执行 `windows-lan-proxy.ps1 stop` 关掉。

### 3.8 Windows 一键启动（桌面脚本）

- 桌面上的 **`启动学习工具.cmd`**：硬编码了本机路径，双击即可；
- 仓库里的 `scripts/windows-start-all.cmd` 是同一份模板，复制到任意位置后改顶部配置即可。

它按顺序做三件事：

1. 等 WSL 就绪后，用**隐藏的常驻 `wsl.exe`** 执行 `scripts/dev-server.sh run`（前台运行 vite）：这个隐藏进程活着，服务就活着；
2. 启动局域网转发（`scripts/windows-lan-proxy.ps1 start`，失败只提示，不影响本机使用）；
3. 等 5173 返回 200（最多 40 秒）后，用默认浏览器打开 `http://localhost:5173/center`。

> 为什么不用 `dev-server.sh start`？它是 `nohup` 后台启动，配合一次性的 `wsl.exe` 调用时，WSL 可能在会话结束时回收后台进程，出现「脚本跑完但服务没了」。`run` 模式让 vite 成为常驻 `wsl.exe` 的前台进程，进程活着服务就在；`stop` 仍然通过 pid 文件停掉它。

用法：

```bat
启动学习工具.cmd            :: 双击 = 启动
启动学习工具.cmd status     :: 查看两个服务的状态
启动学习工具.cmd stop       :: 全部停止
```

迁移到别的机器或路径时，只改文件顶部的三行：

```bat
set "WSL_DISTRO=Ubuntu-24.04"
set "PROJECT_WSL=/root/11111111/qwerty-learner-master"
set "OPEN_URL=http://localhost:5173/center"
```

注意：脚本用 **GBK** 编码保存（中文 Windows 的 cmd 直接显示中文）；如果系统不是中文，请另存为 UTF-8 并把 `chcp 936` 改成 `chcp 65001`。

---

## 4. 构建与发布

### 4.1 生产构建

```bash
cd /root/11111111/qwerty-learner-master
yarn build            # → build/ ，静态文件，base 为相对路径

# 需要页脚备案号时，用环境变量注入（不传则不显示备案号）：
ICP_NUMBER="鲁ICP备2022030649号" yarn build
```

### 4.2 本地预览构建产物

```bash
./node_modules/.bin/vite preview --port 4173 --strictPort
# 打开 http://127.0.0.1:4173
```

或者用任意静态服务器：

```bash
python3 -m http.server 4173 -d build
```

### 4.3 部署到静态托管

把 `build/` 的**内容**上传即可。注意这是 **SPA**，直接访问 `/center`、`/markdown` 等路径时，服务器必须回退到 `index.html`：

```nginx
location / {
  try_files $uri $uri/ /index.html;
}
```

### 4.4 构建前检查（建议固定执行）

```bash
./node_modules/.bin/tsc -p tsconfig.json --noEmit   # 0 错误
./node_modules/.bin/eslint src tests                # 0 error
yarn test:unit                                      # 18/18
```

---

## 5. 依赖与环境

### 5.1 首次安装 / 重装

```bash
cd /root/11111111/qwerty-learner-master
yarn install --frozen-lockfile
```

### 5.2 Playwright 浏览器

```bash
./node_modules/.bin/playwright install chromium
# 如果缺系统依赖：
./node_modules/.bin/playwright install-deps chromium
```

### 5.3 升级依赖

- **不要随意升级**：Vite 4 / React 18 / TypeScript 4.9 是配套验证过的组合；
- 升级流程：改 `package.json` → `yarn install` → `tsc` → `build` → 单测 → e2e → 手动冒烟（第 10 节）；
- 升级 Dexie 时必须同时检查 `src/utils/db/index.ts` 的版本链（见 6.3）。

### 5.4 环境变量

| 变量                   | 用途                                                |
| ---------------------- | --------------------------------------------------- |
| `REACT_APP_DEPLOY_ENV` | 构建时写入，部署环境标识（一般不用管）              |
| `E2E_LOCAL=1`          | 允许运行需要本地 dev server 的 e2e 用例             |
| `E2E_BASE_URL`         | 覆盖 e2e 的 baseURL（默认 `http://127.0.0.1:5173`） |
| `PORT` / `HOST`        | `dev-server.sh` 的监听端口/地址                     |
| `ICP_NUMBER`           | 页脚备案号，构建时注入；不设置则页脚不显示备案信息  |

---

## 6. 数据维护

### 6.1 数据存在哪里

- **练习记录、词单、长文本、Markdown 词单、阅读文章**：浏览器 IndexedDB（库名 `RecordDB`，当前 v7）；
- **设置、主题、错题本选择**：浏览器 localStorage；
- **不存服务器**：换浏览器、清缓存、无痕模式都会丢失。

### 6.2 备份 / 恢复

- 备份：应用内「设置 → 数据设置 → 导出数据」，得到 JSON 文件；
- 恢复：「数据设置 → 导入数据」，会覆盖当前数据；
- 建议：**每次升级版本/大改之前先导出一次**。

### 6.3 数据库版本升级规则（重要）

`src/utils/db/index.ts` 里版本号只能**递增**，且新版本必须列出**全部表**：

```ts
this.version(7).stores({
  wordRecords: '++id,word,timeStamp,dict,chapter,wrongCount,[dict+chapter]',
  // …其余所有表…
  textDocuments: '++id,createTime',
  readingDocuments: '++id,createTime',
})
```

- 不要修改已发布的旧 `version()` 块；
- 新增表 = 新版本 + 全量表清单；
- 老数据兼容用**读取兜底**（如 `content ?? '**word**'`），不做迁移写入。

### 6.4 清空本地数据（重置）

- 应用内没有「清空」按钮，需在浏览器开发者工具里操作：
  `Application → Storage → Clear site data`；
- 只清 IndexedDB 中 `RecordDB` 可保留设置，但**建议先导出**。

---

## 7. 测试与验收

```bash
# 纯逻辑单测（不启动浏览器）
yarn test:unit

# 本地 e2e（需要 dev server 已在 5173 运行）
E2E_LOCAL=1 ./node_modules/.bin/playwright test \
  tests/e2e/business-scenarios.spec.ts \
  tests/e2e/markdown-practice.spec.ts \
  tests/e2e/text-practice.spec.ts \
  tests/e2e/smoke.spec.ts \
  --project=chromium --workers=1
```

当前基线：**单测 18/18，e2e 18/18**。

注意：

- `playwright.config.ts` 的 `baseURL` 指向线上 `https://qwerty.kaiyi.cool`，本地用例都通过 `test.use({ baseURL })` 或 `E2E_BASE_URL` 覆盖；
- 需要本地的用例统一带 `test.skip(!process.env.E2E_LOCAL)`，忘记设置 `E2E_LOCAL=1` 会全部 skip；
- 失败时产物在 `test-results/`，HTML 报告在 `playwright-report/`。

---

## 8. 常见故障排查

| 现象                                          | 可能原因                                     | 处理                                                                 |
| --------------------------------------------- | -------------------------------------------- | -------------------------------------------------------------------- |
| 浏览器打不开页面                              | 服务没起来 / 端口不对                        | `./scripts/dev-server.sh status`；`curl 127.0.0.1:5173`              |
| 启动报端口占用                                | 已有实例在跑                                 | `lsof -ti:5173 \| xargs -r kill`，或换 `PORT=`                       |
| 启动后立刻退出                                | 依赖缺失 / Node 版本不对                     | 看日志 `tail -100 /tmp/qwerty-dev-5173.log`；`yarn install`          |
| 页面白屏                                      | 前端运行时错误                               | F12 看 Console；先跑 `tsc --noEmit` 和 `yarn build`                  |
| 版本号显示 unknown                            | 没有 `.git`，构建信息取不到                  | 正常现象；`vite.config.ts` 已兜底为 `unknown`                        |
| 改代码页面不刷新                              | HMR 断开 / 服务异常                          | 重启 `./scripts/dev-server.sh restart`                               |
| e2e 全 skip                                   | 没设 `E2E_LOCAL=1`                           | 加环境变量                                                           |
| e2e 报浏览器不存在                            | 没装 chromium                                | `./node_modules/.bin/playwright install chromium`                    |
| e2e 连不上页面                                | dev server 没跑                              | 先启动 5173                                                          |
| Windows 访问 localhost 不通                   | 服务只监听 127.0.0.1                         | 用 `--host 0.0.0.0` 启动（脚本默认已带）                             |
| 局域网设备访问不到                            | WSL2 NAT，Windows 只有 wslrelay 绑 127.0.0.1 | 见 3.7「从外部设备访问（局域网）」                                   |
| 磁盘占用变大                                  | 构建/测试产物堆积                            | `rm -rf build test-results playwright-report`；`du -sh node_modules` |
| 文件写入报 `EIO`（Windows 侧工具写 WSL 文件） | 9p 文件系统 ACL 读取失败                     | 在 WSL 内用 `cat > file` / `Set-Content` 写，或直接在 WSL 侧编辑     |

---

## 9. 日志与诊断

| 位置                       | 内容                                          |
| -------------------------- | --------------------------------------------- |
| `/tmp/qwerty-dev-5173.log` | dev server 启动/编译/错误日志                 |
| `test-results/`            | 失败用例的截图、trace、error context          |
| `playwright-report/`       | HTML 测试报告（`npx playwright show-report`） |
| 浏览器 Console             | 前端运行时错误                                |

诊断顺序建议：**先看端口与进程 → 再看日志 → 再复现页面 → 最后才怀疑业务代码**。

---

## 10. 发布检查清单

每次合并/发布前逐项确认：

- [ ] `tsc -p tsconfig.json --noEmit` 0 错误
- [ ] `eslint src tests` 0 error
- [ ] `yarn test:unit` 18/18
- [ ] `E2E_LOCAL=1 … playwright test` 18/18
- [ ] `yarn build` 成功，产物在 `build/`
- [ ] 手动冒烟：`/`、`/center`、`/markdown`、`/gallery`、`/analysis`、`/error-book` 均可打开且无控制台报错
- [ ] 文档已更新（手册 / 契约 / 变更记录）
- [ ] 提醒用户导出数据备份（涉及数据库版本变更时必做）

---

## 11. 备份与回滚

### 11.1 代码备份

项目已初始化 git（`origin` 指向 GitHub），日常用提交备份即可：

```bash
git add -A && git commit -m "..." && git push
```

没有 git 或需要整包快照时：

```bash
tar --exclude=node_modules --exclude=build --exclude=test-results --exclude=playwright-report \
    -czf ~/qwerty-backup-$(date +%F-%H%M).tgz \
    -C /root/11111111 qwerty-learner-master
```

### 11.2 回滚

1. 停止服务：`./scripts/dev-server.sh stop`；
2. 解压备份覆盖项目目录（保留 `node_modules` 可加速）；
3. 启动：`./scripts/dev-server.sh start`；
4. 冒烟：第 10 节的手动检查；
5. 数据：若新版本已升级 Dexie，低版本代码无法读新表——**先用旧版导出的数据备份恢复**。

> 强烈建议在每次数据库版本变更（如 v5 → v6）前，先让用户导出一次数据。

### 11.3 推送到 GitHub

本机无法直连 GitHub（Windows 的 hosts 把 `github.com` 指到本机加速器），推送走 **SSH over 443**：

| 项     | 值                                                        |
| ------ | --------------------------------------------------------- |
| remote | `ssh://git@ssh.github.com:443/abc8946/qwerty-learner.git` |
| 密钥   | `/root/.ssh/id_ed25519`（已授权为 GitHub 用户 `abc8946`） |
| 命令   | `git push origin master`                                  |

注意：

- 仓库是从 fork 的 master（`06dcad0`）接上的，推送是普通 fast-forward，不会覆盖历史；
- 如果要用 HTTPS 拉取（例如临时 clone），需要把 `github.com` 指到 Windows 加速器并跳过自签证书：
  `echo '172.28.32.1 github.com' >> /etc/hosts`，命令加 `-c http.sslVerify=false`，用完可以删掉这行；
- 直接 `ssh git@github.com` 会连到 127.0.0.1（hosts 拦截），必须用 `ssh.github.com:443`。

---

## 12. 变更记录

### v1.6（2026-12-01）

- Dexie 升到 v7：新增 `readingDocuments` 表（阅读模式文章）；`markdownUnits` 增加非索引 `meta`；
- 阅读模式的捕获、上下文快照与去重规则见 `docs/v2/phase3-reading-contract.zh-CN.md`。

### v1.5（2026-12-01）

修复一键启动脚本「跑完但服务没起来」：

- WSL 后台进程会随一次性 `wsl.exe` 会话结束被回收，改为隐藏常驻 `wsl.exe` 前台运行 `dev-server.sh run`；
- 启动等待改用 `ping`（`timeout` 在重定向/非交互环境会直接报错，导致就绪检查瞬间跑完）；
- 增加 WSL 就绪等待与失败排查提示。

### v1.4（2026-11-30）

修复 `windows-lan-proxy.ps1 start` 一直起不来的问题：

- `Start-Forwarder` 里的 `$MyInvocation.MyCommand.Path` 在函数作用域是空的，子进程拿到的是 `-File ""`，改为脚本级 `$PSCommandPath`；
- 启动参数改为参数数组，不再把 pwsh 的 exe 路径重复拼进 arguments；
- `Get-RunningPid` 改为匹配命令行（脚本名 + `-Serve`），避免过期 pid 文件里的 pid 被别的进程复用时误判「已在运行」。

### v1.3（2026-11-30）

- 新增 Windows 一键启动脚本：桌面的 `启动学习工具.cmd`（硬编码本机路径）与仓库模板 `scripts/windows-start-all.cmd`；
- 脚本依次启动 WSL dev server、局域网转发，等端口就绪后打开浏览器；支持 `stop` / `status`。

### v1.2（2026-11-30）

- 页脚备案号改为构建时通过 `ICP_NUMBER` 环境变量注入，不设置则不显示；
- 项目初始化 git 并接入 GitHub：remote 为 `ssh://git@ssh.github.com:443/...`，密钥 `id_ed25519`；
- 补充 11.3「推送到 GitHub」与 11.1 的 git 备份说明。

### v1.1（2026-11-29）

- 新增 3.7「从外部设备访问（局域网）」：免管理员端口转发、管理员 portproxy、镜像网络三种方案；
- 新增 `scripts/windows-lan-proxy.ps1` / `windows-lan-proxy.cmd`（Windows 侧把 `LAN IP:5173` 转发到 `127.0.0.1:5173`）；
- `vite.config.ts` 默认 `host: 0.0.0.0`、端口固定，`yarn dev` 直接可被外部访问；
- `dev-server.sh` 启动时打印 WSL 访问地址与局域网提示。

### v1.0（2026-11-26）

- 初版：环境基线、目录结构、启停（含 `scripts/dev-server.sh`）、构建发布、依赖、数据维护、测试、故障排查、日志、发布清单、备份回滚。
