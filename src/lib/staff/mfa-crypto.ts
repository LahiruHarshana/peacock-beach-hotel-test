import "server-only";
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

const ALGO = "aes-256-gcm";
const IV_BYTES = 12;

function deriveMfaKey(): Buffer {
  const explicit = process.env.STAFF_MFA_ENCRYPTION_KEY?.trim();
  if (explicit) {
    const buf = Buffer.from(explicit, "base64");
    if (buf.length !== 32) {
      throw new Error("STAFF_MFA_ENCRYPTION_KEY must be 32 bytes base64-encoded.");
    }
    return buf;
  }
  if (process.env.NODE_ENV === "production" || process.env.PEACOCK_ENV === "production") {
    throw new Error("STAFF_MFA_ENCRYPTION_KEY is required in production.");
  }
  const authSecret = process.env.AUTH_SECRET ?? "development-only-mfa-key-material";
  return createHash("sha256").update(authSecret, "utf8").digest();
}

export function encryptMfaSecret(plain: string): string {
  const key = deriveMfaKey();
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv(ALGO, key, iv);
  const ciphertext = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, ciphertext]).toString("base64");
}

export function decryptMfaSecret(payload: string): string {
  const key = deriveMfaKey();
  const buf = Buffer.from(payload, "base64");
  const iv = buf.subarray(0, IV_BYTES);
  const tag = buf.subarray(IV_BYTES, IV_BYTES + 16);
  const ciphertext = buf.subarray(IV_BYTES + 16);
  const decipher = createDecipheriv(ALGO, key, iv);
  decipher.setAuthTag(tag);
  return decipher.update(ciphertext).toString("utf8") + decipher.final("utf8");
}

export function hashRecoveryCode(code: string): string {
  return createHash("sha256").update(code.trim().toUpperCase(), "utf8").digest("hex");
}