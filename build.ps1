# Builds a game into one self-contained HTML file: dist\<game>.html
#   .\build.ps1 -Game the-ledger
# Script order: engine\gfx.js, engine\city.js, the game's scripts (game.json), engine\core.js, engine\walk.js, engine\sim.js, engine\case.js, engine\det.js, engine\rel.js, engine\chase.js, engine\cine.js, engine\act.js, engine\ded.js, engine\deco.js, engine\adbg.js, engine\ui.js, engine\menu.js, engine\boot.js.
# Everything is concatenated into a single <script> so function declarations are shared across files.
# ASSET('path') in game scripts is replaced by a data: URL of games\<game>\assets\<path>.
param([string]$Game = 'the-ledger', [switch]$InlineAll, [string]$ProjectRoot = $PSScriptRoot, [string]$OutputName = $Game)
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path -LiteralPath $ProjectRoot).Path
$G = Join-Path $root "games\$Game"
$cfg = [IO.File]::ReadAllText("$G\game.json", [Text.Encoding]::UTF8) | ConvertFrom-Json
$mime = @{ '.jpg' = 'image/jpeg'; '.jpeg' = 'image/jpeg'; '.png' = 'image/png'; '.webp' = 'image/webp'; '.gif' = 'image/gif'; '.mp3' = 'audio/mpeg'; '.ogg' = 'audio/ogg'; '.wav' = 'audio/wav'; '.webm' = 'video/webm'; '.mp4' = 'video/mp4'; '.ttf' = 'font/ttf' }
$assetBytes = 0
if (Test-Path "$G\assets") {
  $assetBytes = (Get-ChildItem "$G\assets" -Recurse -File | Measure-Object -Property Length -Sum).Sum
}
$useExternalAssets = (-not $InlineAll) -and ($assetBytes -gt 50MB)

function Read([string]$p) { ([IO.File]::ReadAllText($p, [Text.Encoding]::UTF8)) -replace "`r`n", "`n" }
function WriteInlined([IO.StreamWriter]$w, [string]$src) {
  if ($useExternalAssets) {
    $w.Write($src)
    return
  }
  $rx = [regex]"ASSET\('([^']+)'\)"
  $pos = 0
  foreach ($m in $rx.Matches($src)) {
    if ($m.Index -gt $pos) { $w.Write($src.Substring($pos, $m.Index - $pos)) }
    $rel = $m.Groups[1].Value
    $p = Join-Path "$G\assets" $rel
    if (-not (Test-Path $p)) { throw "missing asset: $rel" }
    $t = $mime[[IO.Path]::GetExtension($p).ToLower()]
    if (-not $t) { throw "unknown asset type: $p" }
    $w.Write("'data:$t;base64,")
    $w.Write([Convert]::ToBase64String([IO.File]::ReadAllBytes($p)))
    $w.Write("'")
    $pos = $m.Index + $m.Length
  }
  if ($pos -lt $src.Length) { $w.Write($src.Substring($pos)) }
}

New-Item -ItemType Directory -Force "$root\dist" | Out-Null
$out = "$root\dist\$OutputName.html"
$shell = (Read "$PSScriptRoot\engine\shell.html").Replace('{{TITLE}}', $cfg.title)
$idxA = $shell.IndexOf('{{AUDIO}}')
$idxS = $shell.IndexOf('{{SCRIPT}}')

$w = New-Object IO.StreamWriter($out, $false, (New-Object Text.UTF8Encoding $false), 65536)
try {
  $w.Write($shell.Substring(0, $idxA))
  if ($useExternalAssets) { $w.Write("window.ASSET = function(p) { return '../games/$Game/assets/' + p; };`n") }
  if ($cfg.audio) { WriteInlined $w (Read "$G\$($cfg.audio)") }
  $w.Write($shell.Substring($idxA + 9, $idxS - ($idxA + 9)))
  $w.Write((Read "$PSScriptRoot\engine\gfx.js"))
  $w.Write("// ===== engine/city.js =====`n")
  $w.Write((Read "$PSScriptRoot\engine\city.js"))
  foreach ($s in $cfg.scripts) {
    $w.Write("// ===== games/$Game/$s =====`n")
    WriteInlined $w (Read "$G\$s")
  }
  foreach ($s in 'core.js', 'walk.js', 'sim.js', 'case.js', 'det.js', 'rel.js', 'chase.js', 'cine.js', 'act.js', 'ded.js', 'deco.js', 'adbg.js', 'ui.js', 'menu.js', 'boot.js') {
    $w.Write("// ===== engine/$s =====`n")
    $w.Write((Read "$PSScriptRoot\engine\$s"))
  }
  $w.Write($shell.Substring($idxS + 10))
} finally {
  $w.Dispose()
}
"built $out ($([math]::Round((Get-Item $out).Length / 1MB, 2)) MB)"

