$ErrorActionPreference = "Stop"

# Pinned upstream libqrencode sources for this native gate.
$Url = "https://github.com/fukuchi/libqrencode/archive/refs/tags/v4.1.1.tar.gz"
$Sha256 = "5385bc1b8c2f20f3b91d258bf8ccc8cf62023935df2d2676b5b67049f31a049c"
$PackageRoot = Split-Path -Parent $PSScriptRoot
$CacheDir = Join-Path $env:TEMP "qrprobe-deps"
$Archive = Join-Path $CacheDir "libqrencode-v4.1.1.tar.gz"
$ExtractDir = Join-Path $CacheDir "extract-v4.1.1"
$VendorDir = Join-Path $PackageRoot "vendor\libqrencode"

function Get-Sha256([string]$Path) {
    $stream = [System.IO.File]::OpenRead($Path)
    try {
        $sha = [System.Security.Cryptography.SHA256]::Create()
        try {
            return ([BitConverter]::ToString($sha.ComputeHash($stream))).Replace("-", "").ToLowerInvariant()
        } finally { $sha.Dispose() }
    } finally { $stream.Dispose() }
}

New-Item -ItemType Directory -Force -Path $CacheDir | Out-Null
if (Test-Path $Archive) {
    $Existing = Get-Sha256 $Archive
    if ($Existing -ne $Sha256) { Remove-Item -Force $Archive }
}
if (-not (Test-Path $Archive)) {
    & curl.exe --fail --silent --show-error --location --output $Archive $Url
    if ($LASTEXITCODE -ne 0) { throw "failed to download $Url" }
}
$Actual = Get-Sha256 $Archive
if ($Actual -ne $Sha256) {
    throw "libqrencode digest mismatch: got $Actual, expected $Sha256"
}

if (Test-Path $ExtractDir) { Remove-Item -Recurse -Force $ExtractDir }
New-Item -ItemType Directory -Force -Path $ExtractDir | Out-Null
tar -xzf $Archive -C $ExtractDir
$Source = Join-Path $ExtractDir "libqrencode-4.1.1"

if (Test-Path $VendorDir) { Remove-Item -Recurse -Force $VendorDir }
New-Item -ItemType Directory -Force -Path $VendorDir | Out-Null

$Files = @(
    "COPYING",
    "qrencode.c", "qrencode.h", "qrencode_inner.h",
    "bitstream.c", "bitstream.h",
    "qrinput.c", "qrinput.h",
    "qrspec.c", "qrspec.h",
    "rsecc.c", "rsecc.h",
    "split.c", "split.h",
    "mask.c", "mask.h",
    "mqrspec.c", "mqrspec.h",
    "mmask.c", "mmask.h"
)
foreach ($File in $Files) {
    Copy-Item -Path (Join-Path $Source $File) -Destination (Join-Path $VendorDir $File)
}

$Config = @'
#define MAJOR_VERSION 4
#define MINOR_VERSION 1
#define MICRO_VERSION 1
#define VERSION "4.1.1"
#define STATIC_IN_RELEASE static
#define HAVE_STRDUP 0
'@
Set-Content -Path (Join-Path $VendorDir "config.h") -Value $Config -NoNewline -Encoding Ascii

Write-Host "libqrencode 4.1.1 source ready at $VendorDir"
