/**
 * La meilleure qualité (0,05 à 0,95) dont le poids tient sous `max` octets, ou `null` si même la
 * plus basse dépasse (0.33). `poids` encode l'image à cette qualité et rend sa taille.
 */
export async function chercherQualite(poids: (qualite: number) => Promise<number>, max: number): Promise<number | null> {
  if ((await poids(0.95)) <= max) return 0.95;
  if ((await poids(0.05)) > max) return null;
  let [bas, haut] = [0.05, 0.95];
  // Sept moitiés : à moins d'un centième de la meilleure.
  for (let k = 0; k < 7; k++) {
    const milieu = (bas + haut) / 2;
    if ((await poids(milieu)) <= max) bas = milieu;
    else haut = milieu;
  }
  return bas;
}
