// Couleurs, réglages, taille et bords unis (0.33, ADR-033).
import assert from "node:assert/strict";
import test from "node:test";
import { bordsUnis, etiquette, orienterForme, recolorer, tailleRendu } from "../../src/modules/captures/formes.ts";
import { chercherQualite } from "../../src/modules/captures/poids.ts";

/** Une image dont chaque pixel vient de `f(x, y)` en [r, v, b], opaque. */
const image = (l, h, f) => {
  const data = new Uint8ClampedArray(l * h * 4);
  for (let i = 0; i < l * h; i++) data.set([...f(i % l, Math.floor(i / l)), 255], i * 4);
  return { data, width: l, height: h };
};
const lu = (r, x, y) => [...r.data.slice(((y - r.y) * r.largeur + x - r.x) * 4, ((y - r.y) * r.largeur + x - r.x) * 4 + 4)];

test("recolorer du texte noir en rouge : le bord adouci suit, sans liseré", () => {
  // Une barre noire de deux pixels sur du blanc, bordée d'un gris à mi-chemin.
  const im = image(9, 5, (x) => (x === 4 || x === 5 ? [0, 0, 0] : x === 3 || x === 6 ? [128, 128, 128] : [255, 255, 255]));
  const barre = Uint8Array.from({ length: 45 }, (_, i) => (i % 9 === 4 || i % 9 === 5 ? 1 : 0));
  const r = recolorer(im, barre, "#ff0000", true);
  assert.deepEqual(lu(r, 4, 2), [255, 0, 0, 255]);
  const bord = lu(r, 3, 2);
  assert.ok(bord[0] >= 253 && Math.abs(bord[1] - 128) <= 2 && Math.abs(bord[2] - 128) <= 2, `rose attendu, lu ${bord}`);
  const trace = recolorer(im, barre, "#ff0000", false);
  assert.deepEqual([trace.x, trace.largeur], [4, 2], "une zone tracée ne déborde pas");
});

test("recolorer un texte adouci par sous-pixels (ClearType) : chaque canal garde sa couverture", () => {
  // Violet sur fond sombre ; le bord gauche n'est couvert que sur le bleu, à moitié sur le vert.
  const [fond, violet] = [[20, 20, 30], [160, 140, 250]];
  const bord = [20, 80, 250];
  const im = image(9, 5, (x) => (x === 4 || x === 5 ? violet : x === 3 ? bord : fond));
  const r = recolorer(im, Uint8Array.from({ length: 45 }, (_, i) => (i % 9 === 4 || i % 9 === 5 ? 1 : 0)), "#ffffff", true);
  const lue = lu(r, 3, 2);
  // Le même bord, d'un texte blanc : rouge du fond, vert à mi-chemin, bleu plein.
  assert.ok([20, 138, 255].every((v, c) => Math.abs(v - lue[c]) <= 2), `lu ${lue}`);
});

test("bordsUnis rogne chaque côté à sa couleur, et laisse une image unie", () => {
  // Deux lignes noires en haut, une marge blanche à gauche, un carré de motif.
  const im = image(10, 8, (x, y) => (y < 2 ? [0, 0, 0] : x < 3 ? [255, 255, 255] : [x * 20, y * 20, 0]));
  assert.deepEqual(bordsUnis(im, { x: 0, y: 0, largeur: 10, hauteur: 8 }), { x: 3, y: 2, largeur: 7, hauteur: 6 });
  assert.equal(bordsUnis(im, { x: 3, y: 2, largeur: 7, hauteur: 6 }), null);
  assert.equal(bordsUnis(image(4, 4, () => [9, 9, 9]), { x: 0, y: 0, largeur: 4, hauteur: 4 }), null);
});

test("la taille choisie passe en dernier, et suit un pivot ; les nombres du test Rust", () => {
  const cadre = { x: 0, y: 0, largeur: 50, hauteur: 40 };
  const fond = { couleurs: ["#000000", "#ffffff"], marge: 10, arrondi: 0, ombre: false };
  const taille = { type: "taille", fx: 0.5, fy: 1.5 };
  assert.deepEqual(tailleRendu({ largeur: 200, hauteur: 100, orientation: 0, recadrage: cadre, fond, formes: [taille] }), { largeur: 30, hauteur: 75 });
  assert.deepEqual(orienterForme(taille, "pivoter", { largeur: 200, hauteur: 100 }, 1), { type: "taille", fx: 1.5, fy: 0.5 });
  assert.equal(etiquette([taille], [{ ...taille, fx: 1 }]), "Taille de l'image");
});

test("chercherQualite : la meilleure qualité sous le poids, null si rien ne tient", async () => {
  const poids = async (q) => q * 1000;
  assert.equal(await chercherQualite(poids, 2000), 0.95);
  const q = await chercherQualite(poids, 500);
  assert.ok(q <= 0.5 && q > 0.49, `lu ${q}`);
  assert.equal(await chercherQualite(poids, 40), null);
});
