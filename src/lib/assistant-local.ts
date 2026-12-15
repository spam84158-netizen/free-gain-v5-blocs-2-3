// Assistant hors-ligne : réponses locales variées, sans serveur d'IA.
const KB: [RegExp, string][] = [
  [/^(salut|bonjour|bonsoir|coucou|hello|hey|yo)\b/i, "Bonjour ! Je suis Foxy. Posez-moi une question sur un dépôt, un retrait, la batterie, un jeu ou votre compte."],
  [/merci|thanks/i, "Avec plaisir ! N'hésitez pas si vous avez une autre question."],
  [/mot de passe|password|oubli/i, "Mot de passe oublié : sur la page de connexion, touchez « Mot de passe oublié ? », entrez votre e-mail, puis ouvrez le lien reçu (regardez aussi les spams) pour choisir un nouveau mot de passe. Avec Google ou GitHub, il n'y a pas de mot de passe : reconnectez-vous avec le même bouton."],
  [/google|github|connexion|connecter|inscri|compte/i, "Connexion : e-mail + mot de passe, Google ou GitHub. Un numéro de téléphone ne peut servir qu'à un seul compte, et un compte garde le même numéro. Si l'inscription échoue, vérifiez l'e-mail et réessayez dans un instant."],
  [/num[ée]ro.*(d[ée]j[àa]|utilis|pris)|d[ée]j[àa].*num[ée]ro/i, "Un numéro de téléphone ne peut être lié qu'à un seul compte. Si le vôtre est refusé, connectez-vous avec le compte créé à l'origine avec ce numéro."],
  [/capture|screenshot|preuve|importer|image/i, "Capture : après avoir payé depuis votre application mobile, revenez sur le site et importez la capture d'écran de la transaction (image, 10 Mo maximum), puis envoyez la demande. Elle reste en attente jusqu'à la vérification d'un administrateur."],
  [/frais|commission|pourcent|%/i, "Frais : le montant envoyé, les frais et le montant net que vous recevrez s'affichent avant de valider un dépôt ou un retrait. Les frais peuvent être en pourcentage ou en montant fixe selon la configuration du site."],
  [/d[ée]p[oô]t|recharg|deposit|d[ée]poser/i, "Dépôt : Portefeuille → Déposer. Choisissez Wave ou MTN, copiez le numéro affiché, envoyez le montant depuis votre application mobile, puis importez la capture. Le dépôt est crédité (montant net après frais) quand un administrateur le valide, jamais automatiquement."],
  [/retrait|withdraw|retirer/i, "Retrait : minimum 2 000 F ; pièce d'identité seulement à partir de 10 000 F. Portefeuille → Retirer, choisissez le réseau, le montant, le nom du bénéficiaire et le numéro. Le montant est réservé pendant le traitement ; l'administrateur envoie l'argent à la main puis confirme. S'il refuse, le montant vous est rendu."],
  [/statut|attente|valid|refus|pay[ée]/i, "Statuts : « en attente » = pas encore examiné, « approuvé » = accepté, « payé » = argent envoyé, « refusé » = demande rejetée (le montant d'un retrait est alors restitué)."],
  [/quiz/i, "Quiz foot : il est payant, mise de 300 F minimum. 5 questions de 10 secondes ; chaque bonne réponse multiplie votre gain par la côte de la question, et vous pouvez encaisser après une bonne réponse. Une erreur ou un temps écoulé fait perdre la mise. Page « Gains du jour »."],
  [/batterie|battery|charge|chance|tour offert|bonus round/i, "Batterie : elle ne contient pas d'argent. Elle perd 3 % à chaque partie ou pari. Un dépôt dès 500 F la remet à 100 % et offre des chances : 1 tour casino offert et 1 tour de roue dès 500 F, 3 tours offerts dès 2 000 F, 5 tours offerts et 2 tours de roue dès 5 000 F. Batterie vide, les chances sont en pause."],
  [/bonus|cashback|rembours|promo/i, "Bonus : le bonus du 1er dépôt est de 15 % du montant (dès 5 000 F, compte vérifié) ; le bonus quotidien de 500 F se récupère une fois tous les 3 jours. Le solde bonus ne se retire pas. Détails dans la page Promos."],
  [/invest/i, "Investissement : le rendement est indicatif et non garanti. Retirez uniquement ce que vous pouvez vous permettre de perdre. Le détail est dans la page Investissement."],
  [/score exact/i, "Score exact : vous pariez sur le score final précis (ex. 2-1). Les cotes sont élevées car la probabilité est faible."],
  [/combin|accumul/i, "Combiné : plusieurs sélections sur un même ticket, les cotes se multiplient. Toutes doivent gagner."],
  [/cash.?out/i, "Cash-out : récupérez une partie du gain avant la fin du match, depuis Mes paris."],
  [/crash|avion|plane|rocket|fus[ée]e/i, "Crash : le multiplicateur monte depuis x1.00, encaissez avant le crash. Si vous attendez trop, la mise est perdue."],
  [/parrain|referral|filleul/i, "Parrainage : 1 000 F par ami parrainé et vérifié. Copiez votre lien depuis la page Parrainage."],
  [/limite|addict|perdu|aide|pause/i, "Vous pouvez fixer des limites de dépôt, de perte et de session, ou faire une pause, dans Profil → Jeu responsable. Ne jouez jamais pour vous refaire."],
  [/blanchi|blanchiment|argent sale/i, "Ce site n'est pas fait pour blanchir de l'argent : toute opération suspecte est refusée et peut être signalée aux autorités."],
  [/support|assistance|contact|humain|whatsapp/i, "Pour un problème de paiement précis, contactez l'assistance depuis le bouton de discussion et gardez votre capture de transaction sous la main."],
];
const FALLBACKS = [
  "Je n'ai pas bien compris. Pouvez-vous reformuler ? Je réponds sur : dépôt, retrait, frais, capture, batterie, bonus, connexion et jeux.",
  "Essayez avec un mot-clé, par exemple « dépôt », « retrait », « batterie » ou « mot de passe », et je vous explique.",
  "Cette question dépasse ce que je sais ici. Pour un cas précis (paiement, compte), utilisez l'assistance ; sinon, dites-moi de quel sujet il s'agit.",
];
let n = 0;
/** `previous` = dernière réponse affichée : on ne la répète jamais mot pour mot. */
export function localAnswer(q: string, previous?: string) {
  const hit = KB.find(([re]) => re.test(q));
  if (hit && hit[1] !== previous) return hit[1];
  if (hit) return "Je vous l'ai déjà expliqué juste avant. Que voulez-vous savoir exactement : une étape, un montant, un statut ?";
  const out = FALLBACKS[n++ % FALLBACKS.length]!;
  return out === previous ? FALLBACKS[n++ % FALLBACKS.length]! : out;
}
