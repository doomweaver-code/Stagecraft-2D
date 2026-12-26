# Builds games\<Game> and wraps it in Electron: dist\<Name>-Windows.zip and dist\<Name>-Linux.tar.gz
param([string]$Game = "the-ledger", [string]$Name = "TheLedger", [string]$Electron = "45.3.4")
$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot; $dist = Join-Path $root 'dist'; $cache = Join-Path $root '.electron-cache'
New-Item -ItemType Directory -Force $dist, $cache | Out-Null
& (Join-Path $root 'build.ps1') -Game $Game

$app = Join-Path $dist 'app'
if (Test-Path $app) { Remove-Item -Recurse -Force $app }
New-Item -ItemType Directory $app | Out-Null
Copy-Item (Join-Path $dist "$Game.html") (Join-Path $app 'index.html')
Copy-Item (Join-Path $root 'wrapper\*') $app
$title = (Get-Content (Join-Path $root "games\$Game\game.json") -Raw | ConvertFrom-Json).title
@{ name = $Game; productName = ($title -split ' — ')[0]; version = '1.0.0'; main = 'main.js' } | ConvertTo-Json -Compress |
  Set-Content (Join-Path $app 'package.json') -Encoding utf8NoBOM

$exeName = $Name.ToLower() -replace '[^a-z0-9]+', '-'
foreach ($p in @(@{ os = 'win32'; dir = "$Name-Windows"; exe = 'electron.exe'; to = "$Name.exe" },
                 @{ os = 'linux'; dir = "$Name-Linux"; exe = 'electron'; to = $exeName })) {
  $zip = Join-Path $cache "electron-v$Electron-$($p.os)-x64.zip"
  if (-not (Test-Path $zip)) { gh release download "v$Electron" -R electron/electron -p (Split-Path $zip -Leaf) -D $cache }
  $out = Join-Path $dist $p.dir
  if (Test-Path $out) { Remove-Item -Recurse -Force $out }
  Expand-Archive $zip $out
  Rename-Item (Join-Path $out $p.exe) $p.to
  Remove-Item (Join-Path $out 'resources\default_app.asar') -ErrorAction SilentlyContinue
  Copy-Item -Recurse $app (Join-Path $out 'resources\app')
}

$linux = Join-Path $dist "$Name-Linux"
"#!/bin/sh`nexec `"`$(dirname `"`$0`")/$exeName`" --no-sandbox `"`$@`"`n" | Set-Content -NoNewline (Join-Path $linux 'start.sh') -Encoding ascii

# tar.gz (keeps Linux executable bits; zip from Windows would lose them)
$tgz = Join-Path $dist "$Name-Linux.tar.gz"; if (Test-Path $tgz) { Remove-Item $tgz }
$fs = [IO.File]::Create($tgz); $gz = [IO.Compression.GZipStream]::new($fs, [IO.Compression.CompressionLevel]::Optimal)
$tw = [System.Formats.Tar.TarWriter]::new($gz, [System.Formats.Tar.TarEntryFormat]::Pax, $false)
$exec = "^($exeName|start\.sh|chrome-sandbox|chrome_crashpad_handler|.*\.so(\.\d+)?)$"
foreach ($f in Get-ChildItem $linux -Recurse -File) {
  $rel = "$Name/" + ($f.FullName.Substring($linux.Length + 1) -replace '\\', '/')
  $e = [System.Formats.Tar.PaxTarEntry]::new([System.Formats.Tar.TarEntryType]::RegularFile, $rel)
  $e.Mode = [IO.UnixFileMode]([Convert]::ToInt32($(if ($f.Name -match $exec) { '755' } else { '644' }), 8))
  $s = $f.OpenRead(); $e.DataStream = $s; $tw.WriteEntry($e); $s.Dispose()
}
$tw.Dispose(); $gz.Dispose(); $fs.Dispose()

$wz = Join-Path $dist "$Name-Windows.zip"; if (Test-Path $wz) { Remove-Item $wz }
Compress-Archive (Join-Path $dist "$Name-Windows\*") $wz
Get-ChildItem $dist -File | ForEach-Object { "{0}  {1:N0} MB" -f $_.Name, ($_.Length / 1MB) }

