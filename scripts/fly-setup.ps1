# Soljakten - Fly.io setup-skript
# Foerutsaetter att du redan koert:
#   1. iwr https://fly.io/install.ps1 -useb | iex
#   2. fly auth login
#
# Koer detta skript fran projektroten:
#   .\scripts\fly-setup.ps1
#
# Skriptet aer idempotent - saekert att koera om vid fel.

$ErrorActionPreference = "Continue"
$app = "soljakten"

Write-Host "==> Kontrollerar Fly-inloggning..." -ForegroundColor Cyan
$who = & fly auth whoami
if ($LASTEXITCODE -ne 0) {
    Write-Host "FEL: Inte inloggad. Koer 'fly auth login' foerst." -ForegroundColor Red
    exit 1
}
Write-Host "    Inloggad som: $who" -ForegroundColor Green

Write-Host "==> Skapar app '$app' (arn / Stockholm)..." -ForegroundColor Cyan
& fly apps create $app --org personal
if ($LASTEXITCODE -ne 0) {
    $existing = & fly apps list | Out-String
    if ($existing -match "\bsoljakten\b") {
        Write-Host "    App finns redan, hoppar over." -ForegroundColor Yellow
    } else {
        Write-Host "FEL vid app-skapande (kanske namnet aer upptaget?)" -ForegroundColor Red
        exit 1
    }
}

Write-Host "==> Kontrollerar volym 'soljakten_data'..." -ForegroundColor Cyan
$volumesRaw = & fly volumes list --app $app | Out-String
if ($volumesRaw -match "soljakten_data") {
    Write-Host "    Volym finns redan, hoppar over." -ForegroundColor Yellow
} else {
    Write-Host "    Skapar 1 GB-volym i arn..." -ForegroundColor Cyan
    & fly volumes create soljakten_data --size 1 --region arn --app $app --yes
    if ($LASTEXITCODE -ne 0) {
        Write-Host "FEL vid volym-skapande" -ForegroundColor Red
        exit 1
    }
}

Write-Host "==> Genererar JWT_SECRET (48 tecken)..." -ForegroundColor Cyan
$alphabet = [char[]]'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'
$jwt = -join ((1..48) | ForEach-Object { $alphabet[(Get-Random -Maximum $alphabet.Length)] })

Write-Host "==> Sparar JWT_SECRET-kopia till .fly-secrets-backup.txt (gitignored)..." -ForegroundColor Cyan
$backupPath = Join-Path $PSScriptRoot "..\.fly-secrets-backup.txt"
$ts = Get-Date -Format "yyyy-MM-dd HH:mm"
$backup = @"
# Soljakten Fly.io secrets - backup
# Genererad: $ts
# Flytta detta till din loesenordshanterare och radera filen.

JWT_SECRET=$jwt
ADMIN_EMAIL=bodinsmail@gmail.com
CORS_ALLOWED_ORIGINS=https://soljakten.fly.dev,capacitor://localhost,https://localhost
"@
$backup | Out-File -FilePath $backupPath -Encoding utf8

Write-Host "==> Saetter secrets pa Fly (staged - aktiveras vid nasta deploy)..." -ForegroundColor Cyan
& fly secrets set `
    "JWT_SECRET=$jwt" `
    "ADMIN_EMAIL=bodinsmail@gmail.com" `
    "CORS_ALLOWED_ORIGINS=https://soljakten.fly.dev,capacitor://localhost,https://localhost" `
    --app $app --stage
if ($LASTEXITCODE -ne 0) {
    Write-Host "FEL vid secrets" -ForegroundColor Red
    exit 1
}

Write-Host ""
Write-Host "===========================================" -ForegroundColor Green
Write-Host " KLART! Fly.io-setup faerdig." -ForegroundColor Green
Write-Host "===========================================" -ForegroundColor Green
Write-Host ""
Write-Host "Naesta steg:" -ForegroundColor Cyan
Write-Host "  1. Spara JWT_SECRET fran .fly-secrets-backup.txt i din loesenordshanterare"
Write-Host "  2. Radera .fly-secrets-backup.txt"
Write-Host "  3. Naer du committat koden: fly deploy"
Write-Host ""
Write-Host "Verifiera setup:" -ForegroundColor Cyan
Write-Host "  fly status --app $app"
Write-Host "  fly secrets list --app $app"
Write-Host "  fly volumes list --app $app"
