import { mkdirSync, writeFileSync } from 'node:fs';
import { BASE } from './base-url.mjs';

async function call(path, init) {
  const response = await fetch(`${BASE}${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
  });
  return response.json().catch(() => null);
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

const admin = (body) =>
  call('/api/admin', { method: 'POST', headers: { 'x-admin-key': 'asprak2026' }, body: JSON.stringify(body) });

await admin({ action: 'purge' });

const a = await call('/api/join', {
  method: 'POST',
  body: JSON.stringify({ name: 'Bagas Pratama', className: 'HackerBagas' }),
});
const b = await call('/api/join', {
  method: 'POST',
  body: JSON.stringify({ name: 'Siti Rahma', className: 'HackerSiti' }),
});
const c = await call('/api/join', {
  method: 'POST',
  body: JSON.stringify({ name: 'Rizky Ananda', className: 'HackerRizky' }),
});

// Gate: submit dan sabotase hanya diterima saat timer berjalan.
await admin({ action: 'start' });

for (let layer = 1; layer <= 3; layer += 1) {
  await call('/api/submit', {
    method: 'POST',
    body: JSON.stringify({ playerId: a.player.id, layer, code: LAYER_CODE[layer] }),
  });
}
// Penyerang butuh 290 CR untuk 4 sabotase: 60 + 3*70 + 110 = 380
for (let layer = 1; layer <= 4; layer += 1) {
  await call('/api/submit', {
    method: 'POST',
    body: JSON.stringify({ playerId: c.player.id, layer, code: LAYER_CODE[layer] }),
  });
}
await call('/api/sabotage', {
  method: 'POST',
  body: JSON.stringify({ attackerId: a.player.id, targetId: b.player.id, type: 'BLUR' }),
});
await call('/api/sabotage', {
  method: 'POST',
  body: JSON.stringify({ attackerId: a.player.id, targetId: b.player.id, type: 'INJECT_BUG' }),
});
await call('/api/sabotage', {
  method: 'POST',
  body: JSON.stringify({ attackerId: c.player.id, targetId: a.player.id, type: 'FLIP' }),
});

await admin({ action: 'duration', minutes: 30 });
// `duration` mereset timer ke idle; start lagi supaya gate tetap terbuka.
await admin({ action: 'start' });

const session = { playerId: a.player.id, name: a.player.name, className: a.player.className };
mkdirSync('.verify', { recursive: true });
writeFileSync(
  '.verify/session.json',
  JSON.stringify({ ...session, attackerId: c.player.id, attackerName: c.player.name }),
  'utf8',
);
console.log('SEEDED', JSON.stringify(session));
console.log('players:', a.player.name, b.player.name, c.player.name);
