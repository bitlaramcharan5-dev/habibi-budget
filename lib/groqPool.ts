import { Groq } from "groq-sdk";

// Several free Groq keys (one per Google account). When a key hits its rate or daily limit, move to the next one.
// Keys come from GROQ_API_KEY, GROQ_API_KEY_2 ... GROQ_API_KEY_9, and an optional comma list in GROQ_API_KEYS.
export function groqKeys(): string[] {
  const env = process.env;
  const list: string[] = [env.GROQ_API_KEY || ""];
  for (let i = 2; i <= 9; i++) list.push(env[`GROQ_API_KEY_${i}`] || "");
  list.push(...(env.GROQ_API_KEYS || "").split(","));
  return Array.from(new Set(list.map(k => k.trim()).filter(Boolean)));
}

export function hasGroqKey(): boolean {
  return groqKeys().length > 0;
}

const coolUntil = new Map<string, number>(); // key -> ms timestamp until which we skip it
let cursor = 0;

function msToNextUtcMidnight(): number {
  const n = new Date();
  return Date.UTC(n.getUTCFullYear(), n.getUTCMonth(), n.getUTCDate() + 1) - n.getTime();
}

function cooldownFor(e: any): number {
  const msg = String(e?.message || e?.error?.message || "").toLowerCase();
  const retry = Number(e?.headers?.["retry-after"] ?? e?.headers?.get?.("retry-after"));
  if (/per day|tpd|rpd|daily/.test(msg)) return Math.min(msToNextUtcMidnight(), 24 * 3600 * 1000);
  if (Number.isFinite(retry) && retry > 0) return Math.min(retry * 1000 + 500, 15 * 60 * 1000);
  return 60 * 1000;
}

function isQuotaError(e: any): boolean {
  const s = Number(e?.status);
  return s === 429 || s === 401 || s === 403 || /rate limit|quota|too many requests|invalid api key/i.test(String(e?.message || ""));
}

// Same call as groq.chat.completions.create, rotating across keys on quota/rate-limit errors.
export async function groqCreate(args: any, timeout?: number): Promise<any> {
  const keys = groqKeys();
  if (!keys.length) throw new Error("No Groq API key is configured.");
  const now = Date.now();
  const order: string[] = [];
  for (let i = 0; i < keys.length; i++) order.push(keys[(cursor + i) % keys.length]);
  const usable = order.filter(k => (coolUntil.get(k) || 0) <= now);
  const tryList = usable.length ? usable : order; // all cooling: try them anyway, soonest recovery wins
  let lastErr: any = null;
  for (const k of tryList) {
    try {
      const client = new Groq(timeout ? ({ apiKey: k, timeout } as any) : { apiKey: k });
      const out = await client.chat.completions.create(args);
      cursor = keys.indexOf(k); // stay on the key that works
      return out;
    } catch (e: any) {
      lastErr = e;
      if (!isQuotaError(e)) throw e;
      coolUntil.set(k, Date.now() + cooldownFor(e));
      console.warn(`groq key #${keys.indexOf(k) + 1} limited (${e?.status || "?"}), rotating`);
    }
  }
  throw lastErr;
}
