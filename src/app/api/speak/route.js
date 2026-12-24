import { NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";
import {
  buildSpeakRequestPayload,
  isRawPcmMimeType,
  parseSampleRate,
  pcmToWav,
} from "@/lib/audio";

export const runtime = "nodejs";

const MAX_TTS_CHARS = 600;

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

  const rawText = typeof body?.text === "string" ? body.text.trim() : "";
  if (!rawText) {
    return NextResponse.json(
      { error: "No text was provided to read aloud." },
      { status: 400 }
    );
  }

  if (rawText.length > MAX_TTS_CHARS) {
    return NextResponse.json(
      { error: `Text is too long (maximum ${MAX_TTS_CHARS} characters).` },
      { status: 400 }
    );
  }

  const model = (process.env.GEMINI_TTS_MODEL || "gemini-3.8-flash-tts").trim();

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { apiVersion: "v1beta" },
    });

    const payload = buildSpeakRequestPayload(rawText);
    const response = await ai.models.generateContent({
      model,
      ...payload,
    });

    const parts = response?.candidates?.[0]?.content?.parts || [];
    const audioPart = parts.find((p) => p?.inlineData?.data);
    const inlineData = audioPart?.inlineData;

    if (!inlineData?.data) {
      return NextResponse.json(
        { error: "No audio was returned by the voice service." },
        { status: 502 }
      );
    }

    const rawBytes = Buffer.from(inlineData.data, "base64");
    const mimeType = inlineData.mimeType || "audio/L16;codec=pcm;rate=24000";

    let outputBytes = rawBytes;
    let outputMime = mimeType;

    // Gemini TTS typically returns headerless 24kHz 16-bit mono PCM; wrap in WAV
    if (isRawPcmMimeType(mimeType)) {
      const sampleRate = parseSampleRate(mimeType, 24000);
      outputBytes = pcmToWav(rawBytes, {
        sampleRate,
        channels: 1,
        bitDepth: 16,
      });
      outputMime = "audio/wav";
    }

    return new NextResponse(outputBytes, {
      status: 200,
      headers: {
        "Content-Type": outputMime,
        "Content-Length": String(outputBytes.length),
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("TTS request failed:", error?.message || "Unknown error");
    return NextResponse.json(
      { error: "Voice playback is unavailable right now. The written Urdu summary is still above." },
      { status: 502 }
    );
  }
}
