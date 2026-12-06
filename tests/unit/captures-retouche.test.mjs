// Retouche (0.30, ADR-030) : le pinceau de Supprimer, la sélection à masque (objet, sujet,
// intervertir), et la forme « retouche » qui suit l'orientation de l'image.
import assert from "node:assert/strict";
import { test } from "node:test";

import {
  combinerMasques,
  composer,
  contourDepuisMasque,
  decoderMasque,
  encoderMasque,
  etiquette,
  formeSous,
  intervertirMasque,
  masque,
  masquePinceau,
  orienterForme,
} from "../../src/modules/captures/formes.ts";

/** Une image vide de `l` x `h` pixels. */
const image = (l, h) => ({ data: new Uint8ClampedArray(l * h * 4), width: l, height: h });
const allumes = (m, l) => [...m].flatMap((v, i) => (v ? [[i % l, Math.floor(i / l)]] : []));

test("le pinceau couvre son trait", () => {
  const m = masquePinceau([2, 5, 17, 5], 4, 20, 10);
  const en = (x, y) => m[y * 20 + x];
  for (const [x, y] of [[2, 5], [10, 5], [17, 5], [10, 6]]) assert.equal(en(x, y), 1, `(${x}, ${y})`);
  for (const [x, y] of [[10, 8], [0, 0], [10, 2]]) assert.equal(en(x, y), 0, `(${x}, ${y})`);
  // Un seul point : un disque.
  const point = masquePinceau([5, 5], 4, 10, 10);
  assert.equal(point[5 * 10 + 5], 1);
  assert.equal(point[5 * 10 + 9], 0);
});

test("ajouter et retirer un objet", () => {
  const a = Uint8Array.from([1, 1, 0, 0]);
  const b = Uint8Array.from([0, 1, 1, 0]);
  assert.deepEqual([...combinerMasques(a, b, "ajouter")], [1, 1, 1, 0]);
  assert.deepEqual([...combinerMasques(a, b, "retirer")], [1, 0, 0, 0]);
});

test("intervertir", () => {
  assert.deepEqual([...intervertirMasque(Uint8Array.from([1, 0, 1]))], [0, 1, 0]);
});

test("un contour masque redonne son masque", () => {
  const m = new Uint8Array(60);
  m[1 * 10 + 2] = 1;
  m[3 * 10 + 4] = 1;
  const c = contourDepuisMasque(m, 10);
  assert.deepEqual({ x: c.x, y: c.y, largeur: c.largeur, hauteur: c.hauteur, contour: c.contour }, { x: 2, y: 1, largeur: 3, hauteur: 3, contour: "masque" });
  assert.deepEqual(allumes(masque(c, image(10, 6)), 10), [[2, 1], [4, 3]]);
  assert.equal(contourDepuisMasque(new Uint8Array(4), 2), null);
});

test("une retouche suit le pivot", () => {
  const r = { type: "retouche", x: 1, y: 2, largeur: 4, hauteur: 3, png: "AA==" };
  const p = orienterForme(r, "pivoter", { largeur: 10, hauteur: 6 }, 1);
  assert.deepEqual({ x: p.x, y: p.y, largeur: p.largeur, hauteur: p.hauteur, orientation: p.orientation }, { x: 1, y: 1, largeur: 3, hauteur: 4, orientation: 1 });
  const h = orienterForme(p, "horizontal", { largeur: 6, hauteur: 10 }, 1);
  assert.equal(h.orientation, composer(1, "horizontal"));
  assert.equal(h.png, "AA==");
});

test("un masque de morceau suit le pivot", () => {
  const m = Uint8Array.from([255, 0, 0, 0, 0, 0]);
  const f = { type: "morceau", contour: "masque", x: 0, y: 0, largeur: 3, hauteur: 2, masque: encoderMasque(m), dx: 0, dy: 0, action: "effacer" };
  const p = orienterForme(f, "pivoter", { largeur: 10, hauteur: 6 }, 1);
  assert.deepEqual({ x: p.x, y: p.y, largeur: p.largeur, hauteur: p.hauteur }, { x: 4, y: 0, largeur: 2, hauteur: 3 });
  assert.deepEqual([...decoderMasque(p.masque, 6)], [0, 255, 0, 0, 0, 0]);
});

test("la retouche ne se choisit pas, et s'appelle Suppression", () => {
  const r = { type: "retouche", x: 0, y: 0, largeur: 8, hauteur: 8, png: "AA==" };
  assert.equal(formeSous([r], { x: 3, y: 3 }, 1, 6), null);
  assert.equal(etiquette([], [r]), "Suppression");
});

test("une sélection d'objet se tire par l'objet, pas par sa boîte", async () => {
  const { dansContour } = await import("../../src/modules/captures/formes.ts");
  // Un L dans une boîte 3 x 3 : le coin (2, 0) est dans la boîte, hors de l'objet.
  const m = new Uint8Array(100);
  for (const [x, y] of [[2, 2], [2, 3], [2, 4], [3, 4], [4, 4]]) m[y * 10 + x] = 1;
  const c = contourDepuisMasque(m, 10);
  assert.ok(dansContour(c, { x: 2.5, y: 2.5 }));
  assert.ok(dansContour(c, { x: 4.5, y: 4.5 }));
  assert.ok(!dansContour(c, { x: 4.5, y: 2.5 }), "le coin vide de la boîte");
  assert.ok(!dansContour(c, { x: 1.5, y: 2.5 }), "hors de la boîte");
});

test("un coup de pinceau n'envoie que le voisinage du trou", async () => {
  const { cadreTrou, rognerMasque } = await import("../../src/modules/captures/formes.ts");
  const [l, h] = [2000, 3000];
  const trou = new Uint8Array(l * h);
  for (let y = 500; y < 503; y++) for (let x = 600; x < 603; x++) trou[y * l + x] = 1;
  const c = cadreTrou(trou, l, h);
  // Une marge de 64 pixels au moins autour du trou.
  assert.deepEqual(c, { x: 536, y: 436, largeur: 131, hauteur: 131 });
  const r = rognerMasque(trou, l, c);
  assert.equal(r.length, 131 * 131);
  assert.deepEqual(allumes(r, 131).slice(0, 2), [[64, 64], [65, 64]]);
  assert.equal(r.reduce((s, v) => s + v, 0), 9);
  // Au bord de l'image, le cadre s'arrête au bord ; un grand trou garde une marge à sa taille.
  const bord = new Uint8Array(l * h);
  for (let x = 0; x < 300; x++) bord[x] = 1;
  assert.deepEqual(cadreTrou(bord, l, h), { x: 0, y: 0, largeur: 600, hauteur: 301 });
  // Un trou vide : l'image entière, et le calcul dit qu'il n'y a rien à supprimer.
  assert.deepEqual(cadreTrou(new Uint8Array(l * h), l, h), { x: 0, y: 0, largeur: l, hauteur: h });
});
