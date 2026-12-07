// Tampon, correcteur, pièce et zone déplacée et comblée (0.32, ADR-032).
import assert from "node:assert/strict";
import test from "node:test";
import { copierDepuis, decalerMasque, etiquette } from "../../src/modules/captures/formes.ts";

/** Une image dont chaque pixel vient de `f(x, y)`, en gris opaque. */
const gris = (l, h, f) => {
  const data = new Uint8ClampedArray(l * h * 4);
  for (let i = 0; i < l * h; i++) data.set([...Array(3).fill(f(i % l, Math.floor(i / l))), 255], i * 4);
  return { data, width: l, height: h };
};
/** Un masque plein dans la boîte. */
const boite = (l, h, x0, y0, c) => Uint8Array.from({ length: l * h }, (_, i) => (i % l >= x0 && i % l < x0 + c && Math.floor(i / l) >= y0 && Math.floor(i / l) < y0 + c ? 255 : 0));

test("le tampon recopie la source telle quelle, rien hors de l'image", () => {
  const image = gris(10, 4, (x) => x * 10);
  const r = copierDepuis(image, boite(10, 4, 0, 0, 2), 5, 1, false);
  assert.deepEqual([r.x, r.y, r.largeur, r.hauteur], [0, 0, 2, 2]);
  assert.deepEqual([...r.data.slice(0, 8)], [50, 50, 50, 255, 60, 60, 60, 255]);
  assert.equal(copierDepuis(image, boite(10, 4, 0, 0, 2), -5, 0, false), null);
});

test("le correcteur garde le détail de la source et prend le ton de l'arrivée, une tache effacée", () => {
  // À gauche un fond à 200 avec une tache noire, à droite un fond à 100 avec un grain de +10.
  const image = gris(40, 12, (x, y) => (x < 20 ? (x >= 8 && x < 11 && y >= 4 && y < 7 ? 0 : 200) : x === 29 && y === 5 ? 110 : 100));
  const r = copierDepuis(image, boite(40, 12, 5, 2, 8), 20, 0, true);
  const lu = (x, y) => r.data[((y - 2) * 8 + x - 5) * 4];
  assert.equal(lu(8, 4), 200);
  assert.equal(lu(9, 5), 210);
  assert.equal(lu(12, 9), 200);
});

test("le masque se décale, et les pas d'historique portent leur nom", () => {
  assert.deepEqual([...decalerMasque(Uint8Array.from([1, 1, 0, 0, 0, 0]), 3, 1, 1)], [0, 0, 0, 0, 1, 1]);
  const r = (geste) => ({ type: "retouche", x: 0, y: 0, largeur: 1, hauteur: 1, png: "AA==", ...(geste && { geste }) });
  assert.equal(etiquette([], [r(), r("deplacement")]), "Zone déplacée et comblée");
  assert.equal(etiquette([], [r("piece")]), "Pièce");
  assert.equal(etiquette([], [r()]), "Suppression");
});
