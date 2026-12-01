import { Crown, Flame, Medal, Trophy } from 'lucide-react';
import { PublicPlayer, TOTAL_LAYERS } from '../shared/types';

export default function Podium({ players }: { players: PublicPlayer[] }) {
  const finishers = players
    .filter((player) => player.finishedAt !== null)
    .sort((a, b) => (a.finishedAt ?? 0) - (b.finishedAt ?? 0))
    .slice(0, 3);

  const saboteurs = [...players]
    .filter((player) => player.sabotageCount > 0)
    .sort((a, b) => b.sabotageCount - a.sabotageCount)
    .slice(0, 3);

  return (
    <section className="flex min-h-0 flex-1 flex-col border border-vault-line bg-vault-surface">
      <div className="flex items-center justify-between border-b border-vault-line px-4 py-2">
        <span className="label-mono flex items-center gap-2">
          <Trophy className="h-3.5 w-3.5 text-vault-warn" />
          Leaderboard Podium
        </span>
        <span className="label-mono">{players.length} agen</span>
      </div>

      <div className="grid flex-1 grid-cols-1 divide-y divide-vault-line lg:grid-cols-2 lg:divide-x lg:divide-y-0">
        <div className="min-h-0 p-3">
          <p className="label-mono mb-2 flex items-center gap-1.5 text-vault-success">
            <Medal className="h-3 w-3" /> Top 3 Finisher Tercepat
          </p>
          {finishers.length === 0 ? (
            <p className="border border-dashed border-vault-line px-3 py-4 text-center font-mono text-[10px] uppercase tracking-wider text-vault-muted/70">
              Belum ada yang breach vault
            </p>
          ) : (
            <ol className="space-y-1.5">
              {finishers.map((player, index) => (
                <li
                  key={player.id}
                  className={`flex items-center gap-2.5 border px-2.5 py-2 ${
                    index === 0
                      ? 'border-vault-warn/40 bg-vault-warn/5'
                      : 'border-vault-line bg-vault-bg'
                  }`}
                >
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center border font-mono text-[11px] font-bold ${
                      index === 0
                        ? 'border-vault-warn/50 text-vault-warn'
                        : 'border-vault-line text-vault-muted'
                    }`}
                  >
                    {index + 1}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-sm font-semibold text-vault-text">
                    {player.name}
                  </span>
                  {index === 0 && <Crown className="h-3.5 w-3.5 shrink-0 text-vault-warn" />}
                  <span className="shrink-0 font-mono text-[10px] tabular-nums text-vault-muted">
                    {player.finishedAt
                      ? new Date(player.finishedAt).toLocaleTimeString('id-ID', { hour12: false })
                      : '—'}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </div>

        <div className="min-h-0 p-3">
          <p className="label-mono mb-2 flex items-center gap-1.5 text-vault-danger">
            <Flame className="h-3 w-3" /> Top Saboteur
          </p>
          {saboteurs.length === 0 ? (
            <p className="border border-dashed border-vault-line px-3 py-4 text-center font-mono text-[10px] uppercase tracking-wider text-vault-muted/70">
              Belum ada sabotase
            </p>
          ) : (
            <ol className="space-y-1.5">
              {saboteurs.map((player, index) => (
                <li
                  key={player.id}
                  className="flex items-center gap-2.5 border border-vault-line bg-vault-bg px-2.5 py-2"
                >
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center border border-vault-line font-mono text-[11px] font-bold text-vault-danger">
                    {index + 1}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-sm font-semibold text-vault-text">
                    {player.name}
                  </span>
                  <span className="shrink-0 font-mono text-[10px] tabular-nums text-vault-danger">
                    {player.sabotageCount}×
                  </span>
                  <span className="shrink-0 font-mono text-[10px] tabular-nums text-vault-muted/70">
                    L{Math.min(player.currentLayer, TOTAL_LAYERS)}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </div>
      </div>
    </section>
  );
}
