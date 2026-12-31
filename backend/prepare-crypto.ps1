# Downloads the pinned AWS-LC Windows x64 static archive and places
# anomaly_awslc_crypto.lib at backend/vendor/lib for the package.blood FFI link.
# No system settings are changed; only files under backend/vendor are written.
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$destDir = Join-Path $root "vendor\lib"
$dest = Join-Path $destDir "anomaly_awslc_crypto.lib"
$url = "https://anoma.ly/release/awslc/files/8abe41202f62287f19b816838cccf3aa258d0e39f399bf1a2a77abac702524b3/awslc-5.19.0-1-windows-x64.zip"
$sha256 = "8abe41202f62287f19b816838cccf3aa258d0e39f399bf1a2a77abac702524b3"

if (Test-Path $dest) {
    Write-Output "AWS-LC archive already present: $dest"
    exit 0
}

$work = Join-Path ([System.IO.Path]::GetTempPath()) ("booth-awslc-" + [guid]::NewGuid().ToString("N"))
New-Item -ItemType Directory -Force -Path $work | Out-Null
try {
    $zip = Join-Path $work "awslc.zip"
    $extract = Join-Path $work "extract"
    Write-Output "Downloading pinned AWS-LC archive..."
    Invoke-WebRequest -UseBasicParsing -Uri $url -OutFile $zip
    $alg = [System.Security.Cryptography.SHA256]::Create()
    $stream = [System.IO.File]::OpenRead($zip)
    try {
        $actual = -join ($alg.ComputeHash($stream) | ForEach-Object { $_.ToString("x2") })
    }
    finally {
        $stream.Dispose()
        $alg.Dispose()
    }
    if ($actual -ne $sha256) {
        throw "AWS-LC archive SHA-256 mismatch: expected $sha256, got $actual"
    }
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    New-Item -ItemType Directory -Force -Path $extract | Out-Null
    [System.IO.Compression.ZipFile]::ExtractToDirectory($zip, $extract)
    $lib = Get-ChildItem -Path $extract -Recurse -File -Filter "anomaly_awslc_crypto.lib" | Select-Object -First 1
    if ($null -eq $lib) {
        throw "anomaly_awslc_crypto.lib not found in archive"
    }
    New-Item -ItemType Directory -Force -Path $destDir | Out-Null
    Copy-Item -Path $lib.FullName -Destination $dest -Force
    Write-Output "Installed $dest"
}
finally {
    Remove-Item -Recurse -Force -Path $work -ErrorAction SilentlyContinue
}
