import { NextRequest, NextResponse } from "next/server";
import { Groq } from "groq-sdk";
import { AGENTS, STYLE_RULES, pickAgent } from "@/lib/agents";
import { Profile, Tx, Bill, factsBlock, canAfford, extractAmount, rentFacts, monthFacts, personaInfo, aed, normalizeCategory } from "@/lib/finance";

export const maxDuration = 60;

function getGroq(): Groq {
  return new Groq({ apiKey: process.env.GROQ_API_KEY, timeout: 40000 } as any);
}

const PRIMARY_MODEL = process.env.GROQ_CHAT_MODEL || "openai/gpt-oss-120b";
const FALLBACK_MODEL = process.env.GROQ_CHAT_MODEL_FALLBACK || "qwen/qwen3.8-27b";

const SLANG_WORDS = /\b(yalla|khalas|wallah|mashallah|inshallah|habibi|habibti|ya habibi|akhi|yaani)\b[,.!]?/gi;

// Strip leaked reasoning, extra greetings, repeated slang and run-on length.
function cleanReply(raw: string, first: boolean, allowed: string | null): string {
  let t = String(raw || "");
  t = t.replace(/<think>[\s\S]*?<\/think>/gi, "").replace(/<\/?think>/gi, "");
  t = t.split("\n").filter(l => !/^\s*(wait|hmm|actually|let me (re)?check|correction|oops|scratch that)\b[,:.\s]/i.test(l)).join("\n");
  t = t.replace(/\b(wait|correction)[,:]\s.*?(?=[.!?]\s|$)/gi, "");
  t = t.replace(SLANG_WORDS, "").replace(/\s{2,}/g, " ").replace(/\s+([,.!?])/g, "$1").replace(/^[,.\s]+/, "");
  if (!first) t = t.replace(/^(hey|hi|hello|hiya|ahlan|welcome)[^.!?\n]{0,30}[.!?,]\s*/i, "");
  t = t.replace(/\b(may allah[^.!?]*[.!?]?|barakah[^.!?]*[.!?]?)/gi, "");
  t = t.replace(/\*\*/g, "").replace(/^#+\s*/gm, "").trim();
  const sentences = t.match(/[^.!?\n]+[.!?]+(\s|$)|[^.!?\n]+$/g) || [t];
  const lines = t.split("\n").filter(l => l.trim());
  if (lines.length <= 4 && sentences.length > 3 && !/^\s*[-•\d]/m.test(t)) t = sentences.slice(0, 3).join("").trim();
  return t.trim();
}

function flavor(verdict: string, slang: string | null): string {
  const s = slang ? `, ${slang}` : "";
  if (verdict === "yes") return `Go for it${s}.`;
  if (verdict === "tight") return `Doable, just keep an eye on the rest of the month${s}.`;
  return `Better to wait on this one${s}.`;
}

function chipsFor(intent: string, facts: { hasRent: boolean; hasData: boolean }): string[] {
  const base = ["Can I afford 500 AED?", "Where did my money go?"];
  if (intent === "afford") return ["Can I afford 1,000 AED?", "Where did my money go?", "Help me save more"];
  if (intent === "rent") return ["Can I afford 500 AED?", "Where did my money go?", "Help me save more"];
  if (intent === "spend") return ["Roast my spending", "Help me save more", "Can I afford 500 AED?"];
  const extra = facts.hasRent ? "When is my next rent cheque?" : "Help me save more";
  return facts.hasData ? [...base, extra] : ["How do I add a statement?", ...base];
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const message: string = String(body.message || "").slice(0, 1000);
    const history: { role: string; content: string }[] = Array.isArray(body.history) ? body.history.slice(-10) : [];
    const profile: Profile = body.userProfile || ({} as Profile);
    const goals: { name: string; target: number; saved: number }[] = (Array.isArray(body.goals) ? body.goals : []).slice(0, 8).map((g: any) => ({ name: String(g?.name || "").slice(0, 40), target: Number(g?.target) || 0, saved: Number(g?.saved) || 0 })).filter((g: any) => g.name);
    const bills: Bill[] = Array.isArray(body.bills) ? body.bills : [];
    const txs: Tx[] = (Array.isArray(body.transactions) ? body.transactions : []).slice(0, 300).map((t: any) => ({
      merchant: String(t?.merchant || "?"), amount: Number(t?.amount) || 0, date: String(t?.date || "").slice(0, 10),
      category: normalizeCategory(String(t?.merchant || ""), String(t?.category || ""), body.learned)
    }));
    if (!message.trim()) return NextResponse.json({ error: "Say something first." }, { status: 400 });

    const first = history.length === 0;
    const assistantCount = history.filter(h => h.role === "assistant").length;
    const slang = assistantCount % 4 === 1 ? (profile.gender === "female" ? "sis" : "bro") : null;
    const name = (profile.full_name || "").split(" ")[0];
    const hello = first && name ? `Hey ${name}. ` : "";
    const f = monthFacts(profile, txs, bills);
    const r = rentFacts(profile);
    const m = message.toLowerCase();

    // ---- Answers the code can give exactly. The model never touches these numbers. ----
    if (/afford|(?<!how )(?<!what )can i (buy|get|splurge|spend (aed )?\d)|should i (buy|get|spend (aed )?\d)|worth (it|buying)|ok to (buy|spend)|enough (money )?(for|to)/.test(m)) {
      const amt = extractAmount(message);
      if (!amt) return NextResponse.json({ reply: `${hello}How much is it, in AED? I will check it against what is left this month.`, agent: "ORCHESTRATOR", chips: ["Can I afford 500 AED?", "Can I afford 2,500 AED?", "Can I afford 100 AED?"] });
      const a = canAfford(profile, txs, amt, bills);
      const reply = `${hello}${a.headline}. ${a.detail}${a.cheque ? " " + a.cheque : ""} ${flavor(a.verdict, slang)}`;
      return NextResponse.json({ reply, agent: pickAgent(message, body.activeAgent), chips: chipsFor("afford", { hasRent: r.hasRent, hasData: f.hasData }), verdict: a.verdict });
    }
    if (/rent/.test(m) && /(how much|monthly|per month|a month|cheque|due|when|next|pay)/.test(m) && !/afford/.test(m)) {
      if (!r.hasRent) return NextResponse.json({ reply: `${hello}You have no rent saved. You can add it in Profile.`, agent: "COACH", chips: chipsFor("rent", { hasRent: false, hasData: f.hasData }) });
      const reply = `${hello}Your rent is ${aed(r.annual)} a year, paid in ${r.cheques} cheque${r.cheques > 1 ? "s" : ""} of ${aed(r.perCheque)}. That works out to ${aed(r.monthly)} a month. Next cheque is in ${r.daysToNext} days${r.estimated ? " (estimated, set the exact date in Profile)" : ""}.`;
      return NextResponse.json({ reply, agent: "COACH", chips: chipsFor("rent", { hasRent: true, hasData: f.hasData }) });
    }
    if (/where did (my )?money go|biggest (category|spend|expense)|top (category|categories|spending)|how much (did i|have i) spen[dt]|what did i spend/.test(m)) {
      if (!f.hasData) return NextResponse.json({ reply: `${hello}I have no transactions yet. Upload a statement or paste a bank SMS in Ledger and I will break it down.`, agent: "ANALYST", chips: ["How do I add a statement?"] });
      const top = f.categories.filter(c => !/^Rent/.test(c.category)).slice(0, 3).map(c => `${c.category} ${aed(c.total)}`).join(", ");
      const reply = `${hello}You spent ${aed(f.spentTotal)} in ${f.month}, ${aed(f.mustHaveSpend)} on must-haves like transport, health and bills, and ${aed(f.flexibleSpend)} on flexible wants. Biggest categories: ${top || "none yet"}.`;
      return NextResponse.json({ reply, agent: "ANALYST", chips: chipsFor("spend", { hasRent: r.hasRent, hasData: true }) });
    }

    // ---- Everything else: the model phrases an answer from FACTS. ----
    if (!process.env.GROQ_API_KEY) return NextResponse.json({ error: "The AI is not set up on the server yet." }, { status: 500 });

    const key = pickAgent(message, body.activeAgent);
    const agent = AGENTS[key];
    const info = personaInfo(profile);
    const sys = `${agent.systemPrompt}\n\n${STYLE_RULES}\n\n${info.toneHint}\n\nCONTEXT: FIRST_MESSAGE=${first ? "yes" : "no"}; ALLOW_SLANG=${slang || "none"}.\n\nFACTS:\n${factsBlock(profile, txs, bills)}\nGoals: ${goals.length ? goals.map(g => `${g.name} (saved ${aed(g.saved)} of ${aed(g.target)})`).join("; ") : "none set"}.`;
    const messages: any[] = [
      { role: "system", content: sys },
      ...history.filter(h => h && (h.role === "user" || h.role === "assistant")).map(h => ({ role: h.role, content: String(h.content).slice(0, 600) })),
      { role: "user", content: message }
    ];

    const run = async (model: string) => {
      const args: any = { model, messages, temperature: 0.6, max_tokens: 400 };
      if (/gpt-oss/.test(model)) args.reasoning_effort = "low";
      const c = await getGroq().chat.completions.create(args);
      return c.choices[0]?.message?.content || "";
    };
    let out = "";
    let lastErr: any = null;
    for (const model of [PRIMARY_MODEL, PRIMARY_MODEL, FALLBACK_MODEL]) {
      try { out = await run(model); if (out && cleanReply(out, first, slang).length > 1) break; } catch (e: any) { lastErr = e; await new Promise(r2 => setTimeout(r2, 600)); }
    }
    let reply = cleanReply(out, first, slang);
    if (!reply) {
      console.warn("chat failed:", lastErr?.message);
      return NextResponse.json({ error: "The AI is waking up. Try again in a few seconds." }, { status: 503 });
    }
    return NextResponse.json({ reply, agent: key, chips: chipsFor("general", { hasRent: r.hasRent, hasData: f.hasData }) });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Something went wrong." }, { status: 500 });
  }
}


