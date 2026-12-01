import { createHmac, randomInt, timingSafeEqual } from "node:crypto";

const BACKUP_CHARSET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"; // Unambiguous alphanumeric characters

export interface StoredBackupCode {
  hash: string;
  used: boolean;
  usedAt?: string;
}

function getBackupSecret(overrideSecret?: string): string {
  const secret =
    overrideSecret ??
    process.env.MFA_BACKUP_SECRET ??
    process.env.SUPABASE_SERVICE_ROLE_KEY ??
    "";
  if (!secret) {
    throw new Error("MFA_BACKUP_SECRET is not configured.");
  }
  return secret;
}

/**
 * Formats a secret key into space-separated groups of 4 (e.g. "K4Q7 M2XD 9PLA 3VRT").
 */
export function formatKey(secret: string): string {
  const clean = secret.toUpperCase().replace(/\s+/g, "");
  const chunks: string[] = [];
  for (let i = 0; i < clean.length; i += 4) {
    chunks.push(clean.slice(i, i + 4));
  }
  return chunks.join(" ");
}

/**
 * Generates 8 backup codes in format XXXX-XXXX (matching Figma screen 4).
 */
export function generateBackupCodes(count = 8): string[] {
  const codes: string[] = [];
  for (let c = 0; c < count; c++) {
    let part1 = "";
    let part2 = "";
    for (let i = 0; i < 4; i++) {
      part1 += BACKUP_CHARSET[randomInt(0, BACKUP_CHARSET.length)];
      part2 += BACKUP_CHARSET[randomInt(0, BACKUP_CHARSET.length)];
    }
    codes.push(`${part1}-${part2}`);
  }
  return codes;
}

/**
 * HMAC-SHA256 hash of a normalized backup code (lowercase, hyphen stripped) using a server secret.
 */
export function hashBackupCode(code: string, secret?: string): string {
  const normalized = code.toLowerCase().replace(/[^a-z0-9]/g, "");
  return createHmac("sha256", getBackupSecret(secret)).update(normalized).digest("hex");
}

/**
 * Verifies and consumes a single-use backup code in constant time.
 */
export function consumeBackupCode(
  codes: StoredBackupCode[],
  candidate: string,
  secret?: string
): { matched: boolean; updatedCodes: StoredBackupCode[] } {
  const normalized = candidate.toLowerCase().replace(/[^a-z0-9]/g, "");
  if (normalized.length !== 8) {
    return { matched: false, updatedCodes: codes };
  }

  const candidateHash = hashBackupCode(normalized, secret);
  const candidateBuf = Buffer.from(candidateHash, "hex");
  let matchedIndex = -1;

  for (let i = 0; i < codes.length; i++) {
    const entry = codes[i];
    if (entry.used || !entry.hash) continue;
    const entryBuf = Buffer.from(entry.hash, "hex");
    if (entryBuf.length === candidateBuf.length && timingSafeEqual(entryBuf, candidateBuf)) {
      matchedIndex = i;
      break;
    }
  }

  if (matchedIndex === -1) {
    return { matched: false, updatedCodes: codes };
  }

  const updatedCodes = codes.map((entry, idx) =>
    idx === matchedIndex ? { ...entry, used: true, usedAt: new Date().toISOString() } : entry
  );
  return { matched: true, updatedCodes };
}
