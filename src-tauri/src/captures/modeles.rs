//! Le chargement d'un modele ONNX local (0.29, 0.30) : DirectML sur la carte graphique, le
//! processeur en repli. Chaque modele garde sa session dans son propre module.

use std::path::Path;
use std::sync::Mutex;

use ort::{environment::Environment, ep, session::Session};

/// L'environnement d'ONNX Runtime : un seul par processus (mesure : un second `build` echoue),
/// partage par tous les modeles.
static ENV: Mutex<Option<Environment>> = Mutex::new(None);

fn environnement() -> Result<Environment, String> {
    let mut garde = ENV.lock().map_err(|_| "Les modèles sont bloqués.".to_string())?;
    if garde.is_none() {
        *garde = Some(ort::init().build().map_err(|e| e.to_string())?);
    }
    garde.clone().ok_or_else(|| "Les modèles sont bloqués.".to_string())
}

/// La session du modele `modele`, nomme `quoi` dans les messages (« de détourage »…).
pub fn session(modele: &Path, quoi: &str) -> Result<Session, String> {
    if !modele.is_file() {
        return Err(format!("Le modèle {quoi} n'est pas installé. Réinstallez EquiShot pour le retrouver."));
    }
    // Le detail technique va au journal, l'interface montre une phrase qu'on peut suivre.
    let echec = |e: &dyn std::fmt::Display| {
        eprintln!("[modeles] chargement de {} : {e}", modele.display());
        format!("Le modèle {quoi} ne se charge pas. Réinstallez EquiShot pour le réparer.")
    };
    let env = environnement().map_err(|e| echec(&e))?;
    // DirectML d'abord ; s'il manque ou refuse le modele, le processeur.
    let directml = Session::builder(&env)
        .map_err(|e| e.to_string())
        .and_then(|b| b.with_execution_providers([ep::DirectML::default().build().error_on_failure()]).map_err(|e| e.to_string()))
        .and_then(|mut b| b.commit_from_file(modele).map_err(|e| e.to_string()));
    match directml {
        Ok(s) => Ok(s),
        Err(e) => {
            eprintln!("[modeles] DirectML indisponible pour {}, processeur : {e}", modele.display());
            Session::builder(&env).map_err(|e| echec(&e))?.commit_from_file(modele).map_err(|e| echec(&e))
        }
    }
}
