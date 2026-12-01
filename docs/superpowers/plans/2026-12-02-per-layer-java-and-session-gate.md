# Per-Layer Java Architecture + Session Gate Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the single-file Java engine with six standalone model files plus one editor file per layer, add a read-only target-class panel, a light/dark theme toggle, and a waiting-room gate that locks the workspace until the asprak starts the timer.

**Architecture:** `engine/models/` holds six top-level package-private classes. Each layer is one participant file `LayerN.java` containing `public class LayerN` with one fixed method; `HeistValidator N` loads `LayerN` by reflection and calls that method. The runner copies all models plus the participant file into `sandbox/<NamaClass>/`, compiles with `javac *.java`, and runs the validator. On the frontend, the editor holds exactly one layer file at a time, the mission panel renders the active model's source from `/api/layers`, and a `data-theme` attribute swaps a CSS-variable palette.

**Tech Stack:** Java 8+ (default package, javac/java), Node 18 + TypeScript + Express 4 + Socket.io 4, React 19 + Vite 6 + Tailwind 3, Chrome DevTools Protocol for UI tests.

**Spec:** `docs/superpowers/specs/2026-12-02-per-layer-java-and-session-gate-design.md`

## Global Constraints

- Every file in `engine/` and `engine/models/` uses the **default package** (no `package` declaration).
- `engine/models/*.java` compile with `javac -encoding UTF-8 -d engine` so `.class` files land in `engine/` (default package + `-d engine/models` produces unreachable `engine/models/*.class`).
- Participant file is always `LayerN.java` containing `public class LayerN` — no other public class name is accepted.
- Compile and execution timeouts stay **3000 ms** each; `javaRunner.ts` keeps using `path.delimiter`.
- Forbidden substrings stay: `java.io`, `java.nio`, `Runtime`, `ProcessBuilder`, `System.exit`, `reflect`, `Thread`, `Socket`, `ClassLoader`, `Unsafe`, `File*`, `getRuntime`, `URLClassLoader`.
- Allowed characters for participant name stay `/^[A-Za-z0-9 .,/()&'+-]+$/`, length 2–32.
- Every `.java` file is written as **UTF-8 without BOM**. PowerShell 5.1 `Set-Content -Encoding UTF8` emits a BOM and javac rejects it with `illegal character: '\ufeff'`; use the `write` tool or `[System.IO.File]::WriteAllText(..., New-Object System.Text.UTF8Encoding($false))`.
- `javac`/`java` are invoked through `execFile` (no shell). Never pass a glob like `*.java`; enumerate the source files.
- Engine sources are read from disk at request time; the frontend never hardcodes a second copy.
- `gateOpen === (timer.status === 'running')`; server rejects submit/sabotage with HTTP 400 when closed.
- Theme is `light | dark`, persisted in `localStorage['vault-heist-theme']`, default `dark`.
- No `git` repository exists in this project — skip every commit step; verify with the listed commands instead.

---

## File Structure

**Create**

- `engine/models/Buku.java` — `judul`, `stok` + getter/setter.
- `engine/models/Akun.java` — `nama`, `saldo`, constructor, `getSaldo()`.
- `engine/models/Pegawai.java` — `protected nama/jabatan`, constructor, `getInfo()`.
- `engine/models/Notifikasi.java` — `kirim()` returning `"Pesan Default"`.
- `engine/models/Pembayaran.java` — `public abstract class Pembayaran { public abstract int hitungTotal(int nominal); }`.
- `engine/models/BisaCetak.java` — `public interface BisaCetak { String cetak(); }`.
- `src/shared/layerFiles.ts` — per-layer template, method contract, target model name, and editor filename.
- `src/lib/theme.ts` — theme read/write/apply + `useTheme()` hook.
- `src/components/ThemeToggle.tsx` — the switch rendered in all three headers.
- `src/components/TargetClassPanel.tsx` — read-only model source block.
- `src/components/WaitingRoom.tsx` — gate overlay for `idle` / `paused` / `ended`.
- `src/server/engineSources.ts` — reads `engine/models/*.java` from disk for `/api/layers`.

**Modify**

- `engine/HeistValidator.java` — validate per-layer method via reflection on `LayerN`.
- `src/server/javaRunner.ts` — copy models + `LayerN.java`, `javac *.java`, run `HeistValidator N`.
- `src/shared/layers.ts` — mission text/signature/hint/validation rewritten for the new contracts; remove `STARTER_TEMPLATE`.
- `src/server/index.ts` — expose `targetSource` in `/api/layers`, gate submit/sabotage.
- `src/server/state.ts` — expose `getTimerStatus()` for the gate.
- `src/pages/HeistPage.tsx` — per-layer drafts, gate, target panel, theme in header.
- `src/components/CodeEditor.tsx` — tab shows `LAYER<N>.JAVA`, theme-aware colors.
- `src/components/MissionCard.tsx` — accepts `targetSource` and renders the panel.
- `src/pages/LobbyPage.tsx` - placeholders `RA-NAMA` / `HackerNAMA`, theme toggle, preview text.
- `src/pages/ProjectorPage.tsx` — theme toggle.
- `src/components/TopBar.tsx` — theme toggle.
- `src/styles.css`, `tailwind.config.js` — CSS-variable palette + `data-theme` overrides.
- `index.html` — inline pre-hydration theme script.
- `src/lib/session.ts` — per-layer code storage.
- `AGENTS.md`, `LAYERS.md`, `ARCHITECTURE.md`, `README.md` — new architecture.
- `scripts/test-layers.mjs`, `scripts/build-engine.mjs`, `scripts/e2e-test.mjs`, `scripts/socket-test.mjs`, `scripts/ui-test.mjs`, `scripts/login-flow-test.mjs`.

**Delete**

- `engine/VaultSystem.java`, `engine/HeistAgent.java`, and their stale `.class` files.

---

## Review Focus

1. **`javac` output location** — if models compile into `engine/models/*.class`, every submission dies with `cannot find symbol: class Buku`; the plan pins `-d engine` and a startup assertion.
2. **Participant file name mismatch** — a submission declaring `public class HackerBagas` inside `Layer1.java` must fail with a clear message, not a raw javac error.
3. **Stale `.class` reuse** — sandbox is reused across submissions; leftover `Layer1.class` from a previous attempt must never satisfy a later compile failure.
4. **Gate bypass** — `POST /api/submit` before `start` must return 400, and the browser must not render the editor at all.
5. **Theme leakage** — light mode with any remaining hardcoded dark color (`#0B0B0E`, `zinc-900`) makes text unreadable; every hardcoded color in touched files must become a token.

---

### Task 1: Model files

**Files:**
- Create: `engine/models/Buku.java`, `engine/models/Akun.java`, `engine/models/Pegawai.java`, `engine/models/Notifikasi.java`, `engine/models/Pembayaran.java`, `engine/models/BisaCetak.java`
- Test: `scripts/test-layers.mjs` (Task 2 owns the full run; this task verifies compilation only)

**Interfaces:**
- Produces: `Buku.setJudul(String)`, `Buku.getJudul(): String`, `Buku.setStok(int)`, `Buku.getStok(): int`; `Akun(String, int)`, `Akun.getSaldo(): int`; `Pegawai(String, String)`, `Pegawai.getInfo(): String`; `Notifikasi.kirim(): String`; `Pembayaran.hitungTotal(int): int`; `BisaCetak.cetak(): String`.

- [ ] **Step 1: Write the six model files**

`engine/models/Buku.java`:

```java
class Buku {
    private String judul;
    private int stok;

    public String getJudul() {
        return judul;
    }

    public void setJudul(String judul) {
        this.judul = judul;
    }

    public int getStok() {
        return stok;
    }

    public void setStok(int stok) {
        this.stok = stok;
    }
}
```

`engine/models/Akun.java`:

```java
class Akun {
    private String nama;
    private int saldo;

    public Akun(String nama, int saldo) {
        this.nama = nama;
        this.saldo = saldo;
    }

    public int getSaldo() {
        return saldo;
    }
}
```

`engine/models/Pegawai.java`:

```java
class Pegawai {
    protected String nama;
    protected String jabatan;

    public Pegawai(String nama, String jabatan) {
        this.nama = nama;
        this.jabatan = jabatan;
    }

    public String getInfo() {
        return nama + " - " + jabatan;
    }
}
```

`engine/models/Notifikasi.java`:

```java
class Notifikasi {
    public String kirim() {
        return "Pesan Default";
    }
}
```

`engine/models/Pembayaran.java`:

```java
public abstract class Pembayaran {
    public abstract int hitungTotal(int nominal);
}
```

`engine/models/BisaCetak.java`:

```java
public interface BisaCetak {
    String cetak();
}
```

- [ ] **Step 2: Compile the models into the engine root**

Run:

```powershell
javac -encoding UTF-8 -d engine engine\models\Buku.java engine\models\Akun.java engine\models\Pegawai.java engine\models\Notifikasi.java engine\models\Pembayaran.java engine\models\BisaCetak.java
```

Expected: exit 0 and `engine/Buku.class`, `engine/Akun.class`, `engine/Pegawai.class`, `engine/Notifikasi.class`, `engine/Pembayaran.class`, `engine/BisaCetak.class` exist. `engine/models/*.class` must **not** exist. (Verified on this machine: default-package sources with `-d engine` land exactly there.)

- [ ] **Step 3: Prove the package-private classes are reachable from a default-package consumer**

Write `sandbox/Probe.java` temporarily:

```java
class Probe {
    public static void main(String[] args) {
        Buku buku = new Buku();
        buku.setJudul("PBO Dasar");
        buku.setStok(7);
        Akun akun = new Akun("Siti", 750);
        Pegawai pegawai = new Pegawai("Budi", "Dosen");
        System.out.println(buku.getJudul() + "|" + buku.getStok() + "|" + akun.getSaldo() + "|" + pegawai.getInfo() + "|" + new Notifikasi().kirim());
    }
}
```

Run:

```powershell
javac -encoding UTF-8 -cp engine -d sandbox sandbox\Probe.java
java -cp "sandbox;engine" Probe
```

Expected stdout: `PBO Dasar|7|750|Budi - Dosen|Pesan Default`. Then delete `sandbox/Probe.java` and `sandbox/Probe.class`.

---

### Task 2: Per-layer validator

**Files:**
- Modify: `engine/HeistValidator.java` (full rewrite)
- Modify: `scripts/test-layers.mjs` (full rewrite)
- Delete: `engine/VaultSystem.java`, `engine/HeistAgent.java`, `engine/*.class` stale files

**Interfaces:**
- Consumes: all six model types from Task 1.
- Produces: CLI contract `java HeistValidator <N>` where `N` is 1–7; loads class `LayerN` from the classpath; prints exactly one JSON line `{"success": bool, "message": "..."}`.

**Verified reflection facts (probed on this machine, JDK 25):** a public class in the default package can return a package-private type (`Pembayaran`, `BisaCetak`, `Akun`) from a public method, the validator can cast the reflective result to those types, and a named nested class extending `Pembayaran` (e.g. `new TambahTetap(500)`) passed as a reflective argument works. So the plan below needs no `setAccessible(true)` for these paths.

- [ ] **Step 1: Write the failing test**

Replace `scripts/test-layers.mjs` with a script that, for each layer 1–7, writes a **correct** `LayerN.java` into `sandbox/TestLayers/`, copies the six models next to it, compiles them together, and asserts `{"success": true}`. It must also write seven **wrong** solutions and assert each is rejected.

```js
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
    return { ok: true, stdout: execFileSync(command, args, { cwd, encoding: 'utf8', timeout: 20000 }), stderr: '' };
  } catch (error) {
    return { ok: false, stdout: error.stdout ?? '', stderr: error.stderr ?? String(error.message) };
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
  if (!build.ok) return { success: false, message: `COMPILE: ${build.stderr.trim()}` };  const classpath = [sandbox, engineDir].join(path.delimiter);
  const exec = run('java', ['-cp', classpath, 'HeistValidator', String(layer)]);
  const line = exec.stdout.split(/\r?\n/).map((e) => e.trim()).filter((e) => e.startsWith('{')).pop();
  if (!line) return { success: false, message: `NO JSON: ${exec.stderr.trim()}` };
  return JSON.parse(line);
}

console.log('== compile engine models ==');
const modelSources = readdirSync(modelsDir).filter((f) => f.endsWith('.java')).map((f) => path.join('engine', 'models', f));
const engineBuild = run('javac', ['-encoding', 'UTF-8', '-d', engineDir, ...modelSources]);
if (!engineBuild.ok) {
  console.error(engineBuild.stderr);
  process.exit(1);
}
console.log(`engine models compiled: ${modelSources.length}`);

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
  const rejected = result.success === false;
  if (!rejected) failures += 1;
  console.log(`Layer ${layer} wrong: ${rejected ? 'REJECTED (correct)' : 'ACCEPTED (BUG!)'} :: ${result.message}`);
}

rmSync(sandbox, { recursive: true, force: true });
if (failures > 0) {
  console.error(`\n${failures} kegagalan terdeteksi.`);
  process.exit(1);
}
console.log('\nSemua 7 layer solusi mengembalikan {"success": true} dan semua solusi salah ditolak.');
```

- [ ] **Step 2: Run it to verify it fails**

Run: `node scripts/test-layers.mjs`
Expected: FAIL — `engine/HeistValidator.java` still imports `HeistAgent`, so the engine compile step prints `cannot find symbol: class HeistAgent` and exits 1.

- [ ] **Step 3: Rewrite `engine/HeistValidator.java`**

One class, `public class HeistValidator`, default package. `main(String[] args)` reads `args[0]` as layer number 1–7. For layer `N` it calls `Class.forName("Layer" + N)`, takes `getDeclaredConstructor()`, and dispatches to a per-layer method that does:

```java
Class<?> clazz = Class.forName("Layer" + layer);
Object instance = clazz.getDeclaredConstructor().newInstance();
```

Layer checks (all reflection, each failure returns a specific Indonesian message):

- **L1** — `clazz.getMethod("jalankan", Buku.class)`; invoke with a fresh `Buku`; require `buku.getJudul().equals("PBO Dasar")` and `buku.getStok() == 7`.
- **L2** — `clazz.getMethod("buatAkun")`; result non-null, `instanceof Akun`, `getSaldo() == 500`.
- **L3** — `clazz.getMethod("buatPegawai")`; non-null, `instanceof Pegawai`, `result.getClass() != Pegawai.class`, `"Budi - Dosen".equals(getInfo())`.
- **L4** — `clazz.getMethod("buatNotifikasi")`; non-null, `instanceof Notifikasi`, `result.getClass() != Notifikasi.class`, `"Pesan Kustom".equals(kirim())`.
- **L5** — `clazz.getMethod("buatPembayaran")`; non-null, `instanceof Pembayaran`, `hitungTotal(10000) == 12500`, `hitungTotal(4000) == 6500`.
- **L6** — `clazz.getMethod("buatPencetak", Akun.class)`; invoke with `new Akun("Siti", 750)` and separately `new Akun("Rafi", 12)`; each result non-null, `instanceof BisaCetak`, `cetak()` equals `"SALDO: 750"` and `"SALDO: 12"`.
- **L7** — `clazz.getMethod("buatLaporan", Akun.class, Pembayaran.class)`; invoke with `(new Akun("Siti", 6000), new TambahTetap(500))` → expect `"TOTAL: 6500"`, and `(new Akun("Rafi", 1000), new KaliLipat(3))` → expect `"TOTAL: 3000"`, where `TambahTetap`/`KaliLipat` are named `static` nested classes extending `Pembayaran` inside `HeistValidator` (no anonymous class).

Wrap every reflective call so `NoSuchMethodException` prints `"Layer N gagal: method <nama> tidak ditemukan. Pastikan signature-nya persis."`, `ClassNotFoundException` prints `"Class LayerN tidak ditemukan. Pastikan file bernama LayerN.java dan deklarasinya public class LayerN."`, and any thrown exception prints the exception simple name plus message. Reuse the existing `escape()` JSON escaper verbatim.

- [ ] **Step 4: Delete the old engine sources**

```powershell
Remove-Item engine\VaultSystem.java, engine\HeistAgent.java -Force
Remove-Item engine\*.class, engine\models\*.class -Force -ErrorAction SilentlyContinue
```

- [ ] **Step 5: Run the test to verify it passes**

Run: `node scripts/test-layers.mjs`
Expected: 7 `PASS` lines, 7 `REJECTED (correct)` lines, final line `Semua 7 layer solusi mengembalikan {"success": true} dan semua solusi salah ditolak.`, exit 0.

---

### Task 3: Shared layer contract (TypeScript)

**Files:**
- Create: `src/shared/layerFiles.ts`
- Modify: `src/shared/layers.ts`
- Test: `npm run typecheck`

**Interfaces:**
- Produces:
  - `LAYER_FILES: Record<number, { fileName: string; className: string; methodSignature: string; targetModel: string; template: string }>`
  - `layerTemplate(layer: number): string`
  - `LAYER_FILENAME(layer: number): string` → `"Layer1.java"`
  - `LayerSpec.targetModel: string` and `LayerSpec.targetClass: string` (removed `STARTER_TEMPLATE`).

- [ ] **Step 1: Write `src/shared/layerFiles.ts`**

Each template is 8–12 lines, compiles as-is except for the TODO body, and declares `public class LayerN`:

```ts
export const LAYER1_TEMPLATE = `public class Layer1 {

    public void jalankan(Buku buku) {
        // TODO: set judul "PBO Dasar" dan stok 7 lewat setter
    }
}
`;
```

Repeat for layers 2–7 using the signatures from the layer map:

```ts
// Layer2
public class Layer2 {
    public Akun buatAkun() {
        // TODO: kembalikan Akun baru dengan saldo 500
        return null;
    }
}
// Layer3
public class Layer3 {
    public Pegawai buatPegawai() {
        // TODO: buat subclass Pegawai, panggil super("Budi", "Dosen")
        return null;
    }
}
// Layer4
public class Layer4 {
    public Notifikasi buatNotifikasi() {
        // TODO: override kirim() agar mengembalikan "Pesan Kustom"
        return null;
    }
}
// Layer5
public class Layer5 {
    public Pembayaran buatPembayaran() {
        // TODO: subclass Pembayaran, hitungTotal(n) = n + 2500
        return null;
    }
}
// Layer6
public class Layer6 {
    public BisaCetak buatPencetak(Akun akun) {
        // TODO: implementasikan cetak() => "SALDO: " + akun.getSaldo()
        return null;
    }
}
// Layer7
public class Layer7 {
    public BisaCetak buatLaporan(Akun akun, Pembayaran pembayaran) {
        // TODO: cetak() => "TOTAL: " + pembayaran.hitungTotal(akun.getSaldo())
        return null;
    }
}
```

Export `LAYER_FILES`, `layerTemplate(layer)`, `LAYER_FILENAME(layer)`.

- [ ] **Step 2: Rewrite `src/shared/layers.ts`**

Keep `LayerSpec` with `layer, slug, title, concept, tier, reward, mission, signature, hint, validation` and add `targetModel` + `targetClass`. Replace every `mission`/`signature`/`hint`/`validation` with text matching the new contracts, e.g. Layer 1:

- `mission`: `'Lengkapi method jalankan(Buku buku): ubah judul menjadi "PBO Dasar" dan stok menjadi 7 menggunakan setter.'`
- `signature`: `'public void jalankan(Buku buku)'`
- `hint`: `'judul dan stok private. Gunakan buku.setJudul("PBO Dasar") dan buku.setStok(7).'`
- `validation`: `'buku.getJudul() bernilai "PBO Dasar" dan buku.getStok() bernilai 7.'`
- `targetModel`: `'Buku'`, `targetClass`: `'class Buku'`

Delete `STARTER_TEMPLATE` entirely.

- [ ] **Step 3: Verify**

Run: `npm run typecheck`
Expected: exit 0.

---

### Task 4: Runner rewrite

**Files:**
- Modify: `src/server/javaRunner.ts`
- Create: `src/server/engineSources.ts`
- Modify: `src/server/index.ts` (only the `validateSubmission` call)
- Test: `node scripts/test-layers.mjs`, `npm run typecheck`

**Interfaces:**
- Produces: `validateSubmission({ playerId, layer, code })` — **signature change**: `className` is replaced by `playerId`; the workspace directory is `sandbox/<playerId>`.
- Produces: `readModelSources(): Promise<Record<string, string>>` in `engineSources.ts` mapping `Buku` → full file text.

- [ ] **Step 1: Create `src/server/engineSources.ts`**

```ts
import { promises as fs } from 'node:fs';
import path from 'node:path';

const modelsDir = path.join(process.cwd(), 'engine', 'models');

export async function readModelSources(): Promise<Record<string, string>> {
  const files = (await fs.readdir(modelsDir)).filter((file) => file.endsWith('.java'));
  const entries = await Promise.all(
    files.map(async (file) => {
      const text = await fs.readFile(path.join(modelsDir, file), 'utf8');
      return [path.basename(file, '.java'), text] as const;
    }),
  );
  return Object.fromEntries(entries);
}
```

- [ ] **Step 2: Rewrite `validateSubmission` in `src/server/javaRunner.ts`**

Keep `sanitizeCode`, `FORBIDDEN_PATTERNS`, `EXECUTION_TIMEOUT_MS`, `run`, `cleanOutput` unchanged. Replace the body after sanitization with:

1. Reject when `layer` is not 1–7.
2. Require the code to declare `public class Layer${layer}` exactly; otherwise return `{ success:false, stage:'sanitize', message: 'Class utama pada kode harus bernama "LayerN". Ditemukan: "..."' }`. Use `extractPublicClassName` unchanged.
3. `workspace = path.join(sandboxRoot, playerId)`; `fs.rm(workspace, {recursive:true, force:true})` then `fs.mkdir(workspace, {recursive:true})`.
4. Copy every `engine/models/*.java` into `workspace`.
5. Write `workspace/Layer${layer}.java` with the participant code.
6. `javac -encoding UTF-8 -d . <file .java eksplisit>` with `cwd: workspace`. **Enumerate the files explicitly** — never pass `*.java`. `execFile` does not go through a shell, and only the Windows JDK launcher expands wildcards; on Linux/macOS the literal `*.java` reaches javac and compilation fails.
7. On compile failure return `Compile Error:\n<stderr>` (unchanged shape).
8. `java -cp <workspace><path.delimiter><engineDir> HeistValidator <layer>` with `cwd: projectRoot`.
9. Parse JSON exactly as today.
10. `finally`: leave the workspace in place (it is removed on next submit and on purge); do not delete on success because the UI needs no artifacts anyway — keep behavior identical to today.

Delete the `extends HeistAgent` check and `sandboxNamePattern` class-name validation (workspace is keyed by player id, which is already validated in `state.ts`). Add `const playerIdPattern = /^[A-Za-z0-9_]{1,64}$/;` and reject otherwise.

- [ ] **Step 3: Update `ensureEngineCompiled`**

Compile `engine/models/*.java` with `-d engineDir`, then compile `engine/*.java` (validator only) with `-cp engineDir -d engineDir`. Return message `javac <version> — engine siap (N model + 1 validator).` Keep the JDK-missing branch.

- [ ] **Step 4: Verify**

Run: `node scripts/test-layers.mjs` → 7 PASS / 7 REJECTED, exit 0. Then `npm run typecheck` → exit 0 (the caller in `index.ts` was updated in Step 2's file list, so no type error is expected).

---

### Task 5: API — target sources and gate

**Files:**
- Modify: `src/server/index.ts`
- Test: manual API check below; `scripts/e2e-test.mjs` is rewritten in Task 10

**Interfaces:**
- Produces: `GET /api/layers` → `{ layers: LayerSpec[], sources: Record<string,string> }`.
- Consumes: `readModelSources()` from Task 4.

- [ ] **Step 1: Gate `/api/submit` and `/api/sabotage`**

In both handlers, replace the `timer.status === 'ended'` check with:

```ts
const timer = getTimerSnapshot();
if (timer.status !== 'running') {
  res.status(400).json({
    success: false,
    message:
      timer.status === 'idle'
        ? 'Sesi belum dimulai. Tunggu asisten praktikum menekan Start Timer.'
        : timer.status === 'paused'
          ? 'Sesi sedang dijeda oleh asisten praktikum.'
          : 'Waktu permainan telah habis.',
  });
  return;
}
```

- [ ] **Step 2: Serve model sources**

```ts
app.get('/api/layers', async (_req: Request, res: Response) => {
  const { LAYERS } = await import('../shared/layers');
  const sources = await readModelSources();
  res.json({ layers: LAYERS, sources });
});
```

- [ ] **Step 3: Verify**

Start the server, then:

```powershell
$layers = Invoke-RestMethod http://localhost:3002/api/layers
$layers.sources.Pembayaran
```

Expected: the full `Pembayaran.java` text including `public abstract int hitungTotal(int nominal);`. Then confirm the gate:

```powershell
Invoke-RestMethod -Method Post -Uri http://localhost:3002/api/admin -Headers @{'x-admin-key'='asprak2024'} -ContentType 'application/json' -Body '{"action":"reset"}'
Invoke-WebRequest -Method Post -Uri http://localhost:3002/api/submit -ContentType 'application/json' -Body '{"playerId":"x","layer":1,"code":"public class Layer1 {}"}'
```

Expected: HTTP 400 with `Sesi belum dimulai…`.

---

### Task 6: Editor and mission panel

**Files:**
- Modify: `src/components/CodeEditor.tsx`
- Modify: `src/components/MissionCard.tsx`
- Create: `src/components/TargetClassPanel.tsx`
- Modify: `src/lib/session.ts`
- Modify: `src/pages/HeistPage.tsx`
- Test: `npm run typecheck`, then `scripts/ui-test.mjs` (Task 10)

**Interfaces:**
- Consumes: `LAYER_FILES`, `layerTemplate`, `LAYER_FILENAME` (Task 3); `/api/layers.sources` (Task 5).
- Produces: `MissionCard({ layer, targetSource })`; `CodeEditor({ fileName, ... })` where `fileName` replaces the hardcoded `HeistAgent.java`.

- [ ] **Step 1: Per-layer code storage in `session.ts`**

Replace `loadCode`/`saveCode` with:

```ts
export function loadLayerCode(className: string, layer: number): string | null;
export function saveLayerCode(className: string, layer: number, code: string): void;
```

Both key on `vault-heist-code:${className}:L${layer}`.

- [ ] **Step 2: Create `TargetClassPanel.tsx`**

Props `{ source: string | null; targetClass: string }`. Render a bordered block with a mono header `DEFINISI CLASS TARGET · <targetClass>` and `<pre>` containing the source, `whitespace-pre`, `overflow-x-auto`, `text-[11px] leading-relaxed`, colors from `vault-*` tokens. If `source` is null render `Memuat definisi class…`.

- [ ] **Step 3: Render it inside `MissionCard`**

Add prop `targetSource: string | null` and render `<TargetClassPanel source={targetSource} targetClass={layer.targetClass} />` after the criteria block, before the hint button.

- [ ] **Step 4: Editor tab name**

Replace the hardcoded `HeistAgent.java` label with a `fileName` prop. Add `fileName` to `CodeEditorProps` and render `{fileName}` in the tab. Keep the existing run button, line numbers, blur/flip/freeze behavior.

- [ ] **Step 5: HeistPage per-layer state**

- `const [codes, setCodes] = useState<Record<number, string>>({})` initialised lazily per layer from `loadLayerCode(className, layer) ?? layerTemplate(layer)`.
- `code = codes[currentLayerNumber]`.
- On change: update `codes` and `saveLayerCode`.
- On successful submit: `setCodes` for layer N+1 with `layerTemplate(N+1)` (or keep the stored draft if one exists).
- Reset button resets only the active layer's template.
- Pass `fileName={LAYER_FILENAME(currentLayerNumber)}` to `CodeEditor`.
- Fetch `/api/layers` once (`useEffect`) into `sources` state and pass `targetSource={sources[currentLayer.targetModel] ?? null}` to `MissionCard`.
- Console line on run becomes `> javac *.java && java HeistValidator N`.

- [ ] **Step 6: Verify**

Run: `npm run typecheck` → exit 0. Then start the app, open `/heist` with a valid session, and confirm the tab reads `LAYER1.JAVA` and the left panel shows `class Buku` source.

---

### Task 7: Waiting room gate (UI)

**Files:**
- Create: `src/components/WaitingRoom.tsx`
- Modify: `src/pages/HeistPage.tsx`
- Test: manual browser check, then `scripts/ui-test.mjs` (Task 10)

**Interfaces:**
- Produces: `WaitingRoom({ status, playerName, className })` rendering full-height overlay content.
- Consumes: `state.timer.status`.

- [ ] **Step 1: Create `WaitingRoom.tsx`**

Render a centered panel with a `Lock` icon, heading `Menunggu Asisten Praktikum memulai sesi...` when `status === 'idle'`, `Sesi dijeda oleh asisten praktikum.` when `paused`, `Waktu habis. Menunggu asisten mereset sesi.` when `ended`. Below it show the participant name, class name, and a mono line `status: <status>`. No mission text, no editor, no shop.

- [ ] **Step 2: Gate the workspace in `HeistPage`**

```tsx
const gateOpen = timerStatus === 'running';
```

Render `TopBar` always (so the participant sees the timer once it starts). When `!gateOpen`, render `<WaitingRoom … />` **instead of** the `grid` containing `MissionCard`, `LayerList`, `SabotageShop`, `AttackFeed`, `CodeEditor`, and `ConsolePanel`. Skip mounting `CodeEditor` entirely so the textarea does not exist in the DOM.

- [ ] **Step 3: Verify**

Run the app with timer `idle` (default after reset): open `/heist`, confirm the page shows the waiting message and `document.querySelector('textarea[aria-label="Java code editor"]') === null`. Press Start in `/projector`; confirm the editor appears without a reload.

---

### Task 8: Theme system

**Files:**
- Modify: `tailwind.config.js`, `src/styles.css`, `index.html`
- Create: `src/lib/theme.ts`, `src/components/ThemeToggle.tsx`
- Modify: `src/components/TopBar.tsx`, `src/pages/LobbyPage.tsx`, `src/pages/ProjectorPage.tsx`, `src/components/CodeEditor.tsx`
- Test: manual + `scripts/ui-test.mjs` (Task 10)

**Interfaces:**
- Produces: `useTheme(): { theme: 'light' | 'dark'; toggle(): void; setTheme(t): void }`, `ThemeToggle` component, CSS variables `--vault-bg`, `--vault-surface`, `--vault-elevated`, `--vault-line`, `--vault-text`, `--vault-muted`, `--vault-editor`, `--vault-editor-text`, `--vault-gutter`.

- [ ] **Step 1: Tokenize Tailwind colors**

In `tailwind.config.js` replace literal hex values with `rgb(var(--vault-bg) / <alpha-value>)` style entries so opacity modifiers keep working:

```js
vault: {
  bg: 'rgb(var(--vault-bg) / <alpha-value>)',
  surface: 'rgb(var(--vault-surface) / <alpha-value>)',
  elevated: 'rgb(var(--vault-elevated) / <alpha-value>)',
  line: 'rgb(var(--vault-line) / <alpha-value>)',
  text: 'rgb(var(--vault-text) / <alpha-value>)',
  muted: 'rgb(var(--vault-muted) / <alpha-value>)',
  success: 'rgb(var(--vault-success) / <alpha-value>)',
  info: 'rgb(var(--vault-info) / <alpha-value>)',
  danger: 'rgb(var(--vault-danger) / <alpha-value>)',
  warn: 'rgb(var(--vault-warn) / <alpha-value>)',
},
```

- [ ] **Step 2: Define palettes in `styles.css`**

```css
:root,
[data-theme='dark'] {
  color-scheme: dark;
  --vault-bg: 9 9 11;
  --vault-surface: 18 18 21;
  --vault-elevated: 24 24 27;
  --vault-line: 39 39 42;
  --vault-text: 244 244 245;
  --vault-muted: 161 161 170;
  --vault-success: 16 185 129;
  --vault-info: 6 182 212;
  --vault-danger: 239 68 68;
  --vault-warn: 245 158 11;
  --vault-editor: 11 11 14;
  --vault-editor-text: 228 228 231;
  --vault-gutter: 113 113 122;
}

[data-theme='light'] {
  color-scheme: light;
  --vault-bg: 248 250 252;
  --vault-surface: 255 255 255;
  --vault-elevated: 241 245 249;
  --vault-line: 203 213 225;
  --vault-text: 15 23 42;
  --vault-muted: 71 85 105;
  --vault-success: 5 150 105;
  --vault-info: 8 145 178;
  --vault-danger: 220 38 38;
  --vault-warn: 180 83 9;
  --vault-editor: 255 255 255;
  --vault-editor-text: 15 23 42;
  --vault-gutter: 100 116 139;
}
```

Also change `body { background-color: rgb(var(--vault-bg)); color: rgb(var(--vault-text)); }` and make scrollbar colors use `rgb(var(--vault-line))`.

- [ ] **Step 3: Replace hardcoded colors in touched files**

Every `text-zinc-*`, `bg-[#0B0B0E]`, `bg-cyan-950/40`, `border-zinc-600` in `CodeEditor.tsx`, `HeistPage.tsx`, `LobbyPage.tsx`, `MissionCard.tsx`, `LayerList.tsx`, `Podium.tsx`, `ProgressRace.tsx`, `AttackFeed.tsx`, `AttackRadar.tsx`, `SabotageShop.tsx` becomes a `vault-*` token (`text-vault-muted`, `text-vault-text`, `bg-vault-editor`, `text-vault-editor-text`, `border-vault-line`, `bg-vault-elevated`).

- [ ] **Step 4: Add `theme.ts` and `ThemeToggle.tsx`**

`theme.ts` reads `localStorage['vault-heist-theme']`, falls back to `matchMedia('(prefers-color-scheme: light)')`, applies `document.documentElement.dataset.theme`, and exports a `useTheme` hook using `useSyncExternalStore` over a small listener set so all three pages stay in sync.

`ThemeToggle.tsx` renders a `button` with `aria-pressed`, a `Sun`/`Moon` icon, and the label `Light Mode` when currently dark (i.e. the action) / `Dark Mode` when currently light. Add `data-testid="theme-toggle"`.

- [ ] **Step 5: Place the toggle in all three headers**

`TopBar` (workspace), `LobbyPage` header (next to the Projector button), `ProjectorPage` header (next to the control toggle).

- [ ] **Step 6: Pre-hydration script in `index.html`**

```html
<script>
  try {
    var stored = localStorage.getItem('vault-heist-theme');
    var theme = stored === 'light' || stored === 'dark'
      ? stored
      : (window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark');
    document.documentElement.dataset.theme = theme;
  } catch (e) {}
</script>
```

- [ ] **Step 7: Verify**

Run the app, click the toggle in each page, and confirm `document.documentElement.dataset.theme` flips and the editor background becomes `rgb(255, 255, 255)` in light mode. Confirm no element still paints `rgb(9, 9, 11)` in light mode by checking `getComputedStyle(document.body).backgroundColor`.

---

### Task 9: Lobby placeholders and copy

**Files:**
- Modify: `src/pages/LobbyPage.tsx`
- Test: `scripts/login-flow-test.mjs` (Task 10)

- [ ] **Step 1: Update the form**

- Name input placeholder → `RA-NAMA`, label becomes `Nama`.
- Class input placeholder → `HackerNAMA`, label stays `Nama Class Java`.
- Preview block text → `workspace: sandbox/<ClassName>/ · file: Layer1.java` and remove the `extends HeistAgent` phrasing.
- Footer text → `Vault Heist · javac *.java · timeout 3000ms · default package`.

- [ ] **Step 2: Verify**

Run: `npm run typecheck` → exit 0. Open `/` and confirm both placeholders via `document.querySelector('#name').placeholder === 'RA-NAMA'`.

---

### Task 10: Update the test scripts

**Files:**
- Modify: `scripts/e2e-test.mjs`, `scripts/socket-test.mjs`, `scripts/ui-test.mjs`, `scripts/login-flow-test.mjs`, `scripts/build-engine.mjs`

**Interfaces:**
- Consumes: all API and DOM contracts above.

- [ ] **Step 1: `scripts/build-engine.mjs`**

Compile `engine/models/*.java` with `-d engine`, then `engine/*.java` with `-cp engine -d engine`. Print both counts.

- [ ] **Step 2: `scripts/e2e-test.mjs`**

- Replace `SOLUTION(className)` with `LAYER_CODE(layer)` returning the seven correct `LayerN.java` bodies (copy from `scripts/test-layers.mjs`).
- Start the timer (`action: 'start'`) right after `purge` and before any submit; add a new first assertion that submit is rejected with 400 before start.
- Replace the wrong-class test with one submitting `public class SomethingElse` inside `layer: 1` and assert the message contains `harus bernama "Layer1"`.
- Replace `Laporkan compile error javac` payload with `public class Layer1 { oops }`.
- Keep every sabotage assertion unchanged, but place them after `start`.
- Add a gate assertion: after `pause`, a submit must return 400 containing `dijeda`.

- [ ] **Step 3: `scripts/socket-test.mjs`**

- Start the timer before the first submit.
- Replace both `SOLUTION*` generators with `LAYER_CODE(4)` (correct Layer4 body) and keep the `player:update` assertion expecting `currentLayer === 5`.

- [ ] **Step 4: `scripts/ui-test.mjs`**

- Seed `vault-heist-code:<className>:L4` with the correct Layer4 body instead of the single-file solution.
- Start the timer before navigating to `/heist` so the gate opens.
- Assert the tab shows `LAYER4.JAVA`, the editor contains `public class Layer4`, and `document.body.innerText` includes `DEFINISI CLASS TARGET`.
- After a successful submit, assert the tab becomes `LAYER5.JAVA`.
- Add a theme assertion: click `[data-testid="theme-toggle"]`, read `document.documentElement.dataset.theme === 'light'`, and assert the editor background is `rgb(255, 255, 255)`.
- Add a gate assertion at the end: call `pause` via API, wait, assert the waiting-room text appears and the textarea is gone.

- [ ] **Step 5: `scripts/login-flow-test.mjs`**

- Assert `#name` placeholder is `RA-NAMA` and `#className` placeholder is `HackerNAMA`.
- After landing on `/heist`, assert the waiting-room text is visible (timer is idle) **and** that `textarea[aria-label="Java code editor"]` is absent, then press Start via API and assert the editor appears.
- Assert the tab reads `LAYER1.JAVA`.

- [ ] **Step 6: Run everything**

```powershell
npm run typecheck
npm run build
node scripts/test-layers.mjs
npm run seed:demo
npm run test:e2e
npm run test:socket
npm run test:ui
node scripts/login-flow-test.mjs
```

Expected: typecheck exit 0, build exit 0, 7 PASS + 7 REJECTED, e2e 0 fail, socket 0 fail, UI 0 fail, login flow 0 fail.

---

### Task 11: Documentation

**Files:**
- Modify: `AGENTS.md`, `LAYERS.md`, `ARCHITECTURE.md`, `README.md`

- [ ] **Step 1: `LAYERS.md`**

Replace the whole layer table with the seven rows from the design doc (model, method signature, criteria) and the per-layer starter template from `src/shared/layerFiles.ts`. State explicitly that `VaultSystem.java` and `HeistAgent.java` no longer exist.

- [ ] **Step 2: `ARCHITECTURE.md`**

Update the directory tree (`engine/models/`, `LayerN.java` in `sandbox/<playerId>/`), the compile flow (`javac *.java`, `java HeistValidator N`), and the API contract (`/api/layers` now returns `sources`; submit/sabotage gated by timer status).

- [ ] **Step 3: `AGENTS.md`**

Rewrite step 2 and 3 to build `engine/models/*.java` + `HeistValidator.java`, and the self-test step to create `sandbox/TestLayers/Layer1.java`…`Layer7.java`.

- [ ] **Step 4: `README.md`**

Document the theme toggle, the waiting-room gate, the per-layer editor, and the new `/api/layers` payload.

- [ ] **Step 5: Verify docs mention no removed symbol**

Run: `Select-String -Path *.md,src\**\*.ts,src\**\*.tsx,engine\**\*.java -Pattern 'VaultSystem|HeistAgent|crackLayer'`
Expected: no matches.

---

### Task 12: Full clean-state verification

- [ ] **Step 1: Delete artifacts**

```powershell
Remove-Item engine\*.class, engine\models\*.class -Force -ErrorAction SilentlyContinue
Remove-Item sandbox -Recurse -Force -ErrorAction SilentlyContinue
Remove-Item .verify -Recurse -Force -ErrorAction SilentlyContinue
```

- [ ] **Step 2: Start from clean and confirm bootstrap**

```powershell
npm run dev
```

Expected log: `javac … — engine siap (6 model + 1 validator).`, backend URL printed, and `Get-ChildItem engine\*.class` count ≥ 7 with zero files in `engine/models/*.class`.

- [ ] **Step 3: Run the full suite** (same commands as Task 10 Step 6).

- [ ] **Step 4: Clean up**

Stop all `vault_heist` node processes, delete `sandbox/`, `.verify/`, and `engine/**/*.class`. Confirm port 3001 still belongs to PID 22088 and is untouched.
