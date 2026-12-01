/**
 * HeistValidator.java
 *
 * Entry point validasi. Dijalankan oleh backend dengan:
 *   java -cp <sandbox><delimiter><engine> HeistValidator <LayerNumber>
 *
 * Setiap layer punya satu file peserta bernama LayerN.java berisi
 * public class LayerN dengan satu method tetap yang sudah disebut di misi.
 * Validator memuat class itu lewat reflection, memanggil methodnya, lalu
 * memeriksa hasilnya memakai model pendukung di engine/models/.
 *
 * Output stdout WAJIB berupa satu baris JSON:
 *   {"success": true, "message": "Layer X berhasil ditembus!"}
 *   {"success": false, "message": "..."}
 */
import java.lang.reflect.Constructor;
import java.lang.reflect.InvocationTargetException;
import java.lang.reflect.Method;

public class HeistValidator {

    public static void main(String[] args) {
        if (args.length < 1) {
            fail("Argumen tidak lengkap. Gunakan: HeistValidator <LayerNumber>");
            return;
        }

        int layer;
        try {
            layer = Integer.parseInt(args[0].trim());
        } catch (NumberFormatException e) {
            fail("Nomor layer tidak valid: " + args[0]);
            return;
        }

        if (layer < 1 || layer > 7) {
            fail("Layer harus berada pada rentang 1 sampai 7.");
            return;
        }

        String className = "Layer" + layer;
        Class<?> clazz;
        try {
            clazz = Class.forName(className);
        } catch (ClassNotFoundException e) {
            fail("Class " + className + " tidak ditemukan. Pastikan file bernama " + className
                    + ".java dan deklarasinya public class " + className + ".");
            return;
        }

        Object instance;
        try {
            Constructor<?> constructor = clazz.getDeclaredConstructor();
            constructor.setAccessible(true);
            instance = constructor.newInstance();
        } catch (NoSuchMethodException e) {
            fail("Class " + className + " tidak memiliki constructor tanpa parameter.");
            return;
        } catch (Throwable e) {
            fail("Gagal membuat instance " + className + ": " + describe(unwrap(e)));
            return;
        }

        try {
            switch (layer) {
                case 1:
                    validateLayer1(clazz, instance);
                    break;
                case 2:
                    validateLayer2(clazz, instance);
                    break;
                case 3:
                    validateLayer3(clazz, instance);
                    break;
                case 4:
                    validateLayer4(clazz, instance);
                    break;
                case 5:
                    validateLayer5(clazz, instance);
                    break;
                case 6:
                    validateLayer6(clazz, instance);
                    break;
                case 7:
                    validateLayer7(clazz, instance);
                    break;
                default:
                    fail("Layer tidak dikenal.");
            }
        } catch (Throwable e) {
            fail("Terjadi exception saat menjalankan Layer " + layer + ": " + describe(unwrap(e)));
        }
    }

    // ------------------------------------------------------------------
    // Validasi per layer
    // ------------------------------------------------------------------

    private static void validateLayer1(Class<?> clazz, Object instance) {
        Method method;
        try {
            method = clazz.getMethod("jalankan", Buku.class);
        } catch (NoSuchMethodException e) {
            fail(missingMethod(1, "public void jalankan(Buku buku)"));
            return;
        }

        Buku buku = new Buku();
        try {
            method.invoke(instance, buku);
        } catch (Throwable e) {
            fail("Layer 1 gagal: method jalankan melempar " + describe(unwrap(e)));
            return;
        }

        if (!"PBO Dasar".equals(buku.getJudul())) {
            fail("Layer 1 gagal: judul buku harus \"PBO Dasar\", diterima \"" + buku.getJudul() + "\".");
            return;
        }
        if (buku.getStok() != 7) {
            fail("Layer 1 gagal: stok buku harus 7, diterima " + buku.getStok() + ".");
            return;
        }
        pass(1);
    }

    private static void validateLayer2(Class<?> clazz, Object instance) {
        Method method;
        try {
            method = clazz.getMethod("buatAkun");
        } catch (NoSuchMethodException e) {
            fail(missingMethod(2, "public Akun buatAkun()"));
            return;
        }

        Object result;
        try {
            result = method.invoke(instance);
        } catch (Throwable e) {
            fail("Layer 2 gagal: method buatAkun melempar " + describe(unwrap(e)));
            return;
        }

        if (result == null) {
            fail("Layer 2 gagal: buatAkun() mengembalikan null.");
            return;
        }
        if (!(result instanceof Akun)) {
            fail("Layer 2 gagal: kembalian buatAkun() harus bertipe Akun, diterima "
                    + result.getClass().getName() + ".");
            return;
        }

        Akun akun = (Akun) result;
        if (akun.getSaldo() != 500) {
            fail("Layer 2 gagal: saldo akun harus 500, diterima " + akun.getSaldo() + ".");
            return;
        }
        pass(2);
    }

    private static void validateLayer3(Class<?> clazz, Object instance) {
        Method method;
        try {
            method = clazz.getMethod("buatPegawai");
        } catch (NoSuchMethodException e) {
            fail(missingMethod(3, "public Pegawai buatPegawai()"));
            return;
        }

        Object result;
        try {
            result = method.invoke(instance);
        } catch (Throwable e) {
            fail("Layer 3 gagal: method buatPegawai melempar " + describe(unwrap(e)));
            return;
        }

        if (result == null) {
            fail("Layer 3 gagal: buatPegawai() mengembalikan null.");
            return;
        }
        if (!(result instanceof Pegawai)) {
            fail("Layer 3 gagal: kembalian buatPegawai() harus bertipe Pegawai, diterima "
                    + result.getClass().getName() + ".");
            return;
        }
        if (result.getClass() == Pegawai.class) {
            fail("Layer 3 gagal: kembalikan subclass Pegawai, bukan objek Pegawai langsung.");
            return;
        }

        Pegawai pegawai = (Pegawai) result;
        String info = pegawai.getInfo();
        if (!"Budi - Dosen".equals(info)) {
            fail("Layer 3 gagal: getInfo() harus \"Budi - Dosen\", diterima \"" + info + "\".");
            return;
        }
        pass(3);
    }

    private static void validateLayer4(Class<?> clazz, Object instance) {
        Method method;
        try {
            method = clazz.getMethod("buatNotifikasi");
        } catch (NoSuchMethodException e) {
            fail(missingMethod(4, "public Notifikasi buatNotifikasi()"));
            return;
        }

        Object result;
        try {
            result = method.invoke(instance);
        } catch (Throwable e) {
            fail("Layer 4 gagal: method buatNotifikasi melempar " + describe(unwrap(e)));
            return;
        }

        if (result == null) {
            fail("Layer 4 gagal: buatNotifikasi() mengembalikan null.");
            return;
        }
        if (!(result instanceof Notifikasi)) {
            fail("Layer 4 gagal: kembalian buatNotifikasi() harus bertipe Notifikasi, diterima "
                    + result.getClass().getName() + ".");
            return;
        }
        if (result.getClass() == Notifikasi.class) {
            fail("Layer 4 gagal: kembalikan subclass Notifikasi yang meng-override kirim().");
            return;
        }

        Notifikasi notifikasi = (Notifikasi) result;
        String pesan = notifikasi.kirim();
        if (!"Pesan Kustom".equals(pesan)) {
            fail("Layer 4 gagal: kirim() harus \"Pesan Kustom\", diterima \"" + pesan + "\".");
            return;
        }
        pass(4);
    }

    private static void validateLayer5(Class<?> clazz, Object instance) {
        Method method;
        try {
            method = clazz.getMethod("buatPembayaran");
        } catch (NoSuchMethodException e) {
            fail(missingMethod(5, "public Pembayaran buatPembayaran()"));
            return;
        }

        Object result;
        try {
            result = method.invoke(instance);
        } catch (Throwable e) {
            fail("Layer 5 gagal: method buatPembayaran melempar " + describe(unwrap(e)));
            return;
        }

        if (result == null) {
            fail("Layer 5 gagal: buatPembayaran() mengembalikan null.");
            return;
        }
        if (!(result instanceof Pembayaran)) {
            fail("Layer 5 gagal: kembalian buatPembayaran() harus bertipe Pembayaran, diterima "
                    + result.getClass().getName() + ".");
            return;
        }

        Pembayaran pembayaran = (Pembayaran) result;
        int pertama = pembayaran.hitungTotal(10000);
        if (pertama != 12500) {
            fail("Layer 5 gagal: hitungTotal(10000) harus 12500, diterima " + pertama + ".");
            return;
        }
        int kedua = pembayaran.hitungTotal(4000);
        if (kedua != 6500) {
            fail("Layer 5 gagal: hitungTotal(4000) harus 6500, diterima " + kedua + ".");
            return;
        }
        pass(5);
    }

    private static void validateLayer6(Class<?> clazz, Object instance) {
        Method method;
        try {
            method = clazz.getMethod("buatPencetak", Akun.class);
        } catch (NoSuchMethodException e) {
            fail(missingMethod(6, "public BisaCetak buatPencetak(Akun akun)"));
            return;
        }

        String pertama = cetakDengan(method, instance, 6, new Akun("Siti", 750));
        if (pertama == null) {
            return;
        }
        if (!"SALDO: 750".equals(pertama)) {
            fail("Layer 6 gagal: cetak() untuk saldo 750 harus \"SALDO: 750\", diterima \"" + pertama + "\".");
            return;
        }

        String kedua = cetakDengan(method, instance, 6, new Akun("Rafi", 12));
        if (kedua == null) {
            return;
        }
        if (!"SALDO: 12".equals(kedua)) {
            fail("Layer 6 gagal: cetak() untuk saldo 12 harus \"SALDO: 12\", diterima \"" + kedua + "\".");
            return;
        }
        pass(6);
    }

    private static String cetakDengan(Method method, Object instance, int layer, Akun akun) {
        Object result;
        try {
            result = method.invoke(instance, akun);
        } catch (Throwable e) {
            fail("Layer " + layer + " gagal: method buatPencetak melempar " + describe(unwrap(e)));
            return null;
        }
        if (result == null) {
            fail("Layer " + layer + " gagal: buatPencetak() mengembalikan null.");
            return null;
        }
        if (!(result instanceof BisaCetak)) {
            fail("Layer " + layer + " gagal: kembalian buatPencetak() harus implements BisaCetak, diterima "
                    + result.getClass().getName() + ".");
            return null;
        }
        try {
            return ((BisaCetak) result).cetak();
        } catch (Throwable e) {
            fail("Layer " + layer + " gagal: cetak() melempar " + describe(unwrap(e)));
            return null;
        }
    }

    private static void validateLayer7(Class<?> clazz, Object instance) {
        Method method;
        try {
            method = clazz.getMethod("buatLaporan", Akun.class, Pembayaran.class);
        } catch (NoSuchMethodException e) {
            fail(missingMethod(7, "public BisaCetak buatLaporan(Akun akun, Pembayaran pembayaran)"));
            return;
        }

        Pembayaran tambah = new TambahTetap(500);
        Pembayaran kali = new KaliLipat(3);

        String pertama = laporanDengan(method, instance, new Akun("Siti", 6000), tambah);
        if (pertama == null) {
            return;
        }
        if (!"TOTAL: 6500".equals(pertama)) {
            fail("Layer 7 gagal: cetak() untuk saldo 6000 + 500 harus \"TOTAL: 6500\", diterima \""
                    + pertama + "\".");
            return;
        }

        String kedua = laporanDengan(method, instance, new Akun("Rafi", 1000), kali);
        if (kedua == null) {
            return;
        }
        if (!"TOTAL: 3000".equals(kedua)) {
            fail("Layer 7 gagal: cetak() untuk saldo 1000 x 3 harus \"TOTAL: 3000\", diterima \""
                    + kedua + "\".");
            return;
        }
        pass(7);
    }

    private static String laporanDengan(Method method, Object instance, Akun akun, Pembayaran pembayaran) {
        Object result;
        try {
            result = method.invoke(instance, akun, pembayaran);
        } catch (Throwable e) {
            fail("Layer 7 gagal: method buatLaporan melempar " + describe(unwrap(e)));
            return null;
        }
        if (result == null) {
            fail("Layer 7 gagal: buatLaporan() mengembalikan null.");
            return null;
        }
        if (!(result instanceof BisaCetak)) {
            fail("Layer 7 gagal: kembalian buatLaporan() harus implements BisaCetak, diterima "
                    + result.getClass().getName() + ".");
            return null;
        }
        try {
            return ((BisaCetak) result).cetak();
        } catch (Throwable e) {
            fail("Layer 7 gagal: cetak() melempar " + describe(unwrap(e)));
            return null;
        }
    }

    // ------------------------------------------------------------------
    // Fixture Pembayaran untuk Layer 7 (named nested class, bukan anonymous)
    // ------------------------------------------------------------------

    private static final class TambahTetap extends Pembayaran {
        private final int tambahan;

        TambahTetap(int tambahan) {
            this.tambahan = tambahan;
        }

        @Override
        public int hitungTotal(int nominal) {
            return nominal + tambahan;
        }
    }

    private static final class KaliLipat extends Pembayaran {
        private final int faktor;

        KaliLipat(int faktor) {
            this.faktor = faktor;
        }

        @Override
        public int hitungTotal(int nominal) {
            return nominal * faktor;
        }
    }

    // ------------------------------------------------------------------
    // Output JSON
    // ------------------------------------------------------------------

    private static String missingMethod(int layer, String signature) {
        return "Layer " + layer + " gagal: method tidak ditemukan. Pastikan signature-nya persis: "
                + signature;
    }

    private static void pass(int layer) {
        System.out.println("{\"success\": true, \"message\": \"Layer " + layer + " berhasil ditembus!\"}");
    }

    private static void fail(String message) {
        System.out.println("{\"success\": false, \"message\": \"" + escape(message) + "\"}");
    }

    private static Throwable unwrap(Throwable e) {
        if (e instanceof InvocationTargetException && e.getCause() != null) {
            return e.getCause();
        }
        return e;
    }

    private static String describe(Throwable e) {
        String message = e.getMessage();
        if (message == null || message.trim().isEmpty()) {
            return e.getClass().getSimpleName();
        }
        return e.getClass().getSimpleName() + ": " + message;
    }

    private static String escape(String value) {
        StringBuilder sb = new StringBuilder(value.length() + 16);
        for (int i = 0; i < value.length(); i++) {
            char c = value.charAt(i);
            switch (c) {
                case '"':
                    sb.append("\\\"");
                    break;
                case '\\':
                    sb.append("\\\\");
                    break;
                case '\n':
                    sb.append("\\n");
                    break;
                case '\r':
                    sb.append("\\r");
                    break;
                case '\t':
                    sb.append("\\t");
                    break;
                default:
                    if (c < 0x20) {
                        sb.append(String.format("\\u%04x", (int) c));
                    } else {
                        sb.append(c);
                    }
            }
        }
        return sb.toString();
    }
}
