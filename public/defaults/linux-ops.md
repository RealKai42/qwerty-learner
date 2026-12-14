排查磁盘占用时，先用 **du** 看目录总大小：

```bash
du -sh /var/log
```

// 查看 /var/log 的总体积，先定位大目录再深入。

---

磁盘快满时用 **df** 确认文件系统余量：

```bash
df -h /
```

// 以人类可读单位查看根分区使用率。

---

在日志里找报错关键词时用 **grep**：

```bash
grep -n "ERROR" /var/log/app.log | tail -20
```

// 输出行号，并只看最近 20 条错误。

---

按列统计访问日志时用 **awk**：

```bash
awk '{print $1}' access.log | sort | uniq -c | sort -nr | head
```

// 统计访问量最高的客户端 IP。

---

批量替换配置值时用 **sed**：

```bash
sed -i 's/old-domain/new-domain/g' nginx.conf
```

// 原地替换所有 old-domain，执行前先备份文件。

---

按名称和修改时间查找文件时用 **find**：

```bash
find /data -name "*.log" -mtime +7 -type f
```

// 找出 /data 下 7 天前修改过的日志文件。

---

把 find 的结果批量交给下一条命令时用 **xargs**：

```bash
find /tmp -name "*.tmp" -print0 | xargs -0 rm -f
```

// 用 NUL 分隔，避免文件名里有空格时误删。

---

打包归档时用 **tar**：

```bash
tar -czf backup-$(date +%F).tar.gz /srv/app
```

// 把 /srv/app 压缩成按日期命名的归档文件。

---

增量同步目录时用 **rsync**：

```bash
rsync -avz --delete ./dist/ deploy@host:/srv/app/
```

// 同步构建产物，并删除目标端多余文件。

---

登录远程主机时用 **ssh**：

```bash
ssh -p 2222 deploy@10.0.0.12
```

// 指定端口登录，生产环境优先使用密钥而不是密码。

---

在本地和远端之间传文件时用 **scp**：

```bash
scp ./release.tar.gz deploy@10.0.0.12:/tmp/
```

// 把发布包传到远端临时目录，再登录解压。

---

管理服务生命周期时用 **systemctl**：

```bash
systemctl restart nginx
```

// 重启 nginx；改完配置后先 `nginx -t` 校验。

---

排查服务日志时用 **journalctl**：

```bash
journalctl -u nginx --since "30 minutes ago" -f
```

// 跟踪 nginx 最近 30 分钟的日志。

---

查看进程状态时用 **ps**：

```bash
ps -eo pid,ppid,cmd --sort=-%mem | head
```

// 按内存占用倒序列出进程，先找异常进程。

---

观察实时资源时用 **top**：

```bash
top -b -n 1 | head -20
```

// 非交互式抓一次快照，适合写进排查脚本。

---

调试接口时用 **curl**：

```bash
curl -i -H "Authorization: Bearer $TOKEN" https://api.example.com/health
```

// 带上认证头请求健康检查接口，并显示响应头。

---

查看监听端口时用 **ss**：

```bash
ss -lntp | grep 8080
```

// 查看 8080 端口由哪个进程监听。

---

文件被占用无法删除时用 **lsof**：

```bash
lsof +D /data/cache | head
```

// 列出仍打开 /data/cache 下文件的进程。

---

调整脚本权限时用 **chmod**：

```bash
chmod 750 ./deploy.sh
```

// 所有者可读写执行，同组可读执行，其他人无权限。

---

修正目录归属时用 **chown**：

```bash
chown -R app:app /srv/app
```

// 递归把 /srv/app 的归属改为 app 用户和组。

---

添加定时任务时用 **crontab**：

```bash
crontab -e
```

// 编辑当前用户定时任务，保存前先确认时区和执行用户。

---

查看容器状态时用 **docker**：

```bash
docker ps --format "table {{.Names}}\t{{.Status}}\t{{.Ports}}"
```

// 只输出容器名、状态和端口，便于快速巡检。

---

排查 Kubernetes Pod 时用 **kubectl**：

```bash
kubectl -n prod logs deploy/api --tail=100
```

// 查看 prod 命名空间 api 部署最近 100 行日志。

---

确认 DNS 解析时用 **dig**：

```bash
dig +short api.example.com A
```

// 只返回 A 记录，快速确认解析结果。

---

测试端口连通性时用 **nc**：

```bash
nc -vz db.internal 5432
```

// 检查到数据库 5432 端口的 TCP 连通性。

---

回滚一次提交时用 **git**：

```bash
git revert --no-edit <commit>
```

// 生成一次反向提交，比直接 reset 更适合已推送的分支。
