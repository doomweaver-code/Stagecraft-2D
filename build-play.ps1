# Build only the files intended for browser testing and static hosting.
$ErrorActionPreference = 'Stop'
$dist = Join-Path $PSScriptRoot 'dist'
$out = Join-Path $dist 'play'
New-Item -ItemType Directory -Path $out -Force | Out-Null
$files = foreach ($game in 'neon-rain','the-ledger','starter') {
    & "$PSScriptRoot/build.ps1" -Game $game -InlineAll | Out-Host
    Copy-Item -LiteralPath "$dist/$game.html" -Destination $out -PassThru
}
$files += Copy-Item -LiteralPath "$PSScriptRoot/play/index.html" -Destination $out -PassThru
$files += Copy-Item -LiteralPath "$PSScriptRoot/games/neon-rain/assets/bg/street.jpg" -Destination $out -PassThru
$files += Copy-Item -LiteralPath "$PSScriptRoot/LICENSE.md" -Destination "$out/LICENSE.txt" -PassThru
Compress-Archive -LiteralPath $files.FullName -DestinationPath "$dist/Stagecraft-2D-Play.zip" -Force
