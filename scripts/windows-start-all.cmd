@echo off
chcp 936 >NUL
setlocal EnableExtensions
title Qwerty Learner 一键启动

rem ============================================================
rem  一键启动 / 停止 / 查看状态
rem  用法：双击 = 启动；命令行可加参数 stop / status
rem  首次使用：填写下面两行（项目在 WSL 中的绝对路径，不要带引号）
rem  示例：
rem    set "WSL_DISTRO=Ubuntu-24.04"
rem    set "PROJECT_WSL=/home/you/qwerty-learner"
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
wsl -d %WSL_DISTRO% -- bash "%DEV_SCRIPT%" start
if errorlevel 1 (
  echo    启动失败，日志：wsl -d %WSL_DISTRO% -- tail -n 50 /tmp/qwerty-dev-5173.log
  goto end_fail
)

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
if %TRIES% GEQ 20 goto wait_timeout
timeout /t 1 /nobreak >NUL
goto wait_loop

:ready
echo.
echo 服务已就绪：%OPEN_URL%
if "%OPEN_BROWSER%"=="1" start "" "%OPEN_URL%"
goto end_ok

:wait_timeout
echo.
echo 服务似乎还没就绪，稍后手动打开：%OPEN_URL%
echo 日志：wsl -d %WSL_DISTRO% -- tail -n 50 /tmp/qwerty-dev-5173.log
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
pause
exit /b 1

:end_okif "%~1"=="" pause
exit /b 0

:end_fail
if "%~1"=="" pause
exit /b 1