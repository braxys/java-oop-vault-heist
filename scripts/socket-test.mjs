import { io } from 'socket.io-client';
import { BASE } from './base-url.mjs';

const ADMIN_KEY = process.env.ADMIN_KEY ?? 'asprak2026';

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

async function call(path, init) {
  const response = await fetch(`${BASE}${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
  });
  return { status: response.status, body: await response.json().catch(() => null) };
}

function waitForEvent(socket, event, predicate = () => true, timeoutMs = 8000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      socket.off(event, handler);
      reject(new Error(`timeout waiting for ${event}`));
    }, timeoutMs);
    const handler = (payload) => {
      let matched = false;
      try {
        matched = predicate(payload);
      } catch {
        matched = false;
      }
      if (!matched) return;
      clearTimeout(timer);
      socket.off(event, handler);
      resolve(payload);
    };
    socket.on(event, handler);
  });
}

const LAYER_CODE = {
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
};

async function main() {
  console.log(`== SOCKET E2E against ${BASE} ==\n`);

  await call('/api/admin', {
    method: 'POST',
    headers: { 'x-admin-key': ADMIN_KEY },
    body: JSON.stringify({ action: 'purge' }),
  });

  const suffix = Date.now().toString(36).slice(-5).toUpperCase();
  const joinA = await call('/api/join', {
    method: 'POST',
    body: JSON.stringify({ name: `Alpha ${suffix}`, className: `HackerAlpha${suffix}` }),
  });
  const joinB = await call('/api/join', {
    method: 'POST',
    body: JSON.stringify({ name: `Bravo ${suffix}`, className: `HackerBravo${suffix}` }),
  });

  const playerA = joinA.body.player;
  const playerB = joinB.body.player;

  // Gate: timer harus berjalan sebelum submit/sabotase diterima.
  await call('/api/admin', {
    method: 'POST',
    headers: { 'x-admin-key': ADMIN_KEY },
    body: JSON.stringify({ action: 'start' }),
  });

  // Beri A koin cukup untuk beberapa sabotase
  for (let layer = 1; layer <= 3; layer += 1) {
    await call('/api/submit', {
      method: 'POST',
      body: JSON.stringify({ playerId: playerA.id, layer, code: LAYER_CODE[layer] }),
    });
  }

  const socketA = io(BASE, { transports: ['websocket'], forceNew: true });
  const socketB = io(BASE, { transports: ['websocket'], forceNew: true });
  const projector = io(BASE, { transports: ['websocket'], forceNew: true });

  await Promise.all([
    waitForEvent(socketA, 'connect'),
    waitForEvent(socketB, 'connect'),
    waitForEvent(projector, 'connect'),
  ]);
  check('Ketiga socket terhubung', socketA.connected && socketB.connected && projector.connected);

  socketA.emit('player:register', { playerId: playerA.id });
  socketB.emit('player:register', { playerId: playerB.id });

  const registered = await waitForEvent(
    projector,
    'state:update',
    (snapshot) => snapshot.players.filter((p) => p.connected).length >= 2,
  );
  check(
    'Registrasi socket menandai pemain online',
    registered.players.filter((p) => p.connected).length >= 2,
    `online=${registered.players.filter((p) => p.connected).length}`,
  );

  // BLUR
  const appliedPromise = waitForEvent(socketB, 'sabotage:applied', (payload) => payload?.log?.type === 'BLUR');
  const projectorBlur = waitForEvent(
    projector,
    'state:update',
    (snapshot) => snapshot.players.find((p) => p.id === playerB.id)?.activeEffects.some((e) => e.type === 'BLUR'),
  );
  const blurCall = await call('/api/sabotage', {
    method: 'POST',
    body: JSON.stringify({ attackerId: playerA.id, targetId: playerB.id, type: 'BLUR' }),
  });
  check('API BLUR sukses', blurCall.body?.success === true, blurCall.body?.message);

  const applied = await appliedPromise;
  check('Target menerima event sabotage:applied', applied?.log?.type === 'BLUR', JSON.stringify(applied?.log));
  const blurState = await projectorBlur;
  check(
    'Proyektor menerima state:update dengan efek BLUR',
    blurState.players.find((p) => p.id === playerB.id).activeEffects.some((e) => e.type === 'BLUR'),
  );

  // INJECT_BUG
  const injectPromise = waitForEvent(socketB, 'sabotage:inject');
  const injectCall = await call('/api/sabotage', {
    method: 'POST',
    body: JSON.stringify({ attackerId: playerA.id, targetId: playerB.id, type: 'INJECT_BUG' }),
  });
  check('API INJECT_BUG sukses', injectCall.body?.success === true, injectCall.body?.message);
  const injected = await injectPromise;
  check('Target menerima event sabotage:inject', injected?.attackerName === playerA.name, injected?.attackerName);

  // SHIELD lalu blokir
  const shieldCall = await call('/api/sabotage', {
    method: 'POST',
    body: JSON.stringify({ attackerId: playerB.id, targetId: null, type: 'SHIELD' }),
  });
  check('API SHIELD sukses', shieldCall.body?.success === true, shieldCall.body?.message);

  const blockedPromise = waitForEvent(socketB, 'sabotage:blocked');
  const blockedCall = await call('/api/sabotage', {
    method: 'POST',
    body: JSON.stringify({ attackerId: playerA.id, targetId: playerB.id, type: 'FLIP' }),
  });
  check('Serangan FLIP diblokir', /diblokir/i.test(blockedCall.body?.message ?? ''), blockedCall.body?.message);
  const blocked = await blockedPromise;
  check('Target menerima event sabotage:blocked', blocked?.attackerName === playerA.name, JSON.stringify(blocked));

  // SUBMIT memicu player:update
  const playerUpdatePromise = waitForEvent(
    projector,
    'player:update',
    (payload) => payload?.id === playerA.id && payload?.currentLayer === 5,
  );
  const submitCall = await call('/api/submit', {
    method: 'POST',
    body: JSON.stringify({ playerId: playerA.id, layer: 4, code: LAYER_CODE[4] }),
  });
  check('Submit layer 4 sukses', submitCall.body?.success === true, submitCall.body?.message);
  const playerUpdate = await playerUpdatePromise;
  check('Proyektor menerima player:update setelah submit', playerUpdate?.currentLayer === 5, `layer=${playerUpdate?.currentLayer}`);

  // Disconnect menandai offline
  const offlinePromise = waitForEvent(
    projector,
    'state:update',
    (snapshot) => snapshot.players.find((p) => p.id === playerA.id)?.connected === false,
  );
  socketA.disconnect();
  const offlineState = await offlinePromise;
  check('Disconnect menandai pemain offline', offlineState.players.find((p) => p.id === playerA.id).connected === false);

  // Admin start memicu state:update
  const startPromise = waitForEvent(projector, 'state:update', (snapshot) => snapshot.timer.status === 'running');
  await call('/api/admin', {
    method: 'POST',
    headers: { 'x-admin-key': ADMIN_KEY },
    body: JSON.stringify({ action: 'start' }),
  });
  const startState = await startPromise;
  check('Admin start disiarkan via socket', startState.timer.status === 'running');

  socketB.disconnect();
  projector.disconnect();

  console.log(`\n== HASIL: ${passed} pass, ${failed} fail ==`);
  if (failed > 0) process.exit(1);
}

main().catch((error) => {
  console.error('Socket E2E crashed:', error);
  process.exit(1);
});
