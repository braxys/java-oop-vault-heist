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
  let body = null;
  try {
    body = await response.json();
  } catch {
    body = null;
  }
  return { status: response.status, body };
}

const pascal = (input) =>
  input
    .trim()
    .replace(/[^A-Za-z0-9]+/g, ' ')
    .split(' ')
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join('');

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

async function main() {
  console.log(`== E2E against ${BASE} ==\n`);

  const health = await call('/api/health');
  check('GET /api/health', health.status === 200 && health.body?.ok === true);

  await call('/api/admin', {
    method: 'POST',
    headers: { 'x-admin-key': ADMIN_KEY },
    body: JSON.stringify({ action: 'purge' }),
  });

  const suffix = Date.now().toString(36).slice(-5).toUpperCase();
  const rawClassA = `hacker tester ${suffix}`;
  const nameA = `Tester ${suffix}`;
  const classA = pascal(rawClassA);
  const nameB = `Rival ${suffix}`;
  const classB = `HackerRival${suffix}`;
  const nameC = `Pauper ${suffix}`;
  const classC = `HackerPauper${suffix}`;

  // --- JOIN ---
  const joinA = await call('/api/join', {
    method: 'POST',
    body: JSON.stringify({ name: nameA, className: rawClassA }),
  });
  check('POST /api/join (A)', joinA.status === 200 && joinA.body?.player?.coins === 60, `coins=${joinA.body?.player?.coins}`);
  check('PascalCase class A', joinA.body?.player?.className === classA, joinA.body?.player?.className);

  const joinB = await call('/api/join', {
    method: 'POST',
    body: JSON.stringify({ name: nameB, className: classB }),
  });
  check('POST /api/join (B)', joinB.status === 200 && Boolean(joinB.body?.player?.id));

  const joinC = await call('/api/join', {
    method: 'POST',
    body: JSON.stringify({ name: nameC, className: classC }),
  });
  check('POST /api/join (C)', joinC.status === 200 && joinC.body?.player?.coins === 60);

  const duplicate = await call('/api/join', {
    method: 'POST',
    body: JSON.stringify({ name: `Other ${suffix}`, className: classA }),
  });
  check('Tolak class duplikat', duplicate.status === 400, duplicate.body?.message);

  const invalid = await call('/api/join', {
    method: 'POST',
    body: JSON.stringify({ name: 'X', className: '1Bad!' }),
  });
  check('Tolak nama terlalu pendek', invalid.status === 400, invalid.body?.message);

  const playerA = joinA.body.player;
  const playerB = joinB.body.player;
  const playerC = joinC.body.player;

  // --- GATE: submit & sabotase ditolak sebelum timer jalan ---
  const beforeStart = await call('/api/submit', {
    method: 'POST',
    body: JSON.stringify({ playerId: playerA.id, layer: 1, code: LAYER_CODE[1] }),
  });
  check(
    'Tolak submit saat sesi belum dimulai',
    beforeStart.status === 400 && /belum dimulai/i.test(beforeStart.body?.message ?? ''),
    beforeStart.body?.message,
  );

  const sabotageBeforeStart = await call('/api/sabotage', {
    method: 'POST',
    body: JSON.stringify({ attackerId: playerB.id, targetId: null, type: 'SHIELD' }),
  });
  check(
    'Tolak sabotase saat sesi belum dimulai',
    sabotageBeforeStart.status === 400 && /belum dimulai/i.test(sabotageBeforeStart.body?.message ?? ''),
    sabotageBeforeStart.body?.message,
  );

  // Timer dijalankan supaya gate terbuka untuk seluruh pengujian berikutnya.
  const startForTests = await call('/api/admin', {
    method: 'POST',
    headers: { 'x-admin-key': ADMIN_KEY },
    body: JSON.stringify({ action: 'start' }),
  });
  check('Start timer untuk membuka gate', startForTests.body?.success === true);

  // --- SUBMIT: guard rails ---
  const wrongLayer = await call('/api/submit', {
    method: 'POST',
    body: JSON.stringify({ playerId: playerA.id, layer: 3, code: LAYER_CODE[3] }),
  });
  check('Tolak submit layer tidak aktif', wrongLayer.status === 400, wrongLayer.body?.message);

  const broken = await call('/api/submit', {
    method: 'POST',
    body: JSON.stringify({
      playerId: playerA.id,
      layer: 1,
      code: 'public class Layer1 { oops }',
    }),
  });
  check(
    'Laporkan compile error javac',
    broken.body?.success === false && /error/i.test(broken.body?.message ?? ''),
    (broken.body?.message ?? '').split('\n')[0],
  );

  const evil = await call('/api/submit', {
    method: 'POST',
    body: JSON.stringify({
      playerId: playerA.id,
      layer: 1,
      code: 'public class Layer1 { void x() { Runtime.getRuntime(); } }',
    }),
  });
  check('Blokir Runtime', evil.body?.success === false && /sandbox/i.test(evil.body?.message ?? ''), evil.body?.message);

  const evilIo = await call('/api/submit', {
    method: 'POST',
    body: JSON.stringify({
      playerId: playerA.id,
      layer: 1,
      code: 'public class Layer1 { void x() { java.io.File f = null; } }',
    }),
  });
  check('Blokir java.io', evilIo.body?.success === false && /sandbox/i.test(evilIo.body?.message ?? ''), evilIo.body?.message);

  const wrongName = await call('/api/submit', {
    method: 'POST',
    body: JSON.stringify({
      playerId: playerA.id,
      layer: 1,
      code: `public class SomethingElse {
        public void jalankan(Buku buku) { }
      }`,
    }),
  });
  check(
    'Tolak nama class tidak sesuai',
    wrongName.body?.success === false && /harus bernama "Layer1"/.test(wrongName.body?.message ?? ''),
    wrongName.body?.message,
  );

  const logicFail = await call('/api/submit', {
    method: 'POST',
    body: JSON.stringify({
      playerId: playerA.id,
      layer: 1,
      code: 'public class Layer1 { public void jalankan(Buku buku) { } }',
    }),
  });
  check('Tolak jawaban logika salah', logicFail.body?.success === false, logicFail.body?.message);

  // --- SUBMIT: layer 1..7 untuk A ---
  let expectedCoins = 60;
  let currentPlayer = playerA;
  for (let layer = 1; layer <= 7; layer += 1) {
    const result = await call('/api/submit', {
      method: 'POST',
      body: JSON.stringify({ playerId: playerA.id, layer, code: LAYER_CODE[layer] }),
    });
    expectedCoins += layer <= 3 ? 70 : 110;
    check(
      `Layer ${layer} cracked`,
      result.body?.success === true && result.body?.player?.coins === expectedCoins,
      `coins=${result.body?.player?.coins} expected=${expectedCoins} nextLayer=${result.body?.player?.currentLayer}`,
    );
    currentPlayer = result.body?.player ?? currentPlayer;
  }
  check('currentLayer menjadi 8 setelah layer 7', currentPlayer.currentLayer === 8, `currentLayer=${currentPlayer.currentLayer}`);
  check('finishedAt tercatat', typeof currentPlayer.finishedAt === 'number');
  check('Total koin 60+3*70+4*110 = 710', currentPlayer.coins === 710, `coins=${currentPlayer.coins}`);

  const resubmit = await call('/api/submit', {
    method: 'POST',
    body: JSON.stringify({ playerId: playerA.id, layer: 7, code: LAYER_CODE[7] }),
  });
  check('Tolak submit ulang setelah finish', resubmit.status === 400, resubmit.body?.message);

  // --- B menyelesaikan layer 1-3 agar punya koin ---
  for (let layer = 1; layer <= 3; layer += 1) {
    const result = await call('/api/submit', {
      method: 'POST',
      body: JSON.stringify({ playerId: playerB.id, layer, code: LAYER_CODE[layer] }),
    });
    check(`Layer ${layer} cracked (B)`, result.body?.success === true, `coins=${result.body?.player?.coins}`);
  }

  // --- SABOTAGE: shield B lalu serang B ---
  const buyShield = await call('/api/sabotage', {
    method: 'POST',
    body: JSON.stringify({ attackerId: playerB.id, targetId: null, type: 'SHIELD' }),
  });
  check(
    'Beli shield',
    buyShield.body?.success === true && buyShield.body?.player?.hasShield === true && buyShield.body?.player?.coins === 210,
    `coins=${buyShield.body?.player?.coins}`,
  );

  const attackBlocked = await call('/api/sabotage', {
    method: 'POST',
    body: JSON.stringify({ attackerId: playerA.id, targetId: playerB.id, type: 'BLUR' }),
  });
  check(
    'Serangan diblokir shield',
    attackBlocked.body?.success === true && /diblokir/i.test(attackBlocked.body?.message ?? ''),
    attackBlocked.body?.message,
  );

  const afterBlock = await call('/api/state');
  const playerBState = afterBlock.body.players.find((p) => p.id === playerB.id);
  check('Shield B terkonsumsi', playerBState.hasShield === false);
  check('Efek BLUR tidak diterapkan saat diblokir', playerBState.activeEffects.length === 0);
  check('Log blocked tercatat', afterBlock.body.attackLogs.some((log) => log.blocked === true));

  // --- SABOTAGE: efek visual ---
  const blur = await call('/api/sabotage', {
    method: 'POST',
    body: JSON.stringify({ attackerId: playerA.id, targetId: playerB.id, type: 'BLUR' }),
  });
  check('Blur diterapkan', blur.body?.success === true, blur.body?.message);

  const flip = await call('/api/sabotage', {
    method: 'POST',
    body: JSON.stringify({ attackerId: playerA.id, targetId: playerB.id, type: 'FLIP' }),
  });
  check('Flip diterapkan', flip.body?.success === true);

  const freeze = await call('/api/sabotage', {
    method: 'POST',
    body: JSON.stringify({ attackerId: playerA.id, targetId: playerB.id, type: 'FREEZE' }),
  });
  check('Freeze diterapkan', freeze.body?.success === true);

  const inject = await call('/api/sabotage', {
    method: 'POST',
    body: JSON.stringify({ attackerId: playerA.id, targetId: playerB.id, type: 'INJECT_BUG' }),
  });
  check('Inject bug diterapkan', inject.body?.success === true);

  const afterEffects = await call('/api/state');
  const blurredB = afterEffects.body.players.find((p) => p.id === playerB.id);
  const effectTypes = blurredB.activeEffects.map((effect) => effect.type).sort();
  check(
    'BLUR/FLIP/FREEZE aktif bersamaan pada target',
    effectTypes.join(',') === 'BLUR,FLIP,FREEZE',
    JSON.stringify(effectTypes),
  );
  check('attackerName tercatat pada efek', blurredB.activeEffects.every((effect) => effect.attackerName === nameA));
  check('sabotageCount A bertambah', afterEffects.body.players.find((p) => p.id === playerA.id).sabotageCount === 4);

  // --- SABOTAGE: aturan penolakan ---
  const selfAttack = await call('/api/sabotage', {
    method: 'POST',
    body: JSON.stringify({ attackerId: playerB.id, targetId: playerB.id, type: 'BLUR' }),
  });
  check('Tolak serang diri sendiri', selfAttack.status === 400, selfAttack.body?.message);

  const poor = await call('/api/sabotage', {
    method: 'POST',
    body: JSON.stringify({ attackerId: playerC.id, targetId: playerB.id, type: 'INJECT_BUG' }),
  });
  check('Tolak jika koin kurang', poor.status === 400 && /koin/i.test(poor.body?.message ?? ''), poor.body?.message);

  const attackFinished = await call('/api/sabotage', {
    method: 'POST',
    body: JSON.stringify({ attackerId: playerB.id, targetId: playerA.id, type: 'FREEZE' }),
  });
  check(
    'Tolak serang peserta yang sudah finish',
    attackFinished.status === 400 && /menyelesaikan|selesai/i.test(attackFinished.body?.message ?? ''),
    attackFinished.body?.message,
  );

  const badType = await call('/api/sabotage', {
    method: 'POST',
    body: JSON.stringify({ attackerId: playerA.id, targetId: playerB.id, type: 'NUKE' }),
  });
  check('Tolak tipe sabotase tak dikenal', badType.status === 400, badType.body?.message);

  // --- ADMIN: timer ---
  const setDuration = await call('/api/admin', {
    method: 'POST',
    headers: { 'x-admin-key': ADMIN_KEY },
    body: JSON.stringify({ action: 'duration', minutes: 5 }),
  });
  check('Set durasi 5 menit', setDuration.body?.success === true && setDuration.body?.timer?.durationMs === 300000);

  const start = await call('/api/admin', {
    method: 'POST',
    headers: { 'x-admin-key': ADMIN_KEY },
    body: JSON.stringify({ action: 'start' }),
  });
  check('Start timer', start.body?.success === true && start.body?.timer?.status === 'running');

  await new Promise((resolve) => setTimeout(resolve, 1200));

  const paused = await call('/api/admin', {
    method: 'POST',
    headers: { 'x-admin-key': ADMIN_KEY },
    body: JSON.stringify({ action: 'pause' }),
  });
  check('Pause timer', paused.body?.success === true && paused.body?.timer?.status === 'paused');
  check(
    'Sisa waktu berkurang saat running',
    paused.body?.timer?.remainingMs < 300000 && paused.body?.timer?.remainingMs > 295000,
    `remaining=${paused.body?.timer?.remainingMs}`,
  );

  const submitWhilePaused = await call('/api/submit', {
    method: 'POST',
    body: JSON.stringify({ playerId: playerC.id, layer: 1, code: LAYER_CODE[1] }),
  });
  check(
    'Tolak submit saat sesi dijeda',
    submitWhilePaused.status === 400 && /dijeda/i.test(submitWhilePaused.body?.message ?? ''),
    submitWhilePaused.body?.message,
  );

  const unauthorized = await call('/api/admin', {
    method: 'POST',
    headers: { 'x-admin-key': 'wrong-key' },
    body: JSON.stringify({ action: 'start' }),
  });
  check('Admin key salah ditolak', unauthorized.status === 401);

  // --- STATE ---
  const finalState = await call('/api/state');
  check('GET /api/state mengembalikan snapshot', finalState.status === 200 && Array.isArray(finalState.body?.players));
  check('attackLogs maksimal 10', finalState.body.attackLogs.length <= 10, `logs=${finalState.body.attackLogs.length}`);
  check(
    'Leaderboard data lengkap',
    finalState.body.players.every(
      (p) =>
        typeof p.sabotageCount === 'number' &&
        typeof p.currentLayer === 'number' &&
        typeof p.coins === 'number' &&
        typeof p.hasShield === 'boolean',
    ),
  );

  // --- Reset game (peserta dipertahankan) ---
  const reset = await call('/api/admin', {
    method: 'POST',
    headers: { 'x-admin-key': ADMIN_KEY },
    body: JSON.stringify({ action: 'reset' }),
  });
  check('Reset game berhasil', reset.body?.success === true);
  const afterReset = await call('/api/state');
  check(
    'Reset mengembalikan progres & koin peserta',
    afterReset.body.players.every((p) => p.currentLayer === 1 && p.coins === 60 && p.finishedAt === null),
  );
  check('Reset membersihkan attack log', afterReset.body.attackLogs.length === 0);

  console.log(`\n== HASIL: ${passed} pass, ${failed} fail ==`);
  if (failed > 0) process.exit(1);
}

main().catch((error) => {
  console.error('E2E crashed:', error);
  process.exit(1);
});
