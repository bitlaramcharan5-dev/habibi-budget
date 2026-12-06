// Run: DATA_ENCRYPTION_KEY=... npx tsx scripts/test-pqc.mts
process.env.DATA_ENCRYPTION_KEY ||= "test-key-for-pqc-check-1234567890";
const c = await import("../lib/crypto.ts");
const assert = (ok: boolean, m: string) => { console.log((ok ? "PASS " : "FAIL ") + m); if (!ok) process.exitCode = 1; };
const msg = JSON.stringify({ goals: [{ n: "Trip", amt: 5000 }], m: "POS Emporio Armani \u2713" });
const v1 = c.encryptString(msg);
assert(v1.startsWith("v1:"), "new writes are v1 (AES-256-GCM only)");
assert(c.decryptString(v1) === msg, "v1 round trip");
assert(c.encryptString(msg) !== v1, "fresh iv per value");
const v2 = c.__encryptV2(msg);
assert(v2.startsWith("v2:") && v2.length > v1.length, "legacy v2 is larger");
assert(c.decryptString(v2) === msg, "existing v2 still decrypts");
assert(c.needsUpgrade(v2) && !c.needsUpgrade(v1), "v2 flagged for re-seal, v1 not");
const dn = c.upgradeValue(v2);
assert(dn.startsWith("v1:") && c.decryptString(dn) === msg, "v2 re-seals to v1 with same plaintext");
assert(c.upgradeValue(v1) === v1, "v1 untouched");
assert(c.decryptString("plain text") === "plain text", "plaintext passthrough");
const bad = "v1:" + Buffer.from(Buffer.from(v1.slice(3), "base64").map((b, i, a) => i === a.length - 1 ? b ^ 1 : b)).toString("base64");
let threw = false; try { c.decryptString(bad); } catch { threw = true; }
assert(threw, "tampered ciphertext rejected");
process.env.DATA_ENCRYPTION_KEY = "a-different-key-0123456789abcdef";
threw = false; try { c.decryptString(v1); } catch { threw = true; }
assert(threw, "wrong master key cannot decrypt");
