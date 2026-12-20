=/**
 * Membres de la Communauté : mêmes personnes à chaque ouverture (ordre et noms stables).
 * On ne voit QUE le nom et la photo de profil (jamais d'e-mail). Les photos sont des portraits dessinés (SVG intégré, aucun fichier à charger).
 */
export const FICTION_MEMBER_COUNT = 8460970;

// ───────── PRÉNOMS ─────────
const FIRST_BF = ["Wendyam", "Wendkouni", "Pawendé", "Rasmané", "Rasmata", "Issouf", "Adama", "Idrissa", "Boukary", "Salif", "Seydou", "Souleymane", "Harouna", "Alassane", "Abdoul", "Abdoulaye", "Lassina", "Hamidou", "Inoussa", "Gaston", "Désiré", "Fidèle", "Aristide", "Blaise", "Dieudonné", "Evariste", "Honoré", "Innocent", "Romuald", "Moumouni", "Mahamadi", "Mahamoudou", "Nouhoun", "Tiémoko", "Soumaïla", "Yacouba", "Zakaria", "Bakary", "Brahima", "Daouda", "Drissa", "Fousseni", "Salimata", "Fatimata", "Zénabou", "Nafissatou", "Habibou", "Pélagie", "Edwige", "Honorine", "Ramatou", "Safiatou", "Alima", "Rokia", "Awa", "Mariam", "Aminata", "Aïcha", "Zeinab", "Habib", "Cheick", "Ousmane", "Moussa", "Ibrahim", "Kader", "Karim", "Oumar", "Amadou", "Abdou", "Sékou", "Tidiane", "Lamoussa", "Bénéwendé", "Pascal", "Hyacinthe", "Valérie", "Flore", "Estelle", "Delphine", "Solange", "Brigitte", "Odette", "Colette", "Georgette", "Léontine", "Marceline", "Rosalie", "Adèle", "Clémentine", "Euphrasie", "Pulchérie", "Wendlassida", "Tégawendé", "Kiswendsida", "Nongma", "Napoko", "Sidwaya", "Poko", "Bibata", "Hadizatou", "Kadidia", "Korotimi", "Mamounata", "Minata", "Ouréiba", "Raïssa", "Saïdou", "Tasséré", "Yembi", "Zéphirin", "Augustin", "Basile", "Casimir", "Damien", "Elie", "Firmin", "Grégoire", "Isidore", "Lazare", "Modeste", "Nestor", "Prosper", "Térence", "Wilfried"];

const FIRST_CI = ["Koffi", "Kouassi", "Kouadio", "Kouamé", "Konan", "Yao", "Kouakou", "Kwadjo", "Yves", "Serge", "Didier", "Ange", "Brice", "Hervé", "Kouamé", "Franck", "Eric", "Patrick", "Armand", "Marius", "Gilbert", "Léon", "Yann", "Adjoua", "Affoué", "Amenan", "Akissi", "Amoin", "Aya", "Abla", "Ahou", "Ya", "Adjo", "Chantal", "Nathalie", "Sandrine", "Clarisse", "Prisca", "Josiane", "Agnès", "Binta", "Ramata", "Jean", "Landry", "Maxime", "Joël", "Parfait", "Rodrigue", "Sylvain", "Théodore", "Urbain", "Valentin", "Noël", "Ferdinand", "Emmanuel", "Etienne", "Mathieu", "Paul", "Pierre", "Constant", "Jacques", "Bertrand", "Dominique", "Eugène", "Félix", "Gérard", "Hilaire", "Ismaël", "Jonathan", "Kevin", "Lionel", "Médard", "Nicaise", "Olivier", "Philippe", "Régis", "Stéphane", "Thierry", "Ulrich", "Vianney", "Yannick", "Aurélien", "Cyrille", "Fabrice", "Gildas", "Hugues", "Ludovic", "Magloire", "Narcisse", "Privat", "Roméo", "Séraphin", "Tiburce", "Axel", "Béatrice", "Carine", "Danielle", "Eliane", "Flavie", "Gisèle", "Huguette", "Irène", "Joëlle", "Karelle", "Laurence", "Murielle", "Nadège", "Ornella", "Patricia", "Rachelle", "Sylvie", "Thérèse", "Ursule", "Vanessa", "Yolande", "Zita", "Mireille", "Noëlla", "Odile", "Rosine", "Stella", "Tatiana", "Viviane", "Christelle", "Dorcas", "Flora", "Grâce", "Judith", "Lydie", "Maïmouna", "Mélissa", "Naomie", "Prisca"];

const FIRST_ML_SN_GN = ["Mamadou", "Boubacar", "Modibo", "Ibrahima", "Cheikh", "Abdoulaye", "Assane", "Babacar", "Demba", "Famara", "Lamine", "Malick", "Ousseynou", "Pape", "Saliou", "Thierno", "Youssouf", "Aliou", "Bocar", "Fodé", "Mory", "Sory", "Kalil", "Sidiki", "Madou", "Tiécoura", "Nouhou", "Mahamane", "Bréhima", "Fatoumata", "Kadiatou", "Aïssatou", "Mariétou", "Ndèye", "Khady", "Coumba", "Rama", "Sokhna", "Oumou", "Djénéba", "Assétou", "Nana", "Maïmouna", "Hawa", "Sira", "Kaou", "Penda", "Seynabou", "Dior", "Astou", "Bintou", "Diary", "Fanta", "Hadja", "Kankou", "Mah", "Nènè", "Rouguiatou", "Salamata", "Tenin", "Yacine"];

const FIRST_TG_BJ_CM = ["Kodjo", "Komla", "Kokou", "Koami", "Kossi", "Yawo", "Edem", "Mawuli", "Séna", "Afi", "Ama", "Akossiwa", "Ayaovi", "Dédé", "Essi", "Mawuena", "Sélom", "Yaovi", "Codjo", "Fidèle", "Gbènoukpo", "Hounnankpon", "Sourou", "Tossou", "Yémalin", "Roland", "Sènami", "Rufine", "Judicaël", "Ghislain", "Hermann", "Aimé", "Brice", "Cédric", "Donald", "Emmanuelle", "Fabrice", "Gaëlle", "Hortense", "Ivan", "Jocelyne", "Lucrèce", "Magali", "Nelly", "Oriane", "Pamela", "Raïssa", "Sidonie", "Tabitha", "Yvette", "Blandine", "Carole", "Diane", "Francine", "Ginette", "Hélène", "Isabelle", "Josette", "Léocadie", "Martine", "Nicole", "Pélagie", "Rose", "Suzanne", "Véronique"];

const FIRST_FR = ["Camille", "Julien", "Thomas", "Nicolas", "Lucas", "Hugo", "Léa", "Manon", "Chloé", "Emma", "Inès", "Sarah", "Julie", "Laura", "Claire", "Antoine", "Alexandre", "Romain", "Quentin", "Anthony", "Florian", "Baptiste", "Clément", "Théo", "Louis", "Arthur", "Gabriel", "Raphaël", "Adrien", "Cédric", "Sébastien", "Laurent", "Vincent", "Christophe", "Guillaume", "Jérémy", "Mélanie", "Aurélie", "Émilie", "Charlotte", "Océane", "Pauline", "Margaux", "Justine", "Élodie", "Amandine", "Céline", "Virginie", "Laëtitia", "Nadia", "Samira", "Yasmine", "Mehdi", "Rachid", "Samir", "Sophie", "Marie", "Mathilde", "Anaïs", "Alice", "Lucie", "Jade", "Zoé", "Elsa", "Maëlle", "Noémie", "Bastien", "Corentin", "Dylan", "Enzo", "Maël", "Nathan", "Tom", "Valentin", "Yohan", "Marc", "Alain", "Bruno", "Christian", "Daniel", "Denis", "Frédéric", "Gilles", "Henri", "Jérôme", "Michel", "Pascal", "Roger", "Thibault", "Xavier", "Yvan", "Brigitte", "Catherine", "Dominique", "Francine", "Josiane", "Monique", "Nathalie", "Sylvie", "Valérie", "Annie", "Corinne", "Isabelle", "Karine", "Martine", "Odile", "Patricia"];

const FIRST = Array.from(new Set([...FIRST_BF, ...FIRST_CI, ...FIRST_ML_SN_GN, ...FIRST_TG_BJ_CM, ...FIRST_FR]));

// ───────── NOMS DE FAMILLE ─────────
const LAST_BF = ["Ouédraogo", "Sawadogo", "Kaboré", "Compaoré", "Zongo", "Ilboudo", "Nikiéma", "Tapsoba", "Zida", "Sanou", "Barro", "Bonkoungou", "Bélem", "Bationo", "Dabiré", "Kinda", "Kiemdé", "Lankoandé", "Nacoulma", "Ouoba", "Rouamba", "Somé", "Tiendrébéogo", "Yaméogo", "Zoungrana", "Zerbo", "Yoda", "Thiombiano", "Tamboura", "Sorgho", "Sougué", "Hien", "Kafando", "Ganou", "Gouba", "Guigma", "Kambou", "Kéré", "Kouanda", "Minoungou", "Ouangré", "Sana", "Tarnagda", "Toé", "Wango", "Yago", "Zabsonré", "Zampaligré", "Zorgho", "Bambara", "Savadogo", "Ouattara", "Congo", "Dipama", "Gnoumou", "Konkobo", "Lougué", "Nana", "Ouali", "Pitroipa", "Sakandé", "Tassembédo", "Traoré", "Zagré", "Zio"];

const LAST_CI = ["Kouassi", "Koffi", "Konan", "Kouadio", "Kouamé", "Yao", "N'Guessan", "Aka", "Assi", "Tanoh", "Brou", "Gnagne", "Bamba", "Coulibaly", "Diomandé", "Doumbia", "Fofana", "Koné", "Touré", "Sangaré", "Soro", "Yéo", "Silué", "Dosso", "Cissé", "Diabaté", "Kamagaté", "Bakayoko", "Gbané", "Boni", "Dago", "Djé", "Ehui", "Gnahoré", "Guéi", "Lago", "Tapé", "Zadi", "Zahui", "Zoukou", "Atta", "Amani", "Ahoussou", "Angoua", "Digbeu", "Gohi", "Irié", "Kobenan", "Kouakou", "Kra", "Loukou", "N'Dri", "N'Zi", "Oulaï", "Séka", "Tra", "Yapi", "Yapo", "Yobouet", "Aby", "Adou", "Ahi", "Allou", "Bini", "Dje", "Eba", "Gba", "Kablan", "Kassi", "Lath", "Mian", "Ouraga", "Tiémélé", "Zézé"];

const LAST_ML_SN_GN = ["Diarra", "Keïta", "Camara", "Sylla", "Sow", "Barry", "Bah", "Ndiaye", "Diop", "Fall", "Gueye", "Sarr", "Faye", "Mbaye", "Cissokho", "Dembélé", "Sacko", "Maïga", "Tounkara", "Sissoko", "Samaké", "Konaté", "Sidibé", "Kanté", "Diakité", "Togola", "Dicko", "Diallo", "Traoré", "Thiam", "Seck", "Ba", "Diouf", "Sy", "Ndao", "Niang", "Samb", "Mendy", "Sané", "Badji", "Bangoura", "Condé", "Soumah", "Kourouma", "Cissé", "Doumbouya", "Haïdara", "Coulibaly", "Berthé", "Dramé", "Guindo", "Kassogué", "Sangho", "Tangara", "Yattara"];

const LAST_TG_BJ_CM = ["Amouzou", "Adjovi", "Agbéko", "Akakpo", "Amoussou", "Adjaho", "Agossou", "Dossou", "Hounkpatin", "Houngbédji", "Tchibozo", "Zinsou", "Kamga", "Fotso", "Mbarga", "Ngassa", "Essomba", "Atangana", "Owona", "Gbadamassi", "Kpodar", "Lawson", "Mensah", "Tchalla", "Kokou", "Ayité", "Assogba", "Hounsou", "Sagbo", "Dansou", "Gnancadja", "Aholou", "Noudjoukpo", "Tagnon", "Abalo", "Aguigah", "Djossou"];

const LAST_FR = ["Martin", "Bernard", "Dubois", "Thomas", "Robert", "Richard", "Petit", "Durand", "Leroy", "Moreau", "Simon", "Laurent", "Lefebvre", "Michel", "Garcia", "David", "Bertrand", "Roux", "Vincent", "Fournier", "Morel", "Girard", "André", "Mercier", "Dupont", "Lambert", "Bonnet", "François", "Martinez", "Legrand", "Garnier", "Faure", "Rousseau", "Blanc", "Guérin", "Muller", "Henry", "Roussel", "Nicolas", "Perrin", "Morin", "Mathieu", "Clément", "Gauthier", "Dumont", "Lopez", "Fontaine", "Chevalier", "Robin", "Masson", "Sanchez", "Gérard", "Lemaire", "Renard", "Barbier", "Brunet", "Dupuis", "Colin", "Picard", "Caron"];

const LAST = Array.from(new Set([...LAST_BF, ...LAST_CI, ...LAST_ML_SN_GN, ...LAST_TG_BJ_CM, ...LAST_FR]));

// ───────── COULEURS DES PORTRAITS ─────────
const BG = ["#f5d33f", "#3fc88a", "#ff8a65", "#7cc4ff", "#e8a0ff", "#ffb3c1", "#b9e769", "#ffcf99"];
const SKIN = ["#5b3a29", "#7a4b32", "#8d5a3b", "#a56a45", "#c68b63", "#e0ac84"];
const SHIRT = ["#211c18", "#d94f3d", "#2f6fdd", "#1f9d6b", "#8e44ad", "#e0912f", "#ffffff", "#34495e"];

const rng = (seed: number) => () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

export type GroupPerson = { id: string; name: string; avatar: string | null; fictive?: boolean };

/** Portrait dessiné (tête + épaules) : couleurs différentes pour chaque personne. */
export function portrait(seed: number): string {
  const r = rng(seed * 104729 + 7);
  const pick = <T,>(a: T[]) => a[Math.floor(r() * a.length)]!;
  const bg = pick(BG), skin = pick(SKIN), shirt = pick(SHIRT), hair = pick(["#17120f", "#17120f", "#2b1d14", "#3a2a1c"]);
  const hairStyle = r() < 0.5
    ? `<path d='M20 24c0-9 5-14 12-14s12 5 12 14c-3-5-8-7-12-7s-9 2-12 7z' fill='${hair}'/>`
    : `<path d='M19 28c-1-11 5-18 13-18s14 7 13 18c-1-6-4-10-13-10s-12 4-13 10z' fill='${hair}'/>`;
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'><rect width='64' height='64' fill='${bg}'/><path d='M8 64c0-14 10-21 24-21s24 7 24 21z' fill='${shirt}'/><rect x='27' y='36' width='10' height='9' rx='3' fill='${skin}'/><ellipse cx='32' cy='27' rx='11' ry='13' fill='${skin}'/>${hairStyle}</svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

let cache: GroupPerson[] | null = null;
/** Les membres de la Communauté (mêmes noms, mêmes photos, ordre mélangé mais stable). */
export function fictionalMembers(): GroupPerson[] {
  if (cache) return cache;
  const r = rng(424242);
  const shuffle = <T,>(a: T[]) => {
    const b = [...a];
    for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [b[i], b[j]] = [b[j]!, b[i]!]; }
    return b;
  };
  const firsts = shuffle(FIRST);
  const lasts = shuffle(LAST);
  const used = new Set<string>();
  const out: GroupPerson[] = [];
  // Chaque prénom n'est utilisé qu'une fois tant qu'il en reste (160 prénoms différents), et aucun nom complet n'est répété.
  for (let k = 0; out.length < FICTION_MEMBER_COUNT && k < 100000; k++) {
    const first = firsts[k % firsts.length]!;
    const last = lasts[Math.floor(r() * lasts.length)]!;
    const name = `${first} ${last}`;
    if (used.has(name)) continue;
    used.add(name);
    out.push({ id: `fictif-${out.length}`, name, avatar: portrait(out.length + 1), fictive: true });
  }
  cache = out;
  return out;
}