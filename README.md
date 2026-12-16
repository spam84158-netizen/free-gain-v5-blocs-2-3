# Free Gain — Application de paris sportifs et casino

Application web full-stack de paris sportifs, casino et investissement, construite avec **TanStack Start** (React SSR), et **Supabase**.

> **Version v43 — à lire d'abord : `CHANGES-v43.md`.**
>
> **Déployer sur Cloudflare (richfreegain.com)** : GitHub Actions > **Deploy** > Run workflow (Wrangler tourne chez GitHub, jamais sur Android/Termux), ou `git push origin main` si le déploiement Cloudflare est relié au dépôt. Secrets du Worker : `bash installer-identifiants.sh` (API REST Cloudflare). La compilation a besoin de `VITE_SUPABASE_URL` et `VITE_SUPABASE_PUBLISHABLE_KEY` ; `SUPABASE_SERVICE_ROLE_KEY` reste un secret du Worker et n'est jamais écrit dans le dépôt. L'ancienne adresse `*.workers.dev` est redirigée vers `https://richfreegain.com`.
>
> **Base de données** : exécuter les scripts de `sql/pending/` dans l'ordre indiqué par `sql/README.md` (ne jamais rejouer `sql/executed/`).

---

## Architecture

```
free-gain/
├── src/
│   ├── routes/              # Pages (TanStack Router — file-based)
│   │   ├── index.tsx        # Accueil
│   │   ├── casino/          # Casino (liste + jeu par slug)
│   │   ├── sports.tsx       # Paris sportifs
│   │   ├── daily.tsx        # Roue + quiz quotidien
│   │   ├── wallet.tsx       # Dépôts & retraits
│   │   ├── invest.tsx       # Investissement
│   │   ├── profile.tsx      # Profil utilisateur
│   │   ├── bets.tsx         # Historique des paris
│   │   ├── login.tsx        # Authentification
│   │   └── _authenticated/  # Routes admin
│   ├── components/
│   │   ├── fg/              # Composants spécifiques Free Gain
│   │   │   ├── AppShell.tsx # Mise en page globale + nav
│   │   │   ├── PayFlow.tsx  # Flux dépôt/retrait étape par étape
│   │   │   └── ...
│   │   ├── games/           # Moteurs de jeu individuels
│   │   │   ├── Crash.tsx    # Aviator / crash (Free Plane, Fox Rocket…)
│   │   │   ├── Roulette.tsx # Roulette SVG animée
│   │   │   ├── HiLo.tsx     # Hi-Lo cartes visuelles
│   │   │   ├── Penalty.tsx  # Jeu de penalty
│   │   │   ├── Mines.tsx    # Mines / minesweeper
│   │   │   ├── Plinko.tsx   # Plinko
│   │   │   ├── Tower.tsx    # Tour
│   │   │   ├── Wheel.tsx    # Roue de fortune
│   │   │   ├── Dice.tsx     # Dés
│   │   │   ├── Coin.tsx     # Pile ou face
│   │   │   └── Slots.tsx    # Machines à sous
│   │   └── ui/              # Composants Radix/shadcn
│   ├── lib/
│   │   ├── rules.ts         # Règles métier (montants, taux, plafonds)
│   │   ├── games.ts         # Catalogue des 52 jeux
│   │   ├── sfx.ts           # Sons : fichiers MP3 de public/sounds uniquement
│   │   ├── store.tsx        # État global (localStorage)
│   │   ├── auth.tsx         # Authentification Supabase
│   │   ├── settings.ts      # Paramètres admin (DB)
│   │   ├── sports.ts        # Données sportives (API)
│   │   └── quiz-questions.ts # 200+ questions quiz football
│   ├── lib/supabase/        # Client Supabase, types, envoi de la session aux fonctions serveur
│   └── routes/api/
│       └── public/
│           └── wave-webhook.ts # Webhook Wave Money
├── sql/                     # Scripts SQL : pending/ à exécuter, executed/ pour mémoire
├── wrangler.toml            # Configuration du Worker Cloudflare (sans secret)
├── supabase/                # Fonctions Edge (si déployées)
└── public/                  # Fichiers statiques
```

---

## Dépendances principales

| Paquet | Usage |
|--------|-------|
| `@tanstack/react-start` | SSR + routing |
| `@tanstack/react-router` | File-based routing |
| `@tanstack/react-query` | Cache serveur |
| `@supabase/supabase-js` | Auth + BDD |
| `tailwindcss` | Styles |
| `@radix-ui/*` | Composants accessibles |
| `sonner` | Toasts |
| `lucide-react` | Icônes |
| `vite` | Bundler |

---

## Variables d'environnement

Copiez `.env.example` → `.env` et remplissez :

```bash
cp .env.example .env
```

| Variable | Description |
|----------|-------------|
| `SUPABASE_URL` | URL du projet Supabase |
| `SUPABASE_PUBLISHABLE_KEY` | Clé publique Supabase (anon) |
| `SUPABASE_PROJECT_ID` | ID du projet Supabase |
| `VITE_SUPABASE_URL` | Même URL côté client |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Même clé côté client |
| `WAVE_API_KEY` | Clé API Wave Business (optionnel) |
| `WAVE_MERCHANT_ID` | ID marchand Wave (optionnel) |
| `SPORTS_API_KEY` | Clé API sportive (optionnel) |
| `ANTHROPIC_API_KEY` | Clé Anthropic pour l'assistant IA (optionnel) |
| `GOOGLE_CLIENT_ID` | OAuth Google (optionnel) |
| `GITHUB_CLIENT_ID` | OAuth GitHub (optionnel) |

---

## Configuration des paiements

### Wave Money
1. Créer un compte marchand Wave
2. Obtenir l'API key dans le dashboard Wave
3. Configurer l'URL de redirection : `https://[votre-domaine]/api/public/wave-webhook`
4. Renseigner `WAVE_API_KEY` et `WAVE_MERCHANT_ID`

### Orange Money & MTN MoMo
Ces intégrations fonctionnent en mode **confirmation manuelle** :
1. Dans l'interface admin, configurer le numéro de réception pour chaque réseau
2. Les dépôts sont en attente jusqu'à validation manuelle par l'admin
3. Les retraits sont traités manuellement via le panneau admin

---

## Configuration OAuth

### Google
1. Créer un projet sur [console.cloud.google.com](https://console.cloud.google.com)
2. Activer "Google Identity" → OAuth 2.0
3. URI de redirection autorisée : `https://[votre-supabase-project].supabase.co/auth/v1/callback`
4. Dans Supabase → Authentication → Providers → Google : renseigner Client ID et Secret
5. Optionnel : renseigner `GOOGLE_CLIENT_ID` pour des fonctionnalités côté client

### GitHub
1. [github.com/settings/developers](https://github.com/settings/developers) → New OAuth App
2. Callback URL : `https://[votre-supabase-project].supabase.co/auth/v1/callback`
3. Dans Supabase → Authentication → Providers → GitHub : renseigner Client ID et Secret

---

## API Sportive

Le fichier `src/lib/sports.ts` est préparé pour une API sportive externe.

Pour activer les données réelles :
1. Choisir un fournisseur (API-Football, SportMonks, Sportsman…)
2. Renseigner `SPORTS_API_KEY` dans `.env`
3. Modifier `src/lib/sports.ts` → remplacer `fetchMockMatches()` par les appels à l'API réelle

---

## Lancement en développement

```bash
# Installer les dépendances
bun install

# Démarrer le serveur de développement
bun run dev
```

L'application sera disponible sur `http://localhost:3000`.

---

## Déploiement

### Pré-requis
- Node.js 18+ ou Bun 1.1+
- Base Supabase configurée

### Build de production
```bash
bun run build
bun run preview   # tester le build localement
```

### Supabase
1. Créer un projet sur [supabase.com](https://supabase.com)
2. Exécuter les scripts de `sql/pending/` dans l'éditeur SQL Supabase, dans l'ordre de `sql/README.md`

### Hébergement recommandé
- **Vercel** : `vercel --prod`
- **Render** : configurer `bun run build` + `bun run start`
- **Railway** : auto-détecté avec `package.json`

---

## Fonctionnalités

| Section | Description |
|---------|-------------|
| **Casino** | 52 jeux : Aviator, Mines, Plinko, Roulette SVG, Hi-Lo cartes, Penalty, Tower, Wheel, Dice, Coin, Slots |
| **Sports** | Paris sur matchs en direct + à venir, combo, cash-out |
| **Daily** | Roue quotidienne + quiz football 200+ questions individualisées |
| **Portefeuille** | Dépôts/retraits Wave, Orange Money, MTN, Moov |
| **Investissement** | Plans à 30/90/180 jours |
| **Admin** | Gestion utilisateurs, dépôts, retraits, settings |

### Règles métier (src/lib/rules.ts)
- Dépôt minimum : **1 000 F**
- Retrait minimum : **5 000 F**
- Confirmation obligatoire : **≥ 6 000 F**
- Quiz payant : mise **300 à 5 000 F**, 5 questions de 10 s, gain multiplié par la côte de chaque bonne réponse (max 50 000 F)
- Batterie : -3 % par partie ; recharge à 100 % dès un dépôt de 500 F, avec tours casino offerts et tours de roue bonus
- Cashback casino : 50–80 % des pertes nettes
- Wagering : x2 les dépôts avant retrait

---


## Déploiement hors lovable.app (Vercel, Railway, VPS)

### Différences avec lovable.app
| Fonctionnalité | Sur lovable.app | Sur hébergeur externe |
|---|---|---|
| Auth Google/Apple | Lovable Cloud Auth | Supabase OAuth natif |
| Auth GitHub | Supabase natif | Supabase natif |
| Assistant IA | Lovable AI Gateway | Anthropic API direct |
| Build config | vite.config.ts | vite.config.standalone.ts |

### Étapes pour déployer en externe

1. **Supabase OAuth** — Dans Supabase → Auth → Providers, activer Google et/ou GitHub et y coller les Client ID + Secret OAuth
2. **Variables d'environnement** à définir sur votre hébergeur :
   ```
   VITE_USE_NATIVE_OAUTH=true
   VITE_SUPABASE_URL=...
   VITE_SUPABASE_PUBLISHABLE_KEY=...
   ANTHROPIC_API_KEY=...     # pour l'assistant IA
   ```
3. **Build** :
   ```bash
   bun run build:standalone
   ```
4. **Base de données** — Exécuter les scripts de `sql/pending/` dans Supabase SQL Editor (ordre dans `sql/README.md`)

## Licence

Propriétaire — usage exclusif Free Gain.


---

## Blocs 2 et 3 (avis, joueurs, crédit admin, frais configurables)

Voir [`docs/BLOCS-2-3-MODIFICATIONS.md`](docs/BLOCS-2-3-MODIFICATIONS.md) : ce qui a été ajouté, la migration `0007` à exécuter
dans Supabase, la configuration des numéros Wave/MTN/Orange et du SMTP, et les limites de sécurité connues.

## v10
- PWA : `public/sw.js`, manifeste complet, écran d'installation (bouton Android, flèche iPhone, cas WhatsApp/Facebook).
- Admin : modifier un code promo, modifier mise/cote d'un coupon en cours (exécuter `SQL-V10.sql`).
- Casino : tuiles allégées, affichage par blocs de 12 jeux.
