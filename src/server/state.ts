import {
  ActiveEffect,
  AttackLog,
  DEFAULT_DURATION_MS,
  GameTimer,
  Player,
  PublicPlayer,
  PublicState,
  SHOP_BY_TYPE,
  STARTING_COINS,
  SabotageType,
  TOTAL_LAYERS,
} from '../shared/types';
import { toPascalCase } from '../shared/className';

interface SabotageResult {
  success: boolean;
  message: string;
  log?: AttackLog;
  effect?: ActiveEffect;
  attackerId?: string;
  targetId?: string;
}

interface JoinResult {
  success: boolean;
  message: string;
  player?: PublicPlayer;
}

interface SubmitResult {
  success: boolean;
  message: string;
  rewarded?: number;
  player?: PublicPlayer;
}

const players = new Map<string, Player>();
const classNameIndex = new Map<string, string>();
const attackLogs: AttackLog[] = [];
const MAX_ATTACK_LOGS = 50;

const timer: GameTimer = {
  status: 'idle',
  durationMs: DEFAULT_DURATION_MS,
  remainingMs: DEFAULT_DURATION_MS,
  startedAt: null,
};

let idCounter = 0;

function nextId(prefix: string): string {
  idCounter += 1;
  return `${prefix}_${Date.now().toString(36)}_${idCounter.toString(36)}`;
}

export function toPublicPlayer(player: Player): PublicPlayer {
  return {
    id: player.id,
    name: player.name,
    className: player.className,
    currentLayer: player.currentLayer,
    coins: player.coins,
    hasShield: player.hasShield,
    sabotageCount: player.sabotageCount,
    finishedAt: player.finishedAt,
    activeEffects: player.activeEffects.map((effect) => ({ ...effect })),
    pendingInjection: player.pendingInjection ? { ...player.pendingInjection } : null,
    connected: player.connected,
  };
}

export function getPlayer(id: string): Player | undefined {
  return players.get(id);
}

export function getPlayers(): Player[] {
  return [...players.values()];
}

export function findPlayerByName(name: string): Player | undefined {
  const needle = name.trim().toLowerCase();
  return [...players.values()].find((player) => player.name.toLowerCase() === needle);
}

export function pruneExpiredEffects(now = Date.now()): Player[] {
  const changed: Player[] = [];
  for (const player of players.values()) {
    const remaining = player.activeEffects.filter((effect) => effect.expiresAt > now);
    if (remaining.length !== player.activeEffects.length) {
      player.activeEffects = remaining;
      changed.push(player);
    }
  }
  return changed;
}

export function joinPlayer(rawName: string, rawClassName: string): JoinResult {
  const name = rawName.trim().replace(/\s+/g, ' ');
  if (name.length < 2 || name.length > 32) {
    return { success: false, message: 'Nama peserta harus 2-32 karakter.' };
  }
  if (!/^[A-Za-z0-9 .,/()&'+-]+$/.test(name)) {
    return {
      success: false,
      message: 'Nama hanya boleh huruf, angka, spasi, dan tanda . , / ( ) & \' + -',
    };
  }

  const className = toPascalCase(rawClassName);
  if (!className) {
    return { success: false, message: 'Nama class Java wajib diisi.' };
  }
  if (!/^[A-Za-z][A-Za-z0-9]{2,39}$/.test(className)) {
    return { success: false, message: 'Nama class harus diawali huruf, hanya huruf/angka, 3-40 karakter.' };
  }

  const key = className.toLowerCase();
  const existingId = classNameIndex.get(key);
  if (existingId) {
    const existing = players.get(existingId);
    if (existing && existing.connected) {
      return { success: false, message: `Class ${className} sudah dipakai peserta lain.` };
    }
    if (existing) {
      // Peserta lama yang terputus boleh melanjutkan sesi yang sama.
      existing.connected = true;
      existing.lastSeen = Date.now();
      existing.name = name;
      return {
        success: true,
        message: `Sesi ${existing.name} dilanjutkan. Saldo ${existing.coins} CR.`,
        player: toPublicPlayer(existing),
      };
    }
  }

  const duplicateName = findPlayerByName(name);
  if (duplicateName && duplicateName.connected) {
    return { success: false, message: `Nama "${name}" sedang aktif bermain.` };
  }
  if (duplicateName) {
    players.delete(duplicateName.id);
    classNameIndex.delete(duplicateName.className.toLowerCase());
  }

  const player: Player = {
    id: nextId('p'),
    name,
    className,
    currentLayer: 1,
    coins: STARTING_COINS,
    hasShield: false,
    sabotageCount: 0,
    finishedAt: null,
    activeEffects: [],
    pendingInjection: null,
    connected: true,
    lastSeen: Date.now(),
  };

  players.set(player.id, player);
  classNameIndex.set(key, player.id);

  return {
    success: true,
    message: `Selamat datang, ${player.name}. Modal awal ${STARTING_COINS} CR.`,
    player: toPublicPlayer(player),
  };
}

export function setConnected(playerId: string, connected: boolean): Player | undefined {
  const player = players.get(playerId);
  if (!player) return undefined;
  player.connected = connected;
  player.lastSeen = Date.now();
  return player;
}

export function touchPlayer(playerId: string): void {
  const player = players.get(playerId);
  if (player) player.lastSeen = Date.now();
}

export function submitLayerResult(playerId: string, layer: number, success: boolean): SubmitResult {
  const player = players.get(playerId);
  if (!player) {
    return { success: false, message: 'Peserta tidak ditemukan.' };
  }
  if (player.finishedAt !== null) {
    return { success: false, message: 'Kamu sudah menembus seluruh layer. Vault telah breached.' };
  }
  if (layer !== player.currentLayer) {
    return {
      success: false,
      message: `Layer ${layer} bukan misi aktifmu. Misi aktif: Layer ${player.currentLayer}.`,
    };
  }
  if (!success) {
    return { success: false, message: 'Validasi gagal.', player: toPublicPlayer(player) };
  }

  const reward = layer <= 3 ? 70 : 110;
  player.coins += reward;
  player.currentLayer = layer + 1;
  if (layer === TOTAL_LAYERS) {
    player.finishedAt = Date.now();
    player.currentLayer = TOTAL_LAYERS + 1;
  }

  return {
    success: true,
    message:
      layer === TOTAL_LAYERS
        ? `Layer 7 berhasil ditembus! Vault breached. +${reward} CR`
        : `Layer ${layer} berhasil ditembus! +${reward} CR`,
    rewarded: reward,
    player: toPublicPlayer(player),
  };
}

export function performSabotage(attackerId: string, targetId: string, type: SabotageType): SabotageResult {
  const attacker = players.get(attackerId);
  if (!attacker) return { success: false, message: 'Penyerang tidak ditemukan.' };

  const item = SHOP_BY_TYPE[type];
  if (!item) return { success: false, message: 'Item sabotase tidak dikenal.' };

  if (item.requiresTarget) {
    if (targetId === attackerId) {
      return { success: false, message: 'Tidak bisa menyerang diri sendiri.' };
    }
    const target = players.get(targetId);
    if (!target) return { success: false, message: 'Target tidak ditemukan.' };
    if (!target.connected) return { success: false, message: 'Target sedang offline.' };
    if (target.finishedAt !== null) return { success: false, message: 'Target sudah menyelesaikan vault.' };
    if (attacker.coins < item.price) {
      return { success: false, message: `Koin tidak cukup. ${item.name} butuh ${item.price} CR.` };
    }

    attacker.coins -= item.price;

    if (target.hasShield) {
      target.hasShield = false;
      const log: AttackLog = {
        id: nextId('a'),
        attacker: attacker.name,
        target: target.name,
        type,
        blocked: true,
        timestamp: Date.now(),
      };
      pushLog(log);
      return {
        success: true,
        message: `Serangan ${item.name} ke ${target.name} diblokir Firewall Shield!`,
        log,
        attackerId,
        targetId,
      };
    }

    let effect: ActiveEffect | undefined;
    if (type === 'BLUR' || type === 'FLIP' || type === 'FREEZE') {
      effect = {
        type,
        attackerName: attacker.name,
        expiresAt: Date.now() + item.durationMs,
      };
      target.activeEffects = target.activeEffects.filter((active) => active.type !== type);
      target.activeEffects.push(effect);
    }

    if (type === 'INJECT_BUG') {
      target.pendingInjection = {
        id: nextId('inj'),
        attackerName: attacker.name,
        timestamp: Date.now(),
      };
    }

    attacker.sabotageCount += 1;

    const log: AttackLog = {
      id: nextId('a'),
      attacker: attacker.name,
      target: target.name,
      type,
      blocked: false,
      timestamp: Date.now(),
    };
    pushLog(log);

    return {
      success: true,
      message: `${item.name} diluncurkan ke ${target.name}.`,
      log,
      effect,
      attackerId,
      targetId,
    };
  }

  if (attacker.coins < item.price) {
    return { success: false, message: `Koin tidak cukup. ${item.name} butuh ${item.price} CR.` };
  }
  if (attacker.hasShield) {
    return { success: false, message: 'Firewall Shield sudah aktif.' };
  }

  attacker.coins -= item.price;
  attacker.hasShield = true;

  const log: AttackLog = {
    id: nextId('a'),
    attacker: attacker.name,
    target: attacker.name,
    type: 'SHIELD',
    blocked: false,
    timestamp: Date.now(),
  };
  pushLog(log);

  return {
    success: true,
    message: 'Firewall Shield aktif. Serangan berikutnya akan diblokir.',
    log,
    attackerId,
  };
}

function pushLog(log: AttackLog): void {
  attackLogs.unshift(log);
  if (attackLogs.length > MAX_ATTACK_LOGS) attackLogs.length = MAX_ATTACK_LOGS;
}

export function getAttackLogs(limit = 10): AttackLog[] {
  return attackLogs.slice(0, limit);
}

// ---------------------------------------------------------------------------
// Timer
// ---------------------------------------------------------------------------

export function getRemainingMs(now = Date.now()): number {
  if (timer.status === 'running' && timer.startedAt !== null) {
    const elapsed = now - timer.startedAt;
    return Math.max(0, timer.remainingMs - elapsed);
  }
  return Math.max(0, timer.remainingMs);
}

export function refreshTimer(now = Date.now()): boolean {
  if (timer.status === 'running' && getRemainingMs(now) <= 0) {
    timer.status = 'ended';
    timer.remainingMs = 0;
    timer.startedAt = null;
    return true;
  }
  return false;
}

export function getTimerSnapshot(now = Date.now()): GameTimer {
  refreshTimer(now);
  return {
    status: timer.status,
    durationMs: timer.durationMs,
    remainingMs: getRemainingMs(now),
    startedAt: timer.startedAt,
  };
}

export function startTimer(): GameTimer {
  if (timer.status === 'running') return getTimerSnapshot();
  if (timer.status === 'ended' || timer.status === 'idle') {
    timer.remainingMs = timer.durationMs;
  }
  timer.status = 'running';
  timer.startedAt = Date.now();
  return getTimerSnapshot();
}

export function pauseTimer(): GameTimer {
  if (timer.status === 'running') {
    timer.remainingMs = getRemainingMs();
    timer.status = 'paused';
    timer.startedAt = null;
  }
  return getTimerSnapshot();
}

export function setDurationMinutes(minutes: number): GameTimer {
  const clamped = Math.min(180, Math.max(1, Math.round(minutes)));
  timer.durationMs = clamped * 60 * 1000;
  timer.remainingMs = timer.durationMs;
  timer.status = 'idle';
  timer.startedAt = null;
  return getTimerSnapshot();
}

export function resetGame(clearPlayers: boolean): PublicState {
  timer.status = 'idle';
  timer.remainingMs = timer.durationMs;
  timer.startedAt = null;
  attackLogs.length = 0;
  if (clearPlayers) {
    players.clear();
    classNameIndex.clear();
  } else {
    for (const player of players.values()) {
      player.currentLayer = 1;
      player.coins = STARTING_COINS;
      player.hasShield = false;
      player.sabotageCount = 0;
      player.finishedAt = null;
      player.activeEffects = [];
      player.pendingInjection = null;
    }
  }
  return getPublicState();
}

export function consumeInjection(playerId: string, injectionId: string): boolean {
  const player = players.get(playerId);
  if (!player || !player.pendingInjection) return false;
  if (player.pendingInjection.id !== injectionId) return false;
  player.pendingInjection = null;
  return true;
}

export function getPublicState(): PublicState {
  pruneExpiredEffects();
  return {
    players: [...players.values()].map(toPublicPlayer),
    timer: getTimerSnapshot(),
    attackLogs: getAttackLogs(10),
    serverTime: Date.now(),
  };
}

export function getLeaderboardLogs(limit = 30): AttackLog[] {
  return getAttackLogs(limit);
}
