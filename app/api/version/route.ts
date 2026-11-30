import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

// Also wakes the free Render server, so the first real request is not a cold start.
export async function GET() {
  return NextResponse.json({ build: (process.env.RENDER_GIT_COMMIT || "dev").slice(0, 7) }, { headers: { "Cache-Control": "no-store" } });
}
