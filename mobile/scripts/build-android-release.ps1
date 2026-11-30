[CmdletBinding()]
param(
    [string]$AndroidSdk = $env:ANDROID_HOME,
    [string]$CxxRoot = '',
    [string]$ApiUrl = '',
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
if ([string]::IsNullOrWhiteSpace($ApiUrl) -and -not (Test-Path -LiteralPath (Join-Path $mobileRoot 'android\gradlew.bat'))) {
    throw 'Generate native Android first: npx expo prebuild --platform android --no-install'
}
$targetApi = $null
if (-not [string]::IsNullOrWhiteSpace($ApiUrl)) {
    if (-not [Uri]::TryCreate($ApiUrl.Trim(), [UriKind]::Absolute, [ref]$targetApi) -or
        $targetApi.Scheme -notin @('http', 'https') -or $targetApi.UserInfo -or
        $targetApi.Query -or $targetApi.Fragment -or
        $targetApi.AbsolutePath.TrimEnd('/') -notin @('', '/api/v1')) {
        throw 'ApiUrl must be an HTTP(S) origin, optionally ending in /api/v1, without credentials, query or fragment.'
    }
}
if ([string]::IsNullOrWhiteSpace($CxxRoot)) {
    $CxxRoot = Join-Path ([IO.Path]::GetTempPath()) 'smartres-cxx'
}
$CxxRoot = [IO.Path]::GetFullPath($CxxRoot)
New-Item -ItemType Directory -Path $CxxRoot -Force | Out-Null
$previousSdk = $env:ANDROID_HOME
$previousStaging = $env:MOBILE_CXX_ROOT
$previousApi = $env:EXPO_PUBLIC_API_URL
$previousCamera = $env:EXPO_PUBLIC_GO2RTC_URL
try {
    $env:ANDROID_HOME = $AndroidSdk
    $env:MOBILE_CXX_ROOT = $CxxRoot
    if ($targetApi) {
        $env:EXPO_PUBLIC_API_URL = $targetApi.GetLeftPart([UriPartial]::Authority)
        $env:EXPO_PUBLIC_GO2RTC_URL = "$($env:EXPO_PUBLIC_API_URL)/go2rtc"
        Push-Location $mobileRoot
        try {
            # Use the same endpoint while generating native security config and bundling JS.
            & node .\node_modules\expo\bin\cli prebuild --platform android --no-install
            if ($LASTEXITCODE -ne 0) { throw "Android prebuild failed (exit $LASTEXITCODE)." }
        } finally { Pop-Location }
    }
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
    $env:EXPO_PUBLIC_API_URL = $previousApi
    $env:EXPO_PUBLIC_GO2RTC_URL = $previousCamera
}
