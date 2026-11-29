# 局域网访问 WSL 开发服务器的免管理员端口转发
#
# 用法（在 Windows 的 PowerShell 里执行，不需要管理员）：
#   pwsh -File .\scripts\windows-lan-proxy.ps1 start
#   pwsh -File .\scripts\windows-lan-proxy.ps1 status
#   pwsh -File .\scripts\windows-lan-proxy.ps1 stop
#
# 默认把「本机局域网 IP:5173」转发到「127.0.0.1:5173」（WSL 的 localhost 转发）。
# 可用参数自定义：-ListenAddress 192.168.1.10 -ListenPort 8080 -TargetPort 5173
param(
  [Parameter(Position = 0)]
  [ValidateSet('start', 'stop', 'status', 'restart')]
  [string]$Action = 'status',

  [string]$ListenAddress = '',
  [int]$ListenPort = 5173,
  [string]$TargetHost = '127.0.0.1',
  [int]$TargetPort = 5173,

  # 内部使用：由 start 以隐藏窗口拉起
  [switch]$Serve
)

$ErrorActionPreference = 'Stop'

$PidFile = Join-Path $env:TEMP "qwerty-lan-proxy-$ListenPort.pid"
$LogFile = Join-Path $env:TEMP "qwerty-lan-proxy-$ListenPort.log"
$InfoFile = Join-Path $env:TEMP "qwerty-lan-proxy-$ListenPort.json"

function Get-LanAddress {
  $route = Get-NetRoute -DestinationPrefix '0.0.0.0/0' -ErrorAction SilentlyContinue |
    Sort-Object RouteMetric |
    Select-Object -First 1
  if ($route) {
    $ip = Get-NetIPAddress -AddressFamily IPv4 -InterfaceIndex $route.InterfaceIndex -ErrorAction SilentlyContinue |
      Where-Object { $_.IPAddress -notlike '169.254.*' } |
      Select-Object -First 1
    if ($ip) { return $ip.IPAddress }
  }
  return '0.0.0.0'
}

function Get-RunningPid {
  if (-not (Test-Path -LiteralPath $PidFile)) { return $null }
  $value = (Get-Content -LiteralPath $PidFile -ErrorAction SilentlyContinue | Select-Object -First 1).Trim()
  if (-not $value) { return $null }
  $process = Get-Process -Id ([int]$value) -ErrorAction SilentlyContinue
  if ($process) { return [int]$value }
  return $null
}

$CSharp = @'
using System;
using System.Net;
using System.Net.Sockets;
using System.Threading;
using System.Threading.Tasks;

public sealed class LanForwarder
{
    private readonly TcpListener listener;
    private readonly string targetHost;
    private readonly int targetPort;
    private readonly CancellationTokenSource cts = new CancellationTokenSource();

    public LanForwarder(string listenIp, int listenPort, string targetHost, int targetPort)
    {
        this.listener = new TcpListener(IPAddress.Parse(listenIp), listenPort);
        this.targetHost = targetHost;
        this.targetPort = targetPort;
    }

    public void Start()
    {
        listener.Start();
        Task.Run(AcceptLoop);
    }

    public void Stop()
    {
        try { cts.Cancel(); } catch { }
        try { listener.Stop(); } catch { }
    }

    private async Task AcceptLoop()
    {
        while (!cts.IsCancellationRequested)
        {
            TcpClient client;
            try { client = await listener.AcceptTcpClientAsync(); }
            catch { break; }
            _ = Handle(client);
        }
    }

    private async Task Handle(TcpClient client)
    {
        using (client)
        {
            try
            {
                using (var upstream = new TcpClient())
                {
                    await upstream.ConnectAsync(targetHost, targetPort);
                    var downstreamStream = client.GetStream();
                    var upstreamStream = upstream.GetStream();
                    await Task.WhenAny(
                        Pipe(downstreamStream, upstreamStream),
                        Pipe(upstreamStream, downstreamStream)
                    );
                }
            }
            catch { }
        }
    }

    private static async Task Pipe(NetworkStream from, NetworkStream to)
    {
        var buffer = new byte[8192];
        try
        {
            int read;
            while ((read = await from.ReadAsync(buffer, 0, buffer.Length)) > 0)
            {
                await to.WriteAsync(buffer, 0, read);
                await to.FlushAsync();
            }
        }
        catch { }
        finally
        {
            try { to.Close(); } catch { }
        }
    }
}
'@

function Start-Forwarder {
  $existing = Get-RunningPid
  if ($existing) {
    Write-Host "already running (pid $existing) on $ListenAddress`:$ListenPort"
    return
  }

  if (-not $ListenAddress) { $ListenAddress = Get-LanAddress }

  $self = $MyInvocation.MyCommand.Path
  $pwshPath = (Get-Process -Id $PID).Path

  # 用一条完整命令行，避免 -ArgumentList 数组在引号/UNC 路径上被二次转义
  $argLine = '"{0}" -NoProfile -ExecutionPolicy Bypass -File "{1}" start -Serve -ListenAddress {2} -ListenPort {3} -TargetHost {4} -TargetPort {5}' -f `
    $pwshPath, $self, $ListenAddress, $ListenPort, $TargetHost, $TargetPort

  Start-Process -FilePath $pwshPath -ArgumentList $argLine -WindowStyle Hidden | Out-Null

  for ($i = 0; $i -lt 24; $i++) {
    Start-Sleep -Milliseconds 250
    if (Get-RunningPid) { break }
  }

  $pidNow = Get-RunningPid
  if ($pidNow) {
    Write-Host "started (pid $pidNow)"
    Write-Host "LAN URL: http://${ListenAddress}:$ListenPort"
    Write-Host "log: $LogFile"
  } else {
    Write-Host 'failed to start; see log:' -ForegroundColor Red
    if (Test-Path -LiteralPath $LogFile) { Get-Content -LiteralPath $LogFile -Tail 20 }
    exit 1
  }
}

if ($Serve) {
  $PID | Set-Content -LiteralPath $PidFile -Encoding ascii
  @{
    pid        = $PID
    listen     = $ListenAddress
    port       = $ListenPort
    targetHost = $TargetHost
    targetPort = $TargetPort
    startedAt  = (Get-Date -Format o)
  } | ConvertTo-Json | Set-Content -LiteralPath $InfoFile -Encoding utf8
  Add-Type -TypeDefinition $CSharp -Language CSharp
  $forwarder = [LanForwarder]::new($ListenAddress, $ListenPort, $TargetHost, $TargetPort)
  $forwarder.Start()
  "[$(Get-Date -Format o)] listening on ${ListenAddress}:$ListenPort -> ${TargetHost}:$TargetPort" |
    Set-Content -LiteralPath $LogFile -Encoding utf8
  try {
    while ($true) { Start-Sleep -Seconds 30 }
  } finally {
    $forwarder.Stop()
    Remove-Item -LiteralPath $PidFile -ErrorAction SilentlyContinue
  }
}

switch ($Action) {
  'start' {
    if (-not $ListenAddress) { $ListenAddress = Get-LanAddress }
    Start-Forwarder
  }
  'stop' {
    $running = Get-RunningPid
    if ($running) {
      Stop-Process -Id $running -Force -ErrorAction SilentlyContinue
      Write-Host "stopped (pid $running)"
    } else {
      Write-Host 'not running'
    }
    Remove-Item -LiteralPath $PidFile -ErrorAction SilentlyContinue
    Remove-Item -LiteralPath $InfoFile -ErrorAction SilentlyContinue
  }
  'restart' {
    $running = Get-RunningPid
    if ($running) { Stop-Process -Id $running -Force -ErrorAction SilentlyContinue }
    Remove-Item -LiteralPath $PidFile -ErrorAction SilentlyContinue
    Start-Sleep -Milliseconds 300
    if (-not $ListenAddress) { $ListenAddress = Get-LanAddress }
    Start-Forwarder
  }
  'status' {
    $running = Get-RunningPid
    if ($running) {
      $info = $null
      if (Test-Path -LiteralPath $InfoFile) {
        try { $info = Get-Content -LiteralPath $InfoFile -Raw | ConvertFrom-Json } catch { $info = $null }
      }
      if ($info) {
        Write-Host "running (pid $running) on $($info.listen):$($info.port) -> $($info.targetHost):$($info.targetPort)"
        Write-Host "LAN URL: http://$($info.listen):$($info.port)"
      } else {
        Write-Host "running (pid $running) on :$ListenPort"
      }
    } else {
      Write-Host 'not running'
    }
  }
}
