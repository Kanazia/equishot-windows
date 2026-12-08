# Journal des versions

Les versions depuis la 0.26.

## 0.34.0, 2026-12-08

- Nouvel onglet « Nouveautés » dans la fenêtre d'EquiShot : ce que chaque version apporte, la
  dernière en tête. Un point de couleur le signale tant que vous ne l'avez pas ouvert.
- Quand une mise à jour est disponible, l'onglet montre ce qu'elle contient avant de l'installer,
  versions sautées comprises.

## 0.33.0, 2026-12-07

- Baguette magique : un nouveau mode prend une couleur sur toute l'image, d'un clic.
- « Remplacer la couleur » : la couleur de la zone sélectionnée prend celle de la palette. Le texte
  reste net, sans liseré.
- Nouveau menu « Réglages de l'image » : luminosité et contraste vus en direct, noir et blanc,
  négatif, sur la zone sélectionnée ou sur toute l'image.
- Nouvel outil « Règle » (touche I) : tirez un trait, sa longueur s'affiche en pixels. Maj le tient
  droit, et rien ne s'enregistre avec l'image.
- « Taille de l'image » : en pixels ou en pourcentage, jusqu'à 200 %. Elle reste modifiable après
  coup.
- « Exporter » : une copie en PNG, JPEG ou WebP, sous le poids que vous choisissez.
- En recadrage, « Rogner les bords unis » enlève les marges vides d'un clic.
- Correction : dans une petite fenêtre, l'image bougeait pendant qu'on traçait une sélection.

## 0.32.0, 2026-12-07

- Nouvel outil « Tampon de duplication » (touche U) : Ctrl+clic sur une zone, puis peignez ailleurs
  pour la recopier. Une croix montre ce que vous recopiez, et la copie se voit sous la main.
- « Correcteur » fait de même en prenant les tons de l'endroit peint : un défaut sur un dégradé
  disparaît sans laisser de tache.
- « Pièce » : entourez un défaut, glissez-le vers une zone propre, elle vient le couvrir.
- Déplacer une zone sans laisser de trou : un bouton de la barre de sélection comble son ancienne
  place avec ce qui l'entoure.

## 0.31.0, 2026-12-07

- Nouvel outil « Gomme » (touche X) : peignez pour rendre transparent, le résultat se voit sous
  la main. Même réglage du pinceau que « Supprimer », `[` et `]` ou Ctrl+molette.
- « Gomme d'arrière-plan » n'efface que la couleur où le trait commence : on passe le long d'un
  objet sans le mordre.
- « Gomme magique » efface d'un clic toute la zone de couleur proche.
- Correction : avec le menu d'un outil ouvert, Échap fermait toute la capture. Il ne ferme plus
  que le menu.

## 0.30.0, 2026-12-06

- Nouvel outil « Supprimer » (touche J) : peignez sur ce qui doit disparaître, un mot, un nom,
  une notification, et EquiShot comble avec ce qui l'entoure. Sur une interface, le fond se
  reconstruit proprement, filets et aplats compris ; sur une photo, un petit modèle prend le
  relais. Tout se calcule sur votre PC.
- La taille du pinceau se règle avec `[` et `]`, ou Ctrl+molette.
- Nouvelle forme de sélection « Objet » : un clic sur un bouton, une carte ou une icône la
  sélectionne d'un coup. Maj+clic en ajoute un autre, Ctrl+clic en retire un.
- Nouveau bouton « Sélectionner le sujet », à côté d'« Effacer le fond ».
- Une zone sélectionnée gagne « Remplir d'après le contenu » et « Intervertir » (Maj+Ctrl+I).
  Ctrl+A sélectionne toute l'image.
- Chaque suppression s'annule avec Ctrl+Z et apparaît dans l'historique. Ctrl+Z pendant un
  calcul annule la suppression qui attend, sans toucher à la précédente.
- Une sélection d'objet se déplace en la saisissant sur l'objet lui-même.

## 0.29.1, 2026-12-05

- Correction : avec le menu « Effacer le fond » ouvert, Échap fermait toute la capture, et
  l'annotation en cours avec elle. Il ne ferme plus que le menu.
- Pendant le calcul de « Sujet », le bouton montre qu'il travaille, même menu fermé.
- Quand l'effacement échoue, le message dit quoi faire, et il disparaît au prochain essai.
- Au clavier, le menu se parcourt avec Tab, et le focus revient au bouton à sa fermeture.

## 0.29.0, 2026-12-04

- Nouveau bouton « Effacer le fond » sous l'image, avec deux choix.
- « Sujet » garde ce qui se détache (une personne, un objet, une illustration) et rend le
  reste transparent. Le calcul se fait sur votre PC, par un petit modèle livré avec EquiShot :
  rien ne part sur internet. Le premier usage prend quelques secondes, les suivants sont
  presque instantanés sur une carte graphique récente.
- « Fond uni » retire la couleur qui entoure l'image, idéal pour une fenêtre, un tableau ou
  un logo sur fond blanc. Il marche sans le modèle.
- Les deux s'annulent avec Ctrl+Z et apparaissent dans l'historique sous le nom « Fond
  effacé ». L'image enregistrée et copiée est un PNG transparent.

## 0.28.0, 2026-12-04

- Les outils d'annotation passent en colonne à gauche de l'image, comme dans un logiciel de
  dessin, et les actions (Annuler, Rétablir, Copier, Terminer…) sous l'image. La barre ne
  déborde plus de l'écran.
- L'historique se voit : un bouton, ou Ctrl+Z, ouvre la liste de vos gestes, chacun avec son
  nom (« Flèche ajoutée », « Couleur du rectangle »…). Un clic sur une ligne revient à ce
  moment-là.
- Sélection de zone, comme dans Paint : l'outil Sélection (V) trace un rectangle, une ellipse
  ou un lasso, et la Baguette magique (W) prend d'un clic une zone de couleur proche.
- Sur la zone sélectionnée : tirez-la pour la déplacer, Ctrl en tirant (ou Ctrl+C puis
  Ctrl+V) pour la copier, Suppr pour la rendre transparente, « Garder la zone » pour ne garder
  qu'elle, l'image étant recadrée autour.
- La transparence est réelle : l'image enregistrée et copiée est un PNG transparent. Le damier
  qu'on voit dessous n'est qu'un repère à l'écran.
- Chaque geste sur une zone s'annule et apparaît dans l'historique.

## 0.26.0, 2026-12-04

- Le Tampon s'ouvre d'un clic sur son bouton : la grille d'émojis apparaît tout de suite,
  vous en choisissez un et elle se referme. Chaque clic sur l'image le pose, autant de fois
  que vous voulez. Recliquez sur Tampon pour changer d'émoji. La grille compte maintenant
  42 émojis, et un champ en dessous prend n'importe quel autre émoji (Win + . puis Entrée).
- Toutes les couleurs : la palette a un carré de couleurs et une réglette de teinte, comme
  dans un logiciel de dessin, et un champ pour taper un code (#12AB34). Les huit couleurs
  rapides restent en haut.
- Toutes les tailles : une jauge règle l'épaisseur de 0,5 à 10, en plus des trois tailles
  rapides.
- Des aplats : rectangle, ellipse, triangle et forme libre se tracent en cadre ou en aplat
  (choix « Cadre » ou « Aplat » dans la palette).
- Deux nouvelles formes : le triangle et la forme libre (tracée à main levée, fermée seule).
- Le pot de peinture remplit d'un clic une zone de couleur proche, sur la capture comme sur
  les formes déjà posées.
- Depuis une vignette, « Modifier » et « Ouvrir dans la galerie » ouvrent la fenêtre devant
  vos autres applications dès le premier clic, et à côté de la pastille et des vignettes,
  plus derrière elles.
- Sécurité : la mise à jour intégrée n'embarque plus de lecteur d'archives zip, qui portait
  deux failles connues. Elle installe directement l'installeur signé, comme avant.
