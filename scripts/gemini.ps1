# Enregistre la clé Gemini (lecture des affiches par l'IA) sans l'afficher : la vérifie auprès de Google,
# l'écrit dans le fichier .env local, l'ajoute dans Vercel (production, marquée sensible), puis redéploie.
# Sur demande, fait de même pour le site de démonstration.
# Usage : powershell -ExecutionPolicy Bypass -File scripts/gemini.ps1
$ErrorActionPreference = "Stop"
$racine = Split-Path -Parent $PSScriptRoot
$fichierEnv = Join-Path $racine ".env"
# Même liste que src/lib/ia/gemini.ts : essayés dans l'ordre, le suivant prend le relais si le quota est atteint.
$modeles = @("gemini-3.5-flash-lite", "gemini-3.1-flash-lite", "gemini-3.8-flash", "gemini-4-hydrogen")

$saisie = Read-Host "Colle la cle Gemini (aistudio.google.com)" -AsSecureString
$cle = ([Runtime.InteropServices.Marshal]::PtrToStringBSTR([Runtime.InteropServices.Marshal]::SecureStringToBSTR($saisie))).Trim()
if ($cle.Length -lt 20 -or $cle -match '\s') { Write-Host "Cette cle ne ressemble pas a une cle Gemini. Rien n'a ete enregistre."; exit 1 }

# Vérification avant d'enregistrer quoi que ce soit : la clé doit être acceptée et le modèle disponible.
Write-Host "Verification de la cle aupres de Google..."
try {
  $reponse = Invoke-RestMethod -Uri "https://generativelanguage.googleapis.com/v1beta/models?pageSize=200" -Headers @{ "x-goog-api-key" = $cle }
} catch {
  Write-Host "Google refuse cette cle (copie incomplete, ou cle desactivee). Rien n'a ete enregistre."
  exit 1
}
$proposes = @($reponse.models | ForEach-Object { $_.name -replace '^models/', '' })
$disponibles = @($modeles | Where-Object { $proposes -contains $_ })
if ($disponibles.Count -eq 0) {
  Write-Host "Cle valide, mais aucun des modeles prevus n'est propose a ce compte : la cle sera enregistree, signale-le a Claude."
} else {
  Write-Host ("OK : cle valide. Modeles disponibles, dans l'ordre d'essai : " + ($disponibles -join ", "))
}

$lignes = @()
if (Test-Path $fichierEnv) { $lignes = @(Get-Content $fichierEnv -Encoding UTF8 | Where-Object { $_ -notmatch '^GEMINI_API_KEY=' }) }
$lignes += "GEMINI_API_KEY=`"$cle`""
[IO.File]::WriteAllLines($fichierEnv, $lignes)
Write-Host "OK : enregistre dans .env (local)."

Push-Location $racine
try {
  Write-Host "Ajout dans Vercel (production)..."
  $cle | npx --yes vercel@latest env add GEMINI_API_KEY production --sensitive --force
  Write-Host "Redeploiement de la production (environ 2 minutes)..."
  npx --yes vercel@latest redeploy agora-tech-umber.vercel.app

  $demo = Read-Host "Activer aussi l'IA sur le site de demonstration ? Elle utilise le quota gratuit de ta cle (o/n)"
  if ($demo -match '^[oOyY]') {
    # Le dossier est relié au projet de production : on vise la démo par ses identifiants Vercel.
    $env:VERCEL_ORG_ID = "team_I5Rkjiouw9jLEX6aGVYiHq6N"
    $env:VERCEL_PROJECT_ID = "prj_p8ICGO0K2EYdZIeiKbxTKxnmFCoE"
    try {
      $cle | npx --yes vercel@latest env add GEMINI_API_KEY production --sensitive --force
      npx --yes vercel@latest redeploy agora-tech-demo.vercel.app
    } finally {
      Remove-Item Env:VERCEL_ORG_ID, Env:VERCEL_PROJECT_ID -ErrorAction SilentlyContinue
    }
  }
} finally { Pop-Location }
Write-Host "Termine. Tu peux fermer cet onglet."
