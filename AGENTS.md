# AGENT EXECUTION INSTRUCTIONS

Dokumen ini adalah panduan wajib bagi AI Coding Agent saat membangun dan memverifikasi proyek **Vault Heist: PBO Edition**.

## 1. Urutan Implementasi Wajib

1. **Setup Proyek:** Node.js + TypeScript (Vite + React + Express), Tailwind CSS, Lucide Icons, Socket.io.
2. **Bangun Java Engine (`engine/`):**
   - Tulis enam model di `engine/models/`: `Buku.java`, `Akun.java`, `Pegawai.java`, `Notifikasi.java`, `Pembayaran.java`, `BisaCetak.java` — masing-masing satu class per file, **default package** (tanpa `package ...;`), tanpa outer class.
   - Tulis `engine/HeistValidator.java` yang memuat `LayerN` lewat reflection dan memanggil satu method tetap per layer.
   - `VaultSystem.java` dan `HeistAgent.java` **tidak boleh dibuat ulang**.
   - **Dilarang memakai anonymous class / lambda** di mana pun: tidak di template soal, hint, fixture tes, maupun di dalam `HeistValidator`. Selalu deklarasikan **named class** (biasanya `static` nested class) lalu instansiasi dengan `new NamaClass(...)`. Contoh: `static class Pajak extends Pembayaran { ... }` lalu `return new Pajak();` — bukan `new Pembayaran() { ... }`.
3. **Verifikasi Kompilasi Java Awal:**
   ```bash
   javac -encoding UTF-8 -d engine engine/models/*.java
   javac -encoding UTF-8 -cp engine -d engine engine/*.java
   ```
   `-d engine` wajib (bukan `-d engine/models`): model memakai default package,
   sehingga `.class` harus berada di root classpath agar `-cp engine` bekerja.
   Pastikan `engine/models/*.class` tetap kosong.
4. **Bangun Backend (`src/server/`):**
   - In-memory state, API `/api/join`, `/api/submit`, `/api/sabotage`, `/api/sabotage/ack`,
     `/api/admin`, `/api/layers` (termasuk `sources`), serta `javaRunner.ts`.
   - Runner menyalin seluruh `engine/models/*.java` ke `sandbox/<playerId>/`,
     menulis kode peserta sebagai `LayerN.java`, menghapus workspace lama,
     mengompilasi dengan daftar file eksplisit (jangan pernah mengirim `*.java`
     ke `execFile`), lalu menjalankan `HeistValidator N`.
   - Gunakan `path.delimiter` untuk classpath (Windows `;`, Linux/macOS `:`).
   - Submit dan sabotase wajib ditolak kecuali `timer.status === 'running'`.
5. **Bangun Frontend (`src/pages/`):**
   - `/` Lobby (label `Nama` dengan placeholder `RA-NAMA`, dan `HackerNAMA`), `/heist` (editor satu file
     per layer, panel Definisi Class Target, waiting room, sabotage shop, efek
     visual serangan), `/projector` (leaderboard + kontrol asprak).
   - Tema terang/gelap lewat `data-theme` di `<html>`; jangan menulis warna
     hardcoded (`zinc-*`, `#0B0B0E`) — pakai token `vault-*`.

## 2. Aturan Kualitas & Pengujian Mandiri

- **Zero Placeholders:** Tulis seluruh kode lengkap dan fungsional. Jangan
  meninggalkan `// TODO: implementasi ...` di kode produk (komentar `// TODO:`
  di template peserta justru bagian dari soal).
- **Self-test layer:** `node scripts/test-layers.mjs` harus menghasilkan 7 PASS,
  7 REJECTED, dan 2 kasus kontrak (nama class salah, signature salah) ditolak
  dengan pesan jelas. Script ini membuat `sandbox/TestLayers/`, mengisi
  `Layer1.java`…`Layer7.java`, lalu menghapusnya sendiri.
- **Uji end-to-end:** `npm run typecheck`, `npm run build`, `node scripts/test-layers.mjs`,
  `npm run seed:demo`, `npm run test:e2e`, `npm run test:socket`, `npm run test:ui`,
  `node scripts/login-flow-test.mjs`.
- **Bersihkan artefak:** hapus `sandbox/`, `.verify/`, dan `engine/**/*.class`
  setelah verifikasi.
- **Jangan sentuh port 3001** bila dipakai proyek lain; `npm run dev` memilih port
  bebas otomatis dan skrip uji mendeteksinya lewat `scripts/base-url.mjs`.
