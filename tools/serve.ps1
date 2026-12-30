# この PC の中だけで動く確認用サーバー。http://localhost:8787/ で開く。
# 「最新データに更新」ボタンを押すと、その場で公式サイトから取得する。
param([int]$Port = 8787)
$app = [IO.Path]::GetFullPath((Join-Path (Split-Path $PSScriptRoot -Parent) 'app'))
$mime = @{ '.html' = 'text/html; charset=utf-8'; '.js' = 'text/javascript; charset=utf-8'; '.css' = 'text/css; charset=utf-8'; '.json' = 'application/json; charset=utf-8'; '.txt' = 'text/plain; charset=utf-8'; '.webmanifest' = 'application/manifest+json; charset=utf-8'; '.png' = 'image/png' }
$l = New-Object Net.HttpListener; $l.Prefixes.Add("http://localhost:$Port/"); $l.Start()
"http://localhost:$Port/"
while ($l.IsListening) {
  $c = $l.GetContext(); $r = $c.Response
  try {
    $p = [Uri]::UnescapeDataString($c.Request.Url.AbsolutePath)
    if ($p -eq '/api/update') {
      # 他サイトのページから勝手に実行されないよう、同じ生成元からの POST だけ受け付ける
      if ($c.Request.HttpMethod -ne 'POST' -or $c.Request.Headers['Origin'] -ne "http://localhost:$Port") { $r.StatusCode = 403 }
      else {
        $o = & (Get-Process -Id $PID).Path -NoProfile -ExecutionPolicy Bypass -File (Join-Path $PSScriptRoot 'update.ps1')
        if ($LASTEXITCODE) { $r.StatusCode = 500 }; $o | Out-Host
      }
    } else {
      if ($p.EndsWith('/')) { $p += 'index.html' }
      $f = [IO.Path]::GetFullPath((Join-Path $app $p.TrimStart('/')))
      if (-not $f.StartsWith($app + [IO.Path]::DirectorySeparatorChar) -or -not (Test-Path $f -PathType Leaf)) { $r.StatusCode = 404 }
      else {
        $b = [IO.File]::ReadAllBytes($f); $t = $mime[[IO.Path]::GetExtension($f)]
        $r.ContentType = $(if ($t) { $t } else { 'application/octet-stream' }); $r.Headers['Cache-Control'] = 'no-cache'
        $r.ContentLength64 = $b.Length; $r.OutputStream.Write($b, 0, $b.Length)
      }
    }
  } catch { try { $r.StatusCode = 500 } catch {} } finally { try { $r.Close() } catch {} }
}
