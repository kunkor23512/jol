# Иконаларды жасау: icon.svg суретін System.Drawing арқылы PNG етіп салады (192, 512, maskable 512).
# Іске қосу (jol папкасында):  powershell -ExecutionPolicy Bypass -File tools\make-icons.ps1
# Ештеңе жүктемейді, тек kun\icons және qor\icons ішіне жазады.

Add-Type -AssemblyName System.Drawing
$root = Split-Path -Parent $PSScriptRoot

function New-Color($hex) { [System.Drawing.ColorTranslator]::FromHtml($hex) }

function RoundRect($g, $brush, $x, $y, $w, $h, $r) {
  $p = New-Object System.Drawing.Drawing2D.GraphicsPath
  $d = $r * 2
  $p.AddArc($x, $y, $d, $d, 180, 90)
  $p.AddArc($x + $w - $d, $y, $d, $d, 270, 90)
  $p.AddArc($x + $w - $d, $y + $h - $d, $d, $d, 0, 90)
  $p.AddArc($x, $y + $h - $d, $d, $d, 90, 90)
  $p.CloseFigure()
  $g.FillPath($brush, $p)
}

# Суретті 512x512 координатада саламыз; $k — масштаб, $off — ығысу (maskable үшін кішірейтеміз)
function Draw-Art($g, $app, $k, $off, $bg) {
  $white = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::White)
  $X = { param($v) $off + $v * $k }
  if ($app -eq 'kun') {
    $r = 92 * $k
    $g.FillEllipse($white, (& $X 256) - $r, (& $X 256) - $r, 2 * $r, 2 * $r)
    $pen = New-Object System.Drawing.Pen ([System.Drawing.Color]::White), (30 * $k)
    $pen.StartCap = 'Round'; $pen.EndCap = 'Round'
    $rays = @(@(256,70,256,124), @(256,388,256,442), @(70,256,124,256), @(388,256,442,256),
              @(124,124,162,162), @(350,350,388,388), @(124,388,162,350), @(350,162,388,124))
    foreach ($l in $rays) { $g.DrawLine($pen, (& $X $l[0]), (& $X $l[1]), (& $X $l[2]), (& $X $l[3])) }
  } else {
    RoundRect $g $white (& $X 106) (& $X 150) (300 * $k) (212 * $k) (26 * $k)
    $pen = New-Object System.Drawing.Pen $bg, (26 * $k)
    $pen.StartCap = 'Round'; $pen.EndCap = 'Round'; $pen.LineJoin = 'Round'
    $pts = [System.Drawing.PointF[]]@(
      (New-Object System.Drawing.PointF (& $X 122), (& $X 170)),
      (New-Object System.Drawing.PointF (& $X 256), (& $X 276)),
      (New-Object System.Drawing.PointF (& $X 390), (& $X 170)))
    $g.DrawLines($pen, $pts)
  }
}

function Make-Icon($app, $hex, $size, $maskable, $out) {
  $bmp = New-Object System.Drawing.Bitmap $size, $size
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = 'AntiAlias'
  $g.Clear([System.Drawing.Color]::Transparent)
  $bgc = New-Color $hex
  $bg = New-Object System.Drawing.SolidBrush $bgc
  $s = $size / 512.0
  if ($maskable) {
    # Толық фон, сурет ортаңғы қауіпсіз аймақта (80%)
    $g.FillRectangle($bg, 0, 0, $size, $size)
    Draw-Art $g $app ($s * 0.72) ($size * 0.14) $bgc
  } else {
    RoundRect $g $bg 0 0 $size $size (112 * $s)
    Draw-Art $g $app $s 0 $bgc
  }
  $bmp.Save($out, [System.Drawing.Imaging.ImageFormat]::Png)
  $g.Dispose(); $bmp.Dispose()
  Write-Output "OK: $out"
}

foreach ($a in @(@('kun', '#e8741c'), @('qor', '#1f7a5c'))) {
  $dir = Join-Path $root "$($a[0])\icons"
  Make-Icon $a[0] $a[1] 192 $false (Join-Path $dir 'icon-192.png')
  Make-Icon $a[0] $a[1] 512 $false (Join-Path $dir 'icon-512.png')
  Make-Icon $a[0] $a[1] 512 $true (Join-Path $dir 'maskable-512.png')
}
