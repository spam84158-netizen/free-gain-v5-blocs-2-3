// Business rules from the Free Gain specification (chapter 7.1 starting values).
export const MIN_DEPOSIT = 3000;
/** Withdrawal minimum: 2 000 F. */
export const MIN_WITHDRAW = 2000;
/** Withdrawals at or above this amount require an explicit confirmation step. */
export const CONFIRM_WITHDRAW_ABOVE = 6000;
/** The only administrator account; enforced server-side by public.is_admin(). */
export const ADMIN_EMAILS = ["mael91420@gmail.com", "spam84158@gmail.com", "yureijianyu@gmail.com"] as const;
export const ADMIN_EMAIL = "yureijianyu@gmail.com";
export const isAdminEmail = (e?: string | null) => !!e && (ADMIN_EMAILS as readonly string[]).includes(e.toLowerCase());
/** Daily login bonus, claimable once per calendar day (enforced server-side by claim_daily). */
export const DAILY_BONUS = 500;
/** Le bonus se récupère une seule fois tous les 3 jours (contrôlé par la base, SQL 007). */
export const DAILY_EVERY_DAYS = 3;
/** Bonus du 1er dépôt : 200 % du montant (le triple au total avec le dépôt), crédité sur le solde bonus (SQL 019). */
export const WELCOME_RATE = 2;
export const WELCOME_PERCENT = 200;
/** Le bonus demande un 1er dépôt d'au moins 3 000 F. */
export const WELCOME_MIN_DEPOSIT = 3000;
/** Bonus du 1er dépôt : 200 % du montant, dès 3 000 F, compte vérifié (pièce d'identité approuvée) uniquement.
 *  Le bonus se joue sur les jeux « bonus » du casino ; il n'est pas retirable directement. */
export const welcomeBonusFor = (amount: number, alreadyGot: boolean, kycApproved = false) => (!alreadyGot && kycApproved && amount >= WELCOME_MIN_DEPOSIT ? Math.floor(amount * WELCOME_RATE) : 0);
export const canWithdraw = (amount: number, balance: number, kycApproved: boolean, wagerLeft = 0, verificationRequired = false) =>
  (kycApproved || (!verificationRequired && !needsExtraVerification(amount))) && wagerLeft <= 0 && amount >= MIN_WITHDRAW && amount <= balance;
/** Le solde bonus ne se joue au casino que sur les jeux que l'admin a cochés (réglage « games » → bonus). */
export const acceptsBonus = (cfg?: { bonus?: boolean }) => cfg?.bonus === true;
export const MIN_STAKE = 100;
export const REFERRAL_REWARD = 1000;
export const totalOdd = (odds: number[]) => odds.reduce((a, b) => a * b, 1);
export const potentialWin = (stake: number, odds: number[]) => Math.floor(stake * totalOdd(odds));
/** Cash-out : jamais plus de 98 % de la mise (avant : jusqu'à la moitié du gain potentiel, bien trop élevé).
 *  Pour changer le taux, modifier CASHOUT_RATE. */
export const CASHOUT_RATE = 0.98;
export const cashoutValue = (stake: number, odd: number, progress: number) =>
  Math.floor(Math.min(stake * CASHOUT_RATE, stake * (1 + (odd - 1) * Math.min(1, Math.max(0, progress))) * 0.93));
/** Gross win = stake x odd, in whole FCFA. No automatic refund at any odd. */
export const grossWin = (stake: number, odd: number) => Math.floor(stake * odd);
/** A payout below the stake is a loss even when part of the stake comes back. */
export const roundOutcome = (stake: number, payout: number): "win" | "loss" | "push" => payout > stake ? "win" : payout < stake ? "loss" : "push";

/** Deposit review level, mirrors deposit_before_insert(). */
export type ReviewLevel = "normal" | "extra" | "enhanced";
export const depositReviewLevel = (amount: number): ReviewLevel => (!KYC_FOR_WITHDRAWALS || amount < KYC_FROM ? "normal" : "enhanced");

/** Wagering requirement: deposited funds must be staked WAGER_MULTIPLIER times before withdrawal. */
export const WAGER_MULTIPLIER = 2;
export const wagerRequired = (deposited: number) => deposited * WAGER_MULTIPLIER;
export const wagerRemaining = (deposited: number, wagered: number) => Math.max(0, wagerRequired(deposited) - wagered);

/** TEMPORAIRE : aucune pièce d'identité n'est demandée pour déposer ni retirer. Remettre à true pour la réactiver (avec SQL 004). */
export const KYC_FOR_WITHDRAWALS = false;
/** La pièce d'identité reste OBLIGATOIRE pour recevoir le bonus de bienvenue de 200 %. */
export const KYC_FOR_BONUS = true;
/** Seuil de la vérification des retraits quand elle est active. */
export const KYC_FROM = 10_000;
export const EXTRA_VERIFICATION_ABOVE = KYC_FROM;
export const needsExtraVerification = (amount: number) => KYC_FOR_WITHDRAWALS && amount >= KYC_FROM;

/** Niveaux de fidélité (style 1xBet) : progression sur le total cumulé des mises, en F CFA. */
export const LOYALTY_LEVELS = [
  { name: "Cuivre", from: 0 }, { name: "Bronze", from: 25_000 }, { name: "Argent", from: 100_000 }, { name: "Or", from: 500_000 },
  { name: "Rubis", from: 2_000_000 }, { name: "Saphir", from: 5_000_000 }, { name: "Diamant", from: 15_000_000 }, { name: "VIP", from: 50_000_000 },
] as const;
export const loyaltyLevel = (totalStaked: number) => {
  const t = Math.max(0, totalStaked);
  let i = 0;
  while (i + 1 < LOYALTY_LEVELS.length && t >= LOYALTY_LEVELS[i + 1]!.from) i++;
  const cur = LOYALTY_LEVELS[i]!, next = LOYALTY_LEVELS[i + 1] ?? null;
  const progress = next ? Math.min(1, (t - cur.from) / (next.from - cur.from)) : 1;
  return { index: i, name: cur.name, next: next?.name ?? null, nextFrom: next?.from ?? null, remaining: next ? next.from - t : 0, progress };
};

/** Investments: 500 F to 500 000 F each; withdraw any amount from 100 F up to what is available. Rates are indicative, never guaranteed. */
export const INVEST_MIN = 500;
export const INVEST_MAX = 500_000;
export const INVEST_WITHDRAW_MIN = 100;
/** Durées proposées : 1, 2 ou 3 semaines, ou 1 mois (en jours). Les anciens placements de 90 / 180 jours restent valables. */
export const INVEST_DURATIONS = [7, 14, 21, 30] as const;
export type InvestDuration = (typeof INVEST_DURATIONS)[number];
export const INVEST_DEFAULT_DURATION: InvestDuration = 30;
export const investDurationLabel = (days: number) =>
  days === 30 ? "1 mois" : days % 7 === 0 && days <= 21 ? `${days / 7} semaine${days > 7 ? "s" : ""}` : `${days} jours`;
/** Indicative daily rate in parts per million, mirrors public.invest_rate_ppm(). */
export const investDailyRatePpm = (amount: number) => (amount < 1000 ? 100 : amount < 5000 ? 200 : amount < 50_000 ? 400 : amount < 500_000 ? 600 : 700);
export const validInvestAmount = (amount: number) => Number.isInteger(amount) && amount >= INVEST_MIN && amount <= INVEST_MAX;
/** Accrued return after elapsed days (capped at duration). */
export const investAccrued = (amount: number, ratePpm: number, days: number, duration: number) =>
  Math.floor((amount * ratePpm / 1_000_000) * Math.min(Math.max(0, days), duration));
/** Withdrawable now: accrued returns, plus the capital once the term ends, minus what was already withdrawn. */
export const investAvailable = (amount: number, ratePpm: number, days: number, duration: number, withdrawn: number) =>
  Math.max(0, investAccrued(amount, ratePpm, days, duration) + (days >= duration ? amount : 0) - withdrawn);
export const canWithdrawInvest = (available: number, request: number) => Number.isInteger(request) && request >= INVEST_WITHDRAW_MIN && request <= available;

/** Penalty: keeper save probability per difficulty; payout per goal keeps the announced RTP. */
export const PENALTY_SAVE: Record<"easy" | "normal" | "hard", number> = { easy: 0.2, normal: 0.28, hard: 0.36 };
export const PENALTY_RTP = 0.96;
export const penaltyStepMult = (save: number) => Math.floor((PENALTY_RTP / (1 - save)) * 100) / 100;

/** Casino cashback: share of net losses (stakes minus wins) returned as bonus. rate is a percentage (50 = 50 %). */
export const cashbackAmount = (net: number, rate: number) => (net < 0 ? Math.floor(-net * rate / 100) : 0);
/** Daily free wheel prizes (F CFA, bonus balance). */
export const DAILY_PRIZES = [50, 100, 150, 200, 300, 500, 1000, 100] as const;
/** Quiz foot (payant) : mise minimum 300 F, 5 questions de 10 s, chaque bonne réponse multiplie le gain par la côte de la question. */
export const QUIZ_MIN_STAKE = 300;
export const QUIZ_MAX_STAKE = 5000;
export const QUIZ_MAX_PAYOUT = 50_000;
export const QUIZ_SECONDS = 10;
export const QUIZ_QUESTIONS = 5;

/** Batterie : une recharge (dépôt d'au moins BATTERY_RECHARGE_MIN) la remet à 100 % et offre des tours casino + des tours de roue ("chances"). */
export const BATTERY_RECHARGE_MIN = 500;
export const BATTERY_DRAIN = 3;
/** Tours casino offerts (mise prise en charge par la maison, plafonnée à FREE_ROUND_MAX_STAKE F) selon le dépôt. */
export const FREE_ROUND_MAX_STAKE = 500;
export const rechargeFreeRounds = (deposit: number) => (deposit >= 5000 ? 5 : deposit >= 2000 ? 3 : deposit >= BATTERY_RECHARGE_MIN ? 1 : 0);
/** Tours de roue bonus ("chances") offerts selon le dépôt. */
export const rechargeSpins = (deposit: number) => (deposit >= 5000 ? 2 : deposit >= BATTERY_RECHARGE_MIN ? 1 : 0);

/** Fee configuration (admin setting "fees"). mode "percent" = % of the amount, "fixed" = flat F CFA. Mirrors public.fee_apply(). */
export type FeeRule = { mode: "percent" | "fixed"; value: number };
export type FeesConfig = { deposit: FeeRule; withdraw: FeeRule & { from: number } };
export const DEPOSIT_FEE_RATE = 0.15;
export const WITHDRAW_FEE_RATE = 0.2;
export const WITHDRAW_FEE_FROM = 3000;
/** Defaults = the historical behaviour: deposit 15 %, withdrawal 20 % from 3 000 F. */
export const DEFAULT_FEES: FeesConfig = { deposit: { mode: "percent", value: DEPOSIT_FEE_RATE * 100 }, withdraw: { mode: "percent", value: WITHDRAW_FEE_RATE * 100, from: WITHDRAW_FEE_FROM } };
/** Fee for an amount; never negative and always leaves at least 1 F net. */
export const feeApply = (amount: number, rule: FeeRule) => {
  const raw = rule.mode === "fixed" ? Math.floor(rule.value) : Math.floor((amount * rule.value) / 100);
  return Math.min(Math.max(amount - 1, 0), Math.max(0, raw));
};
/** Deposit commission, mirrors public.deposit_fee() (configurable in the admin). */
export const depositFee = (amount: number, cfg: FeesConfig = DEFAULT_FEES) => feeApply(amount, cfg.deposit);
export const depositNet = (amount: number, cfg: FeesConfig = DEFAULT_FEES) => amount - depositFee(amount, cfg);
/** Withdrawal commission from `cfg.withdraw.from` F, none below; mirrors public.withdraw_fee(). */
export const withdrawFee = (amount: number, cfg: FeesConfig = DEFAULT_FEES) => (amount >= cfg.withdraw.from ? feeApply(amount, cfg.withdraw) : 0);
export const withdrawNet = (amount: number, cfg: FeesConfig = DEFAULT_FEES) => amount - withdrawFee(amount, cfg);

/** Gain acquis en continu, sans arrondi (pour l'affichage qui avance chaque seconde). */
export const investAccruedExact = (amount: number, ratePpm: number, days: number, duration: number) =>
  (amount * ratePpm / 1_000_000) * Math.min(Math.max(0, days), duration);
/** Gain réel par seconde pour un taux journalier donné. */
export const investPerSecond = (amount: number, ratePpm: number) => (amount * ratePpm / 1_000_000) / 86_400;
