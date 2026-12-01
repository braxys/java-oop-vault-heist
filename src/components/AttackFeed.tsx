import { ArrowDownLeft, ArrowUpRight, Ban, Radio } from 'lucide-react';
import { AttackLog } from '../shared/types';
import { formatRelative } from '../lib/format';

const LABEL: Record<AttackLog['type'], string> = {
  BLUR: 'BLUR SCREEN',
  FLIP: 'FLIP EDITOR',
  FREEZE: 'FREEZE INPUT',
  INJECT_BUG: 'INJECT BUG',
  SHIELD: 'FIREWALL SHIELD',
};

interface AttackFeedProps {
  logs: AttackLog[];
  selfName: string;
  now: number;
}

export default function AttackFeed({ logs, selfName, now }: AttackFeedProps) {
  const relevant = logs.filter((log) => log.attacker === selfName || log.target === selfName);

  return (
    <section className="panel">
      <div className="panel-head">
        <span className="label-mono flex items-center gap-2">
          <Radio className="h-3.5 w-3.5 text-vault-info" />
          Live Attack Feed
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 animate-pulse-line rounded-full bg-vault-danger" />
          <span className="font-mono text-[10px] uppercase tracking-wider text-vault-muted">live</span>
        </span>
      </div>

      <div className="max-h-48 overflow-y-auto">
        {relevant.length === 0 ? (
          <p className="px-3 py-4 text-center font-mono text-[10px] text-vault-muted/70">
            Belum ada serangan yang melibatkanmu.
          </p>
        ) : (
          <ul className="divide-y divide-vault-line">
            {relevant.map((log) => {
              const incoming = log.target === selfName && log.attacker !== selfName;
              return (
                <li key={log.id} className="flex items-start gap-2 px-3 py-2">
                  <span className={`mt-0.5 shrink-0 ${log.blocked ? 'text-vault-warn' : incoming ? 'text-vault-danger' : 'text-vault-info'}`}>
                    {log.blocked ? <Ban className="h-3 w-3" /> : incoming ? <ArrowDownLeft className="h-3 w-3" /> : <ArrowUpRight className="h-3 w-3" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-mono text-[10px] leading-snug text-vault-text">
                      {log.type === 'SHIELD' ? (
                        <>
                          <span className="text-vault-warn">{log.attacker}</span> mengaktifkan shield
                        </>
                      ) : incoming ? (
                        <>
                          <span className="text-vault-danger">{log.attacker}</span> →{' '}
                          <span className="text-vault-muted">{LABEL[log.type]}</span>
                        </>
                      ) : (
                        <>
                          Kamu → <span className="text-vault-muted">{log.target}</span>{' '}
                          <span className="text-vault-muted">({LABEL[log.type]})</span>
                        </>
                      )}
                      {log.blocked && <span className="ml-1 text-vault-warn">[BLOCKED]</span>}
                    </p>
                    <p className="font-mono text-[9px] text-vault-muted/70">{formatRelative(log.timestamp, now)}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
