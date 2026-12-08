# Gera sprites-data.js: ponto dos pés de cada animação/direção e o quadro do clarão do tiro.
# Rode de novo sempre que trocar sprites:  powershell -ExecutionPolicy Bypass -File gerar-dados.ps1
Add-Type -AssemblyName System.Drawing
Add-Type -ReferencedAssemblies System.Drawing -TypeDefinition @"
using System; using System.Drawing; using System.Drawing.Imaging; using System.Runtime.InteropServices;
public static class Px {
  public static byte[] Load(string p) {
    using (var b = new Bitmap(p)) { var d = b.LockBits(new Rectangle(0,0,b.Width,b.Height), ImageLockMode.ReadOnly, PixelFormat.Format32bppArgb);
      var a = new byte[d.Stride*b.Height]; Marshal.Copy(d.Scan0, a, 0, a.Length); b.UnlockBits(d); return a; } }
  public static double Diff(byte[] a, byte[] b) {
    if (a.Length != b.Length) return 255; long s = 0; int n = 0;
    for (int i = 0; i < a.Length; i += 4) { if (a[i+3] < 30 && b[i+3] < 30) continue; n++;
      s += Math.Abs(a[i]-b[i]) + Math.Abs(a[i+1]-b[i+1]) + Math.Abs(a[i+2]-b[i+2]) + Math.Abs(a[i+3]-b[i+3]); }
    return n == 0 ? 0 : s / (double)n / 4; }
  // fração de pixels "quentes" (laranja/amarelo): detecta quadros tingidos pelo clarão
  public static double Warm(byte[] a) { int n = 0, w = 0;
    for (int i = 0; i < a.Length; i += 4) { if (a[i+3] < 40) continue; n++; int B=a[i],G=a[i+1],R=a[i+2]; if (R > 150 && R - B > 90 && G > 70) w++; }
    return n == 0 ? 0 : w / (double)n; }
  // linha mais baixa com pixel opaco (o chão do quadro)
  public static int Bottom(string p) { var a = Load(p); int w; using (var b = new Bitmap(p)) w = b.Width; int h = a.Length / (w*4);
    for (int y = h-1; y >= 0; y--) for (int x = 0; x < w; x++) if (a[y*w*4 + x*4 + 3] > 40) return y; return 0; }
  // centro dos pés: meio das últimas 11 linhas com pixel opaco
  public static double FeetX(string p) { var a = Load(p); int w; using (var b = new Bitmap(p)) w = b.Width; int h = a.Length / (w*4); int my = 0;
    for (int y = h-1; y >= 0 && my == 0; y--) for (int x = 0; x < w; x++) if (a[y*w*4 + x*4 + 3] > 40) { my = y; break; }
    int x0 = w, x1 = 0; for (int y = Math.Max(0, my-10); y <= my; y++) for (int x = 0; x < w; x++) if (a[y*w*4 + x*4 + 3] > 40) { if (x < x0) x0 = x; if (x > x1) x1 = x; }
    return (x0 + x1) / 2.0; }
  // melhor trecho para repetir sem "pulo": devolve {inicio, tamanho}
  public static int[] BestLoop(string[] paths) {
    int N = paths.Length; var f = new byte[N][]; for (int i = 0; i < N; i++) f[i] = Load(paths[i]);
    double avg = 0; for (int i = 0; i < N-1; i++) avg += Diff(f[i], f[i+1]); avg /= N-1;
    double seam = Diff(f[N-1], f[0]);
    if (seam >= 0.35*avg && seam <= 1.15*avg) return new int[] { 0, N };
    int bs = 0, bl = N; double bc = double.MaxValue;
    for (int s0 = 0; s0 < N; s0++) for (int t = s0 + 12; t < N; t++) { double c = Diff(f[t], f[s0]) / avg; if (c < 0.35) c = 0.6; // igual demais = quadro repetido
      double cost = Math.Abs(c - 0.85) - (t - s0) * 0.01; if (cost < bc) { bc = cost; bs = s0; bl = t - s0; } }
    double natural = Math.Abs(seam/avg - 0.85) - N * 0.01;
    return natural <= bc ? new int[] { 0, N } : new int[] { bs, bl }; }
}
"@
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
function Get-Anchor($path) {  # ponto dos pés: centro das últimas linhas (braço/arma esticados não puxam o corpo de lado)
  $p = Get-Bits $path; $maxY = 0
  for ($y = 0; $y -lt $p.h; $y++) { $row = $y * $p.stride
    for ($x = 0; $x -lt $p.w; $x++) { if ($p.b[$row + $x * 4 + 3] -gt 40) { $maxY = $y; break } } }
  $minX = $p.w; $maxX = 0
  for ($y = [math]::Max(0, $maxY - 10); $y -le $maxY; $y++) { $row = $y * $p.stride
    for ($x = 0; $x -lt $p.w; $x++) { if ($p.b[$row + $x * 4 + 3] -gt 40) { if ($x -lt $minX) { $minX = $x }; if ($x -gt $maxX) { $maxX = $x } } } }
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
                    reload = 'revolver/recarregar/{d}/0.png'; roll = 'rolar/{d}/0.png'; gunRoll = 'revolver/rolar/{d}/0.png';
                    runAim = 'mira/correr/{d}/0.png'; idleLoop = 'parado/{d}/0.png'; gunIdleLoop = 'revolver/parado/{d}/0.png';
                    # inimigo: The Grinner
                    grIdle = '../inimigos/grinner/parado/{d}/0.png'; grWalk = '../inimigos/grinner/andar/{d}/0.png';
                    grShoot = '../inimigos/grinner/tiro/{d}/0.png'; grLaugh = '../inimigos/grinner/risada/{d}/0.png';
                    grMelee = '../inimigos/grinner/golpe/{d}/0.png'; grDeathA = '../inimigos/grinner/morte-cabeca/{d}/0.png';
                    grTwitchA = '../inimigos/grinner/espasmo-cabeca/{d}/0.png'; grDeathB = '../inimigos/grinner/morte-braco/{d}/0.png';
                    grTwitchB = '../inimigos/grinner/espasmo-braco/{d}/0.png' }
$out = [ordered]@{}
foreach ($k in $sets.Keys) {
  $o = [ordered]@{}
  foreach ($d in $dirs) {
    $f = Join-Path $base ($sets[$k] -replace '\{d\}', $d)
    if (Test-Path $f) { $a = Get-Anchor $f; $ay = $a.ay
      # animação: o chão é o ponto mais baixo entre todos os quadros (no quadro 0 ele pode estar no ar, correndo)
      if ($f.EndsWith('0.png') -and (Split-Path $f -Leaf) -eq '0.png') { $dirF = Split-Path $f -Parent
        $sx = 0.0; $nx = 0
        for ($i = 0; $i -lt 16; $i++) { $fi = Join-Path $dirF ([string]$i + '.png'); if (Test-Path $fi) { $ay = [math]::Max($ay, [Px]::Bottom($fi)); $sx += [Px]::FeetX($fi); $nx++ } }
        $a.ax = [math]::Round($sx / $nx * 2) / 2 }
      $o[$d] = [ordered]@{ ax = $a.ax; ay = $ay } }
  }
  $out[$k] = $o
}
# Todas as animações em loop (andar, parado, mirar, correr atirando) são geradas com o 1º e o último quadro
# iguais, então o loop já fecha sem emenda: não precisa mais procurar trecho nem pular quadros do tiro.
# --- pose padrão de mira (mira/padrao): mesma pose nas 16 direções, lado oeste espelhado do leste ---
# boca do cano = pixel opaco mais longe do peito dentro de um cone estreito na direção da mira
$std = [ordered]@{}
$fixoStd = @{ 'south' = @(65, 60); 'north' = @(66, 50); 'south-south-east' = @(100, 52); 'south-south-west' = @(27, 52); 'north-north-east' = @(97, 37); 'north-north-west' = @(30, 37) }   # arma apontada para a câmera / escondida atrás do corpo
foreach ($d in $dirs) {
  $f = Join-Path $base "mira/padrao/$d.png"; if (-not (Test-Path $f)) { continue }
  $a = Get-Anchor $f; $p = Get-Bits $f; $w = $p.stride / 4
  $i8 = [array]::IndexOf($dirs, $d); $ang = $i8 * [math]::PI / 8
  $ux = [math]::Sin($ang); $uy = [math]::Cos($ang); $cx = $a.ax; $cy = $a.ay - 65
  $best = $null; $bd = 0
  for ($y = 0; $y -lt $p.h; $y++) { for ($x = 0; $x -lt $p.w; $x++) {
    if ($p.b[$y * $p.stride + $x * 4 + 3] -lt 120) { continue }
    $dx = $x - $cx; $dy = $y - $cy; $l = [math]::Sqrt($dx * $dx + $dy * $dy); if ($l -lt 20) { continue }
    $along = $dx * $ux + $dy * $uy; if ($along / $l -lt 0.9) { continue }
    if ($along -gt $bd) { $bd = $along; $best = @($x, $y) } } }
  # âncora pelos pés (as últimas linhas), não pelo sprite inteiro: o braço esticado não puxa o corpo de lado
  $fx0 = $p.w; $fx1 = 0
  for ($y = $a.ay - 10; $y -le $a.ay; $y++) { for ($x = 0; $x -lt $p.w; $x++) { if ($p.b[$y * $p.stride + $x * 4 + 3] -gt 40) { if ($x -lt $fx0) { $fx0 = $x }; if ($x -gt $fx1) { $fx1 = $x } } } }
  $o = [ordered]@{ ax = ($fx0 + $fx1) / 2; ay = $a.ay }
  $key = $dirs[$i8]
  if ($fixoStd.Contains($key)) { $o.fx = $fixoStd[$key][0]; $o.fy = $fixoStd[$key][1] }
  elseif ($best) { $o.fx = $best[0]; $o.fy = $best[1] }
  $std[$d] = $o
}
$out.aimStd = $std
$json = $out | ConvertTo-Json -Depth 5 -Compress
Set-Content -Path (Join-Path $PSScriptRoot 'sprites-data.js') -Value ("window.SPRITE_DATA = $json;") -Encoding utf8
Write-Output 'sprites-data.js gerado'
