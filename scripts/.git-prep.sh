set -e
cd /root/11111111/qwerty-learner-master

git add -A

TREE=$(git write-tree)
COMMIT=$(git -c user.name=abc8946 -c user.email=a1618594667@163.com commit-tree "$TREE" -p FETCH_HEAD -m "feat: 长文本练习增强、学习工具扩展与列表导出")

git update-ref refs/heads/master "$COMMIT"
git log --oneline -3
echo "--- pending ---"
git status --short | wc -l