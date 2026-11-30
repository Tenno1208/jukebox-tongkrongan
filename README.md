# 🎵 Jukebox Tongkrongan

Aplikasi pemutar musik kolaboratif berbasis web (*real-time*) yang dirancang untuk acara nongkrong, karaoke bareng, maupun pesta kecil. Cukup satu perangkat (laptop/TV) tersambung ke speaker utama, sementara semua anggota bisa ikut bergabung lewat ponsel masing-masing menggunakan **QR Code** atau **Kode Room** tanpa perlu registrasi akun.

---

## ✨ Fitur Utama

- **Real-Time Collaborative Queue & Voting**
  - Cari lagu langsung dari YouTube atau tempel tautan video.
  - Sistem *upvote* & *downvote* otomatis mengurutkan antrean lagu terpopuler; skor `-3` otomatis melewati (*skip*) lagu yang sedang diputar.
- **Live Synced Karaoke Lyrics & TV Stage Mode**
  - Lirik sinkron (*time-synced*) berjalan otomatis mengikuti durasi lagu, dilengkapi tombol kalibrasi waktu (`-0.5s` / `+0.5s`) dan tampilan layar penuh bergaya piringan hitam (*TV Mode*).
- **Wireless Karaoke Microphone (WebRTC)**
  - Mengubah mikrofon ponsel tamu menjadi *wireless mic* yang suaranya langsung disalurkan ke speaker perangkat Host secara *real-time*.
- **AI Radio DJ & Kartu Titip Salam**
  - Penyiar radio bertenaga **Google Gemini** memperkenalkan setiap lagu baru dan membacakan pesan *Titip Salam* yang disematkan pengirim lagu menggunakan *Text-to-Speech* Bahasa Indonesia.
- **Dual-Deck DJ Crossfade & Bass Visualizer**
  - Transisi halus (*fade-out* & *fade-in*) antar lagu lengkap dengan indikator *crossfader* **Deck A → Deck B**, serta *visualizer* spektrum bass 20-bar yang bereaksi terhadap audio tab browser.
- **Air-DJ Hand Gesture Control (MediaPipe)**
  - Host dapat mengontrol pemutaran menggunakan gestur tangan di depan webcam (`✋` Play/Pause, `✌️` Skip Lagu, `🤘` Efek Airhorn).
- **Vibe Skin Switcher & PWA Ready**
  - Tersedia 3 pilihan tema visual instan (**Liquid Aurora**, **Retro Winamp 98**, dan **Warm Vinyl Café**) serta dukungan instalasi ke layar utama ponsel (*Progressive Web App*).

---

## 🛠️ Teknologi yang Digunakan

- **Framework:** Next.js 16 (App Router, TypeScript)
- **Styling & Animasi:** Tailwind CSS, Framer Motion, Lucide Icons
- **Realtime Database & Presence:** Supabase (PostgreSQL, Realtime Broadcast & Presence)
- **AI Integration:** Google Gemini API (`gemini-2.5-flash`)
- **Audio & Computer Vision:** Web Audio API, WebRTC, MediaPipe Hands
- **Media & Lirik:** YouTube IFrame Player API, LRCLIB API

---

## 🚀 Cara Menjalankan di Lokal

### 1. Clone Repository
```bash
git clone [https://github.com/Tenno1208/jukebox-tongkrongan.git](https://github.com/Tenno1208/jukebox-tongkrongan.git)
cd jukebox-tongkrongan