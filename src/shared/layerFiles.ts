export interface LayerFileSpec {
  fileName: string;
  className: string;
  methodSignature: string;
  targetModel: string;
  template: string;
}

const TEMPLATES: Record<number, string> = {
  1: `public class Layer1 {

    public void jalankan(Buku buku) {
        // TODO: set judul "PBO Dasar" dan stok 7 lewat setter
    }
}
`,
  2: `public class Layer2 {

    public Akun buatAkun() {
        // TODO: kembalikan Akun baru dengan saldo 500
        return null;
    }
}
`,
  3: `public class Layer3 {

    public Pegawai buatPegawai() {
        // TODO: buat subclass Pegawai, panggil super("Budi", "Dosen")
        return null;
    }
}
`,
  4: `public class Layer4 {

    public Notifikasi buatNotifikasi() {
        // TODO: override kirim() agar mengembalikan "Pesan Kustom"
        return null;
    }
}
`,
  5: `public class Layer5 {

    public Pembayaran buatPembayaran() {
        // TODO: subclass Pembayaran, hitungTotal(nominal) = nominal + 2500
        return null;
    }
}
`,
  6: `public class Layer6 {

    public BisaCetak buatPencetak(Akun akun) {
        // TODO: implementasikan cetak() => "SALDO: " + akun.getSaldo()
        return null;
    }
}
`,
  7: `public class Layer7 {

    public BisaCetak buatLaporan(Akun akun, Pembayaran pembayaran) {
        // TODO: cetak() => "TOTAL: " + pembayaran.hitungTotal(akun.getSaldo())
        return null;
    }
}
`,
};

const METHOD_SIGNATURES: Record<number, string> = {
  1: 'public void jalankan(Buku buku)',
  2: 'public Akun buatAkun()',
  3: 'public Pegawai buatPegawai()',
  4: 'public Notifikasi buatNotifikasi()',
  5: 'public Pembayaran buatPembayaran()',
  6: 'public BisaCetak buatPencetak(Akun akun)',
  7: 'public BisaCetak buatLaporan(Akun akun, Pembayaran pembayaran)',
};

const TARGET_MODELS: Record<number, string> = {
  1: 'Buku',
  2: 'Akun',
  3: 'Pegawai',
  4: 'Notifikasi',
  5: 'Pembayaran',
  6: 'BisaCetak',
  7: 'BisaCetak',
};

export const LAYER_FILES: Record<number, LayerFileSpec> = Object.fromEntries(
  Object.keys(TEMPLATES).map((key) => {
    const layer = Number(key);
    return [
      layer,
      {
        fileName: `Layer${layer}.java`,
        className: `Layer${layer}`,
        methodSignature: METHOD_SIGNATURES[layer],
        targetModel: TARGET_MODELS[layer],
        template: TEMPLATES[layer],
      },
    ];
  }),
);

export function layerTemplate(layer: number): string {
  const spec = LAYER_FILES[layer];
  return spec ? spec.template : '';
}

export function LAYER_FILENAME(layer: number): string {
  return `Layer${layer}.java`;
}
