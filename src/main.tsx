/**
 * Fenêtre « EquiShot », ouverte à la demande depuis la pastille ou l'icône :
 * la galerie, les réglages et les nouveautés, choisis par le hash (`#galerie`,
 * `#reglages`, `#nouveautes`).
 */
import { QueryClient, QueryClientProvider, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import ReactDOM from "react-dom/client";

import "@fontsource/inter/500.css";
import "@fontsource/inter/600.css";
import "@fontsource/jetbrains-mono/400.css";
import "@fontsource/plus-jakarta-sans/600.css";
import "material-symbols/outlined.css";

import { isTauri, surRaccourciChange } from "@/lib/captures-api";
import { cn } from "@/lib/utils";
import { CapturesView, CLE_RACCOURCI } from "@/modules/captures/CapturesView";
import { NouveautesView, useNouveautes } from "@/modules/NouveautesView";
import { ReglagesView } from "@/modules/ReglagesView";
import "@/index.css";

const ONGLETS = { galerie: "Galerie", reglages: "Réglages", nouveautes: "Nouveautés" } as const;
type Page = keyof typeof ONGLETS;

const lirePage = (): Page => {
  const hash = window.location.hash.slice(1);
  return hash === "reglages" || hash === "nouveautes" ? hash : "galerie";
};

function EquiShot() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState<Page>(lirePage);
  const { etat, nonLues } = useNouveautes(page === "nouveautes");

  // Rust change le hash quand la fenêtre déjà ouverte est redemandée.
  useEffect(() => {
    const suivre = () => setPage(lirePage());
    window.addEventListener("hashchange", suivre);
    return () => window.removeEventListener("hashchange", suivre);
  }, []);

  // Un raccourci réglé ailleurs (ou rendu indisponible) se voit ici aussi.
  useEffect(() => {
    if (!isTauri()) return;
    const ecoute = surRaccourciChange((etat) => queryClient.setQueryData(CLE_RACCOURCI, etat));
    return () => void ecoute.then((arreter) => arreter());
  }, [queryClient]);

  const aller = (cible: Page) => {
    window.location.hash = cible;
  };

  return (
    <div className="flex h-screen flex-col bg-background text-on-surface">
      <nav className="flex items-center gap-1 border-b border-outline px-4 py-2" aria-label="EquiShot">
        <span className="mr-4 font-display text-[14px] font-semibold">EquiShot</span>
        {(Object.keys(ONGLETS) as Page[]).map((cible) => (
          <button
            key={cible}
            type="button"
            data-testid={`onglet-${cible}`}
            aria-current={page === cible ? "page" : undefined}
            onClick={() => aller(cible)}
            className={cn(
              "eq-hover rounded-md px-2.5 py-1 text-[12px]",
              page === cible ? "bg-surface-high text-on-surface" : "text-muted",
            )}
          >
            {ONGLETS[cible]}
            {cible === "nouveautes" && nonLues && (
              <span data-testid="nouveautes-point" className="ml-1.5 inline-block size-1.5 rounded-full bg-primary align-middle">
                <span className="sr-only">non lues</span>
              </span>
            )}
          </button>
        ))}
      </nav>
      {page === "galerie" && <CapturesView onReglages={() => aller("reglages")} />}
      {page === "reglages" && <ReglagesView />}
      {page === "nouveautes" && <NouveautesView etat={etat} />}
    </div>
  );
}

const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, refetchOnWindowFocus: true } } });

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <QueryClientProvider client={queryClient}>
    <EquiShot />
  </QueryClientProvider>,
);
