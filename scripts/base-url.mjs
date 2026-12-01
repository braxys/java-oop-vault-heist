// Menentukan URL backend untuk skrip uji.
//
// `npm run dev` memilih port bebas otomatis (lihat scripts/dev.mjs), jadi port
// backend tidak selalu 3001. Urutan pencarian:
//   1. process.env.BASE_URL  (paling eksplisit)
//   2. probe /api/health pada port-port kandidat
//   3. default http://localhost:3001 (biar pesan errornya jelas)
const CANDIDATE_PORTS = [
  Number(process.env.PORT ?? 0),
  ...Array.from({ length: 12 }, (_, index) => 3001 + index),
  ...Array.from({ length: 12 }, (_, index) => 3100 + index),
].filter((port) => Number.isInteger(port) && port > 0);

async function isVaultHeist(url) {
  try {
    const response = await fetch(`${url}/api/health`, {
      signal: AbortSignal.timeout(800),
    });
    if (!response.ok) return false;
    const payload = await response.json();
    return payload?.ok === true && typeof payload?.serverTime === 'number';
  } catch {
    return false;
  }
}

export async function resolveBase() {
  const explicit = process.env.BASE_URL;
  if (explicit) return explicit.replace(/\/$/, '');

  for (const port of [...new Set(CANDIDATE_PORTS)]) {
    const url = `http://localhost:${port}`;
    if (await isVaultHeist(url)) return url;
  }
  return 'http://localhost:3001';
}

async function hasFrontend(url) {
  try {
    const response = await fetch(`${url}/`, { signal: AbortSignal.timeout(800) });
    if (!response.ok) return false;
    const html = await response.text();
    return html.includes('VAULT HEIST') || html.includes('id="root"');
  } catch {
    return false;
  }
}

/**
 * URL frontend untuk uji alur browser.
 *
 * Di mode dev frontend ada di Vite (5173, atau port berikutnya bila 5173
 * terpakai). Di mode produksi frontend disajikan backend itu sendiri.
 */
export async function resolveFrontend() {
  const explicit = process.env.FRONTEND_URL;
  if (explicit) return explicit.replace(/\/$/, '');

  const candidates = [
    5173,
    5174,
    5175,
    5176,
    4173,
    ...CANDIDATE_PORTS,
  ];

  for (const port of [...new Set(candidates)]) {
    const url = `http://localhost:${port}`;
    if (await hasFrontend(url)) return url;
  }
  return await resolveBase();
}

export const BASE = await resolveBase();
