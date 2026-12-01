import { Shield, ShieldAlert, Snowflake, EyeOff, RotateCw, Trophy } from 'lucide-react';
import { motion } from 'framer-motion';
import { PublicPlayer, TOTAL_LAYERS } from '../shared/types';

interface ProgressRaceProps {
  players: PublicPlayer[];
  now: number;
}

export default function ProgressRace({ players, now }: ProgressRaceProps) {
  const ranked = [...players].sort((a, b) => {
    const aDone = a.finishedAt ?? Number.POSITIVE_INFINITY;
    const bDone = b.finishedAt ?? Number.POSITIVE_INFINITY;
    if (aDone !== bDone) return aDone - bDone;
    if (b.currentLayer !== a.currentLayer) return b.currentLayer - a.currentLayer;
    return b.sabotageCount - a.sabotageCount;
  });

  if (ranked.length === 0) {
    return (
      <div className="flex flex-1 items-center justify-center border border-dashed border-vault-line">
        <p className="font-mono text-sm uppercase tracking-[0.2em] text-vault-muted/70">
          Menunggu peserta bergabung…
        </p>
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto pr-1">
      {ranked.map((player, index) => {
        const done = Math.min(player.currentLayer - 1, TOTAL_LAYERS);
        const pct = (done / TOTAL_LAYERS) * 100;
        const breached = player.finishedAt !== null;
        const effects = player.activeEffects.filter((effect) => effect.expiresAt > now);
        const blur = effects.some((effect) => effect.type === 'BLUR');
        const flip = effects.some((effect) => effect.type === 'FLIP');
        const freeze = effects.some((effect) => effect.type === 'FREEZE');

        return (
          <motion.div
            key={player.id}
            layout
            transition={{ duration: 0.35, ease: 'easeOut' }}
            className={`relative border bg-vault-surface px-4 py-3 ${
              breached ? 'border-vault-success/50' : index === 0 ? 'border-vault-info/40' : 'border-vault-line'
            } ${!player.connected ? 'opacity-40' : ''}`}
          >
            <div className="mb-2 flex items-center justify-between gap-4">
              <div className="flex min-w-0 items-center gap-3">
                <span
                  className={`flex h-7 w-7 shrink-0 items-center justify-center border font-mono text-xs font-bold tabular-nums ${
                    index === 0
                      ? 'border-vault-info/50 bg-vault-info/10 text-vault-info'
                      : 'border-vault-line text-vault-muted'
                  }`}
                >
                  {String(index + 1).padStart(2, '0')}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-base font-bold tracking-tight text-vault-text">
                    {player.name}
                  </p>
                  <p className="truncate font-mono text-[11px] text-vault-muted">{player.className}</p>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                {player.hasShield && (
                  <span className="tag border-vault-warn/40 bg-vault-warn/10 text-vault-warn">
                    <Shield className="h-3 w-3" /> SHIELD
                  </span>
                )}
                {blur && (
                  <span className="tag border-vault-danger/40 bg-vault-danger/10 text-vault-danger">
                    <EyeOff className="h-3 w-3" /> BLUR
                  </span>
                )}
                {flip && (
                  <span className="tag border-vault-warn/40 bg-vault-warn/10 text-vault-warn">
                    <RotateCw className="h-3 w-3" /> FLIP
                  </span>
                )}
                {freeze && (
                  <span className="tag border-vault-info/40 bg-vault-info/10 text-vault-info">
                    <Snowflake className="h-3 w-3" /> FREEZE
                  </span>
                )}
                {effects.length > 0 && !blur && !flip && !freeze && (
                  <span className="tag border-vault-danger/40 text-vault-danger">
                    <ShieldAlert className="h-3 w-3" /> ATTACKED
                  </span>
                )}
                <span className="font-mono text-sm font-bold tabular-nums text-vault-text">
                  {breached ? '7/7' : `${done}/${TOTAL_LAYERS}`}
                </span>
              </div>
            </div>

            <div className="relative h-2.5 overflow-hidden border border-vault-line bg-vault-bg">
              <motion.div
                initial={false}
                animate={{ width: `${pct}%` }}
                transition={{ duration: 0.5, ease: 'easeOut' }}
                className={`h-full ${breached ? 'bg-vault-success' : 'bg-vault-info'}`}
              />
              <div className="pointer-events-none absolute inset-0 flex">
                {Array.from({ length: TOTAL_LAYERS - 1 }).map((_, segment) => (
                  <div
                    key={segment}
                    className="h-full border-r border-vault-bg/80"
                    style={{ width: `${100 / TOTAL_LAYERS}%` }}
                  />
                ))}
              </div>
            </div>

            <div className="mt-1.5 flex items-center justify-between">
              <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-vault-muted/70">
                {breached ? (
                  <span className="flex items-center gap-1 text-vault-success">
                    <Trophy className="h-3 w-3" /> VAULT BREACHED
                  </span>
                ) : (
                  `LAYER ${Math.min(player.currentLayer, TOTAL_LAYERS)} / ${TOTAL_LAYERS}`
                )}
              </span>
              <span className="font-mono text-[10px] tabular-nums text-vault-muted">
                {player.sabotageCount} sabotage · {player.coins} CR
              </span>
            </div>
          </motion.div>
        );
      })}
    </div>
  );
}
