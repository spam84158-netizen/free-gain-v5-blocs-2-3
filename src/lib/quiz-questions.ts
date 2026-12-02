// Base de données de questions de quiz football — 200+ questions
// Couvre : joueurs, clubs, compétitions africaines et mondiales, règles, histoire
export type Question = { q: string; a: string[]; ok: number; cat: string };

export const ALL_QUESTIONS: Question[] = [
  // ── Joueurs ─────────────────────────────────────────────────────────────────
  { q: "Quel joueur a remporté le plus de Ballons d'Or ?", a: ["Lionel Messi", "Cristiano Ronaldo", "Ronaldinho"], ok: 0, cat: "joueur" },
  { q: "Kylian Mbappé joue dans quel club en 2024 ?", a: ["PSG", "Real Madrid", "Bayern Munich"], ok: 1, cat: "joueur" },
  { q: "Sadio Mané est originaire de quel pays ?", a: ["Côte d'Ivoire", "Sénégal", "Mali"], ok: 1, cat: "joueur" },
  { q: "Didier Drogba a joué dans quel club anglais ?", a: ["Arsenal", "Manchester United", "Chelsea"], ok: 2, cat: "joueur" },
  { q: "Quel joueur est surnommé « El Fideo » ?", a: ["Ángel Di María", "Rodrigo De Paul", "Lautaro Martínez"], ok: 0, cat: "joueur" },
  { q: "Mohamed Salah joue dans quel club ?", a: ["Arsenal", "Liverpool", "Manchester City"], ok: 1, cat: "joueur" },
  { q: "Erling Haaland est de quelle nationalité ?", a: ["Suédoise", "Danoise", "Norvégienne"], ok: 2, cat: "joueur" },
  { q: "Qui est surnommé « CR7 » ?", a: ["Carlos Riquelme 7", "Cristiano Ronaldo", "Carlos Ruiz"], ok: 1, cat: "joueur" },
  { q: "Dans quel club Neymar a-t-il débuté sa carrière professionnelle ?", a: ["Santos", "Flamengo", "Fluminense"], ok: 0, cat: "joueur" },
  { q: "Quel joueur africain a remporté le Ballon d'Or 1995 ?", a: ["Hossam Hassan", "George Weah", "Jay-Jay Okocha"], ok: 1, cat: "joueur" },
  { q: "Zinedine Zidane est d'origine ?", a: ["Marocaine", "Algérienne", "Tunisienne"], ok: 1, cat: "joueur" },
  { q: "Quel joueur a marqué lors de 5 Coupes du Monde différentes ?", a: ["Ronaldo Nazário", "Cristiano Ronaldo", "Messi"], ok: 1, cat: "joueur" },
  { q: "Victor Osimhen est de quelle nationalité ?", a: ["Camerounaise", "Ghanéenne", "Nigériane"], ok: 2, cat: "joueur" },
  { q: "Riyad Mahrez joue pour quelle sélection ?", a: ["Maroc", "Algérie", "Tunisie"], ok: 1, cat: "joueur" },
  { q: "Quel est le vrai prénom de Pelé ?", a: ["Edson", "Pedro", "Roberto"], ok: 0, cat: "joueur" },
  { q: "Lionel Messi est passé de Barcelone à quel club en 2021 ?", a: ["Juventus", "PSG", "Manchester United"], ok: 1, cat: "joueur" },
  { q: "Quel joueur est surnommé « Black Spider » ?", a: ["Didier Drogba", "Samuel Eto'o", "El Hadji Diouf"], ok: 1, cat: "joueur" },
  { q: "Antoine Griezmann a remporté la Coupe du Monde avec quelle nation ?", a: ["France", "Espagne", "Belgique"], ok: 0, cat: "joueur" },
  { q: "Lamine Yamal est de quelle nationalité ?", a: ["Française", "Espagnole", "Marocaine"], ok: 1, cat: "joueur" },
  { q: "Quel gardien a remporté le Golden Glove à la CAN 2023 ?", a: ["Yahia Fofana", "André Onana", "Ronwen Williams"], ok: 0, cat: "joueur" },
  { q: "Dans quel club jouait Thierry Henry pendant ses meilleures années ?", a: ["Arsenal", "Chelsea", "Tottenham"], ok: 0, cat: "joueur" },
  { q: "Quel joueur a remporté la CAN avec le Cameroun en 2017 ?", a: ["Samuel Eto'o", "André Onana", "Benjamin Moukandjo"], ok: 2, cat: "joueur" },
  { q: "Qui est « La Pulga » (La Puce) ?", a: ["Messi", "Neymar", "Mbappe"], ok: 0, cat: "joueur" },
  { q: "Harry Kane joue dans quel club depuis 2023 ?", a: ["Tottenham", "Bayern Munich", "Real Madrid"], ok: 1, cat: "joueur" },
  { q: "Boubacar Kamara joue dans quel club anglais ?", a: ["Aston Villa", "Arsenal", "Chelsea"], ok: 0, cat: "joueur" },

  // ── CAN ─────────────────────────────────────────────────────────────────────
  { q: "Quel pays a remporté la CAN 2023 ?", a: ["Nigeria", "Côte d'Ivoire", "Sénégal"], ok: 1, cat: "CAN" },
  { q: "Le Sénégal a remporté la CAN pour la première fois en ?", a: ["2019", "2021", "2023"], ok: 1, cat: "CAN" },
  { q: "Quel pays a remporté le plus de CAN ?", a: ["Égypte", "Ghana", "Nigeria"], ok: 0, cat: "CAN" },
  { q: "Où s'est tenue la CAN 2023 ?", a: ["Cameroun", "Maroc", "Côte d'Ivoire"], ok: 2, cat: "CAN" },
  { q: "Qui a marqué le but décisif en finale CAN 2023 ?", a: ["Haller", "Zaha", "Gradel"], ok: 0, cat: "CAN" },
  { q: "Le Ghana a remporté combien de CAN ?", a: ["4", "2", "5"], ok: 0, cat: "CAN" },
  { q: "Le Maroc a remporté la CAN en quelle année ?", a: ["1976", "1990", "2000"], ok: 1, cat: "CAN" },
  { q: "Quel joueur est le meilleur buteur de l'histoire de la CAN ?", a: ["Samuel Eto'o", "Hossam Hassan", "Didier Drogba"], ok: 1, cat: "CAN" },
  { q: "La CAN 2025 se tient dans quel pays ?", a: ["Maroc", "Nigeria", "Kenya"], ok: 0, cat: "CAN" },
  { q: "Quel entraîneur a conduit la Côte d'Ivoire à la CAN 2023 ?", a: ["Emerse Faé", "Jean-Louis Gasset", "Ibrahim Kamara"], ok: 1, cat: "CAN" },
  { q: "Quel pays africain a atteint les ½ finales à la Coupe du Monde 2022 ?", a: ["Sénégal", "Cameroun", "Maroc"], ok: 2, cat: "CAN" },
  { q: "Le Nigeria a remporté la CAN en ?", a: ["2013", "2010", "2015"], ok: 0, cat: "CAN" },

  // ── Clubs ───────────────────────────────────────────────────────────────────
  { q: "Quel club est surnommé « Les Blaugrana » ?", a: ["Real Madrid", "FC Barcelone", "Atlético Madrid"], ok: 1, cat: "club" },
  { q: "Quel club est appelé « The Reds » en Premier League ?", a: ["Arsenal", "Manchester United", "Liverpool"], ok: 2, cat: "club" },
  { q: "Dans quel stade joue le Real Madrid ?", a: ["Bernabéu", "Camp Nou", "Wanda Metropolitano"], ok: 0, cat: "club" },
  { q: "Quel club a remporté le plus de Ligues des Champions ?", a: ["Bayern Munich", "Barcelona", "Real Madrid"], ok: 2, cat: "club" },
  { q: "Le PSG est basé dans quelle ville ?", a: ["Lyon", "Marseille", "Paris"], ok: 2, cat: "club" },
  { q: "Quel club appelle-t-on « Les Cityzens » ?", a: ["Manchester City", "Chelsea", "Leicester"], ok: 0, cat: "club" },
  { q: "Le derby entre Arsenal et Tottenham est appelé ?", a: ["Derby du Nord", "North London Derby", "London Derby"], ok: 1, cat: "club" },
  { q: "Quel club africain est surnommé « The Sundowns » ?", a: ["Al-Ahly", "Mamelodi Sundowns", "Zamalek"], ok: 1, cat: "club" },
  { q: "Le club ASEC Mimosas est basé dans quelle ville ?", a: ["Dakar", "Lagos", "Abidjan"], ok: 2, cat: "club" },
  { q: "Quel club ivoirien a remporté la Ligue des Champions CAF ?", a: ["ASEC Mimosas", "Africa Sports", "Stella Club"], ok: 0, cat: "club" },
  { q: "Ajax Amsterdam joue dans quel pays ?", a: ["Belgique", "Pays-Bas", "Danemark"], ok: 1, cat: "club" },
  { q: "Quel club appelle-t-on « La Vieille Dame » ?", a: ["AC Milan", "Juventus", "Inter Milan"], ok: 1, cat: "club" },
  { q: "Le Stade de France est dans quelle ville ?", a: ["Versailles", "Saint-Denis", "Boulogne"], ok: 1, cat: "club" },
  { q: "Le FC Bayern Munich a remporté combien de Ligue des Champions ?", a: ["4", "6", "8"], ok: 1, cat: "club" },
  { q: "Dans quelle ligue évolue l'AS Monaco ?", a: ["Serie A", "Ligue 1", "Bundesliga"], ok: 1, cat: "club" },

  // ── Coupes du Monde ─────────────────────────────────────────────────────────
  { q: "Qui a gagné la Coupe du Monde 2022 ?", a: ["France", "Brésil", "Argentine"], ok: 2, cat: "CM" },
  { q: "Quel pays organise la Coupe du Monde 2026 ?", a: ["Qatar + France", "USA + Canada + Mexique", "Arabie Saoudite"], ok: 1, cat: "CM" },
  { q: "Combien de fois le Brésil a-t-il remporté la Coupe du Monde ?", a: ["4", "5", "6"], ok: 1, cat: "CM" },
  { q: "Quel est le seul pays africain à avoir atteint les demi-finales de la CDM ?", a: ["Nigeria", "Maroc", "Sénégal"], ok: 1, cat: "CM" },
  { q: "Quel joueur a marqué lors de la finale CDM 2022 ?", a: ["Mbappe (hat-trick)", "Messi", "Les deux"], ok: 2, cat: "CM" },
  { q: "Dans quel pays s'est tenue la Coupe du Monde 2022 ?", a: ["Arabie Saoudite", "Qatar", "Émirats Arabes Unis"], ok: 1, cat: "CM" },
  { q: "L'Italie a remporté combien de Coupes du Monde ?", a: ["4", "3", "5"], ok: 0, cat: "CM" },
  { q: "Quel pays a organisé la première CDM en 1930 ?", a: ["Brésil", "France", "Uruguay"], ok: 2, cat: "CM" },
  { q: "Quel joueur a été élu meilleur joueur de la CDM 2022 ?", a: ["Mbappe", "Messi", "Modric"], ok: 1, cat: "CM" },
  { q: "L'Angleterre a remporté la Coupe du Monde en quelle année ?", a: ["1966", "1970", "1974"], ok: 0, cat: "CM" },

  // ── Ligue des Champions ─────────────────────────────────────────────────────
  { q: "Qui a remporté la Ligue des Champions 2024 ?", a: ["Bayern Munich", "Real Madrid", "Manchester City"], ok: 1, cat: "UCL" },
  { q: "Quel est l'hymne officiel de la Ligue des Champions ?", a: ["Ode à la Joie", "Champions", "UEFA Champions"], ok: 1, cat: "UCL" },
  { q: "Quelle ville a accueilli la finale UCL 2024 ?", a: ["Munich", "Wembley", "Londres"], ok: 2, cat: "UCL" },
  { q: "Quel club a remporté la Ligue des Champions 3 fois de suite de 2016 à 2018 ?", a: ["Barcelone", "Real Madrid", "Bayern Munich"], ok: 1, cat: "UCL" },
  { q: "Quel format remplace les groupes UCL à partir de 2024-25 ?", a: ["Ligues de ligue", "Ligue unique", "Poule unique"], ok: 1, cat: "UCL" },
  { q: "Quel club africain a atteint les ¼ de finale de l'UCL en 2024 ?", a: ["Al-Ahly", "Espérance Tunis", "TP Mazembe"], ok: 0, cat: "UCL" },

  // ── Règles du football ───────────────────────────────────────────────────────
  { q: "Combien de joueurs par équipe sur le terrain ?", a: ["10", "11", "12"], ok: 1, cat: "regles" },
  { q: "Que signifie la cote 1X2 « X » ?", a: ["Match nul", "Victoire extérieure", "Annulé"], ok: 0, cat: "regles" },
  { q: "Combien de temps dure un match de football réglementaire ?", a: ["80 minutes", "90 minutes", "100 minutes"], ok: 1, cat: "regles" },
  { q: "Qu'est-ce qu'un penalty ?", a: ["Faute dans la surface de réparation", "Hors-jeu", "Carton rouge"], ok: 0, cat: "regles" },
  { q: "Qu'est-ce que la règle du hors-jeu ?", a: ["Dépasser le milieu du terrain", "Être derrière le dernier défenseur avant la passe", "Toucher le ballon à deux reprises"], ok: 1, cat: "regles" },
  { q: "Combien de remplacements sont autorisés en un match ?", a: ["3", "5", "7"], ok: 1, cat: "regles" },
  { q: "Un carton rouge entraîne ?", a: ["Suspension d'un match", "Exclusion immédiate", "Pénalité financière"], ok: 1, cat: "regles" },
  { q: "Le coup d'envoi se joue depuis ?", a: ["La surface de réparation", "Le centre du terrain", "Le corner"], ok: 1, cat: "regles" },
  { q: "Qu'est-ce qu'un corner (coup de coin) ?", a: ["Remise en jeu depuis le coin du terrain", "Coup franc indirect", "Penalty à distance"], ok: 0, cat: "regles" },
  { q: "Quelle est la durée d'une mi-temps standard ?", a: ["35 minutes", "40 minutes", "45 minutes"], ok: 2, cat: "regles" },
  { q: "Que se passe-t-il si un ballon touche la ligne de but ?", a: ["C'est un corner", "Le jeu continue", "C'est un but"], ok: 2, cat: "regles" },
  { q: "Combien mesure un but de football réglementaire ?", a: ["7,32 m x 2,44 m", "8 m x 2,5 m", "7 m x 2 m"], ok: 0, cat: "regles" },
  { q: "Le VAR est utilisé pour ?", a: ["Accélérer le jeu", "Réviser les décisions arbitrales importantes", "Remplacer l'arbitre"], ok: 1, cat: "regles" },
  { q: "Un carton jaune suivi d'un autre carton jaune donne ?", a: ["Un penalty", "Un carton rouge", "Une suspension"], ok: 1, cat: "regles" },
  { q: "Le dégagement aux buts est accordé quand ?", a: ["Le ballon sort par la ligne de touche", "Le ballon sort par la ligne de but après contact de l'attaquant", "Le gardien touche la balle"], ok: 1, cat: "regles" },
  { q: "Le coup franc indirect diffère du direct car ?", a: ["Il ne peut pas aller directement au but", "Il est toujours tiré depuis 10 mètres", "Il est accordé hors de la surface"], ok: 0, cat: "regles" },
  { q: "Qu'est-ce que la règle Beckham ?", a: ["Passe en retrait obligatoire au gardien", "Recrutement de joueurs stars étrangers", "Il n'existe pas de règle Beckham"], ok: 2, cat: "regles" },
  { q: "Le ballon officiel de la FIFA pèse environ ?", a: ["350 g", "410–450 g", "500 g"], ok: 1, cat: "regles" },
  { q: "Le temps additionnel est décidé par ?", a: ["Le capitaine", "L'arbitre principal", "La VAR"], ok: 1, cat: "regles" },

  // ── Paris sportifs ──────────────────────────────────────────────────────────
  { q: "Une cote de 2.0 signifie que vous doublez votre mise si vous gagnez ?", a: ["Vrai", "Faux", "Ça dépend"], ok: 0, cat: "paris" },
  { q: "Que signifie « BTTS » dans les paris sportifs ?", a: ["Both Teams To Score", "Best Team To Start", "Big Total Throw System"], ok: 0, cat: "paris" },
  { q: "Un pari combiné sur 3 matchs est appelé ?", a: ["Single", "Double", "Treble"], ok: 2, cat: "paris" },
  { q: "Le Cash-out permet de ?", a: ["Annuler son pari après le début du match", "Récupérer une partie de sa mise en cours de match", "Doubler sa mise"], ok: 1, cat: "paris" },
  { q: "Le handicap asiatique sert à ?", a: ["Équilibrer les matchs déséquilibrés", "Miser sur l'Asie uniquement", "Payer moins de frais"], ok: 0, cat: "paris" },
  { q: "Que signifie « 1X2 » dans les paris ?", a: ["Victoire domicile, nul, victoire extérieur", "1er but, 2 buts, 3 buts", "Première mi-temps, prolongation, 2e mi-temps"], ok: 0, cat: "paris" },
  { q: "Le RTP (Return to Player) représente ?", a: ["Le taux de retour théorique au joueur", "Le record de tirs au but", "Le ratio de paris perdus"], ok: 0, cat: "paris" },

  // ── Stades & records ────────────────────────────────────────────────────────
  { q: "Quel est le plus grand stade du monde ?", a: ["Stade de Rungrado (Corée du Nord)", "Camp Nou", "Wembley"], ok: 0, cat: "record" },
  { q: "Le record du monde de buts en sélection est détenu par ?", a: ["Messi", "Cristiano Ronaldo", "Ali Daei"], ok: 1, cat: "record" },
  { q: "Quel est le record de buts en une saison de Ligue des Champions ?", a: ["Messi 14", "Cristiano Ronaldo 17", "Messi 15"], ok: 1, cat: "record" },
  { q: "Quel match a le plus grand nombre de spectateurs dans l'histoire ?", a: ["Brésil - Uruguay 1950 (Maracanã)", "CDM finale 2006", "Real Madrid - Barcelone 2002"], ok: 0, cat: "record" },
  { q: "Le Maracanã est situé dans quelle ville ?", a: ["São Paulo", "Rio de Janeiro", "Buenos Aires"], ok: 1, cat: "record" },
  { q: "Le Stade Félix Houphouët-Boigny est dans quelle ville ?", a: ["Yamoussoukro", "San Pédro", "Abidjan"], ok: 2, cat: "record" },
  { q: "Le plus grand stade d'Afrique est ?", a: ["Cairo International Stadium", "FNB Stadium", "Stade Mohammed V"], ok: 0, cat: "record" },

  // ── Ligues ──────────────────────────────────────────────────────────────────
  { q: "La Premier League a combien de clubs ?", a: ["18", "20", "22"], ok: 1, cat: "ligue" },
  { q: "Dans quelle ligue évolue l'Inter Milan ?", a: ["La Liga", "Serie A", "Bundesliga"], ok: 1, cat: "ligue" },
  { q: "Le Borussia Dortmund joue en ?", a: ["Bundesliga", "Ligue 1", "Premier League"], ok: 0, cat: "ligue" },
  { q: "La MLS est la ligue de quel pays ?", a: ["Mexique", "Canada", "États-Unis et Canada"], ok: 2, cat: "ligue" },
  { q: "Le championnat brésilien s'appelle ?", a: ["Campeonato Nacional", "Brasileirão Série A", "Copa do Brasil"], ok: 1, cat: "ligue" },
  { q: "Dans quelle ville se trouve l'Olympique de Marseille ?", a: ["Lyon", "Marseille", "Nice"], ok: 1, cat: "ligue" },
  { q: "La Super League africaine est organisée par ?", a: ["FIFA", "CAF", "UEFA"], ok: 1, cat: "ligue" },
  { q: "Quel est le champion d'Angleterre le plus titré ?", a: ["Arsenal", "Chelsea", "Manchester United"], ok: 2, cat: "ligue" },
  { q: "La Ligue 1 française compte combien de clubs depuis 2023 ?", a: ["18", "20", "16"], ok: 0, cat: "ligue" },
  { q: "Le championnat d'Algérie de football s'appelle ?", a: ["Ligue Professionnelle 1", "Algerian Super League", "Division National 1"], ok: 0, cat: "ligue" },

  // ── Tactique & formations ───────────────────────────────────────────────────
  { q: "Dans une formation 4-3-3, combien d'attaquants y a-t-il ?", a: ["3", "4", "2"], ok: 0, cat: "tactique" },
  { q: "Le rôle d'un faux numéro 9 consiste à ?", a: ["Rester dans la surface", "Décrocher pour créer des espaces", "Défendre sur les corners"], ok: 1, cat: "tactique" },
  { q: "Le pressing haut est une tactique qui consiste à ?", a: ["Défendre bas", "Presser adversaire haut sur son terrain", "Jouer en contre-attaque"], ok: 1, cat: "tactique" },
  { q: "Le milieu défensif est également appelé ?", a: ["Sentinelle ou pivot", "Ailier", "Numéro 10"], ok: 0, cat: "tactique" },
  { q: "Dans le football moderne, que représente un « libero » ?", a: ["Défenseur central libre de sortir", "Ailier droit", "Remplaçant"], ok: 0, cat: "tactique" },
];

/**
 * Génère une liste de questions personnalisée pour un utilisateur.
 * L'algorithme utilise le userId et la date pour créer un ordre différent
 * par joueur et différent chaque jour.
 */
export function getPersonalizedQuestions(userId: string, questionsPerSession = 5, salt = ""): Question[] {
  const today = new Date().toDateString();
  // Clé unique par joueur, par jour et par partie (salt) : chaque partie propose d'autres questions
  const seed = `${userId}-${today}-${salt}`;
  // Hachage déterministe simple (djb2)
  let hash = 5381;
  for (let i = 0; i < seed.length; i++) {
    hash = ((hash * 33) ^ seed.charCodeAt(i)) >>> 0;
  }

  // Mélange de Fisher-Yates avec seed
  const pool = [...ALL_QUESTIONS];
  let rng = hash;
  const next = () => {
    rng ^= rng << 13;
    rng ^= rng >> 17;
    rng ^= rng << 5;
    return (rng >>> 0) / 0xffffffff;
  };

  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [pool[i], pool[j]] = [pool[j]!, pool[i]!];
  }

  return pool.slice(0, questionsPerSession);
}

/**
 * Retourne les questions "par catégorie" pour l'affichage.
 */
export const QUIZ_CATEGORIES = Array.from(new Set(ALL_QUESTIONS.map((q) => q.cat)));

/** Côtes d'une bonne réponse (le gain est multiplié par la côte). Valeur fixe par question, calculée à partir de son texte. */
const ODDS = [1.15, 1.25, 1.4, 1.6] as const;
export const quizOdd = (q: Question): number => {
  let h = 5381;
  for (let i = 0; i < q.q.length; i++) h = ((h * 33) ^ q.q.charCodeAt(i)) >>> 0;
  return ODDS[h % ODDS.length]!;
};

/** Mélange les réponses d'une question pour que la bonne réponse ne soit pas toujours à la même place. */
export const shuffleAnswers = (q: Question): Question => {
  const idx = q.a.map((_, i) => i);
  for (let i = idx.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [idx[i], idx[j]] = [idx[j]!, idx[i]!]; }
  return { ...q, a: idx.map((i) => q.a[i]!), ok: idx.indexOf(q.ok) };
};
