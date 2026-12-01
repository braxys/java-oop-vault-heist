export interface Session {
  playerId: string;
  name: string;
  className: string;
}

const KEY = 'vault-heist-session';

export function loadSession(): Session | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<Session>;
    if (!parsed.playerId || !parsed.name || !parsed.className) return null;
    return { playerId: parsed.playerId, name: parsed.name, className: parsed.className };
  } catch {
    return null;
  }
}

export function saveSession(session: Session): void {
  localStorage.setItem(KEY, JSON.stringify(session));
}

export function clearSession(): void {
  localStorage.removeItem(KEY);
}

const CODE_KEY = 'vault-heist-code';

export function loadLayerCode(className: string, layer: number): string | null {
  try {
    return localStorage.getItem(`${CODE_KEY}:${className}:L${layer}`);
  } catch {
    return null;
  }
}

export function saveLayerCode(className: string, layer: number, code: string): void {
  try {
    localStorage.setItem(`${CODE_KEY}:${className}:L${layer}`, code);
  } catch {
    /* storage penuh atau diblokir: abaikan */
  }
}

export function clearLayerCode(className: string): void {
  try {
    const prefix = `${CODE_KEY}:${className}:`;
    const keys: string[] = [];
    for (let index = 0; index < localStorage.length; index += 1) {
      const key = localStorage.key(index);
      if (key && key.startsWith(prefix)) keys.push(key);
    }
    keys.forEach((key) => localStorage.removeItem(key));
  } catch {
    /* abaikan */
  }
}
