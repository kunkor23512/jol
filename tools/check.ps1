# Жобаны тексеру: манифест, service worker файлдары, абсолют жолдар, қауіпті код, сыртқы скрипттер.
# Алдымен серверді қос (tools\serve.ps1), сосын:  powershell -ExecutionPolicy Bypass -File tools\check.ps1

param([string]$Base = 'http://localhost:8080/jol/')
$root = Split-Path -Parent $PSScriptRoot
$fail = 0
function Bad($m) { Write-Output "FAIL $m"; $script:fail++ }
function Good($m) { Write-Output "ok   $m" }

foreach ($app in 'kun', 'qor') {
  # 1. Манифест: дұрыс JSON, салыстырмалы жолдар
  $m = Get-Content (Join-Path $root "$app\manifest.json") -Raw -Encoding UTF8 | ConvertFrom-Json
  if ($m.start_url -eq './' -and $m.scope -eq './') { Good "$app manifest start_url/scope = ./" } else { Bad "$app manifest start_url/scope" }
  foreach ($i in $m.icons) {
    if (-not $i.src.StartsWith('./')) { Bad "$app icon абсолют жол: $($i.src)" }
    try { $r = Invoke-WebRequest -UseBasicParsing ($Base + "$app/" + $i.src.Substring(2)); Good "$app icon $($i.src) $($r.StatusCode)" } catch { Bad "$app icon $($i.src) жоқ" }
  }
  if ($app -eq 'qor') {
    $st = $m.share_target
    if ($st.method -eq 'GET' -and $st.action -eq './') { Good 'qor share_target GET ./' } else { Bad 'qor share_target' }
  }
  # 2. SW алдын ала кэш тізіміндегі әр файл бар ма
  $sw = Get-Content (Join-Path $root "$app\sw.js") -Raw -Encoding UTF8
  $list = [regex]::Match($sw, '(?s)const FILES = \[(.*?)\];').Groups[1].Value
  $files = [regex]::Matches($list, "'([^']+)'") | ForEach-Object { $_.Groups[1].Value }
  $okCount = 0
  foreach ($f in $files) {
    $url = [Uri]::new([Uri]($Base + "$app/sw.js"), $f).AbsoluteUri
    try { Invoke-WebRequest -UseBasicParsing $url | Out-Null; $okCount++ } catch { Bad "$app sw файлы жоқ: $f" }
  }
  Good "$app sw: $okCount/$($files.Count) файл қолжетімді"
  # 3. Барлық JS модульдері SW тізімінде бар ма (офлайн үшін)
  $all = Get-ChildItem (Join-Path $root $app) -Recurse -Include *.js, *.css | Where-Object { $_.Name -ne 'sw.js' } |
    ForEach-Object { './' + $_.FullName.Substring((Join-Path $root $app).Length + 1).Replace('\', '/') }
  $all += Get-ChildItem (Join-Path $root 'shared') -Recurse -Include *.js, *.css | ForEach-Object { '../shared/' + $_.FullName.Substring((Join-Path $root 'shared').Length + 1).Replace('\', '/') }
  foreach ($f in $all) { if ($files -notcontains $f) { Bad "$app sw тізімінде жоқ: $f" } }
}

# 4. Кодта қауіпті немесе тыйым салынған нәрселер
$code = Get-ChildItem $root -Recurse -Include *.js, *.html | Where-Object { $_.FullName -notmatch '\\(tests|tools|\.edge-test)\\' }
$patterns = @{
  'innerHTML|outerHTML|insertAdjacentHTML|document\.write' = 'HTML енгізу';
  '\beval\(|new Function\(' = 'eval';
  '<script[^>]+src="https?:' = 'сыртқы скрипт';
  'register\(\s*[''"]/' = 'SW абсолют жолы';
  '(href|src)="/' = 'абсолют жол';
  'from\s+[''"]/' = 'абсолют import';
  'fetch\(\s*[''"]https?:' = 'сыртқы сұраныс';
}
foreach ($p in $patterns.Keys) {
  $hits = $code | Select-String -Pattern $p
  if ($hits) { $hits | ForEach-Object { Bad "$($patterns[$p]): $($_.Path):$($_.LineNumber)" } } else { Good "жоқ: $($patterns[$p])" }
}
# 5. CSP әр бетте бар ма
foreach ($app in 'kun', 'qor') {
  if (Select-String -Path (Join-Path $root "$app\index.html") -Pattern 'Content-Security-Policy' -Quiet) { Good "$app CSP бар" } else { Bad "$app CSP жоқ" }
}
Write-Output ''
if ($fail) { Write-Output "НӘТИЖЕ: $fail қате" } else { Write-Output 'НӘТИЖЕ: бәрі дұрыс' }
