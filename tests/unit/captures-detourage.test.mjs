// Effacer le fond (0.29, ADR-029) : « Fond uni » sans modèle, « Sujet » par un masque
// rangé dans la forme, compressé, et qui suit l'orientation de l'image.
import assert from "node:assert/strict";
import { test } from "node:test";

import {
  appliquerDetourage,
  decoderMasque,
  encoderMasque,
  etiquette,
  masqueFondUni,
  orienterForme,
} from "../../src/modules/captures/formes.ts";

/** Une image de `l` x `h` pixels, tous de la couleur donnée (r, g, b, a). */
function image(l, h, rvba = [255, 255, 255, 255]) {
  const data = new Uint8ClampedArray(l * h * 4);
  for (let i = 0; i < l * h; i++) data.set(rvba, i * 4);
  return { data, width: l, height: h };
}
const peindre = (img, x0, y0, x1, y1, rvba) => {
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) img.data.set(rvba, (y * img.width + x) * 4);
};
const alpha = (img, x, y) => img.data[(y * img.width + x) * 4 + 3];
const sujet = (l, h, m) => ({ type: "detourage", methode: "sujet", largeur: l, hauteur: h, masque: encoderMasque(m) });

test("le masque compressé revient tel quel, à 16 niveaux d'opacité", () => {
  const m = new Uint8Array([0, 0, 0, 255, 255, 128, 17, 17, 0, 255]);
  const rendu = decoderMasque(encoderMasque(m), m.length);
  assert.deepEqual([...rendu], [0, 0, 0, 255, 255, 136, 17, 17, 0, 255]);
});

test("une longue plage tient en quelques octets, et un masque de la mauvaise taille est refusé", () => {
  const m = new Uint8Array(1_000_000).fill(255);
  const code = encoderMasque(m);
  assert.ok(code.length < 16, `${code.length}`);
  assert.equal(decoderMasque(code, m.length)?.length, m.length);
  assert.equal(decoderMasque(code, m.length + 1), null);
  assert.equal(decoderMasque("pas du base64 !", 4), null);
});

test("Fond uni prend la couleur du bord reliée au bord, et laisse le sujet et ses trous fermés", () => {
  // Un fond blanc, un carré rouge au milieu avec un trou blanc fermé, et une tache grise au bord.
  const img = image(12, 12);
  peindre(img, 3, 3, 9, 9, [200, 0, 0, 255]);
  peindre(img, 5, 5, 7, 7, [255, 255, 255, 255]);
  peindre(img, 0, 0, 2, 1, [128, 128, 128, 255]);
  const m = masqueFondUni(img);
  assert.equal(m[0], 0, "la tache grise du bord n'est pas la couleur du bord");
  assert.equal(m[11], 1);
  assert.equal(m[2 * 12 + 2], 1);
  assert.equal(m[4 * 12 + 4], 0, "le sujet reste");
  assert.equal(m[5 * 12 + 5], 0, "le trou fermé du sujet n'est pas relié au bord");
});

test("Fond uni tolère l'écart du pot de peinture, et rien au-delà", () => {
  const img = image(6, 6, [250, 250, 250, 255]);
  peindre(img, 0, 3, 6, 6, [210, 250, 250, 255]);
  peindre(img, 2, 2, 4, 4, [150, 250, 250, 255]);
  const m = masqueFondUni(img);
  assert.equal(m[5 * 6], 1, "40 d'écart : dans la tolérance");
  assert.equal(m[2 * 6 + 2], 0, "100 d'écart : hors de la tolérance");
});

test("appliquer « Fond uni » rend le fond transparent et garde le sujet", () => {
  const img = image(8, 8);
  peindre(img, 2, 2, 6, 6, [0, 0, 200, 255]);
  appliquerDetourage(img, { type: "detourage", methode: "uni" });
  assert.equal(alpha(img, 0, 0), 0);
  assert.equal(alpha(img, 7, 7), 0);
  assert.equal(alpha(img, 3, 3), 255);
});

test("appliquer « Sujet » multiplie l'opacité par le masque, et ignore un masque d'une autre taille", () => {
  const img = image(2, 2, [10, 20, 30, 255]);
  img.data[3 * 4 + 3] = 136;
  appliquerDetourage(img, sujet(2, 2, new Uint8Array([0, 255, 136, 255])));
  assert.deepEqual([alpha(img, 0, 0), alpha(img, 1, 0), alpha(img, 0, 1), alpha(img, 1, 1)], [0, 255, 136, 136]);
  const autre = image(3, 2);
  appliquerDetourage(autre, sujet(2, 2, new Uint8Array([0, 0, 0, 0])));
  assert.equal(alpha(autre, 0, 0), 255);
});

test("le masque du sujet pivote et se retourne avec l'image", () => {
  // 3 x 2 : seule la case en haut à gauche est gardée.
  const m = new Uint8Array([255, 0, 0, 0, 0, 0]);
  const pivote = orienterForme(sujet(3, 2, m), "pivoter", { largeur: 3, hauteur: 2 }, 1);
  assert.equal(pivote.largeur, 2);
  assert.equal(pivote.hauteur, 3);
  // Un quart de tour horaire : le coin haut gauche passe en haut à droite.
  assert.deepEqual([...decoderMasque(pivote.masque, 6)], [0, 255, 0, 0, 0, 0]);
  const miroir = orienterForme(sujet(3, 2, m), "horizontal", { largeur: 3, hauteur: 2 }, 1);
  assert.deepEqual([...decoderMasque(miroir.masque, 6)], [0, 0, 255, 0, 0, 0]);
  const uni = { type: "detourage", methode: "uni" };
  assert.equal(orienterForme(uni, "pivoter", { largeur: 3, hauteur: 2 }, 1), uni);
});

test("l'historique nomme le pas « Fond effacé »", () => {
  assert.equal(etiquette([], [{ type: "detourage", methode: "uni" }]), "Fond effacé");
  assert.equal(etiquette([], [sujet(1, 1, new Uint8Array([255]))]), "Fond effacé");
});
