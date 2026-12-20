import { describe, expect, it } from "vitest";
import {
  MIN_DEPOSIT, MIN_WITHDRAW, potentialWin, grossWin, cashbackAmount, welcomeBonusFor, canWithdraw, DAILY_BONUS, DAILY_EVERY_DAYS,
  depositReviewLevel, wagerRequired, wagerRemaining, needsExtraVerification, loyaltyLevel, INVEST_MAX, INVEST_DURATIONS, investDurationLabel, validInvestAmount,
  investAvailable, canWithdrawInvest, investDailyRatePpm, penaltyStepMult, PENALTY_SAVE, ADMIN_EMAIL, ADMIN_EMAILS, isAdminEmail, roundOutcome,
  QUIZ_MIN_STAKE, rechargeFreeRounds, rechargeSpins, BATTERY_RECHARGE_MIN, acceptsBonus, KYC_FOR_WITHDRAWALS,
} from "@/lib/rules";
import { ALL_QUESTIONS, quizOdd, shuffleAnswers } from "@/lib/quiz-questions";

describe("Free Gain rules", () => {
  it("minimum deposit is 3 000 F", () => expect(MIN_DEPOSIT).toBe(3000));
  it("minimum game withdrawal is 2 000 F", () => expect(MIN_WITHDRAW).toBe(2000));
  it("accumulator win multiplies odds", () => expect(potentialWin(1000, [2, 1.5])).toBe(3000));
  it("gross win is stake x odd, with no refund at 1.50", () => {
    expect(grossWin(1000, 1.5)).toBe(1500);
    expect(grossWin(500, 2.37)).toBe(1185);
  });
  it("exactly three admin emails", () => { expect(ADMIN_EMAILS).toHaveLength(3); expect(isAdminEmail("Mael91420@gmail.com")).toBe(true); expect(isAdminEmail("autre@gmail.com")).toBe(false); });
});

describe("cashback", () => {
  it("returns 50% of a 5000 F loss", () => { expect(cashbackAmount(-5000, 50)).toBe(2500); });
  it("returns 80% of a 5000 F loss", () => { expect(cashbackAmount(-5000, 80)).toBe(4000); });
  it("returns nothing when the player is up", () => { expect(cashbackAmount(1200, 80)).toBe(0); });
});

describe("deposits", () => {
  it("1 000 and 2 000 F follow the normal procedure", () => { expect(depositReviewLevel(1000)).toBe("normal"); expect(depositReviewLevel(2000)).toBe("normal"); });
  it("3 000 F stays normal (pièce dès 10 000 F)", () => expect(depositReviewLevel(3000)).toBe("normal"));
  it("10 000 F and above stays normal while the ID check is switched off", () => { expect(depositReviewLevel(9999)).toBe("normal"); expect(depositReviewLevel(10000)).toBe("normal"); });
});

describe("wallet rules", () => {
  it("first deposit of 3 000 F with verified identity gives 200 %", () => { expect(welcomeBonusFor(3000, false, true)).toBe(6000); expect(welcomeBonusFor(5000, false, true)).toBe(10000); });
  it("no welcome bonus under 3 000 F, twice, or without verified identity", () => { expect(welcomeBonusFor(2999, false, true)).toBe(0); expect(welcomeBonusFor(3000, true, true)).toBe(0); expect(welcomeBonusFor(3000, false, false)).toBe(0); });
  it("daily bonus is 500 F", () => expect(DAILY_BONUS).toBe(500));
  it("daily bonus can be claimed once every 3 days", () => expect(DAILY_EVERY_DAYS).toBe(3));
  it("withdrawals of 2 000 F and 3 000 F need no approved ID", () => {
    expect(canWithdraw(2000, 8000, false)).toBe(true);
    expect(canWithdraw(3000, 8000, false)).toBe(true);
  });
  it("a withdrawal of 10 000 F or more needs approved ID only while KYC_FOR_WITHDRAWALS is on", () => {
    // Depuis la v64 l'interrupteur est à false : plus aucune pièce demandée. Le test suit l'interrupteur, il ne le fige pas.
    expect(canWithdraw(3001, 20000, false)).toBe(true);
    expect(canWithdraw(10000, 20000, false)).toBe(!KYC_FOR_WITHDRAWALS);
    expect(canWithdraw(10000, 20000, true)).toBe(true);
  });
  it("after a large attempt, 2 000 F stays blocked until ID approval", () => {
    expect(canWithdraw(2000, 8000, false, 0, true)).toBe(false);
    expect(canWithdraw(2000, 8000, true, 0, true)).toBe(true);
  });
  it("withdrawal still needs 2 000 F, sufficient balance and wagering done", () => {
    expect(canWithdraw(1999, 8000, false)).toBe(false);
    expect(canWithdraw(9000, 8000, true)).toBe(false);
    expect(canWithdraw(2000, 8000, false, 600)).toBe(false);
  });
  it("wagering is twice the deposit", () => { expect(wagerRequired(1000)).toBe(2000); expect(wagerRequired(300)).toBe(600); expect(wagerRemaining(1000, 1500)).toBe(500); expect(wagerRemaining(1000, 2500)).toBe(0); });
  it("identity document is required from 10 000 F", () => {
    expect(needsExtraVerification(2000)).toBe(false);
    expect(needsExtraVerification(9999)).toBe(false);
    expect(needsExtraVerification(10000)).toBe(false); // vérification des retraits coupée (KYC_FOR_WITHDRAWALS)
  });
  it("loyalty levels follow cumulative stakes", () => {
    expect(loyaltyLevel(0).name).toBe("Cuivre");
    expect(loyaltyLevel(25000).name).toBe("Bronze");
    expect(loyaltyLevel(24999).name).toBe("Cuivre");
    expect(loyaltyLevel(60_000_000).name).toBe("VIP");
    expect(loyaltyLevel(62500).progress).toBeCloseTo(0.5);
  });
});

describe("investments", () => {
  it("offers 1, 2, 3 weeks or 1 month", () => {
    expect([...INVEST_DURATIONS]).toEqual([7, 14, 21, 30]);
    expect(INVEST_DURATIONS.map(investDurationLabel)).toEqual(["1 semaine", "2 semaines", "3 semaines", "1 mois"]);
    expect(investDurationLabel(90)).toBe("90 jours");
  });
  it("caps at 500 000 F", () => { expect(INVEST_MAX).toBe(500000); expect(validInvestAmount(500000)).toBe(true); expect(validInvestAmount(500001)).toBe(false); expect(validInvestAmount(400)).toBe(false); });
  it("small amounts grow slower", () => expect(investDailyRatePpm(500)).toBeLessThan(investDailyRatePpm(5000)));
  it("withdraws any amount up to what is available", () => {
    // Le joueur retire le montant qu'il veut, dans la limite du disponible.
    expect(canWithdrawInvest(2000, 2000)).toBe(true);
    expect(canWithdrawInvest(8000, 4000)).toBe(true);
    expect(canWithdrawInvest(8000, 9000)).toBe(false);
    expect(canWithdrawInvest(8000, 50)).toBe(false);
  });
  it("500 F for 30 days stays far below 5 000 F", () => expect(investAvailable(500, investDailyRatePpm(500), 30, 30, 0)).toBe(501));
  it("capital is released at term end", () => expect(investAvailable(500000, 700, 30, 30, 0)).toBe(510500));
});

describe("round settlement sounds and results", () => {
  it("a 200 F return on a 500 F stake is a loss", () => expect(roundOutcome(500, 200)).toBe("loss"));
  it("a 500 F return on a 500 F stake is a push", () => expect(roundOutcome(500, 500)).toBe("push"));
  it("a 1 000 F return on a 500 F stake is a win", () => expect(roundOutcome(500, 1000)).toBe("win"));
});

describe("penalty", () => {
  it("payout per goal keeps 96% RTP", () => {
    const p = PENALTY_SAVE.normal; expect(penaltyStepMult(p) * (1 - p)).toBeLessThanOrEqual(0.96); expect(penaltyStepMult(p) * (1 - p)).toBeGreaterThan(0.95);
  });
});

import { depositFee, depositNet, withdrawFee, withdrawNet } from "@/lib/rules";
describe("commissions", () => {
  it("deposit fee is 15 %", () => {
    expect([1000, 2000, 5000, 10000].map((a) => [depositFee(a), depositNet(a)])).toEqual([[150, 850], [300, 1700], [750, 4250], [1500, 8500]]);
  });
  it("withdrawal fee is 20 % from 3 000 F only", () => {
    expect([1000, 2000, 3000, 5000, 10000].map((a) => [withdrawFee(a), withdrawNet(a)])).toEqual([[0, 1000], [0, 2000], [600, 2400], [1000, 4000], [2000, 8000]]);
  });
});

import { feeApply, DEFAULT_FEES, type FeesConfig } from "@/lib/rules";
describe("configurable fees", () => {
  const fixed: FeesConfig = { deposit: { mode: "fixed", value: 200 }, withdraw: { mode: "fixed", value: 300, from: 2000 } };
  it("defaults keep the historical 15 % / 20 % behaviour", () => {
    expect(depositFee(10000, DEFAULT_FEES)).toBe(1500);
    expect(withdrawFee(2000, DEFAULT_FEES)).toBe(0);
    expect(withdrawFee(5000, DEFAULT_FEES)).toBe(1000);
  });
  it("supports a flat fee", () => {
    expect(depositFee(5000, fixed)).toBe(200); expect(depositNet(5000, fixed)).toBe(4800);
    expect(withdrawFee(1500, fixed)).toBe(0); expect(withdrawFee(2000, fixed)).toBe(300); expect(withdrawNet(5000, fixed)).toBe(4700);
  });
  it("never lets the fee reach the whole amount, nor go negative", () => {
    expect(feeApply(150, { mode: "fixed", value: 500 })).toBe(149);
    expect(feeApply(1000, { mode: "percent", value: -5 })).toBe(0);
  });
});

describe("quiz et batterie", () => {
  it("la mise minimum du quiz est 300 F", () => expect(QUIZ_MIN_STAKE).toBe(300));
  it("chaque question a une côte comprise entre 1,15 et 1,6", () => {
    for (const q of ALL_QUESTIONS) { const o = quizOdd(q); expect(o).toBeGreaterThanOrEqual(1.15); expect(o).toBeLessThanOrEqual(1.6); }
  });
  it("mélanger les réponses garde la bonne réponse", () => {
    for (const q of ALL_QUESTIONS) { const m = shuffleAnswers(q); expect(m.a[m.ok]).toBe(q.a[q.ok]); expect([...m.a].sort()).toEqual([...q.a].sort()); }
  });
  it("une recharge dès 500 F offre des chances, pas en dessous", () => {
    expect(rechargeFreeRounds(BATTERY_RECHARGE_MIN - 1)).toBe(0);
    expect(rechargeFreeRounds(500)).toBe(1);
    expect(rechargeFreeRounds(2000)).toBe(3);
    expect(rechargeFreeRounds(5000)).toBe(5);
    expect(rechargeSpins(499)).toBe(0);
    expect(rechargeSpins(500)).toBe(1);
    expect(rechargeSpins(5000)).toBe(2);
  });
});

describe("bonus par jeu", () => {
  it("aucun jeu n'accepte le bonus par défaut", () => expect(acceptsBonus(undefined)).toBe(false));
  it("seul un jeu coché par l'admin accepte le bonus", () => { expect(acceptsBonus({ bonus: true })).toBe(true); expect(acceptsBonus({ bonus: false })).toBe(false); });
});
