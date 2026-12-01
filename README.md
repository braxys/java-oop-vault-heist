# Vault Heist — PBO Edition

Platform kompetisi Java OOP real-time: peserta menulis kode Java di browser,
server mengompilasi & memvalidasinya per layer, dan sabotase antar-peserta
berjalan lewat Socket.io.

Setiap layer adalah **satu file Java mandiri** (`Layer1.java` … `Layer7.java`),
persis seperti file yang kamu buka di NetBeans. Model pendukungnya ada di
`engine/models/` dan source-nya bisa dibaca langsung dari panel misi.

## Menjalankan

```bash
npm install
npm run dev
```

`npm run dev` otomatis memilih port backend yang bebas (mulai dari 3001) dan
menyamakan proxy Vite dengan port itu, lalu mencetak URL-nya:

```
[DEV] Port 3001 sedang dipakai proses lain. Memakai port 3002.
[DEV] Backend  : http://localhost:3002
[DEV] Frontend : lihat baris "Local:" milik VITE di bawah (default 5173)
```

Buka URL frontend yang dicetak Vite. Tidak perlu mengatur port secara manual.

### Produksi

```bash
npm run build
npm start          # default http://localhost:3001
```

Build produksi menyajikan frontend dari `dist/` dan API dari proses yang sama.

### Deploy ke Railway

Railway **Free plan** ($0, tanpa kartu kredit) bisa menjalankan proyek ini, dengan
satu catatan penting: service Free **tidur setelah 5–10 menit tanpa traffic** dan
bangun saat ada request berikutnya. Untuk kelas, pilih **Hobby ($5/bulan)** agar
selalu hidup. Lihat [DEPLOY.md](DEPLOY.md) untuk langkah lengkapnya.

Cara tercepat:

1. Push repo ke GitHub (sudah dilakukan).
2. Di Railway: **New Project → Deploy from GitHub repo** → pilih repo ini.
   Railway otomatis mendeteksi `railway.json` + `Dockerfile`.
3. Set variabel `ADMIN_KEY` (jangan pakai default).
4. Generate domain di tab **Settings → Networking**.

Tidak perlu build command manual: image sudah memuat Node + JDK, dan server
mengompilasi engine Java sendiri saat start.

### Environment

| Variabel | Default | Fungsi |
|---|---|---|
| `PORT` | `3001` | Port backend (Railway meng-inject otomatis) |
| `VAULT_SERVER_PORT` | ikut `PORT` | Target proxy Vite bila dijalankan terpisah |
| `ADMIN_KEY` | `asprak2026` | Kunci panel admin (header `x-admin-key`) |
| `BASE_URL` | deteksi otomatis | Target skrip uji (`test:e2e`, `test:socket`, `test:ui`) |
| `FRONTEND_URL` | deteksi otomatis | Target `login-flow-test` |

> **Wajib di produksi:** set `ADMIN_KEY` lewat environment variable. Nilai default
> hanya untuk demo lokal.

Menjalankan manual dengan port tertentu:

```powershell
$env:PORT=3101; $env:VAULT_SERVER_PORT=3101; npm run dev
```

## Prasyarat

- **Node.js 18+**
- **JDK** dengan `javac` dan `java` di `PATH` (diuji pada javac 25)

Engine Java dikompilasi **otomatis saat server start**: model dulu ke `engine/`,
lalu validator. Bila kompilasi gagal, server menolak start dengan pesan jelas —
bukan diam-diam menerima submission yang pasti gagal.

## Halaman

| Route | Isi |
|---|---|
| `/` | Lobby: registrasi peserta (label `Nama` placeholder `RA-NAMA`, dan `HackerNAMA`), toggle tema |
| `/heist` | Arena peserta: waiting room, misi + definisi class target, editor per layer, sabotage shop, attack feed |
| `/projector` | Layar proyektor: progress race, attack radar, podium, kontrol admin, toggle tema |

## Fitur sesi

- **Waiting room.** Sebelum asprak menekan **Start**, peserta hanya melihat
  "Menunggu Asisten Praktikum memulai sesi...". Soal, editor, dan toko sabotase
  tidak dirender, dan `POST /api/submit` / `POST /api/sabotage` ditolak HTTP 400
  oleh server. Begitu timer berjalan, workspace terbuka real-time lewat socket.
  Saat **Pause**, gate tertutup lagi dengan pesan "Sesi dijeda".
- **Light/Dark mode.** Tombol di header lobby, workspace, dan projector. Palet
  ditukar lewat `data-theme` pada `<html>`, termasuk latar code editor. Pilihan
  tersimpan di `localStorage`.
- **Editor per layer.** Tab editor menunjukkan `LAYER1.JAVA`, `LAYER2.JAVA`, dst.
  Draft disimpan per layer; setelah layer N lolos, editor otomatis memuat
  template `Layer(N+1).java`.

## Perintah

```bash
npm run dev          # backend + frontend (port otomatis)
npm run build        # build frontend ke dist/
npm start            # server produksi
npm run typecheck    # tsc --noEmit
npm run engine:build # kompilasi engine/ secara manual

npm run test:layers  # self-test 7 layer + 7 kasus salah + 2 kasus kontrak
npm run test:no-anonymous # pastikan soal bebas anonymous class/lambda
npm run test:e2e     # assertion REST API   (butuh server)
npm run test:socket  # assertion Socket.io  (butuh server)
npm run test:ui      # assertion DOM nyata  (butuh server + Chrome)
npm run seed:demo    # isi data demo untuk uji UI
```

Skrip yang butuh server **mendeteksi port backend secara otomatis** (memeriksa
`/api/health` pada port 3001-3012 dan 3100-3111), jadi tetap jalan meski
`npm run dev` memilih port lain. Untuk menunjuk server tertentu secara eksplisit:

```powershell
$env:BASE_URL='http://localhost:3102'; npm run test:e2e
```

`test:ui` membutuhkan data demo, jadi jalankan berurutan:

```powershell
npm run seed:demo
npm run test:ui
```

`test:ui` membuka **dev server Vite** (bukan `dist/`), jadi tidak terpengaruh
bundle produksi yang mungkin basi. `npm start` hanya menyajikan `dist/` kalau
folder itu sudah ada **saat server dijalankan** — kalau `dist/` dibuat setelah
server hidup, jalankan ulang server.

Uji alur browser dari lobby sampai masuk `/heist`:

```powershell
node scripts/login-flow-test.mjs   # frontend terdeteksi otomatis (Vite atau produksi)
```

## Struktur

```
engine/                Java default package, tanpa `package`
  models/              Buku, Akun, Pegawai, Notifikasi, Pembayaran, BisaCetak
  HeistValidator.java  validator JSON, memanggil LayerN lewat reflection
src/server/            Express + Socket.io
  javaRunner.ts        sanitasi, sandbox, javac/java, timeout 3000 ms
  engineSources.ts     baca engine/models untuk /api/layers
  state.ts             players, timer, attack log, reward, shield
  socket.ts            broadcast real-time
  index.ts             seluruh route API + gate sesi + static SPA
src/pages/             LobbyPage, HeistPage, ProjectorPage
src/components/        TopBar, MissionCard, TargetClassPanel, WaitingRoom,
                       ThemeToggle, CodeEditor, LayerList, SabotageShop,
                       AttackFeed, ProgressRace, AttackRadar, Podium
src/shared/            types.ts, layers.ts, layerFiles.ts, className.ts
src/lib/               api, session, socket, theme, timer, useGameState
```

## API singkat

| Endpoint | Keterangan |
|---|---|
| `GET /api/layers` | `{ layers, sources }` — `sources` berisi source asli `engine/models/*.java` |
| `POST /api/join` | Daftar peserta, mengembalikan `playerId` |
| `POST /api/submit` | `{ playerId, layer, code }`; hanya saat timer `running` |
| `POST /api/sabotage` | `{ attackerId, targetId, type }`; hanya saat timer `running` |
| `POST /api/admin` | `start` / `pause` / `reset` / `purge` / `duration` (header `x-admin-key`) |
| `GET /api/state` | Snapshot pemain, timer, 10 log serangan terakhir |

## Keamanan sandbox

Kode peserta ditolak bila mengandung `java.io`, `java.nio`, `Runtime`,
`ProcessBuilder`, `System.exit`, `reflect`, `Thread`, `Socket`, `ClassLoader`,
`Unsafe`, `File*`, `getRuntime`, atau `URLClassLoader`. Kompilasi dan eksekusi
masing-masing dibatasi 3000 ms. Nama class utama wajib `LayerN` sesuai layer yang
dikerjakan; deklarasi yang salah ditolak sebelum `javac` dijalankan.
