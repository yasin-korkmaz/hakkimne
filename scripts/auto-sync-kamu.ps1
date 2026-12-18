$ErrorActionPreference = "Continue"
$repoDir = Split-Path -Parent $PSScriptRoot
Set-Location $repoDir

$logFile = Join-Path $PSScriptRoot "auto-sync.log"

function Write-Log {
    param([string]$Message)
    $ts = Get-Date -Format "yyyy-MM-dd HH:mm:ss"
    Add-Content -Path $logFile -Value "[$ts] $Message" -Encoding UTF8
}

Write-Log "=== Otomatik senkronizasyon baslatildi ==="

# Internet baglantisi gelene kadar en fazla 60 saniye bekle
$online = $false
for ($i = 0; $i -lt 12; $i++) {
    if (Test-Connection -ComputerName "github.com" -Count 1 -Quiet -ErrorAction SilentlyContinue) {
        $online = $true
        break
    }
    Start-Sleep -Seconds 5
}

if (-not $online) {
    Write-Log "HATA: 60 saniye icinde internet baglantisi kurulamadi."
    exit 1
}

try {
    $fetchOutput = (& npm run fetch:kamu 2>&1) -join "`n"
    $fetchExit = $LASTEXITCODE
    Write-Log "fetch:kamu cikis kodu: $fetchExit"
    if ($fetchOutput) {
        Write-Log "fetch:kamu cikti: $fetchOutput"
    }
    if ($fetchExit -ne 0) {
        Write-Log "UYARI: fetch:kamu basarisiz oldu, git islemi atlandi."
        exit $fetchExit
    }

    $changes = git status --porcelain src/data/kamu-ilanlari.json
    if ([string]::IsNullOrWhiteSpace($changes)) {
        Write-Log "Bilgi: src/data/kamu-ilanlari.json degismedi."
        exit 0
    }

    $addOut = (& git add src/data/kamu-ilanlari.json 2>&1) -join "`n"
    $commitOut = (& git commit -m "Otomatik kamu ilanlari guncellemesi" 2>&1) -join "`n"
    Write-Log "git commit: $commitOut"
    if ($LASTEXITCODE -ne 0) {
        Write-Log "HATA: git commit basarisiz."
        exit $LASTEXITCODE
    }

    $pushOut = (& git push origin main 2>&1) -join "`n"
    Write-Log "git push: $pushOut"
    if ($LASTEXITCODE -ne 0) {
        Write-Log "HATA: git push basarisiz."
        exit $LASTEXITCODE
    }

    Write-Log "=== Senkronizasyon basariyla tamamlandi ==="
} catch {
    Write-Log "HATA (exception): $($_.Exception.Message)"
    exit 1
}
