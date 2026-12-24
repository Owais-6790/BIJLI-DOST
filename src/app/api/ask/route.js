import { NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";
import { buildAskPrompt, sanitizeAskPayload } from "@/lib/billAsk";

export const runtime = "nodejs";

export async function POST(request) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "Server configuration error: GEMINI_API_KEY is missing." },
      { status: 500 }
    );
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid request payload." },
      { status: 400 }
    );
  }

  const sanitized = sanitizeAskPayload(body);
  if (!sanitized.valid) {
    return NextResponse.json(
      { error: sanitized.error },
      { status: 400 }
    );
  }

  const model = (process.env.GEMINI_MODEL || "gemini-3.7-flash").trim();
  const prompt = buildAskPrompt({
    question: sanitized.question,
    confirmedBill: sanitized.confirmedBill,
    comparison: sanitized.comparison,
  });

  try {
    const ai = new GoogleGenAI({ apiKey });
    const response = await ai.models.generateContent({
      model,
      contents: [
        {
          role: "user",
          parts: [{ text: prompt }],
        },
      ],
      config: {
        temperature: 0.2,
      },
    });

    const answer =
      typeof response?.text === "string" ? response.text.trim() : "";

    if (!answer) {
      return NextResponse.json(
        { error: "No answer was returned. Please try asking again." },
        { status: 502 }
      );
    }

    return NextResponse.json({ answer });
  } catch (error) {
    const status = error?.status || 502;
    console.error("Bill Q&A request failed:", error?.message || "Unknown error");
    return NextResponse.json(
      {
        error:
          "Could not answer your question right now. Please check your connection and try again.",
      },
      { status: status >= 400 && status < 600 ? status : 502 }
    );
  }
}
