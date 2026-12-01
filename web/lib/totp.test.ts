import { describe, expect, it } from "vitest";
import {
  consumeBackupCode,
  formatKey,
  generateBackupCodes,
  hashBackupCode,
} from "./totp";

const TEST_SECRET = "test-mfa-backup-secret-value";

describe("Two-Step Auth helpers (Task M2, Figma 3 & 4)", () => {
  describe("formatKey", () => {
    it("formats secret into space-separated groups of 4 matching Figma screen 3", () => {
      const secret = "K4Q7M2XD9PLA3VRT";
      expect(formatKey(secret)).toBe("K4Q7 M2XD 9PLA 3VRT");
    });
  });

  describe("Backup codes generation and HMAC hashing", () => {
    it("generates 8 backup codes matching format XXXX-XXXX (Figma screen 4)", () => {
      const codes = generateBackupCodes(8);
      expect(codes).toHaveLength(8);
      for (const code of codes) {
        expect(code).toMatch(/^[2-9A-HJ-NP-Z]{4}-[2-9A-HJ-NP-Z]{4}$/);
      }
    });

    it("hashes backup codes with HMAC-SHA256 in normalized lowercase without hyphens", () => {
      const h1 = hashBackupCode("7H2K-9QXD", TEST_SECRET);
      const h2 = hashBackupCode("7h2k9qxd", TEST_SECRET);
      const hOtherSecret = hashBackupCode("7H2K-9QXD", "different-secret");
      expect(h1).toBe(h2);
      expect(h1).not.toBe(hOtherSecret);
      expect(h1).toMatch(/^[0-9a-f]{64}$/);
    });

    it("enforces single-use consumption of backup codes", () => {
      const stored = [
        { hash: hashBackupCode("7H2K-9QXD", TEST_SECRET), used: false },
        { hash: hashBackupCode("M4TW-3RLC", TEST_SECRET), used: false },
      ];

      const first = consumeBackupCode(stored, "7h2k9qxd", TEST_SECRET);
      expect(first.matched).toBe(true);
      expect(first.updatedCodes[0].used).toBe(true);
      expect(first.updatedCodes[1].used).toBe(false);

      // Reusing the same code fails
      const second = consumeBackupCode(first.updatedCodes, "7H2K-9QXD", TEST_SECRET);
      expect(second.matched).toBe(false);

      // Wrong code fails
      const wrong = consumeBackupCode(first.updatedCodes, "XXXX-YYYY", TEST_SECRET);
      expect(wrong.matched).toBe(false);
    });
  });
});
