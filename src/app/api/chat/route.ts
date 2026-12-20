import { latestConversation } from "../../../lib/account";
import { characters, systemPrompt } from "../../../lib/character";
import { replyStream, type Turn } from "../../../lib/model";
import { authEnabled } from "../../../lib/supabase/config";
import { supabaseServer } from "../../../lib/supabase/server";

const MAX_TURNS = 20;

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as
    | { characterId?: unknown; history?: unknown; message?: unknown }
    | null;
  const character = characters.find((c) => c.id === body?.characterId) ?? characters[0];
  const system = systemPrompt(character);

  if (!authEnabled) return demoMode(system, body?.history);

  // Account mode: limits and history are checked on the server, never trusted from the browser.
  const text = typeof body?.message === "string" ? body.message.trim().slice(0, 2000) : "";
  if (!text) return Response.json({ error: "Mesaj boş olamaz." }, { status: 400 });

  const supabase = await supabaseServer();
  const { data: auth, error: authErr } = await supabase.auth.getUser();
  const user = auth.user;
  if (!user) {
    // A network problem reaching Supabase is not the same as being signed out.
    if (authErr && authErr.name !== "AuthSessionMissingError" && (authErr.status ?? 0) !== 401 && (authErr.status ?? 0) !== 403) {
      console.error("Supabase auth check failed:", authErr.name, authErr.status, authErr.message);
      return Response.json({ error: "Bağlantı sorunu oldu, tekrar dener misin?" }, { status: 503 });
    }
    return Response.json({ error: "Devam etmek için giriş yap." }, { status: 401 });
  }

  // Cheap check first, so a user with no messages left never triggers a paid model call.
  if ((await remainingMessages(supabase, user.id)) <= 0) {
    return Response.json({ error: "Bugünkü mesaj hakkın bitti.", code: "limit" }, { status: 429 });
  }

  const conv = await latestConversation(supabase, user.id, character.id, true);
  if (!conv) return Response.json({ error: "Sohbet açılamadı." }, { status: 500 });

  const { data: rows } = await supabase
    .from("messages")
    .select("role, text")
    .eq("conversation_id", conv)
    .order("id", { ascending: false })
    .limit(MAX_TURNS - 1);
  const history: Turn[] = [...((rows ?? []).reverse() as Turn[]), { role: "user", text }];
  while (history.length && history[0].role !== "user") history.shift();

  let upstream: ReadableStream<Uint8Array>;
  try {
    upstream = await replyStream(system, history);
  } catch (e) {
    // The model failed before replying: nothing is charged to the user's allowance.
    console.error(e);
    return Response.json({ error: "Yanıt üretilemedi, birazdan tekrar dene." }, { status: 502 });
  }

  const { data: left, error: quotaErr } = await supabase.rpc("consume_allowance", { kind: "message" });
  if (quotaErr || left === -1) {
    upstream.cancel().catch(() => {});
    return quotaErr
      ? Response.json({ error: "Şu an yanıt veremiyorum." }, { status: 500 })
      : Response.json({ error: "Bugünkü mesaj hakkın bitti.", code: "limit" }, { status: 429 });
  }

  await supabase.from("messages").insert({ conversation_id: conv, user_id: user.id, role: "user", text });

  // Pass the reply through to the browser and save it once it is complete.
  const dec = new TextDecoder();
  let full = "";
  const saving = new TransformStream<Uint8Array, Uint8Array>({
    transform(chunk, controller) {
      full += dec.decode(chunk, { stream: true });
      controller.enqueue(chunk);
    },
    async flush() {
      const reply = full.trim();
      if (reply) {
        await supabase.from("messages").insert({ conversation_id: conv, user_id: user.id, role: "char", text: reply.slice(0, 4000) });
        await supabase.from("conversations").update({ updated_at: new Date().toISOString() }).eq("id", conv);
      }
    },
  });

  return new Response(upstream.pipeThrough(saving), {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Messages-Left": String(left),
    },
  });
}

async function remainingMessages(supabase: Awaited<ReturnType<typeof supabaseServer>>, userId: string) {
  const day = new Date().toLocaleDateString("en-CA", { timeZone: "Europe/Istanbul" });
  const [{ data: profile }, { data: limits }, { data: usage }] = await Promise.all([
    supabase.from("profiles").select("plan, premium_until").eq("id", userId).maybeSingle(),
    supabase.from("plan_limits").select("*"),
    supabase.from("daily_usage").select("messages").eq("user_id", userId).eq("day", day).maybeSingle(),
  ]);
  const premium = profile?.plan === "premium" && (!profile.premium_until || new Date(profile.premium_until) > new Date());
  const lim = limits?.find((l) => l.plan === (premium ? "premium" : "free"))?.messages_per_day ?? 0;
  return lim - (usage?.messages ?? 0);
}

async function demoMode(system: string, raw: unknown) {
  const history: Turn[] = (Array.isArray(raw) ? raw : [])
    .filter(
      (t: unknown): t is Turn =>
        !!t && typeof (t as Turn).text === "string" && ((t as Turn).role === "user" || (t as Turn).role === "char"),
    )
    .slice(-MAX_TURNS)
    .map((t: Turn) => ({ role: t.role, text: t.text.slice(0, 2000) }));
  while (history.length && history[0].role !== "user") history.shift();
  const last = history[history.length - 1];
  if (!last || last.role !== "user" || !last.text.trim()) {
    return Response.json({ error: "Mesaj boş olamaz." }, { status: 400 });
  }
  try {
    const stream = await replyStream(system, history);
    return new Response(stream, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
  } catch (e) {
    console.error(e);
    return Response.json({ error: "Yanıt üretilemedi." }, { status: 502 });
  }
}
