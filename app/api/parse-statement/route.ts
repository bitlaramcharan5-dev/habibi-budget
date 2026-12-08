import { NextRequest, NextResponse } from "next/server";
import { groqCreate, hasGroqKey } from "@/lib/groqPool";
import { CATEGORIES, normalizeCategory } from "@/lib/categories";
import { maskSensitive } from "@/lib/mask";
import { rateLimit, clientIp } from "@/lib/rateLimit";
import { verifyUser, supabaseConfigured } from "@/lib/authCheck";


// Verified live on this key 2026-11-28 (llama3-8b-8192 from the blueprint is decommissioned).
const PRIMARY_MODEL = process.env.GROQ_PARSE_MODEL || "qwen/qwen3.8-27b";
const FALLBACK_MODEL = process.env.GROQ_PARSE_MODEL_FALLBACK || "openai/gpt-oss-120b";

// Cost guards: one request can never fan out into unlimited paid AI calls. The
// browser enforces its own limit too, but direct API callers bypass that, so the
// bound lives here on the server.
const MAX_BODY_BYTES = 2_000_000; // raw request body, checked before JSON parsing
const MAX_CONTENT_CHARS = 100_000; // roughly a 25-30 page statement as text
const MAX_CHUNKS = 20; // each chunk costs up to 2 AI calls

function validTx(o: any): boolean {
  return o && typeof o.merchant === "string" && o.merchant.trim() !== "" &&
    typeof o.amount === "number" && isFinite(o.amount) && o.amount !== 0 && Math.abs(o.amount) <= 10000000 && !!o.date;
}

// Salvage individually-complete transaction objects from broken/truncated output.
function salvageObjects(text: string): any[] {
  const out: any[] = [];
  const re = /\{[^{}]*\}/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    try {
      const o = JSON.parse(m[0]);
      if (validTx(o)) out.push(o);
    } catch {}
  }
  return out;
}

function extractJsonArray(text: string): any[] {
  // Tolerate models that wrap output in markdown fences or add prose.
  const fence = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const candidate = (fence ? fence[1] : text).trim();
  const start = candidate.indexOf("[");
  const end = candidate.lastIndexOf("]");
  if (start !== -1 && end > start) {
    try {
      const parsed = JSON.parse(candidate.slice(start, end + 1));
      if (Array.isArray(parsed)) return parsed;
    } catch {
      // truncated or malformed array: fall through to salvage
    }
  }
  const salvaged = salvageObjects(candidate);
  if (salvaged.length > 0) return salvaged;
  throw new Error("No JSON array found in model output");
}

// Split on line boundaries so a transaction row is never cut in half.
function chunkContent(content: string, size: number): string[] {
  const chunks: string[] = [];
  let i = 0;
  while (i < content.length) {
    let end = Math.min(i + size, content.length);
    if (end < content.length) {
      const nl = content.lastIndexOf("\n", end);
      if (nl > i + size / 2) end = nl;
    }
    chunks.push(content.slice(i, end));
    i = end;
  }
  return chunks.filter(c => c.trim().length > 0);
}

async function callModel(model: string, system: string, user: string): Promise<string> {
  const completion = await groqCreate({
    model,
    messages: [
      { role: "system", content: system },
      { role: "user", content: user }
    ],
    temperature: 0.1,
    max_tokens: 6000
  });
  return completion.choices[0]?.message?.content?.trim() || "";
}

export async function POST(req: NextRequest) {
  try {
    // Cost guard: this endpoint spends the server's AI credit, so it is rate limited.
    // Signed-in users get a per-user limit; everyone else shares a strict per-IP limit.
    const userId = await verifyUser(req);
    const rl = userId
      ? rateLimit("parse:u:" + userId, 20, 60 * 60 * 1000)
      : rateLimit("parse:ip:" + clientIp(req), 3, 10 * 60 * 1000);
    if (!rl.allowed) {
      return NextResponse.json({ error: `Too many imports right now. Try again in about ${Math.ceil(rl.retryAfterSec / 60)} minute(s).` }, { status: 429 });
    }
    if (supabaseConfigured() && !userId) {
      return NextResponse.json({ error: "Sign in to import a statement." }, { status: 401 });
    }

    const declaredBytes = Number(req.headers.get("content-length") || 0);
    if (declaredBytes > MAX_BODY_BYTES) {
      return NextResponse.json({ error: "That file is too large. Split the statement into smaller files and import them one at a time." }, { status: 413 });
    }

    const { fileContent: rawContent, fileType, pdfPassword } = await req.json();

    // Defence in depth: the browser already hides account/card numbers; mask again
    // here in case a caller skips the app and posts raw statement text directly.
    const fileContent = typeof rawContent === "string" ? maskSensitive(rawContent).masked : rawContent;

    if (!fileContent || typeof fileContent !== "string") {
      return NextResponse.json({ error: "fileContent is required." }, { status: 400 });
    }
    if (fileContent.trim().length < 20 || !/\d/.test(fileContent) || (fileContent.match(/[\x00-\x08\x0E-\x1F\uFFFD]/g) || []).length > fileContent.length * 0.05) {
      return NextResponse.json({ error: "That file is empty or unreadable. Use a CSV, Excel or text-based PDF statement, or paste the SMS text." }, { status: 422 });
    }
    if (fileContent.length > MAX_CONTENT_CHARS) {
      return NextResponse.json({ error: "That statement is too long to import in one go. Split it into smaller files (about 20 pages each) and import them one at a time." }, { status: 413 });
    }

    if (!hasGroqKey()) {
      return NextResponse.json({ error: "GROQ_API_KEY is not configured on the server." }, { status: 500 });
    }
    const prompt = `
      You are an expert UAE bank statement interpreter.
      Analyze the parsed transactional content from a ${fileType} file. It is one chunk of a larger statement; extract every transaction you can see in it.
      ${pdfPassword ? "Note: This content has been successfully decrypted using the provided file access key." : ""}

      Extract and return a raw JSON array containing transactions with these exact keys:
      "merchant" (string), "amount" (signed number in AED: money LEAVING the account - purchases, debits, fees - is NEGATIVE; money COMING IN - salary credits, deposits, refunds - is POSITIVE), "category" (best guess from exactly this list: ${CATEGORIES.join(", ")}. NEVER use the merchant name as the category. Store names, POS terminals, malls and designer boutiques are Shopping categories; Talabat/Deliveroo are Food Delivery; Netflix is Streaming; Noon/Amazon are Online Shopping; salary credits are Salary), and "date" (YYYY-MM-DD).
      Some lines carry column tags after an amount, like [Debit], [Credit], [Withdrawal], [Deposit] or [Balance]. A [Debit] or [Withdrawal] amount is money leaving (negative). A [Credit] or [Deposit] amount is money coming in (positive). A [Balance] amount is the running balance and is never a transaction amount.
      Do not output markdown code blocks, do not output any surrounding text or reasoning. Return ONLY the valid JSON array. Keep "merchant" short (under 40 characters).
    `;

    const chunks = chunkContent(fileContent, 3500);
    if (chunks.length > MAX_CHUNKS) {
      return NextResponse.json({ error: "That statement needs more chunks than the import limit allows. Split it into smaller files and import them one at a time." }, { status: 413 });
    }
    const all: any[] = [];
    let failures = 0;

    for (const chunk of chunks) {
      let done = false;
      for (const model of [PRIMARY_MODEL, FALLBACK_MODEL]) {
        try {
          const out = await callModel(model, prompt, chunk);
          const txs = extractJsonArray(out || "[]");
          all.push(...txs.filter(validTx));
          done = true;
          break;
        } catch (err: any) {
          console.warn(`parse-statement chunk failed with ${model}: ${err?.message}`);
        }
      }
      if (!done) failures++;
    }

    // De-duplicate transactions seen at chunk boundaries.
    const seen = new Set<string>();
    const transactions = all.map(t => { const mk = String(t.merchant).toLowerCase().slice(0, 12); const line = fileContent.split(/\r?\n/).find((l: string) => l.toLowerCase().includes(mk)) || ""; const category = /\b(salary|payroll|wps)\b/i.test(line) ? "Salary" : normalizeCategory(String(t.merchant), String(t.category || "")); const inc = ["Salary","Freelance & Side Income","Bonus","Refunds & Cashback","Family Support Received","Other Income"].includes(category); return { ...t, category, amount: inc ? Math.abs(Number(t.amount)) : Number(t.amount) }; }).filter(t => {
      const k = `${t.merchant}|${t.amount}|${t.date}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });

    if (transactions.length === 0) {
      return NextResponse.json({ error: "The AI could not read any transactions from that content. Try a different file or paste the raw text." }, { status: failures > 0 && failures === chunks.length ? 502 : 422 });
    }

    return NextResponse.json({ transactions, chunks: chunks.length, failedChunks: failures });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
