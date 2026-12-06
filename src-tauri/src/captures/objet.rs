//! La selection d'objet au clic (0.30, ADR-030) : MobileSAM, un encodeur qui calcule
//! l'empreinte de l'image une fois, un decodeur qui rend l'objet sous chaque clic.
//! Rien ici ne touche au reseau.
//!
//! Contrats lus sur les fichiers ONNX (Acly/MobileSAM, MIT) le 2026-12-06 : l'encodeur prend
//! les pixels bruts HWC, cote long a 1024, et normalise lui-meme ; le decodeur prend les points
//! dans ce repere, plus un point de bourrage d'etiquette -1, et rend des logits a la taille
//! d'origine. 300 ms d'empreinte et 30 ms par clic sur le processeur.

use std::collections::hash_map::DefaultHasher;
use std::hash::{Hash, Hasher};
use std::path::Path;
use std::sync::Mutex;

use image::{imageops::FilterType, Rgba, RgbaImage};
use ort::{session::Session, value::Tensor};

pub const ENCODEUR: &str = "modeles/mobile_sam_image_encoder.onnx";
pub const DECODEUR: &str = "modeles/sam_mask_decoder_single.onnx";
/// Le cote long de l'image que voit l'encodeur.
const COTE: f32 = 1024.0;
/// Le gris sous les pixels transparents.
const GRIS: u16 = 128;

/// L'encodeur et le decodeur, charges une fois.
static SAM: Mutex<Option<(Session, Session)>> = Mutex::new(None);
/// ponytail: une seule empreinte gardee, celle de la derniere image ; plusieurs si l'on alterne entre captures.
static EMPREINTE: Mutex<Option<(u64, Vec<f32>)>> = Mutex::new(None);

/// Les pixels que voit l'encodeur : posés sur le gris, cote long a 1024, en HWC bruts (0 a 255),
/// avec la largeur, la hauteur et l'echelle `1024 / max(l, h)`.
pub fn preparer(image: &RgbaImage) -> (Vec<f32>, u32, u32, f32) {
    let echelle = COTE / image.width().max(image.height()) as f32;
    let (l, h) = (((image.width() as f32 * echelle).round() as u32).max(1), ((image.height() as f32 * echelle).round() as u32).max(1));
    let grise = RgbaImage::from_fn(image.width(), image.height(), |x, y| {
        let p = image.get_pixel(x, y).0;
        let a = p[3] as u16;
        let c = |v: u8| ((v as u16 * a + GRIS * (255 - a)) / 255) as u8;
        Rgba([c(p[0]), c(p[1]), c(p[2]), 255])
    });
    let petite = image::imageops::resize(&grise, l, h, FilterType::Triangle);
    let pixels = petite.pixels().flat_map(|p| [p[0] as f32, p[1] as f32, p[2] as f32]).collect();
    (pixels, l, h, echelle)
}

/// L'objet sous (x, y), en pixels de l'image : 255 pour l'objet, 0 ailleurs, a la taille de l'image.
/// `dossier` : le dossier des ressources, ou sont les deux modeles.
pub fn masque(dossier: &Path, image: &RgbaImage, x: f32, y: f32) -> Result<Vec<u8>, String> {
    let mut garde = SAM.lock().map_err(|_| "La sélection d'objet est bloquée.".to_string())?;
    if garde.is_none() {
        let encodeur = super::modeles::session(&dossier.join(ENCODEUR), "de sélection d'objet")?;
        let decodeur = super::modeles::session(&dossier.join(DECODEUR), "de sélection d'objet")?;
        *garde = Some((encodeur, decodeur));
    }
    let (encodeur, decodeur) = garde.as_mut().ok_or("La sélection d'objet est bloquée.")?;
    let mut cle = DefaultHasher::new();
    image.dimensions().hash(&mut cle);
    image.as_raw().hash(&mut cle);
    let cle = cle.finish();
    let echelle = COTE / image.width().max(image.height()) as f32;
    let mut empreinte = EMPREINTE.lock().map_err(|_| "La sélection d'objet est bloquée.".to_string())?;
    if empreinte.as_ref().map(|(c, _)| *c) != Some(cle) {
        let (pixels, l, h, _) = preparer(image);
        let entree = Tensor::from_array(([h as usize, l as usize, 3], pixels)).map_err(|e| e.to_string())?;
        let sorties = encodeur.run(ort::inputs![entree]).map_err(|e| format!("La sélection d'objet a échoué : {e}"))?;
        let (_, valeurs) = sorties[0].try_extract_tensor::<f32>().map_err(|e| e.to_string())?;
        *empreinte = Some((cle, valeurs.to_vec()));
    }
    let valeurs = empreinte.as_ref().map(|(_, v)| v.clone()).ok_or("La sélection d'objet est bloquée.")?;
    let (l, h) = image.dimensions();
    let entrees = ort::inputs![
        Tensor::from_array(([1usize, 256, 64, 64], valeurs)).map_err(|e| e.to_string())?,
        Tensor::from_array(([1usize, 2, 2], vec![x * echelle, y * echelle, 0.0, 0.0])).map_err(|e| e.to_string())?,
        Tensor::from_array(([1usize, 2], vec![1.0f32, -1.0])).map_err(|e| e.to_string())?,
        Tensor::from_array(([1usize, 1, 256, 256], vec![0.0f32; 256 * 256])).map_err(|e| e.to_string())?,
        Tensor::from_array(([1usize], vec![0.0f32])).map_err(|e| e.to_string())?,
        Tensor::from_array(([2usize], vec![h as f32, l as f32])).map_err(|e| e.to_string())?
    ];
    let sorties = decodeur.run(entrees).map_err(|e| format!("La sélection d'objet a échoué : {e}"))?;
    let (_, logits) = sorties[0].try_extract_tensor::<f32>().map_err(|e| e.to_string())?;
    if logits.len() != (l * h) as usize {
        return Err(format!("Sortie du modèle inattendue : {} valeurs.", logits.len()));
    }
    Ok(logits.iter().map(|&v| if v > 0.0 { 255 } else { 0 }).collect())
}

#[cfg(test)]
mod tests {
    use super::*;
    use image::Rgba;

    #[test]
    fn l_image_se_ramene_a_1024() {
        let mut image = RgbaImage::from_pixel(2048, 512, Rgba([255, 0, 128, 255]));
        image.put_pixel(2047, 511, Rgba([255, 255, 255, 0]));
        let (pixels, l, h, echelle) = preparer(&image);
        assert_eq!((l, h), (1024, 256));
        assert!((echelle - 0.5).abs() < 1e-6);
        assert_eq!(pixels.len(), 3 * 1024 * 256);
        assert_eq!(&pixels[..3], &[255.0, 0.0, 128.0]);
        let image = RgbaImage::from_pixel(4, 2, Rgba([255, 255, 255, 0]));
        let (pixels, l, h, echelle) = preparer(&image);
        assert_eq!((l, h), (1024, 512));
        assert!((echelle - 256.0).abs() < 1e-3);
        assert_eq!(&pixels[..3], &[128.0, 128.0, 128.0], "le transparent passe sur le gris");
    }

    /// Les vrais modeles, poses par scripts/modele-detourage.ps1 : `cargo test -- --ignored objet_reel`.
    #[test]
    #[ignore]
    fn objet_reel() {
        let image = RgbaImage::from_fn(400, 300, |x, y| {
            if (120..280).contains(&x) && (80..220).contains(&y) { Rgba([30, 60, 200, 255]) } else { Rgba([255, 255, 255, 255]) }
        });
        let dossier = Path::new(".");
        let t = std::time::Instant::now();
        let m = masque(dossier, &image, 200.0, 150.0).unwrap();
        eprintln!("premier clic : {} ms", t.elapsed().as_millis());
        assert_eq!(m.len(), 400 * 300);
        let dedans = (80..220).flat_map(|y| (120..280).map(move |x| (x, y))).filter(|&(x, y)| m[y * 400 + x] == 255).count();
        assert!(dedans as f64 > 0.9 * 160.0 * 140.0, "{dedans} pixels du carré");
        assert_eq!(m[5 * 400 + 5], 0, "le coin n'en est pas");
        let t = std::time::Instant::now();
        masque(dossier, &image, 150.0, 100.0).unwrap();
        let second = t.elapsed().as_millis();
        eprintln!("second clic : {second} ms");
        assert!(second < 200, "l'empreinte se garde");
    }
}
