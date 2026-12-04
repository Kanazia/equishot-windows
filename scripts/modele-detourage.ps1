# Prepare le modele de « Effacer le fond » (ADR-029) et DirectML.dll pour l'installeur, et
# pose le modele a cote des exes de dev. Ni l'un ni l'autre n'entre dans git (114 Mo et 18 Mo).
#
#   powershell -ExecutionPolicy Bypass -File scripts\modele-detourage.ps1 -Source <chemin>\birefnet_lite_fp16.onnx
#
# Le modele : BiRefNet_lite en demi-precision, licence MIT (code et poids), converti en ONNX.
# Chaque fichier est controle par son SHA-256 : un autre fichier sous le meme nom est refuse.
# Sortie : src-tauri\modeles\ (lu par tauri.publication.conf.json), et target\debug\modeles,
# target\release\modeles quand ces dossiers existent (Tauri lit ses ressources a cote de l'exe).
param(
    [Parameter(Mandatory)][string]$Source
)
$ErrorActionPreference = "Stop"
$depot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$tauri = Join-Path $depot "src-tauri"
$MODELE_SHA = "d39b897ceb16ae654c1731f3dba0cf9b368d9cae74b5a57459b455cc8bfec402"
# DirectML.dll de la distribution d'ONNX Runtime 1.31 que tire ort 2.0.0-rc.15 (fonctionnalite directml).
$DLL_SHA = "9c9e6d822561c6c41b90e6994b3e8857cf1d66dbfb1e0c4c799c7c89b4e92da1"

function Dire($texte) { Write-Host "[modele] $texte" }
function Arreter($texte) { Write-Host "[modele] ECHEC : $texte" -ForegroundColor Red; exit 1 }
function Empreinte($chemin) { (Get-FileHash -Algorithm SHA256 $chemin).Hash.ToLower() }

# Copie `source` dans `dossier` sous `nom`, sauf si la bonne copie y est deja.
function Poser($source, $dossier, $nom, $sha) {
    New-Item -ItemType Directory -Force $dossier | Out-Null
    $cible = Join-Path $dossier $nom
    if ((Test-Path $cible) -and (Empreinte $cible) -eq $sha) { Dire "deja a jour : $cible"; return }
    Copy-Item $source $cible -Force
    if ((Empreinte $cible) -ne $sha) { Remove-Item $cible -Force; Arreter "copie alteree : $cible" }
    Dire "pose : $cible"
}

if (-not (Test-Path $Source)) { Arreter "modele introuvable : $Source" }
if ((Empreinte $Source) -ne $MODELE_SHA) { Arreter "$Source n'a pas l'empreinte attendue ($MODELE_SHA)." }

# La DLL que le build d'ort pose a cote de l'exe (copie ou lien) : celle d'un build deja fait.
$dll = @("target\release\DirectML.dll", "target\debug\DirectML.dll") | ForEach-Object { Join-Path $tauri $_ } |
    Where-Object { (Test-Path $_) -and (Empreinte $_) -eq $DLL_SHA } | Select-Object -First 1
if (-not $dll) { Arreter "aucune DirectML.dll attendue dans src-tauri\target : lancer d'abord un cargo build ou cargo test." }

$sortie = Join-Path $tauri "modeles"
Poser $Source $sortie "birefnet_lite_fp16.onnx" $MODELE_SHA
Poser $dll $sortie "DirectML.dll" $DLL_SHA
foreach ($profil in "debug", "release") {
    $exe = Join-Path $tauri "target\$profil"
    if (Test-Path $exe) { Poser $Source (Join-Path $exe "modeles") "birefnet_lite_fp16.onnx" $MODELE_SHA }
}
exit 0
