/**
 * Les retouches (0.30, ADR-030) : leurs PNG décodés une fois, gardés, puis posés sur la
 * capture avant les annotations. Le dessin reste synchrone : on décode avant de dessiner.
 */
import { estRetouche, matriceOrientation, type Forme } from "./formes.ts";

/** ponytail: au-delà de 64 images décodées, les plus anciennes qui ne servent plus partent. */
const MAX = 64;
const images = new Map<string, ImageBitmap>();
/** Les PNG illisibles : ils ne se redemandent pas en boucle, et ne se dessinent pas. */
const rates = new Set<string>();
/** Les PNG du dernier dessin : jamais jetés, quel que soit l'appelant de `preparerRetouches`. */
let dessinees = new Set<string>();

/** Toutes les retouches de la liste sont-elles décodées (ou illisibles) ? */
export const retouchesPretes = (formes: readonly Forme[]) => formes.every((f) => !estRetouche(f) || images.has(f.png) || rates.has(f.png));

/** Les décodages en cours : un second appel attend le premier au lieu de décoder encore. */
const enCours = new Map<string, Promise<void>>();

async function decoder(png: string): Promise<void> {
  try {
    const octets = Uint8Array.from(atob(png), (c) => c.charCodeAt(0));
    images.set(png, await createImageBitmap(new Blob([octets], { type: "image/png" })));
  } catch {
    rates.add(png);
  } finally {
    enCours.delete(png);
  }
}

/** Décode les PNG des retouches pas encore vus. */
export async function preparerRetouches(formes: readonly Forme[]): Promise<void> {
  const voulues = new Set(formes.filter(estRetouche).map((f) => f.png));
  for (const png of voulues) {
    if (images.has(png) || rates.has(png)) continue;
    let decodage = enCours.get(png);
    if (!decodage) {
      // Différé d'un tour : le `finally` de `decoder` passe toujours après cette inscription.
      decodage = Promise.resolve().then(() => decoder(png));
      enCours.set(png, decodage);
    }
    await decodage;
  }
  for (const [png, image] of images) {
    if (images.size <= MAX) break;
    if (voulues.has(png) || dessinees.has(png)) continue;
    image.close();
    images.delete(png);
  }
}

/** Pose les retouches décodées dans leur boîte, chacune orientée comme l'image depuis son calcul. */
export function dessinerRetouches(ctx: CanvasRenderingContext2D, formes: readonly Forme[]) {
  dessinees = new Set(formes.filter(estRetouche).map((f) => f.png));
  for (const f of formes) {
    if (!estRetouche(f)) continue;
    const image = images.get(f.png);
    if (!image) continue;
    ctx.save();
    ctx.translate(f.x, f.y);
    ctx.transform(...matriceOrientation(f.orientation ?? 0, image.width, image.height));
    ctx.drawImage(image, 0, 0);
    ctx.restore();
  }
}
