import { useEffect, useRef, useState, type ReactNode } from "react";

import { Icon } from "@/components/Icon";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { Edition } from "@/modules/captures/Annotation";
import { FACTEUR_MAX, FACTEUR_MIN, type SorteReglage } from "@/modules/captures/formes";
import { useFermeDehors } from "@/modules/captures/Palette";

interface MenuBarreProps {
  edition: Edition;
  id: string;
  titre: string;
  icone: string;
  /** Le réglage est posé : le bouton le montre, menu fermé. */
  pose?: boolean;
  ouverture?: "haut" | "bas";
  children: ReactNode;
}

/** Un bouton de la barre et son panneau ; Échap le referme par `useAnnotation`. */
export function MenuBarre({ edition, id, titre, icone, pose = false, ouverture = "haut", children }: MenuBarreProps) {
  const ref = useRef<HTMLDivElement>(null);
  const ouvert = edition.menu === id;
  useFermeDehors(ouvert, ref, () => edition.ouvrirMenu(null));
  return (
    <div ref={ref} className="relative">
      <Button
        variant="ghost"
        size="icon"
        title={titre}
        aria-label={titre}
        aria-haspopup="true"
        aria-expanded={ouvert}
        data-menu={id}
        data-testid={`annotation-${id}`}
        className={ouvert || pose ? "bg-surface-highest text-primary" : "text-on-surface-variant"}
        onClick={() => edition.ouvrirMenu(ouvert ? null : id)}
      >
        <Icon name={icone} size={16} />
      </Button>
      {ouvert && (
        // Le centrage est sur le cadre extérieur : l'entrée animée pose sa propre transformation.
        <div className={cn("absolute left-1/2 z-10 w-64 -translate-x-1/2", ouverture === "haut" ? "bottom-full mb-2" : "top-full mt-2")}>
          <div
            role="group"
            aria-label={titre}
            data-testid={`annotation-${id}-menu`}
            className={cn("eq-entree flex flex-col gap-2 rounded-lg border border-outline bg-surface p-2 shadow-lg shadow-black/40", ouverture === "haut" ? "origin-bottom" : "origin-top")}
          >
            {children}
          </div>
        </div>
      )}
    </div>
  );
}

const TONS: { sorte: SorteReglage; libelle: string; icone: string }[] = [
  { sorte: "gris", libelle: "Noir et blanc", icone: "filter_b_and_w" },
  { sorte: "negatif", libelle: "Négatif", icone: "invert_colors" },
];

/** Luminosité et contraste, vus en direct puis appliqués ; noir et blanc, négatif, d'un clic (0.33). */
export function PanneauReglages({ edition }: { edition: Edition }) {
  const [luminosite, setLuminosite] = useState(0);
  const [contraste, setContraste] = useState(0);
  const jauge = (nom: string, testid: string, valeur: number, changer: (n: number) => void) => (
    <label className="flex items-center gap-2 text-[12px] text-on-surface-variant">
      <span className="w-16 shrink-0">{nom}</span>
      <input
        type="range"
        min={-100}
        max={100}
        value={valeur}
        data-testid={testid}
        className="eq-reglette h-1.5 w-full min-w-0 cursor-pointer appearance-none rounded-full bg-surface-highest accent-primary"
        onChange={(evenement) => changer(Number(evenement.target.value))}
      />
      <span className="w-8 shrink-0 text-right text-on-surface tabular-nums">{valeur}</span>
    </label>
  );
  return (
    <>
      <p className="text-[11px] text-on-surface-variant">{edition.selection ? "Sur la zone sélectionnée" : "Sur toute l'image"}</p>
      {jauge("Luminosité", "reglage-luminosite", luminosite, (n) => {
        setLuminosite(n);
        edition.montrerReglage(n, contraste);
      })}
      {jauge("Contraste", "reglage-contraste", contraste, (n) => {
        setContraste(n);
        edition.montrerReglage(luminosite, n);
      })}
      <Button size="sm" data-testid="reglage-appliquer" disabled={luminosite === 0 && contraste === 0} onClick={() => edition.poserReglage("lumiere", luminosite, contraste)}>
        Appliquer
      </Button>
      <span className="h-px bg-outline" />
      <div className="flex gap-1">
        {TONS.map((t) => (
          <Button key={t.sorte} variant="ghost" size="sm" data-testid={`reglage-${t.sorte}`} className="flex-1 px-1" onClick={() => edition.poserReglage(t.sorte)}>
            <Icon name={t.icone} size={16} />
            {t.libelle}
          </Button>
        ))}
      </div>
    </>
  );
}

/** La taille finale de l'image, en pixels ou en pourcentage (0.33). `base` : le rendu sans elle, recadrage et fond compris. */
export function PanneauTaille({ edition, base }: { edition: Edition; base: { largeur: number; hauteur: number } }) {
  const posee = edition.formes.find((f) => f.type === "taille");
  const [largeur, setLargeur] = useState(() => String(Math.round(base.largeur * (posee?.fx ?? 1))));
  const [hauteur, setHauteur] = useState(() => String(Math.round(base.hauteur * (posee?.fy ?? 1))));
  const [liees, setLiees] = useState(!posee || Math.abs(posee.fx - posee.fy) < 0.01);
  const premier = useRef<HTMLInputElement>(null);
  useEffect(() => premier.current?.select(), []);
  const [fx, fy] = [Number(largeur) / base.largeur, Number(hauteur) / base.hauteur];
  const juste = [fx, fy].every((f) => f >= FACTEUR_MIN && f <= FACTEUR_MAX);
  const echelle = (f: number) => {
    setLargeur(String(Math.max(1, Math.round(base.largeur * f))));
    setHauteur(String(Math.max(1, Math.round(base.hauteur * f))));
  };
  const appliquer = () => {
    if (!juste) return;
    const autres = edition.formes.filter((f) => f.type !== "taille");
    if (fx !== 1 || fy !== 1) edition.poser([...autres, { type: "taille", fx, fy }]);
    else if (posee) edition.poser(autres);
    edition.ouvrirMenu(null);
  };
  const champ = (nom: string, testid: string, valeur: string, changer: (v: string) => void) => (
    <label className="flex items-center gap-2 text-[12px] text-on-surface-variant">
      <span className="w-16 shrink-0">{nom}</span>
      <input
        ref={testid === "taille-largeur" ? premier : undefined}
        inputMode="numeric"
        value={valeur}
        data-testid={testid}
        className="h-7 w-full min-w-0 rounded-md border border-outline bg-transparent px-2 text-right text-on-surface tabular-nums outline-none focus:border-primary"
        onChange={(evenement) => changer(evenement.target.value.replace(/\D/g, "").slice(0, 5))}
        onKeyDown={(evenement) => evenement.key === "Enter" && appliquer()}
      />
      <span className="w-5 shrink-0">px</span>
    </label>
  );
  return (
    <>
      <p className="text-[11px] text-on-surface-variant tabular-nums">{`Sans changement : ${base.largeur} × ${base.hauteur} px`}</p>
      {champ("Largeur", "taille-largeur", largeur, (v) => {
        setLargeur(v);
        if (liees && v) setHauteur(String(Math.max(1, Math.round((Number(v) / base.largeur) * base.hauteur))));
      })}
      {champ("Hauteur", "taille-hauteur", hauteur, (v) => {
        setHauteur(v);
        if (liees && v) setLargeur(String(Math.max(1, Math.round((Number(v) / base.hauteur) * base.largeur))));
      })}
      <label className="flex items-center gap-2 text-[12px] text-on-surface">
        <input type="checkbox" checked={liees} data-testid="taille-liees" className="accent-primary" onChange={(evenement) => setLiees(evenement.target.checked)} />
        Garder les proportions
      </label>
      <div className="flex gap-1">
        {[25, 50, 75, 100, 200].map((p) => (
          <Button key={p} variant="ghost" size="sm" data-testid={`taille-${p}`} className="flex-1 px-0 tabular-nums" onClick={() => echelle(p / 100)}>
            {`${p} %`}
          </Button>
        ))}
      </div>
      {!juste && <p className="text-[11px] text-error">{"De 1 à 200 % de l'image."}</p>}
      <Button size="sm" data-testid="taille-appliquer" disabled={!juste} onClick={appliquer}>
        Appliquer
      </Button>
    </>
  );
}
