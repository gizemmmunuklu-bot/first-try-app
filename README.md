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
- Supabase Auth entegrasyonu
- Oturum takibi (`getSession` + `onAuthStateChange`)
- Giris sonrasi basit dashboard ekrani

## Klasor Yapisi

- `App.js`: Oturum kontrolu + ekran gecisi
- `src/screens/AuthScreen.js`: Login/Register formu
- `src/screens/DashboardScreen.js`: Giris sonrasi ekran
- `src/services/supabaseClient.js`: Supabase client olusturma
- `src/config/supabase.js`: URL ve publishable key
- `supabase/schema.sql`: Tablolar + RLS policy + trigger
