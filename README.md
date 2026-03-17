# First Try App

Expo tabanli influencer marketing uygulamasi baslangic projesi.

## Kurulum

1. Bagimliliklari kur:
   ```bash
   npm install
   ```
2. Uygulamayi baslat:
   ```bash
   npm run start
   ```

Expo Go uyumlulugu icin proje SDK'si stabil surume sabitlendi (SDK 54 hattı).

## Supabase

- Supabase baglanti ayarlari: `src/config/supabase.js`
- Client: `src/services/supabaseClient.js`
- Veritabani SQL: `supabase/schema.sql`

`supabase/schema.sql` dosyasini Supabase Dashboard -> SQL Editor icinde calistir.

## Mevcut Ozellikler

- Login ve Register ekrani
- Register adiminda firma adi sorulmaz (sadece email + sifre)
- Supabase Auth entegrasyonu
- Oturum takibi (`getSession` + `onAuthStateChange`)
- Giris sonrasi coklu sekme dashboard:
  - Ilk giriste tek seferlik onboarding: "Sen kimsin?" (`Reklam Veren`, `Reklam Alan`, `Ajans`)
  - Reklam Alan profili: platformlar, takipci, yas araligi, kategori, reklam tercihleri, fiyat araligi, reklam turu, ozel kriterler
  - Reklam Veren profili: sektor, butce araligi, hedef kitle, kampanya turu, lokasyon, sure, beklenen etkilesim, min takipci, platform, icerik tarzi, guven skoru
  - Firmalar: reklam veren firma listesi
  - Kesfet: once paylasim akisini gosterir; reklam veren hesaplar `Yeni Reklam Paylasimi` sayfasina gecerek foto/video linkli icerik yayinlar

## Klasor Yapisi

- `App.js`: Oturum kontrolu + ekran gecisi
- `src/screens/AuthScreen.js`: Login/Register formu
- `src/screens/DashboardScreen.js`: Profil + Firmalar + Kesfet sekmeleri
- `src/services/supabaseClient.js`: Supabase client olusturma
- `src/config/supabase.js`: URL ve publishable key
- `supabase/schema.sql`: Auth + profil + kesfet tablolari, trigger ve RLS policy

## Onemli

- Bu yeni profil alanlari icin `supabase/schema.sql` dosyasini tekrar Supabase SQL Editor'da calistirman gerekiyor.
