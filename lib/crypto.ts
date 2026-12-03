// Server-side AES-256-GCM for user data at rest. The key lives only in the
// DATA_ENCRYPTION_KEY env var on the server; it is never sent to the browser.
// Ciphertext format: "v1:" + base64(iv | authTag | ciphertext).
// Values without the v1: prefix are treated as plaintext and returned as-is,
// so data written before encryption shipped keeps working.
import { scryptSync, randomBytes, createCipheriv, createDecipheriv } from "crypto";

const PREFIX = "v1:";

export function encryptionReady(): boolean {
  return (process.env.DATA_ENCRYPTION_KEY || "").length >= 16;
}

function key(): Buffer {
  return scryptSync(process.env.DATA_ENCRYPTION_KEY!, "habibi-data-v1", 32);
}

export function encryptString(plain: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  const ct = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return PREFIX + Buffer.concat([iv, tag, ct]).toString("base64");
}

export function decryptString(stored: string): string {
  if (typeof stored !== "string" || !stored.startsWith(PREFIX)) return stored;
  const raw = Buffer.from(stored.slice(PREFIX.length), "base64");
  const iv = raw.subarray(0, 12);
  const tag = raw.subarray(12, 28);
  const ct = raw.subarray(28);
  const decipher = createDecipheriv("aes-256-gcm", key(), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ct), decipher.final()]).toString("utf8");
}

export function isEncrypted(stored: unknown): boolean {
  return typeof stored === "string" && stored.startsWith(PREFIX);
}

// Encrypts only if the value is not already ciphertext (idempotent).
export function maybeEncrypt(plain: string): string {
  return isEncrypted(plain) ? plain : encryptString(plain);
}
