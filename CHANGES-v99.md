# v99 — 22 décembre 2026

## Page de connexion refaite sur le modèle de la vidéo
- Intro : l'aigle se dessine (plan de construction), se colore, monte, le nom apparaît, puis zoom vers la connexion (une fois par visite, un toucher la passe).
- En-tête avec éclairs, feuille crème qui monte, onglets à pastille glissante, champs en rouge avec secousse, bouton rond pendant l'envoi.
- Polices et couleurs de l'application (Bricolage Grotesque, DM Sans, jaune, rouge, logo CHRISTMAS FREE GAIN).
- Aucun chiffre d'exemple dans les champs ; le nombre de chiffres saisis est affiché sous le code (8, 9 ou 10 acceptés en entier).
- L'écran « Bon retour » (10 s, musique) ne s'affiche plus par-dessus /login.
- Parcours changé : le numéro est demandé à la création du compte (onglet Inscription, ou juste après Google/GitHub), plus à chaque connexion.
  L'écran « code rempli tout seul » (qui ne vérifiait rien) est retiré.
- Apple (présent dans la vidéo) est remplacé par GitHub, déjà configuré.

## Mot de passe proposé
- À l'inscription par email : mot de passe fort proposé (Utiliser / autre / copier) et demande d'enregistrement au navigateur.
- Nouveau compte Google : écran « Un mot de passe » (« Plus tard » possible).

## Code par email
- Code de 6 à 10 chiffres accepté (avant : coupé à 6).
- Vérification avec le type `email`.
- Fermer l'application pour lire l'email ne ramène plus au début.
- Compte déjà existant : message clair (Supabase n'envoie alors aucun email).
- « Email non confirmé » à la connexion : un code est réellement renvoyé.
- Renvoi : attente de 60 s, erreurs en français.

## À régler dans Supabase
- Authentication → URL Configuration : ajouter `https://richfreegain.com/login` aux Redirect URLs.
- Aucun SQL à exécuter.
