// Menjalankan backend + frontend dev dengan port yang dijamin sinkron.
//
// Kenapa file ini ada: sebelumnya `npm run dev` memakai port 3001 secara
// hardcoded. Bila port itu sudah dipakai aplikasi lain, proses backend gagal
// `bind` (EADDRINUSE) tetapi `concurrently` tetap terlihat "hidup", sehingga
// Vite mem-proxy /api/* ke aplikasi orang lain dan semua request dijawab 404.
//
// Skrip ini memilih port bebas lebih dulu, lalu meneruskan port yang SAMA ke
// backend (PORT) dan ke proxy Vite (VAULT_SERVER_PORT).
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import path from 'node:path';

const require = createRequire(import.meta.url);
const PREFERRED_PORT = Number(process.env.PORT ?? 3001);
const MAX_PROBES = 40;

/** Ambil path entry CLI dari sebuah package (mis. tsx, vite). */
function resolveBin(packageName) {
  const pkgJsonPath = require.resolve(`${packageName}/package.json`);
  const pkg = JSON.parse(readFileSync(pkgJsonPath, 'utf8'));
  const binField = pkg.bin;
  const relative =
    typeof binField === 'string' ? binField : binField?.[Object.keys(binField ?? {})[0] ?? ''];
  if (!relative) throw new Error(`Package ${packageName} tidak punya entry bin.`);
  return path.join(path.dirname(pkgJsonPath), relative);
}

function isPortFree(port) {
  return new Promise((resolve) => {
    const probe = createServer();
    probe.unref();
    probe.once('error', () => resolve(false));
    probe.once('listening', () => probe.close(() => resolve(true)));
    // Sengaja TANPA host, sama seperti `httpServer.listen(PORT)`, agar probe
    // memeriksa keluarga alamat yang sama. Bila di-probe ke '127.0.0.1'
    // sementara proses lain memegang '::', port akan tampak kosong padahal
    // tidak — persis bug yang membuat skrip ini sempat salah pilih port.
    probe.listen(port);
  });
}

async function pickPort(start) {
  for (let offset = 0; offset < MAX_PROBES; offset += 1) {
    const candidate = start + offset;
    if (await isPortFree(candidate)) return candidate;
  }
  throw new Error(`Tidak menemukan port bebas pada rentang ${start}-${start + MAX_PROBES - 1}.`);
}

const port = await pickPort(PREFERRED_PORT);
if (port !== PREFERRED_PORT) {
  console.log(`[DEV] Port ${PREFERRED_PORT} sedang dipakai proses lain. Memakai port ${port}.`);
}

const env = {
  ...process.env,
  PORT: String(port),
  VAULT_SERVER_PORT: String(port),
};

const children = [];
let shuttingDown = false;

function shutdown(code) {
  if (shuttingDown) return;
  shuttingDown = true;
  for (const child of children) {
    if (child.exitCode === null && !child.killed) {
      try {
        child.kill();
      } catch {
        /* sudah mati */
      }
    }
  }
  process.exit(code);
}

function run(label, scriptPath, args, color) {
  const child = spawn(process.execPath, [scriptPath, ...args], {
    env,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  children.push(child);

  const prefix = `\u001b[${color}m[${label}]\u001b[0m`;
  const pipe = (stream, target) => {
    stream.setEncoding('utf8');
    let buffer = '';
    stream.on('data', (chunk) => {
      buffer += chunk;
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() ?? '';
      for (const line of lines) target.write(`${prefix} ${line}\n`);
    });
    stream.on('end', () => {
      if (buffer.trim()) target.write(`${prefix} ${buffer}\n`);
    });
  };

  pipe(child.stdout, process.stdout);
  pipe(child.stderr, process.stderr);
  child.on('exit', (code) => shutdown(code ?? 0));
}

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));

console.log('');
console.log('================================================================');
console.log(`[DEV] Backend  : http://localhost:${port}`);
console.log('[DEV] Frontend : lihat baris "Local:" milik VITE di bawah (default 5173)');
console.log(`[DEV] Proxy /api & /socket.io -> http://localhost:${port}`);
console.log('================================================================');
console.log('');

run('SERVER', resolveBin('tsx'), ['watch', 'src/server/index.ts'], 36);
run('CLIENT', resolveBin('vite'), [], 35);
