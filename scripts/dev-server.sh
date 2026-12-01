#!/usr/bin/env bash
# 本地开发服务器管理脚本
#   ./scripts/dev-server.sh start|run|stop|restart|status
#
#   start  后台 nohup 启动（适合交互式 shell / 作业系统保持会话的场景）
#   run    前台启动（给 Windows 桌面脚本用：隐藏的 wsl.exe 常驻，进程随窗口存活）
#
# 可用环境变量：
#   PORT=5173           监听端口（默认 5173）
#   HOST=0.0.0.0        监听地址（默认 0.0.0.0，Windows 侧可直接访问）
#   PID_FILE / LOG_FILE 自定义 pid / 日志路径
set -euo pipefail

APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
HOST="${HOST:-0.0.0.0}"
PORT="${PORT:-5173}"
PID_FILE="${PID_FILE:-/tmp/qwerty-dev-${PORT}.pid}"
LOG_FILE="${LOG_FILE:-/tmp/qwerty-dev-${PORT}.log}"
VITE_BIN="${APP_DIR}/node_modules/.bin/vite"

is_running() {
  [ -f "$PID_FILE" ] && kill -0 "$(cat "$PID_FILE")" 2>/dev/null
}

port_in_use() {
  ss -ltn 2>/dev/null | grep -q ":$PORT "
}

start() {
  if is_running; then
    echo "already running (pid $(cat "$PID_FILE")) on :$PORT"
    return 0
  fi

  if port_in_use; then
    echo "port $PORT is already in use; stop it first or run with PORT=<other>" >&2
    return 1
  fi

  if [ ! -x "$VITE_BIN" ]; then
    echo "vite not found at $VITE_BIN (run 'yarn install' first)" >&2
    return 1
  fi

  cd "$APP_DIR"
  nohup "$VITE_BIN" --host "$HOST" --port "$PORT" --strictPort >"$LOG_FILE" 2>&1 &
  echo $! >"$PID_FILE"
  sleep 2

  if is_running; then
    local wsl_ip
    wsl_ip="$(hostname -I 2>/dev/null | awk '{print $1}')"
    echo "started pid $(cat "$PID_FILE") on http://127.0.0.1:$PORT (log: $LOG_FILE)"
    echo "  wsl:    http://${wsl_ip:-127.0.0.1}:$PORT"
    echo "  外部设备（局域网）: 见 docs/v2/maintenance.zh-CN.md「局域网访问」"
  else
    echo "failed to start; check $LOG_FILE" >&2
    return 1
  fi
}

run() {
  if is_running; then
    echo "already running (pid $(cat "$PID_FILE")) on :$PORT"
    return 0
  fi

  if port_in_use; then
    echo "port $PORT is already in use; stop it first or run with PORT=<other>" >&2
    return 1
  fi

  if [ ! -x "$VITE_BIN" ]; then
    echo "vite not found at $VITE_BIN (run 'yarn install' first)" >&2
    return 1
  fi

  cd "$APP_DIR"
  echo $$ >"$PID_FILE"
  exec "$VITE_BIN" --host "$HOST" --port "$PORT" --strictPort
}

stop() {
  if ! is_running; then
    echo "not running (no pid file at $PID_FILE)"
    if port_in_use; then
      echo "port $PORT is held by another process:"
      print_port_owner
      echo "hint: lsof -ti:$PORT | xargs -r kill"
    fi
    rm -f "$PID_FILE"
    return 0
  fi

  local pid
  pid="$(cat "$PID_FILE")"
  kill "$pid" 2>/dev/null || true

  for _ in $(seq 1 20); do
    kill -0 "$pid" 2>/dev/null || break
    sleep 0.3
  done

  if kill -0 "$pid" 2>/dev/null; then
    kill -9 "$pid" 2>/dev/null || true
  fi

  rm -f "$PID_FILE"
  echo "stopped pid $pid"
}

print_port_owner() {
  ss -ltnp 2>/dev/null | grep ":$PORT " || true
}

status() {
  if is_running; then
    echo "running pid $(cat "$PID_FILE") on :$PORT"
  else
    echo "stopped (no pid file at $PID_FILE)"
  fi

  if port_in_use; then
    echo "port $PORT: in use"
    print_port_owner
    echo "hint: lsof -ti:$PORT | xargs -r kill"
  else
    echo "port $PORT: free"
  fi
}

case "${1:-}" in
  start) start ;;
  run) run ;;
  stop) stop ;;
  restart)
    stop
    start
    ;;
  status) status ;;
  *)
    echo "usage: $0 {start|stop|restart|status}" >&2
    exit 1
    ;;
esac
