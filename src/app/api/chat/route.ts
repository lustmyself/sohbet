import { characters, systemPrompt } from "../../../lib/character";
import { replyStream, type Turn } from "../../../lib/model";

const MAX_TURNS = 20;

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { characterId?: unknown; history?: unknown } | null;
  const character = characters.find((c) => c.id === body?.characterId) ?? characters[0];

  const history: Turn[] = (Array.isArray(body?.history) ? body.history : [])
    .filter(
      (t: unknown): t is Turn =>
        !!t &&
        typeof (t as Turn).text === "string" &&
        ((t as Turn).role === "user" || (t as Turn).role === "char"),
    )
    .slice(-MAX_TURNS)
    .map((t: Turn) => ({ role: t.role, text: t.text.slice(0, 2000) }));

  // Gemini wants the conversation to start with the user.
  while (history.length && history[0].role !== "user") history.shift();
  if (!history.length || history[history.length - 1].role !== "user" || !history[history.length - 1].text.trim()) {
    return Response.json({ error: "Mesaj boş olamaz." }, { status: 400 });
  }

  try {
    const stream = await replyStream(systemPrompt(character), history);
    return new Response(stream, {
      headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
    });
  } catch (e) {
    console.error(e);
    return Response.json({ error: "Yanıt üretilemedi." }, { status: 502 });
  }
}
