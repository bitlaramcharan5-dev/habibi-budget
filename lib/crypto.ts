// Server-side encryption for user data at rest.
//
// v2 (new writes): post-quantum hybrid. Every value gets its own fresh key:
//   key = HKDF-SHA256( ML-KEM-768 shared secret || X25519 shared secret )
// and the value is sealed with AES-256-GCM. An attacker needs to break BOTH
// ML-KEM-768 (NIST FIPS 203) and X25519 to recover a key. The server keypairs
// are derived from the DATA_ENCRYPTION_KEY env var (never sent to the browser).
// Format: "v2:" + base64(kemCt[1088] | x25519EphPub[32] | iv[12] | tag[16] | ct)
//
// v1 (legacy): AES-256-GCM with a scrypt-derived key, "v1:" + base64(iv|tag|ct).
// v1 values still decrypt and are upgraded to v2 on the next read or write.
// Values with no prefix are plaintext and returned as-is.
import { scryptSync, randomBytes, createCipheriv, createDecipheriv, createPrivateKey, createPublicKey, generateKeyPairSync, diffieHellman, hkdfSync } from "crypto";
import { ml_kem768 } from "@noble/post-quantum/ml-kem.js";

const PREFIX = "v1:";
const PREFIX2 = "v2:";
const KEM_CT = 1088;

export function encryptionReady(): boolean {
  return (process.env.DATA_ENCRYPTION_KEY || "").length >= 16;
}

function key(): Buffer {
  return scryptSync(process.env.DATA_ENCRYPTION_KEY!, "habibi-data-v1", 32);
}

function encryptV1(plain: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  const ct = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return PREFIX + Buffer.concat([iv, tag, ct]).toString("base64");
}

// Server keypairs, derived once per process from the master secret.
type Keys = { kemPub: Uint8Array; kemSec: Uint8Array; xPriv: any; xPub: any };
let cached: { src: string; keys: Keys } | null = null;
function keys(): Keys {
  const src = process.env.DATA_ENCRYPTION_KEY!;
  if (cached && cached.src === src) return cached.keys;
  const master = scryptSync(src, "habibi-data-v2-pqc", 96);
  const kem = ml_kem768.keygen(new Uint8Array(master.subarray(0, 64)));
  const xSeed = master.subarray(64, 96);
  const xPriv = createPrivateKey({ key: Buffer.concat([Buffer.from("302e020100300506032b656e04220420", "hex"), xSeed]), format: "der", type: "pkcs8" });
  const xPub = createPublicKey(xPriv);
  const k = { kemPub: kem.publicKey, kemSec: kem.secretKey, xPriv, xPub };
  cached = { src, keys: k };
  return k;
}

function derive(ssKem: Uint8Array, ssX: Buffer, ephPub: Buffer): Buffer {
  return Buffer.from(hkdfSync("sha256", Buffer.concat([Buffer.from(ssKem), ssX]), ephPub, "habibi-pqc-hybrid-v2", 32));
}

export function encryptString(plain: string): string {
  const k = keys();
  const { cipherText, sharedSecret } = ml_kem768.encapsulate(k.kemPub);
  const eph = generateKeyPairSync("x25519");
  const ephPub = Buffer.from(eph.publicKey.export({ format: "der", type: "spki" }).subarray(-32));
  const ssX = diffieHellman({ privateKey: eph.privateKey, publicKey: k.xPub });
  const aes = derive(sharedSecret, ssX, ephPub);
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", aes, iv);
  const ct = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return PREFIX2 + Buffer.concat([Buffer.from(cipherText), ephPub, iv, tag, ct]).toString("base64");
}

function decryptV2(stored: string): string {
  const k = keys();
  const raw = Buffer.from(stored.slice(PREFIX2.length), "base64");
  const kemCt = raw.subarray(0, KEM_CT);
  const ephPub = raw.subarray(KEM_CT, KEM_CT + 32);
  const iv = raw.subarray(KEM_CT + 32, KEM_CT + 44);
  const tag = raw.subarray(KEM_CT + 44, KEM_CT + 60);
  const ct = raw.subarray(KEM_CT + 60);
  const ssKem = ml_kem768.decapsulate(new Uint8Array(kemCt), k.kemSec);
  const peer = createPublicKey({ key: Buffer.concat([Buffer.from("302a300506032b656e032100", "hex"), ephPub]), format: "der", type: "spki" });
  const ssX = diffieHellman({ privateKey: k.xPriv, publicKey: peer });
  const decipher = createDecipheriv("aes-256-gcm", derive(ssKem, ssX, ephPub), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ct), decipher.final()]).toString("utf8");
}

export function decryptString(stored: string): string {
  if (typeof stored === "string" && stored.startsWith(PREFIX2)) return decryptV2(stored);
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
  return typeof stored === "string" && (stored.startsWith(PREFIX) || stored.startsWith(PREFIX2));
}

// True for legacy v1 ciphertext that should be re-sealed as post-quantum v2.
export function needsUpgrade(stored: unknown): boolean {
  return typeof stored === "string" && stored.startsWith(PREFIX);
}

// Encrypts only if the value is not already ciphertext (idempotent).
export function maybeEncrypt(plain: string): string {
  return isEncrypted(plain) ? plain : encryptString(plain);
}

// Re-seals v1 values as v2; leaves v2 and plaintext-free values alone.
export function upgradeValue(stored: string): string {
  return needsUpgrade(stored) ? encryptString(decryptString(stored)) : stored;
}

export const __v1 = (p: string) => encryptV1(p);
