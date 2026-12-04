// La sélection de zone (0.28) : masques, morceaux déplacés, copiés, effacés, gardés.
// Un pixel est dans la sélection quand son centre l'est.
import assert from "node:assert/strict";
import { test } from "node:test";

import {
  appliquerMorceau,
  atteint,
  boite,
  boiteMasque,
  contourTrace,
  dansContour,
  dansPolygone,
  deplacer,
  etiquette,
  masque,
  orienterForme,
  recadrageGarde,
  remplir,
} from "../../src/modules/captures/formes.ts";

/** Une image de `l` x `h` pixels, tous de la couleur donnée (r, g, b, a). */
function image(l, h, rvba = [0, 0, 0, 255]) {
  const data = new Uint8ClampedArray(l * h * 4);
  for (let i = 0; i < l * h; i++) data.set(rvba, i * 4);
  return { data, width: l, height: h };
}
const pixel = (img, x, y) => [...img.data.slice((y * img.width + x) * 4, (y * img.width + x) * 4 + 4)];
const compte = (m) => m.reduce((n, v) => n + v, 0);
const morceau = (contour, action, dx = 0, dy = 0) => ({ type: "morceau", ...contour, action, dx, dy });

test("le masque d'un rectangle prend les pixels dont le centre est dedans", () => {
  const m = masque({ contour: "rectangle", x: 2, y: 2, largeur: 3, hauteur: 2 }, image(10, 10));
  assert.equal(compte(m), 6);
  for (const [x, y] of [[2, 2], [4, 2], [2, 3], [4, 3]]) assert.equal(m[y * 10 + x], 1, `${x},${y}`);
  for (const [x, y] of [[1, 2], [5, 2], [2, 1], [2, 4]]) assert.equal(m[y * 10 + x], 0, `${x},${y}`);
});

test("le masque d'une ellipse garde son centre et laisse ses coins", () => {
  const m = masque({ contour: "ellipse", x: 0, y: 0, largeur: 10, hauteur: 10 }, image(10, 10));
  assert.equal(m[5 * 10 + 5], 1);
  assert.equal(m[0], 0);
  assert.equal(m[9 * 10 + 9], 0);
  // Une ellipse de 10 de large couvre à peu près pi * 25 pixels.
  assert.ok(Math.abs(compte(m) - Math.PI * 25) < 8, `${compte(m)}`);
});

test("le masque d'un lasso suit la règle pair-impair, pixel par pixel", () => {
  // Une étoile qui se recoupe : le centre est dehors selon la règle pair-impair.
  const points = [10, 0, 16, 20, 0, 7, 20, 7, 4, 20];
  const m = masque({ contour: "lasso", x: 0, y: 0, largeur: 20, hauteur: 20, points }, image(20, 20));
  for (let y = 0; y < 20; y++) {
    for (let x = 0; x < 20; x++) assert.equal(m[y * 20 + x], dansPolygone({ x: x + 0.5, y: y + 0.5 }, points) ? 1 : 0, `${x},${y}`);
  }
  assert.ok(compte(m) > 50);
});

test("le masque de la baguette magique est la zone de couleur proche", () => {
  const img = image(6, 2, [255, 0, 0, 255]);
  for (let y = 0; y < 2; y++) for (let x = 3; x < 6; x++) img.data.set([0, 0, 255, 255], (y * 6 + x) * 4);
  const m = masque({ contour: "baguette", x: 0, y: 0, largeur: 3, hauteur: 2, gx: 1, gy: 1 }, img);
  assert.deepEqual([...m], [1, 1, 1, 0, 0, 0, 1, 1, 1, 0, 0, 0]);
  assert.deepEqual(boiteMasque(m, 6), { x: 0, y: 0, largeur: 3, hauteur: 2 });
  assert.equal(boiteMasque(new Uint8Array(12), 6), null);
});

test("le pot de peinture remplit toujours la même zone que la baguette", () => {
  const img = image(4, 4, [10, 10, 10, 255]);
  img.data.set([200, 200, 200, 255], (1 * 4 + 1) * 4);
  const m = masque({ contour: "baguette", x: 0, y: 0, largeur: 4, hauteur: 4, gx: 0, gy: 0 }, img);
  remplir(img, 0, 0, "#00ff00");
  for (let i = 0; i < 16; i++) assert.equal(img.data[i * 4 + 1] === 255, m[i] === 1, `pixel ${i}`);
});

/** Une ligne de six pixels de couleurs distinctes, A à F. */
function rangee() {
  const img = image(6, 1);
  for (let x = 0; x < 6; x++) img.data.set([x * 40, 0, 0, 255], x * 4);
  return img;
}
const rouges = (img) => Array.from({ length: img.width }, (_, x) => (pixel(img, x, 0)[3] === 0 ? "vide" : pixel(img, x, 0)[1] === 255 ? "blanc" : pixel(img, x, 0)[0] / 40));
const ab = { contour: "rectangle", x: 0, y: 0, largeur: 2, hauteur: 1 };

test("rendre transparent vide la zone, et rien d'autre", () => {
  const img = rangee();
  appliquerMorceau(img, morceau(ab, "effacer"));
  assert.deepEqual(rouges(img), ["vide", "vide", 2, 3, 4, 5]);
});

test("garder la zone vide tout le reste", () => {
  const img = rangee();
  appliquerMorceau(img, morceau(ab, "garder"));
  assert.deepEqual(rouges(img), [0, 1, "vide", "vide", "vide", "vide"]);
});

test("déplacer coupe : la place quittée devient blanche", () => {
  const img = rangee();
  appliquerMorceau(img, morceau(ab, "deplacer", 3, 0));
  assert.deepEqual(rouges(img), ["blanc", "blanc", 2, 0, 1, 5]);
});

test("copier laisse l'original en place", () => {
  const img = rangee();
  appliquerMorceau(img, morceau(ab, "copier", 3, 0));
  assert.deepEqual(rouges(img), [0, 1, 2, 0, 1, 5]);
});

test("un morceau poussé hors de l'image est coupé au bord, sans erreur", () => {
  const img = rangee();
  appliquerMorceau(img, morceau(ab, "copier", 5, 0));
  assert.deepEqual(rouges(img), [0, 1, 2, 3, 4, 0]);
  appliquerMorceau(img, morceau(ab, "copier", -9, 4));
  assert.deepEqual(rouges(img), [0, 1, 2, 3, 4, 0]);
});

test("un morceau se déplace par son décalage, sa sélection reste sur place", () => {
  const m = morceau(ab, "deplacer", 3, 0);
  const d = deplacer(m, 1, 2);
  assert.deepEqual([d.x, d.y, d.dx, d.dy], [0, 0, 4, 2]);
  assert.deepEqual(boite(d, 1), { x: 4, y: 2, largeur: 2, hauteur: 1 });
  // Une zone rendue transparente ou gardée ne se déplace pas.
  assert.equal(deplacer(morceau(ab, "effacer"), 5, 5).x, 0);
  assert.deepEqual(boite(morceau(ab, "garder", 9, 9), 1), { x: 0, y: 0, largeur: 2, hauteur: 1 });
});

test("l'historique nomme les gestes de la sélection", () => {
  const d = morceau(ab, "deplacer", 3, 0);
  assert.equal(etiquette([], [d]), "Zone déplacée");
  assert.equal(etiquette([], [morceau(ab, "copier", 3, 0)]), "Zone copiée");
  assert.equal(etiquette([], [morceau(ab, "effacer")]), "Zone rendue transparente");
  assert.equal(etiquette([], [morceau(ab, "garder")]), "Zone gardée");
  assert.equal(etiquette([d], [deplacer(d, 4, 1)]), "Zone déplacée");
  assert.equal(etiquette([d], []), "Zone supprimée");
});

test("un miroir retourne la zone, le tracé, la graine et le décalage", () => {
  const taille = { largeur: 100, hauteur: 50 };
  const lasso = { contour: "lasso", x: 10, y: 5, largeur: 10, hauteur: 10, points: [10, 5, 20, 5, 15, 15] };
  const o = orienterForme(morceau(lasso, "deplacer", 7, 3), "horizontal", taille, 1);
  assert.deepEqual([o.x, o.y, o.largeur, o.hauteur, o.dx, o.dy], [80, 5, 10, 10, -7, 3]);
  assert.deepEqual(o.points, [90, 5, 80, 5, 85, 15]);
  const b = orienterForme(morceau({ contour: "baguette", x: 0, y: 0, largeur: 4, hauteur: 4, gx: 2, gy: 1 }, "copier", 5, 0), "pivoter", taille, 1);
  assert.deepEqual([b.gx, b.gy, b.dx, b.dy], [49, 2, 0, 5]);
});

test("garder la zone donne le recadrage de l'enregistrement : le dernier geste compte", () => {
  const img = { largeur: 100, hauteur: 80 };
  assert.equal(recadrageGarde([], img), null);
  assert.equal(recadrageGarde([morceau(ab, "effacer")], img), null);
  const formes = [morceau({ ...ab, x: 5, y: 5, largeur: 20, hauteur: 10 }, "garder"), morceau({ ...ab, x: 10.4, y: 20.6, largeur: 30, hauteur: 70 }, "garder")];
  // Arrondi aux pixels, borné à l'image.
  assert.deepEqual(recadrageGarde(formes, img), { x: 10, y: 21, largeur: 30, hauteur: 59 });
});

test("un point est dans la sélection selon sa forme", () => {
  const ell = { contour: "ellipse", x: 0, y: 0, largeur: 10, hauteur: 10 };
  assert.ok(dansContour(ell, { x: 5, y: 5 }));
  assert.ok(!dansContour(ell, { x: 0.5, y: 0.5 }));
  const lasso = contourTrace("lasso", { x: 0, y: 0 }, { x: 0, y: 0 }, [0, 0, 10, 0, 0, 10]);
  assert.deepEqual([lasso.x, lasso.y, lasso.largeur, lasso.hauteur], [0, 0, 10, 10]);
  assert.ok(dansContour(lasso, { x: 2, y: 2 }));
  assert.ok(!dansContour(lasso, { x: 8, y: 8 }));
  assert.deepEqual(contourTrace("rectangle", { x: 9, y: 2 }, { x: 3, y: 7 }, []), { contour: "rectangle", x: 3, y: 2, largeur: 6, hauteur: 5 });
});

test("un morceau posé se reprend là où il est arrivé ; une zone effacée ou gardée, jamais", () => {
  const m = morceau(ab, "deplacer", 10, 0);
  assert.ok(atteint(m, { x: 11, y: 0.5 }, 1, 0));
  assert.ok(!atteint(m, { x: 1, y: 0.5 }, 1, 0));
  assert.ok(!atteint(morceau(ab, "effacer"), { x: 1, y: 0.5 }, 1, 0));
  assert.ok(!atteint(morceau(ab, "garder"), { x: 1, y: 0.5 }, 1, 0));
});
