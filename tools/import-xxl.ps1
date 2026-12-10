# =====================================================================
#  One-time import: product descriptions ("Részletek" tab) and technical
#  data ("Adatok" tab, plus the noise level from the page's summary boxes when the tab has none) from https://xxl-klima.hu/argoclima into
#  products.json as `description` (cleaned HTML) and `specs`
#  ([{ label, value }]). The site itself stays static: it only reads the
#  committed products.json.
#
#  Source products with no match in products.json (skipped):
#    (none on the run of 2026-12-10: all 10 listed products matched)
#
#  Run from anywhere (Windows PowerShell 5.1):
#    powershell -ExecutionPolicy Bypass -File tools\import-xxl.ps1
# =====================================================================
$ErrorActionPreference = 'Stop'
$jsonPath = Join-Path (Split-Path $PSScriptRoot -Parent) 'products.json'
$listUrl  = 'https://xxl-klima.hu/argoclima'
$ua = @{ 'User-Agent' = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' }
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

function Get-Page([string]$url) {
  $r = Invoke-WebRequest $url -UseBasicParsing -Headers $ua -TimeoutSec 60
  [Text.Encoding]::UTF8.GetString($r.RawContentStream.ToArray())
}

# letters and digits only, no accents, lower case: "Argo Milo Evo Silent" -> "argomiloevosilent"
function Get-Key([string]$s) {
  $d = $s.Normalize([Text.NormalizationForm]::FormD)
  (-join ($d.ToCharArray() | Where-Object { [Globalization.CharUnicodeInfo]::GetUnicodeCategory($_) -ne 'NonSpacingMark' })).ToLower() -replace '[^a-z0-9]', ''
}

function Get-Text([string]$html) {
  $t = [regex]::Replace($html, '<[^>]+>', ' ')
  ([Net.WebUtility]::HtmlDecode($t) -replace '\s+', ' ').Trim()
}

# the part of the page between a pane's opening tag and the next pane header
function Get-Pane([string]$page, [string]$id) {
  $i = $page.IndexOf('id="' + $id + '"')
  if ($i -lt 0) { return '' }
  $i = $page.IndexOf('>', $i) + 1
  $j = $page.IndexOf('<div class="pane-header', $i)
  if ($j -lt 0) { $j = $page.IndexOf('</section>', $i) }
  if ($j -lt 0) { return '' }
  $page.Substring($i, $j - $i)
}

# "Részletek" -> clean HTML: only p, h3, ul, ol, li, strong, em, br; no attributes,
# styles, scripts, links, images or shop text
function Convert-Description([string]$h) {
  $h = [regex]::Replace($h, '(?is)<(style|script|noscript|iframe|form|button)\b.*?</\1>', '')
  $h = [regex]::Replace($h, '(?s)<!--.*?-->', '')
  # the template's figure boxes ("2.35 kW / Teljesítmény") become list items; empty ones ("–") are dropped
  $h = [regex]::Replace($h, '(?is)<div class="ac-feature-box">\s*<strong>(.*?)</strong>\s*<span>(.*?)</span>\s*</div>', {
    param($m)
    $v = Get-Text $m.Groups[1].Value; $l = Get-Text $m.Groups[2].Value
    if ($v -match '^[-–—]?$') { '' } else { '<li><strong>' + $l + ':</strong> ' + $v + '</li>' }
  })
  $h = [regex]::Replace($h, '(?is)<div class="ac-features-grid">\s*((?:<li>.*?</li>\s*)*)</div>', '<ul>$1</ul>')
  $h = [regex]::Replace($h, '(?i)<(/?)b\b[^>]*>', '<$1strong>')
  $h = [regex]::Replace($h, '(?i)<(/?)i\b[^>]*>', '<$1em>')
  $h = [regex]::Replace($h, '(?i)<(/?)h[1-6]\b[^>]*>', '<$1h3>')
  $h = [regex]::Replace($h, '(?i)</?(?!(?:p|h3|ul|ol|li|strong|em|br)\b)[a-z][a-z0-9]*\b[^>]*>', ' ')   # unwrap everything else (div, span, a, img ...)
  $h = [regex]::Replace($h, '(?i)<(p|h3|ul|ol|li|strong|em|br)\b[^>]*>', '<$1>')                       # drop attributes
  $h = $h -replace '&nbsp;', ' ' -replace '\s+', ' '
  # shop cross-sell / purchase redirects
  $h = [regex]::Replace($h, '(?is)<(p|li|h3)>(?:(?!</\1>).)*?(xxl|webáruház|webshop|kosárba|rendelje meg|vásárolja meg|vásárlás)(?:(?!</\1>).)*?</\1>', '')
  $h = [regex]::Replace($h, '\s*(</?(?:p|h3|ul|ol|li)>|<br>)\s*', '$1')
  do { $before = $h; $h = [regex]::Replace($h, '<(p|li|h3|strong|em|ul|ol)>\s*</\1>', '') } while ($h -ne $before)
  $h.Trim()
}

# "Adatok" -> [{ label, value }] in the source order, labels and units as they are
function Convert-Specs([string]$h) {
  $rows = New-Object System.Collections.ArrayList
  $ms = [regex]::Matches($h, '(?is)<span class="param-name">(.*?)</span>.*?<div class="artdet__param-value">(.*?)</div>')
  foreach ($m in $ms) {
    $l = Get-Text $m.Groups[1].Value; $v = Get-Text $m.Groups[2].Value
    if ($l -and $v) { [void]$rows.Add([pscustomobject][ordered]@{ label = $l; value = $v }) }
  }
  , $rows.ToArray()
}

# Noise level: the "Adatok" row ("Hangerő", or any Hangnyomás / Hangteljesítmény / Zajszint row) if there
# is one, otherwise the summary box at the top of the page ("Hangerő 54 dB"). Original label and value.
# The noise rows go right after the power rows (Hűtő-/Fűtőteljesítmény). No value on the page -> no row.
function Add-Noise([object[]]$specs, [string]$page) {
  $isNoise = { param($r) $r.label -match '(?i)hangerő|hangnyomás|hangteljesítmény|zajszint' -or $r.value -match '\bdB\b' }
  $noise = @($specs | Where-Object { & $isNoise $_ })
  $rest  = @($specs | Where-Object { -not (& $isNoise $_) })
  if (-not $noise.Count) {
    $boxes = [regex]::Matches($page, '(?is)<div class="small-text">\s*(.*?)\s*</div>\s*<div class="large-text">\s*(.*?)\s*</div>')
    foreach ($b in $boxes) {
      $l = Get-Text $b.Groups[1].Value; $v = Get-Text $b.Groups[2].Value
      if ($l -match '(?i)hangerő|hangnyomás|hangteljesítmény|zajszint' -and $v -match '\d') { $noise += [pscustomobject][ordered]@{ label = $l; value = $v } }
    }
  }
  if (-not $noise.Count) { return , $rest }
  $at = -1
  for ($i = 0; $i -lt $rest.Count; $i++) { if ($rest[$i].label -match '(?i)teljesítmény') { $at = $i } }
  $out = @(); for ($i = 0; $i -lt $rest.Count; $i++) { $out += $rest[$i]; if ($i -eq $at) { $out += $noise } }
  if ($at -lt 0) { $out += $noise }
  , $out
}

# ---------- JSON out, same layout as the hand-written file ----------
function ConvertTo-JsonString([string]$s) {
  $sb = New-Object Text.StringBuilder '"'
  foreach ($ch in $s.ToCharArray()) {
    switch ($ch) {
      '"'  { [void]$sb.Append('\"') }
      '\'  { [void]$sb.Append('\\') }
      "`n" { [void]$sb.Append('\n') }
      "`r" { [void]$sb.Append('\r') }
      "`t" { [void]$sb.Append('\t') }
      default { if ([int]$ch -lt 32) { [void]$sb.Append(('\u{0:x4}' -f [int]$ch)) } else { [void]$sb.Append($ch) } }
    }
  }
  [void]$sb.Append('"'); $sb.ToString()
}
function ConvertTo-JsonValue($v, [string]$ind) {
  if ($null -eq $v) { return 'null' }
  if ($v -is [string]) { return ConvertTo-JsonString $v }
  if ($v -is [bool]) { if ($v) { return 'true' } else { return 'false' } }
  if ($v -is [ValueType]) { return ([IFormattable]$v).ToString($null, [Globalization.CultureInfo]::InvariantCulture) }
  if ($v -is [array]) {
    if ($v.Count -eq 0) { return '[]' }
    if (@($v | Where-Object { -not ($null -eq $_ -or $_ -is [string] -or $_ -is [ValueType]) }).Count -eq 0) {          # short value lists stay on one line
      return '[' + (($v | ForEach-Object { ConvertTo-JsonValue $_ '' }) -join ', ') + ']'
    }
    $inner = $ind + '  '
    $items = foreach ($x in $v) {
      if ($x.PSObject.Properties.Name -join ',' -eq 'label,value') {               # spec rows: one per line
        $inner + '{ "label": ' + (ConvertTo-JsonString $x.label) + ', "value": ' + (ConvertTo-JsonString $x.value) + ' }'
      } else { $inner + (ConvertTo-JsonValue $x $inner) }
    }
    return "[`n" + ($items -join ",`n") + "`n" + $ind + ']'
  }
  $inner = $ind + '  '
  $props = foreach ($p in $v.PSObject.Properties) { $inner + (ConvertTo-JsonString $p.Name) + ': ' + (ConvertTo-JsonValue $p.Value $inner) }
  "{`n" + ($props -join ",`n") + "`n" + $ind + '}'
}

# ---------- run ----------
$data = [IO.File]::ReadAllText($jsonPath, [Text.Encoding]::UTF8) | ConvertFrom-Json
$ours = @($data.products | ForEach-Object { [pscustomobject]@{ key = (Get-Key $_.name); product = $_ } } | Sort-Object { $_.key.Length } -Descending)

$list = Get-Page $listUrl
$links = [regex]::Matches($list, 'href="(https://xxl-klima\.hu/ARGO-[^"#?]+)"') | ForEach-Object { $_.Groups[1].Value } | Select-Object -Unique
$unmatched = @(); $done = @{}

foreach ($url in $links) {
  $page = Get-Page $url
  $h1 = [regex]::Match($page, '(?is)<h1[^>]*>(.*?)</h1>')
  $name = if ($h1.Success) { Get-Text $h1.Groups[1].Value } else { $url }
  $key = Get-Key $name
  $hit = $ours | Where-Object { $key.StartsWith($_.key) } | Select-Object -First 1
  if (-not $hit) { $unmatched += $name; Write-Host "no match, skipped: $name"; continue }
  $p = $hit.product
  $desc = Convert-Description (Get-Pane $page 'pane-details')
  $specs = Add-Noise (Convert-Specs (Get-Pane $page 'pane-data')) $page
  foreach ($f in @(@('description', $desc), @('specs', $specs))) {
    if ($p.PSObject.Properties[$f[0]]) { $p.($f[0]) = $f[1] } else { $p | Add-Member -NotePropertyName $f[0] -NotePropertyValue $f[1] }
  }
  $done[$p.id] = $true
  Write-Host ("{0,-28} description {1,5} chars, specs {2,2} rows   <- {3}" -f $p.id, $desc.Length, $specs.Count, $name)
}

# products the source did not list keep (or get) empty fields -> placeholders on the page
foreach ($p in $data.products) {
  if ($done[$p.id]) { continue }
  if (-not $p.PSObject.Properties['description']) { $p | Add-Member -NotePropertyName description -NotePropertyValue '' }
  if (-not $p.PSObject.Properties['specs']) { $p | Add-Member -NotePropertyName specs -NotePropertyValue @() }
  Write-Host "$($p.id): not on the source listing, left as it was"
}

[IO.File]::WriteAllText($jsonPath, (ConvertTo-JsonValue $data '') + "`n", (New-Object Text.UTF8Encoding $false))
if ($unmatched.Count) { Write-Host ("`nUnmatched (add them to the comment at the top): " + ($unmatched -join '; ')) }
