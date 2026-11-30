const GEMINI_URL =
  "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent";

const PROMPT = `You are reading a photo of a specialty coffee or tea label.
Extract: the coffee/tea name (include pinyin if the name is Chinese), type, origin, roast level or processing, flavor notes, and any brewing instructions printed on the label (water temperature, time, ratio, method).
Reply with exactly 2 concise English sentences, plain text, no markdown. If something is not on the label, leave it out. If the image is not a coffee or tea label, reply "No coffee or tea label detected."`;

export async function scanLabelWithGemini(imageBase64: string): Promise<{ text: string } | { error: string }> {
  const key = process.env["GEMINI_API_KEY"];
  if (!key) return { error: "not_configured" };

  const res = await fetch(GEMINI_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify({
      contents: [
        { parts: [{ text: PROMPT }, { inline_data: { mime_type: "image/jpeg", data: imageBase64 } }] },
      ],
      generationConfig: { temperature: 0.2, maxOutputTokens: 400 },
    }),
  });
  if (!res.ok) {
    console.error(`Gemini failed [${res.status}]: ${await res.text()}`);
    return { error: "provider_failed" };
  }
  const json = (await res.json()) as {
    candidates?: { content?: { parts?: { text?: string }[] } }[];
  };
  const text = json.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("").trim();
  if (!text) return { error: "empty" };
  return { text };
}
