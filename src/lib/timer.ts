import { GameTimer } from '../shared/types';

/**
 * Hitung sisa waktu secara lokal agar timer tetap halus di antara
 * broadcast server (1 detik) dan tidak terpengaruh clock skew.
 */
export function computeRemainingMs(timer: GameTimer | undefined, receivedAt: number, now: number): number {
  if (!timer) return 0;
  if (timer.status === 'running' && timer.startedAt !== null) {
    const drift = Math.max(0, now - receivedAt);
    return Math.max(0, timer.remainingMs - drift);
  }
  return Math.max(0, timer.remainingMs);
}
