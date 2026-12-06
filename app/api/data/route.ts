import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { verifyUser, supabaseConfigured } from "@/lib/authCheck";
import { rateLimit, clientIp } from "@/lib/rateLimit";
import { encryptString, decryptString, isEncrypted, needsUpgrade, encryptionReady } from "@/lib/crypto";

const KEY = "habibi_data";

// Cloud store for goals, bills, budgets and chats. The JSON blob is encrypted
// server-side with AES-256-GCM and stored in the habibi_user_data table (one row
// per user, service role only). It used to live in the login token's
// user_metadata, which grew past the request header limit (HTTP 431). Old data
// there is copied into the table on first read or write, verified, then removed
// from the token. If the table is missing, the old location is used unchanged.
function userClient(req: NextRequest) {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    global: { headers: { Authorization: req.headers.get("authorization") || "" } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

// Writes go through the service role: a per-request anon client has no stored
// session, so auth.updateUser fails with "Auth session missing!" on it.
function adminClient() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

const TABLE = "habibi_user_data";

// Returns the sealed blob and where it came from. "table" = new store,
// "meta" = legacy user_metadata, "none" = nothing saved yet, "notable" = table missing.
async function loadSealed(user: any): Promise<{ raw: any; from: "table" | "meta" | "none" | "notable" }> {
  const { data, error } = await adminClient().from(TABLE).select("data").eq("user_id", user.id).maybeSingle();
  if (error) {
    const missing = error.code === "42P01" || error.code === "PGRST205" || /does not exist|schema cache/i.test(error.message || "");
    if (missing) return { raw: user.user_metadata?.[KEY] ?? null, from: "notable" };
    throw new Error(error.message);
  }
  if (data?.data != null) return { raw: data.data, from: "table" };
  const meta = user.user_metadata?.[KEY];
  return meta != null && meta !== "" ? { raw: meta, from: "meta" } : { raw: null, from: "none" };
}

// Writes the sealed blob to the table, reads it back and checks it decrypts to the
// same plaintext, and only then clears the legacy copy in user_metadata.
async function saveSealed(user: any, plain: string, from: string): Promise<void> {
  const sealed = encryptString(plain);
  const admin = adminClient();
  if (from === "notable") {
    const { error } = await admin.auth.admin.updateUserById(user.id, { user_metadata: { [KEY]: sealed } });
    if (error) throw new Error(error.message);
    return;
  }
  const { error } = await admin.from(TABLE).upsert({ user_id: user.id, data: sealed, updated_at: new Date().toISOString() }, { onConflict: "user_id" });
  if (error) throw new Error(error.message);
  const { data: back, error: e2 } = await admin.from(TABLE).select("data").eq("user_id", user.id).maybeSingle();
  if (e2 || !back || decryptString(back.data) !== plain) throw new Error("Could not verify the saved data.");
  await clearMeta(user);
}

// Empties the legacy copy in the login token (an empty string, because null does not remove the key).
async function clearMeta(user: any): Promise<void> {
  const v = user.user_metadata?.[KEY];
  if (v == null || v === "") return;
  try { await adminClient().auth.admin.updateUserById(user.id, { user_metadata: { [KEY]: "" } }); } catch {}
}

const parseRaw = (raw: any): any => {
  if (raw == null) return {};
  if (typeof raw === "string") return JSON.parse(decryptString(raw));
  return raw; // legacy plaintext object
};

export async function GET(req: NextRequest) {
  try {
    if (!supabaseConfigured()) return NextResponse.json({ error: "Accounts are not enabled." }, { status: 503 });
    if (!encryptionReady()) return NextResponse.json({ error: "Encryption is not configured on this server." }, { status: 503 });
    const rl = rateLimit("data:r:" + clientIp(req), 120, 60 * 1000);
    if (!rl.allowed) return NextResponse.json({ error: "Too many requests." }, { status: 429 });
    const userId = await verifyUser(req);
    if (!userId) return NextResponse.json({ error: "Sign in required." }, { status: 401 });

    const { data: { user }, error } = await userClient(req).auth.getUser();
    if (error || !user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
    const { raw, from } = await loadSealed(user);
    if (raw == null) return NextResponse.json({ data: {}, encrypted: false });
    let data: any;
    try { data = parseRaw(raw); } catch { return NextResponse.json({ data: {}, encrypted: isEncrypted(raw) }); }
    // Move legacy or v2 data to the table / smaller v1 format. Failure never blocks the read.
    if (from === "meta" || (from === "table" && needsUpgrade(raw)) || (from === "notable" && needsUpgrade(raw))) {
      try { await saveSealed(user, JSON.stringify(data), from); } catch {}
    } else if (from === "table") {
      // Data is already in the table (verified when it was written): drop any leftover token copy.
      await clearMeta(user);
    }
    return NextResponse.json({ data, encrypted: isEncrypted(raw) });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    if (!supabaseConfigured()) return NextResponse.json({ error: "Accounts are not enabled." }, { status: 503 });
    if (!encryptionReady()) return NextResponse.json({ error: "Encryption is not configured on this server." }, { status: 503 });
    const rl = rateLimit("data:w:" + clientIp(req), 120, 60 * 1000);
    if (!rl.allowed) return NextResponse.json({ error: "Too many requests." }, { status: 429 });
    const userId = await verifyUser(req);
    if (!userId) return NextResponse.json({ error: "Sign in required." }, { status: 401 });

    const patch = await req.json();
    if (!patch || typeof patch !== "object" || Array.isArray(patch)) {
      return NextResponse.json({ error: "A JSON object is required." }, { status: 400 });
    }
    if (JSON.stringify(patch).length > 400000) {
      return NextResponse.json({ error: "Data is too large." }, { status: 413 });
    }

    const { data: { user } } = await userClient(req).auth.getUser();
    if (!user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
    const { raw, from } = await loadSealed(user);
    let current: any = {};
    try { current = parseRaw(raw); } catch { current = {}; }
    await saveSealed(user, JSON.stringify({ ...current, ...patch }), from);
    return NextResponse.json({ ok: true });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
