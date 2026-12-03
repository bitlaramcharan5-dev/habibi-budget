// Client helpers for the encrypted transactions API. Every function returns
// null when the encrypted path is unavailable (no DATA_ENCRYPTION_KEY yet),
// so the caller can fall back to the previous direct Supabase call.
import { supabase, isSupabaseConfigured } from "./supabase";

let apiMode: boolean | null = null;

async function call(body: any, method = "POST"): Promise<any | null> {
  if (!isSupabaseConfigured || apiMode === false) return null;
  try {
    const { data: { session } } = await supabase.auth.getSession();
    const t = session?.access_token;
    if (!t) return null;
    const res = await fetch("/api/transactions", {
      method,
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${t}` },
      body: method === "POST" ? JSON.stringify(body) : undefined,
    });
    if (res.status === 503) { apiMode = false; return null; }
    if (!res.ok) return null;
    apiMode = true;
    return await res.json();
  } catch { return null; }
}

export async function fetchTxs(): Promise<any[] | null> {
  const j = await call(undefined, "GET");
  return j?.transactions ?? null;
}

export async function insertTxs(rows: any[]): Promise<any[] | null> {
  const j = await call({ action: "insert", rows });
  return j?.transactions ?? null;
}

export async function updateTx(id: any, patch: any): Promise<boolean | null> {
  const j = await call({ action: "update", id, patch });
  return j ? !!j.ok : null;
}

export async function deleteTx(id: any): Promise<boolean | null> {
  const j = await call({ action: "delete", id });
  return j ? !!j.ok : null;
}

// One-time upgrade: encrypt rows written before encryption shipped. Fire and forget.
export function encryptExistingTxs(): void {
  call({ action: "encryptExisting" }).catch(() => {});
}
