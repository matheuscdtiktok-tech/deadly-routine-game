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
function Get-Fire($path) {  # pixels "fogo" (B,G,R,A na memória): quantidade e centro
  $p = Get-Bits $path; $n = 0; $sx = 0; $sy = 0
  for ($i = 0; $i -lt $p.b.Length; $i += 4) { if ($p.b[$i + 3] -gt 40 -and $p.b[$i + 2] -gt 200 -and $p.b[$i + 1] -gt 110 -and $p.b[$i] -lt 110) {
    $n++; $px = $i / 4; $sx += $px % ($p.stride / 4); $sy += [math]::Floor($px / ($p.stride / 4)) } }
  if ($n -eq 0) { return @{ n = 0; x = 0; y = 0 } }
  return @{ n = $n; x = [math]::Round($sx / $n); y = [math]::Round($sy / $n) }
}

function Test-Fire($p, $i) { return ($p.b[$i + 3] -gt 40 -and $p.b[$i + 2] -gt 235 -and $p.b[$i + 1] -gt 190 -and $p.b[$i] -lt 170) }  # amarelo vivo do clarão
function Get-FireDiff($shotPath, $restPath, $ang) {  # fogo no quadro do tiro longe de qualquer fogo do quadro parado
  $a = Get-Bits $shotPath; $r = Get-Bits $restPath; $w = $a.stride / 4; $rw = $r.stride / 4
  $rest = New-Object 'System.Collections.Generic.HashSet[int]'
  for ($i = 0; $i -lt $r.b.Length; $i += 4) { if (Test-Fire $r ($i)) { $px = $i / 4; $x = $px % $rw; $y = [math]::Floor($px / $rw)
    for ($oy = -6; $oy -le 6; $oy++) { for ($ox = -6; $ox -le 6; $ox++) { [void]$rest.Add(($y + $oy) * 1000 + $x + $ox) } } } }
  $pts = New-Object System.Collections.Generic.List[object]
  for ($i = 0; $i -lt $a.b.Length; $i += 4) { if (Test-Fire $a $i) { $px = $i / 4; $x = $px % $w; $y = [math]::Floor($px / $w)
    if (-not $rest.Contains($y * 1000 + $x)) { $pts.Add(@($x, $y)) } } }
  if ($pts.Count -eq 0) { return @{ n = 0 } }
  # o clarão fica na ponta: pega o ponto de fogo mais longe do peito e a média ao redor dele
  $an = Get-Anchor $shotPath; $cx = $an.ax; $cy = $an.ay - 65
  # só vale fogo dentro de um cone na direção do cano (exclui reflexos no corpo e nos sapatos)
  $ux = [math]::Sin($ang); $uy = [math]::Cos($ang)
  $cone = @($pts | Where-Object { $dx = $_[0] - $cx; $dy = $_[1] - $cy; $l = [math]::Sqrt($dx * $dx + $dy * $dy); $l -gt 12 -and ($dx * $ux + $dy * $uy) / $l -gt 0.6 })
  if ($cone.Count -gt 0) { $pts = $cone } else { return @{ n = 0 } }
  $far = $pts | Sort-Object { ($_[0] - $cx) * ($_[0] - $cx) + ($_[1] - $cy) * ($_[1] - $cy) } -Descending | Select-Object -First 1
  $near = @($pts | Where-Object { [math]::Abs($_[0] - $far[0]) -le 16 -and [math]::Abs($_[1] - $far[1]) -le 16 })
  $sx = ($near | ForEach-Object { $_[0] } | Measure-Object -Sum).Sum; $sy = ($near | ForEach-Object { $_[1] } | Measure-Object -Sum).Sum
  return @{ n = $near.Count; x = [math]::Round($sx / $near.Count); y = [math]::Round($sy / $near.Count) }
}

# clarão conferido a olho onde a detecção erra (arma apontando para a câmera / pose virada)
$fixo = @{ 'south' = @(95, 95); 'south-south-west' = @(40, 75); 'south-south-east' = @(153, 73); 'south-west' = @(20, 127) }

$sets = [ordered]@{ idle = 'rotacoes/{d}.png'; walk = 'andar/{d}/0.png'; gunIdle = 'revolver/rotacoes/{d}.png'; gunWalk = 'revolver/andar/{d}/0.png';
                    aimIdle = 'mira/rotacoes/{d}.png'; aimLoop = 'mira/parado/{d}/0.png'; shot = 'mira/tiro/{d}/0.png';
                    reload = 'revolver/recarregar/{d}/0.png'; roll = 'rolar/{d}/0.png'; gunRoll = 'revolver/rolar/{d}/0.png' }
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
  $best = 0; $bestF = @{ n = -1 }
  for ($i = 0; $i -lt 16; $i++) { $f = Join-Path $base "mira/tiro/$d/$i.png"; if (Test-Path $f) { $r = Get-Fire $f; if ($r.n -gt $bestF.n) { $bestF = $r; $best = $i } } }
  if (-not $out.shot.Contains($d)) { continue }
  $out.shot[$d].flash = $best
  # ponto do clarão (boca do cano) no quadro do tiro, para a luz e a bala saírem dali
  # (só os pixels de fogo que não existem no quadro de descanso: tira a chama da vela da cabeça)
  $m = Get-FireDiff (Join-Path $base "mira/tiro/$d/$best.png") (Join-Path $base "mira/parado/$d/0.png") ([array]::IndexOf($dirs, $d) * [math]::PI / 8)
  if ($m.n -gt 3) { $out.shot[$d].fx = $m.x; $out.shot[$d].fy = $m.y }
  if ($fixo.Contains($d)) { $out.shot[$d].fx = $fixo[$d][0]; $out.shot[$d].fy = $fixo[$d][1] }
}
$json = $out | ConvertTo-Json -Depth 5 -Compress
Set-Content -Path (Join-Path $PSScriptRoot 'sprites-data.js') -Value ("window.SPRITE_DATA = $json;") -Encoding utf8
Write-Output 'sprites-data.js gerado'
