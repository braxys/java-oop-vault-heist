# Per-Layer Java Files, Target Class Panel, Theme Toggle, Session Gate — Design

Disetujui secara lisan oleh pemilik proyek ("gas") setelah tiga opsi per layer dibahas.

## Intent

Arsitektur Java saat ini memaksa peserta menulis satu class besar (`HeistAgent`)
berisi 7 method `crackLayerN`. Itu tidak menyerupai cara mahasiswa menulis Java di
NetBeans, dan seluruh model pendukung ditumpuk dalam satu file `VaultSystem.java`
sehingga peserta tidak pernah melihat definisi class yang mereka pakai.

Tujuan: setiap layer menjadi satu file Java mandiri, model pendukung menjadi file
terpisah yang bisa dibaca peserta, dan sesi praktikum punya gate yang jelas antara
"menunggu asprak" dan "sedang berjalan".

## Goals

- 6 file model top-level di `engine/models/`, tanpa outer class dan tanpa `package`.
- Editor berisi tepat satu file `LayerN.java` (8–12 baris) per layer.
- Panel misi menampilkan source read-only model yang dipakai layer aktif.
- Tema terang/gelap di lobby, workspace, dan projector.
- Workspace terkunci sampai timer berstatus `running`.

## Non-goals

- Tidak menambah layer ke-7 baru; Layer 7 memakai kombinasi `Akun` + `Pembayaran` + `BisaCetak`.
- Tidak mempertahankan topik `static`/`final` (model pendukungnya tidak ada di daftar 6 file).
- Tidak menambah sistem login; identitas peserta tetap in-memory.

## Anti-goals

- Gate yang hanya ada di UI (bisa ditembus `curl`).
- Dua sumber kebenaran untuk source model (salinan TS yang bisa basi).
- Tema terang yang masih memakai warna gelap hardcoded (`zinc-*`, `#0B0B0E`).

## Constraints

- Class peserta harus `public class LayerN` di file `LayerN.java` — kalau tidak,
  NetBeans menandai "class must be declared in its own file", persis yang dihindari.
- `engine/models/*.java` **wajib** dikompilasi dengan `-d engine` supaya class file
  mendarat di root classpath. Default package + `-d engine/models` akan menghasilkan
  `engine/models/Buku.class` yang tidak ditemukan oleh `-cp engine`.
- Timeout kompilasi & eksekusi tetap 3000 ms; daftar kata terlarang tidak berubah.
- Field "Nama Class Java" di lobby kini hanya identitas workspace (`sandbox/<Nama>/`)
  dan nama leaderboard, bukan lagi nama class Java.

## Approaches considered

### Kontrak method per layer

1. **Satu method tetap per layer, dipanggil via reflection** — dipilih.
2. Semua layer `implements Misi` — butuh file ke-7 di luar daftar yang diminta, dan
   memaksa `@Override`.
3. Pertahankan superclass `HeistAgent` — bertentangan langsung dengan permintaan.

### Tema

1. **Token `vault-*` di Tailwind → CSS variable, tukar lewat `data-theme`** — dipilih.
2. Varian `dark:` di setiap elemen — menyentuh hampir semua baris JSX, mudah terlewat.

### Gate sesi

1. **UI + penolakan di server** — dipilih.
2. UI saja — peserta bisa memanggil API langsung sebelum timer jalan.

## Layer map

| Layer | Model | Method di `LayerN.java` | Lolos bila |
|---|---|---|---|
| 1 | `Buku` | `public void jalankan(Buku buku)` | `getJudul()=="PBO Dasar"` dan `getStok()==7` |
| 2 | `Akun` | `public Akun buatAkun()` | non-null, `getSaldo()==500` |
| 3 | `Pegawai` | `public Pegawai buatPegawai()` | subclass, `getInfo()=="Budi - Dosen"` |
| 4 | `Notifikasi` | `public Notifikasi buatNotifikasi()` | subclass, `kirim()=="Pesan Kustom"` |
| 5 | `Pembayaran` | `public Pembayaran buatPembayaran()` | `hitungTotal(10000)==12500`, `hitungTotal(4000)==6500` (rumus `n + 2500`) |
| 6 | `BisaCetak` | `public BisaCetak buatPencetak(Akun akun)` | `cetak()=="SALDO: 750"` untuk `Akun("Siti",750)`, `"SALDO: 12"` untuk `Akun("Rafi",12)` |
| 7 | gabungan | `public BisaCetak buatLaporan(Akun akun, Pembayaran pembayaran)` | `"TOTAL: 6500"` (saldo 6000, `n+500`) dan `"TOTAL: 3000"` (saldo 1000, `n*3`) |

## Alur runner

```
sandbox/<NamaClass>/
  1. salin engine/models/*.java
  2. tulis LayerN.java
  3. hapus *.class lama
  4. javac -encoding UTF-8 -d . <semua .java>      (cwd = sandbox/<NamaClass>)
  5. java -cp <sandbox><delim><engine> HeistValidator <N>
```

## Gate

`gateOpen = timer.status === 'running'`. Saat tertutup: mission card, editor,
sabotage shop, dan attack feed tidak dirender sama sekali; yang tampil hanya header
ringkas + pesan sesuai status (`idle` / `paused` / `ended`). Server menolak
`POST /api/submit` dan `POST /api/sabotage` dengan 400 bila status bukan `running`.
