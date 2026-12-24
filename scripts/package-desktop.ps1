# Packages the release desktop app (npm run desktop:release) as a portable zip for GitHub Releases:
#   release/PokeFocus-<version>-windows-x64.zip
#     PokeFocus.exe          the app (desktop/src-tauri, release build)
#     web/                   the exported web app it serves (desktop/web); the exe finds it beside itself
#     WebView2Loader.dll     only if the build produced one next to the exe
#     README.txt             how to run it
# Unzipped anywhere the user can write (it keeps its sign-in and pet state in a `data` folder beside the exe).
# Run from the project root after `npm run desktop:release`:  powershell -File scripts/package-desktop.ps1

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$conf = Get-Content (Join-Path $root 'desktop/src-tauri/tauri.conf.json') -Raw | ConvertFrom-Json
$version = $conf.version
$target = Join-Path $root 'desktop/src-tauri/target/release'
$exe = Join-Path $target 'pokefocus-desktop.exe'
$web = Join-Path $root 'desktop/web'

if (-not (Test-Path $exe)) { throw "No release build at $exe. Run: npm run desktop:release" }
if (-not (Test-Path (Join-Path $web 'index.html'))) { throw "No exported web app at $web. Run: npm run desktop:release" }

$name = "PokeFocus-$version-windows-x64"
$out = Join-Path $root 'release'
$stage = Join-Path $out $name
if (Test-Path $stage) { Remove-Item -Recurse -Force $stage }
New-Item -ItemType Directory -Force $stage | Out-Null

Copy-Item $exe (Join-Path $stage 'PokeFocus.exe')
Copy-Item $web (Join-Path $stage 'web') -Recurse
$loader = Join-Path $target 'WebView2Loader.dll'
# The app will not start without it (Windows shows "WebView2Loader.dll was not found"), so a package without it is refused.
if (-not (Test-Path $loader)) { throw "No WebView2Loader.dll next to the build at $loader. Run: npm run desktop:release" }
Copy-Item $loader $stage

@"
PokeFocus $version for Windows (64-bit)

1. Unzip this folder somewhere you can write to (for example Documents or D:\Apps), not Program Files.
2. Run PokeFocus.exe. It sits in the tray: left-click opens the app, right-click has Take out / Quit.
3. Sign in with your PokeFocus account. Your timer, progress and partner sync with your other devices.

Needs Microsoft Edge WebView2, which Windows 10 (recent updates) and Windows 11 already include.
Your sign-in and pet settings are kept in the 'data' folder that appears next to PokeFocus.exe.

Unofficial fan project, not affiliated with Nintendo, Game Freak, Creatures Inc. or The Pokemon Company.
"@ | Set-Content -Encoding utf8 (Join-Path $stage 'README.txt')

$zip = Join-Path $out "$name.zip"
if (Test-Path $zip) { Remove-Item -Force $zip }
Compress-Archive -Path $stage -DestinationPath $zip
"{0} ({1:N1} MB)" -f $zip, ((Get-Item $zip).Length / 1MB)
