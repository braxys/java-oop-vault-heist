import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Activity,
  ArrowLeft,
  Clock,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Settings2,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { api } from '../lib/api';
import { useGameState } from '../lib/useGameState';
import { useNow } from '../lib/useNow';
import { computeRemainingMs } from '../lib/timer';
import { formatClock } from '../lib/format';
import { TOTAL_LAYERS } from '../shared/types';
import ProgressRace from '../components/ProgressRace';
import AttackRadar from '../components/AttackRadar';
import Podium from '../components/Podium';
import ThemeToggle from '../components/ThemeToggle';

export default function ProjectorPage() {
  const navigate = useNavigate();
  const { state, connected, error, receivedAt } = useGameState({ fallbackPollMs: 1500 });
  const now = useNow(500);
  const [adminKey, setAdminKey] = useState(() => localStorage.getItem('vault-admin-key') ?? '');
  const [minutes, setMinutes] = useState(30);
  const [adminMessage, setAdminMessage] = useState<string | null>(null);
  const [adminError, setAdminError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [showControl, setShowControl] = useState(true);

  useEffect(() => {
    localStorage.setItem('vault-admin-key', adminKey);
  }, [adminKey]);

  const latest = useMemo(() => state?.attackLogs[0] ?? null, [state]);

  const players = state?.players ?? [];
  const finishedCount = players.filter((player) => player.finishedAt !== null).length;
  const onlineCount = players.filter((player) => player.connected).length;
  const timer = state?.timer;
  const remainingMs = computeRemainingMs(timer, receivedAt, now);

  const runAdmin = async (action: 'start' | 'pause' | 'reset' | 'purge' | 'duration', payloadMinutes?: number) => {
    if (!adminKey) {
      setAdminError('Masukkan admin key terlebih dahulu.');
      return;
    }
    setBusy(true);
    setAdminError(null);
    setAdminMessage(null);
    try {
      const result = await api.admin(action, adminKey, payloadMinutes);
      setAdminMessage(result.message);
    } catch (err) {
      setAdminError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="relative h-screen overflow-hidden bg-vault-bg">
      <div className="pointer-events-none fixed inset-0 grid-lines opacity-20" />

      <div className="relative mx-auto flex h-full max-w-[1920px] flex-col gap-3 p-4 xl:p-6">
        <header className="flex flex-wrap items-center justify-between gap-4 border border-vault-line bg-vault-surface px-5 py-3">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => navigate('/')}
              className="btn-ghost px-2 py-1.5"
              aria-label="Kembali ke lobby"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
            </button>
            <div>
              <p className="label-mono">Kelas Praktikum PBO · Live Monitor</p>
              <h1 className="text-2xl font-bold tracking-[-0.03em] text-vault-text xl:text-3xl">
                VAULT HEIST <span className="text-vault-muted">/ PROJECTOR</span>
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-2 border border-vault-line bg-vault-bg px-3 py-2">
              <Clock className={`h-4 w-4 ${remainingMs <= 60_000 && timer?.status === 'running' ? 'text-vault-danger' : 'text-vault-muted'}`} />
              <span
                className={`font-mono text-2xl font-bold tabular-nums ${
                  remainingMs <= 60_000 && timer?.status === 'running' ? 'text-vault-danger' : 'text-vault-text'
                }`}
              >
                {formatClock(remainingMs)}
              </span>
              <span className="label-mono">{timer?.status ?? 'idle'}</span>
            </div>

            <div className="flex items-center gap-2 border border-vault-line bg-vault-bg px-3 py-2">
              <Users className="h-4 w-4 text-vault-info" />
              <span className="font-mono text-xl font-bold tabular-nums text-vault-text">{onlineCount}</span>
              <span className="label-mono">online / {players.length}</span>
            </div>

            <div className="flex items-center gap-2 border border-vault-line bg-vault-bg px-3 py-2">
              <ShieldCheck className="h-4 w-4 text-vault-success" />
              <span className="font-mono text-xl font-bold tabular-nums text-vault-text">{finishedCount}</span>
              <span className="label-mono">breached</span>
            </div>

            <div className="flex items-center gap-2 border border-vault-line bg-vault-bg px-3 py-2">
              <Activity className={`h-4 w-4 ${connected ? 'text-vault-success' : 'text-vault-danger'}`} />
              <span className="label-mono">{connected ? 'live' : 'polling'}</span>
            </div>

            <ThemeToggle />

            <button
              type="button"
              onClick={() => setShowControl((value) => !value)}
              className="btn-ghost px-2.5 py-2"
            >
              <Settings2 className="h-3.5 w-3.5" />
              {showControl ? 'Sembunyikan' : 'Kontrol'}
            </button>
          </div>
        </header>

        {error && (
          <div className="border border-vault-danger/40 bg-vault-danger/10 px-3 py-2 font-mono text-[11px] text-vault-danger">
            {error}
          </div>
        )}

        {showControl && (
          <section className="border border-vault-line bg-vault-surface px-4 py-3">
            <div className="flex flex-wrap items-end gap-3">
              <div className="min-w-[200px] flex-1">
                <label htmlFor="adminKey" className="label-mono mb-1.5 block">
                  Admin Key
                </label>
                <input
                  id="adminKey"
                  type="password"
                  value={adminKey}
                  onChange={(event) => setAdminKey(event.target.value)}
                  className="input py-2 text-xs"
                />
              </div>

              <div>
                <label htmlFor="minutes" className="label-mono mb-1.5 block">
                  Durasi (menit)
                </label>
                <input
                  id="minutes"
                  type="number"
                  min={1}
                  max={180}
                  value={minutes}
                  onChange={(event) => setMinutes(Number(event.target.value))}
                  className="input w-24 py-2 text-xs"
                />
              </div>

              <button
                type="button"
                disabled={busy}
                onClick={() => runAdmin('start')}
                className="btn-primary"
              >
                <Play className="h-3.5 w-3.5" />
                Start
              </button>
              <button type="button" disabled={busy} onClick={() => runAdmin('pause')} className="btn-ghost">
                <Pause className="h-3.5 w-3.5" />
                Pause
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => runAdmin('duration', minutes)}
                className="btn-ghost"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Set Durasi
              </button>
              <button type="button" disabled={busy} onClick={() => runAdmin('reset')} className="btn-danger">
                <RotateCcw className="h-3.5 w-3.5" />
                Reset Game
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => runAdmin('purge')}
                className="btn-ghost border-vault-danger/40 text-vault-danger"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Purge Peserta
              </button>
            </div>

            {(adminMessage || adminError) && (
              <p
                className={`mt-2 font-mono text-[11px] ${adminError ? 'text-vault-danger' : 'text-vault-success'}`}
              >
                {adminError ?? adminMessage}
              </p>
            )}
          </section>
        )}

        <div className="grid min-h-0 flex-1 gap-3 xl:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
          <section className="flex min-h-0 flex-col border border-vault-line bg-vault-surface">
            <div className="flex items-center justify-between border-b border-vault-line px-4 py-2">
              <span className="label-mono flex items-center gap-2">
                <Activity className="h-3.5 w-3.5 text-vault-info" />
                Live Progress Race
              </span>
              <span className="label-mono">
                {finishedCount}/{players.length} breached · {TOTAL_LAYERS} layer
              </span>
            </div>
            <div className="flex min-h-0 flex-1 flex-col p-3">
              <ProgressRace players={players} now={now} />
            </div>
          </section>

          <div className="flex min-h-0 flex-col gap-3">
            <AttackRadar logs={state?.attackLogs ?? []} latest={latest} now={now} />
            <Podium players={players} />
          </div>
        </div>

        <footer className="flex shrink-0 items-center justify-between border-t border-vault-line pt-2">
          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-vault-muted/70">
            Vault Heist · Projector mode · default 30 menit
          </p>
          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-vault-muted/70">
            {players.length} peserta terdaftar
          </p>
        </footer>
      </div>
    </main>
  );
}
