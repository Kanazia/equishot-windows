# Prepare les modeles locaux d'EquiShot et DirectML.dll pour l'installeur, et les pose a cote
# des exes de dev. Aucun n'entre dans git.
#
#   powershell -ExecutionPolicy Bypass -File scripts\modele-detourage.ps1 -Dossier <dossier des quatre modeles>
#
# Les modeles, tous sous licence MIT (code et poids), en ONNX :
# - BiRefNet_lite en demi-precision, « Effacer le fond » et « Sélectionner le sujet » (ADR-029) ;
# - MI-GAN, pipeline v2 (andraniksargsyan/migan), « Supprimer » et « Remplir » (ADR-030) ;
# - MobileSAM, encodeur et decodeur (Acly/MobileSAM), la selection d'objet (ADR-030).
# Chaque fichier est controle par son SHA-256 : un autre fichier sous le meme nom est refuse.
# Sortie : src-tauri\modeles\ (lu par tauri.publication.conf.json), et target\debug\modeles,
# target\release\modeles quand ces dossiers existent (Tauri lit ses ressources a cote de l'exe).
param(
    [Parameter(Mandatory)][string]$Dossier
)
$ErrorActionPreference = "Stop"
$depot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$tauri = Join-Path $depot "src-tauri"
$MODELES = [ordered]@{
    "birefnet_lite_fp16.onnx"       = "d39b897ceb16ae654c1731f3dba0cf9b368d9cae74b5a57459b455cc8bfec402"
    "migan_pipeline_v2.onnx"        = "6f1f3530a1a2324b19752018ce756088b07973cda8d7d890034ace5c8a48c40b"
    "mobile_sam_image_encoder.onnx" = "580f5fb648ea1062c0aabc26217aed56921985f03f0cbbd852bba81d760cc749"
    "sam_mask_decoder_single.onnx"  = "93915fc7c993ab9d59ab8c9ccd3bce37f7509c81ab4150a74abd4d2abbd8570d"
}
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

foreach ($nom in $MODELES.Keys) {
    $source = Join-Path $Dossier $nom
    if (-not (Test-Path $source)) { Arreter "modele introuvable : $source" }
    if ((Empreinte $source) -ne $MODELES[$nom]) { Arreter "$source n'a pas l'empreinte attendue ($($MODELES[$nom]))." }
}

# La DLL que le build d'ort pose a cote de l'exe (copie ou lien) : celle d'un build deja fait.
$dll = @("target\release\DirectML.dll", "target\debug\DirectML.dll") | ForEach-Object { Join-Path $tauri $_ } |
    Where-Object { (Test-Path $_) -and (Empreinte $_) -eq $DLL_SHA } | Select-Object -First 1
if (-not $dll) { Arreter "aucune DirectML.dll attendue dans src-tauri\target : lancer d'abord un cargo build ou cargo test." }

$sortie = Join-Path $tauri "modeles"
Poser $dll $sortie "DirectML.dll" $DLL_SHA
foreach ($nom in $MODELES.Keys) {
    $source = Join-Path $Dossier $nom
    Poser $source $sortie $nom $MODELES[$nom]
    foreach ($profil in "debug", "release") {
        $exe = Join-Path $tauri "target\$profil"
        if (Test-Path $exe) { Poser $source (Join-Path $exe "modeles") $nom $MODELES[$nom] }
    }
}
exit 0
