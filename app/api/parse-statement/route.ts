import { NextRequest, NextResponse } from "next/server";
import { groqCreate, hasGroqKey } from "@/lib/groqPool";
import { CATEGORIES, normalizeCategory } from "@/lib/categories";


// Verified live on this key 2026-11-28 (llama3-8b-8192 from the blueprint is decommissioned).
const PRIMARY_MODEL = process.env.GROQ_PARSE_MODEL || "qwen/qwen3.8-27b";
const FALLBACK_MODEL = process.env.GROQ_PARSE_MODEL_FALLBACK || "openai/gpt-oss-120b";
// Llama 4 Scout/Maverick were shut down on Groq in 2026; Qwen3-VL is the current vision model.
const VISION_MODEL = process.env.GROQ_VISION_MODEL || "qwen/qwen3-vl-32b-instruct";
const VISION_FALLBACK = process.env.GROQ_VISION_MODEL_FALLBACK || "qwen/qwen3-vl-8b-instruct";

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

async function callVision(model: string, prompt: string, dataUrl: string): Promise<string> {
  const completion = await groqCreate({
    model,
    messages: [{ role: "user", content: [
      { type: "text", text: prompt },
      { type: "image_url", image_url: { url: dataUrl } }
    ] as any }],
    temperature: 0.1,
    max_tokens: 3000
  });
  return completion.choices[0]?.message?.content?.trim() || "";
}

export async function POST(req: NextRequest) {
  try {
    const { fileContent, fileType, pdfPassword } = await req.json();

    if (!fileContent || typeof fileContent !== "string") {
      return NextResponse.json({ error: "fileContent is required." }, { status: 400 });
    }

    // A photo of a receipt or bill: read it with a vision model into the same transaction shape.
    if (fileType === "receipt-image") {
      if (!fileContent.startsWith("data:image/")) {
        return NextResponse.json({ error: "That does not look like a photo. Choose a picture of the receipt." }, { status: 422 });
      }
      if (!hasGroqKey()) {
        return NextResponse.json({ error: "GROQ_API_KEY is not configured on the server." }, { status: 500 });
      }
      const vPrompt = `You are reading a photo of a UAE receipt, bill or invoice. Extract the purchases and return a raw JSON array of transactions with these exact keys:
"merchant" (string, the shop or issuer name, under 40 characters), "amount" (signed number in AED: money the user PAID is NEGATIVE; a refund or money received is POSITIVE; convert other currencies to AED only if the receipt clearly shows the AED amount, otherwise use the shown amount), "category" (best guess from exactly this list: ${CATEGORIES.join(", ")}), and "date" (YYYY-MM-DD; use the receipt's date, or today's date if none is readable).
For a single-total receipt (like a restaurant or supermarket bill), return one transaction with the grand total including VAT. For an itemised bill, you may return one transaction per line item instead. Never invent amounts that are not visible.
Do not output markdown code blocks or any surrounding text. Return ONLY the valid JSON array.`;
      let txs: any[] = [];
      let lastErr = "";
      const errs: string[] = [];
      for (const model of [VISION_MODEL, VISION_FALLBACK]) {
        try {
          const out = await callVision(model, vPrompt, fileContent);
          txs = extractJsonArray(out || "[]");
          break;
        } catch (err: any) {
          lastErr = err?.message || "vision read failed";
          errs.push(`${model}: ${String(lastErr).slice(0, 160)}`);
          console.warn(`receipt-image failed with ${model}: ${lastErr}`);
        }
      }
      lastErr = errs.join(" || ") || lastErr;
      // Temporary diagnosis: list the models this key can actually use.
      try {
        const k = (await import("@/lib/groqPool")).groqKeys()[0];
        const lr = await fetch("https://api.groq.com/openai/v1/models", { headers: { Authorization: `Bearer ${k}` } });
        const lj = await lr.json();
        const ids = (lj?.data || []).map((x: any) => x.id).filter((id: string) => /vl|vision|scout|maverick|pixtral|gemma/i.test(id));
        lastErr += " | available: " + ids.join(", ").slice(0, 300);
      } catch (e: any) { lastErr += " | model list failed"; }
      const transactions = txs.filter(validTx).map(t => { const category = normalizeCategory(String(t.merchant), String(t.category || "")); const inc = ["Salary","Freelance & Side Income","Bonus","Refunds & Cashback","Family Support Received","Other Income"].includes(category); return { ...t, category, amount: inc ? Math.abs(Number(t.amount)) : Number(t.amount) }; });
      if (!transactions.length) {
        return NextResponse.json({ error: `Could not read any amounts from that photo. Try a clearer, well-lit shot of the receipt.${lastErr ? " [" + String(lastErr).slice(0, 200) + "]" : ""}` }, { status: lastErr ? 502 : 422 });
      }
      return NextResponse.json({ transactions, chunks: 1, failedChunks: 0 });
    }
    if (fileContent.trim().length < 20 || !/\d/.test(fileContent) || (fileContent.match(/[\x00-\x08\x0E-\x1F\uFFFD]/g) || []).length > fileContent.length * 0.05) {
      return NextResponse.json({ error: "That file is empty or unreadable. Use a CSV, Excel or text-based PDF statement, or paste the SMS text." }, { status: 422 });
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

