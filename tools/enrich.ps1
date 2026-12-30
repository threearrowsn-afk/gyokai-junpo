# 魚介類マスターの学名照合（Wikidata / GBIF）と写真情報（Wikimedia Commons）の取得。
# マスターに魚を足したときだけ実行すればよい。
$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$root = Split-Path $PSScriptRoot -Parent; $data = Join-Path $root 'app\data'; $utf8 = New-Object Text.UTF8Encoding($false)
$ua = 'SeasonalFishApp/1.0 (personal use)'
$fish = [IO.File]::ReadAllLines((Join-Path $data 'fish.txt'), $utf8) | Where-Object { $_ -and $_[0] -ne '#' } | ForEach-Object { $c = $_ -split '\|'; [pscustomobject]@{ Name = $c[0]; Sci = $c[1] } }
$sci = @($fish | Where-Object Sci | ForEach-Object Sci | Select-Object -Unique)
function Invoke-Json($Url, $Body) {
  for ($t = 1; $t -le 4; $t++) {
    $wc = New-Object Net.WebClient; $wc.Encoding = $utf8; $wc.Headers['User-Agent'] = $ua; $wc.Headers['Accept'] = 'application/json'
    try {
      if ($Body) { $wc.Headers['Content-Type'] = 'application/x-www-form-urlencoded'; return $wc.UploadString($Url, $Body) | ConvertFrom-Json }
      return $wc.DownloadString($Url) | ConvertFrom-Json
    } catch { if ($t -eq 4) { throw }; Start-Sleep ($t * 4) } finally { $wc.Dispose() }
  }
}
$res = @{}
for ($i = 0; $i -lt $sci.Count; $i += 120) {
  $vals = ($sci[$i..([Math]::Min($i + 119, $sci.Count - 1))] | ForEach-Object { '"' + $_ + '"' }) -join ' '
  $q = "SELECT ?n ?t ?img ?ja WHERE { VALUES ?n { $vals } ?t wdt:P225 ?n . OPTIONAL { ?t wdt:P18 ?img } OPTIONAL { ?t rdfs:label ?ja FILTER(LANG(?ja)='ja') } }"
  foreach ($b in (Invoke-Json 'https://query.wikidata.org/sparql' ('query=' + [Uri]::EscapeDataString($q))).results.bindings) {
    $n = $b.n.value
    if (-not $res[$n] -or (-not $res[$n].img -and $b.img)) { $res[$n] = @{ ja = $b.ja.value; img = $(if ($b.img) { [Uri]::UnescapeDataString(($b.img.value -split 'FilePath/')[1]) }); src = 'Wikidata' } }
  }
}
foreach ($n in $sci) {
  if ($res[$n]) { continue }
  $g = Invoke-Json ('https://api.gbif.org/v1/species/match?name=' + [Uri]::EscapeDataString($n))
  $res[$n] = @{ src = 'GBIF'; match = $g.matchType; status = $g.status; got = $g.canonicalName; accepted = $g.species }
}
$photo = @{}; $files = @($res.Values | Where-Object { $_.img } | ForEach-Object { $_.img } | Select-Object -Unique)
for ($i = 0; $i -lt $files.Count; $i += 40) {
  $t = ($files[$i..([Math]::Min($i + 39, $files.Count - 1))] | ForEach-Object { 'File:' + $_ }) -join '|'
  $r = Invoke-Json 'https://commons.wikimedia.org/w/api.php' ('action=query&format=json&formatversion=2&prop=imageinfo&iiprop=url|extmetadata&iiurlwidth=640&iiextmetadatafilter=LicenseShortName|Artist|LicenseUrl&titles=' + [Uri]::EscapeDataString($t))
  foreach ($p in $r.query.pages) {
    if (-not $p.imageinfo) { continue }
    $m = $p.imageinfo[0]
    $photo[($p.title -replace '^File:', '')] = [ordered]@{ u = $m.thumburl; p = $m.descriptionurl; l = $m.extmetadata.LicenseShortName.value; a = ((($m.extmetadata.Artist.value -replace '<[^>]+>', '') -replace '\s+', ' ').Trim()) }
  }
}
$out = [ordered]@{}; $report = @()
foreach ($f in $fish) {
  if (-not $f.Sci) { continue }
  $r = $res[$f.Sci]; $e = [ordered]@{ v = $(if ($r.src -eq 'Wikidata' -or $r.match -eq 'EXACT') { $r.src } else { '' }) }
  if ($r.img) { $ph = $photo[($r.img -replace '_', ' ')]; if ($ph -and $ph.l) { $e.photo = $ph } }
  $out[$f.Name] = $e
  if ($r.src -eq 'GBIF') { $report += "GBIF $($f.Name) $($f.Sci): $($r.match) $($r.status) -> $($r.got) / $($r.accepted)" }
  elseif ($r.ja -and $r.ja -ne $f.Name) { $report += "和名差 $($f.Name) $($f.Sci): $($r.ja)" }
}
$o = [ordered]@{ checkedAt = [DateTime]::UtcNow.AddHours(9).ToString('yyyy-MM-dd'); items = $out }
[IO.File]::WriteAllText((Join-Path $data 'photos.json'), ($o | ConvertTo-Json -Depth 6 -Compress), $utf8)
"魚介 $($fish.Count) / 学名 $($sci.Count) / 写真 $(@($out.Values | Where-Object { $_.photo }).Count)"
"重複名: $(($fish | Group-Object Name | Where-Object Count -gt 1 | ForEach-Object Name) -join ',')"
$report
