import { characters } from "./character";
import { supabaseServer } from "./supabase/server";
import type { Turn } from "./model";

export type AccountState = {
  signedIn: boolean;
  email?: string;
  plan: "free" | "premium";
  limits: { messages: number; voices: number };
  used: { messages: number; voices: number };
  history: Turn[];
};

const istanbulToday = () => new Date().toLocaleDateString("en-CA", { timeZone: "Europe/Istanbul" });

export async function loadAccount(characterId: string): Promise<AccountState> {
  const supabase = await supabaseServer();
  const { data: auth } = await supabase.auth.getUser();
  const user = auth.user;
  const empty: AccountState = {
    signedIn: false,
    plan: "free",
    limits: { messages: 0, voices: 0 },
    used: { messages: 0, voices: 0 },
    history: [],
  };
  if (!user) return empty;

  const [{ data: profile }, { data: limits }, { data: usage }, conv] = await Promise.all([
    supabase.from("profiles").select("plan, premium_until").eq("id", user.id).maybeSingle(),
    supabase.from("plan_limits").select("*"),
    supabase.from("daily_usage").select("messages, voices").eq("user_id", user.id).eq("day", istanbulToday()).maybeSingle(),
    latestConversation(supabase, user.id, characterId, false),
  ]);
  const premium =
    profile?.plan === "premium" && (!profile.premium_until || new Date(profile.premium_until) > new Date());
  const plan = premium ? "premium" : "free";
  const lim = limits?.find((l) => l.plan === plan);

  let history: Turn[] = [];
  if (conv) {
    const { data: rows } = await supabase
      .from("messages")
      .select("role, text")
      .eq("conversation_id", conv)
      .order("id", { ascending: false })
      .limit(60);
    history = (rows ?? []).reverse() as Turn[];
  }

  return {
    signedIn: true,
    email: user.email,
    plan,
    limits: { messages: lim?.messages_per_day ?? 0, voices: lim?.voices_per_day ?? 0 },
    used: { messages: usage?.messages ?? 0, voices: usage?.voices ?? 0 },
    history,
  };
}

type Client = Awaited<ReturnType<typeof supabaseServer>>;

export async function latestConversation(supabase: Client, userId: string, characterId: string, create: boolean) {
  if (!characters.some((c) => c.id === characterId)) return null;
  const { data } = await supabase
    .from("conversations")
    .select("id")
    .eq("user_id", userId)
    .eq("character_id", characterId)
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (data || !create) return data?.id ?? null;
  const { data: made } = await supabase
    .from("conversations")
    .insert({ user_id: userId, character_id: characterId })
    .select("id")
    .single();
  return made?.id ?? null;
}
