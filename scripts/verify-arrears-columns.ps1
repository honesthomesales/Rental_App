# verify-arrears-columns.ps1
# Verifies that the per-period view (RENT_ar_late_tenants_v) uses 'due_date' 
# and the aggregated view (RENT_ar_late_tenants_by_tenant_v) uses 'last_due_date'

Write-Host "Verifying arrears column usage..." -ForegroundColor Cyan

# Check for incorrect usage of last_due_date in per-period view
$perPeriodIssues = Get-ChildItem -Recurse -Include "*.sql" | Select-String -Pattern "RENT_ar_late_tenants_v.*last_due_date|last_due_date.*RENT_ar_late_tenants_v" -AllMatches

if ($perPeriodIssues) {
    Write-Host "Found incorrect usage of 'last_due_date' in per-period view:" -ForegroundColor Red
    foreach ($issue in $perPeriodIssues) {
        Write-Host "  File: $($issue.Filename):$($issue.LineNumber)" -ForegroundColor Red
        Write-Host "  Line: $($issue.Line.Trim())" -ForegroundColor Red
    }
    Write-Host ""
    Write-Host "The per-period view (RENT_ar_late_tenants_v) should use 'due_date', not 'last_due_date'" -ForegroundColor Yellow
    exit 1
}

# Check for incorrect usage of due_date in aggregated view (should be last_due_date)
$aggregatedIssues = Get-ChildItem -Recurse -Include "*.sql" | Select-String -Pattern "RENT_ar_late_tenants_by_tenant_v.*due_date(?!.*last_due_date)" -AllMatches

if ($aggregatedIssues) {
    Write-Host "Found incorrect usage of 'due_date' in aggregated view:" -ForegroundColor Red
    foreach ($issue in $aggregatedIssues) {
        Write-Host "  File: $($issue.Filename):$($issue.LineNumber)" -ForegroundColor Red
        Write-Host "  Line: $($issue.Line.Trim())" -ForegroundColor Red
    }
    Write-Host ""
    Write-Host "The aggregated view (RENT_ar_late_tenants_by_tenant_v) should use 'last_due_date', not 'due_date'" -ForegroundColor Yellow
    exit 1
}

Write-Host "Arrears column usage is correct!" -ForegroundColor Green
Write-Host "  - Per-period view (RENT_ar_late_tenants_v) uses 'due_date'" -ForegroundColor Green
Write-Host "  - Aggregated view (RENT_ar_late_tenants_by_tenant_v) uses 'last_due_date'" -ForegroundColor Green