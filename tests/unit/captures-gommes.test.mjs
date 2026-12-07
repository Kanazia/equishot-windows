// Les gommes (0.31, ADR-031) : le pinceau qui rend transparent, la zone de couleur proche d'un
// clic, la couleur prise au départ du trait, et leur forme à masque.
import assert from "node:assert/strict";
import { test } from "node:test";

import { couverturePinceau, decoderMasque, decouperMasque, estFond, etiquette, formeSous, orienterForme, procheDe } from "../../src/modules/captures/formes.ts";

test("la gomme a un bord adouci, plein au centre", () => {
  const m = couverturePinceau([2, 5, 17, 5], 4, 20, 10);
  const en = (x, y) => m[y * 20 + x];
  assert.equal(en(10, 5), 255);
  // Centre du pixel à 2,5 du trait : au-delà du rayon 2, plus rien.
  assert.equal(en(10, 7), 0);
  // Un trait décalé d'un quart de pixel : son bord est entre les deux.
  const b = couverturePinceau([2, 5.25, 17, 5.25], 4, 20, 10)[7 * 20 + 10];
  assert.ok(b > 0 && b < 255, `bord ${b}`);
  // Les segments ne s'ajoutent pas : le coude garde la plus forte couverture.
  assert.equal(couverturePinceau([5, 5, 10, 5, 5, 5], 4, 20, 10)[5 * 20 + 7], 255);
});

test("la gomme d'arrière-plan ne prend que la couleur du départ", () => {
  // Trois pixels : rouge, presque rouge, bleu.
  const image = { data: Uint8ClampedArray.from([200, 0, 0, 255, 220, 10, 0, 255, 0, 0, 200, 255]), width: 3, height: 1 };
  const couverture = Uint8Array.from([255, 128, 255]);
  assert.deepEqual([...procheDe(image, [200, 0, 0, 255], couverture)], [255, 128, 0]);
});

test("un masque se découpe à sa boîte et garde ses niveaux", () => {
  const m = new Uint8Array(20);
  m[6] = 255;
  m[12] = 136;
  const z = decouperMasque(m, 5);
  assert.deepEqual([z.x, z.y, z.largeur, z.hauteur], [1, 1, 2, 2]);
  assert.deepEqual([...decoderMasque(z.masque, 4)], [255, 0, 0, 136]);
  assert.equal(decouperMasque(new Uint8Array(20), 5), null);
});

test("une gomme vit sous les annotations et suit l'image", () => {
  const m = new Uint8Array(20);
  m[6] = 255;
  m[7] = 136;
  const gomme = { type: "gomme", ...decouperMasque(m, 5) };
  assert.equal(estFond(gomme), true);
  assert.equal(formeSous([gomme], { x: 1.5, y: 1.5 }, 1, 6), null);
  assert.equal(etiquette([], [gomme]), "Gomme");
  // Image de 5 x 4 retournée à l'horizontale : les pixels (1, 1) et (2, 1) vont en (3, 1) et (2, 1).
  const r = orienterForme(gomme, "horizontal", { largeur: 5, hauteur: 4 }, 1);
  assert.deepEqual([r.x, r.y, r.largeur, r.hauteur], [2, 1, 2, 1]);
  assert.deepEqual([...decoderMasque(r.masque, 2)], [136, 255]);
});
