import { Clock, Coins, Shield, ShieldAlert, Siren, Skull } from 'lucide-react';
import { PublicPlayer, TOTAL_LAYERS } from '../shared/types';
import { formatClock, formatCoins } from '../lib/format';
import ThemeToggle from './ThemeToggle';

interface TopBarProps {
  self: PublicPlayer;
  remainingMs: number;
  timerStatus: string;
  underAttack: boolean;
  connected: boolean;
}

export default function TopBar({ self, remainingMs, timerStatus, underAttack, connected }: TopBarProps) {
  const status = self.hasShield ? 'SHIELDED' : underAttack ? 'UNDER ATTACK' : 'NORMAL';
  const statusColor = self.hasShield
    ? 'border-vault-warn/50 bg-vault-warn/10 text-vault-warn'
    : underAttack
      ? 'border-vault-danger/50 bg-vault-danger/10 text-vault-danger'
      : 'border-vault-success/40 bg-vault-success/10 text-vault-success';

  const urgent = remainingMs <= 60_000 && timerStatus === 'running';

  return (
    <header className="panel flex shrink-0 flex-wrap items-center justify-between gap-3 px-4 py-2.5">
      <div className="flex items-center gap-3">
        <div className="flex h-8 w-8 items-center justify-center border border-vault-line bg-vault-bg">
          <Skull className="h-4 w-4 text-vault-success" />
        </div>
        <div className="leading-tight">
          <p className="text-sm font-bold tracking-tight text-vault-text">{self.name}</p>
          <p className="font-mono text-[10px] text-vault-muted">
            {self.className} · L{Math.min(self.currentLayer, TOTAL_LAYERS)}/{TOTAL_LAYERS}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className={`flex items-center gap-2 border px-3 py-1.5 ${urgent ? 'border-vault-danger/50 bg-vault-danger/10' : 'border-vault-line bg-vault-bg'}`}>
          <Clock className={`h-3.5 w-3.5 ${urgent ? 'text-vault-danger' : 'text-vault-muted'}`} />
          <span className={`font-mono text-base font-bold tabular-nums ${urgent ? 'text-vault-danger' : 'text-vault-text'}`}>
            {formatClock(remainingMs)}
          </span>
          <span className="label-mono">{timerStatus}</span>
        </div>

        <div className="flex items-center gap-2 border border-vault-line bg-vault-bg px-3 py-1.5">
          <Coins className="h-3.5 w-3.5 text-vault-info" />
          <span className="font-mono text-base font-bold tabular-nums text-vault-info">
            {formatCoins(self.coins)}
          </span>
          <span className="label-mono">CR</span>
        </div>

        <div className="flex items-center gap-2 border border-vault-line bg-vault-bg px-3 py-1.5">
          <Siren className="h-3.5 w-3.5 text-vault-muted" />
          <span className="font-mono text-sm font-bold tabular-nums text-vault-text">
            {Math.min(self.currentLayer - 1, TOTAL_LAYERS)}/{TOTAL_LAYERS}
          </span>
        </div>

        <div className={`flex items-center gap-1.5 border px-3 py-1.5 ${statusColor}`}>
          {self.hasShield ? <Shield className="h-3.5 w-3.5" /> : underAttack ? <ShieldAlert className="h-3.5 w-3.5" /> : <Shield className="h-3.5 w-3.5" />}
          <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em]">{status}</span>
        </div>

        <ThemeToggle />

        <span
          className={`h-2 w-2 rounded-full ${connected ? 'bg-vault-success' : 'bg-vault-danger'}`}
          title={connected ? 'Socket terhubung' : 'Socket terputus'}
        />
      </div>
    </header>
  );
}
