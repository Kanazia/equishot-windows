/**
 * Les notes de version (ADR-034), lues dans `docs/CHANGELOG.md`. Les mêmes sections partent dans
 * l'application (au build, `vite.config.ts`) et dans `latest.json` (`scripts/latest-json.mjs`).
 */
export interface NotesVersion {
  version: string;
  /** `AAAA-MM-JJ` */
  date: string;
  /** Un paragraphe ou une puce par entrée. */
  lignes: string[];
}

/** Assez pour qui saute plusieurs mises à jour ; plus bas, le journal parle de la fabrication. */
export const VERSIONS_GARDEES = 12;

const TITRE = /^## (\d+\.\d+\.\d+), (\d{4}-\d{2}-\d{2})/;

/** Les dernières sections du journal, titres compris, à partir de la première version. */
export function sectionsRecentes(changelog: string, combien = VERSIONS_GARDEES): string {
  return `\n${changelog.replace(/\r\n/g, "\n")}`
    .split(/\n(?=## )/)
    .filter((s) => TITRE.test(s))
    .slice(0, combien)
    .map((s) => s.trim())
    .join("\n\n");
}

export function lireNotes(markdown: string): NotesVersion[] {
  const versions: NotesVersion[] = [];
  let suite = false;
  for (const ligne of markdown.replace(/\r\n/g, "\n").split("\n")) {
    const titre = TITRE.exec(ligne);
    const texte = ligne.replace(/^\s*- /, "").replace(/`/g, "").replace(/(?<=«) | (?=[:;!?»])/g, "\u00a0").trim();
    const lignes = versions[versions.length - 1]?.lignes;
    if (titre) versions.push({ version: titre[1], date: titre[2], lignes: [] });
    else if (texte && suite && !/^\s*- /.test(ligne) && lignes?.length) lignes[lignes.length - 1] += ` ${texte}`;
    else if (texte) lignes?.push(texte);
    suite = !titre && texte !== "";
  }
  return versions;
}

/** Ce qu'une mise à jour apporte à qui a `installee` : les versions sautées en font partie. */
export function plusRecentes(versions: NotesVersion[], installee: string): NotesVersion[] {
  const rang = (v: string) => v.split(".").reduce((n, p) => n * 1000 + Number(p), 0);
  return versions.filter((v) => rang(v.version) > rang(installee));
}
