# Diagnóstico das animações em loop: costura (último -> primeiro quadro) e deriva de posição.
# Uso: powershell -ExecutionPolicy Bypass -File analisar-loops.ps1
Add-Type -ReferencedAssemblies System.Drawing -TypeDefinition @'
using System; using System.Drawing; using System.Drawing.Imaging; using System.Runtime.InteropServices;
public static class Px {
  public static byte[] Load(string p, out int w, out int h) {
    using (var b = new Bitmap(p)) { w = b.Width; h = b.Height;
      var d = b.LockBits(new Rectangle(0,0,w,h), ImageLockMode.ReadOnly, PixelFormat.Format32bppArgb);
      var a = new byte[d.Stride*h]; Marshal.Copy(d.Scan0, a, 0, a.Length); b.UnlockBits(d); return a; } }
  // diferença média por pixel (0-255) entre dois quadros do mesmo tamanho
  public static double Diff(byte[] a, byte[] b) {
    if (a.Length != b.Length) return 255; long s = 0; int n = 0;
    for (int i = 0; i < a.Length; i += 4) { if (a[i+3] < 30 && b[i+3] < 30) continue; n++;
      s += Math.Abs(a[i]-b[i]) + Math.Abs(a[i+1]-b[i+1]) + Math.Abs(a[i+2]-b[i+2]) + Math.Abs(a[i+3]-b[i+3]); }
    return n == 0 ? 0 : s / (double)n / 4; }
  // centro x do contorno e linha mais baixa (pés)
  public static double[] Anchor(byte[] a, int w, int h) {
    int minX = w, maxX = 0, maxY = 0; double sy = 0; int n = 0;
    for (int y = 0; y < h; y++) for (int x = 0; x < w; x++) if (a[(y*w+x)*4+3] > 40) { if (x<minX) minX=x; if (x>maxX) maxX=x; maxY=y; sy+=y; n++; }
    return new double[] { (minX+maxX)/2.0, maxY, n == 0 ? 0 : sy/n, n }; }
}
'@
$base = Join-Path $PSScriptRoot '..\coveiro'
$dirs = 'south','south-south-east','south-east','east-south-east','east','east-north-east','north-east','north-north-east',
        'north','north-north-west','north-west','west-north-west','west','west-south-west','south-west','south-south-west'
$sets = [ordered]@{ walk = 'andar'; gunWalk = 'revolver/andar'; aimLoop = 'mira/parado' }
if ($args.Count) { $sets = [ordered]@{}; foreach ($a in $args) { $k, $v = $a -split '='; $sets[$k] = $v } }
$rows = foreach ($k in $sets.Keys) { foreach ($d in $dirs) {
  $fr = @(); $an = @()
  for ($i = 0; $i -lt 16; $i++) { $w = 0; $h = 0; $b = [Px]::Load((Join-Path $base "$($sets[$k])/$d/$i.png"), [ref]$w, [ref]$h); $fr += ,$b; $an += ,([Px]::Anchor($b, $w, $h)) }
  $steps = for ($i = 0; $i -lt 15; $i++) { [Px]::Diff($fr[$i], $fr[$i + 1]) }
  $avg = ($steps | Measure-Object -Average).Average; $seam = [Px]::Diff($fr[15], $fr[0])
  $dup = [Px]::Diff($fr[15], $fr[0]) -lt 1.5
  [pscustomobject]@{ set = $k; dir = $d; passo = [math]::Round($avg, 1); costura = [math]::Round($seam, 1); razao = [math]::Round($seam / [math]::Max($avg, 0.1), 2)
    derivaX = [math]::Round($an[15][0] - $an[0][0], 1); derivaPe = $an[15][1] - $an[0][1]; massa = [math]::Round(($an | ForEach-Object { $_[3] } | Measure-Object -Minimum).Minimum / [math]::Max(1, ($an | ForEach-Object { $_[3] } | Measure-Object -Maximum).Maximum), 2) }
} }
$rows | Format-Table -AutoSize | Out-String -Width 200
