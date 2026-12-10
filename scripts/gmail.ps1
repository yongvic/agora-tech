# Enregistre l'adresse Gmail d'envoi et son mot de passe d'application sans les afficher :
# dans le fichier .env local, puis dans Vercel (production ; le mot de passe est marqué sensible).
# Usage : powershell -ExecutionPolicy Bypass -File scripts/gmail.ps1
$ErrorActionPreference = "Stop"
$racine = Split-Path -Parent $PSScriptRoot
$fichierEnv = Join-Path $racine ".env"

$adresse = (Read-Host "Adresse Gmail d'envoi").Trim().ToLower()
if (-not ($adresse -match '^[^\s@]+@gmail\.com$')) { Write-Host "Il faut une adresse @gmail.com. Rien n'a ete enregistre."; exit 1 }
$saisie = Read-Host "Colle le mot de passe d'application (16 lettres)" -AsSecureString
$motDePasse = ([Runtime.InteropServices.Marshal]::PtrToStringBSTR([Runtime.InteropServices.Marshal]::SecureStringToBSTR($saisie))) -replace '\s', ''
if (-not ($motDePasse -match '^[a-zA-Z]{16}$')) { Write-Host "Un mot de passe d'application fait 16 lettres. Rien n'a ete enregistre."; exit 1 }

$lignes = @()
if (Test-Path $fichierEnv) { $lignes = @(Get-Content $fichierEnv -Encoding UTF8 | Where-Object { $_ -notmatch '^GMAIL_(USER|APP_PASSWORD)=' }) }
$lignes += "GMAIL_USER=`"$adresse`""
$lignes += "GMAIL_APP_PASSWORD=`"$motDePasse`""
[IO.File]::WriteAllLines($fichierEnv, $lignes)
Write-Host "OK : enregistre dans .env (local)."

Push-Location $racine
try {
  $adresse | npx --yes vercel@latest env add GMAIL_USER production
  $motDePasse | npx --yes vercel@latest env add GMAIL_APP_PASSWORD production --sensitive
} finally { Pop-Location }
Write-Host "Termine. Tu peux fermer cet onglet."
