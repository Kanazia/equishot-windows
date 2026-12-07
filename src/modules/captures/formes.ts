/**
 * Formes d'annotation d'une capture (ADR-075) : des données, en pixels
 * physiques relatifs à la zone capturée. Un seul moteur de dessin, le canevas
 * 2D, sert à l'édition et à l'aplatissement : ce qu'on voit est ce qui est
 * enregistré. Chaque forme porte sa couleur et sa taille (ADR-005) ; sans
 * elles, le rouge et la taille moyenne d'avant.
 */

/** Rouge d'annotation d'origine : la couleur d'une forme qui n'en dit pas. */
export const COULEUR_ANNOTATION = "#ff3b30";

/** Huit couleurs d'un clic ; le carré de couleurs de la palette donne toutes les autres (0.26). */
export const PALETTE = [
  { couleur: "#ff3b30", nom: "Rouge" },
  { couleur: "#ff9500", nom: "Orange" },
  { couleur: "#ffcc00", nom: "Jaune" },
  { couleur: "#34c759", nom: "Vert" },
  { couleur: "#007aff", nom: "Bleu" },
  { couleur: "#af52de", nom: "Violet" },
  { couleur: "#1c1c1e", nom: "Noir" },
  { couleur: "#ffffff", nom: "Blanc" },
] as const;

/**
 * La taille d'une forme, de 0,5 à 10 sur la jauge (0.26). Les tailles d'avant,
 * 1, 2 et 3 (fine, moyenne, grande), gardent leur rendu : `facteurTaille` passe
 * par leurs facteurs, 0,6, 1 et 1,6. Miroir de `stockage::valider_forme`.
 */
export type Taille = number;
export const TAILLE_MIN = 0.5;
export const TAILLE_MAX = 10;

/** Les trois tailles d'un clic, à côté de la jauge. */
export const TAILLES_RAPIDES = [
  { taille: 1, nom: "Fine" },
  { taille: 2, nom: "Moyenne" },
  { taille: 3, nom: "Grande" },
] as const;

/** Multiplicateur des traits, du texte et des blocs : continu, 0,4 à 0,5, 1 à 2, 5,8 à 10. */
export function facteurTaille(taille: number): number {
  return taille <= 2 ? 0.6 + (taille - 1) * 0.4 : 1 + (taille - 2) * 0.6;
}

export type Outil =
  | "fleche"
  | "rectangle"
  | "ellipse"
  | "triangle"
  | "libre"
  | "ligne"
  | "crayon"
  | "surligneur"
  | "texte"
  | "etape"
  | "pixellisation"
  | "projecteur"
  | "loupe"
  | "tampon"
  | "remplissage"
  /** La sélection de zone (rectangle, ellipse, lasso) et la baguette magique (0.28). */
  | "selection"
  | "baguette"
  /** Le pinceau qui efface et comble ce qu'il couvre (0.30, ADR-030). */
  | "supprimer"
  /** Le pinceau qui rend transparent, sa baguette et sa variante d'arrière-plan (0.31, ADR-031). */
  | "gomme"
  /** Recopier une zone propre sur une autre : tampon, correcteur, pièce (0.32, ADR-032). */
  | "duplication"
  /** La mesure en pixels, jamais enregistrée (0.33, ADR-033). */
  | "regle";

/** Les formes qui se tracent en cadre ou en aplat (`plein`, 0.26). */
export const REMPLISSABLES: readonly string[] = ["rectangle", "ellipse", "triangle", "libre"];

// ponytail: une grille choisie, et un champ où le panneau d'émojis de Windows (Win + .) donne tous les autres.
export const SYMBOLES = [
  { symbole: "✅", nom: "Validé" },
  { symbole: "❌", nom: "Refusé" },
  { symbole: "⚠️", nom: "Attention" },
  { symbole: "❓", nom: "Question" },
  { symbole: "❗", nom: "Important" },
  { symbole: "👍", nom: "D'accord" },
  { symbole: "👎", nom: "Pas d'accord" },
  { symbole: "⭐", nom: "Étoile" },
  { symbole: "❤️", nom: "Cœur" },
  { symbole: "🔥", nom: "Urgent" },
  { symbole: "👀", nom: "À regarder" },
  { symbole: "💡", nom: "Idée" },
  { symbole: "😀", nom: "Sourire" },
  { symbole: "😂", nom: "Rire" },
  { symbole: "😉", nom: "Clin d'œil" },
  { symbole: "😍", nom: "Adoré" },
  { symbole: "😎", nom: "Cool" },
  { symbole: "🤔", nom: "Hésitation" },
  { symbole: "😮", nom: "Surprise" },
  { symbole: "😢", nom: "Triste" },
  { symbole: "😡", nom: "Colère" },
  { symbole: "🙏", nom: "Merci" },
  { symbole: "👏", nom: "Bravo" },
  { symbole: "👉", nom: "Par ici" },
  { symbole: "👆", nom: "Là-haut" },
  { symbole: "👇", nom: "Là-dessous" },
  { symbole: "✋", nom: "Stop" },
  { symbole: "💪", nom: "Courage" },
  { symbole: "🎉", nom: "Fête" },
  { symbole: "🚀", nom: "Lancement" },
  { symbole: "🐛", nom: "Bogue" },
  { symbole: "🔒", nom: "Verrouillé" },
  { symbole: "📌", nom: "Épinglé" },
  { symbole: "📎", nom: "Pièce jointe" },
  { symbole: "✏️", nom: "À modifier" },
  { symbole: "🗑️", nom: "À supprimer" },
  { symbole: "⏳", nom: "En attente" },
  { symbole: "✔️", nom: "Coché" },
  { symbole: "➡️", nom: "Flèche" },
  { symbole: "⛔", nom: "Interdit" },
  { symbole: "💯", nom: "Parfait" },
  { symbole: "🎯", nom: "Cible" },
] as const;

/** Un symbole de tampon acceptable : de 1 à 16 caractères, sans caractère de contrôle. Miroir de `valider_forme`. */
export function symboleValide(s: unknown): s is string {
  // eslint-disable-next-line no-control-regex
  return typeof s === "string" && [...s].length >= 1 && [...s].length <= 16 && !/[\u0000-\u001f\u007f-\u009f]/.test(s);
}

export interface Style {
  couleur?: string;
  taille?: Taille;
}

/** Comment une zone a été sélectionnée (0.28). */
export type ContourSelection = "rectangle" | "ellipse" | "lasso" | "baguette" | "masque";

/**
 * Une zone sélectionnée : sa boîte, plus son tracé pour le lasso, le point
 * cliqué pour la baguette magique (la zone de couleur proche se recalcule au dessin,
 * comme le pot de peinture), ou son masque dans sa boîte (objet, sujet, intervertie : 0.30).
 */
export interface Contour extends Zone {
  contour: ContourSelection;
  points?: number[];
  gx?: number;
  gy?: number;
  /** Le masque de la boîte, par `encoderMasque` ; la boîte est alors en pixels entiers. */
  masque?: string;
}

/** Une boîte en pixels entiers et son masque, par `encoderMasque` : 255 pris, 0 laissé. */
export interface ZoneMasquee extends Zone {
  masque: string;
}

/** Ce qu'un morceau fait de sa zone : la déplacer (la couper), la copier, la rendre transparente, ne garder qu'elle. */
export type ActionMorceau = "deplacer" | "copier" | "effacer" | "garder";

/** Le geste dont une retouche est le résultat (0.32). Miroir de `stockage::GESTES`. */
export type GesteRetouche = "tampon" | "correcteur" | "piece" | "deplacement" | "couleur";

export type Forme = Style &
  (
    | { type: "fleche" | "ligne" | "surligneur"; x1: number; y1: number; x2: number; y2: number }
    /** `plein` : un aplat plutôt qu'un cadre (rectangle, ellipse, triangle). Le triangle pointe vers le haut de sa boîte. */
    | { type: "rectangle" | "ellipse" | "triangle" | "pixellisation" | "projecteur" | "loupe"; x: number; y: number; largeur: number; hauteur: number; plein?: boolean }
    | { type: "texte"; x: number; y: number; texte: string }
    | { type: "etape"; x: number; y: number; numero: number }
    /** Le symbole centré sur x, y (ADR-014). */
    | { type: "tampon"; x: number; y: number; symbole: string }
    /** Le pot de peinture : la couleur répandue depuis x, y sur ce qui est dessiné dessous. */
    | { type: "remplissage"; x: number; y: number }
    /** Points à plat : x0, y0, x1, y1… */
    | { type: "crayon"; points: number[] }
    /** Forme libre : un tracé fermé, en cadre ou en aplat. */
    | { type: "libre"; points: number[]; plein?: boolean }
    /** Une zone de l'image déplacée ou copiée de `dx`, `dy`, rendue transparente, ou seule gardée (0.28). */
    | (Contour & { type: "morceau"; dx: number; dy: number; action: ActionMorceau })
    /** Le fond effacé (0.29) : par la couleur du bord (`uni`), ou par le masque du modèle, à la taille de l'image (`sujet`). */
    | { type: "detourage"; methode: "uni" }
    | { type: "detourage"; methode: "sujet"; largeur: number; hauteur: number; masque: string }
    /**
     * Un morceau d'image comblé (0.30, ADR-030), en PNG base64, posé dans sa boîte sur la
     * capture, sous toutes les annotations. `orientation` : celle de `composer`, appliquée au PNG.
     * `geste` : ce qui l'a faite, pour l'historique ; absent, une suppression.
     */
    | { type: "retouche"; x: number; y: number; largeur: number; hauteur: number; png: string; orientation?: number; geste?: GesteRetouche }
    /** Ce qu'une gomme a rendu transparent (0.31) : son masque dans sa boîte, sous les annotations. */
    | (ZoneMasquee & { type: "gomme" })
    /** Les tons changés (0.33) dans une boîte, ou dans son masque ; luminosité et contraste de -100 à 100. */
    | (Zone & { type: "reglage"; sorte: SorteReglage; luminosite?: number; contraste?: number; masque?: string })
    /** La taille finale de l'image (0.33), en parts de celle du rendu : elle suit un recadrage ou un fond. Une seule par capture. */
    | { type: "taille"; fx: number; fy: number }
  );

export type SorteReglage = "lumiere" | "negatif" | "gris";
export type Reglage = Extract<Forme, { type: "reglage" }>;

/** Bornes de la taille finale, en parts de l'image : miroir de `stockage::FACTEUR_MIN` et `FACTEUR_MAX`. */
export const FACTEUR_MIN = 0.01;
export const FACTEUR_MAX = 2;

export type Retouche = Extract<Forme, { type: "retouche" }>;

/** Une retouche se pose sur la capture, sous les annotations : elle n'est pas dessinée avec elles. */
export const estRetouche = (f: Forme): f is Retouche => f.type === "retouche";

/** Ce qui change la capture elle-même : dessiné avec elle, sous toutes les annotations (0.31). */
export const estFond = (f: Forme) => f.type === "retouche" || f.type === "gomme" || f.type === "reglage";

export type Morceau = Extract<Forme, { type: "morceau" }>;

/** La forme est-elle tracée en aplat ? */
export const estPlein = (forme: Forme) => "plein" in forme && forme.plein === true;

export interface Zone {
  x: number;
  y: number;
  largeur: number;
  hauteur: number;
}

/** Le fond d'une capture (ADR-012), miroir de `stockage::Fond`. */
export interface Fond {
  /** Dégradé en diagonale ; deux fois la même couleur pour un fond uni. */
  couleurs: [string, string];
  /** En pourcents du plus grand côté de l'image montrée, 0 à 25. */
  marge: number;
  /** Rayon des coins en pourcents du plus petit côté, 0 à 10. */
  arrondi: number;
  ombre: boolean;
}

/** La marge en pixels : miroir de `stockage::marge_px`. */
export function margePx(taille: { largeur: number; hauteur: number }, fond: Fond): number {
  return Math.round((Math.max(taille.largeur, taille.hauteur) * fond.marge) / 100);
}

/** La taille du rendu, le cadre plus deux marges, puis la taille choisie : miroir de `Capture::taille_rendu`. */
export function tailleRendu(capture: { largeur: number; hauteur: number; orientation: number; recadrage: Zone | null; fond: Fond | null; formes?: readonly Forme[] }) {
  // Le cadre est dans l'espace orienté (ADR-018) ; sans cadre, l'original orienté.
  const cadre = capture.recadrage ?? tailleOrientee(capture, capture.orientation);
  const m = capture.fond ? margePx(cadre, capture.fond) : 0;
  const { fx, fy } = capture.formes?.find((f) => f.type === "taille") ?? { fx: 1, fy: 1 };
  return { largeur: Math.max(1, Math.round((cadre.largeur + 2 * m) * fx)), hauteur: Math.max(1, Math.round((cadre.hauteur + 2 * m) * fy)) };
}

/** Taille du texte d'annotation moyen, en pixels CSS : multipliée par l'échelle de l'écran. */
export const TAILLE_TEXTE = 20;

/** La police des textes et des chiffres d'annotation, à `px` pixels. */
export const police = (px: number) => `600 ${px}px Inter, "Segoe UI", sans-serif`;

const COULEUR_VALIDE = /^#[0-9a-fA-F]{6}$/;
export const estCouleur = (c: unknown): c is string => typeof c === "string" && COULEUR_VALIDE.test(c);
export const estTaille = (t: unknown): t is number => typeof t === "number" && Number.isFinite(t) && t >= TAILLE_MIN && t <= TAILLE_MAX;

/** Le style d'une forme, ses défauts posés. Un style abîmé retombe sur les défauts. */
export function styleDe(forme: Style): Required<Style> {
  return { couleur: estCouleur(forme.couleur) ? forme.couleur : COULEUR_ANNOTATION, taille: estTaille(forme.taille) ? forme.taille : 2 };
}

// --- Le carré de couleurs (0.26) : teinte, saturation, valeur ----------------------

/** Teinte 0 à 360, saturation et valeur 0 à 1. */
export interface Tsv {
  t: number;
  s: number;
  v: number;
}

export function versTsv(couleur: string): Tsv {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(couleur.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b);
  const d = max - Math.min(r, g, b);
  let t = 0;
  if (d > 0) {
    if (max === r) t = 60 * (((g - b) / d + 6) % 6);
    else if (max === g) t = 60 * ((b - r) / d + 2);
    else t = 60 * ((r - g) / d + 4);
  }
  return { t, s: max === 0 ? 0 : d / max, v: max };
}

export function depuisTsv({ t, s, v }: Tsv): string {
  const f = (n: number) => {
    const k = (n + t / 60) % 6;
    return v - v * s * Math.max(0, Math.min(k, 4 - k, 1));
  };
  return couleurHex([f(5), f(3), f(1)].map((c) => Math.round(c * 255)));
}

/** Le numéro de la prochaine étape : le plus grand posé, plus un. */
export function numeroSuivant(formes: readonly Forme[]): number {
  return formes.reduce((max, f) => (f.type === "etape" ? Math.max(max, f.numero) : max), 0) + 1;
}

/** Retire du tracé les points à moins de `ecart` du dernier gardé ; le dernier point reste. */
export function simplifierTrace(points: readonly number[], ecart: number): number[] {
  const garde: number[] = [];
  for (let i = 0; i + 1 < points.length; i += 2) {
    const n = garde.length;
    const dernier = i + 2 >= points.length;
    if (n === 0 || dernier || Math.hypot(points[i] - garde[n - 2], points[i + 1] - garde[n - 1]) >= ecart) {
      garde.push(points[i], points[i + 1]);
    }
  }
  return garde;
}

/** Luminance relative (WCAG) d'une couleur `#rrggbb`, de 0 (noir) à 1 (blanc). */
export function luminance(couleur: string): number {
  const canal = (i: number) => {
    const c = parseInt(couleur.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * canal(1) + 0.7152 * canal(3) + 0.0722 * canal(5);
}

/** La couleur d'un pixel (rouge, vert, bleu, l'alpha ignoré) en `#rrggbb` : la pipette (ADR-013). */
export function couleurHex(rvb: ArrayLike<number>): string {
  return `#${[rvb[0], rvb[1], rvb[2]].map((c) => c.toString(16).padStart(2, "0")).join("")}`;
}

// --- Reprendre une forme (ADR-006) ----------------------------------------------

/** Largeur d'un texte de `px` pixels : le canevas dans la page, une estimation sans lui. */
export type Mesure = (texte: string, px: number) => number;
const MESURE_ESTIMEE: Mesure = (texte, px) => texte.length * px * 0.6;

/** Épaisseur de base du trait de chaque forme, avant la taille et l'échelle. */
const TRAIT: Record<Forme["type"], number> = {
  fleche: 5,
  ligne: 5,
  surligneur: 18,
  rectangle: 4,
  ellipse: 4,
  triangle: 4,
  crayon: 4,
  libre: 4,
  pixellisation: 0,
  projecteur: 0,
  loupe: 4,
  texte: 0,
  etape: 0,
  tampon: 0,
  remplissage: 0,
  morceau: 0,
  detourage: 0,
  retouche: 0,
  gomme: 0,
  reglage: 0,
  taille: 0,
};

const facteurDe = (forme: Style) => facteurTaille(styleDe(forme).taille);
const rayonEtape = (forme: Style, echelle: number) => 13 * facteurDe(forme) * echelle;
const coteTampon = (forme: Style, echelle: number) => 36 * facteurDe(forme) * echelle;
const pxTexte = (forme: Style, echelle: number) => TAILLE_TEXTE * facteurDe(forme) * echelle;
/** Le repère d'un remplissage : le carré qui le choisit autour de son point. */
const RAYON_REMPLISSAGE = 8;

/** Les trois sommets du triangle de la boîte : la pointe en haut au milieu. */
function sommets(z: Zone): [number, number][] {
  return [
    [z.x + z.largeur / 2, z.y],
    [z.x + z.largeur, z.y + z.hauteur],
    [z.x, z.y + z.hauteur],
  ];
}

/** Le point est-il dans le polygone (points à plat) ? Règle pair-impair. */
export function dansPolygone(p: Point, points: readonly number[]): boolean {
  let dedans = false;
  const n = points.length / 2;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const [xi, yi, xj, yj] = [points[2 * i], points[2 * i + 1], points[2 * j], points[2 * j + 1]];
    if (yi > p.y !== yj > p.y && p.x < ((xj - xi) * (p.y - yi)) / (yj - yi) + xi) dedans = !dedans;
  }
  return dedans;
}

/** Distance du point au tracé (points à plat), fermé ou non. */
function distanceTrace(p: Point, pts: readonly number[], ferme: boolean): number {
  if (pts.length === 2) return Math.hypot(p.x - pts[0], p.y - pts[1]);
  let min = Infinity;
  for (let i = 0; i + 3 < pts.length; i += 2) min = Math.min(min, distanceSegment(p, pts[i], pts[i + 1], pts[i + 2], pts[i + 3]));
  if (ferme) min = Math.min(min, distanceSegment(p, pts[pts.length - 2], pts[pts.length - 1], pts[0], pts[1]));
  return min;
}

function entre(x0: number, y0: number, x1: number, y1: number): Zone {
  return { x: Math.min(x0, x1), y: Math.min(y0, y1), largeur: Math.abs(x1 - x0), hauteur: Math.abs(y1 - y0) };
}

/** Le rectangle qui contient la forme, sans l'épaisseur de son trait. */
export function boite(forme: Forme, echelle: number, mesure: Mesure = MESURE_ESTIMEE): Zone {
  switch (forme.type) {
    case "fleche":
    case "ligne":
    case "surligneur":
      return entre(forme.x1, forme.y1, forme.x2, forme.y2);
    case "crayon":
    case "libre": {
      const xs = forme.points.filter((_, i) => i % 2 === 0);
      const ys = forme.points.filter((_, i) => i % 2 === 1);
      return entre(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys));
    }
    case "remplissage": {
      const r = RAYON_REMPLISSAGE * echelle;
      return { x: forme.x - r, y: forme.y - r, largeur: 2 * r, hauteur: 2 * r };
    }
    case "etape": {
      const r = rayonEtape(forme, echelle);
      return { x: forme.x - r, y: forme.y - r, largeur: 2 * r, hauteur: 2 * r };
    }
    case "tampon": {
      const c = coteTampon(forme, echelle);
      return { x: forme.x - c / 2, y: forme.y - c / 2, largeur: c, hauteur: c };
    }
    case "texte": {
      const px = pxTexte(forme, echelle);
      return { x: forme.x, y: forme.y, largeur: mesure(forme.texte, px), hauteur: px };
    }
    case "morceau": {
      // Un morceau déplacé ou copié se prend là où il est arrivé.
      const pose = forme.action === "deplacer" || forme.action === "copier";
      return { x: forme.x + (pose ? forme.dx : 0), y: forme.y + (pose ? forme.dy : 0), largeur: forme.largeur, hauteur: forme.hauteur };
    }
    case "detourage":
    case "taille":
      return { x: 0, y: 0, largeur: 0, hauteur: 0 };
    default:
      return entre(forme.x, forme.y, forme.x + forme.largeur, forme.y + forme.hauteur);
  }
}

function distanceSegment(p: Point, x1: number, y1: number, x2: number, y2: number): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const l2 = dx * dx + dy * dy;
  const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - x1) * dx + (p.y - y1) * dy) / l2));
  return Math.hypot(p.x - (x1 + t * dx), p.y - (y1 + t * dy));
}

function dedans(p: Point, z: Zone, marge: number): boolean {
  return p.x >= z.x - marge && p.x <= z.x + z.largeur + marge && p.y >= z.y - marge && p.y <= z.y + z.hauteur + marge;
}

/** Distance au contour d'un rectangle, de l'intérieur comme de l'extérieur. */
function distanceBord(p: Point, z: Zone): number {
  const dx = Math.max(z.x - p.x, 0, p.x - z.x - z.largeur);
  const dy = Math.max(z.y - p.y, 0, p.y - z.y - z.hauteur);
  if (dx > 0 || dy > 0) return Math.hypot(dx, dy);
  return Math.min(p.x - z.x, z.x + z.largeur - p.x, p.y - z.y, z.y + z.hauteur - p.y);
}

/**
 * Le point touche-t-il la forme ? Près du trait pour ce qui a un trait ou un
 * bord (l'intérieur d'un rectangle reste libre pour y tracer), n'importe où
 * dedans pour l'étape, le texte, la pixellisation et la loupe. `marge` en pixels du canevas.
 */
export function atteint(forme: Forme, p: Point, echelle: number, marge: number, mesure: Mesure = MESURE_ESTIMEE): boolean {
  const tolerance = marge + (TRAIT[forme.type] * facteurDe(forme) * echelle) / 2;
  const plein = estPlein(forme);
  switch (forme.type) {
    case "fleche":
    case "ligne":
    case "surligneur":
      return distanceSegment(p, forme.x1, forme.y1, forme.x2, forme.y2) <= tolerance;
    case "crayon":
      return distanceTrace(p, forme.points, false) <= tolerance;
    case "libre":
      return (plein && dansPolygone(p, forme.points)) || distanceTrace(p, forme.points, true) <= tolerance;
    case "triangle": {
      const s = sommets(forme).flat();
      return (plein && dansPolygone(p, s)) || distanceTrace(p, s, true) <= tolerance;
    }
    case "rectangle":
    case "projecteur":
      return (plein && dedans(p, boite(forme, echelle), marge)) || distanceBord(p, boite(forme, echelle)) <= tolerance;
    case "ellipse": {
      const z = boite(forme, echelle);
      const rx = z.largeur / 2;
      const ry = z.hauteur / 2;
      if (rx < 1 || ry < 1) return distanceBord(p, z) <= tolerance;
      // ponytail: distance radiale ramenée au petit rayon, juste pour un clic ; exacte au cercle.
      const radial = Math.hypot((p.x - z.x - rx) / rx, (p.y - z.y - ry) / ry);
      return (plein && radial <= 1) || Math.abs(radial - 1) * Math.min(rx, ry) <= tolerance;
    }
    case "etape":
      return Math.hypot(p.x - forme.x, p.y - forme.y) <= rayonEtape(forme, echelle) + marge;
    case "morceau":
      // Un morceau posé se reprend pour le pousser encore ; une zone effacée ou gardée laisse l'image libre.
      return (forme.action === "deplacer" || forme.action === "copier") && dedans(p, boite(forme, echelle), marge);
    case "detourage":
    case "retouche":
    case "gomme":
    case "reglage":
    case "taille":
      // Le fond effacé, la retouche, la gomme laissent l'image libre : ils se défont par l'historique.
      return false;
    default:
      return dedans(p, boite(forme, echelle, mesure), marge);
  }
}

/** L'indice de la forme la plus haute sous le point, ou `null`. */
export function formeSous(formes: readonly Forme[], p: Point, echelle: number, marge: number, mesure?: Mesure): number | null {
  for (let i = formes.length - 1; i >= 0; i--) if (atteint(formes[i], p, echelle, marge, mesure)) return i;
  return null;
}

export function deplacer(forme: Forme, dx: number, dy: number): Forme {
  switch (forme.type) {
    case "fleche":
    case "ligne":
    case "surligneur":
      return { ...forme, x1: forme.x1 + dx, y1: forme.y1 + dy, x2: forme.x2 + dx, y2: forme.y2 + dy };
    case "crayon":
    case "libre":
      return { ...forme, points: forme.points.map((v, i) => v + (i % 2 === 0 ? dx : dy)) };
    case "morceau":
      // Le morceau bouge, sa zone d'origine reste ; une zone effacée ou gardée ne bouge pas.
      return forme.action === "deplacer" || forme.action === "copier" ? { ...forme, dx: forme.dx + dx, dy: forme.dy + dy } : forme;
    case "detourage":
    case "retouche":
    case "gomme":
    case "reglage":
    case "taille":
      return forme;
    default:
      return { ...forme, x: forme.x + dx, y: forme.y + dy };
  }
}

/** Les coins d'une boîte, les bouts d'un trait. */
export type Poignee = "no" | "ne" | "so" | "se" | "a" | "b";

export function poignees(forme: Forme): { id: Poignee; x: number; y: number }[] {
  switch (forme.type) {
    case "fleche":
    case "ligne":
    case "surligneur":
      return [
        { id: "a", x: forme.x1, y: forme.y1 },
        { id: "b", x: forme.x2, y: forme.y2 },
      ];
    case "rectangle":
    case "ellipse":
    case "triangle":
    case "pixellisation":
    case "projecteur":
    case "loupe": {
      const { x, y, largeur, hauteur } = forme;
      return [
        { id: "no", x, y },
        { id: "ne", x: x + largeur, y },
        { id: "so", x, y: y + hauteur },
        { id: "se", x: x + largeur, y: y + hauteur },
      ];
    }
    default:
      return [];
  }
}

/** La forme dont la poignée est tirée jusqu'au point ; une boîte garde son coin opposé. */
export function tirer(forme: Forme, poignee: Poignee, p: Point): Forme {
  switch (forme.type) {
    case "fleche":
    case "ligne":
    case "surligneur":
      if (poignee === "a") return { ...forme, x1: p.x, y1: p.y };
      if (poignee === "b") return { ...forme, x2: p.x, y2: p.y };
      return forme;
    case "rectangle":
    case "ellipse":
    case "triangle":
    case "pixellisation":
    case "projecteur":
    case "loupe": {
      const oppose = poignees(forme).find((q) => q.id === { no: "se", ne: "so", so: "ne", se: "no" }[poignee as "no"]);
      if (!oppose) return forme;
      return { ...forme, ...entre(oppose.x, oppose.y, p.x, p.y) };
    }
    default:
      return forme;
  }
}

export function restyler(forme: Forme, style: Style): Forme {
  return { ...forme, ...style };
}

/** Les formes d'avant, celles d'aujourd'hui, celles qu'on peut rétablir. */
export interface Historique {
  passe: Forme[][];
  present: Forme[];
  futur: Forme[][];
}

/** Pas d'annulation gardés : au-delà, les plus anciens tombent. */
const PAS_MAX = 100;

export const historique = (formes: Forme[]): Historique => ({ passe: [], present: formes, futur: [] });

export function engager(h: Historique, formes: Forme[]): Historique {
  return { passe: [...h.passe, h.present].slice(-PAS_MAX), present: formes, futur: [] };
}

export function annuler(h: Historique): Historique {
  if (h.passe.length === 0) return h;
  return { passe: h.passe.slice(0, -1), present: h.passe[h.passe.length - 1], futur: [h.present, ...h.futur] };
}

export function retablir(h: Historique): Historique {
  if (h.futur.length === 0) return h;
  return { passe: [...h.passe, h.present], present: h.futur[0], futur: h.futur.slice(1) };
}

/** Le nom d'un type de forme, s'il est féminin, et son complément (« de la flèche »). */
const NOMS: Record<Forme["type"], [string, boolean, string]> = {
  fleche: ["Flèche", true, "de la flèche"],
  ligne: ["Ligne", true, "de la ligne"],
  surligneur: ["Surlignage", false, "du surlignage"],
  rectangle: ["Rectangle", false, "du rectangle"],
  ellipse: ["Ellipse", true, "de l'ellipse"],
  triangle: ["Triangle", false, "du triangle"],
  pixellisation: ["Pixellisation", true, "de la pixellisation"],
  projecteur: ["Projecteur", false, "du projecteur"],
  loupe: ["Loupe", true, "de la loupe"],
  texte: ["Texte", false, "du texte"],
  etape: ["Étape", true, "de l'étape"],
  tampon: ["Tampon", false, "du tampon"],
  remplissage: ["Pot de peinture", false, "du pot de peinture"],
  crayon: ["Trait de crayon", false, "du trait de crayon"],
  libre: ["Forme libre", true, "de la forme libre"],
  morceau: ["Zone", true, "de la zone"],
  detourage: ["Fond", false, "du fond"],
  retouche: ["Suppression", true, "de la suppression"],
  gomme: ["Gomme", true, "de la gomme"],
  reglage: ["Réglage", false, "du réglage"],
  taille: ["Taille de l'image", true, "de la taille de l'image"],
};

const LIBELLES_MORCEAU: Record<ActionMorceau, string> = {
  deplacer: "Zone déplacée",
  copier: "Zone copiée",
  effacer: "Zone rendue transparente",
  garder: "Zone gardée",
};

const LIBELLES_GESTE: Record<GesteRetouche, string> = {
  tampon: "Tampon de duplication",
  correcteur: "Correcteur",
  piece: "Pièce",
  deplacement: "Zone déplacée et comblée",
  couleur: "Couleur remplacée",
};

const LIBELLES_REGLAGE: Record<SorteReglage, string> = { lumiere: "Luminosité et contraste", negatif: "Négatif", gris: "Noir et blanc" };

const accord = (f: Forme, participe: string) => `${NOMS[f.type][0]} ${participe}${NOMS[f.type][1] ? "e" : ""}`;

/** Le premier point d'une forme, pour mesurer un déplacement. */
const origine = (f: Forme): [number, number] =>
  f.type === "detourage" || f.type === "taille" ? [0, 0] : f.type === "morceau" ? [f.x + f.dx, f.y + f.dy] : "x1" in f ? [f.x1, f.y1] : "points" in f ? [f.points[0] ?? 0, f.points[1] ?? 0] : [f.x, f.y];

/**
 * Le nom d'un pas d'historique, déduit des formes d'avant et d'après : rien n'est
 * noté au moment du geste. Une forme qui ne change pas garde sa référence
 * (`engager` reçoit des tableaux refaits par `map` ou `filter`).
 */
export function etiquette(avant: readonly Forme[], apres: readonly Forme[]): string {
  let i = 0;
  while (i < avant.length && i < apres.length && avant[i] === apres[i]) i++;
  // Une zone déplacée et comblée pose deux retouches d'un coup : la dernière nomme le pas.
  const derniere = apres[apres.length - 1];
  if (derniere?.type === "taille" && !avant.includes(derniere)) return "Taille de l'image";
  if (apres.length > avant.length && derniere.type === "retouche" && derniere.geste) return LIBELLES_GESTE[derniere.geste];
  if (apres.length === avant.length + 1) {
    const ajoutee = apres[i];
    if (ajoutee.type === "detourage") return "Fond effacé";
    if (ajoutee.type === "retouche") return "Suppression";
    if (ajoutee.type === "gomme") return "Gomme";
    if (ajoutee.type === "reglage") return LIBELLES_REGLAGE[ajoutee.sorte];
    return ajoutee.type === "morceau" ? LIBELLES_MORCEAU[ajoutee.action] : accord(ajoutee, "ajouté");
  }
  if (apres.length === avant.length - 1) return accord(avant[i], "supprimé");
  const changees = avant.flatMap((f, k) => (f !== apres[k] ? [k] : []));
  if (avant.length !== apres.length || changees.length > 1) return "Plusieurs formes modifiées";
  if (changees.length === 0) return "Modification";
  const a = avant[changees[0]];
  const b = apres[changees[0]];
  if (a.type !== b.type) return accord(b, "modifié");
  const de = NOMS[b.type][2];
  if ("texte" in a && "texte" in b && a.texte !== b.texte) return "Texte modifié";
  if ("symbole" in a && "symbole" in b && a.symbole !== b.symbole) return `Symbole ${de}`;
  if (estPlein(a) !== estPlein(b)) return `${estPlein(b) ? "Aplat" : "Contour"} ${de}`;
  if (a.couleur !== b.couleur) return `Couleur ${de}`;
  if (a.taille !== b.taille) return `Taille ${de}`;
  const [ax, ay] = origine(a);
  const [bx, by] = origine(b);
  if (JSON.stringify(deplacer(a, bx - ax, by - ay)) === JSON.stringify(b)) return accord(b, "déplacé");
  return accord(b, "modifié");
}

/** Toutes les étapes, de la plus ancienne à la dernière rétablissable, et l'indice du présent. */
export function etapesHistorique(h: Historique): { etapes: { libelle: string; type: Forme["type"] | null }[]; actuelle: number } {
  const toutes = [...h.passe, h.present, ...h.futur];
  const etapes = toutes.map((formes, k) => {
    if (k === 0) return { libelle: "Départ", type: null };
    const avant = toutes[k - 1];
    // La forme touchée : la première qui diffère, d'un côté ou de l'autre.
    let i = 0;
    while (i < avant.length && i < formes.length && avant[i] === formes[i]) i++;
    return { libelle: etiquette(avant, formes), type: (formes[i] ?? avant[i])?.type ?? null };
  });
  return { etapes, actuelle: h.passe.length };
}

/** L'historique placé à l'étape `k` : le même résultat que des annulations ou rétablissements successifs. */
export function allerA(h: Historique, k: number): Historique {
  const toutes = [...h.passe, h.present, ...h.futur];
  if (!Number.isInteger(k) || k < 0 || k >= toutes.length || k === h.passe.length) return h;
  return { passe: toutes.slice(0, k), present: toutes[k], futur: toutes.slice(k + 1) };
}

interface Point {
  x: number;
  y: number;
}

/**
 * Passe d'une zone CSS à une zone physique bornée à l'image, ou `null` si elle
 * est vide. Miroir de `stockage::zone_physique` côté Rust : les deux bords
 * sont arrondis, pas la largeur. Rust recadre l'original avec ce calcul et
 * refuse un rendu d'une autre taille.
 */
export function zonePhysique(zone: Zone, facteur: number, image: { largeur: number; hauteur: number }): Zone | null {
  if (!(Number.isFinite(facteur) && facteur > 0)) return null;
  const borne = (valeur: number, max: number) => Math.min(Math.max(Math.round(valeur * facteur), 0), max);
  const x0 = borne(zone.x, image.largeur);
  const y0 = borne(zone.y, image.hauteur);
  const x1 = borne(zone.x + zone.largeur, image.largeur);
  const y1 = borne(zone.y + zone.hauteur, image.hauteur);
  if (!(x1 > x0 && y1 > y0)) return null;
  return { x: x0, y: y0, largeur: x1 - x0, hauteur: y1 - y0 };
}

// --- La fenêtre au clic (ADR-008) ---------------------------------------------------

/** Une zone en pixels physiques de l'écran, en pixels CSS de la sélection. */
export function versCss(zone: Zone, facteur: number): Zone {
  return { x: zone.x / facteur, y: zone.y / facteur, largeur: zone.largeur / facteur, hauteur: zone.hauteur / facteur };
}

/** Rang de la fenêtre sous le point : la première de la liste, rangée de la plus haute à la plus basse. */
export function fenetreSous(fenetres: Zone[], point: { x: number; y: number }): number | null {
  const rang = fenetres.findIndex((f) => point.x >= f.x && point.x < f.x + f.largeur && point.y >= f.y && point.y < f.y + f.hauteur);
  return rang < 0 ? null : rang;
}

// --- Le recadrage (ADR-007)------------------------------------------------------

type Image = { largeur: number; hauteur: number };

/**
 * Un recadrage en pixels entiers de l'original : normalisé, bords arrondis,
 * borné à l'image. `null` s'il a moins de `min` pixels de côté. Rust le
 * contrôle encore (`stockage::valider_recadrage`).
 */
export function recadrageNet(zone: Zone, image: Image, min: number): Zone | null {
  const borne = (v: number, max: number) => Math.min(Math.max(Math.round(v), 0), max);
  const x0 = borne(Math.min(zone.x, zone.x + zone.largeur), image.largeur);
  const y0 = borne(Math.min(zone.y, zone.y + zone.hauteur), image.hauteur);
  const x1 = borne(Math.max(zone.x, zone.x + zone.largeur), image.largeur);
  const y1 = borne(Math.max(zone.y, zone.y + zone.hauteur), image.hauteur);
  if (!(x1 - x0 >= min && y1 - y0 >= min)) return null;
  return { x: x0, y: y0, largeur: x1 - x0, hauteur: y1 - y0 };
}

/** Le recadrage déplacé de `dx`, `dy`, de la même taille, arrêté aux bords de l'image. */
export function glisserRecadrage(zone: Zone, dx: number, dy: number, image: Image): Zone {
  const borne = (v: number, max: number) => Math.min(Math.max(Math.round(v), 0), max);
  return { ...zone, x: borne(zone.x + dx, image.largeur - zone.largeur), y: borne(zone.y + dy, image.hauteur - zone.hauteur) };
}

/** La zone en pixels entiers, bornée au canevas, ou `null` si elle est vide. */
function zoneEntiere(ctx: CanvasRenderingContext2D, zone: Zone): Zone | null {
  const x0 = Math.max(0, Math.floor(Math.min(zone.x, zone.x + zone.largeur)));
  const y0 = Math.max(0, Math.floor(Math.min(zone.y, zone.y + zone.hauteur)));
  const x1 = Math.min(ctx.canvas.width, Math.ceil(Math.max(zone.x, zone.x + zone.largeur)));
  const y1 = Math.min(ctx.canvas.height, Math.ceil(Math.max(zone.y, zone.y + zone.hauteur)));
  return x1 - x0 >= 1 && y1 - y0 >= 1 ? { x: x0, y: y0, largeur: x1 - x0, hauteur: y1 - y0 } : null;
}

/** Voile du projecteur, posé hors de ses rectangles. */
export const VOILE_PROJECTEUR = 0.55;

/**
 * Assombrit tout le canevas sauf les projecteurs : leurs pixels sont mis de côté
 * avant le voile, puis reposés. Deux projecteurs qui se chevauchent restent nets.
 */
function projeter(ctx: CanvasRenderingContext2D, zones: readonly Zone[]) {
  const nets = zones.flatMap((zone) => {
    const z = zoneEntiere(ctx, zone);
    return z ? [{ z, pixels: ctx.getImageData(z.x, z.y, z.largeur, z.hauteur) }] : [];
  });
  ctx.fillStyle = `rgba(0, 0, 0, ${VOILE_PROJECTEUR})`;
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  for (const { z, pixels } of nets) ctx.putImageData(pixels, z.x, z.y);
}

/**
 * Pixellise une partie du canevas : chaque bloc prend la moyenne exacte de ses
 * pixels. Ce qui est déjà dessiné dessous, image et formes, est pixellisé.
 */
function pixelliser(ctx: CanvasRenderingContext2D, zone: Zone, bloc: number) {
  const z = zoneEntiere(ctx, zone);
  if (!z) return;
  const { x: x0, y: y0, largeur: l, hauteur: h } = z;
  const image = ctx.getImageData(x0, y0, l, h);
  const p = image.data;
  for (let by = 0; by < h; by += bloc) {
    for (let bx = 0; bx < l; bx += bloc) {
      const somme = [0, 0, 0, 0];
      const fx = Math.min(bx + bloc, l);
      const fy = Math.min(by + bloc, h);
      for (let y = by; y < fy; y++) for (let x = bx; x < fx; x++) for (let c = 0; c < 4; c++) somme[c] += p[(y * l + x) * 4 + c];
      const n = (fx - bx) * (fy - by);
      for (let y = by; y < fy; y++) for (let x = bx; x < fx; x++) for (let c = 0; c < 4; c++) p[(y * l + x) * 4 + c] = Math.round(somme[c] / n);
    }
  }
  ctx.putImageData(image, x0, y0);
}

/** Écart de couleur toléré par le pot de peinture, par canal (0 à 255) : l'anticrénelage d'un bord reste dehors. */
export const TOLERANCE_REMPLISSAGE = 48;

/**
 * Le pot de peinture : la couleur répandue depuis (x, y) sur les pixels voisins
 * proches de celui du départ, sur ce que le canevas porte déjà (image et formes
 * posées avant). Remplissage par lignes, une pile, pas de récursion.
 * ponytail: refait à chaque dessin, comme la pixellisation ; un cache du canevas sous le brouillon si de grandes images rament.
 */
export function remplir(image: Pixels, x: number, y: number, couleur: string, tolerance = TOLERANCE_REMPLISSAGE) {
  const zone = region(image, x, y, tolerance);
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(couleur.slice(i, i + 2), 16));
  for (let i = 0; i < zone.length; i++) if (zone[i]) image.data.set([r, g, b, 255], i * 4);
}

/** Des pixels RVBA, comme un `ImageData`. */
export interface Pixels {
  data: Uint8ClampedArray;
  width: number;
  height: number;
}

/**
 * La zone de couleur proche du pixel (x, y), un octet par pixel : celle que le pot
 * de peinture remplit et que la baguette magique sélectionne. Par lignes, une pile,
 * pas de récursion.
 */
export function region(image: Pixels, x: number, y: number, tolerance = TOLERANCE_REMPLISSAGE): Uint8Array {
  const { data, width: l, height: h } = image;
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  if (x0 < 0 || y0 < 0 || x0 >= l || y0 >= h) return new Uint8Array(l * h);
  const depart = (y0 * l + x0) * 4;
  return etendre(image, [y0 * l + x0], [data[depart], data[depart + 1], data[depart + 2], data[depart + 3]], tolerance);
}

/** Les pixels proches de `cible`, reliés à l'un des pixels `graines` (indices). */
function etendre(image: Pixels, graines: number[], cible: readonly number[], tolerance: number): Uint8Array {
  const { data, width: l, height: h } = image;
  const vu = new Uint8Array(l * h);
  const proche = (i: number) =>
    !vu[i] &&
    Math.abs(data[i * 4] - cible[0]) <= tolerance &&
    Math.abs(data[i * 4 + 1] - cible[1]) <= tolerance &&
    Math.abs(data[i * 4 + 2] - cible[2]) <= tolerance &&
    Math.abs(data[i * 4 + 3] - cible[3]) <= tolerance;
  const pile = graines;
  while (pile.length > 0) {
    const i = pile.pop() as number;
    if (!proche(i)) continue;
    const ligne = Math.floor(i / l) * l;
    let gauche = i;
    while (gauche > ligne && proche(gauche - 1)) gauche--;
    let droite = i;
    while (droite < ligne + l - 1 && proche(droite + 1)) droite++;
    for (let j = gauche; j <= droite; j++) {
      vu[j] = 1;
      if (j - l >= 0 && proche(j - l)) pile.push(j - l);
      if (j + l < l * h && proche(j + l)) pile.push(j + l);
    }
  }
  return vu;
}

/**
 * Les pixels d'une sélection, un octet par pixel de l'image : un pixel en est quand
 * son centre y est. Rectangle, ellipse et lasso par lignes (règle pair-impair pour le
 * lasso) ; la baguette par la zone de couleur proche de son point.
 */
export function masque(c: Contour, image: Pixels): Uint8Array {
  const { width: l, height: h } = image;
  if (c.contour === "baguette") return region(image, c.gx ?? c.x, c.gy ?? c.y);
  const m = new Uint8Array(l * h);
  if (c.contour === "masque") {
    // Le masque de la boîte, posé à sa place ; illisible, la sélection est vide.
    const boiteM = decoderMasque(c.masque ?? "", c.largeur * c.hauteur);
    if (!boiteM) return m;
    for (let y = 0; y < c.hauteur; y++) {
      for (let x = 0; x < c.largeur; x++) {
        const [gx, gy] = [c.x + x, c.y + y];
        if (gx < l && gy < h && boiteM[y * c.largeur + x] >= 128) m[gy * l + gx] = 1;
      }
    }
    return m;
  }
  const pts = c.points ?? [];
  const n = pts.length / 2;
  for (let py = Math.max(0, Math.floor(c.y)); py < Math.min(h, Math.ceil(c.y + c.hauteur)); py++) {
    const cy = py + 0.5;
    let bords: number[] = [];
    if (c.contour === "rectangle") {
      if (cy >= c.y && cy <= c.y + c.hauteur) bords = [c.x, c.x + c.largeur];
    } else if (c.contour === "ellipse") {
      const rx = c.largeur / 2;
      const ry = c.hauteur / 2;
      const t = ry > 0 ? (cy - c.y - ry) / ry : 2;
      if (Math.abs(t) <= 1) {
        const demi = rx * Math.sqrt(1 - t * t);
        bords = [c.x + rx - demi, c.x + rx + demi];
      }
    } else {
      for (let i = 0, j = n - 1; i < n; j = i++) {
        const [xi, yi, xj, yj] = [pts[2 * i], pts[2 * i + 1], pts[2 * j], pts[2 * j + 1]];
        if (yi > cy !== yj > cy) bords.push(((xj - xi) * (cy - yi)) / (yj - yi) + xi);
      }
      bords.sort((a, b) => a - b);
    }
    for (let k = 0; k + 1 < bords.length; k += 2) {
      for (let px = Math.max(0, Math.ceil(bords[k] - 0.5)); px <= Math.min(l - 1, Math.floor(bords[k + 1] - 0.5)); px++) m[py * l + px] = 1;
    }
  }
  return m;
}

/** La boîte des pixels d'un masque, ou `null` s'il est vide. */
export function boiteMasque(m: Uint8Array, largeur: number): Zone | null {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -1, -1];
  for (let i = 0; i < m.length; i++) {
    if (!m[i]) continue;
    const x = i % largeur;
    const y = Math.floor(i / largeur);
    x0 = Math.min(x0, x);
    y0 = Math.min(y0, y);
    x1 = Math.max(x1, x);
    y1 = Math.max(y1, y);
  }
  return x1 < 0 ? null : { x: x0, y: y0, largeur: x1 - x0 + 1, hauteur: y1 - y0 + 1 };
}

/** La place qu'un morceau déplacé laisse : blanche, comme dans Paint. */
const TROU = [255, 255, 255, 255];

/**
 * Applique un morceau aux pixels de ce que le canevas porte déjà : transparent dans la
 * zone (effacer) ou hors d'elle (garder), ou la zone recopiée de `dx`, `dy` (arrondis au
 * pixel), sa place d'origine blanchie si elle est déplacée.
 * ponytail: le morceau couvre ce qu'il recouvre, sans fondu de ses pixels mi-transparents.
 */
export function appliquerMorceau(image: Pixels, m: Morceau) {
  const { data, width: l, height: h } = image;
  const zone = masque(m, image);
  if (m.action === "effacer" || m.action === "garder") {
    const dedans = m.action === "effacer" ? 1 : 0;
    for (let i = 0; i < zone.length; i++) if (zone[i] === dedans) data.fill(0, i * 4, i * 4 + 4);
    return;
  }
  const dx = Math.round(m.dx);
  const dy = Math.round(m.dy);
  let n = 0;
  for (let i = 0; i < zone.length; i++) n += zone[i];
  const indices = new Int32Array(n);
  const morceau = new Uint8ClampedArray(n * 4);
  for (let i = 0, k = 0; i < zone.length; i++) {
    if (!zone[i]) continue;
    indices[k] = i;
    morceau.set(data.subarray(i * 4, i * 4 + 4), k * 4);
    k++;
  }
  if (m.action === "deplacer") for (const i of indices) data.set(TROU, i * 4);
  for (let k = 0; k < n; k++) {
    const x = (indices[k] % l) + dx;
    const y = Math.floor(indices[k] / l) + dy;
    if (x < 0 || y < 0 || x >= l || y >= h || morceau[k * 4 + 3] === 0) continue;
    data.set(morceau.subarray(k * 4, k * 4 + 4), (y * l + x) * 4);
  }
}

// --- Effacer le fond (0.29, ADR-029) --------------------------------------------------

/**
 * « Fond uni » : un octet par pixel, 1 pour le fond. La couleur la plus fréquente du bord,
 * étendue depuis chaque pixel du bord qui lui ressemble, à la tolérance du pot de peinture.
 */
export function masqueFondUni(image: Pixels, tolerance = TOLERANCE_REMPLISSAGE): Uint8Array {
  const { data, width: l, height: h } = image;
  const bord: number[] = [];
  for (let x = 0; x < l; x++) bord.push(x, (h - 1) * l + x);
  for (let y = 1; y < h - 1; y++) bord.push(y * l, y * l + l - 1);
  const vus = new Map<number, number>();
  let cible = 0;
  for (const i of bord) {
    const c = ((data[i * 4] << 24) | (data[i * 4 + 1] << 16) | (data[i * 4 + 2] << 8) | data[i * 4 + 3]) >>> 0;
    const n = (vus.get(c) ?? 0) + 1;
    vus.set(c, n);
    if (n > (vus.get(cible) ?? 0)) cible = c;
  }
  const rvba = [cible >>> 24, (cible >>> 16) & 255, (cible >>> 8) & 255, cible & 255];
  const proche = (i: number) => [0, 1, 2, 3].every((c) => Math.abs(data[i * 4 + c] - rvba[c]) <= tolerance);
  return etendre(image, bord.filter(proche), rvba, tolerance);
}

/** Un octet ramené à l'un des 16 niveaux d'opacité du masque rangé : 0, 17, 34… 255. */
const NIVEAU = 17;

/**
 * Le masque du modèle, rangé dans la forme : 16 niveaux, par plages (un octet de valeur,
 * la longueur en LEB128), en base64. Mesuré sur 16 captures : 7 à 900 Ko (ADR-029).
 */
export function encoderMasque(m: Uint8Array): string {
  const octets: number[] = [];
  for (let i = 0; i < m.length; ) {
    const v = Math.round(m[i] / NIVEAU) * NIVEAU;
    let j = i + 1;
    while (j < m.length && Math.round(m[j] / NIVEAU) * NIVEAU === v) j++;
    octets.push(v);
    for (let n = j - i; ; ) {
      const bas = n & 127;
      n = Math.floor(n / 128);
      octets.push(n > 0 ? bas | 128 : bas);
      if (n === 0) break;
    }
    i = j;
  }
  return versBase64(octets);
}

/** Des octets en base64, par tranches : `String.fromCharCode` refuse les très longues listes. */
export function versBase64(octets: ArrayLike<number>): string {
  let binaire = "";
  for (let k = 0; k < octets.length; k += 0x8000) binaire += String.fromCharCode(...Array.prototype.slice.call(octets, k, k + 0x8000));
  return btoa(binaire);
}

/** Le masque de `n` pixels, ou `null` s'il est illisible ou d'une autre taille. */
export function decoderMasque(code: string, n: number): Uint8Array | null {
  let binaire: string;
  try {
    binaire = atob(code);
  } catch {
    return null;
  }
  const m = new Uint8Array(n);
  let i = 0;
  for (let k = 0; k < binaire.length; ) {
    const v = binaire.charCodeAt(k++);
    let longueur = 0;
    for (let echelle = 1; ; echelle *= 128) {
      if (k >= binaire.length) return null;
      const o = binaire.charCodeAt(k++);
      longueur += (o & 127) * echelle;
      if (o < 128) break;
    }
    if (i + longueur > n) return null;
    m.fill(v, i, i + longueur);
    i += longueur;
  }
  return i === n ? m : null;
}

/** Le fond effacé : transparent par la couleur du bord, ou l'opacité multipliée par le masque du modèle. */
export function appliquerDetourage(image: Pixels, forme: Extract<Forme, { type: "detourage" }>) {
  const { data, width: l, height: h } = image;
  if (forme.methode === "uni") {
    const fond = masqueFondUni(image);
    for (let i = 0; i < fond.length; i++) if (fond[i]) data[i * 4 + 3] = 0;
    return;
  }
  // Un masque d'une autre taille (un pivot pendant le calcul) ne s'applique pas.
  const m = forme.largeur === l && forme.hauteur === h ? decoderMasque(forme.masque, l * h) : null;
  if (!m) return;
  for (let i = 0; i < m.length; i++) data[i * 4 + 3] = Math.round((data[i * 4 + 3] * m[i]) / 255);
}

/** Un masque de `l` x `h` après un geste d'orientation : chaque pixel suit son centre. */
export function orienterOctets(m: Uint8Array, l: number, h: number, bouton: Bouton): Uint8Array {
  const nl = bouton === "pivoter" ? h : l;
  const sortie = new Uint8Array(l * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < l; x++) {
      const [px, py] = transformerPoint(x + 0.5, y + 0.5, bouton, { largeur: l, hauteur: h });
      sortie[Math.floor(py) * nl + Math.floor(px)] = m[y * l + x];
    }
  }
  return sortie;
}

/** Le masque d'une boîte tourne dans elle, comme l'image autour. */
function orienterBoite(b: Zone, masque: string, bouton: Bouton): string {
  const m = decoderMasque(masque, b.largeur * b.hauteur);
  return m ? encoderMasque(orienterOctets(m, b.largeur, b.hauteur, bouton)) : masque;
}

/** Le masque du modèle après un geste d'orientation. */
function orienterMasque(forme: Extract<Forme, { type: "detourage"; methode: "sujet" }>, bouton: Bouton): Forme {
  const { largeur: l, hauteur: h } = forme;
  const m = decoderMasque(forme.masque, l * h);
  if (!m) return forme;
  const [nl, nh] = bouton === "pivoter" ? [h, l] : [l, h];
  return { ...forme, largeur: nl, hauteur: nh, masque: encoderMasque(orienterOctets(m, l, h, bouton)) };
}

// --- Retouche (0.30, ADR-030) ----------------------------------------------------------

/** La sélection d'un masque d'image (un octet par pixel) : sa boîte, son masque recoupé, ou `null` s'il est vide. */
export function contourDepuisMasque(m: Uint8Array, largeur: number): Contour | null {
  const z = decouperMasque(m.map((v) => (v ? 255 : 0)), largeur);
  return z && { contour: "masque", ...z };
}

/** Un masque d'image (0 à 255) recoupé à sa boîte, ou `null` s'il est vide. */
export function decouperMasque(m: Uint8Array, largeur: number): ZoneMasquee | null {
  const b = boiteMasque(m, largeur);
  return b && { ...b, masque: encoderMasque(rognerMasque(m, largeur, b)) };
}

/**
 * Le trait du pinceau, un octet par pixel : 1 pour un pixel dont le centre est à
 * `diametre / 2` au plus d'un segment du tracé (un seul point : un disque).
 */
export const masquePinceau = (points: readonly number[], diametre: number, largeur: number, hauteur: number) =>
  tracerPinceau(points, diametre, largeur, hauteur, (d, r) => (d <= r ? 1 : 0));

/** Le même trait de 0 à 255, adouci sur un pixel au bord (0.31) : une gomme sans crénelage. */
export const couverturePinceau = (points: readonly number[], diametre: number, largeur: number, hauteur: number) =>
  tracerPinceau(points, diametre, largeur, hauteur, (d, r) => Math.round(255 * Math.min(1, Math.max(0, r + 0.5 - d))));

/** Chaque pixel prend sa plus forte `valeur`, par sa distance au tracé et le rayon. */
function tracerPinceau(points: readonly number[], diametre: number, largeur: number, hauteur: number, valeur: (d: number, r: number) => number): Uint8Array {
  const m = new Uint8Array(largeur * hauteur);
  const r = diametre / 2;
  const n = Math.floor(points.length / 2);
  for (let k = 0; k < n; k++) {
    const [x1, y1] = [points[2 * k], points[2 * k + 1]];
    const [x2, y2] = k + 1 < n ? [points[2 * k + 2], points[2 * k + 3]] : [x1, y1];
    if (k + 1 >= n && n > 1) break;
    const x0 = Math.max(0, Math.floor(Math.min(x1, x2) - r));
    const xf = Math.min(largeur - 1, Math.ceil(Math.max(x1, x2) + r));
    const y0 = Math.max(0, Math.floor(Math.min(y1, y2) - r));
    const yf = Math.min(hauteur - 1, Math.ceil(Math.max(y1, y2) + r));
    for (let y = y0; y <= yf; y++) {
      for (let x = x0; x <= xf; x++) {
        const v = valeur(distanceSegment({ x: x + 0.5, y: y + 0.5 }, x1, y1, x2, y2), r);
        if (v > m[y * largeur + x]) m[y * largeur + x] = v;
      }
    }
  }
  return m;
}

/** Les quatre octets d'un pixel. */
export function pixel(image: Pixels, x: number, y: number): [number, number, number, number] {
  const i = (Math.floor(y) * image.width + Math.floor(x)) * 4;
  return [image.data[i], image.data[i + 1], image.data[i + 2], image.data[i + 3]];
}

/** Du masque, les seuls pixels proches de la couleur, reliés ou non (gomme d'arrière-plan, 0.31). */
export function procheDe(image: Pixels, couleur: readonly number[], m: Uint8Array, tolerance = TOLERANCE_REMPLISSAGE): Uint8Array {
  const { data } = image;
  return m.map((v, i) => (v && [0, 1, 2, 3].every((k) => Math.abs(data[i * 4 + k] - couleur[k]) <= tolerance) ? v : 0));
}

/** Échantillons du bord d'une copie fondue. */
const BORD_MAX = 64;

/**
 * Ce que le masque (0 à 255) reçoit de la zone décalée de `dx`, `dy` (0.32) : les pixels de sa
 * boîte, ou `null` s'il n'y a rien à copier. `fondu` : l'écart de couleur entre l'arrivée et la
 * copie, lu au bord du masque, se répartit à l'intérieur ; la copie garde ses détails et prend
 * les tons de l'arrivée.
 */
export function copierDepuis(image: Pixels, m: Uint8Array, dx: number, dy: number, fondu: boolean): (Zone & { data: Uint8ClampedArray<ArrayBuffer> }) | null {
  const { data, width: l, height: h } = image;
  const b = boiteMasque(m, l);
  if (!b) return null;
  const [ex, ey] = [Math.round(dx), Math.round(dy)];
  /** L'indice du pixel recopié en x, y, ou -1 hors de l'image. */
  const source = (x: number, y: number) => (x + ex < 0 || y + ey < 0 || x + ex >= l || y + ey >= h ? -1 : (y + ey) * l + x + ex);
  let bords: { x: number; y: number; ecart: number[] }[] = [];
  if (fondu) {
    const bord: number[] = [];
    for (let y = b.y; y < b.y + b.hauteur; y++) {
      for (let x = b.x; x < b.x + b.largeur; x++) {
        const i = y * l + x;
        if (!m[i] || data[i * 4 + 3] === 0 || source(x, y) < 0) continue;
        if ((x > 0 && !m[i - 1]) || (x < l - 1 && !m[i + 1]) || (y > 0 && !m[i - l]) || (y < h - 1 && !m[i + l])) bord.push(i);
      }
    }
    const pas = Math.max(1, bord.length / BORD_MAX);
    for (let k = 0; k < bord.length; k += pas) {
      const i = bord[Math.floor(k)];
      const [x, y] = [i % l, Math.floor(i / l)];
      const s = source(x, y);
      bords.push({ x, y, ecart: [0, 1, 2].map((c) => data[i * 4 + c] - data[s * 4 + c]) });
    }
    // Un bord tombé sur une lettre ou un filet ne dit rien du ton : loin de la médiane, il sort.
    const mediane = [0, 1, 2].map((c) => bords.map((p) => p.ecart[c]).sort((u, v) => u - v)[Math.floor(bords.length / 2)]);
    bords = bords.filter((p) => p.ecart.every((e, c) => Math.abs(e - mediane[c]) <= TOLERANCE_REMPLISSAGE));
  }
  const sortie = new Uint8ClampedArray(b.largeur * b.hauteur * 4);
  let pris = false;
  for (let y = b.y; y < b.y + b.hauteur; y++) {
    for (let x = b.x; x < b.x + b.largeur; x++) {
      const v = m[y * l + x];
      const s = v ? source(x, y) : -1;
      if (s < 0 || data[s * 4 + 3] === 0) continue;
      const ton = [0, 0, 0];
      let poids = 0;
      for (const p of bords) {
        const w = 1 / ((p.x - x) ** 2 + (p.y - y) ** 2 + 1);
        poids += w;
        for (let c = 0; c < 3; c++) ton[c] += w * p.ecart[c];
      }
      const o = ((y - b.y) * b.largeur + x - b.x) * 4;
      for (let c = 0; c < 3; c++) sortie[o + c] = data[s * 4 + c] + (poids ? ton[c] / poids : 0);
      sortie[o + 3] = (v * data[s * 4 + 3]) / 255;
      pris = true;
    }
  }
  return pris ? { ...b, data: sortie } : null;
}

/** Le masque poussé de `dx`, `dy` pixels entiers : ce qui sort de l'image se perd (0.32). */
export function decalerMasque(m: Uint8Array, largeur: number, dx: number, dy: number): Uint8Array {
  const hauteur = m.length / largeur;
  const r = new Uint8Array(m.length);
  for (let i = 0; i < m.length; i++) {
    if (!m[i]) continue;
    const [x, y] = [(i % largeur) + dx, Math.floor(i / largeur) + dy];
    if (x >= 0 && y >= 0 && x < largeur && y < hauteur) r[y * largeur + x] = m[i];
  }
  return r;
}

/** La couleur opaque la plus fréquente du masque, ou `null` s'il n'en a pas (0.33). */
function dominante(image: Pixels, m: Uint8Array): [number, number, number, number] | null {
  const vues = new Map<number, number>();
  let [meilleure, n] = [-1, 0];
  for (let i = 0; i < m.length; i++) {
    if (!m[i] || image.data[i * 4 + 3] === 0) continue;
    const cle = (image.data[i * 4] << 16) | (image.data[i * 4 + 1] << 8) | image.data[i * 4 + 2];
    const k = (vues.get(cle) ?? 0) + 1;
    vues.set(cle, k);
    if (k > n) [meilleure, n] = [cle, k];
  }
  return meilleure < 0 ? null : [meilleure >> 16, (meilleure >> 8) & 255, meilleure & 255, 255];
}

/** Le masque élargi d'un pixel dans les huit directions. */
function elargir(m: Uint8Array, l: number): Uint8Array {
  const h = m.length / l;
  const r = new Uint8Array(m.length);
  for (let i = 0; i < m.length; i++) {
    if (!m[i]) continue;
    const [x, y] = [i % l, Math.floor(i / l)];
    for (let v = Math.max(0, y - 1); v <= Math.min(h - 1, y + 1); v++) for (let u = Math.max(0, x - 1); u <= Math.min(l - 1, x + 1); u++) r[v * l + u] = 1;
  }
  return r;
}

/** Écart entre deux couleurs sous lequel un canal ne dit pas leur proportion dans un mélange. */
const CANAL_MUET = 24;
/** Ce qu'un canal peut sortir de l'intervalle des deux couleurs et rester un mélange. */
const JEU_MELANGE = 16;

/**
 * La part de `de` dans un pixel mêlé de `de` et de `voisine`, canal par canal : Windows adoucit
 * le texte par sous-pixels (ClearType), chaque canal a sa propre couverture. `null` si ce n'en
 * est pas un mélange.
 */
function partsMelange(p: ArrayLike<number>, de: readonly number[], voisine: readonly number[]): number[] | null {
  const parts = [0, 1, 2].map((c) => {
    const [bas, haut] = [Math.min(de[c], voisine[c]), Math.max(de[c], voisine[c])];
    if (p[c] < bas - JEU_MELANGE || p[c] > haut + JEU_MELANGE) return null;
    return haut - bas < CANAL_MUET ? NaN : Math.min(1, Math.max(0, (p[c] - voisine[c]) / (de[c] - voisine[c])));
  });
  if (parts.includes(null)) return null;
  const parlants = (parts as number[]).filter((v) => !Number.isNaN(v));
  if (parlants.length === 0) return null;
  // Un canal muet suit les autres.
  const moyenne = parlants.reduce((s, v) => s + v, 0) / parlants.length;
  return (parts as number[]).map((v) => (Number.isNaN(v) ? moyenne : v));
}

/**
 * La couleur dominante du masque remplacée par `vers` (0.33), chaque pixel gardant son écart avec
 * elle. Un bord adouci, mélange de cette couleur et de sa voisine, change dans la même proportion :
 * le texte recoloré n'a pas de liseré. `auBord` : les bords adoucis hors du masque aussi (une
 * sélection par couleur s'arrête avant eux ; un rectangle tracé ne déborde pas).
 */
export function recolorer(image: Pixels, m: Uint8Array, vers: string, auBord: boolean): (Zone & { data: Uint8ClampedArray<ArrayBuffer> }) | null {
  const { data, width: l } = image;
  const de = dominante(image, m);
  if (!de) return null;
  const cible = [1, 3, 5].map((k) => parseInt(vers.slice(k, k + 2), 16));
  const tout = new Uint8Array(m.length).fill(1);
  const proches = procheDe(image, de, tout);
  const coeur = m.map((v, i) => (v && proches[i] ? 1 : 0));
  const pres = elargir(elargir(coeur, l), l);
  const voisine = dominante(image, elargir(pres, l).map((v, i) => (v && !proches[i] ? 1 : 0)));
  const touches = pres.map((v, i) => (coeur[i] || (v && !proches[i] && (auBord || m[i])) ? 1 : 0));
  const b = boiteMasque(touches, l);
  if (!b) return null;
  const sortie = new Uint8ClampedArray(b.largeur * b.hauteur * 4);
  for (let y = b.y; y < b.y + b.hauteur; y++) {
    for (let x = b.x; x < b.x + b.largeur; x++) {
      const i = y * l + x;
      if (!touches[i] || data[i * 4 + 3] === 0) continue;
      const parts = (voisine && partsMelange(data.subarray(i * 4, i * 4 + 3), de, voisine)) ?? (coeur[i] ? [1, 1, 1] : null);
      if (!parts) continue;
      const o = ((y - b.y) * b.largeur + x - b.x) * 4;
      for (let c = 0; c < 3; c++) sortie[o + c] = data[i * 4 + c] + parts[c] * (cible[c] - de[c]);
      sortie[o + 3] = data[i * 4 + 3];
    }
  }
  return { ...b, data: sortie };
}

/** Écart par canal sous lequel deux pixels d'un bord sont de la même couleur. */
const TOLERANCE_BORD = 8;

/** Le cadre sans ses bords d'une seule couleur (0.33), ou `null` s'il n'y a rien à rogner, ou rien d'autre. */
export function bordsUnis(image: Pixels, cadre: Zone): Zone | null {
  let [x0, y0, x1, y1] = [cadre.x, cadre.y, cadre.x + cadre.largeur, cadre.y + cadre.hauteur];
  const pareil = (a: readonly number[], x: number, y: number) => pixel(image, x, y).every((v, c) => Math.abs(v - a[c]) <= TOLERANCE_BORD);
  const ligne = (a: readonly number[], y: number) => {
    for (let x = x0; x < x1; x++) if (!pareil(a, x, y)) return false;
    return true;
  };
  const colonne = (a: readonly number[], x: number) => {
    for (let y = y0; y < y1; y++) if (!pareil(a, x, y)) return false;
    return true;
  };
  const [haut, bas] = [pixel(image, x0, y0), pixel(image, x0, y1 - 1)];
  while (y0 < y1 && ligne(haut, y0)) y0++;
  while (y1 > y0 && ligne(bas, y1 - 1)) y1--;
  if (y0 >= y1) return null;
  const [gauche, droite] = [pixel(image, x0, y0), pixel(image, x1 - 1, y0)];
  while (x0 < x1 && colonne(gauche, x0)) x0++;
  while (x1 > x0 && colonne(droite, x1 - 1)) x1--;
  const r = { x: x0, y: y0, largeur: x1 - x0, hauteur: y1 - y0 };
  return r.largeur < 1 || (r.largeur === cadre.largeur && r.hauteur === cadre.hauteur) ? null : r;
}

/** Une sélection plus ou moins une autre (Maj+clic, Ctrl+clic). */
export function combinerMasques(a: Uint8Array, b: Uint8Array, mode: "ajouter" | "retirer"): Uint8Array {
  return a.map((v, i) => (mode === "ajouter" ? (v || b[i] ? 1 : 0) : v && !b[i] ? 1 : 0));
}

export const intervertirMasque = (m: Uint8Array): Uint8Array => m.map((v) => (v ? 0 : 1));

/** Le voisinage à envoyer au comblement : la boîte du trou et une marge de sa taille (64 pixels au moins), dans l'image. */
export function cadreTrou(trou: Uint8Array, largeur: number, hauteur: number): Zone {
  const b = boiteMasque(trou, largeur);
  // Un trou vide part entier : le calcul dit lui-même qu'il n'y a rien à supprimer.
  if (!b) return { x: 0, y: 0, largeur, hauteur };
  // ponytail: une marge à la taille du trou suffit aux bords et au contexte de MI-GAN ; l'élargir si la planche le demande.
  const marge = Math.max(64, b.largeur, b.hauteur);
  const [x0, y0] = [Math.max(0, b.x - marge), Math.max(0, b.y - marge)];
  const [x1, y1] = [Math.min(largeur, b.x + b.largeur + marge), Math.min(hauteur, b.y + b.hauteur + marge)];
  return { x: x0, y: y0, largeur: x1 - x0, hauteur: y1 - y0 };
}

/** Le masque de l'image (`largeur` de côté) recoupé au cadre. */
export function rognerMasque(m: Uint8Array, largeur: number, cadre: Zone): Uint8Array {
  const r = new Uint8Array(cadre.largeur * cadre.hauteur);
  for (let y = 0; y < cadre.hauteur; y++) r.set(m.subarray((cadre.y + y) * largeur + cadre.x, (cadre.y + y) * largeur + cadre.x + cadre.largeur), y * cadre.largeur);
  return r;
}

/** Le dernier masque de sélection décodé : `dansContour` est appelé à chaque mouvement de souris. */
let masqueLu: { code: string; n: number; m: Uint8Array | null } | null = null;

/** Le point est-il dans la sélection ? Un masque, par ses pixels ; la baguette, par sa boîte. */
export function dansContour(c: Contour, p: Point): boolean {
  if (c.contour === "lasso") return dansPolygone(p, c.points ?? []);
  if (c.contour === "masque") {
    const [x, y] = [Math.floor(p.x - c.x), Math.floor(p.y - c.y)];
    if (x < 0 || y < 0 || x >= c.largeur || y >= c.hauteur) return false;
    const [code, n] = [c.masque ?? "", c.largeur * c.hauteur];
    if (masqueLu?.code !== code || masqueLu.n !== n) masqueLu = { code, n, m: decoderMasque(code, n) };
    return (masqueLu.m?.[y * c.largeur + x] ?? 0) >= 128;
  }
  if (c.contour === "ellipse") {
    const rx = c.largeur / 2;
    const ry = c.hauteur / 2;
    return rx > 0 && ry > 0 && Math.hypot((p.x - c.x - rx) / rx, (p.y - c.y - ry) / ry) <= 1;
  }
  return dedans(p, c, 0);
}

/** La sélection tracée de `a` à `b` ; le lasso, par les points de son tracé. */
export function contourTrace(mode: "rectangle" | "ellipse" | "lasso", a: Point, b: Point, trace: readonly number[]): Contour {
  if (mode !== "lasso") return { contour: mode, ...entre(a.x, a.y, b.x, b.y) };
  const xs = trace.filter((_, i) => i % 2 === 0);
  const ys = trace.filter((_, i) => i % 2 === 1);
  return { contour: "lasso", ...entre(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)), points: [...trace] };
}

/**
 * Le recadrage qu'impose « Garder la zone » : la boîte du dernier morceau gardé, en
 * pixels entiers dans l'image, ou `null` s'il n'y en a pas.
 */
export function recadrageGarde(formes: readonly Forme[], image: Image): Zone | null {
  const gardes = formes.filter((f): f is Morceau => f.type === "morceau" && f.action === "garder");
  const dernier = gardes[gardes.length - 1];
  return dernier ? recadrageNet(dernier, image, 1) : null;
}

/** Un chemin fermé par ses points à plat. */
function chemin(ctx: CanvasRenderingContext2D, points: readonly number[]) {
  ctx.beginPath();
  ctx.moveTo(points[0], points[1]);
  for (let i = 2; i + 1 < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
  ctx.closePath();
}

/**
 * Dessine les formes par-dessus ce que le canevas porte déjà, dans l'ordre :
 * une pixellisation brouille aussi les formes posées avant elle. Les
 * projecteurs passent avant tout le reste. Traits
 * épais : une annotation est faite pour être lue d'un coup d'œil, et par un agent.
 */
export function dessinerFormes(ctx: CanvasRenderingContext2D, formes: readonly Forme[], echelle: number) {
  const e = echelle > 0 ? echelle : 1;
  ctx.save();
  ctx.lineJoin = "round";
  // Le projecteur assombrit l'image d'abord : les autres formes restent nettes par-dessus.
  const projecteurs = formes.filter((f): f is Extract<Forme, { type: "projecteur" }> => f.type === "projecteur");
  if (projecteurs.length > 0) projeter(ctx, projecteurs);
  for (const forme of formes) {
    const { couleur } = styleDe(forme);
    const t = facteurDe(forme) * e;
    const plein = estPlein(forme);
    ctx.globalAlpha = 1;
    ctx.lineCap = "round";
    ctx.strokeStyle = couleur;
    ctx.fillStyle = couleur;
    ctx.lineWidth = 4 * t;
    if (forme.type === "rectangle") {
      if (plein) ctx.fillRect(forme.x, forme.y, forme.largeur, forme.hauteur);
      else ctx.strokeRect(forme.x, forme.y, forme.largeur, forme.hauteur);
    } else if (forme.type === "ellipse") {
      ctx.beginPath();
      ctx.ellipse(forme.x + forme.largeur / 2, forme.y + forme.hauteur / 2, Math.abs(forme.largeur) / 2, Math.abs(forme.hauteur) / 2, 0, 0, 2 * Math.PI);
      if (plein) ctx.fill();
      else ctx.stroke();
    } else if (forme.type === "triangle" || forme.type === "libre") {
      chemin(ctx, forme.type === "libre" ? forme.points : sommets(forme).flat());
      if (plein) ctx.fill();
      else ctx.stroke();
    } else if (forme.type === "remplissage") {
      const image = ctx.getImageData(0, 0, ctx.canvas.width, ctx.canvas.height);
      remplir(image, forme.x, forme.y, couleur);
      ctx.putImageData(image, 0, 0);
    } else if (forme.type === "morceau") {
      const image = ctx.getImageData(0, 0, ctx.canvas.width, ctx.canvas.height);
      appliquerMorceau(image, forme);
      ctx.putImageData(image, 0, 0);
    } else if (forme.type === "detourage") {
      const image = ctx.getImageData(0, 0, ctx.canvas.width, ctx.canvas.height);
      appliquerDetourage(image, forme);
      ctx.putImageData(image, 0, 0);
    } else if (forme.type === "pixellisation") {
      pixelliser(ctx, forme, Math.max(10, Math.round(12 * t)));
    } else if (forme.type === "loupe") {
      // ponytail: facteur 2 fixe, la moitié centrale remplit la zone ; un facteur réglable se poserait ici.
      const { x, y, largeur: l, hauteur: h } = forme;
      ctx.drawImage(ctx.canvas, x + l / 4, y + h / 4, l / 2, h / 2, x, y, l, h);
      ctx.lineWidth = 4 * t;
      ctx.strokeRect(x, y, l, h);
    } else if (forme.type === "tampon") {
      // L'émoji porte ses couleurs : la couleur choisie ne s'y applique pas (ADR-014).
      ctx.font = `${Math.round(36 * t * 0.85)}px "Segoe UI Emoji", sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(forme.symbole, forme.x, forme.y);
      ctx.textAlign = "start";
    } else if (forme.type === "surligneur" || forme.type === "ligne") {
      if (forme.type === "surligneur") {
        ctx.globalAlpha = 0.35;
        ctx.lineCap = "butt";
      }
      ctx.lineWidth = (forme.type === "surligneur" ? 18 : 5) * t;
      ctx.beginPath();
      ctx.moveTo(forme.x1, forme.y1);
      ctx.lineTo(forme.x2, forme.y2);
      ctx.stroke();
    } else if (forme.type === "crayon") {
      ctx.lineWidth = 4 * t;
      ctx.beginPath();
      ctx.moveTo(forme.points[0], forme.points[1]);
      for (let i = 2; i + 1 < forme.points.length; i += 2) ctx.lineTo(forme.points[i], forme.points[i + 1]);
      // Un seul point : un trait nul, que le bout rond rend en point.
      if (forme.points.length === 2) ctx.lineTo(forme.points[0], forme.points[1]);
      ctx.stroke();
    } else if (forme.type === "fleche") {
      const angle = Math.atan2(forme.y2 - forme.y1, forme.x2 - forme.x1);
      const pointe = 18 * t;
      // Le trait s'arrête dans la pointe, pour qu'elle reste aiguë.
      const fin = { x: forme.x2 - Math.cos(angle) * pointe * 0.6, y: forme.y2 - Math.sin(angle) * pointe * 0.6 };
      ctx.lineWidth = 5 * t;
      ctx.beginPath();
      ctx.moveTo(forme.x1, forme.y1);
      ctx.lineTo(fin.x, fin.y);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(forme.x2, forme.y2);
      for (const cote of [-1, 1]) {
        ctx.lineTo(forme.x2 - Math.cos(angle + cote * 0.45) * pointe, forme.y2 - Math.sin(angle + cote * 0.45) * pointe);
      }
      ctx.closePath();
      ctx.fill();
    } else if (forme.type === "etape") {
      const rayon = 13 * t;
      ctx.beginPath();
      ctx.arc(forme.x, forme.y, rayon, 0, 2 * Math.PI);
      ctx.fill();
      ctx.font = police(rayon * (forme.numero > 9 ? 1 : 1.25));
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      // Le chiffre se lit sur la couleur du disque : noir sur clair, blanc sur sombre.
      ctx.fillStyle = luminance(couleur) > 0.5 ? "#1c1c1e" : "#ffffff";
      ctx.fillText(String(forme.numero), forme.x, forme.y + rayon * 0.05);
      ctx.textAlign = "start";
    } else if (forme.type === "texte") {
      ctx.font = police(TAILLE_TEXTE * t);
      ctx.textBaseline = "top";
      // Liseré sombre : le texte reste lisible sur un fond de sa couleur ou clair.
      // Le texte noir prend un liseré clair.
      ctx.lineWidth = 3 * t;
      ctx.strokeStyle = luminance(couleur) < 0.1 ? "rgba(255, 255, 255, 0.7)" : "rgba(0, 0, 0, 0.55)";
      ctx.strokeText(forme.texte, forme.x, forme.y);
      ctx.fillText(forme.texte, forme.x, forme.y);
    }
  }
  ctx.restore();
}

// --- L'orientation (ADR-018) -------------------------------------------------------

/** Les trois gestes de la barre de réédition : un quart de tour horaire, deux miroirs. */
export type Bouton = "pivoter" | "horizontal" | "vertical";

/** Les six nombres de `setTransform` : x' = a x + c y + e, y' = b x + d y + f. */
export type Matrice = [number, number, number, number, number, number];

/**
 * L'état après un geste sur l'affiché. État `(miroir ? 4 : 0) + quarts`, affiché =
 * R^quarts(M^miroir(original)) ; un miroir renverse le sens des quarts de tour.
 * Prouvé par calcul sur une grille 3 x 2 (test Node).
 */
export function composer(orientation: number, bouton: Bouton): number {
  const q = orientation % 4;
  const m = orientation >= 4 ? 1 : 0;
  switch (bouton) {
    case "pivoter":
      return 4 * m + ((q + 1) % 4);
    case "horizontal":
      return 4 * (1 - m) + ((4 - q) % 4);
    case "vertical":
      return 4 * (1 - m) + ((6 - q) % 4);
  }
}

/** Largeur et hauteur une fois orientée : un quart de tour les échange. Miroir de `stockage::taille_orientee`. */
export function tailleOrientee(taille: Image, orientation: number): Image {
  return orientation % 2 === 1 ? { largeur: taille.hauteur, hauteur: taille.largeur } : { largeur: taille.largeur, hauteur: taille.hauteur };
}

/** `A` après `B`. */
function multiplier(A: Matrice, B: Matrice): Matrice {
  return [
    A[0] * B[0] + A[2] * B[1],
    A[1] * B[0] + A[3] * B[1],
    A[0] * B[2] + A[2] * B[3],
    A[1] * B[2] + A[3] * B[3],
    A[0] * B[4] + A[2] * B[5] + A[4],
    A[1] * B[4] + A[3] * B[5] + A[5],
  ];
}

/** La matrice qui envoie un pixel de l'original (`largeur` x `hauteur`) à sa place dans l'affiché. */
export function matriceOrientation(orientation: number, largeur: number, hauteur: number): Matrice {
  const quarts = orientation % 4;
  let m: Matrice = orientation >= 4 ? [-1, 0, 0, 1, largeur, 0] : [1, 0, 0, 1, 0, 0];
  let h = hauteur;
  for (let i = 0; i < quarts; i++) {
    // Un quart de tour horaire d'une image de hauteur h : (x, y) devient (h - y, x).
    m = multiplier([0, 1, -1, 0, h, 0], m);
    h = i % 2 === 0 ? largeur : hauteur;
  }
  return m;
}

/** Un point de l'espace affiché (`taille` avant le geste) après le geste. */
function transformerPoint(x: number, y: number, bouton: Bouton, taille: Image): [number, number] {
  switch (bouton) {
    case "pivoter":
      return [taille.hauteur - y, x];
    case "horizontal":
      return [taille.largeur - x, y];
    case "vertical":
      return [x, taille.hauteur - y];
  }
}

/** Une boîte (le recadrage, un rectangle) : ses deux coins opposés transformés, refaite par `entre`. */
export function orienterZone(zone: Zone, bouton: Bouton, taille: Image): Zone {
  const [x0, y0] = transformerPoint(zone.x, zone.y, bouton, taille);
  const [x1, y1] = transformerPoint(zone.x + zone.largeur, zone.y + zone.hauteur, bouton, taille);
  return entre(x0, y0, x1, y1);
}

/**
 * Une forme après le geste. Les traits et les boîtes suivent leurs points ; l'étape, le
 * tampon et le texte suivent leur point d'ancrage et gardent leur contenu droit : le
 * texte par le centre de sa boîte mesurée, dont `l` et `px` ne s'échangent jamais.
 */
export function orienterForme(forme: Forme, bouton: Bouton, taille: Image, echelle: number, mesure: Mesure = MESURE_ESTIMEE): Forme {
  const point = (x: number, y: number) => transformerPoint(x, y, bouton, taille);
  switch (forme.type) {
    case "fleche":
    case "ligne":
    case "surligneur": {
      const [x1, y1] = point(forme.x1, forme.y1);
      const [x2, y2] = point(forme.x2, forme.y2);
      return { ...forme, x1, y1, x2, y2 };
    }
    case "crayon":
    case "libre": {
      const points: number[] = [];
      for (let i = 0; i + 1 < forme.points.length; i += 2) points.push(...point(forme.points[i], forme.points[i + 1]));
      return { ...forme, points };
    }
    case "texte": {
      const b = boite(forme, echelle, mesure);
      const [cx, cy] = point(b.x + b.largeur / 2, b.y + b.hauteur / 2);
      return { ...forme, x: cx - b.largeur / 2, y: cy - b.hauteur / 2 };
    }
    // ponytail: le triangle suit sa boîte et pointe toujours vers le haut ; une pointe orientée se poserait ici.
    case "etape":
    case "tampon":
    case "remplissage": {
      const [x, y] = point(forme.x, forme.y);
      return { ...forme, x, y };
    }
    case "morceau": {
      // Le décalage est un vecteur : l'image de son bout moins celle de son départ.
      const [ox, oy] = point(forme.x, forme.y);
      const [bx, by] = point(forme.x + forme.dx, forme.y + forme.dy);
      const sortie: Morceau = { ...forme, ...orienterZone(forme, bouton, taille), dx: bx - ox, dy: by - oy };
      if (forme.points) sortie.points = forme.points.flatMap((v, i, t) => (i % 2 === 0 ? point(v, t[i + 1]) : []));
      if (forme.gx !== undefined && forme.gy !== undefined) [sortie.gx, sortie.gy] = point(forme.gx, forme.gy);
      if (forme.contour === "masque" && forme.masque) sortie.masque = orienterBoite(forme, forme.masque, bouton);
      return sortie;
    }
    case "taille":
      return bouton === "pivoter" ? { ...forme, fx: forme.fy, fy: forme.fx } : forme;
    case "reglage":
      return { ...forme, ...orienterZone(forme, bouton, taille), ...(forme.masque && { masque: orienterBoite(forme, forme.masque, bouton) }) };
    case "gomme":
      return { ...forme, ...orienterZone(forme, bouton, taille), masque: orienterBoite(forme, forme.masque, bouton) };
    case "retouche":
      return { ...forme, ...orienterZone(forme, bouton, taille), orientation: composer(forme.orientation ?? 0, bouton) };
    case "detourage":
      // Le bord reste le bord : « Fond uni » ne bouge pas ; le masque du modèle suit l'image.
      return forme.methode === "uni" ? forme : orienterMasque(forme, bouton);
    default:
      return { ...forme, ...orienterZone(forme, bouton, taille) };
  }
}

export function orienterFormes(formes: readonly Forme[], bouton: Bouton, taille: Image, echelle: number, mesure?: Mesure): Forme[] {
  return formes.map((f) => orienterForme(f, bouton, taille, echelle, mesure));
}

/** La même fonction sur le passé, le présent et le futur, sans engager de pas. */
export function remanierHistorique(h: Historique, f: (formes: Forme[]) => Forme[]): Historique {
  return { passe: h.passe.map(f), present: f(h.present), futur: h.futur.map(f) };
}

/** Tout l'historique orienté : Ctrl+Z après un pivot rend des formes à leur place pivotée. */
export function orienterHistorique(h: Historique, bouton: Bouton, taille: Image, echelle: number, mesure?: Mesure): Historique {
  return remanierHistorique(h, (formes) => orienterFormes(formes, bouton, taille, echelle, mesure));
}
