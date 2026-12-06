import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { verifyUser, supabaseConfigured } from "@/lib/authCheck";
import { rateLimit, clientIp } from "@/lib/rateLimit";
import { encryptString, decryptString, isEncrypted, needsUpgrade, encryptionReady } from "@/lib/crypto";

const KEY = "habibi_data";

// Cloud store for goals, bills, budgets and chats. The JSON blob is encrypted
// server-side with AES-256-GCM before it is written to the user's Supabase
// profile, so the database only ever holds ciphertext.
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
    const raw = user.user_metadata?.[KEY];
    if (raw == null) return NextResponse.json({ data: {}, encrypted: false });
    if (typeof raw === "string") {
      try {
        const plain = decryptString(raw);
        // Upgrade legacy v1 (AES only) to the post-quantum hybrid v2 on first read.
        if (needsUpgrade(raw)) {
          try { await adminClient().auth.admin.updateUserById(user.id, { user_metadata: { [KEY]: encryptString(plain) } }); } catch {}
        }
        return NextResponse.json({ data: JSON.parse(plain), encrypted: isEncrypted(raw) });
      } catch {
        return NextResponse.json({ data: {}, encrypted: isEncrypted(raw) });
      }
    }
    // Legacy plaintext object written before encryption shipped.
    return NextResponse.json({ data: raw, encrypted: false });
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

    const client = userClient(req);
    const { data: { user } } = await client.auth.getUser();
    const raw = user?.user_metadata?.[KEY];
    const targetId = user?.id || userId;
    let current: any = {};
    if (typeof raw === "string") { try { current = JSON.parse(decryptString(raw)); } catch { current = {}; } }
    else if (raw && typeof raw === "object") current = raw;

    const merged = { ...current, ...patch };
    const sealed = encryptString(JSON.stringify(merged));
    const { error } = await adminClient().auth.admin.updateUserById(targetId, { user_metadata: { [KEY]: sealed } });
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
