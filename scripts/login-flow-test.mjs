import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { resolveFrontend } from './base-url.mjs';

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 9444;
const BASE = await resolveFrontend();

mkdirSync('.verify', { recursive: true });
mkdirSync('.verify/profile3', { recursive: true });

const chrome = spawn(
  CHROME,
  [
    '--headless=new',
    '--disable-gpu',
    '--hide-scrollbars',
    `--remote-debugging-port=${PORT}`,
    '--user-data-dir=D:\\Projects\\vault_heist\\.verify\\profile3',
    '--window-size=1600,1000',
    'about:blank',
  ],
  { stdio: 'ignore' },
);

let target = null;
for (let i = 0; i < 80; i += 1) {
  await sleep(250);
  try {
    const list = await fetch(`http://127.0.0.1:${PORT}/json/list`).then((r) => r.json());
    target = list.find((t) => t.type === 'page');
    if (target) break;
  } catch {
    /* belum siap */
  }
}
if (!target) {
  console.error('DevTools tidak siap');
  chrome.kill();
  process.exit(1);
}

const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((resolve, reject) => {
  ws.onopen = resolve;
  ws.onerror = reject;
});

let msgId = 0;
const pending = new Map();
const consoleErrors = [];
ws.onmessage = (event) => {
  const data = JSON.parse(event.data);
  if (data.id && pending.has(data.id)) {
    const { resolve, reject } = pending.get(data.id);
    pending.delete(data.id);
    if (data.error) reject(new Error(JSON.stringify(data.error)));
    else resolve(data.result);
    return;
  }
  if (data.method === 'Log.entryAdded' && data.params.entry.level === 'error') {
    consoleErrors.push(data.params.entry.text);
  }
};

function send(method, params = {}) {
  msgId += 1;
  const id = msgId;
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });
}

async function evaluate(expression) {
  const result = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.text ?? 'eval error');
  return result.result.value;
}

let passed = 0;
let failed = 0;
function check(label, condition, detail = '') {
  if (condition) {
    passed += 1;
    console.log(`PASS  ${label}${detail ? ` :: ${detail}` : ''}`);
  } else {
    failed += 1;
    console.error(`FAIL  ${label}${detail ? ` :: ${detail}` : ''}`);
  }
}

await send('Page.enable');
await send('Runtime.enable');
await send('Log.enable');

const suffix = Date.now().toString(36).slice(-4).toUpperCase();
const playerName = `Bagas Pratama ${suffix.slice(0, 2)}`;
const className = `HackerBagas${suffix}`;

// Gate harus tertutup saat tes dimulai: reset membuat timer kembali idle.
await fetch(`${BASE}/api/admin`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', 'x-admin-key': 'asprak2026' },
  body: JSON.stringify({ action: 'reset' }),
});

// 1. Buka lobby
await send('Page.navigate', { url: `${BASE}/` });
await sleep(3000);
check('Lobby termuat', await evaluate(`document.body.innerText.includes('REGISTRASI PESERTA')`));

const placeholders = await evaluate(`
  JSON.stringify({
    name: document.querySelector('#name')?.placeholder,
    className: document.querySelector('#className')?.placeholder,
  })
`);
const ph = JSON.parse(placeholders);
check('Placeholder nama = RA-NAMA', ph.name === 'RA-NAMA', ph.name);
check('Placeholder class = HackerNAMA', ph.className === 'HackerNAMA', ph.className);

// 2. Isi form persis seperti user (React controlled input -> pakai native setter)
await evaluate(`
  (() => {
    const setNative = (el, value) => {
      const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
      Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, value);
      el.dispatchEvent(new Event('input', { bubbles: true }));
    };
    const name = document.querySelector('#name');
    const cls = document.querySelector('#className');
    setNative(name, ${JSON.stringify(playerName)});
    setNative(cls, ${JSON.stringify(className)});
    return 'filled';
  })()
`);
await sleep(600);

const preview = await evaluate(`document.body.innerText.includes('sandbox/${className}/')`);
check('Preview workspace sandbox muncul', preview === true);

// 3. Klik MASUK KE VAULT
await evaluate(`
  (() => {
    const btn = Array.from(document.querySelectorAll('button')).find((b) => /MASUK KE VAULT/i.test(b.innerText));
    if (!btn) return 'no button';
    btn.click();
    return 'clicked';
  })()
`);
await sleep(6000);

const url = await evaluate('location.pathname');
check('Berhasil pindah ke /heist', url === '/heist', `pathname=${url}`);

const gateClosed = await evaluate(`
  JSON.stringify({
    waiting: document.body.innerText.includes('Menunggu Asisten Praktikum memulai sesi...'),
    editorGone: document.querySelector('textarea[aria-label="Java code editor"]') === null,
    noMission: document.body.innerText.includes('MISI AKTIF') === false,
  })
`);
const gc = JSON.parse(gateClosed);
check('Waiting room tampil saat timer idle', gc.waiting === true);
check('Editor tidak dirender sebelum sesi dimulai', gc.editorGone === true);
check('Soal/misi tidak terlihat sebelum sesi dimulai', gc.noMission === true);

// Asprak menekan Start -> gate harus terbuka real-time tanpa reload.
await fetch(`${BASE}/api/admin`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', 'x-admin-key': 'asprak2026' },
  body: JSON.stringify({ action: 'start' }),
});
await sleep(3000);

const gateOpen = await evaluate(`
  JSON.stringify({
    editor: Boolean(document.querySelector('textarea[aria-label="Java code editor"]')),
    mission: document.body.innerText.includes('MISI AKTIF'),
    tab: document.body.innerText.includes('LAYER1.JAVA'),
    targetPanel: document.body.innerText.includes('DEFINISI CLASS TARGET'),
  })
`);
const go = JSON.parse(gateOpen);
check('Setelah Start, editor muncul tanpa reload', go.editor === true);
check('Setelah Start, misi tampil', go.mission === true);
check('Tab editor menampilkan LAYER1.JAVA', go.tab === true);
check('Panel definisi class target tampil', go.targetPanel === true);

const topbarName = await evaluate(`document.body.innerText.includes(${JSON.stringify(playerName)})`);
check('Nama peserta tampil di top bar', topbarName === true);

const noError = await evaluate(`!document.body.innerText.includes('Request gagal') && !document.body.innerText.includes('tidak terjangkau')`);
check('Tidak ada pesan error di halaman', noError === true);

const session = await evaluate(`localStorage.getItem('vault-heist-session')`);
check('Sesi tersimpan di localStorage', typeof session === 'string' && session.includes('playerId'));

const bodyText = await evaluate(`document.body.innerText.slice(0, 600)`);
console.log('\n--- Cuplikan halaman /heist ---');
console.log(bodyText.split('\n').filter(Boolean).slice(0, 12).join('\n'));

if (consoleErrors.length > 0) {
  console.log('\n--- console error di browser ---');
  console.log(consoleErrors.slice(0, 5).join('\n'));
}

console.log(`\n== HASIL: ${passed} pass, ${failed} fail ==`);
ws.close();
chrome.kill();
process.exit(failed > 0 ? 1 : 0);
