//! « Supprimer » et « Remplir d'après le contenu » (0.30, ADR-030) : le trou se comble par
//! ses bords quand ils s'accordent (une interface : aplats et filets), sinon par MI-GAN
//! (une photo, un degrade). Rien ici ne touche au reseau.
//!
//! Planche d'essai du 2026-12-06 (plans/equishot-0-30-plan_2026-12-06.md) : MI-GAN invente de
//! faux caracteres sur le texte d'une interface, les bords le comblent net ; sur une photo, 53 %
//! des pixels du trou ont des bords en desaccord, et MI-GAN y est bon.

use std::io::Cursor;
use std::path::Path;
use std::sync::Mutex;

use base64::Engine;
use image::{Rgba, RgbaImage};
use ort::{session::Session, value::Tensor};
use serde::Serialize;

use super::stockage::RETOUCHE_MAX;

/// Le modele, dans le dossier des ressources de l'application (installeur, ou `target\<profil>` par le script).
pub const MODELE: &str = "modeles/migan_pipeline_v2.onnx";
/// Deux bords s'accordent quand aucun canal ne s'ecarte de plus que ceci.
const ECART_ACCORD: u16 = 24;
/// Au-dela de cette part du trou en desaccord, les bords ne suffisent pas : MI-GAN.
const PART_DESACCORD_MAX: f64 = 0.10;
/// Le trou s'elargit d'autant de pixels : l'anticrenelage de son bord part avec lui.
const ELARGISSEMENT: u32 = 2;
/// Le gris sous les pixels transparents, avant tout comblement.
const GRIS: u8 = 128;

/// La session de MI-GAN, chargee une fois. ponytail: un seul calcul a la fois, un second geste attend le premier.
static SESSION: Mutex<Option<Session>> = Mutex::new(None);

/// Le morceau comble : sa boite dans l'image, et son PNG en base64 (transparent hors du trou).
#[derive(Debug, Serialize)]
pub struct Retouche {
    pub x: u32,
    pub y: u32,
    pub largeur: u32,
    pub hauteur: u32,
    pub png: String,
}

/// Le trou elargi de `rayon` pixels (un carre), une passe par ligne puis une par colonne.
pub fn elargir(trou: &[u8], l: u32, h: u32, rayon: u32) -> Vec<u8> {
    let (l, h, r) = (l as usize, h as usize, rayon as usize);
    let mut lignes = vec![0u8; trou.len()];
    for y in 0..h {
        for x in 0..l {
            if trou[y * l + x] > 0 {
                lignes[y * l + x.saturating_sub(r)..=y * l + (x + r).min(l - 1)].fill(1);
            }
        }
    }
    let mut sortie = vec![0u8; trou.len()];
    for x in 0..l {
        for y in 0..h {
            if lignes[y * l + x] > 0 {
                for k in y.saturating_sub(r)..=(y + r).min(h - 1) {
                    sortie[k * l + x] = 1;
                }
            }
        }
    }
    sortie
}

/// L'image posee sur le gris : un pixel transparent ne donne pas sa couleur cachee aux bords ni au modele.
fn sur_gris(image: &RgbaImage) -> RgbaImage {
    RgbaImage::from_fn(image.width(), image.height(), |x, y| {
        let p = image.get_pixel(x, y).0;
        let a = p[3] as u16;
        let c = |v: u8| ((v as u16 * a + GRIS as u16 * (255 - a)) / 255) as u8;
        Rgba([c(p[0]), c(p[1]), c(p[2]), 255])
    })
}

/// Le trou comble par ses bords : chaque pixel prend l'interpolation entre ses deux bords de
/// ligne ou de colonne, la paire qui s'accorde le mieux. `None` quand plus de 10 % du trou n'a
/// aucune paire d'accord : ce n'est pas une interface, c'est au modele.
pub fn par_les_bords(image: &RgbaImage, trou: &[u8]) -> Option<RgbaImage> {
    let (l, h) = (image.width() as usize, image.height() as usize);
    let mut sortie = image.clone();
    let px = |i: usize| -> [u8; 3] { [image.as_raw()[i * 4], image.as_raw()[i * 4 + 1], image.as_raw()[i * 4 + 2]] };
    let ecart = |a: [u8; 3], b: [u8; 3]| (0..3).map(|c| a[c].abs_diff(b[c]) as u16).max().unwrap_or(0);
    // La couleur dominante du bord du trou (mediane par canal) : le fond qu'on retrouve.
    let mut bord: [Vec<u8>; 3] = Default::default();
    for (i, _) in trou.iter().enumerate().filter(|(_, &v)| v > 0) {
        let (x, y) = (i % l, i / l);
        let voisins = [(x > 0).then(|| i - 1), (x + 1 < l).then(|| i + 1), (y > 0).then(|| i - l), (y + 1 < h).then(|| i + l)];
        for j in voisins.into_iter().flatten().filter(|&j| trou[j] == 0) {
            for c in 0..3 {
                bord[c].push(px(j)[c]);
            }
        }
    }
    let dominante: [u8; 3] = std::array::from_fn(|c| {
        bord[c].sort_unstable();
        bord[c].get(bord[c].len() / 2).copied().unwrap_or(GRIS)
    });
    // Pour chaque pixel : l'ecart de la paire retenue (`u16::MAX` : aucune) et l'ecart de sa couleur a la dominante.
    let mut ecarts = vec![u16::MAX; trou.len()];
    let mut saillies = vec![0u16; trou.len()];
    // Une suite de pixels du trou entre deux bords `a` et `b` (indices de pixels), de pas `pas`.
    // Deux paires d'accord : celle qui s'ecarte du fond gagne, un filet fin se prolonge dans les deux sens.
    let mut poser = |sortie: &mut RgbaImage, a: usize, b: usize, pas: usize| {
        let (pa, pb) = (px(a), px(b));
        let e = ecart(pa, pb);
        let saillie = ecart(pa, dominante).max(ecart(pb, dominante));
        let n = (b - a) / pas;
        for k in 1..n {
            let i = a + k * pas;
            let mieux = if e <= ECART_ACCORD && ecarts[i] <= ECART_ACCORD { saillie > saillies[i] } else { e < ecarts[i] };
            if mieux {
                ecarts[i] = e;
                saillies[i] = saillie;
                let t = k as f32 / n as f32;
                let v = |c: usize| (pa[c] as f32 + (pb[c] as f32 - pa[c] as f32) * t).round() as u8;
                let alpha = image.as_raw()[i * 4 + 3];
                sortie.put_pixel((i % l) as u32, (i / l) as u32, Rgba([v(0), v(1), v(2), alpha]));
            }
        }
    };
    for y in 0..h {
        let mut x = 0;
        while x < l {
            if trou[y * l + x] == 0 {
                x += 1;
                continue;
            }
            let debut = x;
            while x < l && trou[y * l + x] > 0 {
                x += 1;
            }
            if debut > 0 && x < l {
                poser(&mut sortie, y * l + debut - 1, y * l + x, 1);
            }
        }
    }
    for x in 0..l {
        let mut y = 0;
        while y < h {
            if trou[y * l + x] == 0 {
                y += 1;
                continue;
            }
            let debut = y;
            while y < h && trou[y * l + x] > 0 {
                y += 1;
            }
            if debut > 0 && y < h {
                poser(&mut sortie, (debut - 1) * l + x, y * l + x, l);
            }
        }
    }
    let total = trou.iter().filter(|&&v| v > 0).count();
    let desaccord = trou.iter().zip(&ecarts).filter(|(&t, &e)| t > 0 && e > ECART_ACCORD).count();
    (desaccord as f64 <= PART_DESACCORD_MAX * total as f64).then_some(sortie)
}

/// Le trou comble par MI-GAN (masque : 0 au trou, 255 ailleurs, mesure), l'image entiere.
fn par_le_modele(modele: &Path, image: &RgbaImage, trou: &[u8]) -> Result<RgbaImage, String> {
    let mut garde = SESSION.lock().map_err(|_| "La suppression est bloquée.".to_string())?;
    if garde.is_none() {
        *garde = Some(super::modeles::session(modele, "de suppression")?);
    }
    let session = garde.as_mut().ok_or("La suppression est bloquée.")?;
    let (l, h) = (image.width() as usize, image.height() as usize);
    let plan = l * h;
    let mut plans = vec![0u8; 3 * plan];
    for (k, p) in image.pixels().enumerate() {
        for c in 0..3 {
            plans[c * plan + k] = p[c];
        }
    }
    let masque: Vec<u8> = trou.iter().map(|&v| if v > 0 { 0 } else { 255 }).collect();
    let image_t = Tensor::from_array(([1usize, 3, h, l], plans)).map_err(|e| e.to_string())?;
    let masque_t = Tensor::from_array(([1usize, 1, h, l], masque)).map_err(|e| e.to_string())?;
    let sorties = session.run(ort::inputs![image_t, masque_t]).map_err(|e| format!("La suppression a échoué : {e}"))?;
    let (_, sortie) = sorties[0].try_extract_tensor::<u8>().map_err(|e| e.to_string())?;
    if sortie.len() != 3 * plan {
        return Err(format!("Sortie du modèle inattendue : {} valeurs.", sortie.len()));
    }
    Ok(RgbaImage::from_fn(l as u32, h as u32, |x, y| {
        let k = y as usize * l + x as usize;
        Rgba([sortie[k], sortie[plan + k], sortie[2 * plan + k], 255])
    }))
}

/// Le morceau a poser : la boite du trou, la couleur comblee dans le trou avec l'alpha
/// d'origine (le transparent reste transparent), transparent ailleurs.
pub fn assembler(origine: &RgbaImage, comblee: &RgbaImage, trou: &[u8]) -> Result<Retouche, String> {
    let l = origine.width() as usize;
    let (mut x0, mut y0, mut x1, mut y1) = (usize::MAX, usize::MAX, 0, 0);
    for (i, _) in trou.iter().enumerate().filter(|(_, &v)| v > 0) {
        let (x, y) = (i % l, i / l);
        (x0, y0, x1, y1) = (x0.min(x), y0.min(y), x1.max(x), y1.max(y));
    }
    if x0 == usize::MAX {
        return Err("Rien à supprimer : peignez sur ce qu'il faut enlever.".to_string());
    }
    let morceau = RgbaImage::from_fn((x1 - x0 + 1) as u32, (y1 - y0 + 1) as u32, |x, y| {
        let (gx, gy) = (x0 as u32 + x, y0 as u32 + y);
        if trou[gy as usize * l + gx as usize] == 0 {
            return Rgba([0, 0, 0, 0]);
        }
        let c = comblee.get_pixel(gx, gy).0;
        Rgba([c[0], c[1], c[2], origine.get_pixel(gx, gy).0[3]])
    });
    let mut octets = Vec::new();
    morceau.write_to(&mut Cursor::new(&mut octets), image::ImageFormat::Png).map_err(|e| e.to_string())?;
    let png = base64::engine::general_purpose::STANDARD.encode(&octets);
    if png.len() > RETOUCHE_MAX {
        return Err("Zone trop grande : faites-la en plusieurs fois.".to_string());
    }
    Ok(Retouche { x: x0 as u32, y: y0 as u32, largeur: morceau.width(), hauteur: morceau.height(), png })
}

/// Le trou (non nul = a combler) comble dans l'image, par les bords ou par le modele.
pub fn retouche(modele: &Path, image: &RgbaImage, trou: &[u8]) -> Result<Retouche, String> {
    let grise = sur_gris(image);
    let trou = elargir(trou, image.width(), image.height(), ELARGISSEMENT);
    let comblee = match par_les_bords(&grise, &trou) {
        Some(c) => c,
        None => par_le_modele(modele, &grise, &trou)?,
    };
    assembler(image, &comblee, &trou)
}

#[cfg(test)]
mod tests {
    use super::*;
    use image::Rgba;

    /// Un trou rectangulaire, un octet par pixel.
    fn trou(l: u32, h: u32, x0: u32, y0: u32, x1: u32, y1: u32) -> Vec<u8> {
        (0..l * h).map(|i| u8::from((x0..x1).contains(&(i % l)) && (y0..y1).contains(&(i / l)))).collect()
    }

    #[test]
    fn un_fond_uni_se_comble_a_l_identique() {
        let mut image = RgbaImage::from_pixel(20, 10, Rgba([40, 40, 40, 255]));
        let t = trou(20, 10, 7, 3, 13, 7);
        for (i, &v) in t.iter().enumerate() {
            if v > 0 {
                image.put_pixel(i as u32 % 20, i as u32 / 20, Rgba([255, 255, 255, 255]));
            }
        }
        let r = par_les_bords(&image, &t).expect("des bords d'accord");
        assert!(r.pixels().all(|p| *p == Rgba([40, 40, 40, 255])));
    }

    #[test]
    fn un_filet_vertical_se_prolonge() {
        let image = RgbaImage::from_fn(20, 10, |x, _| if x == 10 { Rgba([250, 120, 20, 255]) } else { Rgba([30, 30, 30, 255]) });
        let r = par_les_bords(&image, &trou(20, 10, 6, 3, 15, 7)).expect("des bords d'accord");
        for y in 3..7 {
            assert_eq!(*r.get_pixel(10, y), Rgba([250, 120, 20, 255]), "filet en y {y}");
            let p = r.get_pixel(7, y);
            assert!(p.0[..3].iter().all(|&c| c.abs_diff(30) <= 2), "fond en y {y} : {p:?}");
        }
    }

    #[test]
    fn un_filet_horizontal_se_prolonge() {
        let image = RgbaImage::from_fn(20, 10, |_, y| if y == 5 { Rgba([250, 120, 20, 255]) } else { Rgba([30, 30, 30, 255]) });
        let r = par_les_bords(&image, &trou(20, 10, 6, 3, 15, 8)).expect("des bords d'accord");
        for x in 6..15 {
            assert_eq!(*r.get_pixel(x, 5), Rgba([250, 120, 20, 255]), "filet en x {x}");
            assert!(r.get_pixel(x, 4).0[..3].iter().all(|&c| c.abs_diff(30) <= 2), "fond en x {x}");
        }
    }

    #[test]
    fn le_bruit_passe_au_modele() {
        let mut graine = 12345u32;
        let image = RgbaImage::from_fn(30, 30, |_, _| {
            graine = graine.wrapping_mul(1_103_515_245).wrapping_add(12345);
            let v = (graine >> 16) as u8;
            Rgba([v, v.wrapping_mul(7), v.wrapping_mul(13), 255])
        });
        assert!(par_les_bords(&image, &trou(30, 30, 10, 10, 18, 18)).is_none());
    }

    #[test]
    fn trou_au_bord_de_l_image() {
        let image = RgbaImage::from_pixel(20, 10, Rgba([200, 210, 220, 255]));
        let r = par_les_bords(&image, &trou(20, 10, 5, 0, 12, 3)).expect("une paire de bords suffit");
        assert!(r.pixels().all(|p| *p == Rgba([200, 210, 220, 255])));
    }

    #[test]
    fn elargir_de_deux() {
        let mut t = vec![0u8; 81];
        t[4 * 9 + 4] = 1;
        let e = elargir(&t, 9, 9, 2);
        for y in 0..9 {
            for x in 0..9 {
                assert_eq!(e[y * 9 + x] > 0, (2..=6).contains(&x) && (2..=6).contains(&y), "({x}, {y})");
            }
        }
    }

    #[test]
    fn le_transparent_reste_transparent() {
        let mut origine = RgbaImage::from_pixel(10, 8, Rgba([10, 20, 30, 255]));
        origine.put_pixel(4, 4, Rgba([10, 20, 30, 0]));
        let comblee = RgbaImage::from_pixel(10, 8, Rgba([99, 99, 99, 255]));
        let r = assembler(&origine, &comblee, &trou(10, 8, 3, 3, 6, 6)).unwrap();
        assert_eq!((r.x, r.y, r.largeur, r.hauteur), (3, 3, 3, 3));
        let octets = base64::engine::general_purpose::STANDARD.decode(&r.png).unwrap();
        let png = image::load_from_memory(&octets).unwrap().to_rgba8();
        assert_eq!(png.dimensions(), (3, 3));
        assert_eq!(*png.get_pixel(0, 0), Rgba([99, 99, 99, 255]));
        assert_eq!(png.get_pixel(1, 1).0[3], 0, "transparent avant, transparent après");
    }

    #[test]
    fn hors_du_trou_rien_ne_change() {
        let origine = RgbaImage::from_pixel(10, 8, Rgba([10, 20, 30, 255]));
        let comblee = RgbaImage::from_pixel(10, 8, Rgba([99, 99, 99, 255]));
        // Un trou en L : le coin de sa boîte qui n'en est pas reste transparent.
        let mut t = trou(10, 8, 2, 2, 5, 3);
        t[3 * 10 + 2] = 1;
        let r = assembler(&origine, &comblee, &t).unwrap();
        let png = image::load_from_memory(&base64::engine::general_purpose::STANDARD.decode(&r.png).unwrap()).unwrap().to_rgba8();
        assert_eq!(png.dimensions(), (3, 2));
        assert_eq!(png.get_pixel(2, 1).0[3], 0);
        assert!(assembler(&origine, &comblee, &[0; 80]).unwrap_err().contains("Rien à supprimer"));
    }

    #[test]
    fn une_zone_trop_lourde_est_refusee() {
        let mut graine = 7u32;
        let mut bruit = || {
            graine = graine.wrapping_mul(1_103_515_245).wrapping_add(12345);
            (graine >> 16) as u8
        };
        let comblee = RgbaImage::from_fn(1400, 1000, |_, _| Rgba([bruit(), bruit(), bruit(), 255]));
        let origine = RgbaImage::from_pixel(1400, 1000, Rgba([0, 0, 0, 255]));
        let e = assembler(&origine, &comblee, &vec![1; 1400 * 1000]).unwrap_err();
        assert!(e.contains("Zone trop grande"), "{e}");
    }

    /// Le vrai MI-GAN, pose par scripts/modele-detourage.ps1 : `cargo test -- --ignored combler_reel`.
    #[test]
    #[ignore]
    fn combler_reel() {
        let mut graine = 3u32;
        let image = RgbaImage::from_fn(300, 200, |_, _| {
            graine = graine.wrapping_mul(1_103_515_245).wrapping_add(12345);
            let v = (graine >> 16) as u8;
            Rgba([v, v / 2, 255 - v, 255])
        });
        let t = trou(300, 200, 100, 60, 180, 120);
        let debut = std::time::Instant::now();
        let r = retouche(Path::new(MODELE), &image, &t).unwrap();
        eprintln!("MI-GAN : {} ms", debut.elapsed().as_millis());
        assert_eq!((r.x, r.y, r.largeur, r.hauteur), (98, 58, 84, 64));
    }
}
