[CmdletBinding()]
param(
    [string]$AndroidSdk = $env:ANDROID_HOME,
    [string]$CxxRoot = '',
    [ValidateSet('arm64-v8a', 'x86_64')]
    [string]$Architecture = 'arm64-v8a'
)

$ErrorActionPreference = 'Stop'
$mobileRoot = Split-Path -Parent $PSScriptRoot
if ([string]::IsNullOrWhiteSpace($AndroidSdk)) {
    $AndroidSdk = Join-Path $env:LOCALAPPDATA 'Android\Sdk'
}
if (-not (Test-Path -LiteralPath (Join-Path $AndroidSdk 'cmake\3.31.6\bin\ninja.exe'))) {
    throw 'Install Android SDK CMake 3.31.6 first (Ninja 1.12+ is needed for Windows long paths).'
}
if (-not (Test-Path -LiteralPath (Join-Path $mobileRoot 'android\gradlew.bat'))) {
    throw 'Generate native Android first: npx expo prebuild --platform android --no-install'
}
if ([string]::IsNullOrWhiteSpace($CxxRoot)) {
    $CxxRoot = Join-Path ([IO.Path]::GetTempPath()) 'smartres-cxx'
}
$CxxRoot = [IO.Path]::GetFullPath($CxxRoot)
New-Item -ItemType Directory -Path $CxxRoot -Force | Out-Null
$previousSdk = $env:ANDROID_HOME
$previousStaging = $env:MOBILE_CXX_ROOT
try {
    $env:ANDROID_HOME = $AndroidSdk
    $env:MOBILE_CXX_ROOT = $CxxRoot
    Push-Location (Join-Path $mobileRoot 'android')
    try {
        & .\gradlew.bat :app:assembleRelease --no-daemon --max-workers=1 `
            '-Pandroid.cmakeVersion=3.31.6' '-Dorg.gradle.parallel=false' `
            "-PreactNativeArchitectures=$Architecture" `
            -I (Join-Path $PSScriptRoot 'android-low-memory.gradle')
        if ($LASTEXITCODE -ne 0) { throw "Android Release build failed (exit $LASTEXITCODE)." }
    } finally { Pop-Location }
    Write-Output (Join-Path $mobileRoot 'android\app\build\outputs\apk\release\app-release.apk')
} finally {
    $env:ANDROID_HOME = $previousSdk
    $env:MOBILE_CXX_ROOT = $previousStaging
}
