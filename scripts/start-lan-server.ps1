# Detached Always-On Game Server Launcher (Survives closing AI / terminal / rebuilds)
$ErrorActionPreference = "SilentlyContinue"
$GameDir = Split-Path -Parent $PSScriptRoot
Set-Location $GameDir

if (-not (Test-Path "$GameDir\logs")) {
  New-Item -ItemType Directory -Path "$GameDir\logs" | Out-Null
}

if (-not (Test-Path "$GameDir\dist\index.html")) {
  Write-Host "[AbyssalRift] dist/ not found, building once..."
  cmd /c "npm run build"
}

$lanListening = Get-NetTCPConnection -State Listen -LocalPort 4173 -ErrorAction SilentlyContinue
if (-not $lanListening) {
  Start-Process -FilePath "cmd.exe" `
    -ArgumentList "/c npx vite preview --host 0.0.0.0 --port 4173 --strictPort > `"$GameDir\logs\lan-4173.log`" 2>&1" `
    -WorkingDirectory $GameDir `
    -WindowStyle Hidden
  Write-Host "[AbyssalRift] Started detached LAN server on 0.0.0.0:4173"
} else {
  Write-Host "[AbyssalRift] LAN server already running on port 4173 (PID $($lanListening[0].OwningProcess))"
}

$devListening = Get-NetTCPConnection -State Listen -LocalPort 5173 -ErrorAction SilentlyContinue
if (-not $devListening) {
  Start-Process -FilePath "cmd.exe" `
    -ArgumentList "/c npx vite --host 127.0.0.1 --port 5173 > `"$GameDir\logs\dev-5173.log`" 2>&1" `
    -WorkingDirectory $GameDir `
    -WindowStyle Hidden
  Write-Host "[AbyssalRift] Started detached local dev server on 127.0.0.1:5173"
} else {
  Write-Host "[AbyssalRift] Local dev server already running on port 5173 (PID $($devListening[0].OwningProcess))"
}

$ip = (Get-NetIPAddress -AddressFamily IPv4 | Where-Object { $_.IPAddress -notlike '127.*' -and $_.IPAddress -notlike '169.254.*' } | Select-Object -First 1 -ExpandProperty IPAddress)
Write-Host "[AbyssalRift] Local: http://127.0.0.1:5173/  |  LAN: http://$($ip):4173/"
