#!/usr/bin/env bash
cd "$(dirname "$0")" || exit 1

# 判断是否安装了 Node
if ! type node >/dev/null 2>&1; then
	echo "未检测到nodejs环境，尝试使用homebrew安装..."
	# 检测homebrew是否存在
	if ! type brew >/dev/null 2>&1; then
		echo "未检测到homebrew，无法完成安装，请安装homebrew或直接安装nodejs"
		exit 1
	else
		brew install node || exit 1
	fi
fi

# 判断是否安装了 Yarn
if ! type yarn >/dev/null 2>&1; then
	echo "未检测到yarn环境，尝试使用homebrew安装..."
	# 检测homebrew是否存在
	if ! type brew >/dev/null 2>&1; then
		echo "未检测到homebrew，无法完成安装，请安装homebrew或手动安装yarn（例如：npm install -g yarn）"
		exit 1
	else
		brew install yarn || exit 1
	fi
fi

cd .. || exit 1
echo "开始安装依赖..."
yarn install --registry=https://registry.npmmirror.com || exit 1
echo "依赖安装完成，启动程序..."

# 在浏览器中打开
open http://localhost:5173/

# 本地开启服务
yarn dev
