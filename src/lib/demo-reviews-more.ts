// 150 avis FICTIFS supplémentaires de démonstration (en plus de demo-reviews.ts). Ils ne proviennent d'aucun vrai client
// et sont toujours affichés avec la mention « Exemple fictif » (voir Reviews.tsx).
import type { DemoReview } from "./demo-reviews";

const RAW: [string, number, string, string][] = [
[
"Lamine E.",
3,
"Correct, mais la vérification d'identité prend du temps.",
"2026-09-20"
],
[
"Aminata A.",
5,
"Dépôt Moov validé, le solde est à jour.",
"2026-09-21"
],
[
"Habib T.",
5,
"Interface claire, je m'y retrouve facilement.",
"2026-09-22"
],
[
"Eric T.",
5,
"Dépôt propre, crédité après validation.",
"2026-09-23"
],
[
"Rokia E.",
4,
"J'ai gagné sur Penalty, content du jeu.",
"2026-09-23"
],
[
"Delphine E.",
4,
"Mon dépôt est passé du premier coup avec la capture.",
"2026-09-23"
],
[
"Noëlle Y.",
4,
"J'ai retiré hier, l'argent est bien arrivé sur Moov.",
"2026-09-24"
],
[
"Olivia L.",
5,
"Mon dépôt est passé du premier coup avec la capture.",
"2026-09-24"
],
[
"Kady E.",
3,
"Bien dans l'ensemble, j'aimerais plus de promotions.",
"2026-09-24"
],
[
"Dieudonné F.",
5,
"J'ai retiré hier, l'argent est bien arrivé sur MTN.",
"2026-09-24"
],
[
"Xavier N.",
1,
"Dépôt refusé car ma capture était floue, j'ai dû refaire.",
"2026-09-26"
],
[
"Raïssa L.",
5,
"Jeux fluides et animations soignées.",
"2026-09-27"
],
[
"Ulrich S.",
4,
"Dépôt confirmé, les frais étaient bien affichés avant.",
"2026-09-28"
],
[
"Fanta Y.",
3,
"Ça marche bien, j'attends de voir sur la durée.",
"2026-09-28"
],
[
"Habib P.",
2,
"Les frais m'ont surpris au début, à lire avant de payer.",
"2026-09-28"
],
[
"Nestor H.",
5,
"J'ai gagné sur Penalty, content du jeu.",
"2026-09-30"
],
[
"Mariame J.",
4,
"Mon dépôt est passé du premier coup avec la capture.",
"2026-10-01"
],
[
"Désiré Y.",
1,
"J'ai perdu plusieurs parties d'affilée, c'est frustrant.",
"2026-10-01"
],
[
"Chantal C.",
5,
"Dépôt Wave validé, le solde est à jour.",
"2026-10-02"
],
[
"Clarisse T.",
3,
"Pas mal, il manque quelques matchs en direct.",
"2026-10-02"
],
[
"Flora O.",
5,
"L'investissement est expliqué avec les risques, c'est honnête.",
"2026-10-03"
],
[
"Kady K.",
4,
"Bonne ambiance, les jeux tournent bien sur mon téléphone.",
"2026-10-03"
],
[
"Hamed B.",
5,
"Premier retrait sans problème, je suis rassuré.",
"2026-10-03"
],
[
"Mariame E.",
2,
"Dépôt refusé car ma capture était floue, j'ai dû refaire.",
"2026-10-03"
],
[
"Valentin V.",
5,
"Dépôt confirmé, les frais étaient bien affichés avant.",
"2026-10-03"
],
[
"Kady M.",
4,
"Retrait validé et envoyé, le statut s'est mis à jour tout seul.",
"2026-10-04"
],
[
"Ulrich D.",
4,
"Interface claire, je m'y retrouve facilement.",
"2026-10-04"
],
[
"Narcisse G.",
5,
"Premier retrait sans problème, je suis rassuré.",
"2026-10-05"
],
[
"Gaston L.",
5,
"Mon dépôt est passé du premier coup avec la capture.",
"2026-10-05"
],
[
"Dieudonné E.",
5,
"J'ai retiré hier, l'argent est bien arrivé sur MTN.",
"2026-10-05"
],
[
"Roméo K.",
5,
"Bonne ambiance, les jeux tournent bien sur mon téléphone.",
"2026-10-06"
],
[
"Awa L.",
3,
"Pas mal, il manque quelques matchs en direct.",
"2026-10-07"
],
[
"Blandine F.",
5,
"J'ai gagné sur Penalty, content du jeu.",
"2026-10-07"
],
[
"Valentin J.",
3,
"Bonne application, les frais auraient pu être plus bas.",
"2026-10-07"
],
[
"Ivan W.",
4,
"Le dépôt est propre, aucun souci.",
"2026-10-09"
],
[
"Lamine D.",
4,
"Bonne ambiance, les jeux tournent bien sur mon téléphone.",
"2026-10-09"
],
[
"Yasmine S.",
4,
"Retrait validé et envoyé, le statut s'est mis à jour tout seul.",
"2026-10-09"
],
[
"Martial L.",
1,
"Trois pertes de suite, je fais une pause.",
"2026-10-11"
],
[
"Pierre C.",
4,
"Mon retrait est passé, rien à dire.",
"2026-10-11"
],
[
"Marius Z.",
2,
"Trois pertes de suite, je fais une pause.",
"2026-10-12"
],
[
"Léon Z.",
3,
"Bien dans l'ensemble, j'aimerais plus de promotions.",
"2026-10-12"
],
[
"Nestor M.",
5,
"Retrait payé, la notification est bien arrivée.",
"2026-10-13"
],
[
"Cyrille Y.",
4,
"Installation facile sur l'écran d'accueil, c'est pratique.",
"2026-10-14"
],
[
"Ornella Z.",
4,
"Très bonne expérience jusqu'ici.",
"2026-10-14"
],
[
"Alassane D.",
4,
"L'investissement est expliqué avec les risques, c'est honnête.",
"2026-10-17"
],
[
"Uriel P.",
4,
"Retrait validé et envoyé, le statut s'est mis à jour tout seul.",
"2026-10-17"
],
[
"Lucien S.",
2,
"J'ai misé trop vite et perdu mon bonus, c'est ma faute.",
"2026-10-17"
],
[
"Ivan L.",
4,
"La roue du jour est sympa, j'y reviens chaque jour.",
"2026-10-18"
],
[
"Blandine S.",
5,
"Dépôt Orange Money validé, le solde est à jour.",
"2026-10-19"
],
[
"Sylvie C.",
4,
"J'ai fait un retrait de nuit, reçu le matin sur MTN.",
"2026-10-20"
],
[
"Thérèse T.",
1,
"J'ai perdu plusieurs parties d'affilée, c'est frustrant.",
"2026-10-21"
],
[
"Léon E.",
4,
"J'ai retiré hier, l'argent est bien arrivé sur Moov.",
"2026-10-21"
],
[
"Viviane H.",
5,
"Dépôt Moov validé, le solde est à jour.",
"2026-10-21"
],
[
"Habib R.",
3,
"Bien dans l'ensemble, j'aimerais plus de promotions.",
"2026-10-22"
],
[
"Kévin Z.",
5,
"Premier retrait sans problème, je suis rassuré.",
"2026-10-22"
],
[
"Stéphanie W.",
3,
"Correct, mais la vérification d'identité prend du temps.",
"2026-10-22"
],
[
"Fanta V.",
5,
"Retrait payé, la notification est bien arrivée.",
"2026-10-22"
],
[
"Joëlle E.",
4,
"Dépôt propre, crédité après validation.",
"2026-10-22"
],
[
"Régine J.",
3,
"Bien dans l'ensemble, j'aimerais plus de promotions.",
"2026-10-23"
],
[
"Isidore L.",
5,
"Mon dépôt est passé du premier coup avec la capture.",
"2026-10-23"
],
[
"Uriel C.",
3,
"Ça marche bien, j'attends de voir sur la durée.",
"2026-10-23"
],
[
"Karim F.",
3,
"Bien dans l'ensemble, j'aimerais plus de promotions.",
"2026-10-24"
],
[
"Parfait Y.",
4,
"Jeux fluides et animations soignées.",
"2026-10-24"
],
[
"Félix K.",
1,
"Dépôt refusé car ma capture était floue, j'ai dû refaire.",
"2026-10-24"
],
[
"Ursule Y.",
4,
"Premier retrait sans problème, je suis rassuré.",
"2026-10-24"
],
[
"Habib C.",
5,
"La roue du jour est sympa, j'y reviens chaque jour.",
"2026-10-25"
],
[
"Jacqueline R.",
3,
"Pas mal, il manque quelques matchs en direct.",
"2026-10-27"
],
[
"Valentin D.",
3,
"Les jeux sont bien, je joue peu pour l'instant.",
"2026-10-27"
],
[
"Hamed M.",
4,
"J'ai retiré hier, l'argent est bien arrivé sur Orange Money.",
"2026-10-27"
],
[
"Souleymane V.",
3,
"Bien dans l'ensemble, j'aimerais plus de promotions.",
"2026-10-27"
],
[
"Habib E.",
4,
"Recharge de la batterie rapide, les tours offerts sont bien arrivés.",
"2026-10-28"
],
[
"Léon D.",
1,
"J'ai perdu plusieurs parties d'affilée, c'est frustrant.",
"2026-10-29"
],
[
"Gaston C.",
4,
"Recharge de la batterie rapide, les tours offerts sont bien arrivés.",
"2026-10-29"
],
[
"Aminata D.",
5,
"Recharge de la batterie rapide, les tours offerts sont bien arrivés.",
"2026-10-29"
],
[
"Jonas D.",
4,
"La roue du jour est sympa, j'y reviens chaque jour.",
"2026-10-30"
],
[
"Pascaline J.",
4,
"Dépôt confirmé, les frais étaient bien affichés avant.",
"2026-10-31"
],
[
"Raïssa Z.",
5,
"Recharge de la batterie rapide, les tours offerts sont bien arrivés.",
"2026-10-31"
],
[
"Francis L.",
5,
"Le jeu est propre, les résultats me semblent corrects.",
"2026-10-31"
],
[
"Olivia M.",
3,
"Bonne application, les frais auraient pu être plus bas.",
"2026-11-02"
],
[
"Nicole S.",
1,
"Trois pertes de suite, je fais une pause.",
"2026-11-02"
],
[
"Yvette T.",
5,
"Mon dépôt est passé du premier coup avec la capture.",
"2026-11-03"
],
[
"Kader D.",
5,
"J'ai fait un retrait de nuit, reçu le matin sur Orange Money.",
"2026-11-04"
],
[
"Yves H.",
5,
"Dépôt propre, crédité après validation.",
"2026-11-04"
],
[
"Olivia R.",
2,
"J'ai perdu plusieurs parties d'affilée, c'est frustrant.",
"2026-11-04"
],
[
"Eric G.",
3,
"Correct, mais la vérification d'identité prend du temps.",
"2026-11-04"
],
[
"Grâce M.",
4,
"Les règles et les chances sont affichées, ça rassure.",
"2026-11-04"
],
[
"Yasmine Z.",
5,
"La roue du jour est sympa, j'y reviens chaque jour.",
"2026-11-05"
],
[
"Mariame G.",
3,
"Pas mal, il manque quelques matchs en direct.",
"2026-11-06"
],
[
"Parfait W.",
2,
"Dépôt refusé car ma capture était floue, j'ai dû refaire.",
"2026-11-06"
],
[
"Wassa N.",
3,
"Pas mal, il manque quelques matchs en direct.",
"2026-11-07"
],
[
"Thierry P.",
5,
"L'investissement est expliqué avec les risques, c'est honnête.",
"2026-11-07"
],
[
"Victorine P.",
5,
"J'aime Mines et Plinko, le jeu est clair.",
"2026-11-08"
],
[
"Mireille N.",
5,
"Retrait reçu sur Moov, c'est arrivé rapidement.",
"2026-11-08"
],
[
"Flora H.",
2,
"Trois pertes de suite, je fais une pause.",
"2026-11-08"
],
[
"Yvette S.",
3,
"Ça marche bien, j'attends de voir sur la durée.",
"2026-11-09"
],
[
"Pierre Z.",
2,
"Les frais m'ont surpris au début, à lire avant de payer.",
"2026-11-09"
],
[
"Léon T.",
4,
"J'aime Mines et Plinko, le jeu est clair.",
"2026-11-10"
],
[
"Joëlle Y.",
4,
"Dépôt MTN validé, le solde est à jour.",
"2026-11-11"
],
[
"Zakaria A.",
1,
"Trois pertes de suite, je fais une pause.",
"2026-11-11"
],
[
"Edwige K.",
4,
"Dépôt Orange Money validé, le solde est à jour.",
"2026-11-11"
],
[
"Thierry M.",
4,
"Dépôt propre, crédité après validation.",
"2026-11-11"
],
[
"Yvette V.",
4,
"Dépôt confirmé, les frais étaient bien affichés avant.",
"2026-11-12"
],
[
"Ornella D.",
4,
"Retrait payé, la notification est bien arrivée.",
"2026-11-12"
],
[
"Konan A.",
5,
"Application rapide, même avec peu de réseau.",
"2026-11-13"
],
[
"Narcisse D.",
3,
"Retrait reçu mais un peu plus long que prévu.",
"2026-11-13"
],
[
"Valentin E.",
4,
"J'ai gagné sur Penalty, content du jeu.",
"2026-11-14"
],
[
"Victorine W.",
4,
"La roue du jour est sympa, j'y reviens chaque jour.",
"2026-11-15"
],
[
"Edwige L.",
2,
"Les frais m'ont surpris au début, à lire avant de payer.",
"2026-11-15"
],
[
"Mariame P.",
5,
"Le dépôt est propre, aucun souci.",
"2026-11-15"
],
[
"Lydie P.",
2,
"J'ai perdu plusieurs parties d'affilée, c'est frustrant.",
"2026-11-16"
],
[
"Tania A.",
4,
"Le dépôt est propre, aucun souci.",
"2026-11-16"
],
[
"Ornella N.",
5,
"Retrait payé, la notification est bien arrivée.",
"2026-11-16"
],
[
"Valentin Y.",
3,
"Pas mal, il manque quelques matchs en direct.",
"2026-11-16"
],
[
"Zoumana G.",
5,
"Retrait reçu sur MTN, c'est arrivé rapidement.",
"2026-11-17"
],
[
"Hortense G.",
4,
"Support réactif, on m'a bien guidé pour déposer.",
"2026-11-17"
],
[
"Gnagna E.",
5,
"Jeux fluides et animations soignées.",
"2026-11-17"
],
[
"Placide T.",
5,
"Le dépôt est propre, aucun souci.",
"2026-11-17"
],
[
"Konan R.",
5,
"Le dépôt est propre, aucun souci.",
"2026-11-18"
],
[
"Cédric R.",
4,
"L'investissement est expliqué avec les risques, c'est honnête.",
"2026-11-18"
],
[
"Pierre G.",
5,
"Mon dépôt est passé du premier coup avec la capture.",
"2026-11-18"
],
[
"Eliane E.",
5,
"Application rapide, même avec peu de réseau.",
"2026-11-19"
],
[
"Pierre J.",
4,
"Bonne ambiance, les jeux tournent bien sur mon téléphone.",
"2026-11-19"
],
[
"Oumar Y.",
5,
"J'ai retiré hier, l'argent est bien arrivé sur Wave.",
"2026-11-19"
],
[
"Eric A.",
5,
"La roue du jour est sympa, j'y reviens chaque jour.",
"2026-11-19"
],
[
"Dieudonné P.",
2,
"Dépôt refusé car ma capture était floue, j'ai dû refaire.",
"2026-11-20"
],
[
"Hamed T.",
5,
"Dépôt propre, crédité après validation.",
"2026-11-20"
],
[
"Emmanuel S.",
3,
"Ça marche bien, j'attends de voir sur la durée.",
"2026-11-20"
],
[
"Quentin G.",
1,
"J'ai misé trop vite et perdu mon bonus, c'est ma faute.",
"2026-11-20"
],
[
"Victorine F.",
5,
"Les règles et les chances sont affichées, ça rassure.",
"2026-11-20"
],
[
"Yacouba C.",
2,
"Attente un peu longue pour la validation de ma capture.",
"2026-11-21"
],
[
"Irène E.",
3,
"Les jeux sont bien, je joue peu pour l'instant.",
"2026-11-22"
],
[
"Xavier Z.",
5,
"Très bonne expérience jusqu'ici.",
"2026-11-23"
],
[
"Fabrice D.",
5,
"Dépôt MTN validé, le solde est à jour.",
"2026-11-23"
],
[
"Lucien J.",
2,
"Attente un peu longue pour la validation de ma capture.",
"2026-11-24"
],
[
"Kévin P.",
2,
"J'ai perdu plusieurs parties d'affilée, c'est frustrant.",
"2026-11-24"
],
[
"Samuel B.",
1,
"Trois pertes de suite, je fais une pause.",
"2026-11-24"
],
[
"Ibrahim F.",
5,
"Retrait reçu sur Wave, c'est arrivé rapidement.",
"2026-11-24"
],
[
"Ibrahim P.",
4,
"La roue du jour est sympa, j'y reviens chaque jour.",
"2026-11-24"
],
[
"Raïssa Y.",
5,
"Retrait payé, la notification est bien arrivée.",
"2026-11-25"
],
[
"Pascaline T.",
4,
"L'investissement est expliqué avec les risques, c'est honnête.",
"2026-11-25"
],
[
"Yvette M.",
3,
"Ça marche bien, j'attends de voir sur la durée.",
"2026-11-25"
],
[
"Urbain C.",
5,
"Retrait reçu sur Wave, c'est arrivé rapidement.",
"2026-11-25"
],
[
"Lucien A.",
5,
"Le dépôt est propre, aucun souci.",
"2026-11-26"
],
[
"Nestor Z.",
5,
"Dépôt propre, crédité après validation.",
"2026-11-27"
],
[
"Nicole D.",
4,
"Recharge de la batterie rapide, les tours offerts sont bien arrivés.",
"2026-11-28"
],
[
"Emmanuel H.",
3,
"Bien dans l'ensemble, j'aimerais plus de promotions.",
"2026-11-28"
],
[
"Tidiane Y.",
3,
"Retrait reçu mais un peu plus long que prévu.",
"2026-11-28"
],
[
"Ibrahim J.",
1,
"J'ai perdu plusieurs parties d'affilée, c'est frustrant.",
"2026-11-29"
],
[
"Mireille W.",
3,
"Bien dans l'ensemble, j'aimerais plus de promotions.",
"2026-11-29"
],
[
"Dieudonné C.",
2,
"J'ai misé trop vite et perdu mon bonus, c'est ma faute.",
"2026-11-29"
]
];
export const DEMO_REVIEWS_MORE: DemoReview[] = RAW.map(([author, rating, body, created_at], i) => ({ id: `demo-b${i + 1}`, author, rating, body, created_at, is_demo: true as const }));
