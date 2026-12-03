import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { verifyUser, supabaseConfigured } from "@/lib/authCheck";
import { rateLimit, clientIp } from "@/lib/rateLimit";

// Deletes the signed-in user's account and everything stored with it
// (profile metadata holding goals, bills, budgets and chats). The auth user
// row goes away, so the data goes with it. Needs SUPABASE_SERVICE_ROLE_KEY
// set on the server; that key must never ship to the browser.
export async function POST(req: NextRequest) {
  try {
    if (!supabaseConfigured()) {
      return NextResponse.json({ error: "Accounts are not enabled on this server." }, { status: 503 });
    }

    const rl = rateLimit("del:" + clientIp(req), 5, 10 * 60 * 1000);
    if (!rl.allowed) {
      return NextResponse.json({ error: "Too many attempts. Try again later." }, { status: 429 });
    }

    const userId = await verifyUser(req);
    if (!userId) {
      return NextResponse.json({ error: "You need to be signed in to delete your account." }, { status: 401 });
    }

    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
    if (!serviceKey) {
      return NextResponse.json({ error: "Account deletion is not configured on this server yet." }, { status: 503 });
    }

    const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { error } = await admin.auth.admin.deleteUser(userId);
    if (error) {
      return NextResponse.json({ error: "Could not delete the account: " + error.message }, { status: 500 });
    }
    return NextResponse.json({ deleted: true });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
