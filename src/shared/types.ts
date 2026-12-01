export type SabotageType = 'BLUR' | 'FLIP' | 'FREEZE' | 'INJECT_BUG' | 'SHIELD';

export type ActiveEffectType = 'BLUR' | 'FLIP' | 'FREEZE';

export interface ActiveEffect {
  type: ActiveEffectType;
  attackerName: string;
  expiresAt: number;
}

export interface PendingInjection {
  id: string;
  attackerName: string;
  timestamp: number;
}

export interface Player {
  id: string;
  name: string;
  className: string;
  currentLayer: number;
  coins: number;
  hasShield: boolean;
  sabotageCount: number;
  finishedAt: number | null;
  activeEffects: ActiveEffect[];
  pendingInjection: PendingInjection | null;
  connected: boolean;
  lastSeen: number;
}

export interface AttackLog {
  id: string;
  attacker: string;
  target: string;
  type: SabotageType;
  blocked: boolean;
  timestamp: number;
}

export type TimerStatus = 'idle' | 'running' | 'paused' | 'ended';

export interface GameTimer {
  status: TimerStatus;
  durationMs: number;
  remainingMs: number;
  startedAt: number | null;
}

export interface PublicPlayer {
  id: string;
  name: string;
  className: string;
  currentLayer: number;
  coins: number;
  hasShield: boolean;
  sabotageCount: number;
  finishedAt: number | null;
  activeEffects: ActiveEffect[];
  pendingInjection: PendingInjection | null;
  connected: boolean;
}

export interface PublicState {
  players: PublicPlayer[];
  timer: GameTimer;
  attackLogs: AttackLog[];
  serverTime: number;
}

export interface JoinResponse {
  player: PublicPlayer;
}

export interface SubmitResponse {
  success: boolean;
  message: string;
  rewarded?: number;
  player?: PublicPlayer;
}

export interface SabotageResponse {
  success: boolean;
  message: string;
  player?: PublicPlayer;
}

export interface ShopItem {
  type: SabotageType;
  name: string;
  price: number;
  description: string;
  durationMs: number;
  requiresTarget: boolean;
}

export const SHOP_ITEMS: ShopItem[] = [
  {
    type: 'BLUR',
    name: 'Blur Screen',
    price: 40,
    description: 'Mengaburkan editor target selama 6 detik.',
    durationMs: 6000,
    requiresTarget: true,
  },
  {
    type: 'FLIP',
    name: 'Flip Editor',
    price: 70,
    description: 'Memutar editor target 180° selama 8 detik.',
    durationMs: 8000,
    requiresTarget: true,
  },
  {
    type: 'FREEZE',
    name: 'Freeze Input',
    price: 80,
    description: 'Membekukan input & tombol Run selama 5 detik.',
    durationMs: 5000,
    requiresTarget: true,
  },
  {
    type: 'INJECT_BUG',
    name: 'Inject Bug',
    price: 100,
    description: 'Menyisipkan komentar spam & tanda ; nyasar ke editor target.',
    durationMs: 0,
    requiresTarget: true,
  },
  {
    type: 'SHIELD',
    name: 'Firewall Shield',
    price: 60,
    description: 'Menahan 1 serangan sabotase berikutnya.',
    durationMs: 0,
    requiresTarget: false,
  },
];

export const SHOP_BY_TYPE: Record<SabotageType, ShopItem> = SHOP_ITEMS.reduce(
  (acc, item) => ({ ...acc, [item.type]: item }),
  {} as Record<SabotageType, ShopItem>,
);

export const STARTING_COINS = 60;
export const TOTAL_LAYERS = 7;
export const LAYER_REWARD = (layer: number): number => (layer <= 3 ? 70 : 110);
export const DEFAULT_DURATION_MS = 30 * 60 * 1000;
export const MAX_CODE_LENGTH = 40_000;
