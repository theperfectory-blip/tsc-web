$ErrorActionPreference = 'Stop'

$pes5Dir = $PSScriptRoot
$repoRoot = (Resolve-Path (Join-Path $pes5Dir '..\..')).Path
$buildDir = Join-Path $pes5Dir 'build'
$distDir = Join-Path $pes5Dir 'dist'
$bridgeData = (Join-Path $pes5Dir 'live-bridge.py') + ';.'
$mapData = (Join-Path $pes5Dir 'pes5-live-map.json') + ';.'
$variantsData = (Join-Path $pes5Dir 'pes5-variantes.json') + ';.'

New-Item -ItemType Directory -Force -Path $buildDir, $distDir | Out-Null

python -m PyInstaller `
  --noconfirm `
  --clean `
  --onefile `
  --console `
  --hidden-import http.server `
  --hidden-import urllib.parse `
  --name TSC-Puente `
  --distpath $distDir `
  --workpath $buildDir `
  --specpath $buildDir `
  --version-file (Join-Path $pes5Dir 'version-info.txt') `
  --add-data $bridgeData `
  --add-data $mapData `
  --add-data $variantsData `
  (Join-Path $pes5Dir 'puente-exe.py')

if ($LASTEXITCODE -ne 0) {
  throw "PyInstaller terminó con código $LASTEXITCODE"
}

$exe = Join-Path $distDir 'TSC-Puente.exe'
if (-not (Test-Path -LiteralPath $exe)) {
  throw "No se generó el ejecutable esperado: $exe"
}

Write-Host "Ejecutable creado: $exe"
Write-Host "Destino para entregar: $(Join-Path $repoRoot 'tareas\out\TSC-Puente.exe')"
