import { Suspense } from "react";
import Chat from "../../components/Chat";
import { loadAccount } from "../../lib/account";
import { defne } from "../../lib/character";
import { authEnabled } from "../../lib/supabase/config";

async function ChatWithAccount() {
  const account = authEnabled ? await loadAccount(defne.id) : null;
  return <Chat character={defne} account={account} />;
}

export default function SohbetPage() {
  return (
    <Suspense fallback={<div className="flex h-dvh items-center justify-center text-sm text-faint">Yükleniyor…</div>}>
      <ChatWithAccount />
    </Suspense>
  );
}
