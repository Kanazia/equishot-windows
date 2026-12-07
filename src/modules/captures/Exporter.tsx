import { useEffect, useRef, useState } from "react";

import { Icon } from "@/components/Icon";
import { Button } from "@/components/ui/button";
import { capturesExporter } from "@/lib/captures-api";
import { cn } from "@/lib/utils";
import { useFermeDehors } from "@/modules/captures/Palette";
import { chercherQualite } from "@/modules/captures/poids";

type Format = "png" | "jpeg" | "webp";
const FORMATS: { format: Format; libelle: string }[] = [
  { format: "png", libelle: "PNG" },
  { format: "jpeg", libelle: "JPEG" },
  { format: "webp", libelle: "WebP" },
];
/** La qualité quand aucun poids n'est demandé. */
const QUALITE = 0.9;

const enKo = (octets: number) => `${Math.max(1, Math.ceil(octets / 1024)).toLocaleString("fr-FR")} Ko`;

/** L'image enregistrée dans un canevas ; le JPEG, sans transparence, la pose sur du blanc. */
async function lireImage(source: string, format: Format): Promise<HTMLCanvasElement> {
  const image = new Image();
  image.crossOrigin = "anonymous";
  image.src = source;
  await image.decode();
  const c = document.createElement("canvas");
  c.width = image.naturalWidth;
  c.height = image.naturalHeight;
  const ctx = c.getContext("2d");
  if (!ctx) throw "L'image est illisible.";
  if (format === "jpeg") {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, c.width, c.height);
  }
  ctx.drawImage(image, 0, 0);
  return c;
}

/** Un format que le navigateur ne sait pas écrire (une image trop haute en WebP) revient vide, ou en PNG. */
const encoder = (c: HTMLCanvasElement, format: Format, qualite: number) =>
  new Promise<Blob>((bon, rate) => c.toBlob((b) => (b?.type === `image/${format}` ? bon(b) : rate("L'image est trop grande pour ce format.")), `image/${format}`, qualite));

const enBase64 = (b: Blob) =>
  new Promise<string>((bon, rate) => {
    const lecteur = new FileReader();
    lecteur.onload = () => bon(String(lecteur.result).split(",")[1] ?? "");
    lecteur.onerror = () => rate("L'image est illisible.");
    lecteur.readAsDataURL(b);
  });

/** « Exporter » (0.33) : une copie de la capture en PNG, JPEG ou WebP, sous un poids choisi. */
export function Exporter({ id, source, onFait, onErreur }: { id: number; source: string; onFait: (texte: string) => void; onErreur: (e: unknown) => void }) {
  const [ouvert, setOuvert] = useState(false);
  const [format, setFormat] = useState<Format>("jpeg");
  const [poids, setPoids] = useState("");
  const [pret, setPret] = useState<{ blob: Blob; tient: boolean } | null>(null);
  const [envoi, setEnvoi] = useState(false);
  const [rate, setRate] = useState("");
  const ref = useRef<HTMLDivElement>(null);
  useFermeDehors(ouvert, ref, () => setOuvert(false));

  // Échap referme le panneau, pas la fiche : en phase de capture, avant la boîte de dialogue.
  useEffect(() => {
    if (!ouvert) return;
    function surTouche(evenement: KeyboardEvent) {
      if (evenement.key !== "Escape") return;
      evenement.preventDefault();
      evenement.stopImmediatePropagation();
      setOuvert(false);
      ref.current?.querySelector("button")?.focus();
    }
    window.addEventListener("keydown", surTouche, true);
    return () => window.removeEventListener("keydown", surTouche, true);
  }, [ouvert]);

  // Le fichier se prépare dès que le choix se pose : son vrai poids se lit avant d'exporter.
  useEffect(() => {
    if (!ouvert) return;
    let vivant = true;
    setPret(null);
    setRate("");
    const minuteur = window.setTimeout(async () => {
      try {
        const c = await lireImage(source, format);
        const max = format === "png" ? 0 : Number(poids) * 1024;
        const q = max > 0 ? await chercherQualite(async (essai) => (await encoder(c, format, essai)).size, max) : QUALITE;
        const blob = await encoder(c, format, q ?? 0.05);
        if (vivant) setPret({ blob, tient: q !== null });
      } catch (e) {
        if (vivant) setRate(typeof e === "string" ? e : "L'image est illisible.");
      }
    }, 250);
    return () => {
      vivant = false;
      window.clearTimeout(minuteur);
    };
  }, [ouvert, source, format, poids]);

  async function exporter() {
    if (!pret) return;
    setEnvoi(true);
    try {
      const chemin = await capturesExporter(id, await enBase64(pret.blob), format);
      if (chemin) {
        setOuvert(false);
        onFait("Exportée");
      }
    } catch (e) {
      onErreur(e);
    } finally {
      setEnvoi(false);
    }
  }

  return (
    <div ref={ref} className="relative">
      <Button variant="outline" size="sm" data-testid="capture-exporter" aria-haspopup="true" aria-expanded={ouvert} onClick={() => setOuvert((o) => !o)}>
        <Icon name="ios_share" size={14} />
        Exporter
      </Button>
      {ouvert && (
        <div
          role="group"
          aria-label="Exporter"
          data-testid="exporter-menu"
          className="eq-entree absolute right-0 bottom-full z-10 mb-2 flex w-64 origin-bottom-right flex-col gap-2 rounded-lg border border-outline bg-surface p-2 shadow-lg shadow-black/40"
        >
          <div className="flex gap-1">
            {FORMATS.map((f) => (
              <Button
                key={f.format}
                variant="ghost"
                size="sm"
                aria-pressed={format === f.format}
                data-testid={`exporter-${f.format}`}
                className={cn("flex-1", format === f.format ? "bg-surface-highest text-primary" : "text-on-surface-variant")}
                onClick={() => setFormat(f.format)}
              >
                {f.libelle}
              </Button>
            ))}
          </div>
          {format !== "png" && (
            <label className="flex items-center gap-2 text-[12px] text-on-surface-variant">
              <span className="shrink-0">Poids maximal</span>
              <input
                inputMode="numeric"
                placeholder="Libre"
                value={poids}
                data-testid="exporter-poids"
                className="h-7 w-full min-w-0 rounded-md border border-outline bg-transparent px-2 text-right text-on-surface tabular-nums outline-none focus:border-primary"
                onChange={(evenement) => setPoids(evenement.target.value.replace(/\D/g, "").slice(0, 6))}
              />
              <span className="shrink-0">Ko</span>
            </label>
          )}
          <p aria-live="polite" data-testid="exporter-etat" className={cn("text-[11px] leading-snug text-pretty", rate || (pret && !pret.tient) ? "text-error" : "text-on-surface-variant")}>
            {rate ||
              (!pret
                ? "Calcul du poids…"
                : pret.tient
                  ? `Le fichier pèsera ${enKo(pret.blob.size)}.`
                  : `Au plus léger, ${enKo(pret.blob.size)}. Réduisez la taille de l'image dans Modifier.`)}
          </p>
          <Button size="sm" data-testid="exporter-enregistrer" disabled={!pret?.tient || envoi} onClick={() => void exporter()}>
            Enregistrer sous…
          </Button>
        </div>
      )}
    </div>
  );
}
