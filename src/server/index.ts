import express, { Request, Response } from 'express';
import { createServer } from 'node:http';
import path from 'node:path';
import { existsSync } from 'node:fs';
import { promises as fs } from 'node:fs';
import { SabotageType, SHOP_BY_TYPE } from '../shared/types';
import {
  findPlayerByName,
  getPlayer,
  getPublicState,
  joinPlayer,
  pauseTimer,
  performSabotage,
  resetGame,
  setDurationMinutes,
  setConnected,
  startTimer,
  submitLayerResult,
  getTimerSnapshot,
  refreshTimer,
  consumeInjection,
  toPublicPlayer,
} from './state';
import { ensureEngineCompiled, validateSubmission } from './javaRunner';
import { readModelSources } from './engineSources';
import {
  broadcastState,
  emitGameEnded,
  emitInjectBug,
  emitPlayerUpdate,
  emitSabotageApplied,
  emitSabotageBlocked,
  initSocket,
} from './socket';

const app = express();
const httpServer = createServer(app);
const PORT = Number(process.env.PORT ?? 3001);
const ADMIN_KEY = process.env.ADMIN_KEY ?? 'asprak2026';

app.use(express.json({ limit: '256kb' }));

// ---------------------------------------------------------------------------
// Health & engine info
// ---------------------------------------------------------------------------

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ ok: true, serverTime: Date.now(), uptime: process.uptime() });
});

app.get('/api/layers', async (_req: Request, res: Response) => {
  const { LAYERS } = await import('../shared/layers');
  const sources = await readModelSources();
  res.json({ layers: LAYERS, sources });
});

// ---------------------------------------------------------------------------
// Join
// ---------------------------------------------------------------------------

app.post('/api/join', (req: Request, res: Response) => {
  const { name, className } = req.body ?? {};
  if (typeof name !== 'string' || typeof className !== 'string') {
    res.status(400).json({ success: false, message: 'Nama dan class wajib diisi.' });
    return;
  }

  const existing = findPlayerByName(name);
  if (existing && existing.connected) {
    res.status(409).json({ success: false, message: `Nama "${name}" sedang aktif bermain.` });
    return;
  }

  const result = joinPlayer(name, className);
  if (!result.success || !result.player) {
    res.status(400).json({ success: false, message: result.message });
    return;
  }

  res.json({ success: true, message: result.message, player: result.player });
  broadcastState();
});

// ---------------------------------------------------------------------------
// Submit
// ---------------------------------------------------------------------------

app.post('/api/submit', async (req: Request, res: Response) => {
  const { playerId, layer, code } = req.body ?? {};
  if (typeof playerId !== 'string' || typeof code !== 'string' || typeof layer !== 'number') {
    res.status(400).json({ success: false, message: 'Payload submit tidak lengkap.' });
    return;
  }

  const player = getPlayer(playerId);
  if (!player) {
    res.status(404).json({ success: false, message: 'Peserta tidak ditemukan.' });
    return;
  }

  if (player.finishedAt !== null) {
    res.status(400).json({ success: false, message: 'Kamu sudah menyelesaikan seluruh layer.' });
    return;
  }

  if (layer !== player.currentLayer) {
    res.status(400).json({
      success: false,
      message: `Misi aktif kamu adalah Layer ${player.currentLayer}.`,
    });
    return;
  }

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

  const runnerResult = await validateSubmission({
    playerId,
    layer,
    code,
  });

  if (!runnerResult.success) {
    res.json({
      success: false,
      message: runnerResult.message,
      player: getPublicState().players.find((p) => p.id === playerId),
    });
    return;
  }

  const applied = submitLayerResult(playerId, layer, true);
  if (!applied.success || !applied.player) {
    res.json({ success: false, message: applied.message });
    return;
  }

  emitPlayerUpdate(applied.player);
  broadcastState();

  res.json({
    success: true,
    message: runnerResult.message || applied.message,
    rewarded: applied.rewarded,
    player: applied.player,
  });
});

// ---------------------------------------------------------------------------
// Sabotage
// ---------------------------------------------------------------------------

app.post('/api/sabotage', (req: Request, res: Response) => {
  const { attackerId, targetId, type } = req.body ?? {};
  if (typeof attackerId !== 'string' || typeof type !== 'string') {
    res.status(400).json({ success: false, message: 'Payload sabotase tidak lengkap.' });
    return;
  }

  if (!(type in SHOP_BY_TYPE)) {
    res.status(400).json({ success: false, message: 'Tipe sabotase tidak valid.' });
    return;
  }

  const sabotageType = type as SabotageType;
  const item = SHOP_BY_TYPE[sabotageType];
  const resolvedTargetId = item.requiresTarget ? String(targetId ?? '') : attackerId;

  if (item.requiresTarget && !getPlayer(resolvedTargetId)) {
    res.status(400).json({ success: false, message: 'Pilih target peserta yang valid.' });
    return;
  }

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

  const result = performSabotage(attackerId, resolvedTargetId, sabotageType);

  if (!result.success) {
    res.status(400).json({ success: false, message: result.message });
    return;
  }

  if (result.log) {
    if (result.log.blocked) {
      emitSabotageBlocked(resolvedTargetId, result.log.attacker, sabotageType);
    } else if (sabotageType === 'INJECT_BUG') {
      emitInjectBug(resolvedTargetId, result.log.attacker);
      emitSabotageApplied({
        log: result.log,
        targetId: resolvedTargetId,
        targetName: result.log.target,
      });
    } else if (item.requiresTarget) {
      emitSabotageApplied({
        log: result.log,
        targetId: resolvedTargetId,
        targetName: result.log.target,
      });
    }
  }

  broadcastState();

  const attacker = getPlayer(attackerId);
  res.json({
    success: true,
    message: result.message,
    player: attacker ? toPublicPlayer(attacker) : undefined,
  });
});

// ---------------------------------------------------------------------------
// State
// ---------------------------------------------------------------------------

app.get('/api/state', (_req: Request, res: Response) => {
  res.json(getPublicState());
});

app.get('/api/players/:id', (req: Request, res: Response) => {
  const player = getPlayer(req.params.id);
  if (!player) {
    res.status(404).json({ success: false, message: 'Peserta tidak ditemukan.' });
    return;
  }
  res.json({ player });
});

/**
 * Acknowledge INJECT_BUG yang sudah diterapkan ke editor peserta.
 * Dipakai juga oleh klien polling agar bug tidak disuntik dua kali.
 */
app.post('/api/sabotage/ack', (req: Request, res: Response) => {
  const { playerId, injectionId } = req.body ?? {};
  if (typeof playerId !== 'string' || typeof injectionId !== 'string') {
    res.status(400).json({ success: false, message: 'Payload ack tidak lengkap.' });
    return;
  }
  const consumed = consumeInjection(playerId, injectionId);
  if (consumed) broadcastState();
  res.json({ success: true, consumed });
});

// ---------------------------------------------------------------------------
// Admin
// ---------------------------------------------------------------------------

function requireAdmin(req: Request, res: Response): boolean {
  const key = req.header('x-admin-key') ?? (req.query.key as string | undefined);
  if (key !== ADMIN_KEY) {
    res.status(401).json({ success: false, message: 'Admin key salah.' });
    return false;
  }
  return true;
}

app.post('/api/admin', async (req: Request, res: Response) => {
  if (!requireAdmin(req, res)) return;
  const { action, minutes } = req.body ?? {};

  switch (action) {
    case 'start': {
      const timer = startTimer();
      broadcastState();
      res.json({ success: true, message: 'Timer berjalan.', timer });
      return;
    }
    case 'pause': {
      const timer = pauseTimer();
      broadcastState();
      res.json({ success: true, message: 'Timer dijeda.', timer });
      return;
    }
    case 'reset': {
      const state = resetGame(false);
      broadcastState();
      res.json({ success: true, message: 'Game direset (peserta dipertahankan).', state });
      return;
    }
    case 'purge': {
      const state = resetGame(true);
      await fs.rm(path.join(process.cwd(), 'sandbox'), { recursive: true, force: true });
      broadcastState();
      res.json({ success: true, message: 'Seluruh peserta & sandbox dibersihkan.', state });
      return;
    }
    case 'duration': {
      if (typeof minutes !== 'number' || Number.isNaN(minutes)) {
        res.status(400).json({ success: false, message: 'Durasi (menit) wajib berupa angka.' });
        return;
      }
      const timer = setDurationMinutes(minutes);
      broadcastState();
      res.json({ success: true, message: `Durasi diatur ke ${minutes} menit.`, timer });
      return;
    }
    default:
      res.status(400).json({ success: false, message: 'Action admin tidak dikenal.' });
  }
});

app.post('/api/admin/kick', (req: Request, res: Response) => {
  if (!requireAdmin(req, res)) return;
  const { playerId } = req.body ?? {};
  if (typeof playerId !== 'string') {
    res.status(400).json({ success: false, message: 'playerId wajib diisi.' });
    return;
  }
  const player = setConnected(playerId, false);
  if (!player) {
    res.status(404).json({ success: false, message: 'Peserta tidak ditemukan.' });
    return;
  }
  broadcastState();
  res.json({ success: true, message: `${player.name} ditandai offline.` });
});

// ---------------------------------------------------------------------------
// Static frontend (production build)
// ---------------------------------------------------------------------------

const distDir = path.join(process.cwd(), 'dist');
if (existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get(/^(?!\/api|\/socket\.io).*/, (_req: Request, res: Response) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

// ---------------------------------------------------------------------------
// Timer ticker
// ---------------------------------------------------------------------------

initSocket(httpServer);

let lastBroadcast = 0;
setInterval(() => {
  const wasRunning = refreshTimer();
  const timer = getTimerSnapshot();
  if (wasRunning) {
    emitGameEnded();
    broadcastState();
    return;
  }
  if (timer.status === 'running' && Date.now() - lastBroadcast >= 1000) {
    lastBroadcast = Date.now();
    broadcastState();
  }
}, 250);

httpServer.on('error', (error: NodeJS.ErrnoException) => {
  if (error.code === 'EADDRINUSE') {
    console.error('');
    console.error('================================================================');
    console.error(`[VAULT HEIST] GAGAL START: port ${PORT} sudah dipakai proses lain.`);
    console.error('');
    console.error('Solusi paling mudah: jalankan `npm run dev`, yang otomatis');
    console.error('memilih port bebas dan menyamakan proxy Vite dengan backend.');
    console.error('');
    console.error('Atau tentukan port sendiri (backend & proxy harus sama):');
    console.error('');
    console.error('  PowerShell :  $env:PORT=3101; $env:VAULT_SERVER_PORT=3101; npm run dev');
    console.error('  bash       :  PORT=3101 VAULT_SERVER_PORT=3101 npm run dev');
    console.error('');
    console.error('Bila port berbeda, semua request /api/* akan dijawab 404 oleh');
    console.error('aplikasi lain yang menempati port tersebut.');
    console.error('================================================================');
    console.error('');
  } else {
    console.error(`[VAULT HEIST] server error: ${error.message}`);
  }
  process.exit(1);
});

// Engine WAJIB terkompilasi SEBELUM server menerima submission: javaRunner
// memakai `-cp engine`, dan `engine/*.class` di-.gitignore sehingga folder hasil
// clone tidak memilikinya. Tanpa ini semua submit gagal "cannot find symbol".
async function bootstrap(): Promise<void> {
  const engine = await ensureEngineCompiled();
  if (!engine.ok) {
    console.error('');
    console.error('================================================================');
    console.error('[VAULT HEIST] ENGINE JAVA TIDAK SIAP — submission tidak bisa dinilai.');
    console.error(engine.message);
    console.error('================================================================');
    console.error('');
    process.exit(1);
  }
  console.log(`[VAULT HEIST] ${engine.message}`);

  httpServer.listen(PORT, () => {
    console.log(`[VAULT HEIST] backend listening on http://localhost:${PORT}`);
    console.log(`[VAULT HEIST] API siap: POST http://localhost:${PORT}/api/join`);
  });
}

void bootstrap();
