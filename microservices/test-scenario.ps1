# Scénario de test via la Gateway : chambre DOUBLE, 3 étudiants, réservations, annulation.
# Lancer depuis PowerShell :  .\test-scenario.ps1
$G = "http://localhost:8080"
$json = "application/json"

function Show-Step($titre) { Write-Host "`n=== $titre" -ForegroundColor Cyan }
function Invoke-Api($method, $url, $body) {
    try {
        if ($body) { $r = Invoke-RestMethod -Method $method $url -ContentType $json -Body $body }
        else { $r = Invoke-RestMethod -Method $method $url }
        Write-Host "OK : $($r | ConvertTo-Json -Compress -Depth 5)" -ForegroundColor Green
        return $r
    } catch {
        $code = [int]$_.Exception.Response.StatusCode
        Write-Host "ERREUR $code (attendu si c'est une règle métier)" -ForegroundColor Yellow
    }
}

# CIN différents à chaque lancement pour éviter les doublons
$base = Get-Random -Minimum 10000000 -Maximum 89999999
$cins = $base, ($base + 1), ($base + 2)

Show-Step "1. Créer une chambre DOUBLE (2 places) dans le bloc 1"
$num = Get-Random -Minimum 100 -Maximum 999
$chambre = Invoke-Api Post "$G/api/chambres/add" "{`"numeroChambre`":$num,`"typeChambre`":`"DOUBLE`",`"idBloc`":1}"
$id = $chambre.idChambre

Show-Step "2. Créer 3 étudiants"
foreach ($c in $cins) {
    Invoke-Api Post "$G/api/etudiants/add" "{`"nomEtudiant`":`"Test`",`"prenomEtudiant`":`"$c`",`"cinEtudiant`":$c,`"dateNaissance`":`"2002-01-01`"}" | Out-Null
}

Show-Step "3. Réserver pour les 3 étudiants (le 3e doit échouer : chambre complète -> 409)"
$resa = $null
foreach ($c in $cins) {
    $r = Invoke-Api Post "$G/api/reservations/commandes?idChambre=$id&cinEtudiant=$c"
    if ($r) { $resa = $r }
}

Start-Sleep 1
Show-Step "4. Lire la réservation $resa (2 cins, estValide = false)"
Invoke-Api Get "$G/api/reservations/get?idReservation=$resa" | Out-Null

Show-Step "5. Annuler le 1er étudiant"
Invoke-Api Delete "$G/api/reservations/commandes/$resa/etudiants/$($cins[0])" | Out-Null

Start-Sleep 1
Show-Step "6. Relire (1 cin, estValide = true)"
Invoke-Api Get "$G/api/reservations/get?idReservation=$resa" | Out-Null
