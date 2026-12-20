import { mockReply } from "../../../lib/mockReply";

// Streams the reply word by word, the same way a real model API would.
// To go live, swap mockReply() for a model call and keep the stream shape.
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { message?: unknown } | null;
  const message = typeof body?.message === "string" ? body.message.slice(0, 2000) : "";
  if (!message.trim()) {
    return Response.json({ error: "Mesaj boş olamaz." }, { status: 400 });
  }

  const reply = mockReply(message);
  const words = reply.split(/(\s+)/);
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      await new Promise((r) => setTimeout(r, 400));
      for (const w of words) {
        controller.enqueue(encoder.encode(w));
        await new Promise((r) => setTimeout(r, 35));
      }
      controller.close();
    },
  });

  return new Response(stream, {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
  });
}
