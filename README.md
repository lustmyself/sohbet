# sohbet (demo)

Türkçe karakter sohbet sitesinin 0 TL'lik demosu. Yanıtlar hazır örneklerden gelir, ses tarayıcının kendi sesidir. Hiçbir ücretli servis kullanılmaz.

## Çalıştırma

Gerekli: Node.js 20 veya üstü.

```
npm install
npm run dev
```

Sonra tarayıcıda http://localhost:3000 adresini aç.

## Gerçek yapay zekâyı açmak

`.env.example` dosyasını `.env.local` adıyla kopyala ve `GEMINI_API_KEY` satırına kendi anahtarını yaz. Anahtar yoksa site ücretsiz örnek yanıtlarla çalışmaya devam eder. Anahtarı kimseyle paylaşma, bu dosya GitHub'a yüklenmez.

## Hesap sistemini açmak (Supabase)

`.env.local` dosyasında `NEXT_PUBLIC_SUPABASE_URL` ve `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` dolu olursa site hesaplı çalışır: e-postayla giriş, sunucuda tutulan günlük haklar, kaydedilen sohbetler. Veritabanı yapısı `supabase/migrations/` klasöründe. İkisi boşsa site demo modunda kalır.

## Neler var

- Karakter sayfası ve sohbet ekranı (Defne)
- Yanıtların yazıldıkça akması
- Ücretsiz / Premium demo anahtarı, günlük kalan mesaj ve ses sayacı
- Anlatım (*...*) ve konuşma ("...") ayrımı, ikisi farklı tonda okunur
- Ücretsiz kullanıcı yalnızca hazır karşılama sesini dinler (`public/voice/defne-karsilama.mp3`, dosya yoksa tarayıcı sesi)
- Göz yormayan açık ve koyu tema

## Sonraki adımlar

- Premium için gerçek ses servisi
