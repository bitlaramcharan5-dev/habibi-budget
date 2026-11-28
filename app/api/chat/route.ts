import { NextRequest, NextResponse } from "next/server";
import { Groq } from "groq-sdk";
import { AGENTS } from "@/lib/agents";

function getGroq(): Groq {
  return new Groq({ apiKey: process.env.GROQ_API_KEY });
}

// Groq decommissioned the llama3-* IDs from the original blueprint.
// Verified live on this key 2026-11-28: openai/gpt-oss-120b and qwen/qwen3.8-27b.
const PRIMARY_MODEL = process.env.GROQ_CHAT_MODEL || "openai/gpt-oss-120b";
const FALLBACK_MODEL = process.env.GROQ_CHAT_MODEL_FALLBACK || "qwen/qwen3.8-27b";

export async function POST(req: NextRequest) {
  try {
    const { message, history, activeAgent, userProfile, transactions } = await req.json();

    if (!process.env.GROQ_API_KEY) {
      return NextResponse.json({ error: "GROQ_API_KEY is not configured on the server." }, { status: 500 });
    }

    const selectedAgent = AGENTS[activeAgent as keyof typeof AGENTS] || AGENTS.ORCHESTRATOR;
    let txDigest = "No transactions logged yet.";
    if (Array.isArray(transactions) && transactions.length > 0) {
      const lines: string[] = [];
      let total = 0;
      const byCat: Record<string, number> = {};
      for (const t of transactions.slice(0, 120)) {
        const amt = Number(t?.amount) || 0;
        total += amt;
        const cat = String(t?.category || "Other");
        byCat[cat] = (byCat[cat] || 0) + amt;
        lines.push(`${String(t?.date || "").slice(0, 10)} | ${String(t?.merchant || "?").slice(0, 40)} | ${amt.toFixed(2)} AED | ${cat}`);
      }
      let spend30 = 0;
      const byCat30: Record<string, number> = {};
      const cutoff = Date.now() - 30 * 24 * 60 * 60 * 1000;
      for (const t of transactions) {
        const amt = Number(t?.amount) || 0;
        const dtime = Date.parse(String(t?.date || ""));
        if (amt < 0 && !isNaN(dtime) && dtime >= cutoff) {
          spend30 += -amt;
          const c30 = String(t?.category || "Other");
          byCat30[c30] = (byCat30[c30] || 0) + (-amt);
        }
      }
      const topCats30 = Object.entries(byCat30).sort((a, b) => b[1] - a[1]).slice(0, 3)
        .map(([c, a]) => `${c}: ${a.toFixed(0)} AED`).join(", ") || "none";
      const topCats = Object.entries(byCat).sort((a, b) => b[1] - a[1]).slice(0, 6)
        .map(([c, a]) => `${c}: ${a.toFixed(0)} AED`).join(", ");
      txDigest = `The user has ${transactions.length} logged transactions (most recent ${Math.min(transactions.length, 120)} shown below), total logged spend ${total.toFixed(0)} AED. LAST 30 DAYS SPEND: ${spend30.toFixed(0)} AED (top: ${topCats30}). Top categories overall: ${topCats}.\nTransactions (date | merchant | amount | category):\n${lines.join("\n")}\nAnalyse this real spending when the user asks. Reference actual merchants, dates and amounts.`;
    }
    const contextStr = `User Profile: Name: ${userProfile?.full_name}, Tier: ${userProfile?.tier}, Salary: ${userProfile?.salary_aed} AED/month, Area: ${userProfile?.lifestyle_area}, Annual Rent: ${userProfile?.annual_rent ?? userProfile?.rent_amount ?? "unknown"} AED paid in ${userProfile?.cheques ?? userProfile?.rent_cheques ?? "?"} cheques, Remittance Target: ${userProfile?.remittance_target ?? "none"} AED/month.\n\n${txDigest}`;

    const messages: any[] = [
      { role: "system", content: `${selectedAgent.systemPrompt}\nContext: ${contextStr}` },
      ...(Array.isArray(history) ? history : []),
      { role: "user", content: message }
    ];

    let completion;
    try {
      completion = await getGroq().chat.completions.create({
        model: PRIMARY_MODEL,
        messages,
        temperature: 0.7,
        max_tokens: 1024
      });
    } catch (primaryErr: any) {
      console.warn(`Primary model ${PRIMARY_MODEL} failed (${primaryErr?.message}); retrying with ${FALLBACK_MODEL}`);
      completion = await getGroq().chat.completions.create({
        model: FALLBACK_MODEL,
        messages,
        temperature: 0.7,
        max_tokens: 1024
      });
    }

    const reply = completion.choices[0]?.message?.content;
    if (!reply) {
      return NextResponse.json({ error: "The agent returned an empty reply. Try again, Habibi." }, { status: 502 });
    }
    return NextResponse.json({ reply });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
