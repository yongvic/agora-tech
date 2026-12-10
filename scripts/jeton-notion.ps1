# Enregistre le jeton de l'intégration Notion sans l'afficher :
# dans le fichier .env local, puis dans Vercel (production, marqué sensible).
# Usage : powershell -ExecutionPolicy Bypass -File scripts/jeton-notion.ps1
$ErrorActionPreference = "Stop"
$racine = Split-Path -Parent $PSScriptRoot
$fichierEnv = Join-Path $racine ".env"

$saisie = Read-Host "Colle le secret de l'integration Notion (ntn_...)" -AsSecureString
$jeton = [Runtime.InteropServices.Marshal]::PtrToStringBSTR([Runtime.InteropServices.Marshal]::SecureStringToBSTR($saisie)).Trim()
if (-not ($jeton -match '^(ntn_|secret_)\S+$')) { Write-Host "Ce n'est pas un secret Notion (il commence par ntn_). Rien n'a ete enregistre."; exit 1 }

# .env local : remplace la ligne si elle existe, sinon l'ajoute.
$lignes = @()
if (Test-Path $fichierEnv) { $lignes = @(Get-Content $fichierEnv -Encoding UTF8 | Where-Object { $_ -notmatch '^NOTION_TOKEN=' }) }
$lignes += "NOTION_TOKEN=`"$jeton`""
[IO.File]::WriteAllLines($fichierEnv, $lignes)
Write-Host "OK : jeton enregistre dans .env (local)."

# Vercel : envoyé par l'entrée standard, jamais affiché.
Push-Location $racine
try {
  $jeton | npx --yes vercel@latest env add NOTION_TOKEN production --sensitive
} finally { Pop-Location }
Write-Host "Termine. Tu peux fermer cet onglet."
