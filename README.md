# sohbet (demo)

Türkçe karakter sohbet sitesinin 0 TL'lik demosu. Yanıtlar hazır örneklerden gelir, ses tarayıcının kendi sesidir. Hiçbir ücretli servis kullanılmaz.

## Çalıştırma

Gerekli: Node.js 20 veya üstü.

```
npm install
npm run dev
```

Sonra tarayıcıda http://localhost:3000 adresini aç.

## Neler var

- Karakter sayfası ve sohbet ekranı (Defne)
- Yanıtların yazıldıkça akması
- Ücretsiz / Premium demo anahtarı, günlük kalan mesaj ve ses sayacı
- Anlatım (*...*) ve konuşma ("...") ayrımı, ikisi farklı tonda okunur
- Ücretsiz kullanıcı yalnızca hazır karşılama sesini dinler (`public/voice/defne-karsilama.mp3`, dosya yoksa tarayıcı sesi)
- Göz yormayan açık ve koyu tema

## Sonraki adımlar

- `src/lib/mockReply.ts` yerine gerçek model çağrısı (`src/app/api/chat/route.ts`)
- Hakların sunucuda (Supabase) tutulması
- Premium için gerçek ses servisi
