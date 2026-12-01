@echo off
chcp 936 >NUL
setlocal EnableExtensions
title Qwerty Learner 一键启动

rem ============================================================
rem  一键启动 / 停止 / 查看状态
rem  用法：双击 = 启动；命令行可加参数 stop / status
rem  迁移：只改下面三行（WSL 发行版、项目在 WSL 里的路径、打开地址）
rem ============================================================
set "WSL_DISTRO="
set "PROJECT_WSL="
set "OPEN_URL=http://localhost:5173/center"
set "OPEN_BROWSER=1"

rem ---- 以下一般不用改 ----
set "PROJECT_WSL_WIN=%PROJECT_WSL:/=\%"
set "PROJECT_UNC=\\wsl.localhost\%WSL_DISTRO%%PROJECT_WSL_WIN%"
set "DEV_SCRIPT=%PROJECT_WSL%/scripts/dev-server.sh"
set "PROXY_SCRIPT=%PROJECT_UNC%\scripts\windows-lan-proxy.ps1"

if "%WSL_DISTRO%"=="" goto need_config
if "%PROJECT_WSL%"=="" goto need_config

where pwsh >NUL 2>&1
if errorlevel 1 (set "PWSH=powershell") else (set "PWSH=pwsh")

set "ACTION=%~1"
if "%ACTION%"=="" set "ACTION=start"

if /I "%ACTION%"=="stop" goto stop_all
if /I "%ACTION%"=="status" goto show_status

:start_all
echo [1/3] 启动 WSL 开发服务器...
rem 刚开机时 WSL 可能还没就绪，先等它
set /a WSL_TRIES=0
:wsl_wait
wsl -d %WSL_DISTRO% -- true >NUL 2>&1 && goto wsl_ready
set /a WSL_TRIES+=1
if %WSL_TRIES% GEQ 15 goto wsl_fail
ping -n 2 127.0.0.1 >NUL
goto wsl_wait

:wsl_ready
rem 用隐藏的常驻 wsl.exe 前台运行 vite：这个进程活着，服务就活着
%PWSH% -NoProfile -ExecutionPolicy Bypass -Command "Start-Process -WindowStyle Hidden -FilePath 'wsl.exe' -ArgumentList '-d','%WSL_DISTRO%','--','bash','%DEV_SCRIPT%','run'"
ping -n 2 127.0.0.1 >NUL

echo [2/3] 启动局域网转发...
%PWSH% -NoProfile -ExecutionPolicy Bypass -File "%PROXY_SCRIPT%" start >NUL 2>&1
%PWSH% -NoProfile -ExecutionPolicy Bypass -File "%PROXY_SCRIPT%" status | findstr /I "running (pid" >NUL 2>&1
if errorlevel 1 (
  echo    局域网转发未启动（本机使用不受影响，可查看 %TEMP%\qwerty-lan-proxy-5173.log）
) else (
  echo    局域网转发已启动
)

echo [3/3] 等待服务就绪...
set /a TRIES=0
:wait_loop
set /a TRIES+=1
curl.exe -s -o NUL --max-time 2 "%OPEN_URL%" >NUL 2>&1
if not errorlevel 1 goto ready
if %TRIES% GEQ 40 goto wait_timeout
ping -n 2 127.0.0.1 >NUL
goto wait_loop

:ready
echo.
echo 服务已就绪：%OPEN_URL%
if "%OPEN_BROWSER%"=="1" start "" "%OPEN_URL%"
goto end_ok

:wait_timeout
echo.
echo 服务似乎还没就绪，稍后手动打开：%OPEN_URL%
echo 排查：
echo   1) 状态： "%~f0" status
echo   2) 日志： wsl -d %WSL_DISTRO% -- tail -n 50 /tmp/qwerty-dev-5173.log
goto end_fail

:wsl_fail
echo    WSL 没有就绪，请先在终端执行：wsl -d %WSL_DISTRO% -- true
goto end_fail

:stop_all
echo 停止局域网转发...
%PWSH% -NoProfile -ExecutionPolicy Bypass -File "%PROXY_SCRIPT%" stop
echo 停止 WSL 开发服务器...
wsl -d %WSL_DISTRO% -- bash "%DEV_SCRIPT%" stop
goto end_ok

:show_status
wsl -d %WSL_DISTRO% -- bash "%DEV_SCRIPT%" status
%PWSH% -NoProfile -ExecutionPolicy Bypass -File "%PROXY_SCRIPT%" status
goto end_ok

:need_config
echo.
echo 首次使用：请用记事本编辑本文件，填写下面两行后再运行：
echo   set "WSL_DISTRO=Ubuntu-24.04"
echo   set "PROJECT_WSL=/home/you/qwerty-learner"
echo 其中 PROJECT_WSL 是项目在 WSL 里的绝对路径。
goto end_fail

:end_ok
if "%~1"=="" pause
exit /b 0

:end_fail
if "%~1"=="" pause
exit /b 1