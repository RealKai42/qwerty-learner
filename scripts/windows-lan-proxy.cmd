@echo off
rem 局域网访问 WSL 开发服务器的包装脚本（Windows 侧双击或命令行运行）
rem   windows-lan-proxy.cmd start|stop|status|restart
rem 通过 -ExecutionPolicy Bypass 绕过脚本签名限制。
pushd "%~dp0"
pwsh -NoProfile -ExecutionPolicy Bypass -File "%~dp0windows-lan-proxy.ps1" %*
popd
