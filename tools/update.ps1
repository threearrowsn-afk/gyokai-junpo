# 市場データの取得 → 蓄積 → 画面用 JSON の作成。
#   powershell -ExecutionPolicy Bypass -File tools\update.ps1            # 未取得日だけ取得
#   ... -ImportDaily <dir> -ImportMonthly <dir>                          # 取得済み CSV を一括取り込み
#   ... -BuildOnly                                                       # 通信せず JSON だけ作り直す
param([string]$ImportDaily, [string]$ImportMonthly, [switch]$BuildOnly, [switch]$NoPlan, [int]$LookbackDays = 14)
$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
try { [Text.Encoding]::RegisterProvider([Text.CodePagesEncodingProvider]::Instance) } catch {}   # PowerShell 7 で Shift_JIS を使うため
$root = Split-Path $PSScriptRoot -Parent
$store = Join-Path $root 'store'; $out = Join-Path (Join-Path $root 'app') 'data'
foreach ($d in $store, $out) { if (-not (Test-Path $d)) { $null = New-Item -ItemType Directory $d } }
$sjis = [Text.Encoding]::GetEncoding(932); $utf8 = New-Object Text.UTF8Encoding($false)
Add-Type -TypeDefinition ([IO.File]::ReadAllText((Join-Path $PSScriptRoot 'Market.cs'), $utf8))
. (Join-Path $PSScriptRoot 'PdfText.ps1')

# 日本時間（サーバーの時刻帯に依存しない）
$now = [DateTime]::UtcNow.AddHours(9)
$stamp = $now.ToString('yyyy-MM-ddTHH:mm:ss') + '+09:00'
$base = 'https://www.shijou.city.osaka.jp/data/webroot'
$log = New-Object Collections.Generic.List[string]
$status = [ordered]@{ checkedAt = $stamp; errors = @() }

function Get-Bytes([string]$Url) {
  # 404（休市・未公表）は $null。通信失敗は間隔を空けて 3 回まで試す。
  for ($t = 1; $t -le 3; $t++) {
    $wc = New-Object Net.WebClient
    try { return , $wc.DownloadData($Url) }
    catch {
      $e = $_.Exception; while ($e -and -not ($e -is [Net.WebException])) { $e = $e.InnerException }
      if ($e -and $e.Response -and [int]$e.Response.StatusCode -eq 404) { return $null }
      if ($t -eq 3) { throw }
      Start-Sleep -Seconds (3 * $t)
    } finally { $wc.Dispose() }
  }
}
function Read-Store([string]$Name) { $p = Join-Path $store $Name; if (Test-Path $p) { [IO.File]::ReadAllText($p, $utf8) } else { '' } }
function Write-Store([string]$Name, [string]$Text) { [IO.File]::WriteAllText((Join-Path $store $Name), $Text, $utf8) }

# ---- 日報 ----
$new = @{}   # yyyy-MM -> 追加行
$have = New-Object 'Collections.Generic.HashSet[string]'
foreach ($l in (Read-Store 'sources.tsv') -split "`n") { if ($l) { $c = $l -split "`t"; $null = $have.Add($c[0] + '|' + $c[1]) } }
$srcNew = New-Object Text.StringBuilder
function Add-Daily([byte[]]$Bytes, [string]$Date, [string]$Kind, [string]$Url) {
  $text = $sjis.GetString($Bytes)
  if ([Market]::DateInCsv($text) -ne $Date) { $script:status.errors += "日付不一致のため除外: $Date $Kind"; return }
  $recs = [Market]::ParseDaily($text, $Date, $Kind)
  if ($recs.Count -eq 0) { $script:status.errors += "品目が0件（書式変更の可能性）: $Date $Kind"; return }
  $m = $Date.Substring(0, 7)
  if (-not $new.ContainsKey($m)) { $new[$m] = New-Object Text.StringBuilder }
  $null = $new[$m].Append([Market]::ToTsv($recs))
  $null = $have.Add("$Date|$Kind")
  $null = $srcNew.Append("$Date`t$Kind`t$Url`t$stamp`t$($recs.Count)`n")
}
function Get-DailyUrl([datetime]$D, [string]$K) { "$base/nippou/syurui/$($D.ToString('yyyyMM'))/$($D.ToString('yyyyMMdd'))-12-$K.csv" }

if ($ImportDaily) {
  foreach ($f in Get-ChildItem $ImportDaily -Filter *.csv | Sort-Object Name) {
    $d = [datetime]::ParseExact($f.Name.Substring(0, 8), 'yyyyMMdd', $null); $k = $f.Name.Substring(9, 1); $ds = $d.ToString('yyyy-MM-dd')
    if (-not $have.Contains("$ds|$k")) { Add-Daily ([IO.File]::ReadAllBytes($f.FullName)) $ds $k (Get-DailyUrl $d $k) }
  }
}
elseif (-not $BuildOnly) {
  for ($i = $LookbackDays; $i -ge 0; $i--) {
    $d = $now.Date.AddDays(-$i); $ds = $d.ToString('yyyy-MM-dd')
    foreach ($k in '4', '5', '6') {
      if ($have.Contains("$ds|$k")) { continue }
      try { $b = Get-Bytes (Get-DailyUrl $d $k); if ($b) { Add-Daily $b $ds $k (Get-DailyUrl $d $k); $log.Add("日報 $ds 種類$k") } }
      catch { $status.errors += "日報 $ds 種類$k の取得失敗: $($_.Exception.Message)" }
      Start-Sleep -Milliseconds 300
    }
  }
}
# 前回が途中で止まっていても二重登録にならないよう、今回取得した日・種類の既存行は置き換える
foreach ($m in $new.Keys) {
  $add = $new[$m].ToString(); $keys = New-Object 'Collections.Generic.HashSet[string]'
  foreach ($l in $add -split "`n") { if ($l) { $c = $l -split "`t"; $null = $keys.Add($c[0] + '|' + $c[1]) } }
  $keep = New-Object Text.StringBuilder
  foreach ($l in (Read-Store "daily-$m.tsv") -split "`n") { if ($l) { $c = $l -split "`t"; if (-not $keys.Contains($c[0] + '|' + $c[1])) { $null = $keep.Append($l + "`n") } } }
  Write-Store "daily-$m.tsv" ($keep.ToString() + $add)
}
if ($srcNew.Length) { Write-Store 'sources.tsv' ((Read-Store 'sources.tsv') + $srcNew.ToString()) }

# ---- 月報（5年比較用）----
$mt = Read-Store 'monthly.tsv'
$mhave = New-Object 'Collections.Generic.HashSet[string]'
foreach ($l in $mt -split "`n") { if ($l) { $c = $l -split "`t"; $null = $mhave.Add($c[0] + '|' + $c[1]) } }
if ($ImportMonthly) {
  foreach ($f in Get-ChildItem $ImportMonthly -Filter *.csv | Sort-Object Name) {
    $ym = $f.Name.Substring(0, 4) + '-' + $f.Name.Substring(4, 2); $k = $f.Name.Substring(7, 1)
    if (-not $mhave.Contains("$ym|$k")) { $mt += [Market]::MonthTsv([Market]::ParseMonthly($sjis.GetString([IO.File]::ReadAllBytes($f.FullName)), $ym, $k)) }
  }
}
elseif (-not $BuildOnly) {
  for ($i = 3; $i -ge 1; $i--) {
    $d = $now.Date.AddMonths(-$i); $ym = $d.ToString('yyyy-MM')
    foreach ($k in '4', '5', '6') {
      if ($mhave.Contains("$ym|$k")) { continue }
      try {
        $b = Get-Bytes "$base/tuki/syurui/$($d.Year)/$($d.ToString('yyyyMM'))-12-$k.csv"
        if ($b) { $mt += [Market]::MonthTsv([Market]::ParseMonthly($sjis.GetString($b), $ym, $k)); $log.Add("月報 $ym 種類$k") }
      } catch { $status.errors += "月報 $ym 種類$k の取得失敗: $($_.Exception.Message)" }
    }
  }
}
Write-Store 'monthly.tsv' $mt

# ---- 卸売予定数量（大水 本場支社が Google ドライブで公開している PDF）----
$planPath = Join-Path $out 'plan.json'
if (-not $BuildOnly -and -not $NoPlan) {
  try {
    $rootId = '1l70HBJuTN8kFAXxa9pnXOXf85reH0sN-'
    $rx = 'id="entry-([^"]+)"[\s\S]*?flip-entry-title">([^<]+)<'
    $list = { param($id) [regex]::Matches($utf8.GetString((Get-Bytes "https://drive.google.com/embeddedfolderview?id=$id")), $rx) }
    $best = $null
    foreach ($fd in & $list $rootId) {
      if ($fd.Groups[2].Value -notmatch '(\d{4})年(\d{1,2})月') { continue }
      $yy = [int]$Matches[1]; $mm = [int]$Matches[2]
      if ((New-Object datetime $yy, $mm, 1) -lt $now.Date.AddDays(-40)) { continue }
      foreach ($fi in & $list $fd.Groups[1].Value) {
        if ($fi.Groups[2].Value -notmatch '(\d{1,2})月(\d{1,2})日') { continue }
        $fd2 = New-Object datetime $yy, ([int]$Matches[1]), ([int]$Matches[2])
        if (-not $best -or $fd2 -gt $best.Date) { $best = @{ Date = $fd2; Id = $fi.Groups[1].Value; Title = $fi.Groups[2].Value } }
      }
    }
    if ($best) {
      $tmp = [IO.Path]::GetTempFileName()
      try { [IO.File]::WriteAllBytes($tmp, (Get-Bytes "https://drive.google.com/uc?export=download&id=$($best.Id)")); $txt = Get-PdfText $tmp } finally { Remove-Item $tmp }
      $all = -join ($txt | ForEach-Object Text)
      $inDate = ''
      if ($all -match '令和\s*([\d０-９]+)年\s*([\d０-９]+)月\s*([\d０-９]+)日') {
        $n = 1..3 | ForEach-Object { [int]($Matches[$_].Normalize('FormKC')) }
        $inDate = '{0}-{1:00}-{2:00}' -f (2018 + $n[0]), $n[1], $n[2]
      }
      $asof = if ($all -match '(令和\d+年\d+月\d+日午[前後]\d+時)時点') { $Matches[1] } else { '' }
      if ($inDate -ne $best.Date.ToString('yyyy-MM-dd')) { throw "PDF 内の日付 $inDate とファイル名 $($best.Title) が一致しません" }
      $rows = @(); $sec = ''; $unit = ''
      foreach ($g in $txt | Group-Object { '{0}|{1:0000}' -f $_.Page, (9999 - [Math]::Round($_.Y)) } | Sort-Object { [int]($_.Name -split '\|')[0] }, { [int]($_.Name -split '\|')[1] }) {
        $c = @($g.Group | Sort-Object X)
        if ($c.Count -eq 1 -and $c[0].Text -match '^(生鮮水産物|冷凍水産物|加工水産物|太物)$') { $sec = $Matches[1]; $unit = if ($sec -eq '太物') { '本' } else { 'kg' } }
        if ($c.Count -ge 4 -and $c[0].Text -match '^\d+$' -and $c[0].X -lt 48) {
          $o = $c | Where-Object { $_.X -gt 230 -and $_.X -lt 380 } | Select-Object -First 1
          $rows += [ordered]@{ section = $sec; name = $c[1].Text; origin = $(if ($o -and $o.Text -ne '―') { $o.Text } else { '' }); qty = [double]($c[-1].Text -replace ',', ''); unit = $unit }
        }
      }
      if ($rows.Count -eq 0) { throw 'PDF から品目を読み取れませんでした（書式変更の可能性）' }
      $plan = [ordered]@{ company = '株式会社大水 大阪本場支社'; date = $inDate; asOf = $asof; file = $best.Title; url = "https://drive.google.com/file/d/$($best.Id)/view"; fetchedAt = $stamp; rows = $rows }
      [IO.File]::WriteAllText($planPath, ($plan | ConvertTo-Json -Depth 5 -Compress), $utf8)
      $log.Add("予定数量 $($best.Title) $($rows.Count)品目")
    }
  } catch { $status.errors += "卸売予定数量の取得失敗: $($_.Exception.Message)" }
}

# ---- 集計 ----
$recs = New-Object 'Collections.Generic.List[Rec]'
foreach ($f in Get-ChildItem $store -Filter 'daily-*.tsv' | Sort-Object Name) { $recs.AddRange([Market]::FromTsv([IO.File]::ReadAllText($f.FullName, $utf8))) }
$sl = (Read-Store 'sources.tsv').TrimEnd() -split "`n"
$fetched = ($sl | ForEach-Object { ($_ -split "`t")[3] } | Sort-Object | Select-Object -Last 1)
$count = [Market]::Build($recs, $mt, $out, $fetched)
$status.items = $count; $status.log = @($log)
[IO.File]::WriteAllText((Join-Path $out 'status.json'), ($status | ConvertTo-Json -Depth 4 -Compress), $utf8)
"品目 $count / 明細 $($recs.Count) / 新規: $($log -join ', ')"
if ($status.errors.Count) { '注意:'; $status.errors }
