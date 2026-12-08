import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { latestJson, notesDe } from "../../scripts/latest-json.mjs";
import { lireNotes, plusRecentes, sectionsRecentes, VERSIONS_GARDEES } from "../../src/lib/nouveautes.ts";

const CHANGELOG = `# Journal

## 0.21.0, 2026-10-09 (ADR-020)

EquiShot s'installe.

- Mise à jour.

## 0.20.3, 2026-10-09

- Réglages dans le menu.
`;

test("les notes de la mise à jour : la version publiée en tête, puis les précédentes, titres compris", () => {
  const notes = notesDe(CHANGELOG, "0.21.0");
  assert.ok(notes.startsWith("## 0.21.0, 2026-10-09 (ADR-020)\n"));
  assert.ok(notes.includes("## 0.20.3, 2026-10-09"));
  assert.ok(!notes.includes("# Journal\n"));
  assert.equal(notesDe(CHANGELOG.replace(/\n/g, "\r\n"), "0.21.0"), notes, "fins de ligne Windows");
  assert.throws(() => notesDe(CHANGELOG, "0.21.1"), /Aucune section/);
  assert.throws(() => notesDe(CHANGELOG, "0.21"), /Aucune section/, "0.21 n'attrape pas 0.21.0");
  assert.throws(() => notesDe(CHANGELOG, "0.20.3"), /Aucune section/, "une vieille version ne se publie pas");
});

// 0.34 (ADR-034) : l'onglet « Nouveautés ».
test("les notes se lisent : une entrée par puce, les lignes coupées recollées", () => {
  const md = "## 0.34.0, 2026-12-08\n\nUne phrase\ncoupée.\n\n- Touche `[` et\n  suite.\n- « Deux » : ici.\n\n## 0.33.0, 2026-12-07\n\n- Trois.\n";
  const attendu = [
    { version: "0.34.0", date: "2026-12-08", lignes: ["Une phrase coupée.", "Touche [ et suite.", "«\u00a0Deux\u00a0»\u00a0: ici."] },
    { version: "0.33.0", date: "2026-12-07", lignes: ["Trois."] },
  ];
  assert.deepEqual(lireNotes(md), attendu);
  assert.deepEqual(lireNotes(md.replace(/\n/g, "\r\n")), attendu);
  assert.deepEqual(lireNotes("- Sans titre."), []);
});

test("une mise à jour montre les versions sautées, jamais celle qu'on a", () => {
  const v = (version) => ({ version, date: "2026-12-08", lignes: [] });
  const noms = (installee) => plusRecentes([v("0.100.0"), v("0.34.1"), v("0.34.0"), v("0.33.0")], installee).map((x) => x.version);
  assert.deepEqual(noms("0.33.0"), ["0.100.0", "0.34.1", "0.34.0"]);
  assert.deepEqual(noms("0.34.1"), ["0.100.0"], "0.100 vient après 0.34");
  assert.deepEqual(noms("0.100.0"), []);
  assert.equal(plusRecentes([v("0.35.0")], "0.34.12").length, 1, "0.35.0 vient après 0.34.12");
});

test("le vrai journal : la version du projet en tête, douze versions, rien d'interne", () => {
  const racine = new URL("../../", import.meta.url);
  const notes = sectionsRecentes(readFileSync(new URL("docs/CHANGELOG.md", racine), "utf8"));
  const versions = lireNotes(notes);
  assert.equal(versions[0].version, JSON.parse(readFileSync(new URL("package.json", racine), "utf8")).version);
  assert.ok(versions.length <= VERSIONS_GARDEES && versions.every((v) => v.lignes.length > 0));
  assert.doesNotMatch(notes, /EquiOS|ADR-|[A-Z]:\\|mutant|\u2014/);
});

test("latest.json a la forme du greffon, l'URL du site et la signature telle quelle", () => {
  const json = latestJson({
    version: "0.21.0",
    notes: "n",
    signature: "c2lnbmF0dXJl\n",
    installeur: "C:\\x\\publication\\EquiShot_0.21.0_x64-setup.exe",
    date: new Date("2026-10-09T10:00:00Z"),
  });
  assert.deepEqual(json, {
    version: "0.21.0",
    notes: "n",
    pub_date: "2026-10-09T10:00:00.000Z",
    platforms: {
      "windows-x86_64": { signature: "c2lnbmF0dXJl", url: "https://www.equinox-ai.fr/equishot/EquiShot_0.21.0_x64-setup.exe" },
    },
  });
  assert.throws(() => latestJson({ version: "0.21.0", notes: "", signature: " ", installeur: "a.exe" }), /Signature vide/);
  assert.throws(() => latestJson({ version: "v0.21", notes: "", signature: "s", installeur: "a.exe" }), /Version illisible/);
});

// 0.30 (ADR-030) : chaque modèle que le script prépare entre dans l'installeur, sinon l'outil
// qui s'en sert dirait « pas installé » chez tout le monde.
test("chaque modèle préparé entre dans l'installeur", () => {
  const script = readFileSync(new URL("../../scripts/modele-detourage.ps1", import.meta.url), "utf8");
  const modeles = [...script.matchAll(/"([a-z0-9_]+\.onnx)"\s*=/g)].map((m) => m[1]);
  assert.equal(modeles.length, 4);
  const conf = JSON.parse(readFileSync(new URL("../../src-tauri/tauri.publication.conf.json", import.meta.url), "utf8"));
  for (const m of modeles) assert.equal(conf.bundle.resources[`modeles/${m}`], `modeles/${m}`, m);
  assert.equal(conf.bundle.resources["modeles/DirectML.dll"], "DirectML.dll");
});
