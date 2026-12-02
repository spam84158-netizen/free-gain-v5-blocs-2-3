// Offline fallback so the assistant works without any server.
const KB: [RegExp, string][] = [
  [/d[ée]p[oô]t|recharg|deposit/i, "Dépôt : Portefeuille → Déposer. Orange Money, MTN, Moov ou Wave. Minimum 1 000 F."],
  [/retrait|withdraw|retirer/i, "Retrait : minimum 1 000 F. Après une tentative de plus de 3 000 F, votre identité doit être validée avant tout autre retrait, même de 1 000 ou 2 000 F."],
  [/score exact/i, "Score exact : vous pariez sur le score final précis (ex. 2-1). Cotes élevées, probabilité faible."],
  [/combin|accumul/i, "Combiné : plusieurs sélections sur un ticket, les cotes se multiplient. Toutes doivent gagner."],
  [/cash.?out/i, "Cash-out : récupérez une partie du gain avant la fin du match, depuis Mes paris."],
  [/crash|avion|plane|rocket|fus[ée]e/i, "Crash : le multiplicateur monte depuis x1.00, encaissez avant le crash. L'assurance rembourse 50 % si le crash arrive sous votre seuil."],
  [/parrain|referral|code/i, "Parrainage : partagez votre lien, gagnez 1 000 F par filleul vérifié ayant déposé."],
  [/limite|addict|perdu|aide/i, "Vous pouvez fixer des limites de dépôt, de perte et de session, ou faire une pause dans Profil → Jeu responsable."],
];
export function localAnswer(q: string) {
  for (const [re, a] of KB) if (re.test(q)) return a;
  return "Je peux vous aider sur les dépôts, retraits, types de paris (1X2, score exact, handicap, combiné), jeux du casino et parrainage. Que souhaitez-vous savoir ?";
}
