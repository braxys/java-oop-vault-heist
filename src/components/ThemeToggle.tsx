import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../lib/theme';

export default function ThemeToggle({ className = '' }: { className?: string }) {
  const { theme, toggle } = useTheme();
  const nextLabel = theme === 'dark' ? 'Light Mode' : 'Dark Mode';

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={theme === 'light'}
      aria-label={`Aktifkan ${nextLabel}`}
      title={`Aktifkan ${nextLabel}`}
      data-testid="theme-toggle"
      className={`btn border-vault-line bg-vault-surface px-2.5 py-1.5 text-vault-muted hover:border-vault-muted hover:text-vault-text ${className}`}
    >
      {theme === 'dark' ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
      <span className="hidden sm:inline">{nextLabel}</span>
    </button>
  );
}
