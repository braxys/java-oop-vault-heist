# SPESIFIKASI 7 LAYER PBO JAVA

Setiap layer punya **satu file Java sendiri** di editor: `Layer1.java` … `Layer7.java`.
Model pendukung ada di `engine/models/` sebagai file terpisah (default package, tanpa
outer class) sehingga bisa dibaca peserta lewat panel **Definisi Class Target**.

`VaultSystem.java` dan `HeistAgent.java` **sudah tidak ada**. Class peserta tidak
`extends` apa pun: cukup `public class LayerN` dengan satu method tetap yang sudah
disebut di misi. Validator memanggil method itu lewat reflection.

## Peta layer

| Layer | Model pendukung | File editor | Method yang dipanggil validator | Lolos bila |
|---|---|---|---|---|
| 1 | `Buku` | `Layer1.java` | `public void jalankan(Buku buku)` | `getJudul()=="PBO Dasar"`, `getStok()==7` |
| 2 | `Akun` | `Layer2.java` | `public Akun buatAkun()` | non-null, `getSaldo()==500` |
| 3 | `Pegawai` | `Layer3.java` | `public Pegawai buatPegawai()` | subclass, `getInfo()=="Budi - Dosen"` |
| 4 | `Notifikasi` | `Layer4.java` | `public Notifikasi buatNotifikasi()` | subclass, `kirim()=="Pesan Kustom"` |
| 5 | `Pembayaran` | `Layer5.java` | `public Pembayaran buatPembayaran()` | `hitungTotal(10000)==12500`, `hitungTotal(4000)==6500` |
| 6 | `BisaCetak` + `Akun` | `Layer6.java` | `public BisaCetak buatPencetak(Akun akun)` | `cetak()=="SALDO: 750"` dan `"SALDO: 12"` |
| 7 | `BisaCetak` + `Akun` + `Pembayaran` | `Layer7.java` | `public BisaCetak buatLaporan(Akun akun, Pembayaran pembayaran)` | `cetak()=="TOTAL: 6500"` dan `"TOTAL: 3000"` |

Layer 7 adalah tantangan gabungan: tidak ada model baru, peserta memakai ulang
`Akun`, `Pembayaran`, dan `BisaCetak`.

---

## Model pendukung (`engine/models/`)

### `Buku.java`
```java
class Buku {
    private String judul;
    private int stok;

    public String getJudul() { return judul; }
    public void setJudul(String judul) { this.judul = judul; }
    public int getStok() { return stok; }
    public void setStok(int stok) { this.stok = stok; }
}
```

### `Akun.java`
```java
class Akun {
    private String nama;
    private int saldo;

    public Akun(String nama, int saldo) {
        this.nama = nama;
        this.saldo = saldo;
    }

    public int getSaldo() { return saldo; }
}
```

### `Pegawai.java`
```java
class Pegawai {
    protected String nama;
    protected String jabatan;

    public Pegawai(String nama, String jabatan) {
        this.nama = nama;
        this.jabatan = jabatan;
    }

    public String getInfo() { return nama + " - " + jabatan; }
}
```

### `Notifikasi.java`
```java
class Notifikasi {
    public String kirim() { return "Pesan Default"; }
}
```

### `Pembayaran.java`
```java
public abstract class Pembayaran {
    public abstract int hitungTotal(int nominal);
}
```

### `BisaCetak.java`
```java
public interface BisaCetak {
    String cetak();
}
```

---

## Tugas per layer

> **Aturan gaya penulisan:** seluruh soal dan solusi referensi memakai **named
> inner class** (`static class Nama extends ...`), **bukan anonymous class** dan
> bukan lambda. Setiap subclass/implementasi selalu punya nama yang bisa
> dibaca di tab editor.

### Layer 1 — Encapsulation (Getter & Setter)
`judul` dan `stok` bersifat `private`. Peserta mengubahnya lewat setter.
```java
public class Layer1 {
    public void jalankan(Buku buku) {
        buku.setJudul("PBO Dasar");
        buku.setStok(7);
    }
}
```

### Layer 2 — Constructor & Instansiasi
```java
public class Layer2 {
    public Akun buatAkun() {
        return new Akun("Budi", 500);
    }
}
```

### Layer 3 — Inheritance & `super`
```java
public class Layer3 {
    static class Dosen extends Pegawai {
        Dosen() { super("Budi", "Dosen"); }
    }
    public Pegawai buatPegawai() {
        return new Dosen();
    }
}
```

### Layer 4 — Method Overriding
```java
public class Layer4 {
    static class PesanKustom extends Notifikasi {
        @Override
        public String kirim() { return "Pesan Kustom"; }
    }
    public Notifikasi buatNotifikasi() {
        return new PesanKustom();
    }
}
```

### Layer 5 — Abstract Class
```java
public class Layer5 {
    static class Pajak extends Pembayaran {
        @Override
        public int hitungTotal(int nominal) { return nominal + 2500; }
    }
    public Pembayaran buatPembayaran() {
        return new Pajak();
    }
}
```

### Layer 6 — Interface
```java
public class Layer6 {
    static class Pencetak implements BisaCetak {
        private final Akun akun;
        Pencetak(Akun akun) { this.akun = akun; }
        public String cetak() { return "SALDO: " + akun.getSaldo(); }
    }
    public BisaCetak buatPencetak(Akun akun) {
        return new Pencetak(akun);
    }
}
```

### Layer 7 — Final Heist (kombinasi)
```java
public class Layer7 {
    static class Laporan implements BisaCetak {
        private final Akun akun;
        private final Pembayaran pembayaran;
        Laporan(Akun akun, Pembayaran pembayaran) {
            this.akun = akun;
            this.pembayaran = pembayaran;
        }
        public String cetak() {
            return "TOTAL: " + pembayaran.hitungTotal(akun.getSaldo());
        }
    }
    public BisaCetak buatLaporan(Akun akun, Pembayaran pembayaran) {
        return new Laporan(akun, pembayaran);
    }
}
```

---

## Template yang dimuat editor

Template asli ada di `src/shared/layerFiles.ts` (satu sumber kebenaran, dipakai
editor dan tes). Bentuknya 8–12 baris:

```java
public class Layer1 {

    public void jalankan(Buku buku) {
        // TODO: set judul "PBO Dasar" dan stok 7 lewat setter
    }
}
```

```java
public class Layer5 {

    public Pembayaran buatPembayaran() {
        // TODO: subclass Pembayaran, hitungTotal(nominal) = nominal + 2500
        return null;
    }
}
```

Layer lain mengikuti pola yang sama dengan signature pada tabel peta layer.

## Cara validator bekerja

```
sandbox/<NamaClass>/
  Buku.java Akun.java Pegawai.java Notifikasi.java Pembayaran.java BisaCetak.java
  LayerN.java
        |
        v  javac -encoding UTF-8 -d . <semua file .java>
        v  java -cp <sandbox><delim><engine> HeistValidator N
```

`HeistValidator N` memuat `LayerN` lewat reflection, memanggil method tetap layer
tersebut, lalu memeriksa hasilnya memakai model pendukung. Peserta tetap bebas
menambah method atau inner class bantu di file yang sama.
