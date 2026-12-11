# Teste l'intégration Jira sans Jenkins : même logique que notifierJira() dans le Jenkinsfile.
# Cherche les clés de tickets (ex. FOY-12) dans les derniers commits et ajoute un commentaire sur chacun.
#
#   .\jira-notifier.ps1 -Site https://xxx.atlassian.net -Projet FOY -Email vous@exemple.com -Simulation
#   .\jira-notifier.ps1 -Site https://xxx.atlassian.net -Projet FOY -Email vous@exemple.com
#
# Le jeton API est lu dans $env:JIRA_TOKEN, sinon demandé (masqué). Il n'est jamais écrit dans un fichier.
param(
    [Parameter(Mandatory)] [string] $Site,
    [Parameter(Mandatory)] [string] $Projet,
    [string] $Email,
    [int] $Commits = 1,                 # nombre de derniers commits à analyser
    [string] $Resultat = 'SUCCESS',     # SUCCESS | UNSTABLE | FAILURE (comme Jenkins)
    [switch] $Simulation                # affiche ce qui serait envoyé, sans appeler Jira
)
$ErrorActionPreference = 'Stop'
$Site = $Site.TrimEnd('/')

# 1. Clés de tickets dans les commits
$messages = git log -n $Commits --format='%s %b'
$cles = [regex]::Matches(($messages -join "`n"), "\b$Projet-\d+\b") | ForEach-Object Value | Sort-Object -Unique
Write-Host "Commits analysés : $Commits"
$messages | Where-Object { $_.Trim() } | ForEach-Object { Write-Host "  $_" -ForegroundColor DarkGray }
if (-not $cles) {
    Write-Host "Aucun ticket $Projet-xx trouvé. Exemple de commit : git commit -m `"$Projet-1 : test Jira`"" -ForegroundColor Yellow
    exit 0
}
Write-Host "Tickets trouvés : $($cles -join ', ')" -ForegroundColor Cyan

# 2. Commentaire (même format que Jenkins)
$branche = git rev-parse --abbrev-ref HEAD
$commit = git rev-parse --short HEAD
$texte = "Build local (test sans Jenkins) : *$Resultat*`nBranche $branche, commit $commit"
$corps = [Text.Encoding]::UTF8.GetBytes((@{ body = $texte } | ConvertTo-Json))

if ($Simulation) {
    foreach ($cle in $cles) { Write-Host "[simulation] POST $Site/rest/api/2/issue/$cle/comment" -ForegroundColor Green }
    Write-Host "Commentaire :`n$texte"
    exit 0
}

# 3. Authentification : e-mail Atlassian + jeton API
if (-not $Email) { $Email = Read-Host 'E-mail du compte Atlassian' }
$jeton = $env:JIRA_TOKEN
if (-not $jeton) {
    $s = Read-Host 'Jeton API Jira (saisie masquée)' -AsSecureString
    $jeton = [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($s))
}
$auth = [Convert]::ToBase64String([Text.Encoding]::ASCII.GetBytes("${Email}:$jeton"))
$entetes = @{ Authorization = "Basic $auth"; Accept = 'application/json' }

try {
    $moi = Invoke-RestMethod "$Site/rest/api/2/myself" -Headers $entetes
    Write-Host "Connecté à Jira en tant que $($moi.displayName)" -ForegroundColor Green
} catch {
    Write-Host "Connexion refusée ($($_.Exception.Message)) : vérifiez le site, l'e-mail et le jeton." -ForegroundColor Red
    exit 1
}

# 4. Un commentaire par ticket
foreach ($cle in $cles) {
    try {
        Invoke-RestMethod "$Site/rest/api/2/issue/$cle/comment" -Method Post -Headers $entetes `
            -ContentType 'application/json; charset=utf-8' -Body $corps | Out-Null
        Write-Host "OK : commentaire ajouté sur $cle -> $Site/browse/$cle" -ForegroundColor Green
    } catch {
        Write-Host "ERREUR sur $cle : $($_.Exception.Message) (ticket inexistant ou pas de droit ?)" -ForegroundColor Red
    }
}
