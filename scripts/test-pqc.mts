// Run: DATA_ENCRYPTION_KEY=... npx tsx scripts/test-pqc.mts
process.env.DATA_ENCRYPTION_KEY ||= "test-key-for-pqc-check-1234567890";
const c = await import("../lib/crypto.ts");
const assert = (ok: boolean, m: string) => { console.log((ok ? "PASS " : "FAIL ") + m); if (!ok) process.exitCode = 1; };
const msg = JSON.stringify({ goals: [{ n: "Trip", amt: 5000 }], m: "POS Emporio Armani ✓" });
const v2 = c.encryptString(msg);
assert(v2.startsWith("v2:"), "new writes are v2");
assert(c.decryptString(v2) === msg, "v2 round trip");
assert(c.encryptString(msg) !== v2, "fresh key per value (ciphertexts differ)");
const v1 = c.__v1(msg);
assert(c.decryptString(v1) === msg, "legacy v1 still decrypts");
assert(c.needsUpgrade(v1) && !c.needsUpgrade(v2), "v1 flagged for upgrade, v2 not");
const up = c.upgradeValue(v1);
assert(up.startsWith("v2:") && c.decryptString(up) === msg, "v1 upgrades to v2 with same plaintext");
assert(c.upgradeValue(v2) === v2, "v2 untouched by upgrade");
assert(c.decryptString("plain text") === "plain text", "plaintext passthrough");
const bad = "v2:" + Buffer.from(Buffer.from(v2.slice(3), "base64").map((b, i, a) => i === a.length - 1 ? b ^ 1 : b)).toString("base64");
let threw = false; try { c.decryptString(bad); } catch { threw = true; }
assert(threw, "tampered ciphertext rejected");
const t0 = Date.now(); for (let i = 0; i < 200; i++) c.decryptString(c.encryptString(msg)); console.log("INFO 200 enc+dec in", Date.now() - t0, "ms");
process.env.DATA_ENCRYPTION_KEY = "a-different-key-0123456789abcdef";
threw = false; try { c.decryptString(v2); } catch { threw = true; }
assert(threw, "wrong master key cannot decrypt");
