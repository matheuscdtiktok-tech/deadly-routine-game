# Junta cada animação numa folha só (folha.png na pasta da animação) e gera folhas.js.
# Sem isso o jogo baixa ~4500 PNGs soltos e o GitHub Pages bloqueia ("Rate limit exceeded").
# Linhas = as 16 direções (na ordem do jogo), colunas = quadros. A borda transparente comum
# a todos os quadros é cortada; o deslocamento (ox, oy) vai para folhas.js.
# Rode de novo sempre que trocar sprites:  powershell -ExecutionPolicy Bypass -File empacotar.ps1
Add-Type -AssemblyName System.Drawing
Add-Type -ReferencedAssemblies System.Drawing -TypeDefinition @"
using System; using System.Drawing; using System.Drawing.Imaging; using System.Runtime.InteropServices;
public static class Folha {
  // caixa dos pixels visíveis: x0, y0, x1, y1 (x1/y1 exclusivos); vazio => null
  public static int[] Box(Bitmap b) {
    var d = b.LockBits(new Rectangle(0,0,b.Width,b.Height), ImageLockMode.ReadOnly, PixelFormat.Format32bppArgb);
    var a = new byte[d.Stride*b.Height]; Marshal.Copy(d.Scan0, a, 0, a.Length); b.UnlockBits(d);
    int x0=b.Width, y0=b.Height, x1=-1, y1=-1;
    for (int y=0; y<b.Height; y++) for (int x=0; x<b.Width; x++) if (a[y*d.Stride+x*4+3] > 0) { if(x<x0)x0=x; if(x>x1)x1=x; if(y<y0)y0=y; if(y>y1)y1=y; }
    return x1 < 0 ? null : new int[]{x0, y0, x1+1, y1+1}; }
}
"@
$dirs = 'south','south-south-east','south-east','east-south-east','east','east-north-east','north-east','north-north-east',
        'north','north-north-west','north-west','west-north-west','west','west-south-west','south-west','south-south-west'
$root = Split-Path $PSScriptRoot -Parent          # pasta matheus
$pastas = @('coveiro', 'inimigos\grinner') | ForEach-Object { Get-ChildItem (Join-Path $root $_) -Directory -Recurse } |
          Where-Object { (Test-Path (Join-Path $_.FullName 'south\0.png')) -or (Test-Path (Join-Path $_.FullName 'south.png')) }
$meta = [ordered]@{}
foreach ($p in $pastas) {
  $anim = Test-Path (Join-Path $p.FullName 'south\0.png')
  $n = if ($anim) { (Get-ChildItem (Join-Path $p.FullName 'south') -Filter *.png).Count } else { 1 }
  $files = foreach ($d in $dirs) { for ($i = 0; $i -lt $n; $i++) { if ($anim) { Join-Path $p.FullName "$d\$i.png" } else { Join-Path $p.FullName "$d.png" } } }
  if ($files | Where-Object { -not (Test-Path $_) }) { Write-Host "pulando $($p.Name): faltam quadros"; continue }
  $bms = $files | ForEach-Object { New-Object Drawing.Bitmap $_ }
  $x0 = 9999; $y0 = 9999; $x1 = 0; $y1 = 0
  foreach ($b in $bms) { $bx = [Folha]::Box($b); if ($bx) { $x0 = [math]::Min($x0, $bx[0]); $y0 = [math]::Min($y0, $bx[1]); $x1 = [math]::Max($x1, $bx[2]); $y1 = [math]::Max($y1, $bx[3]) } }
  $cw = $x1 - $x0; $ch = $y1 - $y0; $fw = $bms[0].Width; $fh = $bms[0].Height
  $sheet = New-Object Drawing.Bitmap ($cw * $n), ($ch * 16), ([Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $gr = [Drawing.Graphics]::FromImage($sheet); $gr.CompositingMode = 'SourceCopy'; $gr.InterpolationMode = 'NearestNeighbor'
  for ($k = 0; $k -lt $bms.Count; $k++) {
    $r = [math]::Floor($k / $n); $c = $k % $n
    $gr.DrawImage($bms[$k], (New-Object Drawing.Rectangle ($c * $cw), ($r * $ch), $cw, $ch), (New-Object Drawing.Rectangle $x0, $y0, $cw, $ch), 'Pixel')
  }
  $gr.Dispose(); $bms | ForEach-Object { $_.Dispose() }
  $sheet.Save((Join-Path $p.FullName 'folha.png'), [Drawing.Imaging.ImageFormat]::Png); $sheet.Dispose()
  $key = '../' + ($p.FullName.Substring($root.Length + 1) -replace '\\', '/')
  $meta[$key] = [ordered]@{ n = $n; ox = $x0; oy = $y0; cw = $cw; ch = $ch; w = $fw; h = $fh }
  Write-Host ("{0}: {1} quadros, celula {2}x{3}" -f $key, $n, $cw, $ch)
}
$js = "// gerado por empacotar.ps1: uma folha por animação (16 linhas de direções x n quadros)`nwindow.SHEETS = " + ($meta | ConvertTo-Json -Compress -Depth 4) + ";`n"
[IO.File]::WriteAllText((Join-Path $PSScriptRoot 'folhas.js'), $js)
"folhas.js gerado ($($meta.Count) folhas)"
