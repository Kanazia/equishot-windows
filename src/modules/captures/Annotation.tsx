import { useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type CSSProperties, type Ref, type RefObject } from "react";

import { Icon } from "@/components/Icon";
import { Button } from "@/components/ui/button";
import { capturesDetourer } from "@/lib/captures-api";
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
  contourTrace,
  dansContour,
  deplacer,
  dessinerFormes,
  encoderMasque,
  engager,
  estCouleur,
  estPlein,
  estTaille,
  etapesHistorique,
  facteurTaille,
  formeSous,
  historique,
  masque,
  matriceOrientation,
  numeroSuivant,
  poignees,
  police,
  region,
  remanierHistorique,
  restyler,
  retablir,
  simplifierTrace,
  styleDe,
  symboleValide,
  tirer,
  type Contour,
  type Forme,
  type Mesure,
  type Morceau,
  type Outil,
  type Poignee,
  type Taille,
  type Zone,
} from "@/modules/captures/formes";
import { PaletteStyle, Symboles, useFermeDehors } from "@/modules/captures/Palette";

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
}

export type ModeSelection = "rectangle" | "ellipse" | "lasso";

const MODES: { mode: ModeSelection; libelle: string; icone: string }[] = [
  { mode: "rectangle", libelle: "Rectangle", icone: "select" },
  { mode: "ellipse", libelle: "Ellipse", icone: "circle" },
  { mode: "lasso", libelle: "Lasso", icone: "lasso_select" },
];

/** L'icône d'une forme de sélection ; l'ellipse en tireté, que la police n'a pas (son cercle est l'outil Ellipse). */
function IconeMode({ mode, icone }: { mode: ModeSelection; icone: string }) {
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
  { outil: "pixellisation", libelle: "Pixellisation", icone: "blur_on", touche: "P" },
  { outil: "projecteur", libelle: "Projecteur", icone: "highlight", touche: "M" },
  { outil: "loupe", libelle: "Loupe", icone: "zoom_in", touche: "G" },
];

const CLE_CHOIX = "equishot.annotation";
/** Points d'un tracé de crayon au plus : miroir de `stockage::POINTS_MAX`. */
const POINTS_MAX = 4000;
const CHOIX_DEFAUT: Choix = { outil: "fleche", couleur: PALETTE[0].couleur, taille: 2, symbole: SYMBOLES[0].symbole, plein: false, contour: "rectangle" };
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
  /** « Effacer le fond » (0.29, ADR-029) : par la couleur du bord, ou par le modèle local. */
  effacerFond: (methode: "uni" | "sujet") => void;
  /** Son menu : ici, et non dans la barre, pour qu'Échap le referme sans fermer la fiche. */
  fondOuvert: boolean;
  ouvrirFond: (ouvert: boolean) => void;
  detourageEnCours: boolean;
  erreurDetourage: string | null;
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
  const [selection, setSelection] = useState<Contour | null>(null);
  const [pressePapiers, setPressePapiers] = useState<Contour | null>(null);
  const toile = useRef<HTMLCanvasElement | null>(null);
  const [detourageEnCours, setDetourageEnCours] = useState(false);
  const [erreurDetourage, setErreurDetourage] = useState<string | null>(null);
  const { etapes, actuelle } = etapesHistorique(h);
  /** Un geste sur la zone sélectionnée : un morceau de plus, et la sélection s'efface. */
  const faireMorceau = (c: Contour, action: Morceau["action"], dx = 0, dy = 0) => {
    setSelection(null);
    setH((avant) => engager(avant, [...avant.present, { type: "morceau", ...c, dx, dy, action }]));
  };
  const lacher = () => {
    setChoisie(null);
    setSelection(null);
  };

  const edition: Edition = {
    formes: h.present,
    choix,
    choisie: choisie !== null && choisie < h.present.length ? choisie : null,
    peutAnnuler: h.passe.length > 0,
    peutRetablir: h.futur.length > 0,
    poser: (formes) => setH((avant) => engager(avant, formes)),
    choisirForme: setChoisie,
    choisir: (changement) => {
      setChoix(changement);
      if (changement.outil || changement.contour) {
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
      lacher();
      setPressePapiers(null);
      setH(historique([]));
    },
    remanier: (f) => {
      // L'image tourne : une zone sélectionnée ou copiée n'y correspond plus.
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
      setSelection(null);
      setChoisie(h.present.length);
      setH((avant) => engager(avant, [...avant.present, m]));
    },
    toile,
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
    detourageEnCours,
    erreurDetourage,
  };
  const courante = useRef(edition);
  courante.current = edition;

  useEffect(() => {
    function surTouche(evenement: KeyboardEvent) {
      const cible = evenement.target as HTMLElement | null;
      if (cible && (cible.tagName === "INPUT" || cible.tagName === "TEXTAREA" || cible.isContentEditable)) return;
      const e = courante.current;
      const touche = evenement.key.toLowerCase();
      // Revenir en arrière montre où l'on est : le panneau d'historique s'ouvre, sans animation.
      // Échap referme d'abord l'historique : ni la zone, ni la forme, ni la sélection, ni la fiche.
      if (e.historiqueOuvert && evenement.key === "Escape") e.ouvrirHistorique(false);
      // Échap referme le menu « Effacer le fond » d'abord, et rend la main à son bouton.
      else if (e.fondOuvert && evenement.key === "Escape") {
        e.ouvrirFond(false);
        document.querySelector<HTMLElement>('[data-testid="annotation-effacer-fond"]')?.focus();
      }
      // La zone sélectionnée passe avant la page : Suppr la rend transparente au lieu de jeter la capture.
      else if (e.selection && (evenement.key === "Delete" || evenement.key === "Backspace")) e.effacerSelection();
      else if (e.selection && evenement.key === "Escape") e.selectionner(null);
      else if (e.selection && evenement.ctrlKey && touche === "c") e.copierSelection();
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
  const { formes, choix, choisie, selection } = edition;
  const { outil, couleur, taille, plein } = choix;
  const selectionne = outil === "selection" || outil === "baguette";
  const style = { couleur, taille };
  /** Le style d'une forme neuve : l'aplat seulement là où il a un sens. */
  const styleNeuf = REMPLISSABLES.includes(outil) && plein ? { ...style, plein: true } : style;

  const affichees = apercu && choisie !== null ? formes.map((f, i) => (i === choisie ? apercu : f)) : formes;

  // En layout : le canevas est à jour avant tout clic sur « Enregistrer ».
  useLayoutEffect(() => {
    const ctx = canevas.current?.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;
    ctx.clearRect(0, 0, zone.largeur, zone.hauteur);
    if (orientation === 0) {
      ctx.drawImage(image, zone.x, zone.y, zone.largeur, zone.hauteur, 0, 0, zone.largeur, zone.hauteur);
    } else {
      // ADR-018 : l'image entière, orientée au dessin ; la zone est alors sa taille orientée.
      // ponytail: deux branches plutôt qu'une matrice qui porterait aussi la zone de la sélection.
      ctx.setTransform(...matriceOrientation(orientation, image.naturalWidth, image.naturalHeight));
      ctx.drawImage(image, 0, 0);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
    }
    dessinerFormes(ctx, brouillon ? [...affichees, brouillon] : affichees, echelle);
  }, [image, zone.x, zone.y, zone.largeur, zone.hauteur, affichees, brouillon, echelle, orientation]);

  // La zone de la baguette se teinte pixel par pixel : son contour n'est pas un chemin.
  useLayoutEffect(() => {
    const t = teinte.current?.getContext("2d");
    const source = canevas.current?.getContext("2d", { willReadFrequently: true });
    if (!t || !source || selection?.contour !== "baguette") return;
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

  const choisieAffichee = choisie !== null ? affichees[choisie] : null;
  const pourcent = (v: number, total: number) => `${(v / total) * 100}%`;

  return (
    // Un appui sur l'annotation, quel que soit l'outil, ne retrace pas la zone qui la porte.
    <div className={cn("relative", className)} onPointerDown={(evenement) => evenement.stopPropagation()}>
      <canvas
        ref={(c) => {
          canevas.current = c;
          edition.toile.current = c;
        }}
        width={zone.largeur}
        height={zone.hauteur}
        data-testid="annotation-canevas"
        className="block size-full"
        style={{ ...DAMIER, cursor: curseur ?? (outil === "texte" ? "text" : "crosshair") }}
        onPointerDown={(evenement) => {
          clicPris.current = false;
          if (evenement.button !== 0) return;
          const p = point(evenement);
          // Le pot de peinture verse là où l'on clique, même sur une forme : il ne choisit rien.
          if (outil === "remplissage") {
            if (choisie !== null) edition.choisirForme(null);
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
            const b = boiteMasque(region(ctx.getImageData(0, 0, zone.largeur, zone.hauteur), p.x, p.y), zone.largeur);
            edition.selectionner(b && { contour: "baguette", ...b, gx: Math.floor(p.x), gy: Math.floor(p.y) });
            return;
          }
          if (selection) edition.selectionner(null);
          depart.current = p;
          trace.current = [net(p.x), net(p.y)];
          evenement.currentTarget.setPointerCapture(evenement.pointerId);
        }}
        onPointerMove={(evenement) => {
          const p = point(evenement);
          if (tire.current && selection) {
            setBrouillon(morceauTire(selection, tire.current, p));
          } else if (geste.current) {
            setApercu(suivre(geste.current, p));
          } else if (depart.current && outil === "selection") {
            if (choix.contour === "lasso") trace.current.push(net(p.x), net(p.y));
            edition.selectionner(contourTrace(choix.contour, depart.current, p, trace.current));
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
            const fin = point(evenement);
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
          const fin = point(evenement);
          if (outil === "selection") {
            if (choix.contour === "lasso") trace.current.push(net(fin.x), net(fin.y));
            const c = contourTrace(choix.contour, debut, fin, choix.contour === "lasso" ? tracePose(trace.current, echelle) : []);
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
      {selection && !brouillon && (
        <div className="pointer-events-none absolute inset-0" data-testid="annotation-selection" data-contour={selection.contour}>
          {selection.contour === "baguette" && <canvas ref={teinte} width={zone.largeur} height={zone.hauteur} className="absolute inset-0 size-full" />}
          <svg className="absolute inset-0 size-full overflow-visible" viewBox={`0 0 ${zone.largeur} ${zone.hauteur}`} preserveAspectRatio="none">
            {/* Les fourmis : un tireté blanc sur un trait noir, lisible sur toute image. */}
            {[
              { stroke: "black", dash: undefined },
              { stroke: "white", dash: "4 4" },
            ].map((t) => (
              <path
                key={t.stroke}
                d={cheminContour(selection.contour === "baguette" ? { ...selection, contour: "rectangle" } : selection)}
                fill="none"
                stroke={t.stroke}
                strokeWidth={1}
                strokeDasharray={t.dash}
                strokeOpacity={selection.contour === "baguette" ? 0.6 : 1}
                vectorEffect="non-scaling-stroke"
              />
            ))}
          </svg>
        </div>
      )}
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
  const [ouverte, setOuverte] = useState(false);
  const [symbolesOuverts, setSymbolesOuverts] = useState(false);
  const [modesOuverts, setModesOuverts] = useState(false);
  const styleRef = useRef<HTMLDivElement>(null);
  const tamponRef = useRef<HTMLDivElement>(null);
  const modesRef = useRef<HTMLDivElement>(null);
  useFermeDehors(ouverte, styleRef, () => setOuverte(false));
  useFermeDehors(symbolesOuverts, tamponRef, () => setSymbolesOuverts(false));
  useFermeDehors(modesOuverts, modesRef, () => setModesOuverts(false));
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

  const mode = MODES.find((m) => m.mode === choix.contour) ?? MODES[0];
  const boutonOutil = (o: (typeof OUTILS)[number], onClick: () => void) => (
    <Button
      key={o.outil}
      variant="ghost"
      size="icon"
      title={`${o.libelle} (${o.touche})`}
      aria-label={o.libelle}
      aria-pressed={choix.outil === o.outil}
      data-testid={`annotation-outil-${o.outil}`}
      className={cn("relative", choix.outil === o.outil ? "bg-surface-highest text-primary" : "text-on-surface-variant")}
      onClick={onClick}
    >
      {/* La sélection montre sa forme du moment ; un petit coin dit qu'un menu s'ouvre. */}
      {o.outil === "selection" ? <IconeMode mode={mode.mode} icone={mode.icone} /> : <Icon name={o.icone} size={16} />}
      {(o.outil === "selection" || o.outil === "tampon") && <span aria-hidden className="absolute right-1 bottom-1 size-0 border-b-4 border-l-4 border-l-transparent border-b-current opacity-50" />}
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
        {OUTILS.map((o) =>
          o.outil === "selection" ? (
            // Comme le tampon : un premier clic prend l'outil, le suivant ouvre ses formes.
            <div key={o.outil} ref={modesRef} className="relative">
              {boutonOutil(o, () => {
                const deja = choix.outil === "selection";
                if (!deja) edition.choisir({ outil: "selection" });
                setOuverte(false);
                setSymbolesOuverts(false);
                setModesOuverts((m) => (deja ? !m : false));
              })}
              {modesOuverts && (
                <div
                  role="menu"
                  aria-label="Forme de la sélection"
                  className={cn("absolute top-0 z-10 flex w-36 flex-col rounded-lg border border-outline bg-surface p-1 shadow-lg shadow-black/40", cote)}
                >
                  {MODES.map((m) => (
                    <button
                      key={m.mode}
                      type="button"
                      role="menuitemradio"
                      aria-checked={choix.contour === m.mode}
                      data-testid={`annotation-contour-${m.mode}`}
                      className={cn(
                        "flex h-8 items-center gap-2 rounded px-2 text-left text-[13px] hover:bg-surface-highest",
                        choix.contour === m.mode ? "text-primary" : "text-on-surface",
                      )}
                      onClick={() => {
                        edition.choisir({ contour: m.mode });
                        setModesOuverts(false);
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
                setOuverte(false);
                setModesOuverts(false);
                setSymbolesOuverts((s) => (deja ? !s : true));
              })}
              {symbolesOuverts && (
                <Symboles
                  className={cn("absolute top-0 z-10", cote)}
                  actuel={symbole}
                  choisir={(s) => {
                    edition.choisir({ symbole: s });
                    setSymbolesOuverts(false);
                  }}
                />
              )}
            </div>
          ) : (
            boutonOutil(o, () => edition.choisir({ outil: o.outil }))
          ),
        )}
      </div>
      <span className="mx-1 h-px bg-outline" />
      <div ref={styleRef} className="relative">
        <Button
          variant="ghost"
          title={choisie !== null ? "Couleur et taille de la forme" : "Couleur et taille"}
          aria-label="Couleur et taille"
          aria-expanded={ouverte}
          data-testid="annotation-style"
          className="h-8 w-full"
          onClick={() => {
            setSymbolesOuverts(false);
            setOuverte((o) => !o);
          }}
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
  { id: "garder", libelle: "Garder la zone", titre: "Garder seulement la zone", icone: "crop" },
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
                  name={e.type === "morceau" ? "select" : e.type === "detourage" ? "background_replace" : (OUTILS.find((o) => o.outil === e.type)?.icone ?? "image")}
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
              else if (a.id === "garder") {
                edition.garderSelection();
                if (s) onGarder?.(s);
              } else edition.selectionner(null);
            }}
          >
            <Icon name={a.icone} size={16} />
          </Button>
        ))}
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
      {children}
    </div>
  );
}

/** Les deux façons d'effacer le fond (ADR-029), dans l'ordre du menu. */
const FONDS_EFFACES = [
  { methode: "sujet", libelle: "Sujet", icone: "person", aide: "Garde le sujet, détouré sur cet ordinateur." },
  { methode: "uni", libelle: "Fond uni", icone: "format_color_reset", aide: "Retire la couleur qui touche les bords." },
] as const;
