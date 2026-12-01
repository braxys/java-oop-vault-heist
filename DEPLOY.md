# DEPLOY — Railway

Panduan men-deploy **Vault Heist: PBO Edition** ke Railway.

## Kenapa Railway, bukan Vercel

| Kebutuhan | Vercel (serverless) | Railway (container) |
|---|---|---|
| `javac` / `java` untuk menilai submission | ❌ tidak ada JDK, tidak boleh spawn | ✅ image memuat JDK 17 |
| Tulis file ke `sandbox/` | ❌ filesystem read-only | ✅ writable |
| WebSocket Socket.io | ❌ tidak long-lived | ✅ didukung |
| State in-memory (players, timer) | ❌ hilang antar invocation | ✅ satu proses persisten |
| Timer 30 menit | ❌ tidak ada proses hidup | ✅ jalan terus |

Kesimpulan: aplikasi ini **butuh satu proses yang hidup terus**, jadi butuh
container/VPS, bukan serverless.

## Apakah Railway gratis?

Ada dua tahap:

| | Free | Trial (30 hari pertama) | Hobby |
|---|---|---|---|
| Biaya | **$0**, tanpa kartu kredit | $0 | $5/bulan (termasuk $5 usage) |
| Kredit usage | **$1/bulan** | $5 sekali | $5/bulan |
| Service tidur saat idle | **Ya** (5–10 menit) | Tidak | Tidak |
| RAM / CPU per service | 0.5 GB / 1 vCPU | 1 GB / 2 vCPU | 48 GB / 48 vCPU |
| Domain `*.up.railway.app` | ✅ | ✅ | ✅ |
| Custom domain | ❌ | ✅ | ✅ |

**Penting untuk proyek ini:** Free plan memberi `$1` usage/bulan. Dengan harga
RAM $10/GB/bulan, `$1` setara ~100 MB RAM **selama 24 jam penuh**. Aplikasi ini
(Node + JVM untuk `javac`) realistis memakai lebih dari itu kalau terus hidup.
Karena service Free tidur saat idle, biaya praktis mendekati nol untuk pemakaian
sesekali — tapi **untuk sesi kelas yang panjang, gunakan Hobby ($5)**.

Cek harga terbaru di <https://railway.com/pricing> sebelum memutuskan.

## Langkah deploy

### 1. Prasyarat
- Repo sudah di GitHub: <https://github.com/braxys/java-oop-vault-heist>
- Akun Railway (<https://railway.com>)

### 2. Buat project
1. Buka Railway → **New Project**.
2. Pilih **Deploy from GitHub repo**.
3. Pilih `braxys/java-oop-vault-heist`.
4. Railway membaca `railway.json` dan memakai **Dockerfile** sebagai builder.

Kalau repo belum terlihat, beri Railway akses ke repo tersebut di GitHub
(**Settings → Applications → Railway**).

### 3. Set environment variable
Di tab **Variables**, tambahkan:

```
ADMIN_KEY=<kunci-rahasia-pilihanmu>
```

`PORT` **jangan** diisi manual — Railway meng-inject otomatis dan server sudah
membacanya (`process.env.PORT ?? 3001`).

### 4. Generate domain
**Settings → Networking → Generate Domain**. Hasilnya seperti
`vault-heist-production.up.railway.app`.

### 5. Verifikasi
```bash
curl https://<domain-kamu>/api/health
# {"ok":true,"serverTime":...,"uptime":...}
```

Lalu buka domain itu di browser. Login sebagai peserta, minta asprak menekan
**Start** di `/projector`, dan pastikan Run & Crack menilai kode.

## Yang sudah disiapkan di repo

| File | Fungsi |
|---|---|
| `Dockerfile` | Multi-stage: stage build (Node 22 + semua deps, `vite build`), stage runtime (Node 22 + OpenJDK 17 + `npm ci --omit=dev` + `dist/`) |
| `.dockerignore` | mencegah `dist/`, `sandbox/`, `*.class` lokal ikut ke image |
| `railway.json` | builder Dockerfile, healthcheck `/api/health`, restart on failure |

Dockerfile sengaja **multi-stage**, bukan satu stage dengan `npm prune`. Dua bug
produksi pernah terjadi dan keduanya berasal dari pemangkasan dependensi:

1. `ENV NODE_ENV=production` sebelum `npm ci` → npm melewati `devDependencies` →
   `vite` tidak terpasang → build gagal dengan `sh: 1: vite: not found`.
2. `npm prune --omit=dev` di stage yang sama → shim `node_modules/.bin` tidak
   dibuat ulang → `tsx` tidak bisa dipanggil saat start.

Multi-stage menghindari keduanya: stage build memasang **semua** dependensi,
stage runtime melakukan `npm ci --omit=dev` dari nol sehingga npm membuat shim
bin dengan benar.

Server mengompilasi engine Java **saat start** (`ensureEngineCompiled`). Kalau
`javac` tidak ada, server menolak start dengan exit code 1 — jadi kegagalan
konfigurasi ketahuan langsung, bukan saat peserta menekan Run.

## Batasan yang perlu diketahui

1. **State hilang saat redeploy/restart.** Semua data (peserta, timer, log
   serangan) in-memory. Restart = sesi baru. Untuk satu sesi kelas ini biasanya
   justru diinginkan.
2. **Satu instance saja.** Jangan aktifkan multiple replica: timer dan state
   akan terpecah. Railway Free/Hobby default 1 replica.
3. **Sandbox Java bukan isolasi keamanan sungguhan.** Kode peserta disaring
   (blokir `java.io`, `Runtime`, `ProcessBuilder`, dll.) dan dibatasi timeout
   3000 ms, tapi ini bukan container terpisah per submission. Jalankan hanya
   untuk peserta yang tepercaya (praktikum).
4. **Filesystem ephemeral.** `sandbox/` hilang saat redeploy; itu tidak masalah
   karena selalu dibuat ulang per submission.
5. **Build image butuh JDK + Node.** Build pertama ~2–4 menit; berikutnya
   ter-cache.

## Alternatif

- **Render** — punya free web service, juga container, tapi free tier tidur.
- **Fly.io** — cocok untuk container persisten, ada free allowance terbatas.
- **VPS** (DigitalOcean/Hetzner/IDCloudHost) — paling terkontrol; jalankan
  `docker build -t vault-heist . && docker run -p 3001:3001 --env ADMIN_KEY=... vault-heist`.
- **Vercel** — **tidak bisa** untuk aplikasi ini apa adanya (tidak ada JDK,
  tidak ada filesystem writable, tidak ada WebSocket persisten).
