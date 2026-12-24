import { NextResponse } from "next/server";
import { GoogleGenAI, Type } from "@google/genai";
import {
  ALLOWED_IMAGE_MIME_TYPES,
  MAX_IMAGE_BYTES,
  sanitizeExtractedBill,
} from "@/lib/billValidation";

export const runtime = "nodejs";

const EXTRACTION_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    billingMonth: {
      type: Type.STRING,
      nullable: true,
      description:
        "Visible billing month formatted as YYYY-MM (e.g. '2025-03'). Null if missing, blurry, or not a bill.",
    },
    unitsConsumed: {
      type: Type.NUMBER,
      nullable: true,
      description:
        "Visible total electricity units (kWh) consumed for the current billing cycle. Null if unreadable. Never calculate.",
    },
    amountDue: {
      type: Type.NUMBER,
      nullable: true,
      description:
        "Visible payable amount due in PKR (digits only, before late surcharge if both shown). Null if unreadable.",
    },
    dueDate: {
      type: Type.STRING,
      nullable: true,
      description:
        "Visible payment due date exactly as shown. Null if unreadable.",
    },
    history: {
      type: Type.ARRAY,
      description:
        "Visible monthly consumption history table/chart entries (month label and units). Empty array if not visible or unreadable.",
      items: {
        type: Type.OBJECT,
        properties: {
          month: {
            type: Type.STRING,
            description:
              "Month formatted as YYYY-MM (e.g. '2024-03', '2025-02', '2025-03'). The K-Electric chart runs oldest to newest, ends at the billing month, and may show the year only above the chart. If the year is truly unclear, return just the visible month label (e.g. 'Feb').",
          },
          units: {
            type: Type.NUMBER,
            description: "Visible units (kWh) for that month.",
          },
        },
        required: ["month", "units"],
      },
    },
  },
  required: ["billingMonth", "unitsConsumed", "amountDue", "dueDate", "history"],
};

const EXTRACTION_PROMPT = [
  "You extract ONLY clearly visible billing fields from an electricity bill image (e.g. K-Electric / Pakistan utility bill).",
  "Rules:",
  "1. If the image is NOT an electricity bill, return null for all nullable fields and [] for history.",
  "2. If a field is missing, cut off, blurry, or uncertain, return null. NEVER guess, infer, or estimate missing units.",
  "3. Format billingMonth and history[].month as YYYY-MM (e.g. '2025-03'). Note that the K-Electric consumption history chart runs oldest to newest, ends at the billing month, and may display the year only above the chart.",
  "4. NEVER perform arithmetic.",
  "5. Strictly ignore and do NOT include personal identifiers: customer name, home address, phone number, account number, consumer ID, meter number, or QR contents.",
  "6. Return JSON only matching the provided schema.",
].join("\n");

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

  const imageBase64 = typeof body?.imageBase64 === "string" ? body.imageBase64.trim() : "";
  const mimeType = typeof body?.mimeType === "string" ? body.mimeType.trim() : "";

  if (!imageBase64) {
    return NextResponse.json(
      { error: "No image data was provided." },
      { status: 400 }
    );
  }

  if (!ALLOWED_IMAGE_MIME_TYPES.includes(mimeType)) {
    return NextResponse.json(
      { error: "Only JPG and PNG images are supported." },
      { status: 400 }
    );
  }

  const approxBytes = Math.ceil((imageBase64.length * 3) / 4);
  if (approxBytes > MAX_IMAGE_BYTES) {
    return NextResponse.json(
      { error: "Image is too large. Please upload a photo under 4 MB." },
      { status: 413 }
    );
  }

  const model = (process.env.GEMINI_MODEL || "gemini-3.7-flash").trim();

  try {
    const ai = new GoogleGenAI({ apiKey });
    const response = await ai.models.generateContent({
      model,
      contents: [
        {
          role: "user",
          parts: [
            {
              inlineData: {
                mimeType,
                data: imageBase64,
              },
            },
            {
              text: EXTRACTION_PROMPT,
            },
          ],
        },
      ],
      config: {
        responseMimeType: "application/json",
        responseSchema: EXTRACTION_SCHEMA,
        temperature: 0,
      },
    });

    const rawText = response?.text;
    if (!rawText || typeof rawText !== "string") {
      return NextResponse.json(sanitizeExtractedBill(null));
    }

    let parsed;
    try {
      parsed = JSON.parse(rawText);
    } catch {
      return NextResponse.json(
        { error: "Could not parse the extracted bill response. Please enter values manually." },
        { status: 422 }
      );
    }

    const sanitized = sanitizeExtractedBill(parsed);
    return NextResponse.json(sanitized);
  } catch (error) {
    const status = error?.status || 502;
    console.error("Bill extraction request failed:", error?.message || "Unknown error");
    return NextResponse.json(
      {
        error:
          "Could not analyze this image right now. Please try again or enter the bill details manually.",
      },
      { status: status >= 400 && status < 600 ? status : 502 }
    );
  }
}
