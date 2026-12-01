// Penjaga regresi: soal Vault Heist tidak boleh memakai anonymous class / lambda.
//
// Membuktikan dua hal sekaligus:
//   1. Semua template soal (`src/shared/layerFiles.ts`) dan hint
//      (`src/shared/layers.ts`) bebas anonymous class / lambda.
//   2. Solusi bergaya named inner class lolos validator untuk ketujuh layer,
//      jadi peserta tidak pernah dipaksa memakai anonymous class.
//
// Jalankan: node scripts/test-no-anonymous.mjs
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const engineDir = path.join(root, 'engine');
const modelsDir = path.join(engineDir, 'models');
const sandbox = path.join(root, 'sandbox', 'NoAnonymousProbe');

let failed = 0;
function check(label, condition, detail = '') {
  if (condition) {
    console.log(`PASS  ${label}${detail ? ` :: ${detail}` : ''}`);
  } else {
    failed += 1;
    console.error(`FAIL  ${label}${detail ? ` :: ${detail}` : ''}`);
  }
}

// Pola anonymous class: `new Tipe() {` dan lambda: `->`.
const ANONYMOUS = /new\s+[A-Za-z_]\w*\s*\(\s*\)\s*\{/;
const LAMBDA = /->/;

// --- 1. Template soal bebas anonymous class / lambda -------------------
const layerFiles = readFileSync(path.join(root, 'src', 'shared', 'layerFiles.ts'), 'utf8');
const templateBlocks = [...layerFiles.matchAll(/(\d+): `([\s\S]*?)`,/g)];
check('7 template soal terbaca dari layerFiles.ts', templateBlocks.length === 7, `ditemukan ${templateBlocks.length}`);
for (const [, layer, code] of templateBlocks) {
  check(`Template Layer ${layer} bebas anonymous class`, !ANONYMOUS.test(code));
  check(`Template Layer ${layer} bebas lambda`, !LAMBDA.test(code));
}

// --- 2. Hint soal bebas anonymous class / lambda -----------------------
const layersTs = readFileSync(path.join(root, 'src', 'shared', 'layers.ts'), 'utf8');
const hintBlocks = [...layersTs.matchAll(/hint:\s*\n?\s*'([^']*)'/g)].map((m) => m[1]);
check('7 hint soal terbaca dari layers.ts', hintBlocks.length === 7, `ditemukan ${hintBlocks.length}`);
hintBlocks.forEach((hint, index) => {
  check(`Hint Layer ${index + 1} bebas anonymous class`, !ANONYMOUS.test(hint), hint.slice(0, 70));
  check(`Hint Layer ${index + 1} bebas lambda`, !LAMBDA.test(hint));
  check(`Hint Layer ${index + 1} tidak menyebut "anonymous"`, !/anonymous|anonim/i.test(hint));
});

// --- 3. Solusi named inner class lolos validator -----------------------
// Kompilasi engine lebih dulu supaya skrip mandiri (tidak bergantung sisa .class).
const modelSources = readdirSync(modelsDir)
  .filter((file) => file.endsWith('.java'))
  .map((file) => path.join('engine', 'models', file));
try {
  execFileSync(
    'javac',
    ['-encoding', 'UTF-8', '-d', engineDir, ...modelSources, path.join('engine', 'HeistValidator.java')],
    { cwd: root, stdio: 'pipe', timeout: 60000 },
  );
  check('Engine terkompilasi (6 model + validator)', true);
} catch (error) {
  check('Engine terkompilasi (6 model + validator)', false, String(error.stderr ?? error.message).split('\n')[0]);
  console.log(`\nGAGAL: ${failed} pemeriksaan.`);
  process.exit(1);
}

const modelFiles = readdirSync(modelsDir)
  .filter((file) => file.endsWith('.java'))
  .map((file) => path.join(modelsDir, file));

const SOLUTIONS = {
  1: `public class Layer1 {
    public void jalankan(Buku buku) {
        buku.setJudul("PBO Dasar");
        buku.setStok(7);
    }
}`,
  2: `public class Layer2 {
    public Akun buatAkun() { return new Akun("Budi", 500); }
}`,
  3: `public class Layer3 {
    static class Dosen extends Pegawai { Dosen() { super("Budi", "Dosen"); } }
    public Pegawai buatPegawai() { return new Dosen(); }
}`,
  4: `public class Layer4 {
    static class PesanKustom extends Notifikasi {
        @Override public String kirim() { return "Pesan Kustom"; }
    }
    public Notifikasi buatNotifikasi() { return new PesanKustom(); }
}`,
  5: `public class Layer5 {
    static class Pajak extends Pembayaran {
        @Override public int hitungTotal(int nominal) { return nominal + 2500; }
    }
    public Pembayaran buatPembayaran() { return new Pajak(); }
}`,
  6: `public class Layer6 {
    static class Pencetak implements BisaCetak {
        private final Akun akun;
        Pencetak(Akun akun) { this.akun = akun; }
        public String cetak() { return "SALDO: " + akun.getSaldo(); }
    }
    public BisaCetak buatPencetak(Akun akun) { return new Pencetak(akun); }
}`,
  7: `public class Layer7 {
    static class Laporan implements BisaCetak {
        private final Akun akun;
        private final Pembayaran pembayaran;
        Laporan(Akun akun, Pembayaran pembayaran) {
            this.akun = akun;
            this.pembayaran = pembayaran;
        }
        public String cetak() { return "TOTAL: " + pembayaran.hitungTotal(akun.getSaldo()); }
    }
    public BisaCetak buatLaporan(Akun akun, Pembayaran pembayaran) {
        return new Laporan(akun, pembayaran);
    }
}`,
};

for (let layer = 1; layer <= 7; layer += 1) {
  rmSync(sandbox, { recursive: true, force: true });
  mkdirSync(sandbox, { recursive: true });

  for (const file of modelFiles) {
    writeFileSync(path.join(sandbox, path.basename(file)), readFileSync(file, 'utf8'), 'utf8');
  }
  writeFileSync(path.join(sandbox, `Layer${layer}.java`), SOLUTIONS[layer], 'utf8');

  const sources = [...modelFiles.map((file) => path.basename(file)), `Layer${layer}.java`];
  try {
    execFileSync('javac', ['-encoding', 'UTF-8', '-d', '.', ...sources], {
      cwd: sandbox,
      stdio: 'pipe',
      timeout: 20000,
    });
  } catch (error) {
    check(`Solusi named class Layer ${layer} terkompilasi`, false, String(error.stderr ?? error.message).split('\n')[0]);
    continue;
  }

  const output = execFileSync(
    'java',
    ['-cp', `${sandbox}${path.delimiter}${engineDir}`, 'HeistValidator', String(layer)],
    { cwd: root, encoding: 'utf8', timeout: 20000 },
  );
  check(`Solusi named class Layer ${layer} lolos validator`, output.includes('"success": true'), output.trim());
}

rmSync(sandbox, { recursive: true, force: true });

console.log(
  failed === 0
    ? '\nOK: soal bebas anonymous class / lambda dan 7 solusi named inner class lolos validator.'
    : `\nGAGAL: ${failed} pemeriksaan.`,
);
process.exit(failed === 0 ? 0 : 1);
