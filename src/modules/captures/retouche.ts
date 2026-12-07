/**
 * Ce qui change la capture elle-même, dessiné sur elle avant les annotations : les retouches
 * (0.30, ADR-030), leurs PNG décodés une fois et gardés, et les gommes (0.31, ADR-031). Le
 * dessin reste synchrone : on décode avant de dessiner.
 */
import { decoderMasque, estRetouche, matriceOrientation, type Forme, type Reglage, type ZoneMasquee } from "./formes.ts";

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

/** Le masque d'une boîte en canevas noir, son opacité pour valeur ; `null` s'il est illisible. */
function pochoir(z: ZoneMasquee): HTMLCanvasElement | null {
  const m = decoderMasque(z.masque, z.largeur * z.hauteur);
  if (!m) return null;
  const c = document.createElement("canvas");
  c.width = z.largeur;
  c.height = z.hauteur;
  const ctx = c.getContext("2d");
  if (!ctx) return null;
  const image = ctx.createImageData(z.largeur, z.hauteur);
  for (let i = 0; i < m.length; i++) image.data[i * 4 + 3] = m[i];
  ctx.putImageData(image, 0, 0);
  return c;
}

/** Le filtre d'un réglage des tons (0.33). */
const filtre = (f: Reglage) =>
  f.sorte === "negatif" ? "invert(1)" : f.sorte === "gris" ? "grayscale(1)" : `brightness(${1 + (f.luminosite ?? 0) / 100}) contrast(${1 + (f.contraste ?? 0) / 100})`;

/** Les pixels de la boîte repassent par le filtre ; avec un masque, les siens seulement. */
function regler(ctx: CanvasRenderingContext2D, f: Reglage) {
  const p = f.masque ? pochoir({ ...f, masque: f.masque }) : null;
  if (f.masque && !p) return;
  const c = document.createElement("canvas");
  c.width = f.largeur;
  c.height = f.hauteur;
  const t = c.getContext("2d");
  if (!t) return;
  t.filter = filtre(f);
  t.drawImage(ctx.canvas, f.x, f.y, f.largeur, f.hauteur, 0, 0, f.largeur, f.hauteur);
  t.filter = "none";
  t.globalCompositeOperation = "destination-in";
  if (p) t.drawImage(p, 0, 0);
  ctx.save();
  // L'ancien contenu sort d'abord : un pixel à demi transparent ne se pose pas sur lui-même.
  ctx.globalCompositeOperation = "destination-out";
  if (p) ctx.drawImage(p, f.x, f.y);
  else ctx.fillRect(f.x, f.y, f.largeur, f.hauteur);
  ctx.globalCompositeOperation = "source-over";
  ctx.drawImage(c, f.x, f.y);
  ctx.restore();
}

/**
 * Pose dans l'ordre ce qui change la capture. `toutes` : la liste entière, dont `formes` peut
 * n'être que la fin (le fond déjà dessiné garde le début).
 */
export function dessinerFond(ctx: CanvasRenderingContext2D, formes: readonly Forme[], toutes: readonly Forme[] = formes) {
  dessinees = new Set(toutes.filter(estRetouche).map((f) => f.png));
  for (const f of formes) {
    if (f.type === "reglage") {
      regler(ctx, f);
      continue;
    }
    if (f.type === "gomme") {
      const p = pochoir(f);
      if (!p) continue;
      ctx.save();
      ctx.globalCompositeOperation = "destination-out";
      ctx.drawImage(p, f.x, f.y);
      ctx.restore();
      continue;
    }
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
