import { AnimatePresence, motion } from 'framer-motion';
import { Ban, EyeOff, RotateCw, Snowflake, Bug, Shield, Zap } from 'lucide-react';
import { AttackLog, SabotageType } from '../shared/types';
import { formatRelative } from '../lib/format';

const VERB: Record<SabotageType, string> = {
  BLUR: 'mengaburkan layar',
  FLIP: 'membalik layar',
  FREEZE: 'membekukan input',
  INJECT_BUG: 'menyuntik bug ke editor',
  SHIELD: 'mengaktifkan firewall shield',
};

const ICON: Record<SabotageType, React.ReactNode> = {
  BLUR: <EyeOff className="h-4 w-4" />,
  FLIP: <RotateCw className="h-4 w-4" />,
  FREEZE: <Snowflake className="h-4 w-4" />,
  INJECT_BUG: <Bug className="h-4 w-4" />,
  SHIELD: <Shield className="h-4 w-4" />,
};

interface AttackRadarProps {
  logs: AttackLog[];
  latest: AttackLog | null;
  now: number;
}

export default function AttackRadar({ logs, latest, now }: AttackRadarProps) {
  return (
    <section className="flex min-h-0 flex-1 flex-col border border-vault-line bg-vault-surface">
      <div className="flex items-center justify-between border-b border-vault-line px-4 py-2">
        <span className="label-mono flex items-center gap-2">
          <Zap className="h-3.5 w-3.5 text-vault-danger" />
          Radar Sabotase
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 animate-pulse-line rounded-full bg-vault-danger" />
          <span className="label-mono">live ticker</span>
        </span>
      </div>

      <div className="relative min-h-[120px] overflow-hidden border-b border-vault-line bg-vault-bg px-5 py-4">
        <div className="pointer-events-none absolute inset-0 grid-lines opacity-30" />
        <div className="pointer-events-none absolute inset-x-0 top-0 h-16 animate-scan bg-gradient-to-b from-vault-danger/10 to-transparent" />
        <AnimatePresence mode="wait">
          {latest ? (
            <motion.div
              key={latest.id}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -16 }}
              transition={{ duration: 0.3, ease: 'easeOut' }}
              className="relative flex items-center gap-4"
            >
              <div
                className={`flex h-11 w-11 shrink-0 items-center justify-center border ${
                  latest.blocked
                    ? 'border-vault-warn/50 bg-vault-warn/10 text-vault-warn'
                    : 'border-vault-danger/50 bg-vault-danger/10 text-vault-danger'
                }`}
              >
                {latest.blocked ? <Ban className="h-5 w-5" /> : ICON[latest.type]}
              </div>
              <div className="min-w-0">
                <p className="text-xl font-bold leading-tight tracking-[-0.02em] text-vault-text sm:text-2xl">
                  <span className="text-vault-danger">{latest.attacker}</span>{' '}
                  {latest.type === 'SHIELD' ? (
                    <>mengaktifkan firewall shield</>
                  ) : (
                    <>
                      {VERB[latest.type]} <span className="text-vault-info">{latest.target}</span>
                    </>
                  )}
                  {latest.blocked && <span className="ml-2 text-vault-warn">— DIBLOKIR!</span>}
                </p>
                <p className="mt-1 font-mono text-[11px] uppercase tracking-[0.16em] text-vault-muted">
                  {latest.type.replace('_', ' ')} · {formatRelative(latest.timestamp, now)}
                </p>
              </div>
            </motion.div>
          ) : (
            <p className="relative font-mono text-sm uppercase tracking-[0.18em] text-vault-muted/70">
              Radar bersih. Belum ada serangan.
            </p>
          )}
        </AnimatePresence>
      </div>

      <ul className="min-h-0 flex-1 divide-y divide-vault-line overflow-y-auto">
        {logs.length === 0 ? (
          <li className="px-4 py-3 font-mono text-[11px] text-vault-muted/70">Log serangan kosong.</li>
        ) : (
          logs.map((log) => (
            <li key={log.id} className="flex items-center gap-3 px-4 py-2">
              <span className={`shrink-0 ${log.blocked ? 'text-vault-warn' : 'text-vault-danger'}`}>
                {log.blocked ? <Ban className="h-3 w-3" /> : ICON[log.type]}
              </span>
              <span className="min-w-0 flex-1 truncate font-mono text-[11px] text-vault-text">
                <span className="text-vault-text">{log.attacker}</span>{' '}
                {log.type === 'SHIELD' ? 'aktifkan shield' : `→ ${log.target}`}{' '}
                <span className="text-vault-muted">({log.type.replace('_', ' ')})</span>
                {log.blocked && <span className="ml-1 text-vault-warn">[BLOCKED]</span>}
              </span>
              <span className="shrink-0 font-mono text-[10px] text-vault-muted/70">
                {formatRelative(log.timestamp, now)}
              </span>
            </li>
          ))
        )}
      </ul>
    </section>
  );
}
