import { mockReply } from "./mockReply";

export type Turn = { role: "user" | "char"; text: string };

// Returns a stream of reply text. Uses Gemini when GEMINI_API_KEY is set,
// otherwise the free canned replies, so the demo keeps costing 0 TL.
export async function replyStream(system: string, history: Turn[]): Promise<ReadableStream<Uint8Array>> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return mockStream(history[history.length - 1]?.text ?? "");
  return geminiStream(key, system, history);
}

function mockStream(userText: string): ReadableStream<Uint8Array> {
  const words = mockReply(userText).split(/(\s+)/);
  const enc = new TextEncoder();
  return new ReadableStream({
    async start(controller) {
      await new Promise((r) => setTimeout(r, 400));
      for (const w of words) {
        controller.enqueue(enc.encode(w));
        await new Promise((r) => setTimeout(r, 35));
      }
      controller.close();
    },
  });
}

async function geminiStream(key: string, system: string, history: Turn[]): Promise<ReadableStream<Uint8Array>> {
  const model = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: system }] },
        contents: history.map((t) => ({ role: t.role === "user" ? "user" : "model", parts: [{ text: t.text }] })),
        generationConfig: { maxOutputTokens: Number(process.env.MAX_OUTPUT_TOKENS || 400), temperature: 0.9 },
      }),
    },
  );
  if (!res.ok || !res.body) {
    const detail = await res.text().catch(() => "");
    throw new Error(`Gemini ${res.status}: ${detail.slice(0, 300)}`);
  }

  // Turn Gemini's server-sent events into plain text chunks.
  const enc = new TextEncoder();
  const dec = new TextDecoder();
  const reader = res.body.getReader();
  let buf = "";
  return new ReadableStream({
    async pull(controller) {
      for (;;) {
        const nl = buf.indexOf("\n");
        if (nl >= 0) {
          const line = buf.slice(0, nl).trim();
          buf = buf.slice(nl + 1);
          if (!line.startsWith("data:")) continue;
          try {
            const j = JSON.parse(line.slice(5));
            const text = (j.candidates?.[0]?.content?.parts ?? [])
              .map((p: { text?: string }) => p.text ?? "")
              .join("");
            if (text) {
              controller.enqueue(enc.encode(text));
              return;
            }
          } catch {}
          continue;
        }
        const { done, value } = await reader.read();
        if (done) {
          controller.close();
          return;
        }
        buf += dec.decode(value, { stream: true });
      }
    },
    cancel() {
      reader.cancel().catch(() => {});
    },
  });
}
