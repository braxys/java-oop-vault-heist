import { execFile } from 'node:child_process';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { MAX_CODE_LENGTH } from '../shared/types';

const FORBIDDEN_PATTERNS: Array<{ pattern: RegExp; label: string }> = [
  { pattern: /java\s*\.\s*io/i, label: 'java.io' },
  { pattern: /java\s*\.\s*nio/i, label: 'java.nio' },
  { pattern: /\bRuntime\b/, label: 'Runtime' },
  { pattern: /\bProcessBuilder\b/, label: 'ProcessBuilder' },
  { pattern: /\bSystem\s*\.\s*exit\b/, label: 'System.exit' },
  { pattern: /\breflect\b/i, label: 'reflect' },
  { pattern: /\bThread\b/, label: 'Thread' },
  { pattern: /\bSocket\b/, label: 'Socket' },
  { pattern: /\bClassLoader\b/, label: 'ClassLoader' },
  { pattern: /\bUnsafe\b/, label: 'Unsafe' },
  { pattern: /\bFileWriter\b|\bFileReader\b|\bFile\b/, label: 'File I/O' },
  { pattern: /\bjava\s*\.\s*lang\s*\.\s*reflect\b/i, label: 'java.lang.reflect' },
  { pattern: /\bgetRuntime\b/, label: 'getRuntime' },
  { pattern: /\bURLClassLoader\b/, label: 'URLClassLoader' },
];

export const EXECUTION_TIMEOUT_MS = 3000;

export interface RunnerResult {
  success: boolean;
  message: string;
  stage: 'sanitize' | 'write' | 'compile' | 'run' | 'parse';
  stdout?: string;
  stderr?: string;
}

interface ValidateOptions {
  playerId: string;
  layer: number;
  code: string;
}

const projectRoot = process.cwd();
const engineDir = path.join(projectRoot, 'engine');
const modelsDir = path.join(engineDir, 'models');
const sandboxRoot = path.join(projectRoot, 'sandbox');
const playerIdPattern = /^[A-Za-z0-9_]{1,64}$/;
const modelSourcePattern = /^[A-Za-z][A-Za-z0-9]*\.java$/;

export function sanitizeCode(code: string): { ok: boolean; message: string } {
  if (typeof code !== 'string' || code.trim().length === 0) {
    return { ok: false, message: 'Kode tidak boleh kosong.' };
  }
  if (code.length > MAX_CODE_LENGTH) {
    return { ok: false, message: `Kode terlalu panjang (maks ${MAX_CODE_LENGTH} karakter).` };
  }
  for (const { pattern, label } of FORBIDDEN_PATTERNS) {
    if (pattern.test(code)) {
      return {
        ok: false,
        message: `Kode diblokir oleh sandbox: penggunaan "${label}" tidak diizinkan.`,
      };
    }
  }
  return { ok: true, message: 'OK' };
}

export function extractPublicClassName(code: string): string | null {
  const match = code.match(/\bpublic\s+class\s+([A-Za-z_$][A-Za-z0-9_$]*)/);
  return match ? match[1] : null;
}

function run(command: string, args: string[], cwd: string): Promise<{ stdout: string; stderr: string; code: number | null; timedOut: boolean }> {
  return new Promise((resolve) => {
    execFile(
      command,
      args,
      { cwd, timeout: EXECUTION_TIMEOUT_MS, windowsHide: true, maxBuffer: 1024 * 1024 },
      (error, stdout, stderr) => {
        const timedOut = Boolean(error && (error as NodeJS.ErrnoException & { killed?: boolean }).killed);
        resolve({
          stdout: stdout ?? '',
          stderr: stderr ?? '',
          code: error && typeof (error as { code?: unknown }).code === 'number' ? ((error as { code: number }).code as number) : error ? 1 : 0,
          timedOut,
        });
      },
    );
  });
}

function cleanOutput(text: string): string {
  return text
    .replace(/\r\n/g, '\n')
    .split('\n')
    .filter((line) => !line.startsWith('Picked up ') && line.trim().length > 0)
    .join('\n')
    .trim();
}

export async function validateSubmission({ playerId, layer, code }: ValidateOptions): Promise<RunnerResult> {
  if (!playerIdPattern.test(playerId)) {
    return { success: false, message: 'ID peserta tidak valid.', stage: 'sanitize' };
  }
  if (!Number.isInteger(layer) || layer < 1 || layer > 7) {
    return { success: false, message: 'Layer tidak valid.', stage: 'sanitize' };
  }

  const sanitized = sanitizeCode(code);
  if (!sanitized.ok) {
    return { success: false, message: sanitized.message, stage: 'sanitize' };
  }

  const expectedClass = `Layer${layer}`;
  const declared = extractPublicClassName(code);
  if (declared !== expectedClass) {
    return {
      success: false,
      message: `Class utama pada kode harus bernama "${expectedClass}". Ditemukan: "${declared ?? 'tidak ada'}".`,
      stage: 'sanitize',
    };
  }

  const workspace = path.join(sandboxRoot, playerId);
  const sourcePath = path.join(workspace, `${expectedClass}.java`);

  let modelFiles: string[];
  try {
    modelFiles = (await fs.readdir(modelsDir)).filter((file) => modelSourcePattern.test(file));
  } catch (error) {
    return {
      success: false,
      message: `Folder engine/models tidak terbaca: ${(error as Error).message}`,
      stage: 'write',
    };
  }
  if (modelFiles.length === 0) {
    return {
      success: false,
      message: 'Tidak ada source model di engine/models/.',
      stage: 'write',
    };
  }

  try {
    // Sandbox dipakai ulang antar-submit: sisa .class lama bisa membuat
    // kompilasi yang gagal tetap "lulus". Selalu mulai dari folder bersih.
    await fs.rm(workspace, { recursive: true, force: true });
    await fs.mkdir(workspace, { recursive: true });
    await Promise.all(
      modelFiles.map((file) =>
        fs.copyFile(path.join(modelsDir, file), path.join(workspace, file)),
      ),
    );
    await fs.writeFile(sourcePath, code, 'utf8');
  } catch (error) {
    return {
      success: false,
      message: `Gagal menulis sandbox: ${(error as Error).message}`,
      stage: 'write',
    };
  }

  // execFile tidak lewat shell: glob "*.java" hanya di-expand oleh launcher
  // javac di Windows, jadi daftar file harus eksplisit agar portabel.
  const sources = [...modelFiles, `${expectedClass}.java`];
  const compile = await run(
    'javac',
    ['-encoding', 'UTF-8', '-d', '.', ...sources],
    workspace,
  );

  if (compile.timedOut) {
    return {
      success: false,
      message: 'Kompilasi melebihi batas 3 detik. Periksa kembali kode kamu.',
      stage: 'compile',
      stderr: cleanOutput(compile.stderr),
    };
  }

  if (compile.code !== 0) {
    const errorText = cleanOutput(compile.stderr) || 'Kompilasi gagal tanpa pesan error.';
    return {
      success: false,
      message: `Compile Error:\n${errorText}`,
      stage: 'compile',
      stderr: errorText,
    };
  }

  const classpath = [workspace, engineDir].join(path.delimiter);
  const execution = await run(
    'java',
    ['-cp', classpath, 'HeistValidator', String(layer)],
    projectRoot,
  );

  if (execution.timedOut) {
    return {
      success: false,
      message: 'Eksekusi melebihi batas 3 detik. Kemungkinan ada infinite loop di kode kamu.',
      stage: 'run',
      stderr: cleanOutput(execution.stderr),
    };
  }

  const stdout = cleanOutput(execution.stdout);
  const stderr = cleanOutput(execution.stderr);

  if (execution.code !== 0 && !stdout) {
    return {
      success: false,
      message: `Runtime Error:\n${stderr || 'Proses java keluar tanpa output.'}`,
      stage: 'run',
      stderr,
    };
  }

  const jsonLine = stdout.split('\n').reverse().find((line) => line.trim().startsWith('{'));
  if (!jsonLine) {
    return {
      success: false,
      message: `Validator tidak mengeluarkan JSON yang valid.\n${stdout || stderr || 'Tidak ada output.'}`,
      stage: 'parse',
      stdout,
      stderr,
    };
  }

  try {
    const parsed = JSON.parse(jsonLine) as { success?: boolean; message?: string };
    return {
      success: parsed.success === true,
      message: parsed.message ?? (parsed.success ? 'Layer berhasil ditembus!' : 'Validasi gagal.'),
      stage: 'parse',
      stdout,
      stderr,
    };
  } catch {
    return {
      success: false,
      message: `Gagal membaca output validator:\n${jsonLine}`,
      stage: 'parse',
      stdout,
      stderr,
    };
  }
}

export async function ensureEngineCompiled(): Promise<{ ok: boolean; message: string }> {
  const check = await run('javac', ['-version'], projectRoot);
  if (check.code !== 0) {
    return {
      ok: false,
      message: 'JDK tidak ditemukan. Pastikan javac tersedia di PATH sebelum menjalankan server.',
    };
  }

  // `javaRunner` menjalankan `javac` dan `java -cp <sandbox><delim>engine`.
  // Tanpa file .class di engine/, SEMUA submission gagal dengan
  // "cannot find symbol: class Buku". Karena engine/*.class di-.gitignore,
  // folder hasil clone tidak punya .class sama sekali — jadi kompilasi di sini
  // wajib, bukan opsional.
  let modelSources: string[];
  let validatorSources: string[];
  try {
    modelSources = (await fs.readdir(modelsDir))
      .filter((file) => modelSourcePattern.test(file))
      .map((file) => path.join(modelsDir, file));
    validatorSources = (await fs.readdir(engineDir))
      .filter((file) => file.endsWith('.java'))
      .map((file) => path.join(engineDir, file));
  } catch (error) {
    return { ok: false, message: `Folder engine/ tidak terbaca: ${(error as Error).message}` };
  }

  if (modelSources.length === 0) {
    return { ok: false, message: 'Tidak ada source .java di folder engine/models/.' };
  }
  if (validatorSources.length === 0) {
    return { ok: false, message: 'Tidak ada source .java di folder engine/.' };
  }

  // Default package + `-d engine` menaruh .class di root classpath. Memakai
  // `-d engine/models` akan menghasilkan engine/models/*.class yang TIDAK
  // ditemukan oleh `-cp engine`.
  const modelBuild = await run(
    'javac',
    ['-encoding', 'UTF-8', '-d', engineDir, ...modelSources],
    projectRoot,
  );
  if (modelBuild.code !== 0) {
    return {
      ok: false,
      message: `Engine model gagal dikompilasi:\n${cleanOutput(modelBuild.stderr) || 'tanpa pesan error'}`,
    };
  }

  const validatorBuild = await run(
    'javac',
    ['-encoding', 'UTF-8', '-cp', engineDir, '-d', engineDir, ...validatorSources],
    projectRoot,
  );
  if (validatorBuild.code !== 0) {
    return {
      ok: false,
      message: `Validator gagal dikompilasi:\n${cleanOutput(validatorBuild.stderr) || 'tanpa pesan error'}`,
    };
  }

  return {
    ok: true,
    message: `${cleanOutput(check.stderr) || cleanOutput(check.stdout)} — engine siap (${modelSources.length} model + ${validatorSources.length} validator).`,
  };
}

export async function removeSandbox(playerId: string): Promise<void> {
  if (!playerIdPattern.test(playerId)) return;
  await fs.rm(path.join(sandboxRoot, playerId), { recursive: true, force: true });
}
