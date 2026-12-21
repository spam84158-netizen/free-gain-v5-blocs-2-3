import plane from "@/assets/games/plane.webp";
import rocket from "@/assets/games/rocket.webp";
import mines from "@/assets/games/mines.webp";
import plinko from "@/assets/games/plinko.webp";
import coin from "@/assets/games/coin.webp";
import dice from "@/assets/games/dice.webp";
import roulette from "@/assets/games/roulette.webp";
import slots from "@/assets/games/slots.webp";
import penalty from "@/assets/games/penalty.webp";
import blackjack from "@/assets/games/blackjack.webp";
import tower from "@/assets/games/tower.webp";
import wheel from "@/assets/games/wheel.webp";
import lionImg from "@/assets/games/lion-king-gold.webp";
import pyramideImg from "@/assets/games/pyramide-fox.webp";
import moonFoxImg from "@/assets/games/moon-fox.webp";
import foxFortuneImg from "@/assets/games/fox-fortune.webp";
import baobabImg from "@/assets/games/baobab-fortune.webp";
import masqueImg from "@/assets/games/masque-d-or.webp";
import elephantImg from "@/assets/games/elephant-bonanza.webp";
import fruitsImg from "@/assets/games/fruits-tropicaux.webp";
import diamantImg from "@/assets/games/diamant-du-nil.webp";
import jackpotWaxImg from "@/assets/games/jackpot-wax.webp";
import minesDiamantImg from "@/assets/games/mines-diamant.webp";
import minesOrImg from "@/assets/games/mines-or.webp";
import plinkoNeonImg from "@/assets/games/plinko-neon.webp";
import plinkoKenteImg from "@/assets/games/plinko-kente.webp";
import tourDragonImg from "@/assets/games/tour-dragon.webp";
import rouletteLightningImg from "@/assets/games/roulette-lightning.webp";
import rouletteVipImg from "@/assets/games/roulette-vip.webp";
import hiLoClassiqueImg from "@/assets/games/hi-lo-classique.webp";
import penaltyDerbyImg from "@/assets/games/penalty-derby.webp";
import penaltyStarsImg from "@/assets/games/penalty-stars.webp";
import coupePenaltyImg from "@/assets/games/coupe-d-afrique-penalty.webp";
import abidjanImg from "@/assets/games/abidjan-airlines.webp";
import safariImg from "@/assets/games/safari-jet.webp";
import cometImg from "@/assets/games/comet-rush.webp";
import galaxyImg from "@/assets/games/galaxy-gain.webp";

import slotsImg from "@/assets/new-slots.webp";
import kenoImg from "@/assets/new-keno.webp";
import scratchImg from "@/assets/new-gratter.webp";
import dragonImg from "@/assets/new-dragon.webp";
import horseImg from "@/assets/new-chevaux.webp";

export type GameKind = "crash" | "mines" | "plinko" | "coin" | "dice" | "wheel" | "roulette" | "slots" | "penalty" | "tower" | "hilo" | "lion" | "keno" | "scratch" | "dragon" | "horse";
export type Game = {
  slug: string; name: string; kind: GameKind; img: string;
  cat: "Originals" | "Crash" | "Slots" | "Tables";
  rtp: number; badge?: "Nouveau" | "Top" | "Exclusif"; tagline: string;
  variant?: "plane" | "rocket"; cashback: number;
};

/**
 * Catalogue propre — chaque image reflète exactement le jeu qu'elle représente.
 * Aucun doublon de moteur sous des images identiques.
 */
const allGames: Game[] = [
  { slug: "keno", name: "Keno", kind: "keno", img: kenoImg, cat: "Originals", rtp: 95, badge: "Nouveau", tagline: "Choisissez 4 numéros, jusqu'à x90.", cashback: 50 },
  { slug: "carte-a-gratter", name: "Carte à gratter", kind: "scratch", img: scratchImg, cat: "Originals", rtp: 96, badge: "Nouveau", tagline: "Trois symboles identiques et c'est gagné.", cashback: 50 },
  { slug: "dragon-tigre", name: "Dragon Tigre", kind: "dragon", img: dragonImg, cat: "Tables", rtp: 96, badge: "Nouveau", tagline: "La carte la plus forte l'emporte.", cashback: 50 },
  { slug: "course-chevaux", name: "Course de chevaux", kind: "horse", img: horseImg, cat: "Originals", rtp: 96, badge: "Nouveau", tagline: "Misez sur votre cheval, jusqu'à x12.", cashback: 50 },
  // ── Crash ──────────────────────────────────────────────────────────────────
  { slug: "free-plane",        name: "Free Plane",           kind: "crash",   variant: "plane",   img: plane,              cat: "Crash",     rtp: 96, badge: "Top",      tagline: "Encaissez avant que l'avion s'envole.",          cashback: 50 },
  { slug: "fox-rocket",        name: "Fox Rocket",           kind: "crash",   variant: "rocket",  img: rocket,             cat: "Crash",     rtp: 96, badge: "Nouveau",  tagline: "Deux mises simultanées, cash-out auto.",         cashback: 60 },
  { slug: "abidjan-airlines",  name: "Abidjan Airlines",     kind: "crash",   variant: "plane",   img: abidjanImg,         cat: "Crash",     rtp: 96,                    tagline: "Embarquez et encaissez avant le décollage final.", cashback: 50 },
  { slug: "safari-jet",        name: "Safari Jet",           kind: "crash",   variant: "plane",   img: safariImg,          cat: "Crash",     rtp: 96,                    tagline: "Survolez la savane et encaissez.",                cashback: 50 },
  { slug: "moon-fox",          name: "Moon Fox",             kind: "crash",   variant: "rocket",  img: moonFoxImg,         cat: "Crash",     rtp: 96,                    tagline: "Visez la lune, x100 possible.",                  cashback: 60 },
  { slug: "comet-rush",        name: "Comet Rush",           kind: "crash",   variant: "rocket",  img: cometImg,           cat: "Crash",     rtp: 96,                    tagline: "La comète accélère, à vous de sauter.",          cashback: 60 },
  { slug: "galaxy-gain",       name: "Galaxy Gain",          kind: "crash",   variant: "rocket",  img: galaxyImg,          cat: "Crash",     rtp: 96, badge: "Nouveau",  tagline: "Fusée express, cash-out automatique.",           cashback: 70 },

  // ── Lion Jump (image lion → jeu avec lion) ──────────────────────────────────
  { slug: "lion-jump",         name: "Lion Jump",            kind: "lion",                        img: lionImg,            cat: "Originals", rtp: 96, badge: "Exclusif", tagline: "Le lion saute les flaques — chaque flaque a sa chance.",        cashback: 80 },

  // ── Mines (images mines) ────────────────────────────────────────────────────
  { slug: "mines",             name: "Mines",                kind: "mines",                       img: mines,              cat: "Originals", rtp: 97, badge: "Top",      tagline: "Trouvez les gemmes, évitez les bombes.",        cashback: 50 },
  { slug: "mines-diamant",     name: "Mines Diamant",        kind: "mines",                       img: minesDiamantImg,    cat: "Originals", rtp: 97,                    tagline: "Grille premium, gemmes rares.",                  cashback: 60 },
  { slug: "mines-or",          name: "Mines d'Or",           kind: "mines",                       img: minesOrImg,         cat: "Originals", rtp: 97,                    tagline: "Creusez pour l'or, évitez la dynamite.",        cashback: 70 },

  // ── Plinko (images plinko distinctes) ──────────────────────────────────────
  { slug: "plinko",            name: "Plinko",               kind: "plinko",                      img: plinko,             cat: "Originals", rtp: 96.4,                    tagline: "La bille choisit votre multiplicateur.",        cashback: 50 },
  { slug: "plinko-neon",       name: "Plinko Neon",          kind: "plinko",                      img: plinkoNeonImg,      cat: "Originals", rtp: 96.4,                    tagline: "Plinko lumineux, risque élevé.",                cashback: 60 },
  { slug: "plinko-kente",      name: "Plinko Kente",         kind: "plinko",                      img: plinkoKenteImg,     cat: "Originals", rtp: 96.4,                    tagline: "Motifs kente, billes dorées.",                  cashback: 70 },

  // ── Coin ───────────────────────────────────────────────────────────────────
  { slug: "coin",              name: "Free Coin",            kind: "coin",                        img: coin,               cat: "Originals", rtp: 97, badge: "Exclusif", tagline: "Pile ou face, série jusqu'à x1000.",            cashback: 50 },

  // ── Dice ───────────────────────────────────────────────────────────────────
  { slug: "dice",              name: "Dice",                 kind: "dice",                        img: dice,               cat: "Originals", rtp: 97,                    tagline: "Choisissez votre probabilité.",                 cashback: 50 },

  // ── Penalty (images penalty distinctes) ────────────────────────────────────
  { slug: "penalty",           name: "Penalty Shoot",        kind: "penalty",                     img: penalty,            cat: "Originals", rtp: 96, badge: "Exclusif", tagline: "Visez un coin, battez le gardien.",            cashback: 50 },
  { slug: "coupe-d-afrique-penalty", name: "CAN Penalty",   kind: "penalty",                     img: coupePenaltyImg,    cat: "Originals", rtp: 96,                    tagline: "Tirez au but pour votre pays.",                 cashback: 60 },
  { slug: "penalty-derby",     name: "Penalty Derby",        kind: "penalty",                     img: penaltyDerbyImg,    cat: "Originals", rtp: 96,                    tagline: "Derby sous pression, gardien agressif.",        cashback: 70 },
  { slug: "penalty-stars",     name: "Penalty Stars",        kind: "penalty",                     img: penaltyStarsImg,    cat: "Originals", rtp: 96,                    tagline: "Battez le gardien vedette.",                    cashback: 80 },

  // ── Tower (image tour → jeu de tour) ───────────────────────────────────────
  { slug: "tower",             name: "Fox Tower",            kind: "tower",                       img: tower,              cat: "Originals", rtp: 96, badge: "Nouveau",  tagline: "Montez étage par étage, encaissez au bon moment.", cashback: 60 },
  { slug: "tour-dragon",       name: "Tour Dragon",          kind: "tower",                       img: tourDragonImg,      cat: "Originals", rtp: 96,                    tagline: "Échappez au dragon étage par étage.",           cashback: 70 },

  // ── Pyramid Fox (image pyramide → tour en pyramide) ─────────────────────────
  { slug: "pyramide-fox",      name: "Pyramide Fox",         kind: "tower",                       img: pyramideImg,        cat: "Originals", rtp: 96,                    tagline: "Escaladez la pyramide, le renard vous guide.",  cashback: 80 },

  // ── Wheel (image roue → vrai jeu de roue) ──────────────────────────────────
  { slug: "wheel",             name: "Lucky Wheel",          kind: "wheel",                       img: wheel,              cat: "Originals", rtp: 96,                    tagline: "Faites tourner la roue, x10 possible.",        cashback: 50 },

  // ── Roulette (images roulette distinctes) ──────────────────────────────────
  { slug: "roulette",          name: "Roulette Européenne",  kind: "roulette",                    img: roulette,           cat: "Tables",    rtp: 97.3,                  tagline: "37 cases, rouge ou noir.",                     cashback: 50 },
  { slug: "roulette-lightning",name: "Roulette Lightning",   kind: "roulette",                    img: rouletteLightningImg, cat: "Tables",  rtp: 97.3,                  tagline: "Numéros chanceux boostés.",                    cashback: 60 },
  { slug: "roulette-vip",      name: "Roulette VIP",         kind: "roulette",                    img: rouletteVipImg,     cat: "Tables",    rtp: 97.3,                  tagline: "Table haute limite, ambiance exclusive.",      cashback: 70 },

  // ── Hi-Lo (images cartes distinctes) ──────────────────────────────────────
  { slug: "hilo",              name: "Hi-Lo Royal",          kind: "hilo",                        img: blackjack,          cat: "Tables",    rtp: 97, badge: "Top",      tagline: "Plus haut ou plus bas ? Multipliez !",         cashback: 50 },
  { slug: "hi-lo-classique",   name: "Hi-Lo Classique",      kind: "hilo",                        img: hiLoClassiqueImg,   cat: "Tables",    rtp: 97,                    tagline: "La carte suivante est-elle plus haute ?",      cashback: 60 },

  // ── Slots (images thématiques distinctes → symboles assortis) ──────────────
  { slug: "savanna-gold",      name: "Savanna Gold",         kind: "slots",                       img: slotsImg,            cat: "Slots",     rtp: 96, badge: "Top",      tagline: "5 lignes, symbole Lion x50.",                  cashback: 50 },
  { slug: "baobab-fortune",    name: "Baobab Fortune",       kind: "slots",                       img: baobabImg,          cat: "Slots",     rtp: 96,                    tagline: "Le baobab sacré multiplie vos gains.",         cashback: 60 },
  { slug: "masque-d-or",       name: "Masque d'Or",          kind: "slots",                       img: masqueImg,          cat: "Slots",     rtp: 96,                    tagline: "Masques africains et free spins.",             cashback: 70 },
  { slug: "elephant-bonanza",  name: "Éléphant Bonanza",     kind: "slots",                       img: elephantImg,        cat: "Slots",     rtp: 96,                    tagline: "Symboles éléphants géants.",                   cashback: 80 },
  { slug: "fruits-tropicaux",  name: "Fruits Tropicaux",     kind: "slots",                       img: fruitsImg,          cat: "Slots",     rtp: 96,                    tagline: "Mangues, ananas et cocotiers.",                 cashback: 50 },
  { slug: "fox-fortune",       name: "Fox Fortune",          kind: "slots",                       img: foxFortuneImg,      cat: "Slots",     rtp: 96,                    tagline: "Le renard double vos lignes.",                  cashback: 60 },
  { slug: "diamant-du-nil",    name: "Diamant du Nil",       kind: "slots",                       img: diamantImg,         cat: "Slots",     rtp: 96,                    tagline: "Trésors de l'Égypte ancienne.",                cashback: 70 },
  { slug: "jackpot-wax",       name: "Jackpot Wax",          kind: "slots",                       img: jackpotWaxImg,      cat: "Slots",     rtp: 96,                    tagline: "Tissus wax, jackpot progressif.",              cashback: 80 },
  { slug: "moon-fox-slots",    name: "Moon Fox Slots",       kind: "slots",                       img: moonFoxImg,         cat: "Slots",     rtp: 96, badge: "Nouveau",  tagline: "Le renard lunaire guide vos réels.",           cashback: 60 },
  { slug: "pyramide-slots",    name: "Pyramide Mystère",     kind: "slots",                       img: pyramideImg,        cat: "Slots",     rtp: 96,                    tagline: "Hiéroglyphes et bonus en or.",                 cashback: 70 },
];

// Un seul jeu par principe. Pour réafficher une variante, ajoutez son identifiant ici.
const SHOWN = new Set(["free-plane", "fox-rocket", "lion-jump", "mines", "plinko", "coin", "dice", "penalty", "tower", "wheel", "roulette", "hilo", "savanna-gold", "keno", "carte-a-gratter", "dragon-tigre", "course-chevaux"]);
export const games: Game[] = allGames.filter((g) => SHOWN.has(g.slug));
// Les anciens liens vers une variante masquée restent valables.
export const gameBySlug = (s: string) => allGames.find((g) => g.slug === s);
