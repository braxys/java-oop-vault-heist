# SYSTEM ARCHITECTURE: VAULT HEIST

## 1. Struktur Direktori Proyek
```text
vault-heist/
├── engine/                       # Core Java (dikelola backend)
│   ├── models/                   # Model pendukung, satu class per file, default package
│   │   ├── Buku.java             # private judul/stok + getter/setter
│   │   ├── Akun.java             # constructor + getSaldo()
│   │   ├── Pegawai.java          # protected nama/jabatan + getInfo()
│   │   ├── Notifikasi.java       # kirim() -> "Pesan Default"
│   │   ├── Pembayaran.java       # public abstract class, hitungTotal(int)
│   │   └── BisaCetak.java        # public interface, cetak()
│   └── HeistValidator.java       # Entrypoint: java HeistValidator <LayerNumber>
├── sandbox/                      # Direktori kerja terisolasi per peserta (gitignored)
│   └── <playerId>/               # models + LayerN.java + hasil .class
├── src/
│   ├── pages/                    # LobbyPage (/), HeistPage (/heist), ProjectorPage (/projector)
│   ├── components/               # CodeEditor, MissionCard, TargetClassPanel, WaitingRoom, ThemeToggle, ...
│   ├── shared/
│   │   ├── layers.ts             # Teks misi, signature, hint, kriteria per layer
│   │   ├── layerFiles.ts         # Template Layer1..Layer7 + nama file per layer
│   │   └── types.ts              # Tipe & konstanta bersama (TOTAL_LAYERS, SHOP_ITEMS, ...)
│   ├── lib/                      # api, session, socket, theme, timer, useGameState
│   └── server/
│       ├── state.ts              # In-memory store (players, timer, attackLogs)
│       ├── javaRunner.ts         # Sanitasi, sandbox, javac & java, ensureEngineCompiled
│       ├── engineSources.ts      # Baca source engine/models untuk /api/layers
│       ├── socket.ts             # Broadcaster event real-time
│       └── index.ts              # REST API + gate sesi + static dist/
├── LAYERS.md
├── ARCHITECTURE.md
├── AGENTS.md
└── README.md
```

## 2. Alur Kompilasi & Validasi Java (`javaRunner.ts`)

1. **Gate sesi:** `POST /api/submit` dan `POST /api/sabotage` ditolak HTTP 400
   kecuali `timer.status === 'running'`.
2. **Sanitasi:** tolak kode kosong, lebih dari `MAX_CODE_LENGTH`, atau mengandung
   `java.io`, `java.nio`, `Runtime`, `ProcessBuilder`, `System.exit`, `reflect`,
   `Thread`, `Socket`, `ClassLoader`, `Unsafe`, `File*`, `getRuntime`,
   `URLClassLoader`. Lalu pastikan deklarasi `public class` bernama `LayerN`
   (kalau tidak, tolak sebelum javac dengan pesan jelas).
3. **Isolasi:** `sandbox/<playerId>/` dihapus lalu dibuat ulang (sisa `.class`
   dari submit sebelumnya tidak boleh membuat kompilasi gagal terlihat lulus).
   Seluruh `engine/models/*.java` disalin ke situ, kode peserta ditulis sebagai
   `LayerN.java`.
4. **Kompilasi:** `javac -encoding UTF-8 -d . <daftar file eksplisit>` dengan
   `cwd = sandbox/<playerId>`. File dienumerasi, bukan `*.java`, karena
   `execFile` tidak lewat shell (glob hanya di-expand launcher javac di Windows).
   Timeout 3000 ms.
5. **Eksekusi:** `java -cp <sandbox><path.delimiter><engine> HeistValidator <N>`
   dari root proyek. Timeout 3000 ms.
6. **Kontrak output:** `HeistValidator` mencetak tepat satu baris JSON:
   `{"success": true, "message": "Layer N berhasil ditembus!"}` atau
   `{"success": false, "message": "..."}`.

### Cara `HeistValidator` memanggil kode peserta

`HeistValidator N` melakukan `Class.forName("LayerN")`,
`getDeclaredConstructor().newInstance()`, lalu `getMethod(...)` untuk satu method
tetap per layer dan memeriksa hasilnya memakai model pendukung. Tidak ada
superclass atau interface wajib; peserta bebas menambah method/inner class.

| Layer | Method yang dipanggil |
|---|---|
| 1 | `jalankan(Buku)` |
| 2 | `buatAkun()` |
| 3 | `buatPegawai()` |
| 4 | `buatNotifikasi()` |
| 5 | `buatPembayaran()` |
| 6 | `buatPencetak(Akun)` |
| 7 | `buatLaporan(Akun, Pembayaran)` |

### Kompilasi engine saat startup

`ensureEngineCompiled()` dijalankan sebelum `listen`. Dua tahap:

```bash
javac -encoding UTF-8 -d engine engine/models/*.java        # model dulu
javac -encoding UTF-8 -cp engine -d engine engine/*.java    # lalu validator
```

`-d engine` (bukan `-d engine/models`) wajib: model memakai default package,
sehingga `.class` harus mendarat di root classpath agar ditemukan oleh
`-cp engine`. Kalau kompilasi gagal, server berhenti dengan exit code 1.

## 3. Data Model (In-Memory State)
```typescript
interface Player {
  id: string;
  name: string;
  className: string;         // Identitas workspace: sandbox/<playerId>/, nama leaderboard
  currentLayer: number;      // 1 sampai 8 (8 berarti selesai semua 7 layer)
  coins: number;             // Modal awal 60 CR
  hasShield: boolean;
  sabotageCount: number;
  finishedAt: number | null;
  activeEffects: {
    type: 'BLUR' | 'FLIP' | 'FREEZE';
    attackerName: string;
    expiresAt: number;
  }[];
}

interface AttackLog {
  id: string;
  attacker: string;
  target: string;
  type: 'BLUR' | 'FLIP' | 'FREEZE' | 'INJECT_BUG' | 'SHIELD';
  blocked: boolean;
  timestamp: number;
}
```

## 4. Kontrak API & Event Real-Time
- `GET /api/health`: status server.
- `GET /api/layers`: `{ layers: LayerSpec[], sources: Record<string, string> }`.
  `sources` berisi source asli tiap file `engine/models/*.java`, dibaca dari disk
  saat request (tidak ada salinan kedua di frontend). Dipakai panel
  **Definisi Class Target**.
- `POST /api/join`: mendaftarkan peserta, mengembalikan profil + `playerId`.
- `POST /api/submit`: `{ playerId, layer, code }`. Ditolak 400 bila timer bukan
  `running`. Sukses → tambah koin, naikkan `currentLayer`, catat `finishedAt`
  pada layer 7, broadcast.
- `POST /api/sabotage`: `{ attackerId, targetId, type }`, juga hanya saat
  `running`. Cek saldo, konsumsi shield target, terapkan efek atau blokir.
- `POST /api/sabotage/ack`: peserta mengakui injeksi sudah diterapkan (state-driven).
- `POST /api/admin`: `start` | `pause` | `reset` | `purge` | `duration`,
  header `x-admin-key`.
- `GET /api/state` + WebSocket `state:update`: snapshot pemain, timer, 10 log
  terakhir. Socket juga menyiarkan `player:update`, `sabotage:applied`,
  `sabotage:inject`, `sabotage:blocked`.

## 5. Frontend

- **Editor per layer.** Satu `textarea` berisi satu file `LayerN.java`. Draft
  disimpan per layer di `localStorage` dengan kunci
  `vault-heist-code:<className>:L<layer>`. Setelah layer N lolos, editor otomatis
  memuat template `Layer(N+1).java` (draft tersimpan dipakai kalau ada).
- **Panel target.** `MissionCard` menampilkan `TargetClassPanel` berisi source
  read-only model yang dipakai layer aktif.
- **Waiting room.** `gateOpen = timer.status === 'running'`. Saat tertutup,
  `WaitingRoom` menggantikan seluruh workspace; `CodeEditor` tidak di-mount sama
  sekali sehingga `textarea` tidak ada di DOM. Server juga menolak submit dan
  sabotase, jadi gate tidak bisa ditembus lewat `curl`.
- **Tema.** Token `vault-*` di Tailwind memetakan ke CSS variable RGB
  (`--vault-bg`, `--vault-surface`, …). `[data-theme='light'|'dark']` di `<html>`
  menukar seluruh palet, termasuk latar editor. Pilihan disimpan di
  `localStorage['vault-heist-theme']`; skrip kecil di `index.html` menerapkannya
  sebelum React mount agar tidak ada kedipan tema.
