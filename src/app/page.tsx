import Link from "next/link";
import Avatar from "../components/Avatar";
import ThemeToggle from "../components/ThemeToggle";
import { characters } from "../lib/character";

export default function Home() {
  return (
    <div className="flex min-h-dvh flex-col">
      <nav className="mx-auto flex w-full max-w-5xl items-center justify-between px-6 py-5">
        <span className="font-display text-xl tracking-tight">sohbet</span>
        <ThemeToggle />
      </nav>

      <main className="mx-auto w-full max-w-5xl flex-1 px-6 pb-16">
        <section className="fade-up max-w-2xl pt-10 pb-14 sm:pt-16">
          <p className="mb-4 text-sm font-medium tracking-wide text-accent">Türkçe düşünen karakterler</p>
          <h1 className="font-display text-4xl leading-tight tracking-tight sm:text-5xl">
            Bir hikâyeye gir,
            <br />
            karakterle konuş.
          </h1>
          <p className="mt-5 max-w-xl text-lg text-muted">
            Her karakterin kendi geçmişi, kendi sesi var. Yaz, cevap versin; istersen sesli dinle.
          </p>
        </section>

        <h2 className="mb-4 text-sm font-medium text-faint">Karakterler</h2>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {characters.map((c) => (
            <Link
              key={c.id}
              href="/sohbet"
              className="fade-up group flex flex-col rounded-3xl border border-line bg-surface p-6 transition duration-300 hover:-translate-y-0.5 hover:border-accent/50 hover:shadow-[0_12px_40px_-20px_rgba(0,0,0,0.5)]"
            >
              <div className="flex items-center gap-4">
                <Avatar name={c.name} size={56} />
                <div>
                  <div className="font-display text-xl">{c.name}</div>
                  <div className="text-sm text-muted">
                    {c.age} · {c.tagline}
                  </div>
                </div>
              </div>
              <p className="mt-5 flex-1 text-[15px] leading-relaxed text-muted">{c.description}</p>
              <div className="mt-6 flex items-center justify-between text-sm">
                <span className="rounded-full bg-surface-2 px-3 py-1 text-faint">Sesli karşılama</span>
                <span className="font-medium text-accent transition group-hover:translate-x-0.5">Sohbete başla →</span>
              </div>
            </Link>
          ))}
          <div className="flex min-h-40 flex-col items-center justify-center rounded-3xl border border-dashed border-line p-6 text-center text-sm text-faint">
            Yeni karakterler yakında
          </div>
        </div>
      </main>

      <footer className="py-6 text-center text-xs text-faint">Demo sürümü · yanıtlar örnek metinlerden gelir</footer>
    </div>
  );
}
