import { describe, expect, it } from "vitest";
import { authMessage, cleanOtp, EXISTS_MESSAGE, otpMessage, readPending, savePending, suggestPassword } from "@/lib/auth-flow";

describe("auth-flow", () => {
  it("propose un mot de passe fort et différent à chaque fois", () => {
    const p = suggestPassword();
    expect(p).toHaveLength(14);
    for (const re of [/[A-Z]/, /[a-z]/, /\d/, /[!@#$%*?\-_]/]) expect(p).toMatch(re);
    expect(suggestPassword()).not.toBe(p);
  });
  it("accepte les codes de 6 à 10 chiffres", () => {
    expect(cleanOtp("1234 5678")).toBe("12345678");
    expect(cleanOtp("123456789012")).toBe("1234567890");
  });
  it("traduit les erreurs", () => {
    expect(authMessage({ code: "over_email_send_rate_limit" })).toMatch(/minute/);
    expect(authMessage({ message: "User already registered" })).toBe(EXISTS_MESSAGE);
    expect(otpMessage({ code: "otp_expired" }, Date.now() - 2 * 3600_000)).toMatch(/expiré/);
    expect(otpMessage({ code: "otp_expired" }, Date.now())).toMatch(/refusé/);
  });
  it("garde l'inscription en cours 24 h", () => {
    savePending({ email: "a@b.co", sentAt: Date.now() });
    expect(readPending()?.email).toBe("a@b.co");
    expect(readPending(Date.now() + 25 * 3600_000)).toBeNull();
    savePending(null);
    expect(readPending()).toBeNull();
  });
});
