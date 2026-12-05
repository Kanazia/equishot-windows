//! « Effacer le fond », methode « Sujet » (0.29, ADR-029) : BiRefNet_lite par ONNX Runtime,
//! DirectML sur la carte graphique, le processeur en repli. La session se charge au premier
//! usage (4 s mesurees) et reste gardee. Rien ici ne touche au reseau.

use std::path::Path;
use std::sync::Mutex;

use image::{imageops::FilterType, GrayImage, RgbaImage};
use ort::{ep, session::Session, value::Tensor};

/// Le cote carre de l'entree du modele.
const COTE: u32 = 1024;
/// Normalisation d'ImageNet, celle de l'entrainement de BiRefNet.
const MOYENNE: [f32; 3] = [0.485, 0.456, 0.406];
const ECART: [f32; 3] = [0.229, 0.224, 0.225];
/// Le modele, dans le dossier des ressources de l'application (installeur, ou `target\<profil>` par le script).
pub const MODELE: &str = "modeles/birefnet_lite_fp16.onnx";

/// La session, chargee une fois. ponytail: un seul calcul a la fois, un second clic attend le premier.
static SESSION: Mutex<Option<Session>> = Mutex::new(None);

/// Les pixels de l'image ramenes a 1024 x 1024, normalises, en plans R, V, B.
pub fn preparer(image: &RgbaImage) -> Vec<f32> {
    let petite = image::imageops::resize(image, COTE, COTE, FilterType::Triangle);
    let plan = (COTE * COTE) as usize;
    let mut donnees = vec![0f32; 3 * plan];
    for (k, p) in petite.pixels().enumerate() {
        for c in 0..3 {
            donnees[c * plan + k] = (p[c] as f32 / 255.0 - MOYENNE[c]) / ECART[c];
        }
    }
    donnees
}

/// La sortie du modele (des logits, carres) devenue un octet d'opacite par pixel, a la taille de l'image.
pub fn masque_depuis_logits(logits: &[f32], taille: (u32, u32)) -> Result<Vec<u8>, String> {
    let cote = (logits.len() as f64).sqrt() as u32;
    if cote == 0 || (cote * cote) as usize != logits.len() {
        return Err(format!("Sortie du modèle inattendue : {} valeurs.", logits.len()));
    }
    let carre = GrayImage::from_fn(cote, cote, |x, y| {
        let v = 1.0 / (1.0 + (-logits[(y * cote + x) as usize]).exp());
        image::Luma([(v * 255.0).round() as u8])
    });
    Ok(image::imageops::resize(&carre, taille.0, taille.1, FilterType::Triangle).into_raw())
}

/// Le masque du sujet de l'image : un octet par pixel, 255 pour le sujet, 0 pour le fond.
pub fn masque(modele: &Path, image: &RgbaImage) -> Result<Vec<u8>, String> {
    let mut garde = SESSION.lock().map_err(|_| "Le détourage est bloqué.".to_string())?;
    if garde.is_none() {
        if !modele.is_file() {
            // Insécables dans les guillemets : le message s'affiche tel quel dans le menu.
            return Err("Le modèle de détourage n'est pas installé. Réinstallez EquiShot pour le retrouver. «\u{a0}Fond uni\u{a0}» marche sans lui.".to_string());
        }
        // Le détail technique va au journal, le menu montre une phrase qu'on peut suivre.
        let echec = |e: &dyn std::fmt::Display| {
            eprintln!("[detourage] chargement du modele : {e}");
            "Le modèle de détourage ne se charge pas. Réinstallez EquiShot pour le réparer.".to_string()
        };
        let env = ort::init().build().map_err(|e| echec(&e))?;
        // DirectML d'abord ; s'il manque ou refuse le modele, le processeur (4 s par image).
        let directml = Session::builder(&env)
            .map_err(|e| e.to_string())
            .and_then(|b| b.with_execution_providers([ep::DirectML::default().build().error_on_failure()]).map_err(|e| e.to_string()))
            .and_then(|mut b| b.commit_from_file(modele).map_err(|e| e.to_string()));
        let session = match directml {
            Ok(s) => s,
            Err(e) => {
                eprintln!("[detourage] DirectML indisponible, processeur : {e}");
                Session::builder(&env).map_err(|e| echec(&e))?.commit_from_file(modele).map_err(|e| echec(&e))?
            }
        };
        *garde = Some(session);
    }
    let session = garde.as_mut().ok_or("Le détourage est bloqué.")?;
    let tenseur = Tensor::from_array(([1usize, 3, COTE as usize, COTE as usize], preparer(image))).map_err(|e| e.to_string())?;
    let sorties = session.run(ort::inputs![tenseur]).map_err(|e| format!("Le détourage a échoué : {e}"))?;
    let (_, logits) = sorties[0].try_extract_tensor::<f32>().map_err(|e| e.to_string())?;
    masque_depuis_logits(logits, image.dimensions())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn les_logits_passent_par_la_sigmoide_et_reprennent_la_taille_de_l_image() {
        // 2 x 2 : tres negatif, tres positif, nul, positif.
        let m = masque_depuis_logits(&[-20.0, 20.0, 0.0, 20.0], (2, 2)).unwrap();
        assert_eq!(m, vec![0, 255, 128, 255]);
        let grand = masque_depuis_logits(&vec![20.0; 16], (7, 3)).unwrap();
        assert_eq!(grand.len(), 21);
        assert!(grand.iter().all(|&v| v == 255));
        assert!(masque_depuis_logits(&[0.0; 3], (1, 1)).is_err());
    }

    #[test]
    fn l_entree_est_normalisee_par_plans() {
        let image = RgbaImage::from_pixel(5, 3, image::Rgba([255, 0, 128, 255]));
        let d = preparer(&image);
        let plan = (COTE * COTE) as usize;
        assert_eq!(d.len(), 3 * plan);
        assert!((d[0] - (1.0 - MOYENNE[0]) / ECART[0]).abs() < 1e-4);
        assert!((d[plan] - (0.0 - MOYENNE[1]) / ECART[1]).abs() < 1e-4);
        assert!((d[2 * plan + plan - 1] - (128.0 / 255.0 - MOYENNE[2]) / ECART[2]).abs() < 1e-2);
    }

    #[test]
    fn sans_modele_le_sujet_le_dit() {
        let e = masque(Path::new("introuvable/modele.onnx"), &RgbaImage::new(2, 2)).unwrap_err();
        assert!(e.contains("pas installé"), "{e}");
    }

    /// Le vrai modele, pose par scripts/modele-detourage.ps1 : `cargo test -- --ignored detourage_reel`.
    #[test]
    #[ignore]
    fn detourage_reel() {
        let modele = Path::new(MODELE);
        // Un carre sombre sur fond blanc : le centre est le sujet, le coin le fond.
        let image = RgbaImage::from_fn(400, 300, |x, y| {
            if (120..280).contains(&x) && (80..220).contains(&y) { image::Rgba([30, 60, 200, 255]) } else { image::Rgba([255, 255, 255, 255]) }
        });
        let t = std::time::Instant::now();
        let m = masque(modele, &image).unwrap();
        eprintln!("premier detourage : {} ms", t.elapsed().as_millis());
        assert_eq!(m.len(), 400 * 300);
        assert!(m[150 * 400 + 200] > 200, "centre {}", m[150 * 400 + 200]);
        assert!(m[5 * 400 + 5] < 50, "coin {}", m[5 * 400 + 5]);
        let t = std::time::Instant::now();
        masque(modele, &image).unwrap();
        eprintln!("second detourage : {} ms", t.elapsed().as_millis());
        // En debug, les pixels se preparent sans optimisation : le temps du modele seul s'en deduit.
        let t = std::time::Instant::now();
        preparer(&image);
        masque_depuis_logits(&vec![0.0; (COTE * COTE) as usize], (400, 300)).unwrap();
        eprintln!("preparation et masque seuls : {} ms", t.elapsed().as_millis());
    }
}
