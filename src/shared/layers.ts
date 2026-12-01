export interface LayerSpec {
  layer: number;
  slug: string;
  title: string;
  concept: string;
  tier: 1 | 2;
  reward: number;
  mission: string;
  signature: string;
  hint: string;
  validation: string;
  targetModel: string;
  targetClass: string;
}

export const LAYERS: LayerSpec[] = [
  {
    layer: 1,
    slug: 'encapsulation',
    title: 'Encapsulation — Getter & Setter',
    concept: 'Encapsulation',
    tier: 1,
    reward: 70,
    mission:
      'Lengkapi method jalankan(Buku buku): ubah judul menjadi "PBO Dasar" dan stok menjadi 7 menggunakan setter.',
    signature: 'public void jalankan(Buku buku)',
    hint:
      'judul dan stok bersifat private. Gunakan buku.setJudul("PBO Dasar") dan buku.setStok(7).',
    validation: 'buku.getJudul() bernilai "PBO Dasar" dan buku.getStok() bernilai 7.',
    targetModel: 'Buku',
    targetClass: 'class Buku',
  },
  {
    layer: 2,
    slug: 'constructor',
    title: 'Constructor & Instansiasi Objek',
    concept: 'Constructor',
    tier: 1,
    reward: 70,
    mission: 'Kembalikan objek Akun baru dengan nama "Budi" dan saldo 500.',
    signature: 'public Akun buatAkun()',
    hint: 'Constructor Akun menerima dua parameter: new Akun("Budi", 500).',
    validation: 'Objek tidak null dan getSaldo() bernilai 500.',
    targetModel: 'Akun',
    targetClass: 'class Akun',
  },
  {
    layer: 3,
    slug: 'inheritance-super',
    title: 'Inheritance & Keyword super',
    concept: 'Inheritance & super',
    tier: 1,
    reward: 70,
    mission:
      'Buat subclass Pegawai yang memanggil super("Budi", "Dosen") pada constructor-nya, lalu kembalikan instance tersebut.',
    signature: 'public Pegawai buatPegawai()',
    hint:
      'Deklarasikan inner class: static class Dosen extends Pegawai { Dosen() { super("Budi", "Dosen"); } } lalu return new Dosen().',
    validation:
      'Objek turunan Pegawai (bukan Pegawai langsung) dengan getInfo() bernilai "Budi - Dosen".',
    targetModel: 'Pegawai',
    targetClass: 'class Pegawai',
  },
  {
    layer: 4,
    slug: 'overriding',
    title: 'Method Overriding',
    concept: 'Polymorphism — Override',
    tier: 2,
    reward: 110,
    mission: 'Kembalikan objek turunan Notifikasi yang meng-override kirim() agar mengembalikan "Pesan Kustom".',
    signature: 'public Notifikasi buatNotifikasi()',
    hint:
      'Deklarasikan inner class: static class PesanKustom extends Notifikasi { @Override public String kirim() { return "Pesan Kustom"; } } lalu return new PesanKustom().',
    validation: 'Objek turunan Notifikasi dengan kirim() bernilai "Pesan Kustom".',
    targetModel: 'Notifikasi',
    targetClass: 'class Notifikasi',
  },
  {
    layer: 5,
    slug: 'abstract-class',
    title: 'Abstract Class Implementation',
    concept: 'Abstract Class',
    tier: 2,
    reward: 110,
    mission:
      'Kembalikan objek turunan Pembayaran yang mengimplementasikan hitungTotal(int nominal) sebagai nominal + 2500.',
    signature: 'public Pembayaran buatPembayaran()',
    hint:
      'Deklarasikan inner class: static class Pajak extends Pembayaran { @Override public int hitungTotal(int nominal) { return nominal + 2500; } } lalu return new Pajak().',
    validation: 'hitungTotal(10000) = 12500 dan hitungTotal(4000) = 6500.',
    targetModel: 'Pembayaran',
    targetClass: 'abstract class Pembayaran',
  },
  {
    layer: 6,
    slug: 'interface',
    title: 'Interface Implementation',
    concept: 'Interface',
    tier: 2,
    reward: 110,
    mission:
      'Kembalikan objek yang implements BisaCetak dengan cetak() mengembalikan "SALDO: " + akun.getSaldo().',
    signature: 'public BisaCetak buatPencetak(Akun akun)',
    hint:
      'Deklarasikan inner class: static class Pencetak implements BisaCetak dengan field akun, lalu public String cetak() { return "SALDO: " + akun.getSaldo(); }.',
    validation: 'cetak() = "SALDO: 750" untuk Akun("Siti", 750) dan "SALDO: 12" untuk Akun("Rafi", 12).',
    targetModel: 'BisaCetak',
    targetClass: 'interface BisaCetak',
  },
  {
    layer: 7,
    slug: 'final-heist',
    title: 'Final Heist — Kombinasi',
    concept: 'Interface + Abstract Class',
    tier: 2,
    reward: 110,
    mission:
      'Kembalikan objek yang implements BisaCetak dengan cetak() mengembalikan "TOTAL: " + pembayaran.hitungTotal(akun.getSaldo()).',
    signature: 'public BisaCetak buatLaporan(Akun akun, Pembayaran pembayaran)',
    hint:
      'Deklarasikan inner class: static class Laporan implements BisaCetak dengan field akun dan pembayaran, lalu public String cetak() { return "TOTAL: " + pembayaran.hitungTotal(akun.getSaldo()); }.',
    validation:
      'cetak() = "TOTAL: 6500" untuk saldo 6000 dengan hitungTotal(n) = n + 500, dan "TOTAL: 3000" untuk saldo 1000 dengan hitungTotal(n) = n * 3.',
    targetModel: 'BisaCetak',
    targetClass: 'interface BisaCetak + abstract class Pembayaran',
  },
];

export const LAYER_BY_NUMBER: Record<number, LayerSpec> = LAYERS.reduce(
  (acc, layer) => ({ ...acc, [layer.layer]: layer }),
  {} as Record<number, LayerSpec>,
);
