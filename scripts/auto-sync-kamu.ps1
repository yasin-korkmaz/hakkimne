$ErrorActionPreference = "Stop"

try {
    npm run fetch:kamu | Out-Null
    if ($LASTEXITCODE -ne 0) {
        exit 0
    }

    $changes = git status --porcelain src/data/kamu-ilanlari.json
    if ([string]::IsNullOrWhiteSpace($changes)) {
        exit 0
    }

    git add src/data/kamu-ilanlari.json
    git commit -m "Otomatik gunluk kamu ilanlari guncellemesi"
    git push
} catch {
    exit 0
}
