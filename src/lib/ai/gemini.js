const GEMINI_API_BASE =
  "https://generativelanguage.googleapis.com/v1beta/models";
const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";
const REQUEST_TIMEOUT_MS = 20_000;

function createAiError(message, status = 500, code = "AI_ERROR") {
  const err = new Error(message);
  err.status = status;
  err.code = code;
  return err;
}

function stripJsonFences(text) {
  const trimmed = String(text || "").trim();
  if (trimmed.startsWith("```")) {
    return trimmed
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/, "")
      .trim();
  }
  return trimmed;
}

/**
 * Call Gemini REST API (`generateContent`) and return parsed structured JSON.
 * Supports optional `image: { base64, mimeType }` for multimodal inputs.
 */
export async function generateStructuredJson({
  systemPrompt,
  userPrompt,
  responseSchema,
  image = null,
}) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw createAiError(
      "Fitur AI belum dikonfigurasi. Tambahkan GEMINI_API_KEY di server untuk mengaktifkan analisis resep.",
      503,
      "AI_NOT_CONFIGURED"
    );
  }

  const model = process.env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL;
  const endpoint = `${GEMINI_API_BASE}/${encodeURIComponent(model)}:generateContent`;

  const userParts = [{ text: String(userPrompt || "") }];
  if (image?.base64 && image?.mimeType) {
    userParts.push({
      inlineData: {
        mimeType: image.mimeType,
        data: image.base64,
      },
    });
  }

  const payload = {
    systemInstruction: {
      parts: [{ text: String(systemPrompt || "") }],
    },
    contents: [
      {
        role: "user",
        parts: userParts,
      },
    ],
    generationConfig: {
      responseMimeType: "application/json",
      responseJsonSchema: responseSchema,
      temperature: 0.1,
    },
  };

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  let response;
  try {
    response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
  } catch (err) {
    if (err?.name === "AbortError") {
      throw createAiError(
        "Permintaan ke layanan AI melebihi batas waktu (20 detik). Silakan coba lagi.",
        504,
        "AI_TIMEOUT"
      );
    }
    throw createAiError(
      "Gagal terhubung ke layanan AI. Periksa koneksi internet server lalu coba lagi.",
      502,
      "AI_NETWORK_ERROR"
    );
  } finally {
    clearTimeout(timeoutId);
  }

  if (response.status === 429) {
    throw createAiError(
      "Kuota atau batas permintaan AI sedang penuh. Silakan tunggu sebentar lalu coba lagi.",
      429,
      "AI_RATE_LIMITED"
    );
  }

  const rawBody = await response.json().catch(() => null);

  if (!response.ok) {
    const status = response.status >= 500 ? 502 : response.status;
    if (response.status === 401 || response.status === 403) {
      throw createAiError(
        "Konfigurasi kunci AI tidak valid atau ditolak oleh layanan AI.",
        502,
        "AI_AUTH_ERROR"
      );
    }
    const apiMessage = rawBody?.error?.message;
    console.error("[gemini] API error:", response.status, apiMessage || "");
    throw createAiError(
      "Layanan AI tidak dapat memproses permintaan saat ini. Silakan coba lagi.",
      status,
      "AI_API_ERROR"
    );
  }

  const parts = rawBody?.candidates?.[0]?.content?.parts;
  const textOutput = Array.isArray(parts)
    ? parts
        .map((part) => (typeof part?.text === "string" ? part.text : ""))
        .join("")
    : "";

  if (!textOutput.trim()) {
    throw createAiError(
      "AI tidak mengembalikan hasil yang dapat dibaca. Silakan coba perjelas teks resep.",
      502,
      "AI_EMPTY_RESPONSE"
    );
  }

  try {
    return JSON.parse(stripJsonFences(textOutput));
  } catch {
    throw createAiError(
      "Format respons AI tidak valid. Silakan coba analisis ulang.",
      502,
      "AI_INVALID_JSON"
    );
  }
}
