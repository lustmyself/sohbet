"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Avatar from "./Avatar";
import ThemeToggle from "./ThemeToggle";
import type { AccountState } from "../lib/account";
import type { Character } from "../lib/character";
import { LIMITS, loadPlan, loadUsage, resetUsage, savePlan, saveUsage, type Plan, type Usage } from "../lib/quota";
import { speakWithBrowser, splitSegments, stopSpeaking } from "../lib/speech";

type Msg = { id: number; role: "user" | "char"; text: string; greeting?: boolean };

function Rendered({ text }: { text: string }) {
  return (
    <>
      {splitSegments(text).map((s, i) =>
        s.kind === "narrator" ? (
          <span key={i} className="block text-[15px] italic text-narration">
            {s.text}
          </span>
        ) : (
          <span key={i} className="block text-fg">
            “{s.text}”
          </span>
        ),
      )}
    </>
  );
}

// account is null in demo mode (no Supabase settings): plan and limits live in the browser.
export default function Chat({ character, account }: { character: Character; account: AccountState | null }) {
  const live = account !== null;
  const router = useRouter();
  const [plan, setPlan] = useState<Plan>(account?.plan ?? "free");
  const [usage, setUsage] = useState<Usage>({ day: "", messages: account?.used.messages ?? 0, voices: account?.used.voices ?? 0 });
  const [msgs, setMsgs] = useState<Msg[]>(() => [
    { id: 0, role: "char", text: character.greeting, greeting: true },
    ...(account?.history ?? []).map((t, i) => ({ id: i + 1, role: t.role, text: t.text })),
  ]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [playing, setPlaying] = useState<number | null>(null);
  const [narrator, setNarrator] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);
  const nextId = useRef((account?.history.length ?? 0) + 1);

  useEffect(() => {
    if (live) return;
    // localStorage is only readable in the browser, so load after mount.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPlan(loadPlan());
    setUsage(loadUsage());
  }, [live]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [msgs]);

  const limits = account?.signedIn ? account.limits : LIMITS[plan];
  const msgsLeft = Math.max(0, limits.messages - usage.messages);
  const voicesLeft = Math.max(0, limits.voices - usage.voices);

  function updateUsage(u: Usage) {
    setUsage(u);
    if (!live) saveUsage(u);
  }

  function needSignIn() {
    if (live && !account.signedIn) {
      router.push("/giris?next=/sohbet");
      return true;
    }
    return false;
  }

  function changePlan(p: Plan) {
    setPlan(p);
    savePlan(p);
    setNotice(null);
  }

  function stopAll() {
    stopSpeaking();
    audioRef.current?.pause();
    setPlaying(null);
  }

  async function playGreeting(m: Msg) {
    stopAll();
    setPlaying(m.id);
    // Pre-generated file: free for everyone, costs nothing per listen.
    const audio = new Audio(character.greetingAudio);
    audioRef.current = audio;
    audio.onended = () => setPlaying(null);
    try {
      await audio.play();
    } catch {
      // No recorded file yet in the demo: fall back to the browser voice.
      speakWithBrowser(m.text, narrator, () => setPlaying(null));
    }
  }

  async function playReply(m: Msg) {
    if (playing === m.id) return stopAll();
    if (m.greeting) return void playGreeting(m);
    if (needSignIn()) return;
    if (plan === "free") {
      setNotice("Yeni yanıtları sesli dinlemek Premium'a özel. Karşılama sesini ücretsiz dinleyebilirsin.");
      return;
    }
    if (voicesLeft <= 0) {
      setNotice("Bugünkü ses hakkın bitti. Yarın yenilenir.");
      return;
    }
    stopAll();
    if (live) {
      const res = await fetch("/api/voice", { method: "POST" });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) return setNotice(j.error ?? "Ses şu an kullanılamıyor.");
      setUsage((u) => ({ ...u, voices: limits.voices - j.left }));
    } else {
      updateUsage({ ...usage, voices: usage.voices + 1 });
    }
    setPlaying(m.id);
    speakWithBrowser(m.text, narrator, () => setPlaying(null));
  }

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const text = input.trim();
    if (!text || busy) return;
    if (needSignIn()) return;
    if (msgsLeft <= 0) {
      setNotice(
        plan === "free"
          ? "Bugünkü ücretsiz mesaj hakkın bitti. Premium ile daha fazla yazabilirsin."
          : "Bugünkü mesaj hakkın bitti. Yarın yenilenir.",
      );
      return;
    }
    setNotice(null);
    setInput("");
    setBusy(true);
    updateUsage({ ...usage, messages: usage.messages + 1 });
    const userMsg: Msg = { id: nextId.current++, role: "user", text };
    const charMsg: Msg = { id: nextId.current++, role: "char", text: "" };
    setMsgs((prev) => [...prev, userMsg, charMsg]);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          live
            ? { characterId: character.id, message: text }
            : { characterId: character.id, history: [...msgs, userMsg].map((m) => ({ role: m.role, text: m.text })) },
        ),
      });
      if (!res.ok || !res.body) {
        const j = await res.json().catch(() => ({}));
        if (res.status === 401) return void router.push("/giris?next=/sohbet");
        setMsgs((prev) => prev.filter((m) => m.id !== charMsg.id));
        setNotice(j.error ?? "Bir sorun oldu, tekrar dener misin?");
        return;
      }
      const left = res.headers.get("X-Messages-Left");
      if (left !== null) setUsage((u) => ({ ...u, messages: limits.messages - Number(left) }));
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let acc = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        acc += dec.decode(value, { stream: true });
        const now = acc;
        setMsgs((prev) => prev.map((m) => (m.id === charMsg.id ? { ...m, text: now } : m)));
      }
    } catch {
      setMsgs((prev) =>
        prev.map((m) => (m.id === charMsg.id ? { ...m, text: "*Bağlantı koptu. Tekrar dener misin?*" } : m)),
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto flex h-dvh w-full max-w-3xl flex-col">
      <header className="flex items-center gap-3 px-4 py-3 sm:px-6">
        <Link href="/" aria-label="Ana sayfa" className="-ml-2 rounded-full p-2 text-muted transition hover:bg-surface-2 hover:text-fg">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M15 18l-6-6 6-6" /></svg>
        </Link>
        <Avatar name={character.name} size={42} />
        <div className="min-w-0 flex-1">
          <div className="font-display text-lg leading-tight">{character.name}</div>
          <div className="truncate text-xs text-muted">{character.tagline}</div>
        </div>
        {live ? (
          account.signedIn ? (
            <form action="/auth/cikis" method="post" className="flex items-center gap-2 text-xs">
              <span className={`rounded-full px-3 py-1.5 ${plan === "premium" ? "bg-accent text-on-accent" : "border border-line text-muted"}`}>
                {plan === "premium" ? "Premium" : "Ücretsiz"}
              </span>
              <button className="text-faint hover:text-fg" title={account.email}>Çıkış</button>
            </form>
          ) : (
            <Link href="/giris?next=/sohbet" className="rounded-full bg-accent px-4 py-1.5 text-xs font-medium text-on-accent hover:bg-accent-strong">
              Giriş yap
            </Link>
          )
        ) : (
        <div className="flex rounded-full border border-line bg-surface p-0.5 text-xs" title="Demo için plan değiştirici">
          {(["free", "premium"] as Plan[]).map((p) => (
            <button
              key={p}
              onClick={() => changePlan(p)}
              className={`rounded-full px-3 py-1.5 transition ${plan === p ? "bg-accent text-on-accent" : "text-muted hover:text-fg"}`}
            >
              {p === "free" ? "Ücretsiz" : "Premium"}
            </button>
          ))}
        </div>
        )}
        <ThemeToggle />
      </header>

      {live && !account.signedIn ? (
        <div className="mx-4 rounded-2xl bg-surface px-4 py-2.5 text-xs text-muted sm:mx-6">
          Karşılama sesini hemen dinleyebilirsin. Yazmak için ücretsiz hesap aç, her gün 15 mesaj hakkın olur.
        </div>
      ) : (
      <div className="mx-4 flex flex-wrap items-center gap-x-5 gap-y-1 rounded-2xl bg-surface px-4 py-2.5 text-xs text-muted sm:mx-6">
        <span>
          Kalan mesaj <b className="font-semibold text-fg">{msgsLeft}</b>
          <span className="text-faint">/{limits.messages}</span>
        </span>
        <span>
          Kalan ses <b className="font-semibold text-fg">{voicesLeft}</b>
          <span className="text-faint">/{limits.voices}</span>
          {plan === "free" && <span className="text-faint"> · karşılama sesi ücretsiz</span>}
        </span>
        <label className="ml-auto flex cursor-pointer items-center gap-1.5">
          <input type="checkbox" className="accent-[var(--accent)]" checked={narrator} onChange={(e) => setNarrator(e.target.checked)} />
          Anlatıcıyı da oku
        </label>
        {!live && (
          <button onClick={() => updateUsage(resetUsage())} className="text-faint underline-offset-2 hover:text-fg hover:underline">
            Hakları sıfırla
          </button>
        )}
      </div>
      )}

      <main className="flex-1 space-y-6 overflow-y-auto px-4 py-6 sm:px-6">
        {msgs.map((m) =>
          m.role === "user" ? (
            <div key={m.id} className="fade-up ml-auto max-w-[80%] rounded-3xl rounded-br-lg bg-bubble-user px-4 py-2.5 text-bubble-user-fg">
              {m.text}
            </div>
          ) : (
            <div key={m.id} className="fade-up flex max-w-[92%] gap-3">
              <div className="pt-1"><Avatar name={character.name} size={30} /></div>
              <div className="min-w-0">
                <div className="space-y-2 rounded-3xl rounded-tl-lg border border-line bg-surface px-5 py-3.5 leading-[1.75]">
                  {m.text ? (
                    <Rendered text={m.text} />
                  ) : (
                    <span className="typing" aria-label="yazıyor"><span /><span /><span /></span>
                  )}
                </div>
                {m.text && !(busy && m.id === msgs[msgs.length - 1].id) && (
                  <button
                    onClick={() => playReply(m)}
                    className={`mt-1.5 ml-2 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs transition ${playing === m.id ? "bg-surface-2 text-accent" : "text-faint hover:bg-surface hover:text-fg"}`}
                  >
                    {playing === m.id ? (
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="6" width="12" height="12" rx="2" /></svg>
                    ) : (
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l11-6.5a1 1 0 0 0 0-1.72l-11-6.5A1 1 0 0 0 8 5.5Z" /></svg>
                    )}
                    {playing === m.id
                      ? "Durdur"
                      : m.greeting
                        ? "Dinle · ücretsiz"
                        : plan === "premium"
                          ? "Dinle · 1 ses hakkı"
                          : "Dinle · Premium"}
                  </button>
                )}
              </div>
            </div>
          ),
        )}
        <div ref={endRef} />
      </main>

      {notice && (
        <div className="fade-up mx-4 mb-2 flex items-start gap-3 rounded-2xl bg-notice px-4 py-3 text-sm text-notice-fg sm:mx-6">
          <span className="flex-1">{notice}</span>
          <button onClick={() => setNotice(null)} aria-label="Kapat" className="opacity-60 hover:opacity-100">✕</button>
        </div>
      )}

      <form onSubmit={send} className="px-4 pb-2 sm:px-6">
        <div className="flex items-center gap-2 rounded-full border border-line bg-surface p-1.5 pl-5 transition focus-within:border-accent/60">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={`${character.name}'ye bir şey yaz…`}
            maxLength={2000}
            className="min-w-0 flex-1 bg-transparent py-2 outline-none placeholder:text-faint"
          />
          <button
            disabled={busy || !input.trim()}
            aria-label="Gönder"
            className="flex h-10 w-10 items-center justify-center rounded-full bg-accent text-on-accent transition hover:bg-accent-strong disabled:opacity-35"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 19V5M5 12l7-7 7 7" /></svg>
          </button>
        </div>
      </form>
      <p className="pb-3 text-center text-[11px] text-faint">
        {live ? "Yapay zekâ karakteridir; söyledikleri gerçek değildir." : "Demo: yanıtlar hazır örneklerden, ses tarayıcının kendi sesi. Hiçbir servis ücreti yok."}
      </p>
    </div>
  );
}
