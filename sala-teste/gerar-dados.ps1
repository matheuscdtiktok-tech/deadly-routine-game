# Gera sprites-data.js: ponto dos pés de cada animação/direção e o quadro do clarão do tiro.
# Rode de novo sempre que trocar sprites:  powershell -ExecutionPolicy Bypass -File gerar-dados.ps1
Add-Type -AssemblyName System.Drawing
$base = Join-Path $PSScriptRoot '..\coveiro'
$dirs = 'south','south-south-east','south-east','east-south-east','east','east-north-east','north-east','north-north-east',
        'north','north-north-west','north-west','west-north-west','west','west-south-west','south-west','south-south-west'

function Get-Bits($path) {
  $bmp = New-Object Drawing.Bitmap $path
  $rect = New-Object Drawing.Rectangle 0, 0, $bmp.Width, $bmp.Height
  $data = $bmp.LockBits($rect, 'ReadOnly', [Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $bytes = New-Object byte[] ($data.Stride * $bmp.Height)
  [Runtime.InteropServices.Marshal]::Copy($data.Scan0, $bytes, 0, $bytes.Length)
  $r = @{ w = $bmp.Width; h = $bmp.Height; stride = $data.Stride; b = $bytes }
  $bmp.UnlockBits($data); $bmp.Dispose(); return $r
}
function Get-Anchor($path) {
  $p = Get-Bits $path; $minX = $p.w; $maxX = 0; $maxY = 0
  for ($y = 0; $y -lt $p.h; $y++) { $row = $y * $p.stride
    for ($x = 0; $x -lt $p.w; $x++) { if ($p.b[$row + $x * 4 + 3] -gt 40) { if ($x -lt $minX) { $minX = $x }; if ($x -gt $maxX) { $maxX = $x }; $maxY = $y } } }
  return @{ ax = ($minX + $maxX) / 2; ay = $maxY }
}
function Get-FireCount($path) {  # pixels "fogo" (B,G,R,A na memória)
  $p = Get-Bits $path; $n = 0
  for ($i = 0; $i -lt $p.b.Length; $i += 4) { if ($p.b[$i + 3] -gt 40 -and $p.b[$i + 2] -gt 200 -and $p.b[$i + 1] -gt 110 -and $p.b[$i] -lt 110) { $n++ } }
  return $n
}

$sets = [ordered]@{ idle = 'rotacoes/{d}.png'; walk = 'andar/{d}/0.png'; gunIdle = 'revolver/rotacoes/{d}.png'; gunWalk = 'revolver/andar/{d}/0.png';
                    aimIdle = 'mira/rotacoes/{d}.png'; aimLoop = 'mira/parado/{d}/0.png'; shot = 'mira/tiro/{d}/0.png' }
$out = [ordered]@{}
foreach ($k in $sets.Keys) {
  $o = [ordered]@{}
  foreach ($d in $dirs) {
    $f = Join-Path $base ($sets[$k] -replace '\{d\}', $d)
    if (Test-Path $f) { $a = Get-Anchor $f; $o[$d] = [ordered]@{ ax = $a.ax; ay = $a.ay } }
  }
  $out[$k] = $o
}
foreach ($d in $dirs) {
  $best = 0; $bestN = -1
  for ($i = 0; $i -lt 16; $i++) { $f = Join-Path $base "mira/tiro/$d/$i.png"; if (Test-Path $f) { $n = Get-FireCount $f; if ($n -gt $bestN) { $bestN = $n; $best = $i } } }
  $out.shot[$d].flash = $best
}
$json = $out | ConvertTo-Json -Depth 5 -Compress
Set-Content -Path (Join-Path $PSScriptRoot 'sprites-data.js') -Value ("window.SPRITE_DATA = $json;") -Encoding utf8
Write-Output 'sprites-data.js gerado'
