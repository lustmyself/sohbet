// Demo only: canned Turkish replies so the app costs 0 TL.
// Later this file is replaced by a real model call in /api/chat.

type Rule = { match: RegExp; replies: string[] };

const rules: Rule[] = [
  {
    match: /merhaba|selam|naber|nasılsın/i,
    replies: [
      "*Defne gülümser, tezgâha yaslanır.* \"İyiyim, sen gelince daha iyi oldum. Bu saatte kimse uğramaz buraya. Sen neden geldin?\"",
      "*Plak iğnesini kaldırıp müziği kısar.* \"Selam! Bugün tuhaf bir gündü, ama anlatırsam inanmazsın. Önce sen anlat, günün nasıl geçti?\"",
    ],
  },
  {
    match: /müzik|plak|şarkı|dinle/i,
    replies: [
      "*Rafların arasında parmaklarını gezdirir, bir plak çeker.* \"Şunu dene. 1978, İstanbul baskısı. Bunu dinleyen herkes bir şey hatırlar. Bakalım sen neyi hatırlayacaksın.\"",
      "*Gözleri parlar.* \"Müzikten anlayan biri mi geldi sonunda? Söyle bakalım: Yağmurlu bir gece için ne çalardın?\"",
    ],
  },
  {
    match: /kutu|gizli|sır|arka oda/i,
    replies: [
      "*Bir an duraksar, gözü arka odanın kapısına kayar.* \"Kim söyledi sana o kutuyu? ...Peki. Belki bir gün gösteririm. Ama önce sana güvenmem lazım.\"",
    ],
  },
  {
    match: /adın|kimsin|kendini anlat/i,
    replies: [
      "*Kollarını kavuşturur, yarı ciddi yarı şakacı.* \"Defne. Bu dükkân dedemindi, şimdi benim. Gerisini zamanla öğrenirsin, hepsini bir anda söylersem sıkılırsın.\"",
    ],
  },
];

const fallback = [
  "*Defne başını hafifçe yana eğer, seni dikkatle dinler.* \"İlginç... Devam et, bu hikâyenin sonunu merak ettim.\"",
  "*Fincanından bir yudum alır.* \"Bunu bana söyleyen ilk kişi sen değilsin, ama en dürüst söyleyen sensin galiba. Sonra ne oldu?\"",
  "*Arkadaki pikaptan hafif bir caz sesi gelir.* \"Biliyor musun, bu dükkâna gelen herkes bir şey arıyor. Sen ne arıyorsun?\"",
];

export function mockReply(userText: string): string {
  const pick = (list: string[]) => list[Math.floor(Math.random() * list.length)];
  for (const rule of rules) {
    if (rule.match.test(userText)) return pick(rule.replies);
  }
  return pick(fallback);
}
