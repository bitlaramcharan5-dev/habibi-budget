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
    const { message, history, activeAgent, userProfile } = await req.json();

    if (!process.env.GROQ_API_KEY) {
      return NextResponse.json({ error: "GROQ_API_KEY is not configured on the server." }, { status: 500 });
    }

    const selectedAgent = AGENTS[activeAgent as keyof typeof AGENTS] || AGENTS.ORCHESTRATOR;
    const contextStr = `User Profile: Name: ${userProfile?.full_name}, Tier: ${userProfile?.tier}, Salary: ${userProfile?.salary_aed} AED, Area: ${userProfile?.lifestyle_area}.`;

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
