import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { verifyUser, supabaseConfigured } from "@/lib/authCheck";
import { rateLimit, clientIp } from "@/lib/rateLimit";
import { maybeEncrypt, decryptString, isEncrypted, needsUpgrade, upgradeValue, encryptionReady } from "@/lib/crypto";

// Transaction rows with merchant and category encrypted at rest (AES-256-GCM).
// Amount and date stay as plain numbers/dates so ordering and maths keep working.
// Reads and writes go through the caller's own session, so Supabase row rules
// still apply exactly as before.
function userClient(req: NextRequest) {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    global: { headers: { Authorization: req.headers.get("authorization") || "" } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

const seal = (v: any) => (typeof v === "string" ? upgradeValue(maybeEncrypt(v)) : v);
const open = (row: any) => row ? { ...row, merchant: typeof row.merchant === "string" ? decryptString(row.merchant) : row.merchant, category: typeof row.category === "string" ? decryptString(row.category) : row.category } : row;

async function guard(req: NextRequest): Promise<{ userId: string } | NextResponse> {
  if (!supabaseConfigured()) return NextResponse.json({ error: "Accounts are not enabled." }, { status: 503 });
  if (!encryptionReady()) return NextResponse.json({ error: "Encryption is not configured on this server." }, { status: 503 });
  const rl = rateLimit("tx:" + clientIp(req), 240, 60 * 1000);
  if (!rl.allowed) return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  const userId = await verifyUser(req);
  if (!userId) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  return { userId };
}

export async function GET(req: NextRequest) {
  const g = await guard(req);
  if (g instanceof NextResponse) return g;
  try {
    const { data, error } = await userClient(req).from("transactions").select("*").eq("user_id", g.userId).order("date", { ascending: false });
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ transactions: (data || []).map(open) });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const g = await guard(req);
  if (g instanceof NextResponse) return g;
  try {
    const body = await req.json();
    const client = userClient(req);

    if (body.action === "insert" && Array.isArray(body.rows)) {
      const rows = body.rows.slice(0, 500).map((r: any) => ({
        merchant: seal(String(r.merchant || "").slice(0, 200)),
        amount: Number(r.amount),
        category: seal(String(r.category || "Uncategorized").slice(0, 60)),
        date: String(r.date),
        user_id: g.userId,
        client_id: r.client_id ? String(r.client_id).slice(0, 64) : null,
      })).filter((r: any) => r.merchant && isFinite(r.amount) && r.date);
      if (!rows.length) return NextResponse.json({ error: "No valid rows." }, { status: 400 });

      const stripClientId = (list: any[]) => list.map(({ client_id, ...rest }: any) => rest);
      const missingClientIdCol = (e: any) => /client_id/i.test(e?.message || "") && /does not exist|could not find|schema cache/i.test(e?.message || "");

      let { data, error } = await client.from("transactions").insert(rows).select();
      if (error && missingClientIdCol(error)) {
        // Live DB before the client_id migration: save without the idempotency key.
        ({ data, error } = await client.from("transactions").insert(stripClientId(rows)).select());
      } else if (error && error.code === "23505") {
        // Idempotent retry: at least one client_id is already saved. Insert the
        // genuinely new rows one by one and return the full set, so a retried
        // save can never create a duplicate.
        const out: any[] = [];
        for (const row of rows) {
          const one = await client.from("transactions").insert(row).select();
          if (!one.error && one.data) { out.push(...one.data); continue; }
          if (one.error && one.error.code === "23505" && row.client_id) {
            const { data: existing } = await client.from("transactions").select("*").eq("user_id", g.userId).eq("client_id", row.client_id).maybeSingle();
            if (existing) { out.push(existing); continue; }
          }
          if (one.error && missingClientIdCol(one.error)) {
            const again = await client.from("transactions").insert(stripClientId([row])).select();
            if (!again.error && again.data) { out.push(...again.data); continue; }
            return NextResponse.json({ error: again.error?.message || "Insert failed." }, { status: 500 });
          }
          return NextResponse.json({ error: one.error?.message || "Insert failed." }, { status: 500 });
        }
        return NextResponse.json({ transactions: out.map(open) });
      }
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ transactions: (data || []).map(open) });
    }

    if (body.action === "update" && body.id && body.patch && typeof body.patch === "object") {
      const patch: any = {};
      if (body.patch.merchant != null) patch.merchant = seal(String(body.patch.merchant).slice(0, 200));
      if (body.patch.category != null) patch.category = seal(String(body.patch.category).slice(0, 60));
      if (body.patch.amount != null) patch.amount = Number(body.patch.amount);
      if (body.patch.date != null) patch.date = String(body.patch.date);
      const { error } = await client.from("transactions").update(patch).eq("id", body.id).eq("user_id", g.userId);
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ ok: true });
    }

    if (body.action === "delete" && body.id) {
      const { error } = await client.from("transactions").delete().eq("id", body.id).eq("user_id", g.userId);
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ ok: true });
    }

    // One-time upgrade pass: encrypt rows written before encryption shipped.
    if (body.action === "encryptExisting") {
      const { data, error } = await client.from("transactions").select("id, merchant, category").eq("user_id", g.userId);
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      let sealedCount = 0;
      for (const row of data || []) {
        if (isEncrypted(row.merchant) && isEncrypted(row.category) && !needsUpgrade(row.merchant) && !needsUpgrade(row.category)) continue;
        await client.from("transactions").update({ merchant: seal(row.merchant), category: seal(row.category) }).eq("id", row.id).eq("user_id", g.userId);
        sealedCount++;
      }
      return NextResponse.json({ ok: true, sealed: sealedCount });
    }

    return NextResponse.json({ error: "Unknown action." }, { status: 400 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
