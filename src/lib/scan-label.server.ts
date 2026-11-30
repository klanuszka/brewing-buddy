import { GatewayError, streamChatCompletion } from "@lovable.dev/ai-gateway";

const MODEL = "google/gemini-3.8-flash";

const PROMPT =
  "Read this coffee or tea package label and summarize it in 2 short English sentences: exact name, coffee/tea type, origin, flavor notes, and any printed brewing instructions. Do not invent missing details.";

export type ScanResult =
  | { text: string; elapsedMs: number; thoughtsTokenCount: number; candidatesTokenCount: number }
  | { error: string; status?: number | undefined; message?: string; elapsedMs?: number };

// Calls the Lovable AI Gateway. The SDK already retries safe 429/503 cases itself.
export async function scanLabelWithGemini(imageBase64: string): Promise<ScanResult> {
  const started = Date.now();
  try {
    const stream = await streamChatCompletion({
      model: MODEL,
      temperature: 0.1,
      reasoning_effort: "minimal",
      stream_options: { include_usage: true },
      messages: [
        {
          role: "user",
          content: [
            { type: "text", text: PROMPT },
            { type: "image_url", image_url: { url: `data:image/jpeg;base64,${imageBase64}` } },
          ],
        },
      ],
    });
    let text = "";
    let thoughts = 0;
    let output = 0;
    for await (const ev of stream) {
      if ("error" in ev && ev.error) {
        const err = ev.error as { message?: string };
        return { error: "upstream_error", message: err.message ?? "Stream error", elapsedMs: Date.now() - started };
      }
      text += ev.choices?.[0]?.delta?.content ?? "";
      if (ev.usage) {
        output = ev.usage.completion_tokens ?? output;
        thoughts = ev.usage.completion_tokens_details?.reasoning_tokens ?? thoughts;
      }
    }
    const elapsedMs = Date.now() - started;
    text = text.trim();
    if (!text) return { error: "empty", elapsedMs };
    return { text, elapsedMs, thoughtsTokenCount: thoughts, candidatesTokenCount: output };
  } catch (e) {
    const elapsedMs = Date.now() - started;
    if (e instanceof GatewayError) {
      console.error(`Gateway failed [${e.code} ${e.httpStatus ?? ""}]: ${e.message}`, e.ids);
      return { error: e.code, status: e.httpStatus, message: e.message, elapsedMs };
    }
    throw e;
  }
}
