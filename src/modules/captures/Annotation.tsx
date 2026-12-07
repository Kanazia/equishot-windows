import { flushSync } from "react-dom";
import { useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type CSSProperties, type Ref, type RefObject } from "react";

import { Icon } from "@/components/Icon";
import { Button } from "@/components/ui/button";
import { capturesCombler, capturesDetourer, capturesObjet } from "@/lib/captures-api";
import { cn } from "@/lib/utils";
import {
  PALETTE,
  REMPLISSABLES,
  SYMBOLES,
  TAILLE_TEXTE,
  allerA,
  annuler,
  boite,
  boiteMasque,
  cadreTrou,
  combinerMasques,
  contourDepuisMasque,
  contourTrace,
  copierDepuis,
  couverturePinceau,
  dansContour,
  decalerMasque,
  decouperMasque,
  deplacer,
  dessinerFormes,
  encoderMasque,
  engager,
  estFond,
  estCouleur,
  estPlein,
  estTaille,
  etapesHistorique,
  facteurTaille,
  formeSous,
  historique,
  intervertirMasque,
  masque,
  masquePinceau,
  matriceOrientation,
  numeroSuivant,
  pixel,
  poignees,
  police,
  procheDe,
  recolorer,
  region,
  remanierHistorique,
  restyler,
  retablir,
  rognerMasque,
  simplifierTrace,
  styleDe,
  symboleValide,
  tirer,
  versBase64,
  type Contour,
  type Forme,
  type GesteRetouche,
  type Mesure,
  type Morceau,
  type Outil,
  type Poignee,
  type Reglage,
  type SorteReglage,
  type Taille,
  type Zone,
} from "@/modules/captures/formes";
import { PaletteStyle, Symboles, useFermeDehors } from "@/modules/captures/Palette";
import { MenuBarre, PanneauReglages } from "@/modules/captures/Reglages";
import { dessinerFond, preparerRetouches, retouchesPretes } from "@/modules/captures/retouche";

/** L'outil, la couleur et la taille choisis : retenus d'une capture à l'autre (ADR-005). */
export interface Choix {
  outil: Outil;
  couleur: string;
  taille: Taille;
  /** Le symbole du prochain tampon (ADR-014). */
  symbole: string;
  /** Aplat plutôt que cadre, pour les formes qui le permettent (0.26). */
  plein: boolean;
  /** La forme que trace l'outil Sélection (0.28). */
  contour: ModeSelection;
  /** Le diamètre du pinceau (Supprimer, gommes), en pixels de l'image (0.30). */
  diametre: number;
  /** Ce que fait la gomme (0.31). */
  gomme: ModeGomme;
  /** Comment la duplication recopie (0.32). */
  copie: ModeCopie;
  /** Une zone déplacée laisse une place comblée d'après le contenu, plutôt que blanche (0.32). */
  comble: boolean;
  /** Ce que prend la baguette : la zone reliée au clic, ou cette couleur partout (0.33). */
  baguette: ModeBaguette;
}

/** Bornes du diamètre du pinceau, et son pas pour `[`, `]` et Ctrl+molette. */
const DIAMETRE_MIN = 4;
const DIAMETRE_MAX = 400;
const PAS_DIAMETRE = 1.25;
const estDiametre = (d: unknown): d is number => typeof d === "number" && Number.isFinite(d) && d >= DIAMETRE_MIN && d <= DIAMETRE_MAX;
/** Le diamètre un pas plus grand (`sens` 1) ou plus petit (-1), dans ses bornes. */
const diametreSuivant = (d: number, sens: 1 | -1) => Math.round(Math.min(DIAMETRE_MAX, Math.max(DIAMETRE_MIN, sens > 0 ? d * PAS_DIAMETRE : d / PAS_DIAMETRE)));

/** Un coup de pinceau qui attend son calcul : montré tant que la retouche n'est pas revenue. */
export interface Trait {
  points: number[];
  diametre: number;
}

export type ModeSelection = "rectangle" | "ellipse" | "lasso" | "objet";

const MODES: { mode: ModeSelection; libelle: string; icone: string }[] = [
  { mode: "rectangle", libelle: "Rectangle", icone: "select" },
  { mode: "ellipse", libelle: "Ellipse", icone: "circle" },
  { mode: "lasso", libelle: "Lasso", icone: "lasso_select" },
  // Un clic sur un objet le sélectionne (0.30) ; Maj l'ajoute, Ctrl le retire.
  { mode: "objet", libelle: "Objet", icone: "ads_click" },
];

export type ModeGomme = "normale" | "arriere-plan" | "magique";

const GOMMES: { mode: ModeGomme; libelle: string; icone: string }[] = [
  { mode: "normale", libelle: "Gomme", icone: "ink_eraser" },
  // Au pinceau, la seule couleur prise au départ du trait.
  { mode: "arriere-plan", libelle: "Gomme d'arrière-plan", icone: "format_color_reset" },
  // D'un clic, toute la zone de couleur proche.
  { mode: "magique", libelle: "Gomme magique", icone: "wand_shine" },
];

export type ModeCopie = "tampon" | "correcteur" | "piece";

const COPIES: { mode: ModeCopie; libelle: string; icone: string }[] = [
  { mode: "tampon", libelle: "Tampon de duplication", icone: "approval" },
  // La même copie, aux tons de l'arrivée.
  { mode: "correcteur", libelle: "Correcteur", icone: "auto_fix_normal" },
  // On entoure, on glisse vers une zone propre : elle vient couvrir ce qu'on a entouré.
  { mode: "piece", libelle: "Pièce", icone: "extension" },
];

export type ModeBaguette = "zone" | "partout";

const BAGUETTES: { mode: ModeBaguette; libelle: string; icone: string }[] = [
  { mode: "zone", libelle: "Zone de couleur proche", icone: "wand_stars" },
  { mode: "partout", libelle: "Cette couleur, sur toute l'image", icone: "palette" },
];

/** L'outil peint-il au pinceau rond ? Le cercle suit alors la souris, `[` et `]` le règlent. */
const estPinceau = (c: Choix) => c.outil === "supprimer" || (c.outil === "gomme" && c.gomme !== "magique") || (c.outil === "duplication" && c.copie !== "piece");

/** L'icône d'une forme de sélection ; l'ellipse en tireté, que la police n'a pas (son cercle est l'outil Ellipse). */
function IconeMode({ mode, icone }: { mode: string; icone: string }) {
  if (mode !== "ellipse") return <Icon name={icone} size={16} />;
  return (
    <svg aria-hidden viewBox="0 0 16 16" className="size-4">
      <ellipse cx="8" cy="8" rx="6" ry="5" fill="none" stroke="currentColor" strokeWidth="1.25" strokeDasharray="2 1.6" />
    </svg>
  );
}

// Rangés par paires pour la colonne double : traits, formes, dessin, texte, marques, masques.
const OUTILS: { outil: Outil; libelle: string; icone: string; touche: string }[] = [
  { outil: "selection", libelle: "Sélection", icone: "select", touche: "V" },
  { outil: "baguette", libelle: "Baguette magique", icone: "wand_stars", touche: "W" },
  { outil: "fleche", libelle: "Flèche", icone: "north_east", touche: "F" },
  { outil: "ligne", libelle: "Ligne", icone: "horizontal_rule", touche: "L" },
  { outil: "rectangle", libelle: "Rectangle", icone: "rectangle", touche: "R" },
  { outil: "ellipse", libelle: "Ellipse", icone: "circle", touche: "E" },
  { outil: "triangle", libelle: "Triangle", icone: "change_history", touche: "Y" },
  { outil: "libre", libelle: "Forme libre", icone: "gesture", touche: "O" },
  { outil: "crayon", libelle: "Crayon", icone: "draw", touche: "C" },
  { outil: "surligneur", libelle: "Surligneur", icone: "ink_highlighter", touche: "S" },
  { outil: "texte", libelle: "Texte", icone: "title", touche: "T" },
  { outil: "etape", libelle: "Étape numérotée", icone: "counter_1", touche: "N" },
  { outil: "tampon", libelle: "Tampon", icone: "add_reaction", touche: "A" },
  { outil: "remplissage", libelle: "Pot de peinture", icone: "format_color_fill", touche: "K" },
  { outil: "supprimer", libelle: "Supprimer", icone: "healing", touche: "J" },
  { outil: "gomme", libelle: "Gomme", icone: "ink_eraser", touche: "X" },
  { outil: "duplication", libelle: "Tampon de duplication", icone: "approval", touche: "U" },
  { outil: "pixellisation", libelle: "Pixellisation", icone: "blur_on", touche: "P" },
  { outil: "projecteur", libelle: "Projecteur", icone: "highlight", touche: "M" },
  { outil: "loupe", libelle: "Loupe", icone: "zoom_in", touche: "G" },
  { outil: "regle", libelle: "Règle", icone: "straighten", touche: "I" },
];

const CLE_CHOIX = "equishot.annotation";
/** Points d'un tracé de crayon au plus : miroir de `stockage::POINTS_MAX`. */
const POINTS_MAX = 4000;
const CHOIX_DEFAUT: Choix = { outil: "fleche", couleur: PALETTE[0].couleur, taille: 2, symbole: SYMBOLES[0].symbole, plein: false, contour: "rectangle", diametre: 32, gomme: "normale", copie: "tampon", comble: false, baguette: "zone" };
/** Où se pose une zone collée : un peu à côté de celle copiée, en pixels de l'image. */
const DECALAGE_COLLE = 24;
/** Portée d'un clic sur une forme, et d'une poignée, en pixels CSS. */
const MARGE_CLIC = 6;
const MARGE_POIGNEE = 8;

function lireChoix(): Choix {
  try {
    const lu = JSON.parse(localStorage.getItem(CLE_CHOIX) ?? "{}") as Partial<Choix>;
    return {
      outil: OUTILS.some((o) => o.outil === lu.outil) ? (lu.outil as Outil) : CHOIX_DEFAUT.outil,
      couleur: estCouleur(lu.couleur) ? lu.couleur : CHOIX_DEFAUT.couleur,
      taille: estTaille(lu.taille) ? lu.taille : CHOIX_DEFAUT.taille,
      symbole: symboleValide(lu.symbole) ? lu.symbole : CHOIX_DEFAUT.symbole,
      plein: lu.plein === true,
      contour: MODES.some((m) => m.mode === lu.contour) ? (lu.contour as ModeSelection) : CHOIX_DEFAUT.contour,
      diametre: estDiametre(lu.diametre) ? lu.diametre : CHOIX_DEFAUT.diametre,
      gomme: GOMMES.some((m) => m.mode === lu.gomme) ? (lu.gomme as ModeGomme) : CHOIX_DEFAUT.gomme,
      copie: COPIES.some((m) => m.mode === lu.copie) ? (lu.copie as ModeCopie) : CHOIX_DEFAUT.copie,
      comble: lu.comble === true,
      baguette: lu.baguette === "partout" ? "partout" : "zone",
    };
  } catch {
    return CHOIX_DEFAUT;
  }
}

/** Un tracé à main levée simplifié : sans ses points trop serrés, et sous la borne de Rust (4 000 points). */
function tracePose(points: number[], echelle: number): number[] {
  let ecart = 2 * echelle;
  let garde = simplifierTrace(points, ecart);
  while (garde.length > 2 * POINTS_MAX) garde = simplifierTrace(garde, (ecart *= 2));
  return garde;
}

/** Le trou (un octet par pixel) comblé d'après ce qui l'entoure (0.30), en retouche prête à poser. */
async function comblement(fond: HTMLCanvasElement, trou: Uint8Array): Promise<Forme> {
  // Seul le voisinage du trou part, pas l'image entière (lourd sur une défilante).
  const cadre = cadreTrou(trou, fond.width, fond.height);
  const voisinage = document.createElement("canvas");
  voisinage.width = cadre.largeur;
  voisinage.height = cadre.hauteur;
  voisinage.getContext("2d")?.drawImage(fond, cadre.x, cadre.y, cadre.largeur, cadre.hauteur, 0, 0, cadre.largeur, cadre.hauteur);
  const png = voisinage.toDataURL("image/png").split(",")[1] ?? "";
  const r = await capturesCombler(png, versBase64(rognerMasque(trou, fond.width, cadre)));
  return { type: "retouche", ...r, x: r.x + cadre.x, y: r.y + cadre.y };
}

/** Les pixels du fond, la capture sans ses annotations. */
const pixelsDe = (fond: HTMLCanvasElement) => {
  const ctx = fond.getContext("2d");
  if (!ctx) throw "L'image n'est pas encore prête.";
  return ctx.getImageData(0, 0, fond.width, fond.height);
};

/** Plafond du PNG d'une retouche, en base64 : miroir de `stockage::RETOUCHE_MAX`. */
const RETOUCHE_MAX = 4 * 1024 * 1024;

/** Des pixels calculés, en retouche prête à poser ; aucune s'il n'y en a pas. */
function enRetouche(m: ReturnType<typeof copierDepuis>, geste: GesteRetouche): Forme[] {
  if (!m) return [];
  const c = document.createElement("canvas");
  c.width = m.largeur;
  c.height = m.hauteur;
  c.getContext("2d")?.putImageData(new ImageData(m.data, m.largeur, m.hauteur), 0, 0);
  const png = c.toDataURL("image/png").split(",")[1] ?? "";
  if (png.length > RETOUCHE_MAX) throw "Zone trop grande : procédez en plusieurs fois.";
  return [{ type: "retouche", x: m.x, y: m.y, largeur: m.largeur, hauteur: m.hauteur, png, geste }];
}

/** Le choix courant, lu au montage et écrit à chaque changement. */
function useChoixAnnotation(): [Choix, (changement: Partial<Choix>) => void] {
  const [choix, setChoix] = useState(lireChoix);
  return [
    choix,
    (changement) =>
      setChoix((avant) => {
        const apres = { ...avant, ...changement };
        try {
          localStorage.setItem(CLE_CHOIX, JSON.stringify(apres));
        } catch {
          // Stockage indisponible : le choix vaut pour cette fenêtre seulement.
        }
        return apres;
      }),
  ];
}

/** Les formes, leur historique, la forme choisie et le choix d'outil (ADR-006). */
export interface Edition {
  formes: Forme[];
  choix: Choix;
  /** Indice de la forme choisie, ou `null`. */
  choisie: number | null;
  peutAnnuler: boolean;
  peutRetablir: boolean;
  /** Un nouvel état des formes, annulable. */
  poser: (formes: Forme[]) => void;
  choisirForme: (indice: number | null) => void;
  /** Change l'outil (et lâche la forme), ou le style (et l'applique à la forme choisie). */
  choisir: (changement: Partial<Choix>) => void;
  annuler: () => void;
  retablir: () => void;
  supprimerChoisie: () => void;
  /** Repart de zéro, sans historique : une zone retracée. */
  vider: () => void;
  /** La même fonction sur le passé, le présent et le futur, sans engager de pas (ADR-018). */
  remanier: (f: (formes: Forme[]) => Forme[]) => void;
  /** Les étapes nommées de l'historique, et celle où l'on est (0.27). */
  etapes: { libelle: string; type: Forme["type"] | null }[];
  actuelle: number;
  allerA: (k: number) => void;
  /** Le panneau d'historique : ouvert par son bouton, et par Ctrl+Z ou Ctrl+Y. */
  historiqueOuvert: boolean;
  ouvrirHistorique: (ouvert: boolean) => void;
  /** La zone sélectionnée (0.28) : un calque, pas une forme, tant qu'on n'en fait rien. */
  selection: Contour | null;
  selectionner: (c: Contour | null) => void;
  /** Une zone a été copiée : Ctrl+V la colle. */
  peutColler: boolean;
  copierSelection: () => void;
  collerSelection: () => void;
  /** Rend la zone transparente (Suppr). */
  effacerSelection: () => void;
  /** Ne garde que la zone : le reste devient transparent, et l'image se rogne à elle. */
  garderSelection: () => void;
  /** Le morceau tiré hors de la sélection, posé et choisi pour être poussé encore. */
  poserMorceau: (m: Morceau) => void;
  /** Le canevas affiché, que « Sujet » envoie au modèle ; posé par `Annotation`. */
  toile: RefObject<HTMLCanvasElement | null>;
  /** La capture et ses retouches seules, sans les annotations (0.30) : ce que voient Supprimer et l'objet. */
  toileFond: RefObject<HTMLCanvasElement | null>;
  /** « Effacer le fond » (0.29, ADR-029) : par la couleur du bord, ou par le modèle local. */
  effacerFond: (methode: "uni" | "sujet") => void;
  /** Son menu : ici, et non dans la barre, pour qu'Échap le referme sans fermer la fiche. */
  fondOuvert: boolean;
  ouvrirFond: (ouvert: boolean) => void;
  /** Le menu ouvert de la colonne ou de la barre, un seul à la fois (0.31) : ici pour la même raison. */
  menu: string | null;
  ouvrirMenu: (menu: string | null) => void;
  detourageEnCours: boolean;
  erreurDetourage: string | null;
  /**
   * Un geste sur la capture elle-même (0.31) : `calcul` reçoit le fond à son tour et rend les
   * formes à poser, aucune pour ne rien faire. Les gestes passent l'un après l'autre : chacun
   * voit le fond avec celui d'avant posé.
   */
  retoucher: (calcul: (fond: HTMLCanvasElement) => Forme[] | Promise<Forme[]>, trait?: Trait) => void;
  /** Comble le trou (un octet par pixel du canevas) d'après ce qui l'entoure (0.30). */
  combler: (trou: Uint8Array, trait?: Trait) => void;
  retoucheEnCours: boolean;
  erreurRetouche: string | null;
  /** Les coups de pinceau dont le calcul n'est pas revenu. */
  traitsEnAttente: Trait[];
  /**
   * Attend les suppressions en file, puis rend les formes à jour : à appeler avant d'aplatir et
   * d'enregistrer, sinon une suppression pas encore revenue se perd (revue finale 0.30).
   */
  terminer: () => Promise<Forme[]>;
  /** L'objet sous le point (0.30), seul, ajouté à la sélection ou retiré d'elle. */
  selectionnerObjet: (p: Point, mode: "nouveau" | "ajouter" | "retirer") => void;
  /** Le sujet de l'image, par le modèle de détourage. */
  selectionnerSujet: () => void;
  /** Un objet ou le sujet est en calcul. */
  objetEnCours: boolean;
  remplirSelection: () => void;
  intervertirSelection: () => void;
  toutSelectionner: () => void;
  /** La couleur dominante de la zone prend celle de la palette (0.33). */
  recolorerSelection: () => void;
  /** Luminosité et contraste montrés sans être posés, sur la zone ou toute l'image. */
  apercuReglage: Reglage | null;
  montrerReglage: (luminosite: number, contraste: number) => void;
  poserReglage: (sorte: SorteReglage, luminosite?: number, contraste?: number) => void;
  /** Ce que mesure la règle : un calque, jamais enregistré. */
  regle: { a: Point; b: Point } | null;
  tirerRegle: (r: { a: Point; b: Point } | null) => void;
}

/**
 * L'état d'une annotation, et ses touches : Ctrl+Z, Ctrl+Y (ou Ctrl+Maj+Z), et
 * avec une forme choisie Suppr, Retour arrière et Échap. Écoutées en phase de
 * capture : ce qui est traité ici n'atteint pas les gestes de la page (Suppr
 * jette la capture, Échap ferme la sélection).
 */
export function useAnnotation(initiales: Forme[] = []): Edition {
  const [h, setH] = useState(() => historique(initiales));
  const [choisie, setChoisie] = useState<number | null>(null);
  const [choix, setChoix] = useChoixAnnotation();
  const [historiqueOuvert, ouvrirHistorique] = useState(false);
  const [fondOuvert, setFondOuvert] = useState(false);
  const [menu, setMenu] = useState<string | null>(null);
  const [apercuReglage, setApercuReglage] = useState<Reglage | null>(null);
  /** Où s'applique le réglage : lu à l'ouverture du menu, l'aperçu change ensuite les pixels que lit la baguette. */
  const zoneReglage = useRef<(Zone & { masque?: string }) | null>(null);
  const [regle, tirerRegle] = useState<{ a: Point; b: Point } | null>(null);
  const [selection, setSelection] = useState<Contour | null>(null);
  const [pressePapiers, setPressePapiers] = useState<Contour | null>(null);
  const toile = useRef<HTMLCanvasElement | null>(null);
  const toileFond = useRef<HTMLCanvasElement | null>(null);
  const [detourageEnCours, setDetourageEnCours] = useState(false);
  const [erreurDetourage, setErreurDetourage] = useState<string | null>(null);
  const [traitsEnAttente, setTraitsEnAttente] = useState<Trait[]>([]);
  const [calculs, setCalculs] = useState(0);
  const [erreurRetouche, setErreurRetouche] = useState<string | null>(null);
  const [objetEnCours, setObjetEnCours] = useState(false);
  /** La file des calculs de retouche. */
  const file = useRef<Promise<void>>(Promise.resolve());
  /** Monte quand les formes repartent de zéro ou tournent : un calcul d'avant ne se pose plus. */
  const generation = useRef(0);
  const { etapes, actuelle } = etapesHistorique(h);
  /** Les formes du dernier rendu, lues après une attente (le `h` d'une fermeture est figé). */
  const presentes = useRef(h.present);
  presentes.current = h.present;
  /** Un geste sur la zone sélectionnée : un morceau de plus, et la sélection s'efface. */
  const faireMorceau = (c: Contour, action: Morceau["action"], dx = 0, dy = 0) => {
    setSelection(null);
    setH((avant) => engager(avant, [...avant.present, { type: "morceau", ...c, dx, dy, action }]));
  };
  const lacher = () => {
    setChoisie(null);
    setSelection(null);
    tirerRegle(null);
  };

  /** La sélection en un octet par pixel du canevas, lue sur ce qu'il montre (la baguette en dépend). */
  const masqueSelection = (s: Contour | null): Uint8Array | null => {
    const c = toile.current;
    const ctx = c?.getContext("2d", { willReadFrequently: true });
    if (!s || !c || !ctx) return null;
    return masque(s, ctx.getImageData(0, 0, c.width, c.height));
  };
  /** Le masque d'un modèle (255 = dedans) devient la sélection, seul ou combiné à celle d'avant. */
  const selectionnerParModele = (calcul: Promise<ArrayBuffer>, largeur: number, avant: Uint8Array | null, mode: "nouveau" | "ajouter" | "retirer") => {
    setErreurRetouche(null);
    setObjetEnCours(true);
    const depart = generation.current;
    calcul
      .then((octets) => {
        if (generation.current !== depart) return;
        const m = new Uint8Array(octets).map((v) => (v >= 128 ? 1 : 0));
        setChoisie(null);
        setSelection(contourDepuisMasque(avant && mode !== "nouveau" ? combinerMasques(avant, m, mode) : m, largeur));
      })
      .catch((e) => {
        if (generation.current === depart) setErreurRetouche(String(e));
      })
      .finally(() => setObjetEnCours(false));
  };
  /** Les calculs en cours et en file ne se posent plus : l'image a changé sous eux, ou on les annule. */
  const ecarterCalculs = () => {
    generation.current++;
    setTraitsEnAttente([]);
    setErreurRetouche(null);
  };
  const edition: Edition = {
    formes: h.present,
    choix,
    choisie: choisie !== null && choisie < h.present.length ? choisie : null,
    peutAnnuler: h.passe.length > 0 || calculs > 0,
    peutRetablir: h.futur.length > 0,
    poser: (formes) => setH((avant) => engager(avant, formes)),
    choisirForme: setChoisie,
    choisir: (changement) => {
      setChoix(changement);
      // Ces réglages ne touchent à aucune forme, ni à la sélection.
      if (Object.keys(changement).every((k) => k === "diametre" || k === "comble")) return;
      if (changement.outil || changement.contour || changement.gomme || changement.copie || changement.baguette) {
        lacher();
      } else if (choisie !== null) {
        const style = { ...(changement.couleur && { couleur: changement.couleur }), ...(changement.taille !== undefined && { taille: changement.taille }) };
        const { symbole, plein } = changement;
        const refaite = (f: Forme): Forme => {
          const r = restyler(f, style);
          // Un symbole choisi remplace celui du tampon choisi (ADR-014).
          if (symbole && r.type === "tampon") return { ...r, symbole };
          if (plein !== undefined && REMPLISSABLES.includes(r.type)) return { ...r, plein } as Forme;
          return r;
        };
        setH((avant) => engager(avant, avant.present.map((f, i) => (i === choisie ? refaite(f) : f))));
      }
    },
    annuler: () => {
      // Pendant un calcul, le dernier geste est la suppression qui attend : c'est elle qu'on annule,
      // et l'historique ne bouge pas (sinon son retour vidait le Rétablir).
      // ponytail: tous les calculs en file partent ensemble ; un par un si l'on en enchaîne beaucoup.
      if (calculs > 0) {
        ecarterCalculs();
        return;
      }
      lacher();
      setH(annuler);
    },
    retablir: () => {
      lacher();
      setH(retablir);
    },
    supprimerChoisie: () => {
      if (choisie === null) return;
      setChoisie(null);
      setH((avant) => engager(avant, avant.present.filter((_, i) => i !== choisie)));
    },
    vider: () => {
      ecarterCalculs();
      lacher();
      setPressePapiers(null);
      setH(historique([]));
    },
    remanier: (f) => {
      // L'image tourne : une zone sélectionnée ou copiée n'y correspond plus, ni un calcul en cours.
      ecarterCalculs();
      lacher();
      setPressePapiers(null);
      setH((avant) => remanierHistorique(avant, f));
    },
    etapes,
    actuelle,
    allerA: (k) => {
      lacher();
      setH((avant) => allerA(avant, k));
    },
    historiqueOuvert,
    ouvrirHistorique,
    selection,
    selectionner: (c) => {
      setChoisie(null);
      setSelection(c);
    },
    peutColler: pressePapiers !== null,
    copierSelection: () => {
      if (selection) setPressePapiers(selection);
    },
    collerSelection: () => {
      if (!pressePapiers) return;
      // ponytail: le morceau collé reprend les pixels de sa zone au dessin, pas ceux du moment de la copie.
      setSelection(null);
      setChoisie(h.present.length);
      setH((avant) => engager(avant, [...avant.present, { type: "morceau", ...pressePapiers, dx: DECALAGE_COLLE, dy: DECALAGE_COLLE, action: "copier" }]));
    },
    effacerSelection: () => {
      if (selection) faireMorceau(selection, "effacer");
    },
    garderSelection: () => {
      if (selection) faireMorceau(selection, "garder");
    },
    poserMorceau: (m) => {
      const zone = m.action === "deplacer" && choix.comble ? masqueSelection(selection) : null;
      if (zone) {
        // ponytail: seule la capture bouge, pas les annotations posées dessus (elles se déplacent une à une).
        setSelection(null);
        courante.current.retoucher(async (fond) => {
          const avant = pixelsDe(fond);
          const trou = await comblement(fond, zone);
          const pris = zone.map((v) => (v ? 255 : 0));
          return [trou, ...enRetouche(copierDepuis(avant, decalerMasque(pris, fond.width, m.dx, m.dy), -m.dx, -m.dy, false), "deplacement")];
        });
        return;
      }
      setSelection(null);
      setChoisie(h.present.length);
      setH((avant) => engager(avant, [...avant.present, m]));
    },
    toile,
    toileFond,
    effacerFond: (methode) => {
      setErreurDetourage(null);
      if (methode === "uni") {
        lacher();
        setH((avant) => engager(avant, [...avant.present, { type: "detourage", methode: "uni" }]));
        return;
      }
      const c = toile.current;
      if (!c || detourageEnCours) return;
      lacher();
      // Le modèle voit l'image telle qu'affichée : formes posées et orientation comprises.
      const { width: largeur, height: hauteur } = c;
      const png = c.toDataURL("image/png").split(",")[1] ?? "";
      setDetourageEnCours(true);
      capturesDetourer(png)
        .then((octets) => {
          const masque = encoderMasque(new Uint8Array(octets));
          setH((avant) => engager(avant, [...avant.present, { type: "detourage", methode: "sujet", largeur, hauteur, masque }]));
        })
        .catch((e) => setErreurDetourage(String(e)))
        .finally(() => setDetourageEnCours(false));
    },
    fondOuvert,
    // Rouvrir le menu ne remontre pas l'erreur d'un essai d'avant.
    ouvrirFond: (ouvert) => {
      if (ouvert && !detourageEnCours) setErreurDetourage(null);
      setFondOuvert(ouvert);
    },
    menu,
    ouvrirMenu: (m) => {
      if (m === "reglages") {
        const pris = masqueSelection(selection);
        const fond = toileFond.current;
        zoneReglage.current = pris && fond ? decouperMasque(pris.map((v) => (v ? 255 : 0)), fond.width) : fond && { x: 0, y: 0, largeur: fond.width, hauteur: fond.height };
      }
      setApercuReglage(null);
      setMenu(m);
    },
    apercuReglage,
    montrerReglage: (luminosite, contraste) => {
      const z = zoneReglage.current;
      setApercuReglage(z && (luminosite || contraste) ? { type: "reglage", sorte: "lumiere", ...z, luminosite, contraste } : null);
    },
    poserReglage: (sorte, luminosite, contraste) => {
      const z = zoneReglage.current;
      courante.current.ouvrirMenu(null);
      if (z) courante.current.retoucher(() => [{ type: "reglage", sorte, ...z, ...(sorte === "lumiere" && { luminosite, contraste }) }]);
    },
    recolorerSelection: () => {
      const m = masqueSelection(selection);
      if (!m || !selection) return;
      const parCouleur = selection.contour === "baguette" || selection.contour === "masque";
      courante.current.retoucher((fond) => enRetouche(recolorer(pixelsDe(fond), m, choix.couleur, parCouleur), "couleur"));
    },
    regle,
    tirerRegle,
    detourageEnCours,
    erreurDetourage,
    combler: (trou, trait) => courante.current.retoucher(async (fond) => [await comblement(fond, trou)], trait),
    retoucher: (calcul, trait) => {
      setErreurRetouche(null);
      if (trait) setTraitsEnAttente((t) => [...t, trait]);
      setCalculs((n) => n + 1);
      const depart = generation.current;
      file.current = file.current.then(async () => {
        try {
          // Écarté pendant qu'il attendait son tour : il ne part pas (son trou est à l'ancienne image).
          if (generation.current !== depart) return;
          // Le fond lu à son tour : la retouche d'avant y est déjà (posée sous `flushSync`).
          const fond = toileFond.current;
          if (!fond) throw "L'image n'est pas encore prête.";
          const posees = await calcul(fond);
          if (posees.length === 0) return;
          await preparerRetouches(posees);
          if (generation.current !== depart) return;
          flushSync(() => setH((avant) => engager(avant, [...avant.present, ...posees])));
        } catch (e) {
          if (generation.current === depart) setErreurRetouche(String(e));
        } finally {
          // Écarté, sa file de traits a déjà été vidée.
          if (trait && generation.current === depart) setTraitsEnAttente((t) => t.slice(1));
          setCalculs((n) => n - 1);
        }
      });
    },
    retoucheEnCours: calculs > 0,
    erreurRetouche,
    traitsEnAttente,
    terminer: async () => {
      await file.current;
      return presentes.current;
    },
    objetEnCours,
    selectionnerObjet: (p, mode) => {
      const fond = toileFond.current;
      if (!fond || objetEnCours) return;
      const avant = mode === "nouveau" ? null : masqueSelection(selection);
      const png = fond.toDataURL("image/png").split(",")[1] ?? "";
      selectionnerParModele(capturesObjet(png, p.x, p.y), fond.width, avant, mode);
    },
    selectionnerSujet: () => {
      const fond = toileFond.current;
      if (!fond || objetEnCours) return;
      lacher();
      const png = fond.toDataURL("image/png").split(",")[1] ?? "";
      selectionnerParModele(capturesDetourer(png), fond.width, null, "nouveau");
    },
    remplirSelection: () => {
      // La sélection reste : on peut l'intervertir, la remplir encore.
      const m = masqueSelection(selection);
      if (m) courante.current.combler(m);
    },
    intervertirSelection: () => {
      const c = toile.current;
      if (!c) return;
      const m = masqueSelection(selection) ?? new Uint8Array(c.width * c.height);
      setChoisie(null);
      setSelection(contourDepuisMasque(intervertirMasque(m), c.width));
    },
    toutSelectionner: () => {
      const c = toile.current;
      if (!c) return;
      setChoisie(null);
      setSelection({ contour: "rectangle", x: 0, y: 0, largeur: c.width, hauteur: c.height });
    },
  };
  const courante = useRef(edition);
  courante.current = edition;

  useEffect(() => {
    function surTouche(evenement: KeyboardEvent) {
      const cible = evenement.target as HTMLElement | null;
      const e = courante.current;
      // Dans un champ, seules ses propres touches comptent ; Échap y referme quand même son menu.
      const champ = cible && (cible.tagName === "INPUT" || cible.tagName === "TEXTAREA" || cible.isContentEditable);
      if (champ && !(e.menu && evenement.key === "Escape")) return;
      const touche = evenement.key.toLowerCase();
      // Revenir en arrière montre où l'on est : le panneau d'historique s'ouvre, sans animation.
      // Échap referme d'abord l'historique : ni la zone, ni la forme, ni la sélection, ni la fiche.
      if (e.historiqueOuvert && evenement.key === "Escape") e.ouvrirHistorique(false);
      // Échap referme le menu « Effacer le fond » d'abord, et rend la main à son bouton.
      else if (e.fondOuvert && evenement.key === "Escape") {
        e.ouvrirFond(false);
        document.querySelector<HTMLElement>('[data-testid="annotation-effacer-fond"]')?.focus();
      }
      else if (e.menu && evenement.key === "Escape") {
        e.ouvrirMenu(null);
        document.querySelector<HTMLElement>(`[data-menu="${e.menu}"]`)?.focus();
      }
      else if (e.regle && evenement.key === "Escape") e.tirerRegle(null);
      // La zone sélectionnée passe avant la page : Suppr la rend transparente au lieu de jeter la capture.
      else if (e.selection && (evenement.key === "Delete" || evenement.key === "Backspace")) e.effacerSelection();
      else if (e.selection && evenement.key === "Escape") e.selectionner(null);
      // Le diamètre du pinceau, comme dans Photoshop.
      else if (estPinceau(e.choix) && !evenement.ctrlKey && (evenement.key === "[" || evenement.key === "]")) {
        e.choisir({ diametre: diametreSuivant(e.choix.diametre, evenement.key === "]" ? 1 : -1) });
      }
      else if (evenement.ctrlKey && evenement.shiftKey && touche === "i") {
        evenement.preventDefault();
        e.intervertirSelection();
      } else if (evenement.ctrlKey && !evenement.shiftKey && touche === "a") {
        evenement.preventDefault();
        e.toutSelectionner();
      } else if (e.selection && evenement.ctrlKey && touche === "c") e.copierSelection();
      else if (e.peutColler && evenement.ctrlKey && touche === "v") e.collerSelection();
      else if (evenement.ctrlKey && touche === "z" && !evenement.shiftKey) {
        e.annuler();
        e.ouvrirHistorique(true);
      } else if (evenement.ctrlKey && (touche === "y" || touche === "z")) {
        e.retablir();
        e.ouvrirHistorique(true);
      }
      else if (e.choisie !== null && (evenement.key === "Delete" || evenement.key === "Backspace")) e.supprimerChoisie();
      else if (e.choisie !== null && evenement.key === "Escape") e.choisirForme(null);
      else return;
      evenement.preventDefault();
      evenement.stopImmediatePropagation();
    }
    window.addEventListener("keydown", surTouche, true);
    return () => window.removeEventListener("keydown", surTouche, true);
  }, []);

  return edition;
}

export interface AnnotationPoignee {
  /** L'image annotée telle qu'affichée, en PNG encodé en base64. */
  aplatir: () => string;
  /** La largeur d'un texte à `px` pixels, mesurée par le canevas : l'orientation d'un texte s'en sert (ADR-018). */
  mesurer: Mesure;
}

interface AnnotationProps {
  ref?: Ref<AnnotationPoignee>;
  image: HTMLImageElement;
  /** Partie de l'image montrée, en pixels de l'image. */
  zone: Zone;
  /** Échelle de l'écran d'origine : épaisseur des traits et taille du texte. */
  echelle: number;
  edition: Edition;
  /** L'orientation affichée (ADR-018) : 0 hors de la réédition, l'image est dessinée telle quelle. */
  orientation?: number;
  className?: string;
}

interface Point {
  x: number;
  y: number;
}

/** Ce que tire l'appui en cours sur une forme posée. */
type Geste = { forme: number; origine: Forme; depart: Point; poignee: Poignee | null };

/** Le chemin SVG d'une sélection tracée, en pixels du canevas. */
function cheminContour(c: Contour): string {
  if (c.contour === "lasso" && c.points) return `M${c.points.join(" ")}Z`;
  if (c.contour === "ellipse") {
    const [rx, ry] = [c.largeur / 2, c.hauteur / 2];
    return `M${c.x} ${c.y + ry}a${rx} ${ry} 0 1 0 ${c.largeur} 0a${rx} ${ry} 0 1 0 ${-c.largeur} 0Z`;
  }
  return `M${c.x} ${c.y}h${c.largeur}v${c.hauteur}h${-c.largeur}Z`;
}

/** Le damier qui montre la transparence sous l'image : rien ne s'en voit tant qu'elle est opaque. */
const DAMIER: CSSProperties = { background: "repeating-conic-gradient(#d4d4d8 0 25%, #fafafa 0 50%) 0 0 / 16px 16px" };

const CURSEUR_POIGNEE: Record<Poignee, string> = { no: "nwse-resize", se: "nwse-resize", ne: "nesw-resize", so: "nesw-resize", a: "grab", b: "grab" };

/** Le morceau de la zone sélectionnée tirée jusqu'au point. */
function morceauTire(selection: Contour, t: { depart: Point; copie: boolean }, p: Point): Morceau {
  return { type: "morceau", ...selection, dx: Math.round(p.x - t.depart.x), dy: Math.round(p.y - t.depart.y), action: t.copie ? "copier" : "deplacer" };
}

/** Le masque (0 à 255) en forme de gomme, aucune s'il est vide. */
function gomme(m: Uint8Array, largeur: number): Forme[] {
  const z = decouperMasque(m, largeur);
  return z ? [{ type: "gomme", ...z }] : [];
}

/** Le tracé au pinceau rond : un seul point fait un disque. */
function tracerTrait(ctx: CanvasRenderingContext2D, points: readonly number[], diametre: number) {
  ctx.lineWidth = diametre;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(points[0], points[1]);
  for (let i = 0; i + 1 < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
  ctx.stroke();
}

/** L'aperçu de la gomme simple. */
function gommerTrait(ctx: CanvasRenderingContext2D, points: readonly number[], diametre: number) {
  ctx.save();
  ctx.globalCompositeOperation = "destination-out";
  tracerTrait(ctx, points, diametre);
  ctx.restore();
}

/** L'aperçu du tampon : le trait, rempli du fond décalé. `tampon` est un canevas de travail. */
function dupliquerTrait(ctx: CanvasRenderingContext2D, tampon: HTMLCanvasElement, fond: HTMLCanvasElement, points: readonly number[], diametre: number, ecart: Point) {
  tampon.width = fond.width;
  tampon.height = fond.height;
  const t = tampon.getContext("2d");
  if (!t) return;
  tracerTrait(t, points, diametre);
  t.globalCompositeOperation = "source-in";
  t.drawImage(fond, -ecart.x, -ecart.y);
  ctx.drawImage(tampon, 0, 0);
}

/** La forme tirée jusqu'au point : déplacée par son corps, redimensionnée par une poignée. */
function suivre(geste: Geste, p: Point): Forme {
  return geste.poignee ? tirer(geste.origine, geste.poignee, p) : deplacer(geste.origine, p.x - geste.depart.x, p.y - geste.depart.y);
}

/**
 * Le canevas d'annotation, partagé par la fenêtre de sélection et par la
 * réédition depuis la galerie. Il porte l'image et ses formes à la résolution
 * de l'image : l'aplatir, c'est lire ce qu'il affiche. Le cadre de la forme
 * choisie est un calque HTML, que l'aplatissement ne voit pas.
 */
export function Annotation({ ref, image, zone, echelle, edition, orientation = 0, className }: AnnotationProps) {
  const canevas = useRef<HTMLCanvasElement>(null);
  const champ = useRef<HTMLInputElement>(null);
  const depart = useRef<Point | null>(null);
  /** Les points du crayon en cours, à plat. */
  const trace = useRef<number[]>([]);
  const geste = useRef<Geste | null>(null);
  /** La zone sélectionnée qu'on tire : coupée, ou copiée avec Ctrl (0.28). */
  const tire = useRef<{ depart: Point; copie: boolean } | null>(null);
  const teinte = useRef<HTMLCanvasElement>(null);
  /** L'appui a choisi, tiré ou lâché une forme : le clic qui suit ne pose rien. */
  const clicPris = useRef(false);
  const saisieEnCours = useRef<Point | null>(null);
  const [brouillon, setBrouillon] = useState<Forme | null>(null);
  /** La forme choisie telle qu'on la tire, avant de la poser. */
  const [apercu, setApercu] = useState<Forme | null>(null);
  const [saisie, setSaisie] = useState<(Point & { ratio: number }) | null>(null);
  const [curseur, setCurseur] = useState<string | null>(null);
  /** Supprimer (0.30) : le coup de pinceau en cours, et le point sous la souris pour son cercle. */
  const [traitEnCours, setTraitEnCours] = useState<number[] | null>(null);
  const [survol, setSurvol] = useState<Point | null>(null);
  /** Duplication (0.32) : le point recopié, puis l'écart qui le lie au pinceau dès le premier trait. */
  const [source, setSource] = useState<{ point: Point; ecart: Point | null } | null>(null);
  /** La pièce qu'on glisse : l'écart entre la zone entourée et celle qui va la couvrir. */
  const [glisse, setGlisse] = useState<Point | null>(null);
  const tampon = useRef<HTMLCanvasElement | null>(null);
  // L'image tourne ou change : la source n'y correspond plus.
  useEffect(() => setSource(null), [image, orientation, zone.x, zone.y, zone.largeur, zone.hauteur]);
  const racine = useRef<HTMLDivElement>(null);
  /** Monte quand des retouches viennent d'être décodées : le canevas se redessine. */
  const [decodees, setDecodees] = useState(0);
  /** Ce que porte le fond dessiné : on ne le refait que si cela change. */
  const fondDessine = useRef<{ image: HTMLImageElement; zone: string; orientation: number; pretes: boolean; duFond: Forme[] } | null>(null);
  /** La zone qu'on trace : la sélection ne change qu'au relâchement, sinon la barre s'allonge et l'image bouge sous la main. */
  const [contourEnCours, setContourEnCours] = useState<Contour | null>(null);
  const { formes, choix, choisie } = edition;
  const selection = contourEnCours ?? edition.selection;
  const { outil, couleur, taille, plein, diametre } = choix;
  const pinceau = estPinceau(choix);
  const choisirCourant = useRef(edition.choisir);
  choisirCourant.current = edition.choisir;
  const diametreCourant = useRef(diametre);
  diametreCourant.current = diametre;
  const pinceauCourant = useRef(pinceau);
  pinceauCourant.current = pinceau;

  // Ctrl+molette règle le pinceau tant qu'il est l'outil ; la visionneuse ne zoome pas.
  useEffect(() => {
    const r = racine.current;
    if (!r) return;
    function molette(evenement: WheelEvent) {
      if (!pinceauCourant.current || !evenement.ctrlKey) return;
      evenement.preventDefault();
      evenement.stopPropagation();
      choisirCourant.current({ diametre: diametreSuivant(diametreCourant.current, evenement.deltaY < 0 ? 1 : -1) });
    }
    r.addEventListener("wheel", molette, { passive: false });
    return () => r.removeEventListener("wheel", molette);
  }, []);
  const piece = outil === "duplication" && choix.copie === "piece";
  const duplique = outil === "duplication" && !piece;
  const selectionne = outil === "selection" || outil === "baguette" || piece;
  /** La forme de sélection que trace l'outil ; la pièce s'entoure au lasso. */
  const aTracer = piece ? "lasso" : outil === "selection" && choix.contour !== "objet" ? choix.contour : null;
  const style = { couleur, taille };
  /** Le style d'une forme neuve : l'aplat seulement là où il a un sens. */
  const styleNeuf = REMPLISSABLES.includes(outil) && plein ? { ...style, plein: true } : style;

  const affichees = apercu && choisie !== null ? formes.map((f, i) => (i === choisie ? apercu : f)) : formes;

  const duFond = affichees.filter(estFond);
  const pretes = retouchesPretes(duFond);
  // Une capture rouverte, une retouche revenue : ses PNG se décodent, puis tout se redessine.
  useEffect(() => {
    if (!pretes) void preparerRetouches(duFond).then(() => setDecodees((n) => n + 1));
  });

  // En layout : le canevas est à jour avant tout clic sur « Enregistrer ».
  useLayoutEffect(() => {
    const ctx = canevas.current?.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;
    // Le fond, la capture et ce qui la change (0.30), ne se refait que quand l'un d'eux change :
    // un mouvement de souris ne redessine que les annotations, un geste de plus ne pose que lui.
    const cle = fondDessine.current;
    const cleZone = `${zone.x},${zone.y},${zone.largeur},${zone.hauteur}`;
    const suite = cle && cle.image === image && cle.zone === cleZone && cle.orientation === orientation && cle.pretes === pretes && cle.duFond.every((f, i) => f === duFond[i]);
    let fond = edition.toileFond.current;
    if (suite && fond) {
      const f = fond.getContext("2d");
      if (f && duFond.length > cle.duFond.length) {
        dessinerFond(f, duFond.slice(cle.duFond.length), duFond);
        cle.duFond = duFond;
      }
    } else {
      fond ??= document.createElement("canvas");
      fond.width = zone.largeur;
      fond.height = zone.hauteur;
      // Les gommes et le tampon relisent ses pixels à chaque geste.
      const f = fond.getContext("2d", { willReadFrequently: true });
      if (!f) return;
      f.clearRect(0, 0, zone.largeur, zone.hauteur);
      if (orientation === 0) {
        f.drawImage(image, zone.x, zone.y, zone.largeur, zone.hauteur, 0, 0, zone.largeur, zone.hauteur);
      } else {
        // ADR-018 : l'image entière, orientée au dessin ; la zone est alors sa taille orientée.
        // ponytail: deux branches plutôt qu'une matrice qui porterait aussi la zone de la sélection.
        f.setTransform(...matriceOrientation(orientation, image.naturalWidth, image.naturalHeight));
        f.drawImage(image, 0, 0);
        f.setTransform(1, 0, 0, 1, 0, 0);
      }
      dessinerFond(f, duFond);
      edition.toileFond.current = fond;
      fondDessine.current = { image, zone: cleZone, orientation, pretes, duFond };
    }
    ctx.clearRect(0, 0, zone.largeur, zone.hauteur);
    ctx.drawImage(fond, 0, 0);
    if (edition.apercuReglage) dessinerFond(ctx, [edition.apercuReglage], duFond);
    // La gomme se voit sous la main, les annotations par-dessus, comme une fois posée.
    if (traitEnCours && outil === "gomme" && choix.gomme === "normale") gommerTrait(ctx, traitEnCours, diametre);
    if (traitEnCours && duplique && source?.ecart) dupliquerTrait(ctx, (tampon.current ??= document.createElement("canvas")), fond, traitEnCours, diametre, source.ecart);
    if (glisse && selection) {
      // La pièce se voit en place pendant qu'on cherche la zone qui la couvrira.
      ctx.save();
      ctx.clip(new Path2D(cheminContour(selection)));
      ctx.drawImage(fond, -glisse.x, -glisse.y);
      ctx.restore();
    }
    dessinerFormes(ctx, (brouillon ? [...affichees, brouillon] : affichees).filter((f) => !estFond(f)), echelle);
  }, [image, zone.x, zone.y, zone.largeur, zone.hauteur, affichees, brouillon, echelle, orientation, decodees, traitEnCours, glisse, edition.apercuReglage]);

  // La zone de la baguette se teinte pixel par pixel : son contour n'est pas un chemin.
  useLayoutEffect(() => {
    const t = teinte.current?.getContext("2d");
    const source = canevas.current?.getContext("2d", { willReadFrequently: true });
    if (!t || !source || (selection?.contour !== "baguette" && selection?.contour !== "masque")) return;
    const pixels = source.getImageData(0, 0, zone.largeur, zone.hauteur);
    const m = masque(selection, pixels);
    const sortie = t.createImageData(zone.largeur, zone.hauteur);
    for (let i = 0; i < m.length; i++) if (m[i]) sortie.data.set([59, 130, 246, 90], i * 4);
    t.putImageData(sortie, 0, 0);
  }, [selection, affichees, zone.largeur, zone.hauteur]);

  /** Ratio d'affichage : pixels CSS par pixel du canevas. */
  const ratio = () => {
    const c = canevas.current;
    return c && c.width > 0 ? c.getBoundingClientRect().width / c.width : 1;
  };

  const mesure: Mesure = (texte, px) => {
    const ctx = canevas.current?.getContext("2d");
    if (!ctx) return texte.length * px * 0.6;
    ctx.font = police(px);
    return ctx.measureText(texte).width;
  };

  useImperativeHandle(ref, () => ({
    aplatir: () => canevas.current?.toDataURL("image/png").split(",")[1] ?? "",
    mesurer: mesure,
  }));

  function point(evenement: { clientX: number; clientY: number }): Point {
    const cadre = canevas.current?.getBoundingClientRect();
    if (!cadre) return { x: 0, y: 0 };
    const r = ratio();
    return { x: (evenement.clientX - cadre.left) / r, y: (evenement.clientY - cadre.top) / r };
  }

  /** La poignée de la forme choisie sous le point, s'il y en a une. */
  function poigneeSous(p: Point): Poignee | null {
    if (choisie === null) return null;
    const portee = MARGE_POIGNEE / ratio();
    return poignees(formes[choisie]).find((q) => Math.hypot(q.x - p.x, q.y - p.y) <= portee)?.id ?? null;
  }

  const sous = (p: Point) => formeSous(formes, p, echelle, MARGE_CLIC / ratio(), mesure);

  function formeEntre(a: Point, b: Point): Forme | null {
    if (outil === "rectangle" || outil === "ellipse" || outil === "triangle" || outil === "pixellisation" || outil === "projecteur" || outil === "loupe") {
      return { type: outil, x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), largeur: Math.abs(b.x - a.x), hauteur: Math.abs(b.y - a.y), ...styleNeuf };
    }
    if (outil === "fleche" || outil === "surligneur" || outil === "ligne") return { type: outil, x1: a.x, y1: a.y, x2: b.x, y2: b.y, ...style };
    if (outil === "crayon") return { type: "crayon", points: [...trace.current], ...style };
    if (outil === "libre") return { type: "libre", points: [...trace.current], ...styleNeuf };
    return null;
  }

  function validerTexte() {
    const position = saisieEnCours.current;
    if (!position) return;
    saisieEnCours.current = null;
    setSaisie(null);
    const texte = champ.current?.value.trim() ?? "";
    if (texte) edition.poser([...formes, { type: "texte", x: position.x, y: position.y, texte, ...style }]);
  }

  /** Arrondi au dixième de pixel : un tracé de crayon n'a pas besoin de plus. */
  const net = (n: number) => Math.round(n * 10) / 10;

  /** Les deux gestes qui ne se devinent pas, dits tant qu'ils n'ont pas commencé. */
  const aide = duplique && !source ? "Ctrl+clic sur la zone à recopier, puis peignez." : piece && !selection ? "Entourez le défaut, puis glissez-le vers une zone propre." : null;
  const choisieAffichee = choisie !== null ? affichees[choisie] : null;
  const pourcent = (v: number, total: number) => `${(v / total) * 100}%`;

  return (
    // Un appui sur l'annotation, quel que soit l'outil, ne retrace pas la zone qui la porte.
    <div ref={racine} className={cn("relative", className)} onPointerDown={(evenement) => evenement.stopPropagation()}>
      <canvas
        ref={(c) => {
          canevas.current = c;
          edition.toile.current = c;
        }}
        width={zone.largeur}
        height={zone.hauteur}
        data-testid="annotation-canevas"
        className="block size-full"
        style={{ ...DAMIER, cursor: (pinceau && edition.retoucheEnCours) || edition.objetEnCours ? "progress" : pinceau ? (diametre * ratio() >= 10 ? "none" : "crosshair") : (curseur ?? (outil === "texte" ? "text" : "crosshair")) }}
        onPointerLeave={() => setSurvol(null)}
        onPointerDown={(evenement) => {
          clicPris.current = false;
          if (evenement.button !== 0) return;
          const p = point(evenement);
          // Le pot de peinture verse là où l'on clique, même sur une forme : il ne choisit rien.
          if (outil === "remplissage") {
            if (choisie !== null) edition.choisirForme(null);
            return;
          }
          // La règle mesure par-dessus tout, sans rien choisir (0.33).
          if (outil === "regle") {
            if (choisie !== null) edition.choisirForme(null);
            clicPris.current = true;
            edition.tirerRegle(null);
            depart.current = { x: Math.round(p.x), y: Math.round(p.y) };
            evenement.currentTarget.setPointerCapture(evenement.pointerId);
            return;
          }
          // D'un clic, la zone de couleur proche devient transparente (0.31).
          if (outil === "gomme" && choix.gomme === "magique") {
            if (choisie !== null) edition.choisirForme(null);
            clicPris.current = true;
            edition.retoucher((fond) => {
              const pixels = pixelsDe(fond);
              if (p.x < 0 || p.y < 0 || p.x >= fond.width || p.y >= fond.height || pixel(pixels, p.x, p.y)[3] === 0) return [];
              return gomme(region(pixels, p.x, p.y).map((v) => v * 255), fond.width);
            });
            return;
          }
          // Les pinceaux peignent par-dessus tout, flèches comprises : ils ne choisissent rien (0.30).
          if (pinceau) {
            if (choisie !== null) edition.choisirForme(null);
            clicPris.current = true;
            if (duplique) {
              // Ctrl+clic prend la source ; sans elle, le pinceau n'a rien à recopier.
              if (evenement.ctrlKey) setSource({ point: p, ecart: null });
              if (evenement.ctrlKey || !source) return;
              if (!source.ecart) setSource({ ...source, ecart: { x: Math.round(source.point.x - p.x), y: Math.round(source.point.y - p.y) } });
            }
            depart.current = p;
            trace.current = [net(p.x), net(p.y)];
            setTraitEnCours([...trace.current]);
            evenement.currentTarget.setPointerCapture(evenement.pointerId);
            return;
          }
          // Le mode Objet choisit au clic, sans rien tirer : Maj ajoute, Ctrl retire (0.30).
          if (outil === "selection" && choix.contour === "objet") {
            if (choisie !== null) edition.choisirForme(null);
            clicPris.current = true;
            edition.selectionnerObjet(p, evenement.shiftKey ? "ajouter" : evenement.ctrlKey ? "retirer" : "nouveau");
            return;
          }
          // Dans la zone sélectionnée, l'appui la tire : coupée, ou copiée avec Ctrl.
          if (selectionne && selection && dansContour(selection, p)) {
            tire.current = { depart: p, copie: evenement.ctrlKey };
            clicPris.current = true;
            evenement.currentTarget.setPointerCapture(evenement.pointerId);
            return;
          }
          const poignee = poigneeSous(p);
          const dessous = poignee !== null ? choisie : sous(p);
          // Les outils de sélection ne reprennent que les morceaux : une flèche ne les gêne pas pour tracer.
          const touchee = selectionne && dessous !== null && formes[dessous].type !== "morceau" ? null : dessous;
          if (touchee !== null) {
            edition.choisirForme(touchee);
            geste.current = { forme: touchee, origine: formes[touchee], depart: p, poignee };
            clicPris.current = true;
            evenement.currentTarget.setPointerCapture(evenement.pointerId);
            return;
          }
          // Hors de toute forme, l'appui lâche la forme choisie, sans rien tracer.
          if (choisie !== null) {
            edition.choisirForme(null);
            clicPris.current = true;
            return;
          }
          if (outil === "texte" || outil === "etape" || outil === "tampon") return;
          if (outil === "baguette") {
            // La zone de couleur proche du point, lue sur ce que le canevas montre.
            clicPris.current = true;
            const ctx = canevas.current?.getContext("2d", { willReadFrequently: true });
            if (!ctx) return;
            if (choix.baguette === "partout") {
              const pixels = ctx.getImageData(0, 0, zone.largeur, zone.hauteur);
              edition.selectionner(contourDepuisMasque(procheDe(pixels, pixel(pixels, p.x, p.y), new Uint8Array(zone.largeur * zone.hauteur).fill(1)), zone.largeur));
              return;
            }
            const b = boiteMasque(region(ctx.getImageData(0, 0, zone.largeur, zone.hauteur), p.x, p.y), zone.largeur);
            edition.selectionner(b && { contour: "baguette", ...b, gx: Math.floor(p.x), gy: Math.floor(p.y) });
            return;
          }
          if (selection && !aTracer) edition.selectionner(null);
          depart.current = p;
          trace.current = [net(p.x), net(p.y)];
          evenement.currentTarget.setPointerCapture(evenement.pointerId);
        }}
        onPointerMove={(evenement) => {
          const p = point(evenement);
          if (pinceau) setSurvol(p);
          if (pinceau && depart.current) {
            trace.current.push(net(p.x), net(p.y));
            setTraitEnCours([...trace.current]);
          } else if (outil === "regle" && depart.current) {
            const a = depart.current;
            const b = { x: Math.round(p.x), y: Math.round(p.y) };
            // Maj tient la mesure droite.
            const axe = Math.abs(b.x - a.x) > Math.abs(b.y - a.y) ? "y" : "x";
            if (evenement.shiftKey) b[axe] = a[axe];
            edition.tirerRegle(a.x === b.x && a.y === b.y ? null : { a, b });
          } else if (tire.current && selection) {
            if (piece) setGlisse({ x: Math.round(p.x - tire.current.depart.x), y: Math.round(p.y - tire.current.depart.y) });
            else setBrouillon(morceauTire(selection, tire.current, p));
          } else if (geste.current) {
            setApercu(suivre(geste.current, p));
          } else if (depart.current && aTracer) {
            if (aTracer === "lasso") trace.current.push(net(p.x), net(p.y));
            setContourEnCours(contourTrace(aTracer, depart.current, p, trace.current));
          } else if (depart.current) {
            if (outil === "crayon" || outil === "libre") trace.current.push(net(p.x), net(p.y));
            setBrouillon(formeEntre(depart.current, p));
          } else {
            const poignee = poigneeSous(p);
            const dessus = sous(p);
            const reprise = dessus !== null && (!selectionne || formes[dessus].type === "morceau");
            setCurseur(selectionne && selection && dansContour(selection, p) ? "move" : poignee ? CURSEUR_POIGNEE[poignee] : reprise ? "move" : null);
          }
        }}
        onPointerUp={(evenement) => {
          const t = tire.current;
          if (t) {
            tire.current = null;
            setBrouillon(null);
            setGlisse(null);
            const fin = point(evenement);
            if (piece) {
              const [dx, dy] = [Math.round(fin.x - t.depart.x), Math.round(fin.y - t.depart.y)];
              if (!selection || Math.hypot(dx, dy) * ratio() < 2) return;
              edition.selectionner(null);
              edition.retoucher((fond) => {
                const pixels = pixelsDe(fond);
                return enRetouche(copierDepuis(pixels, masque(selection, pixels).map((v) => v * 255), dx, dy, true), "piece");
              });
              return;
            }
            // Un clic dans la zone, sans glisser, la laisse sélectionnée.
            if (selection && Math.hypot(fin.x - t.depart.x, fin.y - t.depart.y) * ratio() >= 2) edition.poserMorceau(morceauTire(selection, t, fin));
            return;
          }
          const g = geste.current;
          if (g) {
            geste.current = null;
            setApercu(null);
            const fin = point(evenement);
            // Un clic sans glisser choisit la forme, sans rien changer.
            if (Math.hypot(fin.x - g.depart.x, fin.y - g.depart.y) * ratio() >= 2) {
              const tiree = suivre(g, fin);
              edition.poser(formes.map((f, i) => (i === g.forme ? tiree : f)));
            }
            return;
          }
          const debut = depart.current;
          if (!debut) return;
          depart.current = null;
          setBrouillon(null);
          if (outil === "regle") return;
          const fin = point(evenement);
          if (pinceau) {
            trace.current.push(net(fin.x), net(fin.y));
            const points = tracePose(trace.current, echelle);
            setTraitEnCours(null);
            if (outil === "gomme") {
              const arrierePlan = choix.gomme === "arriere-plan";
              edition.retoucher((fond) => {
                const trait = couverturePinceau(points, diametre, fond.width, fond.height);
                if (!arrierePlan) return gomme(trait, fond.width);
                const pixels = pixelsDe(fond);
                const [x, y] = [Math.min(fond.width - 1, Math.max(0, points[0])), Math.min(fond.height - 1, Math.max(0, points[1]))];
                return gomme(procheDe(pixels, pixel(pixels, x, y), trait), fond.width);
              });
              return;
            }
            if (duplique) {
              const ecart = source?.ecart;
              if (ecart) edition.retoucher((fond) => enRetouche(copierDepuis(pixelsDe(fond), couverturePinceau(points, diametre, fond.width, fond.height), ecart.x, ecart.y, choix.copie === "correcteur"), choix.copie));
              return;
            }
            edition.combler(masquePinceau(points, diametre, zone.largeur, zone.hauteur), { points, diametre });
            return;
          }
          if (aTracer) {
            setContourEnCours(null);
            if (aTracer === "lasso") trace.current.push(net(fin.x), net(fin.y));
            const c = contourTrace(aTracer, debut, fin, aTracer === "lasso" ? tracePose(trace.current, echelle) : []);
            // Un clic sans glisser lâche la sélection ; un lasso a au moins trois sommets.
            const assez = c.contour === "lasso" ? (c.points?.length ?? 0) >= 6 && c.largeur >= 2 && c.hauteur >= 2 : c.largeur >= 2 && c.hauteur >= 2;
            edition.selectionner(assez ? c : null);
            return;
          }
          if (outil === "crayon") {
            trace.current.push(net(fin.x), net(fin.y));
            // Un clic au crayon laisse un point.
            edition.poser([...formes, { type: "crayon", points: tracePose(trace.current, echelle), ...style }]);
            return;
          }
          if (outil === "libre") {
            trace.current.push(net(fin.x), net(fin.y));
            const points = tracePose(trace.current, echelle);
            // Une forme libre a au moins trois sommets : un clic ne laisse rien.
            if (points.length >= 6) edition.poser([...formes, { type: "libre", points, ...styleNeuf }]);
            return;
          }
          const forme = formeEntre(debut, fin);
          // Un clic sans glisser ne laisse pas un point sur la capture.
          if (forme && Math.hypot(fin.x - debut.x, fin.y - debut.y) >= 4 * echelle) edition.poser([...formes, forme]);
        }}
        // Le texte, l'étape et le tampon se posent au clic, pas à l'appui : l'appui rendrait le focus à la page.
        onClick={(evenement) => {
          if (clicPris.current) {
            clicPris.current = false;
            return;
          }
          const position = point(evenement);
          if (outil === "etape") {
            edition.poser([...formes, { type: "etape", x: net(position.x), y: net(position.y), numero: numeroSuivant(formes), ...style }]);
          } else if (outil === "tampon") {
            edition.poser([...formes, { type: "tampon", x: net(position.x), y: net(position.y), symbole: choix.symbole, ...style }]);
          } else if (outil === "remplissage") {
            edition.poser([...formes, { type: "remplissage", x: net(position.x), y: net(position.y), couleur }]);
          } else if (outil === "texte") {
            saisieEnCours.current = position;
            // Le champ se place dans le calque, avant le zoom de la visionneuse : la largeur de mise en page, pas celle à l'écran.
            const c = canevas.current;
            setSaisie({ ...position, ratio: c && c.width > 0 ? c.offsetWidth / c.width : 1 });
          }
        }}
      />
      {pinceau && (
        <svg className="pointer-events-none absolute inset-0 size-full overflow-visible" viewBox={`0 0 ${zone.largeur} ${zone.hauteur}`} preserveAspectRatio="none" data-testid="annotation-pinceau">
          {/* Les coups de pinceau en attente de leur calcul, puis celui en cours : à 40 %, rouge pour Supprimer. La gomme simple se voit déjà. */}
          {[...edition.traitsEnAttente, ...(traitEnCours && !duplique && !(outil === "gomme" && choix.gomme === "normale") ? [{ points: traitEnCours, diametre }] : [])].map((t, k) => (
            <path
              key={k}
              d={`M${t.points.slice(0, 2).join(" ")}L${(t.points.length > 2 ? t.points.slice(2) : t.points).join(" ")}`}
              fill="none"
              stroke={outil === "gomme" ? "#71717a" : "#ff3b30"}
              strokeOpacity={0.4}
              strokeWidth={t.diametre}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ))}
          {duplique && source && (
            // La croix dit d'où vient la copie : fixe après Ctrl+clic, puis elle suit le pinceau.
            <g data-testid="annotation-source" transform={`translate(${source.ecart && survol ? survol.x + source.ecart.x : source.point.x} ${source.ecart && survol ? survol.y + source.ecart.y : source.point.y})`}>
              {[
                { stroke: "black", width: 3 },
                { stroke: "white", width: 1 },
              ].map((c) => (
                <path key={c.stroke} d={`M${-8 / ratio()} 0H${8 / ratio()}M0 ${-8 / ratio()}V${8 / ratio()}`} stroke={c.stroke} strokeWidth={c.width} vectorEffect="non-scaling-stroke" />
              ))}
            </g>
          )}
          {survol && (
            <>
              <circle cx={survol.x} cy={survol.y} r={diametre / 2} fill="none" stroke="black" strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
              <circle cx={survol.x} cy={survol.y} r={diametre / 2} fill="none" stroke="white" strokeWidth={1} vectorEffect="non-scaling-stroke" />
            </>
          )}
        </svg>
      )}
      {(edition.erreurRetouche || edition.retoucheEnCours || edition.objetEnCours || aide) && (
        <p
          role="status"
          data-testid="annotation-retouche-etat"
          className={cn("pointer-events-none absolute bottom-3 left-1/2 max-w-[80%] -translate-x-1/2 rounded-md bg-surface-high px-3 py-1.5 text-xs leading-snug shadow-md", edition.erreurRetouche ? "text-error" : "text-on-surface")}
        >
          {edition.erreurRetouche ?? (edition.objetEnCours ? "Sélection en cours…" : edition.retoucheEnCours ? "Retouche en cours…" : aide)}
        </p>
      )}
      {selection && !brouillon && (
        <div className="pointer-events-none absolute inset-0" data-testid="annotation-selection" data-contour={selection.contour}>
          {(selection.contour === "baguette" || selection.contour === "masque") && <canvas ref={teinte} width={zone.largeur} height={zone.hauteur} className="absolute inset-0 size-full" />}
          <svg className="absolute inset-0 size-full overflow-visible" viewBox={`0 0 ${zone.largeur} ${zone.hauteur}`} preserveAspectRatio="none">
            {glisse && <path d={cheminContour(selection)} transform={`translate(${glisse.x} ${glisse.y})`} fill="none" stroke="white" strokeWidth={1} vectorEffect="non-scaling-stroke" style={{ filter: "drop-shadow(0 0 1px black)" }} />}
            {/* Les fourmis : un tireté blanc sur un trait noir, lisible sur toute image. */}
            {[
              { stroke: "black", dash: undefined },
              { stroke: "white", dash: "4 4" },
            ].map((t) => (
              <path
                key={t.stroke}
                d={cheminContour(selection.contour === "baguette" || selection.contour === "masque" ? { ...selection, contour: "rectangle" } : selection)}
                fill="none"
                stroke={t.stroke}
                strokeWidth={1}
                strokeDasharray={t.dash}
                strokeOpacity={selection.contour === "baguette" || selection.contour === "masque" ? 0.6 : 1}
                vectorEffect="non-scaling-stroke"
              />
            ))}
          </svg>
        </div>
      )}
      {edition.regle &&
        (() => {
          const { a, b } = edition.regle;
          const [l, h] = [Math.abs(b.x - a.x), Math.abs(b.y - a.y)];
          return (
            <div className="pointer-events-none absolute inset-0" data-testid="annotation-regle">
              <svg className="absolute inset-0 size-full overflow-visible" viewBox={`0 0 ${zone.largeur} ${zone.hauteur}`} preserveAspectRatio="none">
                {[
                  { stroke: "black", width: 3 },
                  { stroke: "white", width: 1 },
                ].map((t) => (
                  <path key={t.stroke} d={`M${a.x} ${a.y}L${b.x} ${b.y}`} stroke={t.stroke} strokeWidth={t.width} strokeLinecap="square" vectorEffect="non-scaling-stroke" />
                ))}
              </svg>
              <span
                role="status"
                className="absolute -translate-x-1/2 -translate-y-full rounded-md bg-surface-high px-2 py-1 text-xs whitespace-nowrap text-on-surface tabular-nums shadow-md"
                style={{ left: pourcent((a.x + b.x) / 2, zone.largeur), top: `calc(${pourcent(Math.min(a.y, b.y), zone.hauteur)} - 8px)` }}
              >
                {`${Math.round(Math.hypot(l, h)).toLocaleString("fr-FR")}\u00a0px`}
                {l > 0 && h > 0 && <span className="text-on-surface-variant">{` (${l} × ${h})`}</span>}
              </span>
            </div>
          );
        })()}
      {choisieAffichee &&
        (() => {
          const b = boite(choisieAffichee, echelle, mesure);
          return (
            <div className="pointer-events-none absolute inset-0">
              <div
                data-testid="annotation-choisie"
                data-forme={choisieAffichee.type}
                className="absolute -m-1.5 border border-dashed border-primary"
                style={{
                  left: pourcent(b.x, zone.largeur),
                  top: pourcent(b.y, zone.hauteur),
                  width: `calc(${pourcent(b.largeur, zone.largeur)} + 12px)`,
                  height: `calc(${pourcent(b.hauteur, zone.hauteur)} + 12px)`,
                }}
              />
              {poignees(choisieAffichee).map((q) => (
                <span
                  key={q.id}
                  data-testid={`annotation-poignee-${q.id}`}
                  className="absolute size-2.5 -translate-1/2 rounded-sm border border-primary bg-white"
                  style={{ left: pourcent(q.x, zone.largeur), top: pourcent(q.y, zone.hauteur) }}
                />
              ))}
            </div>
          );
        })()}
      {saisie && (
        <input
          ref={champ}
          autoFocus
          aria-label="Texte de l'annotation"
          data-testid="annotation-texte"
          className="absolute min-w-24 border border-dashed bg-transparent p-0 font-semibold leading-none outline-none"
          style={{
            left: saisie.x * saisie.ratio,
            top: saisie.y * saisie.ratio,
            fontSize: TAILLE_TEXTE * facteurTaille(taille) * echelle * saisie.ratio,
            color: couleur,
            borderColor: couleur,
          }}
          onBlur={validerTexte}
          onKeyDown={(evenement) => {
            // Entrée et Échap valent pour le texte, pas pour la capture.
            evenement.stopPropagation();
            if (evenement.key === "Enter") validerTexte();
            if (evenement.key === "Escape") {
              saisieEnCours.current = null;
              setSaisie(null);
            }
          }}
        />
      )}
    </div>
  );
}

interface ColonneOutilsProps {
  edition: Edition;
  /** Côté où s'ouvrent la palette et les tampons : à droite de la colonne par défaut. */
  ouverture?: "droite" | "gauche";
  ref?: Ref<HTMLDivElement>;
  className?: string;
  style?: React.CSSProperties;
}

/**
 * Les outils, en colonne double comme dans Photoshop, et la pastille de couleur et
 * de taille en pied (0.27). Une lettre choisit l'outil.
 */
export function ColonneOutils({ edition, ouverture = "droite", ref, className, style }: ColonneOutilsProps) {
  const { menu: menuOuvert, ouvrirMenu } = edition;
  const ouverte = menuOuvert === "style";
  const symbolesOuverts = menuOuvert === "tampon";
  const styleRef = useRef<HTMLDivElement>(null);
  const tamponRef = useRef<HTMLDivElement>(null);
  const modesRef = useRef<HTMLDivElement>(null);
  const fermer = () => ouvrirMenu(null);
  useFermeDehors(ouverte, styleRef, fermer);
  useFermeDehors(symbolesOuverts, tamponRef, fermer);
  const choisirCourant = useRef(edition.choisir);
  choisirCourant.current = edition.choisir;
  const { choix, choisie, formes } = edition;
  const formeChoisie = choisie !== null ? formes[choisie] : null;
  // La palette montre le style de la forme choisie : un clic le lui change.
  const montre = formeChoisie ? styleDe(formeChoisie) : choix;
  // Cadre ou aplat : seulement pour les formes qui le permettent, `null` ailleurs.
  const plein = formeChoisie ? (REMPLISSABLES.includes(formeChoisie.type) ? estPlein(formeChoisie) : null) : REMPLISSABLES.includes(choix.outil) ? choix.plein : null;
  // Le symbole du tampon choisi, ou celui du prochain tampon.
  const symbole = formeChoisie?.type === "tampon" ? formeChoisie.symbole : choix.symbole;
  const cote = ouverture === "droite" ? "left-full ml-2" : "right-full mr-2";

  // Une lettre choisit l'outil, sauf dans un champ de saisie ou avec un modificateur.
  useEffect(() => {
    function surTouche(evenement: KeyboardEvent) {
      if (evenement.ctrlKey || evenement.altKey || evenement.metaKey) return;
      const cible = evenement.target as HTMLElement | null;
      if (cible && (cible.tagName === "INPUT" || cible.tagName === "TEXTAREA" || cible.isContentEditable)) return;
      const o = OUTILS.find((x) => x.touche === evenement.key.toUpperCase());
      if (o) choisirCourant.current({ outil: o.outil });
    }
    window.addEventListener("keydown", surTouche);
    return () => window.removeEventListener("keydown", surTouche);
  }, []);

  /** Les outils à modes : leur menu, et le mode du moment que montre leur bouton. */
  const menus: Partial<Record<Outil, { titre: string; prefixe: string; modes: { libelle: string; icone: string; mode: string; changement: Partial<Choix> }[]; actuel: string }>> = {
    selection: { titre: "Forme de la sélection", prefixe: "contour", modes: MODES.map((m) => ({ ...m, changement: { contour: m.mode } })), actuel: choix.contour },
    baguette: { titre: "Baguette magique", prefixe: "baguette", modes: BAGUETTES.map((m) => ({ ...m, changement: { baguette: m.mode } })), actuel: choix.baguette },
    gomme: { titre: "Gomme", prefixe: "gomme", modes: GOMMES.map((m) => ({ ...m, changement: { gomme: m.mode } })), actuel: choix.gomme },
    duplication: { titre: "Recopier une zone", prefixe: "copie", modes: COPIES.map((m) => ({ ...m, changement: { copie: m.mode } })), actuel: choix.copie },
  };
  useFermeDehors(menuOuvert !== null && menuOuvert in menus, modesRef, fermer);
  const boutonOutil = (o: (typeof OUTILS)[number], onClick: () => void) => (
    <Button
      key={o.outil}
      variant="ghost"
      size="icon"
      title={`${o.libelle} (${o.touche})`}
      aria-label={o.libelle}
      aria-pressed={choix.outil === o.outil}
      data-testid={`annotation-outil-${o.outil}`}
      data-menu={o.outil}
      className={cn("relative", choix.outil === o.outil ? "bg-surface-highest text-primary" : "text-on-surface-variant")}
      onClick={onClick}
    >
      {/* Un outil à modes montre celui du moment ; un petit coin dit qu'un menu s'ouvre. */}
      <IconeMode mode={menus[o.outil]?.actuel ?? ""} icone={menus[o.outil]?.modes.find((m) => m.mode === menus[o.outil]?.actuel)?.icone ?? o.icone} />
      {(menus[o.outil] || o.outil === "tampon") && <span aria-hidden className="absolute right-1 bottom-1 size-0 border-b-4 border-l-4 border-l-transparent border-b-current opacity-50" />}
    </Button>
  );

  return (
    <div
      ref={ref}
      role="toolbar"
      aria-label="Outils d'annotation"
      aria-orientation="vertical"
      data-testid="annotation-outils"
      className={cn("flex w-max flex-col gap-1 rounded-lg border border-outline bg-surface p-1 shadow-lg shadow-black/40", className)}
      style={style}
      // La colonne ne retrace pas la zone qu'elle borde.
      onPointerDown={(evenement) => evenement.stopPropagation()}
    >
      <div className="grid grid-cols-2 gap-0.5">
        {OUTILS.map((o) => {
          const menu = menus[o.outil];
          return menu ? (
            // Comme le tampon : un premier clic prend l'outil, le suivant ouvre ses modes.
            <div key={o.outil} ref={menuOuvert === o.outil ? modesRef : undefined} className="relative">
              {boutonOutil(o, () => {
                const deja = choix.outil === o.outil;
                if (!deja) edition.choisir({ outil: o.outil });
                ouvrirMenu(deja && menuOuvert !== o.outil ? o.outil : null);
              })}
              {menuOuvert === o.outil && (
                <div
                  role="menu"
                  aria-label={menu.titre}
                  className={cn("absolute top-0 z-10 flex w-max min-w-36 flex-col rounded-lg border border-outline bg-surface p-1 shadow-lg shadow-black/40", cote)}
                >
                  {menu.modes.map((m) => (
                    <button
                      key={m.mode}
                      type="button"
                      role="menuitemradio"
                      aria-checked={menu.actuel === m.mode}
                      data-testid={`annotation-${menu.prefixe}-${m.mode}`}
                      className={cn(
                        "flex h-8 items-center gap-2 rounded px-2 text-left text-[13px] whitespace-nowrap hover:bg-surface-highest",
                        menu.actuel === m.mode ? "text-primary" : "text-on-surface",
                      )}
                      onClick={() => {
                        edition.choisir(m.changement);
                        fermer();
                      }}
                    >
                      <IconeMode mode={m.mode} icone={m.icone} />
                      {m.libelle}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : o.outil === "tampon" ? (
            // Le tampon ouvre ses émojis d'un clic ; un émoji choisi les referme, et chaque clic sur l'image en pose un.
            <div key={o.outil} ref={tamponRef} className="relative">
              {boutonOutil(o, () => {
                // Un tampon posé et choisi garde son choix : l'émoji pris le remplace.
                const deja = choix.outil === "tampon" || formeChoisie?.type === "tampon";
                if (!deja) edition.choisir({ outil: "tampon" });
                else if (formeChoisie && formeChoisie.type !== "tampon") edition.choisirForme(null);
                ouvrirMenu(deja && symbolesOuverts ? null : "tampon");
              })}
              {symbolesOuverts && (
                <Symboles
                  className={cn("absolute top-0 z-10", cote)}
                  actuel={symbole}
                  choisir={(s) => {
                    edition.choisir({ symbole: s });
                    fermer();
                  }}
                />
              )}
            </div>
          ) : (
            boutonOutil(o, () => edition.choisir({ outil: o.outil }))
          );
        })}
      </div>
      <span className="mx-1 h-px bg-outline" />
      <div ref={styleRef} className="relative">
        <Button
          variant="ghost"
          title={choisie !== null ? "Couleur et taille de la forme" : "Couleur et taille"}
          aria-label="Couleur et taille"
          aria-expanded={ouverte}
          data-testid="annotation-style"
          data-menu="style"
          className="h-8 w-full"
          onClick={() => ouvrirMenu(ouverte ? null : "style")}
        >
          <span
            className={cn("rounded-full", plein === false ? "border-2 bg-transparent" : "ring-1 ring-white/40")}
            style={{
              backgroundColor: plein === false ? undefined : montre.couleur,
              borderColor: montre.couleur,
              width: Math.min(20, 4 + facteurTaille(montre.taille) * 7),
              height: Math.min(20, 4 + facteurTaille(montre.taille) * 7),
            }}
          />
        </Button>
        {ouverte && (
          <PaletteStyle
            className={cn("absolute bottom-0 z-10", cote)}
            couleur={montre.couleur}
            taille={montre.taille}
            plein={plein}
            choisir={edition.choisir}
          />
        )}
      </div>
    </div>
  );
}

/** Ce qu'on fait de la zone sélectionnée (0.28). */
const ACTIONS_ZONE = [
  { id: "copier", libelle: "Copier la zone", titre: "Copier la zone (Ctrl+C)", icone: "content_copy" },
  { id: "transparent", libelle: "Rendre transparent", titre: "Rendre la zone transparente (Suppr)", icone: "ink_eraser" },
  { id: "remplir", libelle: "Remplir d'après le contenu", titre: "Remplir la zone d'après ce qui l'entoure", icone: "healing" },
  { id: "garder", libelle: "Garder la zone", titre: "Garder seulement la zone", icone: "crop" },
  { id: "intervertir", libelle: "Intervertir", titre: "Intervertir la sélection (Maj+Ctrl+I)", icone: "flip" },
  { id: "deselectionner", libelle: "Désélectionner", titre: "Désélectionner (Échap)", icone: "deselect" },
] as const;

interface BarreActionsProps {
  edition: Edition;
  /** Côté où s'ouvre l'historique : vers le haut par défaut. */
  ouverture?: "haut" | "bas";
  /** Les actions de fin, à droite d'Annuler, Rétablir et de l'historique. */
  children: React.ReactNode;
  /** « Garder la zone » : la boîte gardée, pour qui rogne l'image elle-même (la réédition). */
  onGarder?: (zone: Zone) => void;
  ref?: Ref<HTMLDivElement>;
  className?: string;
  style?: React.CSSProperties;
}

/** Annuler, Rétablir, l'historique et la suppression de la forme choisie, puis les actions de fin (0.27). */
export function BarreActions({ edition, ouverture = "haut", children, onGarder, ref, className, style }: BarreActionsProps) {
  const historiqueRef = useRef<HTMLDivElement>(null);
  const actuelleRef = useRef<HTMLButtonElement>(null);
  const fondRef = useRef<HTMLDivElement>(null);
  const { choisie, historiqueOuvert, ouvrirHistorique, etapes, actuelle, detourageEnCours, erreurDetourage, fondOuvert, ouvrirFond } = edition;
  // Le menu se referme ; si le focus était dedans, il revient au bouton au lieu de tomber sur la page.
  const fermerFond = () => {
    if (fondRef.current?.contains(document.activeElement)) fondRef.current.querySelector("button")?.focus();
    ouvrirFond(false);
  };
  useFermeDehors(historiqueOuvert, historiqueRef, () => ouvrirHistorique(false));
  useFermeDehors(fondOuvert, fondRef, () => ouvrirFond(false));
  // Le menu reste ouvert pendant le calcul du modèle, et se ferme quand le fond est effacé.
  const calculait = useRef(false);
  useEffect(() => {
    if (calculait.current && !detourageEnCours && !erreurDetourage) fermerFond();
    calculait.current = detourageEnCours;
  }, [detourageEnCours, erreurDetourage]);

  // L'étape où l'on est reste en vue, même au bout d'une longue liste.
  useEffect(() => {
    if (historiqueOuvert) actuelleRef.current?.scrollIntoView({ block: "nearest" });
  }, [historiqueOuvert, actuelle]);

  return (
    <div
      ref={ref}
      role="toolbar"
      aria-label="Actions"
      data-testid="annotation-barre"
      className={cn("flex w-max items-center gap-1 rounded-lg border border-outline bg-surface p-1 shadow-lg shadow-black/40", className)}
      style={style}
      // La barre ne retrace pas la zone qu'elle borde.
      onPointerDown={(evenement) => evenement.stopPropagation()}
    >
      <Button
        variant="ghost"
        size="icon"
        title="Annuler (Ctrl+Z)"
        aria-label="Annuler"
        data-testid="annotation-annuler"
        disabled={!edition.peutAnnuler}
        onClick={edition.annuler}
      >
        <Icon name="undo" size={16} />
      </Button>
      <Button
        variant="ghost"
        size="icon"
        title="Rétablir (Ctrl+Y)"
        aria-label="Rétablir"
        data-testid="annotation-retablir"
        disabled={!edition.peutRetablir}
        onClick={edition.retablir}
      >
        <Icon name="redo" size={16} />
      </Button>
      <div ref={historiqueRef} className="relative">
        <Button
          variant="ghost"
          size="icon"
          title="Historique"
          aria-label="Historique"
          aria-expanded={historiqueOuvert}
          data-testid="annotation-historique"
          className={historiqueOuvert ? "bg-surface-highest text-primary" : "text-on-surface-variant"}
          onClick={() => ouvrirHistorique(!historiqueOuvert)}
        >
          <Icon name="history" size={16} />
        </Button>
        {historiqueOuvert && (
          <div
            role="listbox"
            aria-label="Historique"
            data-testid="annotation-historique-liste"
            className={cn(
              "absolute left-0 z-10 flex max-h-72 w-60 flex-col overflow-y-auto rounded-lg border border-outline bg-surface p-1 shadow-lg shadow-black/40",
              ouverture === "haut" ? "bottom-full mb-2" : "top-full mt-2",
            )}
          >
            {etapes.map((e, k) => (
              <button
                key={k}
                ref={k === actuelle ? actuelleRef : undefined}
                type="button"
                role="option"
                aria-selected={k === actuelle}
                data-testid={`annotation-etape-${k}`}
                title={k > actuelle ? "Étape annulée : un clic la rétablit" : undefined}
                className={cn(
                  "flex h-8 shrink-0 items-center gap-2 rounded px-2 text-left text-[13px] hover:bg-surface-highest",
                  k === actuelle ? "bg-surface-highest text-primary" : k > actuelle ? "text-on-surface-variant/60" : "text-on-surface",
                )}
                onClick={() => edition.allerA(k)}
              >
                <Icon
                  name={e.type === "morceau" ? "select" : e.type === "detourage" ? "background_replace" : e.type === "retouche" ? "healing" : e.type === "reglage" ? "tune" : e.type === "taille" ? "aspect_ratio" : (OUTILS.find((o) => o.outil === e.type)?.icone ?? "image")}
                  size={16}
                  className="shrink-0"
                />
                <span className="truncate">{e.libelle}</span>
              </button>
            ))}
          </div>
        )}
      </div>
      {choisie !== null && (
        <Button
          variant="ghost"
          size="icon"
          title="Supprimer la forme (Suppr)"
          aria-label="Supprimer la forme"
          data-testid="annotation-supprimer-forme"
          className="text-on-surface-variant hover:text-error"
          onClick={edition.supprimerChoisie}
        >
          <Icon name="delete" size={16} />
        </Button>
      )}
      {(edition.selection || edition.peutColler) && <span className="mx-0.5 h-4 w-px bg-outline" />}
      {edition.selection &&
        ACTIONS_ZONE.map((a) => (
          <Button
            key={a.id}
            variant="ghost"
            size="icon"
            title={a.titre}
            aria-label={a.libelle}
            data-testid={`annotation-${a.id}`}
            className="text-on-surface-variant"
            onClick={() => {
              const s = edition.selection;
              if (a.id === "copier") edition.copierSelection();
              else if (a.id === "transparent") edition.effacerSelection();
              else if (a.id === "remplir") edition.remplirSelection();
              else if (a.id === "intervertir") edition.intervertirSelection();
              else if (a.id === "garder") {
                edition.garderSelection();
                if (s) onGarder?.(s);
              } else edition.selectionner(null);
            }}
          >
            <Icon name={a.icone} size={16} />
          </Button>
        ))}
      {edition.selection && (
        <Button
          variant="ghost"
          size="icon"
          title="Remplacer la couleur de la zone par celle de la palette"
          aria-label="Remplacer la couleur"
          data-testid="annotation-recolorer"
          className="relative text-on-surface-variant"
          onClick={edition.recolorerSelection}
        >
          <Icon name="format_paint" size={16} />
          {/* La couleur qui sera posée : celle de la palette. */}
          <span aria-hidden className="absolute right-1 bottom-1 size-2 rounded-full ring-1 ring-surface" style={{ backgroundColor: edition.choix.couleur }} />
        </Button>
      )}
      {edition.selection && (
        <Button
          variant="ghost"
          size="icon"
          title="Combler l'ancienne place d'une zone déplacée"
          aria-label="Combler l'ancienne place d'une zone déplacée"
          aria-pressed={edition.choix.comble}
          data-testid="annotation-comble"
          className={edition.choix.comble ? "bg-surface-highest text-primary" : "text-on-surface-variant"}
          onClick={() => edition.choisir({ comble: !edition.choix.comble })}
        >
          <Icon name="move_selection_right" size={16} />
        </Button>
      )}
      {edition.peutColler && (
        <Button
          variant="ghost"
          size="icon"
          title="Coller la zone (Ctrl+V)"
          aria-label="Coller la zone"
          data-testid="annotation-coller"
          className="text-on-surface-variant"
          onClick={edition.collerSelection}
        >
          <Icon name="content_paste" size={16} />
        </Button>
      )}
      <span className="mx-0.5 h-4 w-px bg-outline" />
      <Button
        variant="ghost"
        size="icon"
        title="Sélectionner le sujet"
        aria-label="Sélectionner le sujet"
        aria-busy={edition.objetEnCours}
        data-testid="annotation-selectionner-sujet"
        className={edition.objetEnCours ? "bg-surface-highest text-primary" : "text-on-surface-variant"}
        onClick={edition.selectionnerSujet}
      >
        <Icon name="person_search" size={16} />
      </Button>
      <div ref={fondRef} className="relative">
        <Button
          variant="ghost"
          size="icon"
          title={detourageEnCours ? "Détourage en cours…" : "Effacer le fond"}
          aria-label="Effacer le fond"
          aria-haspopup="true"
          aria-expanded={fondOuvert}
          aria-controls="annotation-fond-menu"
          aria-busy={detourageEnCours}
          data-testid="annotation-effacer-fond"
          className={fondOuvert || detourageEnCours ? "bg-surface-highest text-primary" : "text-on-surface-variant"}
          onClick={() => ouvrirFond(!fondOuvert)}
        >
          {/* Menu fermé pendant le calcul, le bouton dit encore que le modèle travaille. */}
          <Icon name={detourageEnCours ? "progress_activity" : "background_replace"} size={16} className={cn(detourageEnCours && "animate-spin")} />
        </Button>
        {fondOuvert && (
          // ponytail: deux boutons dans un groupe, pas un role="menu" dont il faudrait tenir les flèches.
          <div
            id="annotation-fond-menu"
            role="group"
            aria-label="Effacer le fond"
            data-testid="annotation-fond-menu"
            className={cn(
              "eq-entree absolute left-0 z-10 flex w-64 flex-col rounded-lg border border-outline bg-surface p-1 shadow-lg shadow-black/40",
              ouverture === "haut" ? "bottom-full mb-2 origin-bottom-left" : "top-full mt-2 origin-top-left",
            )}
          >
            {FONDS_EFFACES.map((f) => {
              const calcule = detourageEnCours && f.methode === "sujet";
              return (
                <button
                  key={f.methode}
                  type="button"
                  data-testid={`annotation-fond-${f.methode}`}
                  disabled={detourageEnCours}
                  className={cn(
                    "flex items-start gap-2 rounded px-2 py-1.5 text-left outline-none enabled:hover:bg-surface-highest focus-visible:ring-2 focus-visible:ring-ring/60",
                    detourageEnCours && !calcule && "opacity-60",
                  )}
                  onClick={() => {
                    edition.effacerFond(f.methode);
                    if (f.methode === "uni") fermerFond();
                  }}
                >
                  <Icon
                    name={calcule ? "progress_activity" : f.icone}
                    size={16}
                    className={cn("mt-0.5 shrink-0", calcule && "animate-spin text-primary")}
                  />
                  <span className="flex flex-col">
                    <span className="text-[13px] text-on-surface">{f.libelle}</span>
                    <span aria-live="polite" className="text-xs leading-snug text-pretty text-on-surface-variant">
                      {calcule ? "Détourage en cours…" : f.aide}
                    </span>
                  </span>
                </button>
              );
            })}
            {erreurDetourage && (
              <p role="alert" data-testid="annotation-fond-erreur" className="px-2 py-1.5 text-xs leading-snug text-error">
                {erreurDetourage}
              </p>
            )}
          </div>
        )}
      </div>
      <MenuBarre edition={edition} id="reglages" titre="Réglages de l'image" icone="tune" ouverture={ouverture}>
        <PanneauReglages edition={edition} />
      </MenuBarre>
      {children}
    </div>
  );
}

/** Les deux façons d'effacer le fond (ADR-029), dans l'ordre du menu. */
const FONDS_EFFACES = [
  { methode: "sujet", libelle: "Sujet", icone: "person", aide: "Garde le sujet, détouré sur cet ordinateur." },
  { methode: "uni", libelle: "Fond uni", icone: "format_color_reset", aide: "Retire la couleur qui touche les bords." },
] as const;
