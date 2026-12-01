import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const engineDir = path.join(root, 'engine');
const modelsDir = path.join(engineDir, 'models');
const sandbox = path.join(root, 'sandbox', 'TestLayers');

const SOLUTIONS = {
  1: `public class Layer1 {
    public void jalankan(Buku buku) {
        buku.setJudul("PBO Dasar");
        buku.setStok(7);
    }
}`,
  2: `public class Layer2 {
    public Akun buatAkun() {
        return new Akun("Budi", 500);
    }
}`,
  3: `public class Layer3 {
    static class Dosen extends Pegawai {
        Dosen() { super("Budi", "Dosen"); }
    }
    public Pegawai buatPegawai() {
        return new Dosen();
    }
}`,
  4: `public class Layer4 {
    static class PesanKustom extends Notifikasi {
        @Override
        public String kirim() { return "Pesan Kustom"; }
    }
    public Notifikasi buatNotifikasi() {
        return new PesanKustom();
    }
}`,
  5: `public class Layer5 {
    static class Pajak extends Pembayaran {
        @Override
        public int hitungTotal(int nominal) { return nominal + 2500; }
    }
    public Pembayaran buatPembayaran() {
        return new Pajak();
    }
}`,
  6: `public class Layer6 {
    static class Pencetak implements BisaCetak {
        private final Akun akun;
        Pencetak(Akun akun) { this.akun = akun; }
        public String cetak() { return "SALDO: " + akun.getSaldo(); }
    }
    public BisaCetak buatPencetak(Akun akun) {
        return new Pencetak(akun);
    }
}`,
  7: `public class Layer7 {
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
}`,
};

const WRONG = {
  1: `public class Layer1 { public void jalankan(Buku buku) { } }`,
  2: `public class Layer2 { public Akun buatAkun() { return new Akun("Budi", 400); } }`,
  3: `public class Layer3 { public Pegawai buatPegawai() { return new Pegawai("Budi", "Dosen"); } }`,
  4: `public class Layer4 { public Notifikasi buatNotifikasi() { return new Notifikasi(); } }`,
  5: `public class Layer5 { static class Tetap extends Pembayaran { public int hitungTotal(int n) { return n; } } public Pembayaran buatPembayaran() { return new Tetap(); } }`,
  6: `public class Layer6 { public BisaCetak buatPencetak(Akun akun) { return null; } }`,
  7: `public class Layer7 { public BisaCetak buatLaporan(Akun akun, Pembayaran p) { return null; } }`,
};

function run(command, args, cwd = root) {
  try {
    return {
      ok: true,
      stdout: execFileSync(command, args, { cwd, encoding: 'utf8', timeout: 20000 }),
      stderr: '',
    };
  } catch (error) {
    return {
      ok: false,
      stdout: error.stdout ?? '',
      stderr: error.stderr ?? String(error.message),
    };
  }
}

function resetSandbox() {
  rmSync(sandbox, { recursive: true, force: true });
  mkdirSync(sandbox, { recursive: true });
  for (const file of readdirSync(modelsDir).filter((f) => f.endsWith('.java'))) {
    copyFileSync(path.join(modelsDir, file), path.join(sandbox, file));
  }
}

function compileAndRun(layer) {
  const sources = readdirSync(sandbox).filter((f) => f.endsWith('.java'));
  const build = run('javac', ['-encoding', 'UTF-8', '-d', '.', ...sources], sandbox);
  if (!build.ok) return { success: false, message: `COMPILE: ${build.stderr.trim()}` };
  const classpath = [sandbox, engineDir].join(path.delimiter);
  const exec = run('java', ['-cp', classpath, 'HeistValidator', String(layer)]);
  const line = exec.stdout
    .split(/\r?\n/)
    .map((entry) => entry.trim())
    .filter((entry) => entry.startsWith('{'))
    .pop();
  if (!line) return { success: false, message: `NO JSON: ${exec.stderr.trim()}` };
  return JSON.parse(line);
}

console.log('== compile engine models + validator ==');
const modelSources = readdirSync(modelsDir)
  .filter((f) => f.endsWith('.java'))
  .map((f) => path.join('engine', 'models', f));
const validatorSource = path.join('engine', 'HeistValidator.java');
const engineBuild = run('javac', ['-encoding', 'UTF-8', '-d', engineDir, ...modelSources, validatorSource]);
if (!engineBuild.ok) {
  console.error(engineBuild.stderr);
  process.exit(1);
}
console.log(`engine compiled: ${modelSources.length} model + 1 validator`);

let failures = 0;
for (let layer = 1; layer <= 7; layer += 1) {
  resetSandbox();
  writeFileSync(path.join(sandbox, `Layer${layer}.java`), SOLUTIONS[layer], 'utf8');
  const result = compileAndRun(layer);
  const ok = result.success === true;
  if (!ok) failures += 1;
  console.log(`Layer ${layer} solution: ${ok ? 'PASS' : 'FAIL'} :: ${result.message}`);
}

for (let layer = 1; layer <= 7; layer += 1) {
  resetSandbox();
  writeFileSync(path.join(sandbox, `Layer${layer}.java`), WRONG[layer], 'utf8');
  const result = compileAndRun(layer);
  // Rejecting because the validator could not even start proves nothing: the
  // wrong solution must be rejected by the layer check itself.
  const rejected = result.success === false && !/Argumen tidak lengkap/.test(result.message);
  if (!rejected) failures += 1;
  console.log(
    `Layer ${layer} wrong: ${rejected ? 'REJECTED (correct)' : 'ACCEPTED (BUG!)'} :: ${result.message}`,
  );
}

rmSync(sandbox, { recursive: true, force: true });
if (failures > 0) {
  console.error(`\n${failures} kegagalan terdeteksi.`);
  process.exit(1);
}
// --- extra contract cases -------------------------------------------------
// 1. File Layer3.java yang mendeklarasikan class lain (package-private, jadi
//    tetap lolos javac) harus ditolak validator dengan pesan yang jelas.
resetSandbox();
writeFileSync(
  path.join(sandbox, 'Layer3.java'),
  `class BukanLayer3 {
    public Pegawai buatPegawai() { return new Pegawai("Budi", "Dosen"); }
}`,
  'utf8',
);
const wrongName = compileAndRun(3);
const wrongNameOk =
  wrongName.success === false && /Class Layer3 tidak ditemukan/.test(wrongName.message);
if (!wrongNameOk) failures += 1;
console.log(`Class name mismatch: ${wrongNameOk ? 'REJECTED (correct)' : 'BUG!'} :: ${wrongName.message}`);

// 2. Signature method salah harus menyebut signature yang diharapkan.
resetSandbox();
writeFileSync(
  path.join(sandbox, 'Layer6.java'),
  `public class Layer6 {
    public BisaCetak buatPencetak(String nama) { return null; }
}`,
  'utf8',
);
const missing = compileAndRun(6);
const missingOk =
  missing.success === false &&
  /method tidak ditemukan/.test(missing.message) &&
  /buatPencetak\(Akun akun\)/.test(missing.message);
if (!missingOk) failures += 1;
console.log(`Wrong signature: ${missingOk ? 'REJECTED (correct)' : 'BUG!'} :: ${missing.message}`);

rmSync(sandbox, { recursive: true, force: true });
if (failures > 0) {
  console.error(`\n${failures} kegagalan terdeteksi.`);
  process.exit(1);
}
console.log('\nSemua 7 layer solusi mengembalikan {"success": true}, semua solusi salah ditolak,');
console.log('dan pelanggaran kontrak (nama class / signature) memberi pesan yang jelas.');
