// Le cache des retouches décodées (0.30) : il ne jette jamais une image que le dernier dessin a posée.
import assert from "node:assert/strict";
import { test } from "node:test";

// Un décodeur factice : chaque PNG devient un objet fermable.
globalThis.createImageBitmap = async () => ({ width: 1, height: 1, close() {} });
const { dessinerRetouches, preparerRetouches, retouchesPretes } = await import("../../src/modules/captures/retouche.ts");

const retouche = (i) => ({ type: "retouche", x: i, y: 0, largeur: 1, hauteur: 1, png: btoa(`png-${i}`) });
const ctx = { save() {}, restore() {}, translate() {}, transform() {}, drawImage() {} };

test("une 65e retouche ne fait sortir aucune retouche affichée", async () => {
  const posees = Array.from({ length: 64 }, (_, i) => retouche(i));
  await preparerRetouches(posees);
  dessinerRetouches(ctx, posees);
  const neuve = retouche(64);
  // Comme `combler` : seule la forme neuve est passée.
  await preparerRetouches([neuve]);
  assert.equal(retouchesPretes([...posees, neuve]), true);
});

test("deux préparations simultanées ne décodent un PNG qu'une fois", async () => {
  let decodages = 0;
  globalThis.createImageBitmap = async () => {
    decodages++;
    await new Promise((r) => setTimeout(r, 20));
    return { width: 1, height: 1, close() {} };
  };
  const neuve = retouche(1000);
  // Comme l'effet d'Annotation, rejoué à chaque rendu tant que le PNG n'est pas prêt.
  await Promise.all([preparerRetouches([neuve]), preparerRetouches([neuve]), preparerRetouches([neuve])]);
  assert.equal(decodages, 1);
  assert.equal(retouchesPretes([neuve]), true);
});
