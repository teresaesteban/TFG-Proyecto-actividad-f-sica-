# Arranca ARAFIT en este ordenador y la publica con un túnel temporal de Cloudflare.
# Uso: doble clic en deploy\arrancar-demo.bat (o: powershell -ExecutionPolicy Bypass -File deploy\arrancar-demo.ps1)
# Para pararlo todo: cierra esta ventana.
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root
$env:Path = "C:\Program Files\nodejs;" + $env:Path
$cloudflared = 'C:\Program Files (x86)\cloudflared\cloudflared.exe'
$logDir = Join-Path $env:TEMP 'arafit-demo'
New-Item -ItemType Directory -Force $logDir | Out-Null

function Write-Step($text) { Write-Host "`n==> $text" -ForegroundColor Cyan }

if (Get-NetTCPConnection -LocalPort 3000 -State Listen -ErrorAction SilentlyContinue) {
  Write-Host 'El puerto 3000 ya está en uso: ¿ya hay otra copia arrancada? Ciérrala y vuelve a probar.' -ForegroundColor Red
  Read-Host 'Pulsa Enter para salir'
  exit 1
}

Write-Step 'Compilando (1 minuto aprox.)'
npm run build | Out-Null

Write-Step 'Abriendo el túnel público'
# Primero el túnel: así la API arranca ya sabiendo su URL pública (la usan los enlaces de "¿Has olvidado tu contraseña?").
$tunnel = Start-Process -FilePath $cloudflared -ArgumentList 'tunnel', '--no-autoupdate', '--url', 'http://localhost:3000' `
  -WindowStyle Hidden -PassThru -RedirectStandardOutput "$logDir\tunnel.log" -RedirectStandardError "$logDir\tunnel.err"

$url = $null
for ($i = 0; $i -lt 30 -and -not $url; $i++) {
  Start-Sleep 2
  $m = Select-String -Path "$logDir\tunnel.err", "$logDir\tunnel.log" -Pattern 'https://[a-z0-9-]+\.trycloudflare\.com' -ErrorAction SilentlyContinue | Select-Object -First 1
  if ($m) { $url = $m.Matches[0].Value }
}

Write-Step 'Arrancando ARAFIT (la API sirve también la web: un solo proceso, sin proxy)'
$env:ARAFIT_DEMO_MODE = 'true'
$env:ARAFIT_CLIENT_DIR = Join-Path $root 'client\dist'
if ($url) { $env:APP_URL = $url }
$api = Start-Process -FilePath 'C:\Program Files\nodejs\npm.cmd' -ArgumentList 'start', '-w', 'server' -WindowStyle Hidden -PassThru `
  -RedirectStandardOutput "$logDir\api.log" -RedirectStandardError "$logDir\api.err"

$ready = $false
for ($i = 0; $i -lt 60 -and -not $ready; $i++) {
  Start-Sleep 2
  try { Invoke-WebRequest 'http://localhost:3000/api/salud' -UseBasicParsing -TimeoutSec 3 | Out-Null; $ready = $true } catch {}
}
if (-not $ready) { Write-Host "La aplicación no arranca. Mira los logs en $logDir" -ForegroundColor Red; Read-Host 'Enter para salir'; exit 1 }

if ($url) {
  # Actualiza la URL en la hoja de acceso para poder reenviarla
  $doc = Join-Path $root 'docs\ACCESO_DEMO.md'
  if (Test-Path $doc) {
    $text = [IO.File]::ReadAllText($doc) -replace 'https://[a-z0-9-]+\.trycloudflare\.com', $url
    [IO.File]::WriteAllText($doc, $text, (New-Object Text.UTF8Encoding $false))
  }
  Set-Clipboard $url
  Write-Host "`n  ARAFIT publicada en:  $url" -ForegroundColor Green
  Write-Host '  (copiada al portapapeles; docs\ACCESO_DEMO.md actualizado)'
  Write-Host '  Contraseña de todos los usuarios: arafit-demo'
  Write-Host '  Puede tardar 1-2 minutos en abrir la primera vez.'
} else {
  Write-Host "No se obtuvo la URL del túnel. Mira $logDir\tunnel.err" -ForegroundColor Red
}

Write-Host "`nDeja esta ventana abierta mientras la prueben. Ciérrala (o pulsa Enter) para pararlo todo." -ForegroundColor Yellow
try { Read-Host | Out-Null } finally {
  foreach ($p in @($tunnel, $api)) { if ($p) { taskkill /PID $p.Id /T /F 2>$null | Out-Null } }
}
