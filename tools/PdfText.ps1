# Excel が書き出した PDF から、文字と座標を取り出す最小限の抽出器。
# 外部ソフトを入れずに Windows PowerShell 5.1 と PowerShell 7 の両方で動く。
Set-StrictMode -Off

function Expand-Flate([byte[]]$Bytes) {
  # zlib ヘッダー 2 バイトを飛ばして Deflate を展開
  $in = New-Object IO.MemoryStream(, $Bytes)
  $null = $in.ReadByte(); $null = $in.ReadByte()
  $df = New-Object IO.Compression.DeflateStream($in, [IO.Compression.CompressionMode]::Decompress)
  $out = New-Object IO.MemoryStream
  $df.CopyTo($out)
  return , $out.ToArray()
}

function ConvertFrom-Cmap([string]$Text) {
  $map = @{}
  foreach ($b in [regex]::Matches($Text, 'beginbfchar([\s\S]*?)endbfchar')) {
    foreach ($m in [regex]::Matches($b.Groups[1].Value, '<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>')) {
      $s = ''; $h = $m.Groups[2].Value
      for ($i = 0; $i + 4 -le $h.Length; $i += 4) { $s += [char][Convert]::ToInt32($h.Substring($i, 4), 16) }
      $map[[Convert]::ToInt32($m.Groups[1].Value, 16)] = $s
    }
  }
  foreach ($b in [regex]::Matches($Text, 'beginbfrange([\s\S]*?)endbfrange')) {
    foreach ($m in [regex]::Matches($b.Groups[1].Value, '<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>\s*(?:<([0-9A-Fa-f]+)>|\[([^\]]*)\])')) {
      $lo = [Convert]::ToInt32($m.Groups[1].Value, 16); $hi = [Convert]::ToInt32($m.Groups[2].Value, 16)
      if ($m.Groups[3].Success) {
        $d = [Convert]::ToInt32($m.Groups[3].Value, 16)
        for ($c = $lo; $c -le $hi; $c++) { $map[$c] = [string][char]($d + $c - $lo) }
      } else {
        $c = $lo
        foreach ($x in [regex]::Matches($m.Groups[4].Value, '<([0-9A-Fa-f]+)>')) { $map[$c] = [string][char][Convert]::ToInt32($x.Groups[1].Value.Substring(0, 4), 16); $c++ }
      }
    }
  }
  return $map
}

function Get-PdfText([string]$Path) {
  # 戻り値: Page, X, Y, Text を持つオブジェクトの配列
  $latin = [Text.Encoding]::GetEncoding(28591)
  $bytes = [IO.File]::ReadAllBytes($Path)
  $raw = $latin.GetString($bytes)
  $dict = @{}; $data = @{}
  foreach ($m in [regex]::Matches($raw, '(?m)^(\d+) 0 obj\s*([\s\S]*?)(?:stream\r?\n|endobj)')) {
    $id = [int]$m.Groups[1].Value; $dict[$id] = $m.Groups[2].Value
    if ($m.Value -match 'stream\r?\n$' -and $m.Groups[2].Value -match '/Length (\d+)(?! 0 R)') {
      $buf = New-Object byte[] ([int]$Matches[1])
      [Array]::Copy($bytes, $m.Index + $m.Length, $buf, 0, $buf.Length)
      $data[$id] = $buf
    }
  }
  foreach ($id in @($dict.Keys)) {
    if ($dict[$id] -match '/Type\s*/ObjStm' -and $data[$id]) {
      $t = $latin.GetString((Expand-Flate $data[$id]))
      $n = [int][regex]::Match($dict[$id], '/N (\d+)').Groups[1].Value
      $first = [int][regex]::Match($dict[$id], '/First (\d+)').Groups[1].Value
      $nums = [regex]::Matches($t.Substring(0, $first), '\d+')
      for ($i = 0; $i -lt $n; $i++) {
        $s = $first + [int]$nums[2 * $i + 1].Value
        $e = if ($i + 1 -lt $n) { $first + [int]$nums[2 * $i + 3].Value } else { $t.Length }
        $dict[[int]$nums[2 * $i].Value] = $t.Substring($s, $e - $s)
      }
    }
  }
  $pages = @($dict.Keys | Where-Object { $dict[$_] -match '/Type\s*/Page(?!s)' } | Sort-Object)
  $items = New-Object Collections.Generic.List[object]
  $cmaps = @{}; $pno = 0
  foreach ($p in $pages) {
    $pno++
    $fonts = @{}
    foreach ($f in [regex]::Matches($dict[$p], '/(F\d+) (\d+) 0 R')) {
      $fd = $dict[[int]$f.Groups[2].Value]; $map = $null
      if ($fd -match '/ToUnicode (\d+) 0 R') {
        $cid = [int]$Matches[1]
        if (-not $cmaps.ContainsKey($cid)) {
          $cb = $data[$cid]; if ($dict[$cid] -match 'FlateDecode') { $cb = Expand-Flate $cb }
          $cmaps[$cid] = ConvertFrom-Cmap $latin.GetString($cb)
        }
        $map = $cmaps[$cid]
      }
      $fonts[$f.Groups[1].Value] = $map
    }
    foreach ($cm in [regex]::Matches([regex]::Match($dict[$p], '/Contents\s*(\[[^\]]*\]|\d+ 0 R)').Groups[1].Value, '(\d+) 0 R')) {
      $src = $latin.GetString((Expand-Flate $data[[int]$cm.Groups[1].Value]))
      $font = $null; $x = 0.0; $y = 0.0
      foreach ($tk in [regex]::Matches($src, '/(F\d+) [\d.]+ Tf|([-\d.]+) ([-\d.]+) ([-\d.]+) ([-\d.]+) ([-\d.]+) ([-\d.]+) Tm|\[((?:<[0-9A-Fa-f]*>|\((?:\\.|[^\\)])*\)|[-\d.\s])*)\]\s*TJ|(<[0-9A-Fa-f]*>|\((?:\\.|[^\\)])*\))\s*Tj')) {
        if ($tk.Groups[1].Success) { $font = $tk.Groups[1].Value }
        elseif ($tk.Groups[2].Success) { $x = [double]$tk.Groups[6].Value; $y = [double]$tk.Groups[7].Value }
        else {
          $body = $tk.Groups[8].Value + $tk.Groups[9].Value; $s = ''
          foreach ($q in [regex]::Matches($body, '<([0-9A-Fa-f]*)>|\(((?:\\.|[^\\)])*)\)')) {
            if ($q.Groups[1].Success -and $fonts[$font]) {
              $h = $q.Groups[1].Value
              for ($i = 0; $i + 4 -le $h.Length; $i += 4) { $s += $fonts[$font][[Convert]::ToInt32($h.Substring($i, 4), 16)] }
            } else { $s += ($q.Groups[2].Value -replace '\\(.)', '$1') }
          }
          if ($s.Trim()) { $items.Add([pscustomobject]@{ Page = $pno; X = $x; Y = $y; Text = $s.Trim() }) }
        }
      }
    }
  }
  return $items
}
