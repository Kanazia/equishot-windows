/**
 * Nouveautés (ADR-034) : ce qu'apporte la mise à jour qui attend, puis les notes des versions
 * installées. La dernière est ouverte, les autres se déplient.
 */
import { useEffect, useState } from "react";
import { version } from "../../package.json";

import { Icon } from "@/components/Icon";
import { ViewShell } from "@/components/ViewShell";
import { isTauri, majEtat, surMaj, type EtatMaj } from "@/lib/captures-api";
import { lireNotes, plusRecentes, type NotesVersion } from "@/lib/nouveautes";
import { MajRow } from "@/modules/ReglagesView";

const INSTALLEES = lireNotes(__NOTES__);
const CLE_VUES = "equishot-nouveautes-vues";

/** La mise à jour qui attend, et le point de l'onglet tant que ses notes ne sont pas lues. */
export function useNouveautes(ouvert: boolean) {
  const [etat, setEtat] = useState<EtatMaj | null>(null);
  const [vue, setVue] = useState(() => localStorage.getItem(CLE_VUES));
  useEffect(() => {
    if (!isTauri()) return;
    // Un échec ici se lit déjà dans la rangée « Mises à jour ».
    majEtat().then(setEtat, () => {});
    const ecoute = surMaj(setEtat);
    return () => void ecoute.then((arreter) => arreter());
  }, []);
  const derniere = etat?.disponible ?? version;
  useEffect(() => {
    if (!ouvert) return;
    localStorage.setItem(CLE_VUES, derniere);
    setVue(derniere);
  }, [ouvert, derniere]);
  return { etat, nonLues: vue !== derniere };
}

const jour = (date: string) => new Date(`${date}T12:00:00`).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });

function Version({ notes, ouverte }: { notes: NotesVersion; ouverte: boolean }) {
  return (
    <details open={ouverte} data-testid="nouveautes-version" data-version={notes.version} className="group rounded-lg border border-outline bg-surface">
      <summary className="eq-hover flex cursor-pointer list-none items-center gap-2 rounded-lg px-4 py-3 [&::-webkit-details-marker]:hidden">
        <h3 className="font-display text-[14px] font-semibold text-on-surface">Version {notes.version}</h3>
        <span className="text-[12px] text-muted">{jour(notes.date)}</span>
        <Icon name="expand_more" size={18} className="ml-auto text-muted group-open:rotate-180" />
      </summary>
      <ul className="max-w-[68ch] list-disc space-y-2 pr-4 pb-4 pl-8 text-[13px] leading-[1.55] text-pretty text-on-surface-variant marker:text-muted">
        {notes.lignes.map((ligne) => (
          <li key={ligne}>{ligne}</li>
        ))}
      </ul>
    </details>
  );
}

export function NouveautesView({ etat }: { etat: EtatMaj | null }) {
  const aVenir = etat?.disponible ? plusRecentes(lireNotes(etat.notes ?? ""), version) : [];
  return (
    <ViewShell title="Nouveautés">
      <div className="mx-auto max-w-2xl space-y-3">
        {etat?.disponible && (
          <section className="space-y-3 pb-4" data-testid="nouveautes-a-venir">
            <h2 className="text-[13px] font-semibold text-on-surface">Dans la mise à jour</h2>
            <div className="rounded-lg border border-primary/50 bg-surface">
              <MajRow />
            </div>
            {aVenir.map((notes) => (
              <Version key={notes.version} notes={notes} ouverte />
            ))}
          </section>
        )}
        <h2 className="text-[13px] font-semibold text-on-surface">{etat?.disponible ? "Déjà installé" : "Nouveautés"}</h2>
        {INSTALLEES.map((notes, i) => (
          <Version key={notes.version} notes={notes} ouverte={i === 0 && !etat?.disponible} />
        ))}
      </div>
    </ViewShell>
  );
}
