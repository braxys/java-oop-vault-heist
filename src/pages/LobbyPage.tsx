import { FormEvent, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Coins,
  Fingerprint,
  KeyRound,
  Loader2,
  Lock,
  MonitorPlay,
  ShieldAlert,
  Terminal,
  Users,
} from 'lucide-react';
import { api } from '../lib/api';
import { toPascalCase } from '../shared/className';
import { saveSession } from '../lib/session';
import { STARTING_COINS, TOTAL_LAYERS } from '../shared/types';
import ThemeToggle from '../components/ThemeToggle';

export default function LobbyPage() {
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [className, setClassName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const previewClass = useMemo(() => toPascalCase(className), [className]);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);

    if (name.trim().length < 2) {
      setError('Nama minimal 2 karakter.');
      return;
    }
    if (name.trim().length > 32) {
      setError('Nama maksimal 32 karakter.');
      return;
    }
    if (!/^[A-Za-z0-9 .,/()&'+-]+$/.test(name.trim())) {
      setError('Nama hanya boleh huruf, angka, spasi, dan tanda . , / ( ) & \' + -');
      return;
    }
    if (!previewClass) {
      setError('Nama class Java wajib diisi.');
      return;
    }

    setLoading(true);
    try {
      const result = await api.join(name.trim(), previewClass);
      saveSession({
        playerId: result.player.id,
        name: result.player.name,
        className: result.player.className,
      });
      navigate('/heist');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="relative min-h-full overflow-hidden bg-vault-bg">
      <div className="pointer-events-none absolute inset-0 grid-lines opacity-40" />
      <div className="pointer-events-none absolute -left-40 top-0 h-[520px] w-[520px] rounded-full bg-vault-info/5 blur-3xl" />
      <div className="pointer-events-none absolute -right-40 bottom-0 h-[520px] w-[520px] rounded-full bg-vault-danger/5 blur-3xl" />

      <div className="relative mx-auto flex min-h-full max-w-6xl flex-col px-6 py-8 lg:px-10">
        <header className="flex items-center justify-between border-b border-vault-line pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center border border-vault-line bg-vault-surface">
              <Lock className="h-4 w-4 text-vault-success" strokeWidth={2} />
            </div>
            <div className="leading-tight">
              <p className="font-mono text-[10px] uppercase tracking-[0.24em] text-vault-muted">
                Praktikum PBO · Live Coding
              </p>
              <h1 className="text-sm font-bold tracking-tight text-vault-text">
                VAULT HEIST <span className="text-vault-muted">/ PBO EDITION</span>
              </h1>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <button
              type="button"
              onClick={() => navigate('/projector')}
              className="btn-ghost"
            >
              <MonitorPlay className="h-3.5 w-3.5" />
              Projector
            </button>
          </div>
        </header>

        <div className="grid flex-1 items-center gap-10 py-12 lg:grid-cols-[1.15fr_0.85fr] lg:gap-16">
          <motion.section
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: 'easeOut' }}
          >
            <p className="label-mono mb-4 flex items-center gap-2">
              <span className="inline-block h-1.5 w-1.5 animate-pulse-line bg-vault-success" />
              Sistem keamanan aktif · 7 layer
            </p>
            <h2 className="max-w-xl text-4xl font-bold leading-[1.05] tracking-[-0.03em] text-vault-text sm:text-5xl">
              Bobol brankas digital dengan{' '}
              <span className="text-vault-success">Java asli</span>, bukan tebakan.
            </h2>
            <p className="mt-5 max-w-xl text-sm leading-relaxed text-vault-muted">
              Tulis kode untuk menembus tujuh lapisan keamanan berbasis PBO — encapsulation sampai
              interface. Setiap layer yang jebol memberi koin untuk membeli sabotase dan mengacaukan
              layar lawan secara real-time.
            </p>

            <div className="mt-8 grid max-w-xl grid-cols-3 divide-x divide-vault-line border border-vault-line">
              <Stat icon={<Lock className="h-3.5 w-3.5" />} label="Layer" value={`${TOTAL_LAYERS}`} />
              <Stat icon={<Coins className="h-3.5 w-3.5" />} label="Modal" value={`${STARTING_COINS} CR`} />
              <Stat icon={<ShieldAlert className="h-3.5 w-3.5" />} label="Sabotase" value="5 item" />
            </div>

            <div className="mt-8 flex flex-wrap gap-2">
              {['Encapsulation', 'Constructor', 'Inheritance', 'Override', 'Abstract', 'Interface', 'Kombinasi'].map(
                (concept, index) => (
                  <span key={concept} className="tag border-vault-line text-vault-muted">
                    <span className="text-vault-info">0{index + 1}</span>
                    {concept}
                  </span>
                ),
              )}
            </div>
          </motion.section>

          <motion.section
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, delay: 0.08, ease: 'easeOut' }}
            className="panel"
          >
            <div className="panel-head">
              <span className="label-mono flex items-center gap-2">
                <Fingerprint className="h-3.5 w-3.5" />
                Registrasi Peserta
              </span>
              <span className="font-mono text-[10px] text-vault-success">ONLINE</span>
            </div>

            <form onSubmit={onSubmit} className="space-y-5 p-5">
              <div>
                <label htmlFor="name" className="label-mono mb-2 block">
                  Nama
                </label>
                <input
                  id="name"
                  className="input"
                  placeholder="RA-NAMA"
                  value={name}
                  maxLength={32}
                  onChange={(event) => setName(event.target.value)}
                  autoComplete="off"
                  autoFocus
                />
              </div>

              <div>
                <label htmlFor="className" className="label-mono mb-2 block">
                  Nama Class Java
                </label>
                <input
                  id="className"
                  className="input"
                  placeholder="HackerNAMA"
                  value={className}
                  maxLength={40}
                  onChange={(event) => setClassName(event.target.value)}
                  autoComplete="off"
                  spellCheck={false}
                />
                <div className="mt-2 flex items-center gap-2 border border-vault-line bg-vault-bg px-2.5 py-2">
                  <Terminal className="h-3 w-3 shrink-0 text-vault-muted" />
                  <code className="truncate font-mono text-[11px] text-vault-info">
                    sandbox/{previewClass || 'HackerNama'}/ · Layer1.java
                  </code>
                </div>
              </div>

              {error && (
                <div className="border border-vault-danger/40 bg-vault-danger/10 px-3 py-2 font-mono text-[11px] leading-relaxed text-vault-danger">
                  {error}
                </div>
              )}

              <button type="submit" disabled={loading} className="btn-primary w-full py-3">
                {loading ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Menghubungkan…
                  </>
                ) : (
                  <>
                    Masuk ke Vault
                    <ArrowRight className="h-3.5 w-3.5" />
                  </>
                )}
              </button>

              <div className="flex items-center justify-between border-t border-vault-line pt-4">
                <span className="label-mono flex items-center gap-1.5">
                  <Users className="h-3 w-3" />
                  Multiplayer
                </span>
                <span className="label-mono flex items-center gap-1.5">
                  <KeyRound className="h-3 w-3" />
                  Class unik
                </span>
                <span className="label-mono flex items-center gap-1.5">
                  <Coins className="h-3 w-3" />
                  {STARTING_COINS} CR
                </span>
              </div>
            </form>
          </motion.section>
        </div>

        <footer className="border-t border-vault-line pt-4">
          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-vault-muted/70">
            Vault Heist · javac *.java · timeout 3000ms · default package
          </p>
        </footer>
      </div>
    </main>
  );
}

function Stat({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="px-4 py-3">
      <div className="mb-1 flex items-center gap-1.5 text-vault-muted">{icon}</div>
      <p className="font-mono text-lg font-bold tabular-nums text-vault-text">{value}</p>
      <p className="label-mono mt-0.5">{label}</p>
    </div>
  );
}
