export function formatClock(ms: number): string {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function formatCoins(value: number): string {
  return new Intl.NumberFormat('id-ID').format(value);
}

export function formatRelative(timestamp: number, now = Date.now()): string {
  const diff = Math.max(0, now - timestamp);
  if (diff < 1000) return 'baru saja';
  if (diff < 60_000) return `${Math.floor(diff / 1000)}d lalu`;
  return `${Math.floor(diff / 60_000)}m lalu`;
}
