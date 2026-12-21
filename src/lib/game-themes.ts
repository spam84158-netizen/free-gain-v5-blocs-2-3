/** Per-game look so variants sharing one engine feel like different games (odds unchanged). */
export type GameTheme = { scene: string; accent: string; slots?: string[]; mines?: [gem: string, bomb: string]; tile?: string; ball?: string; sky?: string; kit?: [shirt: string, keeper: string] };
const T: Record<string, GameTheme> = {
  // Slots: 6 symbols, lowest to highest pay (weights/pays are shared, so RTP stays the same).
  "plinko": { scene: "linear-gradient(180deg,#3b0a5a55,transparent)", accent: "#ffc233", ball: "#ff3d9a" },
  "savanna-gold": { scene: "linear-gradient(180deg,#f5a62355,#3a2a1033)", accent: "#f5b700", slots: ["🦓", "🦒", "🐆", "🦏", "🐘", "🦁"] },
  "baobab-fortune": { scene: "linear-gradient(180deg,#ff8c3a55,#2b5e3a44)", accent: "#ff8c3a", slots: ["🍂", "🌿", "🥥", "🐒", "🦜", "🌳"] },
  "masque-d-or": { scene: "radial-gradient(circle at 50% 0%,#c8941f66,#2a140a55)", accent: "#e0b04a", slots: ["🪘", "🐚", "🏺", "🗿", "📿", "🎭"] },
  "lion-king-gold": { scene: "radial-gradient(circle at 50% 0%,#ffcf4066,#5a2d0a55)", accent: "#ffcf40", slots: ["🌾", "🦓", "🐗", "🦅", "👑", "🦁"] },
  "elephant-bonanza": { scene: "linear-gradient(180deg,#8fb3c755,#4a3a2a44)", accent: "#8fb3c7", slots: ["🌿", "💧", "🥜", "🦛", "💎", "🐘"] },
  "fruits-tropicaux": { scene: "linear-gradient(180deg,#3ddc8455,#ffd16644)", accent: "#3ddc84", slots: ["🍌", "🍊", "🍉", "🍍", "🥭", "🥥"] },
  "fox-fortune": { scene: "radial-gradient(circle at 50% 0%,#ff6a1f66,#1a0d0555)", accent: "#ff6a1f", slots: ["🍀", "🔔", "🪙", "💰", "💎", "🦊"] },
  "diamant-du-nil": { scene: "linear-gradient(180deg,#e3c27a55,#0d3b6644)", accent: "#e3c27a", slots: ["🐍", "🐫", "🏺", "𓂀", "🔺", "💎"] },
  "jackpot-wax": { scene: "repeating-linear-gradient(45deg,#ff3d6e22 0 14px,#f5b70022 14px 28px,#2fb5a622 28px 42px)", accent: "#ff3d6e", slots: ["🧵", "👗", "🥁", "🎺", "💃", "💰"] },
  // Crash: own sky per title
  "jet-lagos": { scene: "linear-gradient(180deg,#0a0f2a55,transparent)", accent: "#7cf", sky: "linear-gradient(180deg,#050a24 0%,#1b2a6b 55%,#e26a3a 100%)" },
  "abidjan-airlines": { scene: "linear-gradient(180deg,#ff8a3a33,transparent)", accent: "#ff8a3a", sky: "linear-gradient(180deg,#3a1f5e 0%,#d0567a 45%,#ffb35a 80%,#ffe0a0 100%)" },
  "safari-jet": { scene: "linear-gradient(180deg,#f5c06a33,transparent)", accent: "#f5c06a", sky: "linear-gradient(180deg,#5aa9e6 0%,#a9d6f5 55%,#f2d38a 85%,#c98a3a 100%)" },
  "moon-fox": { scene: "radial-gradient(circle at 80% 0%,#ffffff22,transparent)", accent: "#ddd", sky: "radial-gradient(circle at 82% 18%,#f4f1de 0 6%,#2a2a4a 7%,#0b0b1e 60%,#020208 100%)" },
  "comet-rush": { scene: "radial-gradient(circle at 20% 0%,#00e0ff22,transparent)", accent: "#00e0ff", sky: "radial-gradient(ellipse at 20% 100%,#0a4a6e 0%,#061628 55%,#01040a 100%)" },
  "galaxy-gain": { scene: "radial-gradient(circle at 50% 0%,#ff3dbe22,transparent)", accent: "#ff3dbe", sky: "radial-gradient(ellipse at 60% 110%,#9b2a8a 0%,#2a0f4a 50%,#05020f 100%)" },
  // Penalty: home shirt and keeper shirt
  penalty: { scene: "linear-gradient(180deg,#22543a44,transparent 70%)", accent: "#f77f00", kit: ["#c81e2b", "#1f9d55"] },
  "coupe-d-afrique-penalty": { scene: "linear-gradient(180deg,#0f8a4a44,transparent 70%)", accent: "#0f8a4a", kit: ["#f77f00", "#1c5bd8"] },
  "penalty-derby": { scene: "linear-gradient(180deg,#8a0f1f44,transparent 70%)", accent: "#d62626", kit: ["#d62626", "#1b1b1b"] },
  "penalty-stars": { scene: "linear-gradient(180deg,#1c2a8a44,transparent 70%)", accent: "#f5b700", kit: ["#ffffff", "#e0218a"] },
  // Other titles: own environment
  "piece-d-or": { scene: "radial-gradient(circle at 50% 0%,#f5b70066,#3a2a0a55)", accent: "#fff" },
  "double-coin": { scene: "linear-gradient(135deg,#c0c0c055,#f5b70044)", accent: "#fff" },
  "des-rapides": { scene: "radial-gradient(circle at 80% 0%,#ff3c3c55,transparent)", accent: "#fff" },
  "des-ultra": { scene: "radial-gradient(circle at 20% 0%,#7c5cff66,transparent)", accent: "#fff" },
  "lucky-dice-7": { scene: "radial-gradient(circle at 50% 0%,#3ddc8466,transparent)", accent: "#fff" },
  "tour-de-babel": { scene: "linear-gradient(180deg,#d9b38c55,#5a3a1a44)", accent: "#fff" },
  "tour-dragon": { scene: "linear-gradient(180deg,#b3161655,#1a050544)", accent: "#fff" },
  "pyramide-fox": { scene: "linear-gradient(180deg,#f2c46b55,#7a4a1a44)", accent: "#fff" },
  "roue-fortune": { scene: "radial-gradient(circle at 50% 0%,#f5b70055,transparent)", accent: "#fff" },
  "roue-arc-en-ciel": { scene: "conic-gradient(from 0deg at 50% 0%,#ff3c3c33,#f5b70033,#3ddc8433,#00c2ff33,#7c5cff33,#ff3c3c33)", accent: "#fff" },
  "mega-wheel": { scene: "radial-gradient(circle at 50% 0%,#ff3dbe55,#1a0520)", accent: "#fff" },
  "roulette-lightning": { scene: "radial-gradient(ellipse at 50% 0%,#ffe60066,#0a0a2a)", accent: "#fff" },
  "roulette-vip": { scene: "radial-gradient(ellipse at 50% 0%,#5a0d2a77,#0a0205)", accent: "#fff" },
  "roulette-express": { scene: "radial-gradient(ellipse at 50% 0%,#00c2ff55,#04121a)", accent: "#fff" },
  "hi-lo-classique": { scene: "radial-gradient(ellipse at 50% 0%,#0f6b3a77,transparent)", accent: "#fff" },
  "hi-lo-turbo": { scene: "radial-gradient(ellipse at 50% 0%,#ff5a3c66,transparent)", accent: "#fff" },
  "cartes-royales": { scene: "radial-gradient(ellipse at 50% 0%,#3a1f8a77,#0a0520)", accent: "#fff" },
  // Mines
  mines: { scene: "radial-gradient(circle at 20% 0%,#3a2a1066,transparent 55%)", accent: "#3ddc84", mines: ["💎", "💣"] },
  "mines-diamant": { scene: "radial-gradient(circle at 50% 0%,#5fd7ff55,#0a1a3a55)", accent: "#5fd7ff", mines: ["💠", "💥"], tile: "#12305a" },
  "mines-or": { scene: "linear-gradient(180deg,#6b4a1f66,#2a1a0a55)", accent: "#f5b700", mines: ["🪙", "🧨"], tile: "#4a3418" },
  "champ-de-mines-pro": { scene: "linear-gradient(180deg,#3a4a2a66,#151a0f55)", accent: "#a3d16b", mines: ["⭐", "☠️"], tile: "#2c3a1f" },
  // Plinko
  "plinko-neon": { scene: "radial-gradient(circle at 50% 0%,#ff3dbe66,#0a0520)", accent: "#ff3dbe", ball: "#ff3dbe" },
  "plinko-kente": { scene: "repeating-linear-gradient(90deg,#f5b70022 0 10px,#0f8a4a22 10px 20px,#d6262622 20px 30px)", accent: "#f5b700", ball: "#f5b700" },
  "plinko-max": { scene: "radial-gradient(circle at 50% 0%,#00e0ff55,#001a2a)", accent: "#00e0ff", ball: "#00e0ff" },
};
export const themeFor = (slug: string | null | undefined): GameTheme | undefined => (slug ? T[slug] : undefined);
