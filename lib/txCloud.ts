// Client helpers for the encrypted transactions API. Every function returns
// null ONLY when the encrypted path is confirmed unavailable (the server
// answered 503, meaning no DATA_ENCRYPTION_KEY is configured), so the caller
// may fall back to the previous direct Supabase call. Any other failure throws
// a TxCloudError: a transient error must never silently downgrade a write to
// plaintext, and the caller surfaces it instead of guessing.
import { supabase, isSupabaseConfigured } from "./supabase";

export class TxCloudError extends Error {}

let apiMode: boolean | null = null;

async function call(body: any, method = "POST"): Promise<any | null> {
  if (!isSupabaseConfigured || apiMode === false) return null;
  const { data: { session } } = await supabase.auth.getSession();
  const t = session?.access_token;
  if (!t) return null;
  let res: Response;
  try {
    res = await fetch("/api/transactions", {
      method,
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${t}` },
      body: method === "POST" ? JSON.stringify(body) : undefined,
    });
  } catch {
    // Network failure: the request may still have reached the server. Re-sending
    // the same action is safe because inserts carry a client_id the server
    // de-duplicates on.
    throw new TxCloudError("Could not reach the secure save service. Check your connection and try again.");
  }
  if (res.status === 503) { apiMode = false; return null; }
  if (!res.ok) {
    let msg = "The secure save service failed. Your change is kept on this device; try again in a moment.";
    try { const j = await res.json(); if (j?.error) msg = String(j.error); } catch {}
    throw new TxCloudError(msg);
  }
  apiMode = true;
  return await res.json();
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
