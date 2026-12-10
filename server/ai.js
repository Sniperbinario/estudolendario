const crypto = require("crypto");

const DEFAULT_MODEL = "gpt-5-mini";

function extractOutputText(response) {
  return (response?.output || [])
    .flatMap((item) => (item?.type === "message" ? item.content || [] : []))
    .filter((item) => item?.type === "output_text" && item.text)
    .map((item) => item.text.trim())
    .filter(Boolean)
    .join("\n\n");
}

function safetyIdentifier(value) {
  const secret = process.env.SESSION_SECRET || process.env.FIREBASE_CONFIG_JSON || "estudo-lendario";
  return crypto.createHmac("sha256", secret)
    .update(String(value || "anonymous"))
    .digest("hex")
    .slice(0, 48);
}

async function createAssistantReply({ instructions, input, safetyId, maxOutputTokens = 500, timeoutMs = 30000, textFormat = null, maxInputChars = 12000 }) {
  if (!process.env.OPENAI_API_KEY) {
    const error = new Error("A LIA ainda não foi configurada neste ambiente.");
    error.status = 503;
    throw error;
  }

  const model = process.env.OPENAI_MODEL || DEFAULT_MODEL;
  let response;
  try {
    response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
      },
      body: JSON.stringify({
        model,
        instructions: String(instructions || "").slice(0, 6000),
        input: String(input || "").slice(0, Math.min(80000, Math.max(1000, Number(maxInputChars) || 12000))),
        reasoning: { effort: "low" },
        max_output_tokens: maxOutputTokens,
        store: false,
        safety_identifier: safetyIdentifier(safetyId),
        ...(textFormat ? { text: { format: textFormat } } : {}),
      }),
      signal: AbortSignal.timeout(Math.min(90000, Math.max(5000, Number(timeoutMs) || 30000))),
    });
  } catch (cause) {
    if (["TimeoutError", "AbortError"].includes(cause?.name)) {
      const error = new Error("A LIA levou mais tempo que o esperado para analisar o edital. Tente novamente; nenhum cronograma foi salvo.");
      error.status = 504;
      throw error;
    }
    throw cause;
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    console.error("OpenAI Responses API error", response.status, data?.error?.code || data?.error?.type || "unknown");
    const error = new Error("A LIA demorou para responder. Tente novamente em instantes.");
    error.status = 503;
    throw error;
  }

  const reply = extractOutputText(data);
  const incomplete = data.status === "incomplete";
  if (!reply) {
    const error = new Error("A LIA não conseguiu formar uma resposta. Tente novamente.");
    error.status = 503;
    error.incomplete = incomplete;
    throw error;
  }

  return {
    reply,
    model,
    requestId: data.id || null,
    incomplete,
    usage: data.usage || {},
  };
}

module.exports = { DEFAULT_MODEL, extractOutputText, safetyIdentifier, createAssistantReply };
