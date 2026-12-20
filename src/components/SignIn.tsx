"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { authEnabled } from "../lib/supabase/config";
import { supabaseBrowser } from "../lib/supabase/browser";
import ThemeToggle from "./ThemeToggle";

export default function SignIn() {
  const params = useSearchParams();
  const next = params.get("next") ?? "/sohbet";
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState<string | null>(params.get("hata") ? "Bağlantının süresi dolmuş olabilir, tekrar dene." : null);
  const [adult, setAdult] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!adult) return setError("Devam etmek için 18 yaşından büyük olduğunu onaylamalısın.");
    setError(null);
    setState("sending");
    const { error } = await supabaseBrowser().auth.signInWithOtp({
      email: email.trim(),
      options: { emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}` },
    });
    if (error) {
      setState("idle");
      setError(error.status === 429 ? "Çok sık denedin, birkaç dakika sonra tekrar dene." : "Bağlantı gönderilemedi. E-posta adresini kontrol et.");
    } else {
      setState("sent");
    }
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <nav className="mx-auto flex w-full max-w-5xl items-center justify-between px-6 py-5">
        <Link href="/" className="font-display text-xl tracking-tight">sohbet</Link>
        <ThemeToggle />
      </nav>
      <main className="flex flex-1 items-start justify-center px-6 pt-12 sm:pt-20">
        <div className="fade-up w-full max-w-sm rounded-3xl border border-line bg-surface p-7">
          {state === "sent" ? (
            <>
              <h1 className="font-display text-2xl">E-postanı kontrol et</h1>
              <p className="mt-3 text-muted">
                <b className="text-fg">{email}</b> adresine bir giriş bağlantısı gönderdik. Bağlantıya bu cihazda tıkla.
              </p>
              <button onClick={() => setState("idle")} className="mt-6 text-sm text-accent hover:underline">
                Başka bir adres kullan
              </button>
            </>
          ) : (
            <form onSubmit={submit}>
              <h1 className="font-display text-2xl">Giriş yap</h1>
              <p className="mt-2 text-sm text-muted">Şifre yok. E-postana tek tıkla giriş bağlantısı gelir. Hesabın yoksa açılır.</p>
              {!authEnabled && (
                <p className="mt-4 rounded-xl bg-notice px-3 py-2 text-sm text-notice-fg">Bu demo sürümünde hesap sistemi kapalı.</p>
              )}
              <label className="mt-6 block text-sm text-muted" htmlFor="email">E-posta</label>
              <input
                id="email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-line bg-bg px-4 py-2.5 outline-none transition focus:border-accent/60"
                placeholder="ornek@mail.com"
              />
              <label className="mt-4 flex cursor-pointer items-start gap-2 text-sm text-muted">
                <input type="checkbox" className="mt-1 accent-[var(--accent)]" checked={adult} onChange={(e) => setAdult(e.target.checked)} />
                18 yaşından büyüğüm ve kullanım koşullarını kabul ediyorum.
              </label>
              {error && <p className="mt-4 text-sm text-notice-fg">{error}</p>}
              <button
                disabled={state === "sending" || !authEnabled}
                className="mt-6 w-full rounded-full bg-accent py-2.5 font-medium text-on-accent transition hover:bg-accent-strong disabled:opacity-40"
              >
                {state === "sending" ? "Gönderiliyor…" : "Giriş bağlantısı gönder"}
              </button>
            </form>
          )}
        </div>
      </main>
    </div>
  );
}
