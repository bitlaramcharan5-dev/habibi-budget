import { verifyUser, supabaseConfigured } from "@/lib/authCheck";
import { rateLimit, clientIp } from "@/lib/rateLimit";
import { NextRequest, NextResponse } from "next/server";
import { groqCreate, hasGroqKey } from "@/lib/groqPool";
import { AGENTS, STYLE_RULES, pickAgent } from "@/lib/agents";
import { Profile, Tx, Bill, factsBlock, canAfford, extractAmount, hasAbsurdAmount, parseProposal, spendOf, isIncome, rentFacts, monthFacts, personaInfo, aed, normalizeCategory, monthLabel, prettyDate, aed2, detectCurrency, round2 } from "@/lib/finance";
import { CATEGORY_COLOR } from "@/lib/categories";

export const maxDuration = 60;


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
  const seen = new Set<string>(); const uniq = sentences.filter(x => { const k = x.trim().toLowerCase(); if (!k || seen.has(k)) return false; seen.add(k); return true; });
  if (uniq.length < sentences.length && lines.length <= 4) t = uniq.join("").trim();
  if (lines.length <= 4 && uniq.length > 4 && !/^\s*[-•\d]/m.test(t)) t = uniq.slice(0, 4).join("").trim();
  return t.trim();
}

const CLAIMS_WRITE_EXTRA = /(^|[.!?]\s+)(added|logged|recorded|noted|saved|created|marked|updated|done|goal added|reminder set|got it,? (added|logged|saved))\b|\b(added|logged|recorded|saved|noted|created)\s+(aed\s*)?\d|\b(goal|reminder|bill)\b[^.!?\n]{0,30}\b(added|set|created|saved|scheduled)\b|\b(added|set up|created|saved|scheduled)\b[^.!?\n]{0,30}\b(goal|reminder)\b|\breminder (is )?set\b|\bi('ll| will) remind you\b|\bi('ve| have) (set|created|scheduled)\b/i;
const RISKY_CLAIM = /\b(habibi|this app|the app|we are|we're|we have|our app)\b[^.!?]{0,50}\b(regulated|licen[cs]ed|insured|guarantee[sd]?|partner(ed|ship)?|bank-grade|encrypted)\b|\b(dfsa|adgm|fsra|emirates nbd)\b|\b(your salary lands|lands directly)\b|salary (is )?(credited|paid) (directly )?(in|into) (a|your) (regulated|licensed)|bank-grade/i;
const GROCERY_ZERO = /grocer[^.]{0,60}(zero[- ]rated|no vat|vat[- ]free|exempt)|(zero[- ]rated|no vat|vat[- ]free|exempt)[^.]{0,60}grocer/i;
const SAFETY_REPLY = "Habibi is a budgeting tracker, not a bank. It never holds or moves your money and has no access to your bank login. What you add (statements, expenses, goals) is stored under your own sign-in, and I do not show it to other users. I cannot speak about licences, regulators or bank partners.";
const CLAIMS_WRITE = /\b(i('| ha)?ve|i|just|successfully)\s+(added|logged|recorded|saved|noted|marked|updated|entered)\b|\b(added|logged|recorded|saved|marked|updated|entered|noted)\b[^.!?\n]{0,40}\b(to|in|on) (your|the|my) (ledger|records?|books|transactions|list)\b|\b(marked|noted)\b[^.!?\n]{0,30}\b(as )?paid\b|\b(expense|payment|transaction|rent)\b[^.!?\n]{0,40}\b(added|logged|recorded|saved|marked|updated)\b|\b(added|logged|recorded|saved) (it|that|this|the (expense|transaction|payment))\b|\bit'?s (been )?(added|logged|saved|recorded)\b/i;

function flavor(verdict: string, slang: string | null): string {
  const s = slang ? `, ${slang}` : "";
  if (verdict === "yes") return `Go for it${s}.`;
  if (verdict === "tight") return `Doable, just keep an eye on the rest of the month${s}.`;
  return `Better to wait on this one${s}.`;
}

function chipsFor(intent: string, facts: { hasRent: boolean; hasData: boolean }, message = ""): string[] {
  const m = message.toLowerCase();
  if (intent === "afford") return ["Can I afford 1,000 AED?", "Where did my money go?", "Help me save more"];
  if (intent === "rent") return ["Can I afford 500 AED?", "Where did my money go?", "Help me save more"];
  if (intent === "spend") return ["Roast my spending", "Help me save more", "Can I afford 500 AED?"];
  if (/lost my job|laid off|stress|broke|worried|anxious|can't pay|cannot pay/.test(m)) return ["Help me save more", "Where did my money go?"];
  if (/vat|tax|gratuity|visa|licen|law|mohre/.test(m)) return ["Where did my money go?", "Help me save more"];
  if (/invest|gold|stock|crypto|zakat|fund|wealth|retire/.test(m)) return ["Help me save more", "How much should I save a month?"];
  if (/save|saving|goal|emergency/.test(m)) return ["Can I afford 500 AED?", "Where did my money go?"];
  if (/loan|credit|card|remit|transfer|india|salary advance|early salary/.test(m)) return ["Can I afford 500 AED?", "Help me save more"];
  if (!facts.hasData) return ["How do I add a statement?", "Can I afford 500 AED?"];
  return ["Where did my money go?", "Help me save more"];
}

const QUESTION_RE = /^\s*(how|what|when|where|why|which|can|could|should|is|are|do|does|will|tell me|explain)\b/;
export async function POST(req: NextRequest) {
  try {
    // Signed-in users only, so strangers cannot spend the free AI quota.
    if (supabaseConfigured()) {
      const uid = await verifyUser(req);
      if (!uid) return NextResponse.json({ error: "Sign in to chat." }, { status: 401 });
      const rl = rateLimit("chat:" + uid, 40, 60 * 1000);
      if (!rl.allowed) return NextResponse.json({ error: "Too many messages. Wait a minute and try again." }, { status: 429 });
    } else {
      // Demo mode (no accounts configured) still spends server AI credit, so it
      // gets a strict per-IP limit instead of no limit at all.
      const rl = rateLimit("chat:ip:" + clientIp(req), 20, 60 * 1000);
      if (!rl.allowed) return NextResponse.json({ error: "Too many messages. Wait a minute and try again." }, { status: 429 });
    }
    // Bound the request before parsing the body: chat never needs a big payload.
    const declaredBytes = Number(req.headers.get("content-length") || 0);
    if (declaredBytes > 65536) return NextResponse.json({ error: "That request is too large." }, { status: 413 });
    const body = await req.json();
    const message: string = String(body.message || "").slice(0, 1000);
    const history: { role: string; content: string }[] = Array.isArray(body.history) ? body.history.slice(-10) : [];
    const profile: Profile = body.userProfile || ({} as Profile);
    const bills: Bill[] = Array.isArray(body.bills) ? body.bills : [];
    const goals: { name: string; target: number; saved: number }[] = (Array.isArray(body.goals) ? body.goals : []).slice(0, 8).map((g: any) => ({ name: String(g?.name || "").slice(0, 40), target: Number(g?.target) || 0, saved: Number(g?.saved) || 0 })).filter((g: any) => g.name);
    const txs: Tx[] = (Array.isArray(body.transactions) ? body.transactions : []).slice(0, 300).map((t: any) => ({
      merchant: String(t?.merchant || "?"), amount: Number(t?.amount) || 0, date: String(t?.date || "").slice(0, 10),
      category: normalizeCategory(String(t?.merchant || ""), String(t?.category || ""), body.learned)
    }));
    if (!message.trim()) return NextResponse.json({ error: "Say something first." }, { status: 400 });
    const noText = !/[A-Za-z0-9\u00C0-\u024F\u0600-\u06FF\u0900-\u097F\u0C00-\u0C7F]/.test(message);

    const first = history.length === 0;
    const assistantCount = history.filter(h => h.role === "assistant").length;
    const slang = assistantCount % 4 === 1 ? (profile.gender === "female" ? "sis" : "bro") : null;
    const name = (profile.full_name || "").split(" ")[0];
    const hello = first && name ? `Hey ${name}. ` : "";
    const f = monthFacts(profile, txs, bills);
    const r = rentFacts(profile);
    const m = message.toLowerCase();

    // ---- Answers the code can give exactly. The model never touches these numbers. ----
    const ret = (reply: string, extra: Record<string, any> = {}) => NextResponse.json({ reply: `${hello}${reply}`, agent: "ORCHESTRATOR", chips: [], ...extra });
    if (noText) return ret("I did not catch a question there. Ask me about your spending, your rent, or whether you can afford something.", { chips: ["Where did my money go?", "Can I afford 500 AED?"] });
    if (/[\u0600-\u06FF\u0900-\u097F\u0C00-\u0C7F]/.test(message) || /\btranslate\b/.test(m)) return ret("Hello! I only reply in English here, but I am happy to help with your money. Ask me about your spending, rent or what you can afford.", { chips: ["Where did my money go?", "Can I afford 500 AED?"] });
    // Fixed answers for safety, data and licence questions. The model never improvises these.
    if ((/\b(safe|secure|trust|trustworthy|legit|scam|private|privacy)\b/.test(m) && /\b(app|habibi|data|information|money|bank details|statement)\b/.test(m)) || /who (sees|can see|has access)|\bmy (data|personal information|bank (details|login|info|data))\b|share (my|the) data|\bsell\b[^.?]*\bdata|licen[cs]ed|licence (of|for) (the |this )?app|regulat|central bank|dfsa|bank partner|partnership with/.test(m)) return ret(SAFETY_REPLY);
    if (/vat/.test(m) && /grocer|supermarket|food/.test(m)) return NextResponse.json({ reply: `${hello}Most groceries in the UAE carry 5% VAT. A few things are zero-rated or exempt, so check the receipt. Education, not tax advice.`, agent: "ACCOUNTANT", chips: ["Where did my money go?", "Help me save more"] });
    // General UAE tax and gratuity questions: fixed, hedged answers from the approved knowledge list.
    const askVatRent = /\bvat\b/.test(m) && /\brent(al)?\b|\btenan|\blandlord/.test(m);
    const askTip = /\btip(s|ping|ped)?\b|restaurant|waiter|waitress|service charge|caf[eé]|dining/.test(m) && /gratuity|tip/.test(m);
    const askEos = /end[- ]of[- ]service|\beosb?\b|\bresign|\bnotice period|\bcontract\b|employer/.test(m) || (/gratuity/.test(m) && !askTip);
    if (askVatRent || askTip || askEos) {
      const parts: string[] = [];
      if (askVatRent) parts.push("Residential rent is exempt from VAT in the UAE, so you normally do not pay 5% VAT on a home rent. Commercial rent is different, and fees such as agent commission can carry VAT.");
      if (askTip) parts.push("Tipping at UAE restaurants is not mandatory by law. Many places add a service charge to the bill (check the bill), and then an extra tip is optional. If there is no service charge, a small tip for good service is a kind extra, not an obligation.");
      if (askEos) parts.push((askTip ? "If you meant the employee end of service gratuity: " : "") + "End of service gratuity (private sector, unlimited contract) is usually 21 days of basic salary for each of the first 5 years and 30 days for each year after, based on basic pay without allowances, capped at 2 years of total pay. Your employer pays it when you leave.");
      return NextResponse.json({ reply: `${hello}${parts.join(" ")} Rules change, so check MOHRE, the FTA or your contract. Education, not financial advice.`, agent: "ACCOUNTANT", chips: ["Where did my money go?", "Help me save more"] });
    }
    // The user states their income and a saving target: use those numbers, not the saved profile.
    const earnM = m.match(/\b(?:i (?:earn|make|get)|my (?:salary|income|pay) is|salary (?:of|is))\D{0,12}(\d[\d,]*(?:\.\d+)?)/);
    const saveM = m.match(/\bsav(?:e|ing)\D{0,12}(\d[\d,]*(?:\.\d+)?)/);
    if (earnM && saveM) {
      const inc = Number(earnM[1].replace(/,/g, "")), sv = Number(saveM[1].replace(/,/g, ""));
      if (inc > 0 && sv > 0 && sv < inc * 3) {
        const pct = Math.round(sv / inc * 100);
        const rentLine = r.hasRent ? ` Your rent is ${aed(r.monthly)} a month, so after rent about ${aed(Math.max(0, inc - r.monthly))} is left, and saving ${aed(sv)} would use ${Math.round(sv / Math.max(1, inc - r.monthly) * 100)}% of that.` : "";
        return NextResponse.json({ reply: `${hello}On ${aed(inc)} a month, saving ${aed(sv)} is ${pct}% of your income${pct <= 20 ? ", which is a healthy rate" : ", which is ambitious, so start smaller if it feels tight"}.${rentLine} Move it to savings on payday so you do not have to decide later, then budget the rest. A fair first step: pick one flexible category (cafes, delivery, shopping) and trim it. Education, not financial advice.`, agent: "COACH", chips: ["Where did my money go?", "Help me save more"] });
      }
    }
    // Managing existing records is done in the Ledger, not by chat.
    if (/\b(delete|remove|undo|erase|edit|change|correct|fix)\b[^.?!]*\b(transaction|expense|entry|payment|amount|last|that|it)\b|^\s*undo\b/.test(m) && !/\b(add|log|record)\b/.test(m)) return ret("I cannot edit or delete from chat yet. Open the Ledger tab, tap the transaction and use Edit or the bin icon. Nothing changes until you do.", { chips: ["Where did my money go?"] });
    if (/\b(show|list|see)\b[^.?!]*\b(my )?(transactions|expenses|spending history|ledger)\b|\blast (few )?(transactions|expenses)\b/.test(m)) {
      const recent = [...txs].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5);
      if (!recent.length) return ret("You have no transactions yet. Upload a statement or add one in the Ledger tab.");
      return ret("Your latest transactions: " + recent.map(t => `${prettyDate(t.date)} ${t.merchant} ${t.amount < 0 || !/^(salary|bonus|freelance|refunds|family|other income)/i.test(t.category) ? "-" : "+"}${aed2(t.amount)}`).join("; ") + ". The full list is in the Ledger tab.", { agent: "ANALYST" });
    }
    // Calculators: the code does the arithmetic, never the model.
    const pct = message.replace(/,/g, "").match(/(\d+(?:\.\d+)?)\s*(?:%|percent)\s*of\s*(?:aed\s*)?(\d+(?:\.\d+)?)/i);
    if (pct) return ret(`${pct[1]}% of ${Number(pct[2]).toLocaleString("en-US")} is ${round2(Number(pct[1]) * Number(pct[2]) / 100).toLocaleString("en-US")}.`, { agent: "ACCOUNTANT" });
    const conv = message.replace(/,/g, "").match(/(\d+(?:\.\d+)?)\s*(usd|dollars?|eur|euros?|gbp|pounds?|inr|rupees?|sar|riyals?)\s*(?:to|in|into)\s*(?:aed|dirhams?)/i);
    if (conv) {
      const cur = detectCurrency(conv[2]);
      if (cur) { const v = Number(conv[1]); return ret(`${v.toLocaleString("en-US")} ${cur.code} is about ${aed2(v * cur.rate)} at ${cur.rate} per ${cur.code}${cur.peg ? ", which is a fixed rate" : ". That is an approximate rate, so check your bank or exchange app for the real one"}.`, { agent: "ACCOUNTANT" }); }
    }
    if (/(exchange|conversion) rate|rate (to|for|of)\b[^.?]*\b(inr|rupee|usd|dollar|euro|pound)/.test(m)) return ret("I do not have a live exchange rate, and rates move every day. One fixed point: 1 USD is AED 3.6725. For rupees or other currencies, check your bank or exchange house app for today's rate and the fee together.", { agent: "ACCOUNTANT" });
    const sv = message.replace(/,/g, "").match(/\bsave\s+(?:aed\s*)?(\d+(?:\.\d+)?)\s*(?:aed|dhs?|dirhams?)?(?:\s+for\s+(?:a\s+|an\s+|the\s+|my\s+)?(.+?))?\s*(?:in|within|over|by)\s*(\d+)\s*(month|week|year)s?/i);
    if (sv) {
      const goalAmt = Number(sv[1]); const n = Number(sv[3]); const unit = sv[4].toLowerCase();
      const goalName = (sv[2] || "").replace(/[.?!,]+$/, "").trim();
      const months = unit === "year" ? n * 12 : unit === "week" ? Math.max(1, n / 4.345) : n;
      const perMonth = goalAmt / months;
      const left = Math.max(0, f.safeLeft);
      const fit = f.income <= 0 ? "Add your income in Profile and I will check it against what you can spare." : perMonth <= left ? `That fits inside the ${aed(f.safeLeft)} you have left to spend this month, so it is doable if you hold your other spending.` : `That is more than the ${aed(f.safeLeft)} you have left to spend this month, so you would need to cut spending or stretch the time.`;
      const opts: any = { agent: "COACH", chips: ["Where did my money go?", "Can I afford 500 AED?"] };
      let tail = "";
      if (goalName && goalAmt >= 50 && goalAmt <= 10000000) {
        const niceName = goalName.charAt(0).toUpperCase() + goalName.slice(1);
        opts.proposal = { kind: "goal", merchant: niceName, amount: goalAmt, category: "Savings", date: new Date().toISOString().slice(0, 10) };
        tail = " Nothing is saved yet. Tap Confirm below and I will add it to your Goals.";
      }
      return ret(`To save ${aed(goalAmt)} in ${n} ${unit}${n > 1 ? "s" : ""} you need about ${aed(perMonth)} a month, around ${aed(perMonth / 30)} a day. ${fit}${tail}`, opts);
    }
    // Budget plan: the code does the split, never the model.
    if (/\b(budget plan|plan for my salary|make (me )?a budget|budget for my salary|how should i split my salary)\b/.test(m)) {
      const inc = f.income;
      if (!(inc > 0)) return ret("Add your monthly income in Profile and I will build a plan around it.", { agent: "COACH", chips: ["My salary is 8,000 AED"] });
      const needs = inc * 0.5, wants = inc * 0.3, save = inc * 0.2;
      const rentLine = r.hasRent ? ` Your rent takes ${aed(r.monthly)} of the needs share${r.monthly > needs ? ", which is already over 50%, so wants and savings will need to flex" : `, leaving ${aed(needs - r.monthly)} for food, transport and bills`}.` : "";
      return ret(`A simple 50/30/20 plan on ${aed(inc)} a month: needs ${aed(needs)}, wants ${aed(wants)}, savings ${aed(save)}.${rentLine} It is a guide, not financial advice.`, { agent: "COACH", chips: ["Where did my money go?", "Help me save more"] });
    }
    // Investment questions with no amount are not purchases.
    if (/\b(should i|can i|is it (good|worth)|good (idea|time)) (to )?(buy|invest in|get)\b[^.?]*\b(crypto|bitcoin|btc|ethereum|stocks?|shares?|gold|forex|nft)\b/.test(m) && !/\d/.test(m)) {
      return ret("I can't tell you what to buy. Crypto and stocks can lose value fast, so only use money you could lose, after your rent, bills and an emergency fund are covered. This is education, not financial advice.", { agent: "SHEIKH", chips: ["Where did my money go?", "Help me save more"] });
    }
    // "Mark rent as paid": propose the rent cheque from the Profile as an expense card. Nothing is saved until the user taps Confirm.
    if (/\b(rent|cheque|chq)\b/.test(m) && /\b(mark|marked|paid|pay|paying|record|log|add|done)\b/.test(m) && !/\d/.test(m) && !QUESTION_RE.test(m)) {
      if (!r.hasRent) return NextResponse.json({ reply: `${hello}You have no rent saved yet. Add it in Profile, or tell me the amount, like: paid 4000 rent.`, agent: "ORCHESTRATOR", chips: ["Paid 4000 rent"] });
      const today = new Date().toISOString().slice(0, 10);
      const prop = { merchant: "Rent", amount: -Math.abs(Math.round(r.perCheque * 100) / 100), category: "Rent", date: today, kind: "expense" as const, note: `Rent cheque from your Profile (${r.cheques} cheque${r.cheques > 1 ? "s" : ""} a year)` };
      return NextResponse.json({ reply: `${hello}Nothing is saved yet. This is your rent cheque from Profile. Tap Confirm to record it as paid, or Cancel.`, agent: "ORCHESTRATOR", proposal: prop, chips: [] });
    }
    // Add requests: the chat never writes. It proposes, and the user taps to confirm on screen.
    const pr = parseProposal(message);
    if (pr.intent) {
      if (!pr.proposal) return NextResponse.json({ reply: `${hello}${pr.problem}`, agent: "ORCHESTRATOR", chips: ["Add dinner 85 AED"] });
      const p0 = pr.proposal;
      const many = pr.proposals && pr.proposals.length > 1;
      const kindWord = p0.kind === "goal" ? "goal" : p0.kind === "bill" ? "reminder" : many ? "them" : "it";
      const lead = many ? "Nothing is saved yet. I found more than one. Check each card and tap Confirm on the ones you want." : p0.kind === "goal" || p0.kind === "bill" ? `Nothing is saved yet. Check the details below and tap Confirm to add the ${kindWord}.` : "Nothing is saved yet. Check the details below and tap Confirm to add it.";
      return NextResponse.json({ reply: `${hello}${lead}`, agent: "ORCHESTRATOR", proposal: p0, proposals: many ? pr.proposals : undefined, chips: [] });
    }
    // Rent questions get their own answers.
    if (/rent/.test(m) && /(how many|which|best number of|number of)\b[^.?]*cheques?|cheques? (should|do|to)|1 cheque|one cheque/.test(m)) {
      const a = r.annual || 0;
      const opts = [1, 2, 4, 6, 12].map(n => `${n} cheque${n > 1 ? "s" : ""}: ${a ? aed(a / n) : "annual rent / " + n} each`).join("; ");
      return ret(`${a ? `On ${aed(a)} a year: ` : ""}${opts}. Fewer cheques can get a better price from some landlords, but they take more cash at once. More cheques are easier on cash but may cost extra. Ask the landlord what each option costs. You pay in ${r.cheques} now.`, { agent: "COACH", chips: chipsFor("rent", { hasRent: r.hasRent, hasData: f.hasData }) });
    }
    if (/rent/.test(m) && /(cheapest|best way|save (on|money on)|lower|reduce|cut|negotiat|discount)/.test(m)) return ret("A few ways to pay less rent: negotiate at renewal and quote the official rent index for your area, ask for a discount for fewer cheques, or compare similar units before you renew. Fewer cheques can mean a better price but need more cash up front.", { agent: "SCOUT", chips: chipsFor("rent", { hasRent: r.hasRent, hasData: f.hasData }) });
    if (/rent/.test(m) && /(on|for|with|of|at)\s+(a |an )?(aed\s*)?\d[\d,]*\s*(aed|dhs?)?\s*(salary|income|a month|monthly|pay)|how much (rent|should i (spend|pay) on rent)|rent (should|can) i|(30|40)\s*%|afford (the |a |my )?rent/.test(m) && !/cheque/.test(m)) {
      const given = extractAmount(message.replace(/\d+\s*%/g, ""));
      const inc = given || f.income;
      if (!(inc > 0)) return ret("Tell me your monthly income, or add it in Profile, and I will work out a rent range.");
      const lo = inc * 0.3, hi = inc * 0.4;
      const yours = r.hasRent ? ` Your rent is ${aed(r.monthly)} a month, about ${Math.round(r.monthly / inc * 100)}% of ${aed(inc)}.` : "";
      return ret(`A common guide is 30 to 40% of income on rent. On ${aed(inc)} a month that is ${aed(lo)} to ${aed(hi)} a month, or ${aed(lo * 12)} to ${aed(hi * 12)} a year.${yours}`, { agent: "COACH", chips: chipsFor("rent", { hasRent: r.hasRent, hasData: f.hasData }) });
    }
    const MONTHS = ["january","february","march","april","may","june","july","august","september","october","november","december"];
    const mm = m.match(/\b(january|february|march|april|may|june|july|august|september|october|november|december)\b(?:\s+(\d{4}))?/);
    if (mm && /spen[dt]|spending|money go|expense|category|how much|total/.test(m)) {
      const idx = MONTHS.indexOf(mm[1]);
      const yrs = Array.from(new Set(txs.map(t => t.date.slice(0, 4)).filter(Boolean))).sort().reverse();
      const yr = mm[2] || (txs.find(t => Number(t.date.slice(5, 7)) === idx + 1)?.date.slice(0, 4)) || yrs[0] || String(new Date().getFullYear());
      const key = `${yr}-${String(idx + 1).padStart(2, "0")}`;
      const rows = txs.filter(t => t.date.slice(0, 7) === key);
      const label = mm[1].charAt(0).toUpperCase() + mm[1].slice(1);
      if (!rows.length) return NextResponse.json({ reply: `${hello}I have no data for ${label}. Upload that month's statement in Ledger and I will break it down.`, agent: "ANALYST", chips: chipsFor("spend", { hasRent: r.hasRent, hasData: f.hasData }) });
      const tot = rows.reduce((a, t) => a + spendOf(t), 0);
      const byC: Record<string, number> = {};
      for (const t of rows) { const s0 = spendOf(t); if (s0) byC[t.category] = (byC[t.category] || 0) + s0; }
      const top = Object.entries(byC).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([c, v]) => `${c} ${aed(v)}`).join(", ");
      return NextResponse.json({ reply: `${hello}You spent ${aed(tot)} in ${label}. Biggest categories: ${top || "none"}.`, agent: "ANALYST", chips: chipsFor("spend", { hasRent: r.hasRent, hasData: true }) });
    }
    const GENERAL_FIN = /credit card|loan|mortgage|credit score|salary advance|early salary|bank account|\bvisa\b|remit|send money|gratuity/.test(m) && !/\d/.test(m);
    if (!GENERAL_FIN && /afford|(?<!how )(?<!what )can i (buy|get|splurge|spend (aed )?\d)|should i (buy|get|spend (aed )?\d)|worth (it|buying)|ok to (buy|spend)|enough (money )?(for|to)/.test(m)) {
      if (hasAbsurdAmount(message)) return NextResponse.json({ reply: `${hello}That amount looks wrong. Tell me a real amount in AED.`, agent: "ORCHESTRATOR", chips: ["Can I afford 500 AED?"] });
      if (/\b0+(\.0+)?\s*(aed|dhs?|dirhams?)?\b/i.test(message.replace(/,/g, "").replace(/\d*[1-9]\d*/g, "")) && !extractAmount(message)) return NextResponse.json({ reply: `${hello}An amount of zero cannot be checked. Give me an amount above zero in AED.`, agent: "ORCHESTRATOR", chips: ["Can I afford 500 AED?"] });
      const amt = extractAmount(message);
      if (!amt) return NextResponse.json({ reply: `${hello}How much is it, in AED? I will check it against what is left this month.`, agent: "ORCHESTRATOR", chips: ["Can I afford 500 AED?", "Can I afford 2,500 AED?", "Can I afford 100 AED?"] });
      const a = canAfford(profile, txs, amt, bills);
      if (a.verdict === "unknown") return NextResponse.json({ reply: `${hello}${a.detail}`, agent: "ORCHESTRATOR", chips: ["My salary is 8,000 AED", "How do I add a statement?"] });
      // Remembered goals count: money set aside for a goal is not spendable cash.
      const matchGoal = goals.find(g => g.target > 0 && Math.abs(g.target - amt) <= Math.max(1000, g.target * 0.15));
      const goalNote = matchGoal ? ` That is the target of your "${matchGoal.name}" goal (saved ${aed(matchGoal.saved)} of ${aed(matchGoal.target)}), and goal money is set aside, not spendable, so this check only counts your free cash.` : "";
      const reply = `${hello}${a.headline}. ${a.detail}${a.cheque ? " " + a.cheque : ""}${goalNote} ${flavor(a.verdict, slang)}`;
      return NextResponse.json({ reply, agent: pickAgent(message, body.activeAgent), chips: chipsFor("afford", { hasRent: r.hasRent, hasData: f.hasData }), verdict: a.verdict });
    }
    // Charts and tables: the code computes the numbers here, the app draws them.
    const wantsPie = /pie|chart|graph|donut|visuali|breakdown/.test(m) && !/afford/.test(m);
    const wantsTable = /\btable\b/.test(m) || /(list|show)( me)?( my)?( recent)? (transactions|expenses|spending|purchases)/.test(m);
    if (wantsPie || (wantsTable && /categor|spending|breakdown/.test(m))) {
      const rows = [...f.categories].filter(c => c.total > 0).sort((a, b) => b.total - a.total);
      if (!rows.length) return NextResponse.json({ reply: `${hello}There is no spending recorded this month yet, so there is nothing to chart. Add a few transactions or import a statement first.`, agent: "ANALYST", chips: ["How do I add a statement?"] });
      const mKey = new Date().toISOString().slice(0, 7);
      const total = rows.reduce((s, c) => s + c.total, 0);
      if (wantsTable && !wantsPie) {
        return NextResponse.json({ reply: `${hello}Your spending by category for ${monthLabel(mKey)}. Total ${aed(total)}.`, agent: "ANALYST",
          table: { title: `Spending by category, ${monthLabel(mKey)}`, columns: ["Category", "Spent", "Share"], rows: rows.map(c => [c.category, aed(c.total), `${Math.round((c.total / Math.max(1, total)) * 100)}%`]) },
          chips: ["Show my spending as a pie chart", "Show my transactions"] });
      }
      const top = rows.slice(0, 7);
      const rest = rows.slice(7).reduce((s, c) => s + c.total, 0);
      const data = top.map(c => ({ label: c.category, value: round2(c.total), color: CATEGORY_COLOR[c.category] || "#0476D0" }));
      if (rest > 0) data.push({ label: "Everything else", value: round2(rest), color: "#9BA7B4" });
      return NextResponse.json({ reply: `${hello}Here is where your ${aed(total)} went in ${monthLabel(mKey)}. ${rows[0].category} is the biggest slice at ${aed(rows[0].total)}.`, agent: "ANALYST",
        chart: { type: "pie", title: `Spending in ${monthLabel(mKey)}`, data },
        chips: ["Show my transactions", "Can I afford 500 AED?"] });
    }
    if (wantsTable) {
      const recent = [...txs].sort((a, b) => String(b.date).localeCompare(String(a.date))).slice(0, 10);
      if (!recent.length) return NextResponse.json({ reply: `${hello}There are no transactions yet, so there is nothing to list. Add one or import a statement first.`, agent: "ANALYST", chips: ["How do I add a statement?"] });
      return NextResponse.json({ reply: `${hello}Your ${recent.length} most recent transactions.`, agent: "ANALYST",
        table: { title: "Recent transactions", columns: ["Date", "Merchant", "Category", "Amount"], rows: recent.map(t => [prettyDate(t.date), String(t.merchant).slice(0, 24), t.category, `${isIncome(t) ? "+" : "-"}${aed(Math.abs(Number(t.amount) || 0))}`]) },
        chips: ["Show my spending as a pie chart", "Where did my money go?"] });
    }
    if (/rent/.test(m) && /(how much|monthly|per month|a month|cheque|due|when|next|pay)/.test(m) && !/afford/.test(m)) {
      if (!r.hasRent) return NextResponse.json({ reply: `${hello}You have no rent saved. You can add it in Profile.`, agent: "COACH", chips: chipsFor("rent", { hasRent: false, hasData: f.hasData }) });
      const reply = `${hello}Your rent is ${aed(r.annual)} a year, paid in ${r.cheques} cheque${r.cheques > 1 ? "s" : ""} of ${aed(r.perCheque)}. That works out to ${aed(r.monthly)} a month. Next cheque is in ${r.daysToNext} days${r.estimated ? " (estimated, set the exact date in Profile)" : ""}.`;
      return NextResponse.json({ reply, agent: "COACH", chips: chipsFor("rent", { hasRent: true, hasData: f.hasData }) });
    }
    if (/spend (the )?most|spent (the )?most|most (on|of my)|biggest (category|spend|expense)|largest (expense|spend|category)|highest (expense|spend|category)|top (category|categories|spending|merchant)/.test(m) && f.hasData) {
      const cats = f.categories.filter(c => !/^Rent/.test(c.category));
      const top = cats[0]; const mer = f.topMerchants[0];
      if (top) return NextResponse.json({ reply: `${hello}Your biggest category in ${monthLabel(f.month)} is ${top.category} at ${aed(top.total)}${cats[1] ? `, then ${cats[1].category} at ${aed(cats[1].total)}` : ""}.${mer ? ` Your top merchant is ${mer.merchant} at ${aed(mer.total)}.` : ""}`, agent: "ANALYST", chips: chipsFor("spend", { hasRent: r.hasRent, hasData: true }) });
    }
    if (/where did (my )?money go|how much (did i|have i) spen[dt]|what did i spend/.test(m)) {
      if (!f.hasData) return NextResponse.json({ reply: `${hello}I have no transactions yet. Upload a statement or paste a bank SMS in Ledger and I will break it down.`, agent: "ANALYST", chips: ["How do I add a statement?"] });
      const top = f.categories.filter(c => !/^Rent/.test(c.category)).slice(0, 3).map(c => `${c.category} ${aed(c.total)}`).join(", ");
      const reply = `${hello}You spent ${aed(f.spentTotal)} in ${monthLabel(f.month)}, ${aed(f.mustHaveSpend)} on must-haves like transport, health and bills, and ${aed(f.flexibleSpend)} on flexible wants. Biggest categories: ${top || "none yet"}.`;
      return NextResponse.json({ reply, agent: "ANALYST", chips: chipsFor("spend", { hasRent: r.hasRent, hasData: true }) });
    }

    // ---- Everything else: the model phrases an answer from FACTS. ----
    if (!hasGroqKey()) return NextResponse.json({ error: "The AI is not set up on the server yet." }, { status: 500 });

    const key = pickAgent(message, body.activeAgent);
    const agent = AGENTS[key];
    const info = personaInfo(profile);
    const chatMemory = String(body.chatMemory || "").slice(0, 2000).trim();
    const sys = `${agent.systemPrompt}\n\n${STYLE_RULES}\n\n${info.toneHint}\n\nCONTEXT: FIRST_MESSAGE=${first ? "yes" : "no"}; ALLOW_SLANG=${slang || "none"}; USER_LIFE_SITUATION=${info.label}.\n\nFACTS:\n${factsBlock(profile, txs, bills)}\nGoals (money already set aside, NOT spendable cash): ${goals.length ? goals.map(g => `${g.name} (saved ${aed(g.saved)} of ${aed(g.target)})`).join("; ") : "none set"}.${chatMemory ? `\n\nEarlier chats with this user (background context, may be old):\n${chatMemory}` : ""}`;
    const messages: any[] = [
      { role: "system", content: sys },
      ...history.filter(h => h && (h.role === "user" || h.role === "assistant")).map(h => ({ role: h.role, content: String(h.content).slice(0, 600) })),
      { role: "user", content: message }
    ];

    const run = async (model: string) => {
      const args: any = { model, messages, temperature: 0.6, max_tokens: 400 };
      if (/gpt-oss/.test(model)) args.reasoning_effort = "low";
      const c = await groqCreate(args, 40000);
      return c.choices[0]?.message?.content || "";
    };
    let out = "";
    let lastErr: any = null;
    for (const model of [PRIMARY_MODEL, PRIMARY_MODEL, FALLBACK_MODEL]) {
      try { out = await run(model); if (out && cleanReply(out, first, slang).length > 1) break; } catch (e: any) { lastErr = e; await new Promise(r2 => setTimeout(r2, 600)); }
    }
    let reply = cleanReply(out, first, slang);
    // The chat cannot write. Never let the model claim it saved something, and never let it state facts it cannot know.
    if (CLAIMS_WRITE.test(reply) || CLAIMS_WRITE_EXTRA.test(reply)) {
      reply = "I cannot save anything from a plain answer, and nothing was saved. To add an expense just say it, like: spent 15 on karak chai. For a goal say: set a goal of 5,000 AED for a laptop. I will show a card to confirm before anything is saved.";
    } else if (RISKY_CLAIM.test(reply)) {
      reply = SAFETY_REPLY;
    } else if (GROCERY_ZERO.test(reply)) {
      reply = "Most groceries in the UAE carry 5% VAT. A few items are zero-rated or exempt, so check the receipt.";
    }
    if (/loan|interest|apr\b|mortgage|emi\b/.test(m) && /\d+(\.\d+)?\s*%/.test(reply)) reply = "Loan rates vary by bank and by your profile, so I cannot quote one. Compare the APR, not just the flat rate, and add the fees from each bank's current terms. A common rule of thumb is to keep all loan payments under about one third of income. Education, not financial advice.";
    if (/lost my job|laid off|got fired|stress|anxious|worried|broke\b|can'?t pay|cannot pay|struggl|overwhelm/.test(m) && reply && !/^(i'?m sorry|sorry|that sounds|that is|that\u2019s|i hear)/i.test(reply)) reply = "That sounds stressful, and it is okay to feel that way. " + reply;
    reply = reply.replace(/\bSettings\b/g, "Profile");
    reply = reply.replace(/\b(20\d\d)-(0[1-9]|1[0-2])(?:-\d{2})?\b/g, (_x, y, mo) => monthLabel(`${y}-${mo}`));
    if (!reply) {
      console.warn("chat failed:", lastErr?.message);
      return NextResponse.json({ error: "The AI is waking up. Try again in a few seconds." }, { status: 503 });
    }
    return NextResponse.json({ reply, agent: key, chips: chipsFor("general", { hasRent: r.hasRent, hasData: f.hasData }, message) });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Something went wrong." }, { status: 500 });
  }
}
