import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { BASE, resolveFrontend } from './base-url.mjs';

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 9333;
const ADMIN_KEY = process.env.ADMIN_KEY ?? 'asprak2026';
const session = JSON.parse(readFileSync('.verify/session.json', 'utf8'));
// UI diuji lewat dev server Vite, bukan bundle `dist/` yang mungkin basi.
const FRONTEND = await resolveFrontend();

mkdirSync('.verify/profile2', { recursive: true });

const chrome = spawn(
  CHROME,
  [
    '--headless=new',
    '--disable-gpu',
    '--hide-scrollbars',
    `--remote-debugging-port=${PORT}`,
    '--user-data-dir=D:\\Projects\\vault_heist\\.verify\\profile2',
    '--window-size=1600,1000',
    'about:blank',
  ],
  { stdio: 'ignore' },
);

let target = null;
for (let i = 0; i < 60; i += 1) {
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
  console.error('Chrome DevTools tidak siap');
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
ws.onmessage = (event) => {
  const data = JSON.parse(event.data);
  if (data.id && pending.has(data.id)) {
    const { resolve, reject } = pending.get(data.id);
    pending.delete(data.id);
    if (data.error) reject(new Error(JSON.stringify(data.error)));
    else resolve(data.result);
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
  const result = await send('Runtime.evaluate', {
    expression,
    awaitPromise: true,
    returnByValue: true,
  });
  if (result.exceptionDetails) {
    throw new Error(result.exceptionDetails.text ?? 'eval error');
  }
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

async function admin(action) {
  const response = await fetch(`${BASE}/api/admin`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-admin-key': ADMIN_KEY },
    body: JSON.stringify({ action }),
  });
  return response.json();
}

const LAYER4_SOLUTION = `public class Layer4 {
    static class PesanKustom extends Notifikasi {
        @Override
        public String kirim() { return "Pesan Kustom"; }
    }
    public Notifikasi buatNotifikasi() {
        return new PesanKustom();
    }
}
`;

await send('Page.enable');
await send('Runtime.enable');

// 1. Seed localStorage via lobby origin
await send('Page.navigate', { url: `${FRONTEND}/` });
await sleep(2500);
await evaluate(`
  localStorage.setItem('vault-heist-session', ${JSON.stringify(
    JSON.stringify({
      playerId: session.playerId,
      name: session.name,
      className: session.className,
    }),
  )});
  localStorage.setItem(
    'vault-heist-code:' + ${JSON.stringify(session.className)} + ':L4',
    ${JSON.stringify(LAYER4_SOLUTION)}
  );
  'ok'
`);

// Gate harus terbuka: timer running sebelum workspace dibuka.
await admin('start');
await sleep(500);

await send('Page.navigate', { url: `${FRONTEND}/heist` });
await sleep(3500);

const mounted = await evaluate(`document.body.innerText.includes('MISI AKTIF')`);
check('Halaman /heist ter-mount', mounted);

const topbar = await evaluate(`
  JSON.stringify({
    hasTimer: /\\d{2}:\\d{2}/.test(document.body.innerText),
    hasCoins: document.body.innerText.includes('CR'),
    hasStatus: /NORMAL|SHIELDED|UNDER ATTACK/.test(document.body.innerText),
    hasLayerProgress: /3\\/7|4\\/7/.test(document.body.innerText),
  })
`);
const tb = JSON.parse(topbar);
check('Top bar: timer tampil', tb.hasTimer);
check('Top bar: saldo CR tampil', tb.hasCoins);
check('Top bar: indikator status tampil', tb.hasStatus);
check('Top bar: progres layer tampil', tb.hasLayerProgress, topbar);

const editorState = await evaluate(`
  (() => {
    const ta = document.querySelector('textarea[aria-label="Java code editor"]');
    if (!ta) return JSON.stringify({ found: false });
    const gutterNumbers = document.querySelectorAll('div[aria-hidden="true"] div').length;
    return JSON.stringify({
      found: true,
      lineCount: ta.value.split('\\n').length,
      gutterNumbers,
      hasClassDecl: ta.value.includes('public class Layer4'),
      disabled: ta.disabled,
      tab: document.body.innerText.includes('LAYER4.JAVA'),
      targetPanel: document.body.innerText.includes('DEFINISI CLASS TARGET'),
      targetSource: document.body.innerText.includes('class Notifikasi'),
    });
  })()
`);
const ed = JSON.parse(editorState);
check('Code editor ter-mount', ed.found === true);
check('Editor berisi public class Layer4', ed.hasClassDecl === true);
check('Tab editor menampilkan LAYER4.JAVA', ed.tab === true);
check('Panel kiri menampilkan DEFINISI CLASS TARGET', ed.targetPanel === true);
check('Panel target menampilkan source class Notifikasi', ed.targetSource === true);
check('Nomor baris sejajar dengan jumlah baris', ed.gutterNumbers === ed.lineCount, `gutter=${ed.gutterNumbers} lines=${ed.lineCount}`);
check('Editor bisa diketik (tidak disabled)', ed.disabled === false);

// 2. BLUR dari penyerang
async function attack(type) {
  const response = await fetch(`${BASE}/api/sabotage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ attackerId: session.attackerId, targetId: session.playerId, type }),
  });
  return response.json();
}

const blurResult = await attack('BLUR');
check('Serangan BLUR diterima API', blurResult.success === true, blurResult.message);
await sleep(1200);

const blurDom = await evaluate(`
  (() => {
    const el = Array.from(document.querySelectorAll('div')).find((node) =>
      node.className && typeof node.className === 'string' && node.className.includes('blur-[5px]')
    );
    const banner = document.body.innerText.includes('VISUAL JAMMED');
    const filter = el ? getComputedStyle(el).filter : 'none';
    return JSON.stringify({ found: Boolean(el), filter, banner });
  })()
`);
const bd = JSON.parse(blurDom);
check('BLUR: class blur-[5px] aktif di editor', bd.found === true);
check('BLUR: computed filter mengandung blur(5px)', /blur\(5px\)/.test(bd.filter), bd.filter);
check('BLUR: banner peringatan penyerang tampil', bd.banner === true);

const overlayText = await evaluate(`document.body.innerText.includes(${JSON.stringify(session.attackerName)})`);
check('BLUR: nama penyerang tampil di banner', overlayText);

// 3. FLIP
const flipResult = await attack('FLIP');
check('Serangan FLIP diterima API', flipResult.success === true, flipResult.message);
await sleep(1200);
const flipDom = await evaluate(`
  (() => {
    const el = Array.from(document.querySelectorAll('div')).find((node) =>
      node.className && typeof node.className === 'string' && node.className.includes('rotate-180')
    );
    return JSON.stringify({ found: Boolean(el), transform: el ? getComputedStyle(el).transform : 'none' });
  })()
`);
const fd = JSON.parse(flipDom);
check('FLIP: class rotate-180 aktif', fd.found === true);
check('FLIP: computed transform adalah matriks rotasi 180°', fd.transform !== 'none' && /-1/.test(fd.transform), fd.transform);

// 4. FREEZE
const freezeResult = await attack('FREEZE');
check('Serangan FREEZE diterima API', freezeResult.success === true, freezeResult.message);
await sleep(1200);
const freezeDom = await evaluate(`
  (() => {
    const ta = document.querySelector('textarea[aria-label="Java code editor"]');
    const buttons = Array.from(document.querySelectorAll('button'));
    const runBtn = buttons.find((b) => /RUN & CRACK/i.test(b.innerText));
    const frozenBtn = buttons.find((b) => /FROZEN/i.test(b.innerText));
    return JSON.stringify({
      textareaDisabled: ta ? ta.disabled : null,
      runDisabled: runBtn ? runBtn.disabled : null,
      frozenBtnDisabled: frozenBtn ? frozenBtn.disabled : null,
      hasFreezeOverlay: document.body.innerText.includes('INPUT FROZEN'),
    });
  })()
`);
const fr = JSON.parse(freezeDom);
check('FREEZE: textarea terkunci', fr.textareaDisabled === true);
check('FREEZE: tombol Run nonaktif (label berubah jadi Frozen)', fr.frozenBtnDisabled === true || fr.runDisabled === true, JSON.stringify(fr));
check('FREEZE: overlay countdown tampil', fr.hasFreezeOverlay === true);

// 5. INJECT_BUG
const beforeCode = await evaluate(`document.querySelector('textarea[aria-label="Java code editor"]').value`);
const injectResult = await attack('INJECT_BUG');
check('Serangan INJECT_BUG diterima API', injectResult.success === true, injectResult.message);
await sleep(2000);
const afterCode = await evaluate(`document.querySelector('textarea[aria-label="Java code editor"]').value`);
check('INJECT_BUG: komentar HACKED BY tersisip', afterCode.includes('HACKED BY'), afterCode.split('\n').find((l) => l.includes('HACKED BY')) ?? '');
check('INJECT_BUG: tanda ; nyasar tersisip', afterCode.length > beforeCode.length);
check('INJECT_BUG: kode asli tetap utuh', afterCode.includes('public class Layer4'));

// 6. Setelah efek berakhir, editor kembali normal
await sleep(7000);
const recovered = await evaluate(`
  (() => {
    const ta = document.querySelector('textarea[aria-label="Java code editor"]');
    const blurEl = Array.from(document.querySelectorAll('div')).find((node) =>
      node.className && typeof node.className === 'string' && node.className.includes('blur-[5px]')
    );
    return JSON.stringify({
      textareaDisabled: ta ? ta.disabled : null,
      blurActive: Boolean(blurEl),
      hasFreezeOverlay: document.body.innerText.includes('INPUT FROZEN'),
    });
  })()
`);
const rc = JSON.parse(recovered);
check('Efek berakhir: textarea aktif kembali', rc.textareaDisabled === false);
check('Efek berakhir: blur dilepas', rc.blurActive === false);
check('Efek berakhir: overlay freeze hilang', rc.hasFreezeOverlay === false);

// 7. Submit layer 4 dari UI, lalu editor harus pindah ke Layer5.java
const submitResult = await evaluate(`
  (async () => {
    const ta = document.querySelector('textarea[aria-label="Java code editor"]');
    const setter = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value').set;
    setter.call(ta, ${JSON.stringify(LAYER4_SOLUTION)});
    ta.dispatchEvent(new Event('input', { bubbles: true }));
    await new Promise((r) => setTimeout(r, 400));
    const buttons = Array.from(document.querySelectorAll('button'));
    const runBtn = buttons.find((b) => /RUN & CRACK/i.test(b.innerText));
    if (!runBtn) return JSON.stringify({ error: 'tombol run tidak ada', text: document.body.innerText.slice(0, 800) });
    runBtn.click();
    await new Promise((r) => setTimeout(r, 7000));
    const nextTab = document.body.innerText.includes('LAYER5.JAVA');
    const nextValue = document.querySelector('textarea[aria-label="Java code editor"]')?.value ?? '';
    return JSON.stringify({
      consoleText: document.body.innerText.slice(0, 6000),
      nextTab,
      nextValue,
    });
  })()
`);
const sr = JSON.parse(submitResult);
check(
  'Submit dari UI: console menampilkan sukses validasi',
  /Layer 4 berhasil ditembus/.test(sr.consoleText ?? ''),
  (sr.consoleText ?? '').split('\n').find((l) => /berhasil|Error|gagal/i.test(l)) ?? sr.error ?? '',
);
check('Submit dari UI: reward CR +110 ditampilkan', /\+110 CR/.test(sr.consoleText ?? ''));
check('Setelah lolos, tab berpindah ke LAYER5.JAVA', sr.nextTab === true);
check('Setelah lolos, editor memuat template Layer5', /public class Layer5/.test(sr.nextValue ?? ''));

// 8. Console output panel menampilkan pesan
const consoleVisible = await evaluate(`document.body.innerText.includes('CONSOLE OUTPUT')`);
check('Panel Console Output terlihat', consoleVisible);

// 9. Toggle tema terang
// Tema awal mengikuti prefers-color-scheme, jadi tes tidak boleh mengasumsikan
// nilai awalnya: yang diuji adalah toggle benar-benar menukar palet.
const themeDom = await evaluate(`
  (async () => {
    const toggle = document.querySelector('[data-testid="theme-toggle"]');
    if (!toggle) return JSON.stringify({ found: false });
    const before = document.documentElement.dataset.theme;
    toggle.click();
    await new Promise((r) => setTimeout(r, 400));
    const after = document.documentElement.dataset.theme;
    const ta = document.querySelector('textarea[aria-label="Java code editor"]');
    const editorWrap = ta ? ta.parentElement : null;
    return JSON.stringify({
      found: true,
      before,
      after,
      bodyBg: getComputedStyle(document.body).backgroundColor,
      editorBg: editorWrap ? getComputedStyle(editorWrap).backgroundColor : null,
    });
  })()
`);
const th = JSON.parse(themeDom);
const PALETTE = {
  light: { body: 'rgb(248, 250, 252)', editor: 'rgb(255, 255, 255)' },
  dark: { body: 'rgb(9, 9, 11)', editor: 'rgb(11, 11, 14)' },
};
const expected = PALETTE[th.after] ?? { body: null, editor: null };
check('Toggle tema ada di header', th.found === true);
check(
  'Klik toggle menukar data-theme',
  (th.before === 'dark' && th.after === 'light') || (th.before === 'light' && th.after === 'dark'),
  `${th.before} -> ${th.after}`,
);
check('Body mengikuti palet tema aktif', th.bodyBg === expected.body, `${th.after}: ${th.bodyBg}`);
check('Editor mengikuti palet tema aktif', th.editorBg === expected.editor, `${th.after}: ${th.editorBg}`);

// 10. Gate: pause -> waiting room muncul, editor hilang dari DOM
await admin('pause');
await sleep(2500);
const gateDom = await evaluate(`
  JSON.stringify({
    waiting: document.body.innerText.includes('Sesi dijeda oleh asisten praktikum.'),
    editorGone: document.querySelector('textarea[aria-label="Java code editor"]') === null,
    missionGone: document.body.innerText.includes('MISI AKTIF') === false,
  })
`);
const gd = JSON.parse(gateDom);
check('Gate: overlay waiting room muncul saat dijeda', gd.waiting === true);
check('Gate: textarea hilang dari DOM', gd.editorGone === true);
check('Gate: mission card tidak dirender', gd.missionGone === true);

writeFileSync(
  '.verify/ui-result.json',
  JSON.stringify({ passed, failed }, null, 2),
  'utf8',
);

console.log(`\n== UI HASIL: ${passed} pass, ${failed} fail ==`);
ws.close();
chrome.kill();
process.exit(failed > 0 ? 1 : 0);
