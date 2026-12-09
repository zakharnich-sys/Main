param([Parameter(Mandatory = $true)][string]$OutputPath)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$reader = [IO.StreamReader]::new(
    [Console]::OpenStandardInput(), [Text.Encoding]::UTF8
)
$graph = ConvertFrom-Json -NoEnumerate -InputObject $reader.ReadToEnd()
$reader.Dispose()

$groups = @{}
$depth = [Collections.Generic.Dictionary[string, int]]::new([StringComparer]::Ordinal)
$depth[$graph[0][0]] = 0
$queue = [Collections.Generic.Queue[string]]::new()
$queue.Enqueue($graph[0][0])
$edges = [Collections.Generic.Dictionary[string, object]]::new([StringComparer]::Ordinal)
foreach ($pair in $graph) { $edges[$pair[0]] = $pair[1] }
while ($queue.Count) {
    $source = $queue.Dequeue()
    $column = $depth[$source]
    if (!$groups.ContainsKey($column)) {
        $groups[$column] = [Collections.Generic.List[string]]::new()
    }
    $groups[$column].Add($source)
    foreach ($target in $edges[$source]) {
        if ($depth.ContainsKey($target)) { continue }
        $depth[$target] = $column + 1
        $queue.Enqueue($target)
    }
}
$rows = ($groups.Values | ForEach-Object { $_.Count } |
    Measure-Object -Maximum).Maximum
$boxWidth = 216
$boxHeight = 42
$gapX = 82
$gapY = 76
$margin = 48
$width = [Math]::Max(440, 2 * $margin + $groups.Count * ($boxWidth + $gapX) - $gapX)
$height = [Math]::Max(154, 2 * $margin + $rows * $gapY)
if ($width * $height -gt 28000000) {
    throw 'Graph is too large for the built-in renderer. Install D2.'
}
$points = [Collections.Generic.Dictionary[string, Drawing.PointF]]::new([StringComparer]::Ordinal)
foreach ($column in $groups.Keys) {
    $items = $groups[$column]
    for ($i = 0; $i -lt $items.Count; $i++) {
        $x = $margin + $column * ($boxWidth + $gapX)
        $y = ($height - $boxHeight - ($items.Count - 1) * $gapY) / 2 + $i * $gapY
        $points[$items[$i]] = [Drawing.PointF]::new($x, $y)
    }
}

function Draw-Edge($a, $b, [bool]$Self) {
    if ($Self) {
        $x = $a.X + $boxWidth
        $g.DrawBezier($edgePen, $x - 30, $a.Y, $x - 5, $a.Y - 56,
            $x + 54, $a.Y - 36, $x, $a.Y + 10)
    } elseif ($a.X -lt $b.X) {
        $x = $a.X + $boxWidth
        $y0 = $a.Y + $boxHeight / 2
        $y1 = $b.Y + $boxHeight / 2
        $middle = ($x + $b.X) / 2
        $g.DrawBezier($edgePen, $x, $y0, $middle, $y0, $middle, $y1, $b.X, $y1)
    } else {
        $x0 = $a.X + ($boxWidth / 2)
        $x1 = $b.X + ($boxWidth / 2)
        $bend = [Math]::Min($a.Y, $b.Y) - 48
        if ($x0 -eq $x1) {
            $outer = $x0 + $boxWidth
            $g.DrawBezier($edgePen, $x0 + $boxWidth / 2, $a.Y + 13,
                $outer, $a.Y + 13, $outer, $b.Y + 13,
                $x1 + $boxWidth / 2, $b.Y + 13)
        } else {
            $g.DrawBezier($edgePen, $x0, $a.Y, $x0, $bend, $x1, $bend, $x1, $b.Y)
        }
    }
}

$image = [Drawing.Bitmap]::new($width, $height)
$g = [Drawing.Graphics]::FromImage($image)
$edgePen = [Drawing.Pen]::new([Drawing.Color]::FromArgb(73, 101, 125), 2)
$cap = [Drawing.Drawing2D.AdjustableArrowCap]::new(4, 5)
$border = [Drawing.Pen]::new([Drawing.Color]::FromArgb(126, 151, 175))
$fill = [Drawing.SolidBrush]::new([Drawing.Color]::FromArgb(230, 240, 249))
$rootFill = [Drawing.SolidBrush]::new([Drawing.Color]::FromArgb(201, 223, 242))
$font = [Drawing.Font]::new('Segoe UI', 10)
$format = [Drawing.StringFormat]::new()
try {
    $g.Clear([Drawing.Color]::White)
    $g.SmoothingMode = 'AntiAlias'
    $g.TextRenderingHint = 'AntiAliasGridFit'
    $edgePen.CustomEndCap = $cap
    $format.Alignment = 'Center'
    $format.LineAlignment = 'Center'
    $format.Trimming = 'EllipsisCharacter'
    $format.FormatFlags = 'NoWrap'
    foreach ($pair in $graph) {
        foreach ($target in $pair[1]) {
            Draw-Edge $points[$pair[0]] $points[$target] ($pair[0] -ceq $target)
        }
    }
    foreach ($node in $points.Keys) {
        $p = $points[$node]
        $rect = [Drawing.RectangleF]::new($p.X, $p.Y, $boxWidth, $boxHeight)
        $nodeFill = if ($node -ceq $graph[0][0]) { $rootFill } else { $fill }
        $g.FillRectangle($nodeFill, $rect)
        $g.DrawRectangle($border, $rect.X, $rect.Y, $rect.Width, $rect.Height)
        $rect.Inflate(-6, 0)
        $g.DrawString($node, $font, [Drawing.Brushes]::MidnightBlue, $rect, $format)
    }
    $image.Save($OutputPath, [Drawing.Imaging.ImageFormat]::Png)
} finally {
    foreach ($part in @($format, $font, $rootFill, $fill, $border,
        $cap, $edgePen, $g, $image)) { $part.Dispose() }
}
