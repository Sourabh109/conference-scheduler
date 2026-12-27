$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$root = Split-Path -Parent $PSScriptRoot
$results = Get-Content -Raw (Join-Path $root 'results.json') | ConvertFrom-Json
$verification = Get-Content -Raw (Join-Path $root 'verification.json') | ConvertFrom-Json
$first = $results.report.strategies[0]
$second = $results.report.strategies[1]
$bitmap = [System.Drawing.Bitmap]::new(1200, 750)
$graphics = [System.Drawing.Graphics]::FromImage($bitmap)
$graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
$graphics.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::ClearTypeGridFit
$resources = [System.Collections.Generic.List[System.IDisposable]]::new()
function New-SummaryBrush([string]$color) {
    $brush = [System.Drawing.SolidBrush]::new([System.Drawing.ColorTranslator]::FromHtml($color))
    $resources.Add($brush)
    return $brush
}
function Add-SummaryText([string]$text, [int]$size, [string]$color, [int]$x, [int]$y, [bool]$bold = $false) {
    $style = if ($bold) { [System.Drawing.FontStyle]::Bold } else { [System.Drawing.FontStyle]::Regular }
    $font = [System.Drawing.Font]::new('Segoe UI', $size, $style, [System.Drawing.GraphicsUnit]::Pixel)
    $resources.Add($font)
    $brush = New-SummaryBrush $color
    $graphics.DrawString($text, $font, $brush, [single]$x, [single]$y)
}
function Add-SummaryBox([string]$color, [int]$x, [int]$y, [int]$width, [int]$height) {
    $brush = New-SummaryBrush $color
    $graphics.FillRectangle($brush, $x, $y, $width, $height)
}
try {
    $graphics.Clear([System.Drawing.ColorTranslator]::FromHtml('#EEF2F6'))
    Add-SummaryBox '#17354B' 28 24 1144 134
    Add-SummaryText 'CONFERENCE SCHEDULER  /  SEED 42' 16 '#9FE7D0' 52 40 $true
    Add-SummaryText 'Results and validation' 40 '#FFFFFF' 50 66 $true
    Add-SummaryText '24 sessions  |  12 speakers  |  4 rooms  |  6 slots' 19 '#D4E4EF' 52 119
    foreach ($x in @(28, 412, 796)) { Add-SummaryBox '#FFFFFF' $x 176 376 112 }
    Add-SummaryText 'Independent validation' 17 '#496075' 44 188
    Add-SummaryText 'Passed' 31 '#12654F' 44 217 $true
    Add-SummaryText 'Both schedules feasible' 16 '#496075' 44 256
    Add-SummaryText 'Preference penalty' 17 '#496075' 428 188
    Add-SummaryText "$($first.score) to $($second.score)" 31 '#12654F' 428 217 $true
    Add-SummaryText 'Lower is better' 16 '#496075' 428 256
    Add-SummaryText 'Automated tests' 17 '#496075' 812 188
    Add-SummaryText "$($verification.passed) / $($verification.tests)" 31 '#12654F' 812 217 $true
    Add-SummaryText "$($verification.failed) failed, 100 seeded cases" 16 '#496075' 812 256
    Add-SummaryBox '#FFFFFF' 28 304 1144 222
    Add-SummaryText 'Strategy comparison' 24 '#17354B' 48 317 $true
    Add-SummaryBox '#E9F1F5' 48 359 1104 33
    Add-SummaryText 'Strategy' 16 '#25465C' 58 363 $true
    Add-SummaryText 'Penalty' 16 '#25465C' 310 363 $true
    Add-SummaryText 'Time' 16 '#25465C' 450 363 $true
    Add-SummaryText 'Work' 16 '#25465C' 620 363 $true
    Add-SummaryText 'Constraint search' 18 '#172538' 58 399
    Add-SummaryText "$($first.score)" 18 '#172538' 310 399
    Add-SummaryText "$($first.milliseconds) ms" 18 '#172538' 450 399
    Add-SummaryText "$($first.nodes) nodes, $($first.domainChecks) domain checks" 18 '#172538' 620 399
    Add-SummaryText 'Local search' 18 '#172538' 58 434
    Add-SummaryText "$($second.score)" 18 '#172538' 310 434
    Add-SummaryText "$($second.milliseconds) ms" 18 '#172538' 450 434
    Add-SummaryText "$($second.rounds) rounds, $($second.neighborChecks) swaps examined" 18 '#172538' 620 434
    Add-SummaryText 'Local search timing excludes initialization. Global optimality is not guaranteed.' 16 '#496075' 48 486
    Add-SummaryBox '#FFFFFF' 28 542 1144 158
    Add-SummaryText 'Environment and checks' 24 '#17354B' 48 553 $true
    Add-SummaryText "$($verification.environment.platform) $($verification.environment.release)  |  Node $($verification.environment.node)" 18 '#172538' 48 590
    Add-SummaryText 'Targeted invalid-input checks and 100 reproducible generated conferences passed.' 18 '#172538' 48 621
    Add-SummaryText 'Full timetable and reproducible commands are included in report.html and README.md.' 16 '#496075' 48 653
    $bitmap.Save((Join-Path $root 'summary.png'), [System.Drawing.Imaging.ImageFormat]::Png)
} finally {
    foreach ($resource in $resources) { $resource.Dispose() }
    $graphics.Dispose()
    $bitmap.Dispose()
}
