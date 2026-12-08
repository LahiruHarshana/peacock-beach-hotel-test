import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

export function generatePasswordResetToken() {
  const raw = randomBytes(32).toString("base64url");
  return { raw, hash: hashPasswordResetToken(raw) };
}

export function hashPasswordResetToken(raw: string) {
  return createHash("sha256").update(raw, "utf8").digest("hex");
}

export function verifyPasswordResetToken(raw: string, hash: string) {
  const computed = hashPasswordResetToken(raw);
  try {
    return timingSafeEqual(Buffer.from(computed, "hex"), Buffer.from(hash, "hex"));
  } catch {
    return false;
  }
}