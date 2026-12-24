/**
 * Parses sample rate from a MIME type string such as
 * "audio/L16;codec=pcm;rate=24000". Defaults to 24000 Hz.
 */
export function parseSampleRate(mimeType, fallback = 24000) {
  if (typeof mimeType !== "string") return fallback;
  const match = mimeType.match(/rate=(\d+)/i);
  if (!match) return fallback;
  const parsed = Number(match[1]);
  return Number.isFinite(parsed) && parsed >= 8000 && parsed <= 96000
    ? parsed
    : fallback;
}

/**
 * Returns true if the MIME type represents raw PCM audio that needs a WAV header.
 */
export function isRawPcmMimeType(mimeType) {
  if (typeof mimeType !== "string") return true;
  const lower = mimeType.toLowerCase();
  if (lower.includes("wav") || lower.includes("mpeg") || lower.includes("mp3") || lower.includes("ogg")) {
    return false;
  }
  return lower.includes("pcm") || lower.includes("l16") || lower.startsWith("audio/");
}

/**
 * Wraps headerless 16-bit signed little-endian PCM bytes in a standard
 * 44-byte RIFF/WAVE header so browsers can play it in an <audio> element.
 */
export function pcmToWav(
  pcmBuffer,
  { sampleRate = 24000, channels = 1, bitDepth = 16 } = {}
) {
  const data = Buffer.isBuffer(pcmBuffer) ? pcmBuffer : Buffer.from(pcmBuffer);
  const byteRate = (sampleRate * channels * bitDepth) / 8;
  const blockAlign = (channels * bitDepth) / 8;
  const header = Buffer.alloc(44);

  header.write("RIFF", 0);
  header.writeUInt32LE(36 + data.length, 4);
  header.write("WAVE", 8);
  header.write("fmt ", 12);
  header.writeUInt32LE(16, 16); // PCM chunk size
  header.writeUInt16LE(1, 20); // Audio format: 1 = PCM
  header.writeUInt16LE(channels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitDepth, 34);
  header.write("data", 36);
  header.writeUInt32LE(data.length, 40);

  return Buffer.concat([header, data]);
}

/**
 * Builds the Gemini TTS request payload with ONLY the verbatim spoken text
 * (no instructions, labels, or prefixes).
 */
export function buildSpeakRequestPayload(text) {
  const spokenText = typeof text === "string" ? text.trim() : "";
  return {
    contents: [
      {
        role: "user",
        parts: [{ text: spokenText }],
      },
    ],
    config: {
      responseModalities: ["AUDIO"],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: {
            voiceName: "Kore",
          },
        },
        languageCode: "ur-PK",
      },
    },
  };
}
