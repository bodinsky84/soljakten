# Soljakten - generera upload keystore for Play Store
# KOERS BARA EN GANG. Om du koer om foerstoers den befintliga keystoren.
#
# Resultat:
#   android/app/soljakten-upload.keystore  (gitignored)
#   android/key.properties                  (gitignored)
#   .keystore-backup.txt                    (gitignored - flytta till saekert)

$ErrorActionPreference = "Stop"
$keystorePath = "android\app\soljakten-upload.keystore"
$keyPropsPath = "android\key.properties"
$backupPath = ".keystore-backup.txt"
$keytool = "C:\Program Files\Android\Android Studio\jbr\bin\keytool.exe"

if (Test-Path $keystorePath) {
    Write-Host "FEL: $keystorePath finns redan. Tag bort manuellt om du vill regenerera." -ForegroundColor Red
    Write-Host "  (att regenerera bryter alla framtida uppdateringar av appen i Play Store!)" -ForegroundColor Red
    exit 1
}

Write-Host "==> Genererar 32-tecken loesenord..." -ForegroundColor Cyan
$alphabet = [char[]]'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'
$storePass = -join ((1..32) | ForEach-Object { $alphabet[(Get-Random -Maximum $alphabet.Length)] })
$keyPass = $storePass  # samma loesenord foer enkelhet (vanligt foer upload keys)
$alias = "upload"

Write-Host "==> Genererar keystore via keytool..." -ForegroundColor Cyan
& $keytool -genkeypair `
    -v `
    -keystore $keystorePath `
    -alias $alias `
    -keyalg RSA `
    -keysize 2048 `
    -validity 9125 `
    -storepass $storePass `
    -keypass $keyPass `
    -dname "CN=Soljakten, OU=App, O=Soljakten, L=Stockholm, ST=Stockholms lan, C=SE"

if ($LASTEXITCODE -ne 0) {
    Write-Host "FEL: keytool fallerade." -ForegroundColor Red
    exit 1
}

Write-Host "==> Skapar android/key.properties..." -ForegroundColor Cyan
@"
storePassword=$storePass
keyPassword=$keyPass
keyAlias=$alias
storeFile=soljakten-upload.keystore
"@ | Out-File -FilePath $keyPropsPath -Encoding ascii

Write-Host "==> Skapar .keystore-backup.txt (BACKA UPP DETTA NU)..." -ForegroundColor Cyan
$ts = Get-Date -Format "yyyy-MM-dd HH:mm"
@"
# Soljakten Android keystore - BACKUP
# Genererad: $ts
#
# === KRITISK INFO - OERSAETTLIG ===
# Tappar du keystore-fil ELLER loesenord kan du ALDRIG uppdatera appen i Play Store.
# Backup-strategi:
#   1. Spara denna info i loesenordshanterare (Bitwarden/1Password)
#   2. Kopiera android/app/soljakten-upload.keystore till en USB-sticka
#   3. Kopiera till en andra plats (krypterad cloud / hemma)
#   4. Radera denna fil naer backuppen aer klar

Keystore-fil:   android/app/soljakten-upload.keystore
Alias:          $alias
Store password: $storePass
Key password:   $keyPass
Validity:       25 ar (till ca 2051)
CN:             Soljakten
"@ | Out-File -FilePath $backupPath -Encoding utf8

Write-Host ""
Write-Host "===========================================" -ForegroundColor Green
Write-Host " KEYSTORE GENERERAD" -ForegroundColor Green
Write-Host "===========================================" -ForegroundColor Green
Write-Host ""
Write-Host "Filer skapade:" -ForegroundColor Cyan
Write-Host "  $keystorePath (gitignored)"
Write-Host "  $keyPropsPath (gitignored)"
Write-Host "  $backupPath (gitignored - LAES + BACKA UPP + RADERA)"
Write-Host ""
Write-Host "NAESTA: oeppna .keystore-backup.txt och foelj backup-instruktionerna." -ForegroundColor Yellow
