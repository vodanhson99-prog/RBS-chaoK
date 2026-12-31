param([ValidateSet('build','test')] [string]$Action = 'build')
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
$blood = Join-Path $env:LOCALAPPDATA 'blood/sdk/0.0.28/bin/blood.exe'
if (!(Test-Path $blood)) { $blood = (Get-Command blood.exe).Source }
if ((& $blood --version) -notmatch '^blood 0\.0\.28\b') { throw 'Blood 0.0.28 for Windows x64 required' }
if (!(Test-Path vendor/sqlite/sqlite3.c)) {
    python scripts/setup-sqlite.py
    if ($LASTEXITCODE) { throw 'SQLite setup failed' }
}
if (!(Test-Path vendor/libqrencode/config.h)) { & ./scripts/setup-deps.ps1 }
if (!(Test-Path vendor/lib/anomaly_awslc_crypto.lib)) { & ./prepare-crypto.ps1 }
if ($Action -eq 'test') { & $blood test --frozen --engine native }
else { & $blood build --frozen -o booth.exe }
exit $LASTEXITCODE
