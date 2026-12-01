# SPESIFIKASI APLIKASI: VAULT HEIST — PBO EDITION (7 LAYERS)

## 1. Gambaran Umum
Aplikasi web Full-Stack interaktif untuk ajang kompetisi *live coding* praktikum Pemrograman Berorientasi Objek (Java). Peserta berlomba membobol **7 lapisan keamanan brankas digital** dengan menulis dan mengeksekusi kode Java asli, sambil mengumpulkan koin (`CR`) untuk membeli item sabotase yang mengganggu layar atau editor kode peserta lain secara *real-time*.

## 2. Tech Stack & Arsitektur
- **Frontend:** Next.js (App Router) atau React + Vite, Tailwind CSS, Lucide Icons, Framer Motion.
- **Backend:** Node.js (Express atau Next.js API Routes) dengan penyimpanan state *in-memory* (cepat, tanpa database eksternal) dan eksekusi compiler/runtime Java lokal (`javac` & `java` via `child_process`).
- **Real-Time Communication:** Socket.io (atau Server-Sent Events / polling 1 detik) agar progres layer dan efek sabotase langsung sinkron seketika ke layar target dan layar proyektor.

## 3. Halaman & Fitur Utama

### A. Halaman Lobby Peserta (`/`)
- Form input **Nama** (placeholder `RA-NAMA`) dan **Nama Class Java** (placeholder `HackerNAMA`, otomatis diformat ke PascalCase, contoh: `HackerBagas`).
- Validasi agar nama class unik dan hanya mengandung huruf/angka.
- Peserta masuk dengan modal awal **60 CR** dan diarahkan ke `/heist`.
- **Toggle Light/Dark Mode** di header.

### B. Halaman Bermain Peserta (`/heist` — Split-Screen)
- **Waiting Room Gate:** selama `timer.status !== 'running'`, peserta **tidak** melihat soal, tidak bisa menulis kode, dan tidak bisa menekan *Run*/*Sabotage*. Overlay menampilkan *"Menunggu Asisten Praktikum memulai sesi..."* (atau *"Sesi dijeda"* saat pause). Gate terbuka real-time lewat Socket tanpa reload; server juga menolak `POST /api/submit` dan `POST /api/sabotage` dengan HTTP 400.
- **Toggle Light/Dark Mode** di header workspace, termasuk tema terang untuk code editor.
- **Top Bar:** Nama Peserta, Timer Hitung Mundur, Saldo Koin (`CR`), Progres Layer (`Layer X / 7`), dan indikator status (*Normal*, *Under Attack*, atau *Shielded*).
- **Panel Kiri — Misi Layer & Sabotage Shop:**
  - **Card Misi Aktif:** Menampilkan judul layer saat ini, konsep PBO yang diuji, deskripsi tugas singkat yang jelas, contoh *method signature* yang harus ditulis, dan tombol *"Lihat Petunjuk (Hint)"*.
  - **Daftar 7 Layer:** Indikator status tiap layer (`[✓]` Selesai, `[▶]` Aktif, `[🔒]` Terkunci).
  - **Sabotage Shop (Serang Teman):**
    - Dropdown pilih target peserta lain yang sedang online.
    - **Blur Screen (40 CR):** Mengaburkan editor kode target (`filter: blur(5px)`) selama 6 detik disertai banner peringatan nama penyerang.
    - **Flip Editor (70 CR):** Memutar kotak editor kode target 180 derajat (`transform: rotate(180deg)`) selama 8 detik.
    - **Freeze Input (80 CR):** Mengunci tombol *Run* dan input keyboard target selama 5 detik (efek layar membeku).
    - **Inject Bug (100 CR):** Menyisipkan baris komentar spam `// HACKED BY [NAMA]` dan tanda `;` nyasar di posisi acak pada editor target.
    - **Firewall Shield (60 CR):** Melindungi diri sendiri dari 1 serangan sabotase berikutnya.
  - **Live Attack Feed:** Log mini yang menampilkan riwayat serangan masuk dan keluar.
- **Panel Kanan — Java Code Editor & Console:**
  - Code editor monospace bernomor baris berisi **satu file Java per layer** (`Layer1.java` … `Layer7.java`), persis seperti tab file di NetBeans. Peserta melengkapi satu method tetap per layer di dalam `public class LayerN`; setelah layer N lolos, editor otomatis memuat template `Layer(N+1).java`.
  - **Panel Definisi Class Target:** menampilkan source read-only model pendukung layer aktif (mis. `Buku.java`, `Notifikasi.java`) yang dibaca langsung dari `engine/models/`.
  - Tombol **"RUN & CRACK LAYER [X]"**: Mengirim kode ke backend untuk di-compile dan diuji khusus pada layer yang sedang aktif.
  - **Reward per Layer:**
    - Layer 1–3 (Tier 1 - Mudah): **+70 CR**
    - Layer 4–7 (Tier 2 - Menengah): **+110 CR**
  - **Console Output:** Menampilkan pesan sukses validasi atau pesan error kompilasi `javac` / error logika secara jelas.

### C. Halaman Proyektor Kelas (`/projector` — Live Monitor)
- Tampilan layar lebar kontras tinggi untuk proyektor kelas:
  - **Live Progress Race:** Bar progres seluruh peserta (`0/7` sampai `7/7 — VAULT BREACHED`) diurutkan dari posisi teratas, lengkap dengan ikon status jika sedang terkena sabotase atau memakai *Shield*.
  - **Radar Sabotase (Live Ticker):** Notifikasi besar beranimasi setiap kali peserta saling serang (*"⚡ SITI membalik layar BUDI dengan FLIP EDITOR!"*).
  - **Leaderboard Podium:** Menampilkan Top 3 Finisher Tercepat dan Top Saboteur (penyerang terbanyak).
  - **Panel Kontrol Asprak:** Tombol Start/Pause Timer, Reset Game, dan pengaturan durasi waktu (default 30 menit).
  - **Toggle Light/Dark Mode** di header.

## 4. Keamanan Eksekusi Java di Backend
- Lakukan sanitasi string sebelum `javac` dijalankan: blokir kode jika mengandung `java.io`, `java.nio`, `Runtime`, `ProcessBuilder`, `System.exit`, `reflect`, atau `Thread`.
- Isolasi file setiap peserta di `sandbox/<playerId>/` (berisi salinan `engine/models/*.java` + `LayerN.java`) agar tidak bentrok saat kompilasi bersamaan.
- Terapkan timeout eksekusi `javac` dan `java` maksimal **3 detik** per pengujian untuk mencegah *infinite loop*.