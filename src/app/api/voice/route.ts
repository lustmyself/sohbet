import { authEnabled } from "../../../lib/supabase/config";
import { supabaseServer } from "../../../lib/supabase/server";

// Spends one voice from today's allowance. The audio itself is still the
// browser voice in this version; a paid TTS service plugs in here later.
export async function POST() {
  if (!authEnabled) return Response.json({ left: null });
  const supabase = await supabaseServer();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return Response.json({ error: "Devam etmek için giriş yap." }, { status: 401 });
  const { data: left, error } = await supabase.rpc("consume_allowance", { kind: "voice" });
  if (error) return Response.json({ error: "Ses şu an kullanılamıyor." }, { status: 500 });
  if (left === -1) return Response.json({ error: "Bugünkü ses hakkın bitti.", code: "limit" }, { status: 429 });
  return Response.json({ left });
}
