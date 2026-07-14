
Write-Host "=== PWA Audit (safe, read-only) ==="

$manifestPath = "apps\web\public\manifest.json"
$serviceWorker = "apps\web\public\service-worker.js"

# Check manifest.json
if (Test-Path $manifestPath) {
    Write-Host "Found manifest.json at $manifestPath"
    try {
        $manifest = Get-Content $manifestPath | Out-String | ConvertFrom-Json
        if ($manifest.start_url -and $manifest.scope) {
            Write-Host " start_url:" $manifest.start_url
            Write-Host " scope    :" $manifest.scope
            if ($manifest.start_url -eq "/Rental_App/" -and $manifest.scope -eq "/Rental_App/") {
                Write-Host " ✅ start_url and scope look correct for GitHub Pages."
            } else {
                Write-Warning " ⚠️ start_url/scope may need to be '/Rental_App/' for GitHub Pages."
            }
        } else {
            Write-Warning " ⚠️ manifest.json missing start_url or scope."
        }
    } catch {
        Write-Warning " ⚠️ manifest.json is not valid JSON."
    }
} else {
    Write-Warning " ⚠️ manifest.json not found at $manifestPath"
}

# Check service worker
if (Test-Path $serviceWorker) {
    Write-Host "Found service worker: $serviceWorker"
} else {
    Write-Warning " ⚠️ No service worker found (offline/PWA install may not work)."
}

Write-Host "=== Audit Complete (no files changed) ==="
