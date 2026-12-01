import { useState } from 'react';
import {
  Bug,
  Crosshair,
  EyeOff,
  Loader2,
  RotateCw,
  Shield,
  ShoppingCart,
  Snowflake,
  Zap,
} from 'lucide-react';
import { PublicPlayer, SabotageType, SHOP_ITEMS } from '../shared/types';
import { formatCoins } from '../lib/format';

interface SabotageShopProps {
  self: PublicPlayer;
  players: PublicPlayer[];
  onBuy: (type: SabotageType, targetId: string | null) => Promise<void>;
  busy: boolean;
  message: string | null;
  error: string | null;
}

const ICONS: Record<SabotageType, React.ReactNode> = {
  BLUR: <EyeOff className="h-3.5 w-3.5" />,
  FLIP: <RotateCw className="h-3.5 w-3.5" />,
  FREEZE: <Snowflake className="h-3.5 w-3.5" />,
  INJECT_BUG: <Bug className="h-3.5 w-3.5" />,
  SHIELD: <Shield className="h-3.5 w-3.5" />,
};

const ACCENT: Record<SabotageType, string> = {
  BLUR: 'text-vault-danger',
  FLIP: 'text-vault-warn',
  FREEZE: 'text-vault-info',
  INJECT_BUG: 'text-vault-danger',
  SHIELD: 'text-vault-warn',
};

export default function SabotageShop({ self, players, onBuy, busy, message, error }: SabotageShopProps) {
  const targets = players.filter((player) => player.id !== self.id && player.connected && player.finishedAt === null);
  const [targetId, setTargetId] = useState<string>('');
  const [pending, setPending] = useState<SabotageType | null>(null);

  const resolvedTarget = targetId || targets[0]?.id || '';

  const purchase = async (type: SabotageType, requiresTarget: boolean) => {
    if (requiresTarget && !resolvedTarget) return;
    setPending(type);
    try {
      await onBuy(type, requiresTarget ? resolvedTarget : null);
    } finally {
      setPending(null);
    }
  };

  return (
    <section className="panel">
      <div className="panel-head">
        <span className="label-mono flex items-center gap-2">
          <ShoppingCart className="h-3.5 w-3.5 text-vault-danger" />
          Sabotage Shop
        </span>
        <span className="font-mono text-[10px] tabular-nums text-vault-info">
          {formatCoins(self.coins)} CR
        </span>
      </div>

      <div className="space-y-3 p-3">
        <div>
          <label htmlFor="target" className="label-mono mb-1.5 flex items-center gap-1.5">
            <Crosshair className="h-3 w-3" />
            Target
          </label>
          <select
            id="target"
            className="input appearance-none py-2 text-xs"
            value={resolvedTarget}
            onChange={(event) => setTargetId(event.target.value)}
            disabled={targets.length === 0}
          >
            {targets.length === 0 ? (
              <option value="">Tidak ada target online</option>
            ) : (
              targets.map((target) => (
                <option key={target.id} value={target.id}>
                  {target.name} · L{Math.min(target.currentLayer, 7)} {target.hasShield ? '· 🛡' : ''}
                </option>
              ))
            )}
          </select>
        </div>

        <ul className="space-y-1.5">
          {SHOP_ITEMS.map((item) => {
            const affordable = self.coins >= item.price;
            const disabled =
              busy || pending !== null || !affordable || (item.requiresTarget && !resolvedTarget) || (item.type === 'SHIELD' && self.hasShield);
            return (
              <li key={item.type}>
                <button
                  type="button"
                  onClick={() => purchase(item.type, item.requiresTarget)}
                  disabled={disabled}
                  className={`group flex w-full items-center gap-2.5 border border-vault-line bg-vault-bg px-2.5 py-2 text-left transition-colors hover:border-vault-muted hover:bg-vault-elevated disabled:cursor-not-allowed disabled:opacity-40 ${
                    item.type === 'SHIELD' && self.hasShield ? 'border-vault-warn/40' : ''
                  }`}
                >
                  <span className={`shrink-0 ${ACCENT[item.type]}`}>{ICONS[item.type]}</span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-2">
                      <span className="truncate font-mono text-[11px] font-medium text-vault-text">
                        {item.name}
                      </span>
                      <span className="shrink-0 font-mono text-[10px] tabular-nums text-vault-info">
                        {item.price} CR
                      </span>
                    </span>
                    <span className="mt-0.5 block truncate text-[10px] leading-tight text-vault-muted">
                      {item.type === 'SHIELD' && self.hasShield ? 'Shield sudah aktif' : item.description}
                    </span>
                  </span>
                  {pending === item.type ? (
                    <Loader2 className="h-3 w-3 shrink-0 animate-spin text-vault-muted" />
                  ) : (
                    <Zap className="h-3 w-3 shrink-0 text-vault-muted/50 transition-colors group-hover:text-vault-muted" />
                  )}
                </button>
              </li>
            );
          })}
        </ul>

        {error && (
          <p className="border border-vault-danger/40 bg-vault-danger/10 px-2.5 py-1.5 font-mono text-[10px] leading-relaxed text-vault-danger">
            {error}
          </p>
        )}
        {message && !error && (
          <p className="border border-vault-success/40 bg-vault-success/10 px-2.5 py-1.5 font-mono text-[10px] leading-relaxed text-vault-success">
            {message}
          </p>
        )}
      </div>
    </section>
  );
}
