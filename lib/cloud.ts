// Per-user persistence for goals, bills, budgets and chats. Stored in the signed-in
// user's own Supabase auth profile (user_metadata), encrypted server-side
// (AES-256-GCM) through /api/data when the server has a DATA_ENCRYPTION_KEY.
// If the key is not set yet, falls back to the previous direct plaintext write,
// so the app keeps working and upgrades itself once the key exists.
import { supabase, isSupabaseConfigured } from "./supabase";
import type { Goal, Budget } from "./extras";
import type { Bill } from "./finance";

export interface CloudData { goals?: Goal[]; bills?: Bill[]; budgets?: Budget[]; budgetsNext?: Budget[]; budgetMonth?: string; chats?: import("./extras").ChatConvo[] }
const KEY = "habibi_data";

// null = not tried yet, true = encrypted API path, false = legacy direct path
let apiMode: boolean | null = null;

async function accessToken(): Promise<string | null> {
  try {
    const { data: { session } } = await supabase.auth.getSession();
    return session?.access_token || null;
  } catch { return null; }
}

const readDirect = (user: any): CloudData => {
  const raw = user?.user_metadata?.[KEY];
  if (raw && typeof raw === "object") return raw as CloudData;
  return {}; // encrypted strings can only be opened by the server API
};

export async function readCloud(user?: any): Promise<CloudData> {
  if (!isSupabaseConfigured) return {};
  if (apiMode !== false) {
    try {
      const t = await accessToken();
      if (t) {
        const res = await fetch("/api/data", { headers: { Authorization: `Bearer ${t}` } });
        if (res.ok) {
          apiMode = true;
          const j = await res.json();
          // Legacy plaintext found: re-save through the API so it becomes ciphertext.
          if (j && j.encrypted === false && j.data && Object.keys(j.data).length) writeCloud({}).catch(() => {});
          return (j?.data as CloudData) || {};
        }
        if (res.status === 503) apiMode = false;
      }
    } catch {}
  }
  try {
    const { data: { user: u } } = await supabase.auth.getUser();
    return readDirect(u || user);
  } catch { return readDirect(user); }
}

export async function writeCloud(patch: CloudData): Promise<boolean> {
  if (!isSupabaseConfigured) return false;
  if (apiMode !== false) {
    let unavailable = false;
    try {
      const t = await accessToken();
      if (t) {
        const res = await fetch("/api/data", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${t}` },
          body: JSON.stringify(patch),
        });
        if (res.ok) { apiMode = true; return true; }
        if (res.status === 503) { apiMode = false; unavailable = true; }
      }
    } catch {}
    // Any failure other than a confirmed "encryption unavailable" (503): do NOT
    // fall through to a plaintext write. Report failure and keep the data local
    // until the encrypted write succeeds.
    if (!unavailable) return false;
  }
  try {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return false;
    const { error } = await supabase.auth.updateUser({ data: { [KEY]: { ...readDirect(user), ...patch } } });
    return !error;
  } catch { return false; }
}
