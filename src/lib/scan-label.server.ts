const GEMINI_URL =
  "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent";

const PROMPT =
  "Read this coffee or tea package label and summarize it in 2 short English sentences: exact name, coffee/tea type, origin, flavor notes, and any printed brewing instructions. Do not invent missing details.";

export type ScanResult =
  | { text: string; elapsedMs: number; thoughtsTokenCount: number; candidatesTokenCount: number }
  | { error: string; status?: number; message?: string; elapsedMs?: number };

// Tried in order: on HTTP 400 we fall back to the next thinking config.
const THINKING_CONFIGS: (Record<string, unknown> | undefined)[] = [
  { thinkingLevel: "minimal" },
  { thinkingBudget: 0 },
  undefined,
];

export async function scanLabelWithGemini(imageBase64: string): Promise<ScanResult> {
  const key = (process.env["GEMINI_API_KEY"] ?? "").trim();
  if (!key) return { error: "missing_api_key" };

  const started = Date.now();
  let res: Response | undefined;
  let body = "";
  for (const thinkingConfig of THINKING_CONFIGS) {
    res = await fetch(GEMINI_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        contents: [
          { parts: [{ text: PROMPT }, { inline_data: { mime_type: "image/jpeg", data: imageBase64 } }] },
        ],
        generationConfig: { temperature: 0.1, ...(thinkingConfig ? { thinkingConfig } : {}) },
      }),
    });
    if (res.status !== 400) break;
    body = await res.text();
    console.warn(`Gemini 400 with thinkingConfig=${JSON.stringify(thinkingConfig)}: ${body}`);
  }
  const elapsedMs = Date.now() - started;

  if (!res!.ok) {
    if (res!.status !== 400) body = await res!.text();
    let message = body;
    try {
      message = (JSON.parse(body) as { error?: { message?: string } }).error?.message ?? body;
    } catch {
      // keep raw body
    }
    console.error(`Gemini failed [${res!.status}]: ${body}`);
    return { error: "upstream_error", status: res!.status, message, elapsedMs };
  }
  const json = (await res!.json()) as {
    candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] } }[];
    usageMetadata?: { thoughtsTokenCount?: number; candidatesTokenCount?: number };
  };
  const text = json.candidates?.[0]?.content?.parts
    ?.filter((p) => !p.thought)
    .map((p) => p.text ?? "")
    .join("")
    .trim();
  if (!text) return { error: "empty", elapsedMs };
  return {
    text,
    elapsedMs,
    thoughtsTokenCount: json.usageMetadata?.thoughtsTokenCount ?? 0,
    candidatesTokenCount: json.usageMetadata?.candidatesTokenCount ?? 0,
  };
}
