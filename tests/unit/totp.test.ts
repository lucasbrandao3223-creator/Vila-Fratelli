import { describe, expect, it } from "vitest";
import { base32Decode, base32Encode, totpCode, verifyTotp } from "@/lib/auth/totp";

// Vetores oficiais da RFC 6238 (segredo ASCII "12345678901234567890", SHA-1; aqui com 6 dígitos)
const SECRET = base32Encode(Buffer.from("12345678901234567890"));

describe("código de verificação (TOTP)", () => {
  it("base32 ida e volta", () => expect(base32Decode(SECRET).toString()).toBe("12345678901234567890"));
  it("bate com a RFC 6238", () => {
    expect(totpCode(SECRET, 59_000)).toBe("287082");
    expect(totpCode(SECRET, 1_111_111_109_000)).toBe("081804");
    expect(totpCode(SECRET, 1_234_567_890_000)).toBe("005924");
  });
  it("aceita o código atual e 30 s de diferença; recusa errado", () => {
    const now = 1_700_000_000_000;
    expect(verifyTotp(SECRET, totpCode(SECRET, now), now)).toBe(true);
    expect(verifyTotp(SECRET, totpCode(SECRET, now - 30_000), now)).toBe(true);
    expect(verifyTotp(SECRET, totpCode(SECRET, now - 120_000), now)).toBe(false);
    expect(verifyTotp(SECRET, "000000", now)).toBe(totpCode(SECRET, now) === "000000");
    expect(verifyTotp(SECRET, "12", now)).toBe(false);
  });
});
