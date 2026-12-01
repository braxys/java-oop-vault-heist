import { useCallback, useSyncExternalStore } from 'react';

export type Theme = 'light' | 'dark';

const STORAGE_KEY = 'vault-heist-theme';
const listeners = new Set<() => void>();

function readStoredTheme(): Theme | null {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return stored === 'light' || stored === 'dark' ? stored : null;
  } catch {
    return null;
  }
}

function preferredTheme(): Theme {
  try {
    return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
}

let currentTheme: Theme = (() => {
  if (typeof document === 'undefined') return 'dark';
  const fromDom = document.documentElement.dataset.theme;
  if (fromDom === 'light' || fromDom === 'dark') return fromDom;
  return readStoredTheme() ?? preferredTheme();
})();

function applyTheme(theme: Theme): void {
  currentTheme = theme;
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.theme = theme;
  }
  try {
    localStorage.setItem(STORAGE_KEY, theme);
  } catch {
    /* storage diblokir: tema tetap berlaku untuk sesi ini */
  }
  listeners.forEach((listener) => listener());
}

export function getTheme(): Theme {
  return currentTheme;
}

export function setTheme(theme: Theme): void {
  if (theme === currentTheme) {
    // Tetap sinkronkan DOM kalau atribut hilang (mis. dihapus manual).
    if (typeof document !== 'undefined' && document.documentElement.dataset.theme !== theme) {
      document.documentElement.dataset.theme = theme;
    }
    return;
  }
  applyTheme(theme);
}

export function toggleTheme(): void {
  applyTheme(currentTheme === 'dark' ? 'light' : 'dark');
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useTheme(): { theme: Theme; toggle: () => void; setTheme: (theme: Theme) => void } {
  const theme = useSyncExternalStore(
    subscribe,
    () => currentTheme,
    () => 'dark' as Theme,
  );
  const toggle = useCallback(() => toggleTheme(), []);
  return { theme, toggle, setTheme };
}
