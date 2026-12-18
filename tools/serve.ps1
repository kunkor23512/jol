# Жергілікті сервер: жоба папкасын http://localhost:8080/jol/ мекенжайында береді
# (GitHub Pages-тегі ішкі жолға ұқсас). Тек осы компьютерден ашылады (localhost).
# Іске қосу:  powershell -ExecutionPolicy Bypass -File tools\serve.ps1
# Тоқтату:    терминалда Ctrl+C

param([int]$Port = 8080)
$root = (Resolve-Path (Split-Path -Parent $PSScriptRoot)).Path
$prefix = '/jol/'
$types = @{
  '.html' = 'text/html; charset=utf-8'; '.js' = 'text/javascript; charset=utf-8'; '.mjs' = 'text/javascript; charset=utf-8'
  '.css' = 'text/css; charset=utf-8'; '.json' = 'application/json; charset=utf-8'; '.png' = 'image/png'
  '.svg' = 'image/svg+xml'; '.md' = 'text/plain; charset=utf-8'; '.ico' = 'image/x-icon'
}

$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add("http://localhost:$Port/")
$listener.Start()
Write-Output "Сервер қосулы: http://localhost:$Port/jol/  (тоқтату: Ctrl+C)"

try {
  while ($listener.IsListening) {
    $ctx = $listener.GetContext()
    $req = $ctx.Request; $res = $ctx.Response
    try {
      $path = [Uri]::UnescapeDataString($req.Url.AbsolutePath)
      if ($req.HttpMethod -ne 'GET' -and $req.HttpMethod -ne 'HEAD') { $res.StatusCode = 405 }
      elseif ($path -eq '/jol') { $res.StatusCode = 301; $res.RedirectLocation = '/jol/' }
      elseif (-not $path.StartsWith($prefix)) { $res.StatusCode = 404 }
      else {
        $rel = $path.Substring($prefix.Length)
        if ($rel -eq '' -or $rel.EndsWith('/')) { $rel += 'index.html' }
        $full = [IO.Path]::GetFullPath((Join-Path $root $rel))
        # Папкадан тыс файлдарды бермейміз (../ арқылы шығу мүмкін емес)
        if (-not $full.StartsWith($root + [IO.Path]::DirectorySeparatorChar)) { $res.StatusCode = 403 }
        elseif (Test-Path -LiteralPath $full -PathType Container) { $res.StatusCode = 301; $res.RedirectLocation = $req.Url.AbsolutePath + '/' }
        elseif (-not (Test-Path -LiteralPath $full -PathType Leaf)) { $res.StatusCode = 404 }
        else {
          $ext = [IO.Path]::GetExtension($full).ToLower()
          $res.ContentType = if ($types.ContainsKey($ext)) { $types[$ext] } else { 'application/octet-stream' }
          $res.Headers.Add('Cache-Control', 'no-cache')
          $res.Headers.Add('X-Content-Type-Options', 'nosniff')
          $bytes = [IO.File]::ReadAllBytes($full)
          $res.ContentLength64 = $bytes.Length
          if ($req.HttpMethod -eq 'GET') { $res.OutputStream.Write($bytes, 0, $bytes.Length) }
        }
      }
      Write-Output "$($res.StatusCode) $($req.HttpMethod) $path"
    } catch { $res.StatusCode = 500; Write-Output "500 $($_.Exception.Message)" }
    finally { $res.Close() }
  }
} finally { $listener.Stop() }
