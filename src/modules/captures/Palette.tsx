/**
 * La palette de style (0.26) et le choix d'émojis du tampon. Couleur libre par
 * un carré saturation et luminosité et une réglette de teinte, comme les
 * logiciels de dessin ; taille sur une jauge. Le geste en cours se montre ici
 * et s'applique au relâchement : glisser dans le carré ne remplit pas
 * l'historique d'un pas par pixel.
 */
import { useEffect, useRef, useState, type RefObject } from "react";

import { cn } from "@/lib/utils";
import {
  PALETTE,
  SYMBOLES,
  TAILLES_RAPIDES,
  TAILLE_MAX,
  TAILLE_MIN,
  depuisTsv,
  estCouleur,
  symboleValide,
  versTsv,
  type Tsv,
} from "@/modules/captures/formes";

interface Changement {
  couleur?: string;
  taille?: number;
  plein?: boolean;
  symbole?: string;
}

/** Ferme une fenêtre surgissante sur un appui hors d'elle. */
export function useFermeDehors(ouvert: boolean, ref: RefObject<HTMLElement | null>, fermer: () => void) {
  const fermerCourant = useRef(fermer);
  fermerCourant.current = fermer;
  useEffect(() => {
    if (!ouvert) return;
    function surAppui(evenement: PointerEvent) {
      if (!ref.current?.contains(evenement.target as Node)) fermerCourant.current();
    }
    window.addEventListener("pointerdown", surAppui, true);
    return () => window.removeEventListener("pointerdown", surAppui, true);
  }, [ouvert, ref]);
}

const CADRE = "flex flex-col gap-2 rounded-lg border border-outline bg-surface p-2 shadow-lg shadow-black/40";
const EMOJI = { fontFamily: '"Segoe UI Emoji", sans-serif' };

interface PaletteStyleProps {
  couleur: string;
  taille: number;
  /** `null` : la forme ne se remplit pas, le choix cadre ou aplat ne se montre pas. */
  plein: boolean | null;
  choisir: (changement: Changement) => void;
  className?: string;
}

export function PaletteStyle({ couleur, taille, plein, choisir, className }: PaletteStyleProps) {
  const [tsv, setTsv] = useState<Tsv>(() => versTsv(couleur));
  const tsvCourant = useRef(tsv);
  const [hexa, setHexa] = useState(couleur);
  const [jauge, setJauge] = useState(taille);
  const carre = useRef<HTMLDivElement>(null);
  const brouillon = depuisTsv(tsv);

  // La couleur change ailleurs (une forme choisie, une pastille) : la palette la suit.
  // Un gris garde la teinte réglée : elle ne se lit pas dans sa couleur.
  useEffect(() => {
    if (depuisTsv(tsvCourant.current) !== couleur) poserTsv(versTsv(couleur));
    setHexa(couleur);
  }, [couleur]);
  useEffect(() => setJauge(taille), [taille]);

  function poserTsv(t: Tsv) {
    tsvCourant.current = t;
    setTsv(t);
    setHexa(depuisTsv(t));
  }

  function viser(evenement: React.PointerEvent) {
    const cadre = carre.current?.getBoundingClientRect();
    if (!cadre) return;
    const borne = (v: number) => Math.min(1, Math.max(0, v));
    poserTsv({ ...tsvCourant.current, s: borne((evenement.clientX - cadre.left) / cadre.width), v: 1 - borne((evenement.clientY - cadre.top) / cadre.height) });
  }

  const appliquer = () => {
    const c = depuisTsv(tsvCourant.current);
    if (c !== couleur) choisir({ couleur: c });
  };
  const appliquerTaille = () => {
    if (jauge !== taille) choisir({ taille: jauge });
  };

  return (
    <div data-testid="annotation-palette" className={cn(CADRE, "w-60", className)}>
      <div className="flex justify-between">
        {PALETTE.map((p) => (
          <button
            key={p.couleur}
            type="button"
            title={p.nom}
            aria-label={p.nom}
            aria-pressed={couleur === p.couleur}
            data-testid={`annotation-couleur-${p.couleur.slice(1)}`}
            className={cn(
              "size-6 rounded-full ring-1 ring-white/30 transition-transform duration-150 hover:scale-110 active:scale-95",
              couleur === p.couleur && "ring-2 ring-primary ring-offset-2 ring-offset-surface",
            )}
            style={{ backgroundColor: p.couleur }}
            onClick={() => choisir({ couleur: p.couleur })}
          />
        ))}
      </div>

      <div
        ref={carre}
        data-testid="annotation-carre-couleur"
        aria-label="Saturation et luminosité"
        className="relative h-32 w-full cursor-crosshair touch-none rounded-md"
        style={{ background: `linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, ${depuisTsv({ t: tsv.t, s: 1, v: 1 })})` }}
        onPointerDown={(evenement) => {
          evenement.currentTarget.setPointerCapture(evenement.pointerId);
          viser(evenement);
        }}
        onPointerMove={(evenement) => {
          if (evenement.buttons & 1) viser(evenement);
        }}
        onPointerUp={appliquer}
      >
        <span
          className="pointer-events-none absolute size-3.5 -translate-1/2 rounded-full border-2 border-white shadow-[0_0_0_1px_rgba(0,0,0,0.5)]"
          style={{ left: `${tsv.s * 100}%`, top: `${(1 - tsv.v) * 100}%`, backgroundColor: brouillon }}
        />
      </div>

      <input
        type="range"
        min={0}
        max={359}
        step={1}
        value={Math.round(tsv.t)}
        aria-label="Teinte"
        data-testid="annotation-teinte"
        className="eq-reglette h-3 w-full cursor-pointer appearance-none rounded-full"
        style={{ background: "linear-gradient(to right, #f00, #ff0, #0f0, #0ff, #00f, #f0f, #f00)" }}
        onChange={(evenement) => poserTsv({ ...tsvCourant.current, t: Number(evenement.target.value) })}
        onPointerUp={appliquer}
        onKeyUp={appliquer}
      />

      <div className="flex items-center gap-2">
        <span className="size-6 shrink-0 rounded-md ring-1 ring-white/30" style={{ backgroundColor: brouillon }} />
        <input
          aria-label="Couleur en hexadécimal"
          data-testid="annotation-hexa"
          spellCheck={false}
          maxLength={7}
          value={hexa}
          className="h-7 w-full rounded-md border border-outline bg-transparent px-2 font-mono text-[12px] text-on-surface uppercase outline-none focus:border-primary"
          onChange={(evenement) => setHexa(evenement.target.value)}
          onBlur={() => {
            const c = (hexa.startsWith("#") ? hexa : `#${hexa}`).toLowerCase();
            if (estCouleur(c)) {
              poserTsv(versTsv(c));
              if (c !== couleur) choisir({ couleur: c });
            } else setHexa(couleur);
          }}
          onKeyDown={(evenement) => {
            evenement.stopPropagation();
            if (evenement.key === "Enter") evenement.currentTarget.blur();
          }}
        />
      </div>

      <div className="flex items-center gap-2">
        <span className="w-10 shrink-0 text-[11px] text-on-surface-variant">Taille</span>
        <input
          type="range"
          min={TAILLE_MIN}
          max={TAILLE_MAX}
          step={0.1}
          value={jauge}
          aria-label="Taille"
          data-testid="annotation-jauge-taille"
          className="eq-reglette h-1.5 w-full cursor-pointer appearance-none rounded-full bg-surface-highest accent-primary"
          onChange={(evenement) => setJauge(Number(evenement.target.value))}
          onPointerUp={appliquerTaille}
          onKeyUp={appliquerTaille}
        />
        <span className="w-7 shrink-0 text-right text-[11px] text-on-surface tabular-nums">{jauge.toFixed(1).replace(".", ",")}</span>
      </div>
      <div className="flex gap-1">
        {TAILLES_RAPIDES.map(({ taille: t, nom }) => (
          <button
            key={t}
            type="button"
            title={`Taille ${nom.toLowerCase()}`}
            aria-label={`Taille ${nom.toLowerCase()}`}
            aria-pressed={taille === t}
            data-testid={`annotation-taille-${t}`}
            className={cn(
              "flex h-7 flex-1 items-center justify-center rounded-md text-on-surface-variant hover:bg-surface-highest",
              taille === t && "bg-surface-highest text-primary",
            )}
            onClick={() => choisir({ taille: t })}
          >
            <span className="rounded-full bg-current" style={{ width: 2 + t * 4, height: 2 + t * 4 }} />
          </button>
        ))}
      </div>

      {plein !== null && (
        <div className="flex gap-1" role="group" aria-label="Cadre ou aplat">
          {([false, true] as const).map((p) => (
            <button
              key={String(p)}
              type="button"
              aria-pressed={plein === p}
              data-testid={`annotation-${p ? "plein" : "contour"}`}
              className={cn(
                "flex h-7 flex-1 items-center justify-center gap-1.5 rounded-md text-[12px] text-on-surface-variant hover:bg-surface-highest",
                plein === p && "bg-surface-highest text-primary",
              )}
              onClick={() => choisir({ plein: p })}
            >
              <span className={cn("size-3 rounded-[3px] border-2 border-current", p && "bg-current")} />
              {p ? "Aplat" : "Cadre"}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

interface SymbolesProps {
  actuel: string;
  choisir: (symbole: string) => void;
  className?: string;
}

/** Les émojis du tampon : un clic en prend un et referme la grille. */
export function Symboles({ actuel, choisir, className }: SymbolesProps) {
  const [autre, setAutre] = useState("");
  const valider = () => {
    const s = autre.trim();
    if (symboleValide(s)) choisir(s);
  };
  return (
    <div data-testid="annotation-symboles" className={cn(CADRE, "w-[17.5rem]", className)}>
      <div className="grid grid-cols-7 gap-1">
        {SYMBOLES.map((s, i) => (
          <button
            key={s.symbole}
            type="button"
            title={s.nom}
            aria-label={s.nom}
            aria-pressed={actuel === s.symbole}
            data-testid={`annotation-symbole-${i}`}
            className={cn(
              "flex size-8 items-center justify-center rounded-md text-lg transition-transform duration-150 hover:bg-surface-highest active:scale-95",
              actuel === s.symbole && "bg-surface-highest ring-1 ring-primary",
            )}
            style={EMOJI}
            onClick={() => choisir(s.symbole)}
          >
            {s.symbole}
          </button>
        ))}
      </div>
      <input
        aria-label="Autre émoji"
        data-testid="annotation-autre-symbole"
        placeholder="Autre : Win + . puis Entrée"
        value={autre}
        maxLength={16}
        className="h-8 w-full rounded-md border border-outline bg-transparent px-2 text-[13px] text-on-surface outline-none placeholder:text-on-surface-variant focus:border-primary"
        style={EMOJI}
        onChange={(evenement) => setAutre(evenement.target.value)}
        onKeyDown={(evenement) => {
          evenement.stopPropagation();
          if (evenement.key === "Enter") valider();
        }}
      />
    </div>
  );
}
