# My Tasks - start the server (in its own window) and open the app in the browser.
# Used by the "My Tasks" desktop shortcut (see make-desktop-shortcut.ps1).
# If the server is already running, it only opens the browser.

$ErrorActionPreference = "Stop"
$root   = $PSScriptRoot
$python = Join-Path $root ".venv\Scripts\python.exe"
$port   = 8000
$envFile = Join-Path $root ".env"
if (Test-Path $envFile) {
    $line = Get-Content $envFile | Where-Object { $_ -match '^\s*API_PORT\s*=\s*(\d+)' } | Select-Object -First 1
    if ($line -match '(\d+)') { $port = [int]$Matches[1] }
}
$url = "http://127.0.0.1:$port"

function Test-Server {
    try { Invoke-WebRequest "$url/api/health" -UseBasicParsing -TimeoutSec 2 | Out-Null; return $true }
    catch { return $false }
}

if (-not (Test-Path $python)) {
    Write-Host "Missing .venv in $root - create it first (see README)."
    Read-Host "Press Enter to close"
    exit 1
}

if (-not (Test-Server)) {
    # Build the interface once if it was never built
    if (-not (Test-Path (Join-Path $root "frontend\dist\index.html"))) {
        Write-Host "Building the interface (first time only)..."
        Push-Location (Join-Path $root "frontend")
        if (-not (Test-Path "node_modules")) { npm install }
        npm run build
        Pop-Location
    }

    # The server runs in its own window, so its log is visible. Close that window (or Ctrl+C) to stop.
    $cmd = "`$Host.UI.RawUI.WindowTitle = 'My Tasks - server'; Set-Location -LiteralPath '$($root.Replace("'", "''"))'; & '.\.venv\Scripts\python.exe' 'backend\run.py'"
    $encoded = [Convert]::ToBase64String([Text.Encoding]::Unicode.GetBytes($cmd))
    Start-Process -FilePath (Join-Path $PSHOME "powershell.exe") -ArgumentList "-NoExit -EncodedCommand $encoded" | Out-Null

    Write-Host "Starting My Tasks..."
    for ($i = 0; $i -lt 60 -and -not (Test-Server); $i++) { Start-Sleep -Seconds 1 }
    if (-not (Test-Server)) {
        Write-Host "The server did not start. Look at the 'My Tasks - server' window for the error."
        Read-Host "Press Enter to close"
        exit 1
    }
}

Start-Process $url
