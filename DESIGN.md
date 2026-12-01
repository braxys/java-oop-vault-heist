# DESIGN SYSTEM & VISUAL GUIDELINES: VAULT HEIST

## 1. Estetika & Arah Visual
- **Tema:** *Dark Tactical Cyber-Terminal* dengan tata letak **Editorial / Swiss Grid** yang bersih, terstruktur, dan kontras tinggi agar terbaca jelas baik di layar laptop peserta maupun proyektor kelas.
- **Prinsip Utama:** Hindari *drop-shadow* berat, efek *glow* berlebihan, atau teks 3D. Gunakan garis batas (`border`) tipis yang presisi dan tipografi monospace untuk menegaskan nuansa sistem keamanan.

## 2. Palet Warna (Tailwind / CSS Variables)
- **Background Utama:** `#09090B` (`zinc-950`)
- **Surface / Panel Kartu:** `#121215` dengan border `1px solid #27272A` (`zinc-800`)
- **Surface Elevated (Hover / Active Layer):** `#18181B` (`zinc-900`)
- **Teks Utama:** `#F4F4F5` (`zinc-100`)
- **Teks Sekunder / Muted:** `#A1A1AA` (`zinc-400`)
- **Aksen Sukses / Sistem Aman:** `#10B981` (`emerald-500`)
- **Aksen Informasi / Koin (`CR`):** `#06B6D4` (`cyan-500`)
- **Aksen Bahaya / Sabotase:** `#EF4444` (`red-500`)
- **Aksen Peringatan / Shield:** `#F59E0B` (`amber-500`)

## 3. Tipografi
- **UI & Heading:** `Inter` atau `Plus Jakarta Sans` (weight 600–700 untuk judul section, tracking rapat `-0.02em`).
- **Code Editor, Console & Angka Timer/Koin:** `JetBrains Mono` atau `Fira Code` (tabular numbers `tabular-nums` agar timer dan koin tidak bergeser saat berubah).

## 4. Perilaku Visual Efek Sabotase (Pada Layar `/heist`)
- **BLUR (`filter: blur(5px)`):** Terapkan CSS filter pada kontainer editor kode selama 6 detik. Tampilkan overlay banner merah di bagian atas layar: `⚠️ VISUAL JAMMED BY [NAMA PENYERANG]`.
- **FLIP (`transform: rotate(180deg)`):** Terapkan transisi halus `transition-transform duration-300` yang memutar seluruh kotak editor kode 180 derajat selama 8 detik. Editor tetap bisa diketik dalam kondisi terbalik.
- **FREEZE:** Tampilkan lapisan semi-transparan biru es (`bg-cyan-950/40 backdrop-blur-[1px]`) di atas editor selama 5 detik yang menonaktifkan interaksi pointer dan tombol *Run* dengan indikator hitung mundur sisa waktu beku.
- **INJECT BUG:** Sisipkan 1 baris komentar `// [SABOTASE DARI NAMA_PENYERANG] Sistem diretas!` dan 1 karakter `;` nyasar di tengah baris kode secara langsung ke state teks editor peserta.